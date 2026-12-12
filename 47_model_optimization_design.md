---
title: "Model Optimization: System Design"
description: "Design rounds about making models cheaper and faster: turning a business goal into latency, throughput, cost and quality targets; a decode cost model that picks precision and batch size under a latency budget; the calibrate-quantize-gate-compile-canary pipeline; the accuracy-latency Pareto front; and three worked prompts: halve LLM serving cost, ship a detector to an edge device, and build a compression platform for many teams."
related:
  - { id: mo-stack, why: "Stacking quantization, pruning and distillation, and in which order." }
  - { id: mo-eval, why: "Evaluating compressed models without fooling yourself." }
  - { id: q-decide, why: "A decision guide for choosing a quantization scheme." }
  - { id: q-serve, why: "vLLM, TensorRT-LLM and friends with quantization." }
  - { id: lm-serve, why: "LLM serving and deployment at scale." }
  - { id: nv-stack, why: "NVIDIA's optimization and inference stack." }
---

# Model Optimization: System Design

> **The one-sentence version:** an optimization design starts from targets (latency, throughput, cost and an accuracy budget) on a named piece of hardware, estimates where the time and memory go, applies the cheapest technique that removes the bottleneck, and ships it behind an evaluation gate and a canary, because a faster model that is quietly worse is a regression.

**Reach for it when the problem says:**

<ul class="cues">
<li>reduce our inference cost by X%</li>
<li>meet a p99 latency budget</li>
<li>deploy this model on a phone / car / camera</li>
<li>design a platform to compress models for many teams</li>
<li>how do you know the compressed model is as good?</li>
</ul>

## Start from targets

| Target | LLM serving | Vision on the edge |
|---|---|---|
| Latency | Time to first token (TTFT), inter-token latency (ITL), both at p50 and p99 | Frame latency, frames per second |
| Throughput | Tokens per second per GPU at the latency target | Streams per device |
| Cost | Dollars per million tokens | Device cost, power (watts), heat |
| Quality budget | Maximum drop on task evaluations, judged on hard slices too | Maximum mAP drop, per class |
| Constraints | GPU type and count, context lengths, traffic shape | Accelerator (NPU, GPU, DSP), memory, operators it supports |

Then classify the bottleneck. LLM decode is memory-bound at small batch and moves toward compute-bound as batch grows; prefill is compute-bound; edge models are often bound by memory traffic and by which operators the accelerator supports at all ([chapter 38](38_numerical_and_performance.md), [chapter 45](45_model_optimization_concepts.md)).

## A decode cost model

The most useful thing to have in a design round is a model simple enough to compute aloud. Each decode step reads all the weights once plus every running sequence's KV cache, and does about 2 FLOPs per parameter per sequence. The batch is limited by memory and by the inter-token latency budget.

```python
import numpy as np

GPU = dict(bw=3.35e12, flops=989e12, mem=80e9, price=3.0)        # H100 SXM, dense BF16; $/GPU-hour is illustrative
P, LAYERS, KVH, HD = 70e9, 80, 8, 128                            # a Llama-3-70B-like model
CTX, ITL_BUDGET, EFF = 4096, 0.050, 0.7                          # avg context, 50 ms per token, achieved fraction of peak

def plan(w_bytes, kv_bytes, gpus, flop_scale=1.0):
    kv_tok = 2 * LAYERS * KVH * HD * kv_bytes
    best = None
    for b in range(1, 1025):
        mem = P * w_bytes + b * CTX * kv_tok
        if mem > 0.9 * gpus * GPU["mem"]: break                       # memory capacity limit
        t = max((P * w_bytes + b * CTX * kv_tok) / (gpus * GPU["bw"] * EFF),     # bytes read per step
                2 * P * b / (gpus * GPU["flops"] * flop_scale * EFF))           # FLOPs per step
        if t > ITL_BUDGET: break                                         # latency limit
        best = (b, t)
    if best is None: return None
    b, t = best; tps = b / t
    return b, t * 1e3, tps, gpus * GPU["price"] / (tps * 3600) * 1e6

configs = [("BF16 weights + KV, 2 GPUs", 2, 2, 2, 1), ("BF16 weights + KV, 4 GPUs", 2, 2, 4, 1),
           ("FP8 weights + KV, 2 GPUs", 1, 1, 2, 2), ("INT4 weights, FP8 KV, 1 GPU", 0.5, 1, 1, 1),
           ("INT4 weights, FP8 KV, 2 GPUs", 0.5, 1, 2, 1)]
print(f"{'config':30s} {'batch':>5s} {'ITL ms':>7s} {'tok/s':>7s} {'$ / 1M tok':>10s}")
for name, wb, kb, g, fs in configs:
    r = plan(wb, kb, g, fs)
    print(f"{name:30s} " + ("does not fit" if r is None else f"{r[0]:5d} {r[1]:7.1f} {r[2]:7.0f} {r[3]:10.2f}"))
```

```text
config                         batch  ITL ms   tok/s $ / 1M tok
BF16 weights + KV, 2 GPUs          2    30.4      66      25.35
BF16 weights + KV, 4 GPUs        110    30.7    3587       0.93
FP8 weights + KV, 2 GPUs         110    30.7    3587       0.46
INT4 weights, FP8 KV, 1 GPU       55    30.7    1794       0.46
INT4 weights, FP8 KV, 2 GPUs     162    30.6    5287       0.32
```

The numbers are idealised (no prefill interference, perfect batching, illustrative prices), but the ranking and the reasons hold: BF16 at this context length runs out of memory for the KV cache before it reaches a good batch; FP8 halves both weight and cache bytes and doubles tensor-core throughput; INT4 weights help most when the model must fit on fewer GPUs. Notice also that every row stops at about 31 ms per step, well inside the 50 ms budget: memory capacity, not latency, limits the batch, so the next lever is the KV cache (a smaller cache type, shorter contexts, or offloading idle sessions) rather than faster kernels. Say the assumptions out loud and the interviewer can follow every step.

## The pipeline

<div class="trace" data-trace="optPipeline"></div>

Every compression change follows the same path, and each stage has a design decision behind it:

1. **Calibration data** that matches production traffic (languages, prompt lengths, image conditions); a few hundred samples for PTQ.
2. **Compression** with a recipe chosen for the bottleneck, starting from the lowest-risk option.
3. **An evaluation gate** that compares against the baseline on task metrics, on hard and rare slices, and with a distribution metric (for LLMs, the KL divergence or token agreement with the original model), with thresholds agreed before the experiment.
4. **Sensitivity fallback:** if the gate fails, find the sensitive layers and keep them in higher precision, or move up to QAT or distillation.
5. **Compilation** for the target (TensorRT, TensorRT-LLM, an NPU compiler), with fusion and kernel selection, then measuring latency on that hardware at the real batch size and sequence lengths.
6. **Canary and ramp** with latency, cost and online quality metrics, and an automatic rollback.

## Choosing on the Pareto front

<figure class="plate" data-plate="pareto"><div class="fig"></div><figcaption><b>Accuracy against latency for one model's compressed variants (illustrative).</b> The line joins the variants that nothing else beats on both axes. Points below it are dominated: W3A16 and the half-size distilled model here are slower or less accurate than some other option, so they should not be shipped, however clever they are.</figcaption></figure>

The front tells you what is achievable; the targets tell you where on it to sit. With a 1-point accuracy budget and a 40% latency target, this example points to W4A16; if 2:4 sparsity's extra speed is needed, its accuracy loss must be bought back with fine-tuning.

## Worked prompt 1: halve the serving cost of a 70B chat model

<div class="template" markdown="1"><div class="t-h">A strong answer, in order</div>

1. **Clarify:** traffic (QPS, prompt and output lengths), latency SLOs (TTFT, ITL), hardware, quality bar, and whether a smaller model is acceptable at all.
2. **Measure the baseline:** GPU utilisation, batch sizes achieved, time split between prefill and decode, KV-cache memory pressure.
3. **Cheap, low-risk wins first:** continuous batching and paged KV cache if missing; prefix caching for shared system prompts; tune the maximum batch size.
4. **Precision:** FP8 weights, activations and KV cache on GPUs that support FP8; it roughly doubles throughput with small quality risk ([cost model above](#a-decode-cost-model)).
5. **If more is needed:** INT4 weight-only (AWQ or GPTQ) to fit on fewer GPUs; speculative decoding for latency; then distillation to a smaller model for the bulk of traffic, routing hard requests to the large model.
6. **Prove it:** offline evaluation gate including hard slices and KL against the original; canary at 5% with cost per million tokens, p99 latency and online quality; rollback plan.
</div>

## Worked prompt 2: a detector on an edge device

Target: 30 FPS at under 2 W on a camera with an INT8 NPU. Start by checking that every operator in the model is supported by the NPU (unsupported ones fall back to the CPU and dominate latency), and choose the input resolution, which scales compute quadratically. Then INT8 PTQ with per-channel weights and calibrated activations from real camera frames (night, rain, motion blur), measured per class; if small-object classes drop, try QAT or keep the detection head in higher precision. Structured channel pruning or a smaller backbone buys further speed. Measure on the device with the real camera pipeline, including pre- and post-processing ([chapter 37](37_vision_coding.md) for NMS), not on a desktop GPU.

## Worked prompt 3: a compression platform for many teams

The design problem shifts from one model to many: a **recipe library** (tested configurations per architecture family and target), a **job service** that runs compression with a model and calibration set as inputs, an **evaluation service** that every result must pass (each team registers its own metrics and slices), **hardware-in-the-loop profiling** on each target device, a **registry** that versions compressed artefacts with their recipe, data and results, and **dashboards** showing each model's Pareto front. The hard parts are the same as in any platform: a stable interface, reproducibility, and making the safe path the easy one.

<div class="callout listen" markdown="1">
**What interviewers listen for:** targets before techniques; a bottleneck named with numbers; the cheapest effective change first; evaluation designed before the experiment, including slices; latency measured on the real hardware at the real batch size; and a rollout with a rollback.
</div>

## Key Takeaways

- Turn goals into latency, throughput, cost and quality targets on named hardware.
- Estimate the bottleneck with a simple cost model, and say its assumptions.
- Apply the lowest-risk effective technique first; escalate to QAT, distillation or architecture changes only as needed.
- Gate every change on evaluations that include hard slices, then canary with rollback.
- Ship only points on the accuracy-latency Pareto front.

## Check Yourself

<details class="check" markdown="1"><summary>Your INT4 model passes the average accuracy gate but users complain about worse answers in one language. What went wrong in the process?</summary>

The evaluation gate measured an average that hid a slice. The calibration set probably under-represented that language, so its activation ranges were poorly captured, and the gate had no per-language threshold. Fix both: calibrate with representative data, and gate on the slices that matter, with distribution metrics such as KL divergence against the original model.
</details>

<details class="check" markdown="1"><summary>Why might FP8 double throughput while INT4 weight-only gives less at large batch?</summary>

At large batch decode approaches the compute-bound regime. FP8 uses FP8 tensor cores, which have about twice the BF16 throughput, and halves the bytes as well. INT4 weight-only kernels dequantize to BF16 and compute in BF16, so once compute dominates they gain little, although they still save memory, which allows larger batches or fewer GPUs.
</details>

## References

| Source | What it covers |
|---|---|
| Woosuk Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention", *SOSP* 2023 | Paged KV cache and continuous batching in vLLM |
| Gyeong-In Yu et al., "Orca: A Distributed Serving System for Transformer-Based Generative Models", *OSDI* 2022 | Iteration-level (continuous) batching |
| Yaniv Leviathan, Matan Kalman and Yossi Matias, "Fast Inference from Transformers via Speculative Decoding", *ICML* 2023 | Speculative decoding |
| Ji Lin et al., "AWQ", *MLSys* 2024; Elias Frantar et al., "GPTQ", *ICLR* 2023 | 4-bit weight quantization for LLMs |
| [NVIDIA TensorRT-LLM documentation](https://nvidia.github.io/TensorRT-LLM/) | Compiling and serving quantized LLMs |
| [vLLM documentation](https://docs.vllm.ai/) | Serving with quantization, prefix caching and speculative decoding |
| Song Han, Huizi Mao and William Dally, "Deep Compression", *ICLR* 2016 | Combining pruning, quantization and coding |

**Next:** [Pattern Atlas →](atlas.md)
