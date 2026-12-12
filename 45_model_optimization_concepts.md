---
title: "Model Optimization: The Concept Round"
description: "The concepts an inference-optimization or model-compression interview probes: what each technique saves (memory, bandwidth or arithmetic), number formats from FP32 to FP4 and microscaling, the quantization formula and its granularity, why activations are harder than weights, PTQ versus QAT, GPTQ, AWQ and SmoothQuant in one paragraph each, KV-cache compression, sparsity and pruning, distillation, and a rapid-fire round with model answers."
related:
  - { id: mo-land, why: "The whole model-optimization landscape on one page." }
  - { id: q-formula, why: "Scale, zero-point and the affine map, derived carefully." }
  - { id: q-gran, why: "Per-tensor, per-channel and per-group scales." }
  - { id: q-outliers, why: "Why LLM activations break naive INT8." }
  - { id: q-gptq, why: "GPTQ in depth." }
  - { id: q-awq, why: "AWQ in depth." }
  - { id: q-smooth, why: "SmoothQuant in depth." }
  - { id: chips-fmt, why: "Number formats from the hardware side." }
---

# Model Optimization: The Concept Round

> **The one-sentence version:** every optimization saves one of three things (memory capacity, memory bandwidth or arithmetic), and the right technique depends on which one is the bottleneck for this model, on this hardware, at this batch size; an interview checks whether you can name the bottleneck first and then explain the technique, its cost in accuracy, and how you would measure it.

**Reach for it when the problem says:**

<ul class="cues">
<li>make this model smaller / faster / cheaper</li>
<li>explain INT8 vs FP8 vs INT4</li>
<li>why is activation quantization hard for LLMs?</li>
<li>compare GPTQ, AWQ and SmoothQuant</li>
<li>how big is the KV cache, and how do you shrink it?</li>
<li>structured vs unstructured sparsity</li>
</ul>

## What each technique saves

| Technique | Saves | Helps most when | Main risk |
|---|---|---|---|
| Weight-only quantization (W8A16, W4A16) | Memory, bandwidth | Decode and small batches (memory-bound) | Accuracy at 3–4 bits; needs good kernels |
| Weight + activation quantization (W8A8, FP8) | Bandwidth and arithmetic | Prefill and large batches (compute-bound) | Activation outliers |
| KV-cache quantization, GQA/MLA, paging | Memory, bandwidth | Long contexts, many concurrent sequences | Attention quality on long contexts |
| Sparsity (2:4, block) | Arithmetic, some memory | Hardware with sparse support | Accuracy without fine-tuning |
| Structured pruning (heads, channels, layers) | Everything, proportionally | Any hardware | Needs recovery training |
| Distillation | Everything (smaller student) | When you can afford training | Student capacity |
| Speculative decoding | Latency per token | Memory-bound decode with a good draft | Low acceptance rate wastes work |
| Graph optimization (fusion, folding) | Bandwidth, launch overhead | Many small operations | Engineering effort |

Start every answer by classifying the workload with the roofline ([chapter 38](38_numerical_and_performance.md)): batch-1 decode is memory-bound, so shrinking the bytes read per token (weight quantization) speeds it up nearly proportionally, while large-batch prefill is compute-bound, so it needs lower-precision *arithmetic* (FP8 or INT8 tensor cores) to go faster.

## Number formats

<figure class="plate" data-plate="numfmt"><div class="fig"></div><figcaption><b>Bit layouts of the formats you will be asked about.</b> Exponent bits buy range, mantissa bits buy precision. BF16 keeps FP32's range with less precision; FP16 has more precision and far less range; FP8 comes in two flavours, E4M3 for weights and activations and E5M2 for gradients; FP4 has so little of either that it only works with a scale per small block.</figcaption></figure>

**Microscaling** formats attach a shared scale to each small block of values so the narrow elements only need to cover the local range. The Open Compute Project's MX specification uses blocks of 32 elements with a shared power-of-two (E8M0) scale, for MXFP8, MXFP6, MXFP4 and MXINT8. NVIDIA's NVFP4 on Blackwell uses blocks of 16 FP4 (E2M1) values with an FP8 (E4M3) scale per block plus a per-tensor scale.

## The quantization formula

<div class="lab" data-lab="quant"></div>

Uniform quantization maps a real value to an integer code and back:

- **quantize:** `q = clamp(round(x / s) + z, q_min, q_max)`
- **dequantize:** `x̂ = s · (q − z)`

**Symmetric** quantization fixes `z = 0` and sets `s = max|x| / q_max`, which keeps zero exact and makes integer kernels simpler. **Asymmetric** quantization fits `[min, max]` with a zero-point, which wastes fewer codes on one-sided distributions such as post-ReLU activations. The **granularity** of `s` matters as much as the bit width: one scale per tensor lets a single outlier stretch the grid for everyone (switch on the outlier in the lab), while per-channel or per-group scales (groups of 32–128 along the input dimension are common for 4-bit weights) confine the damage to the outlier's own group.

## Why activations are harder than weights

Weights are fixed and roughly bell-shaped, so they can be studied offline. Activations change with every input, and in large transformers a few **channels** carry values 10–100× larger than the rest, consistently across tokens. Per-tensor INT8 then gives the ordinary channels only a few levels. The fixes:

- **Keep outliers in higher precision** (LLM.int8() splits the outlier columns into an FP16 matmul).
- **Migrate the difficulty** to the weights: SmoothQuant divides each activation channel by a factor and multiplies the matching weight row by it, an exact transformation that flattens activations at the cost of slightly harder weights.
- **Rotate** activations and weights with an orthogonal matrix (as in QuaRot or SpinQuant) so outliers spread across channels.
- **Use FP8**, whose exponent handles a wide range per value, often with per-token or per-block scales.

## Methods in one paragraph each

**PTQ vs QAT.** Post-training quantization uses a small calibration set and no gradient updates; it is cheap and works well at 8 bits and for 4-bit weights with good methods. Quantization-aware training inserts fake-quantization in the forward pass and trains through the rounding with the straight-through estimator; it recovers accuracy at low bit widths but costs a training run.

**GPTQ** quantizes a layer's weights one column at a time and, after each column, updates the not-yet-quantized columns to compensate for the error, using second-order information from the layer's inputs (the inverse Hessian of the layer-wise reconstruction loss). It reaches 3–4-bit weights for large models in GPU-hours.

**AWQ** observes that a small fraction of weight channels matter most, namely those that multiply large activations. Rather than keep them in higher precision, it scales those channels up before quantization (and the activations down), searching per-layer scales on calibration data, which protects them with no mixed-precision kernel.

**SmoothQuant** (above) enables W8A8 by smoothing activations with per-channel scales folded into the previous layer, so both operands of the matmul can use INT8 tensor cores.

**KV-cache compression.** The cache is `2 × layers × kv_heads × head_dim × bytes` per token ([chapter 33](33_llm_system_design.md)). Grouped-query or multi-latent attention shrinks the head count or dimension by design; FP8 or INT4 cache quantization halves or quarters the bytes; paging removes fragmentation; eviction or windowing drops old tokens at some quality cost.

<div class="lab" data-lab="kvcache"></div>

**Sparsity and pruning.** Unstructured sparsity zeroes individual weights and gives high sparsity at little accuracy cost, but dense hardware cannot exploit it. **2:4** semi-structured sparsity (two non-zeros in every four) is supported by NVIDIA sparse tensor cores for up to about 2× math throughput ([chapter 46](46_model_optimization_coding.md) implements the mask). **Structured** pruning removes whole heads, channels or layers and speeds up any hardware, but needs recovery training. Scores range from magnitude, to Wanda's |weight| × ‖input activation‖, to SparseGPT's second-order reconstruction.

**Distillation** trains a small student to match a teacher's softened output distribution (temperature T, loss scaled by T²), often alongside the true labels; for LLMs, on-policy variants train on the student's own generations. It is the only technique here that changes the architecture freely.

## A back-of-the-envelope you should be able to do aloud

```python
def serve_memory_gb(params_b, w_bytes, layers, kv_heads, head_dim, kv_bytes, ctx, seqs):
    weights = params_b * 1e9 * w_bytes
    kv = 2 * layers * kv_heads * head_dim * kv_bytes * ctx * seqs
    return weights / 1e9, kv / 1e9

# a Llama-3-70B-like shape: 80 layers, 8 KV heads (GQA), head_dim 128
for name, wb, kb in [("BF16 weights, BF16 KV", 2, 2), ("FP8 weights, FP8 KV", 1, 1), ("INT4 weights, FP8 KV", 0.5, 1)]:
    w, kv = serve_memory_gb(70, wb, 80, 8, 128, kb, ctx=8192, seqs=32)
    print(f"{name:22s} weights {w:6.1f} GB + KV {kv:5.1f} GB = {w + kv:6.1f} GB -> {(w + kv) / 80:4.1f} x 80 GB GPUs")
```

```text
BF16 weights, BF16 KV  weights  140.0 GB + KV  85.9 GB =  225.9 GB ->  2.8 x 80 GB GPUs
FP8 weights, FP8 KV    weights   70.0 GB + KV  42.9 GB =  112.9 GB ->  1.4 x 80 GB GPUs
INT4 weights, FP8 KV   weights   35.0 GB + KV  42.9 GB =   77.9 GB ->  1.0 x 80 GB GPUs
```

The INT4 line fits in one 80 GB GPU only on paper: activations, the runtime and fragmentation need several gigabytes more, so in practice you would serve fewer concurrent sequences, a shorter context, or use two GPUs. Notice that at this load the KV cache is already larger than the INT4 weights, which is why KV-cache compression matters as much as weight quantization for long-context serving.

## Rapid fire

These come up in almost every optimization interview. Answer each aloud in under a minute before opening it.

<details class="check" markdown="1"><summary>Why does INT4 weight-only quantization speed up decode but barely help prefill?</summary>

Decode at small batch is memory-bound: time is dominated by reading the weights, so reading a quarter of the bytes gives close to a proportional speed-up. Prefill is compute-bound, and weight-only kernels dequantize to BF16 and do BF16 arithmetic, so the math does not get faster.
</details>

<details class="check" markdown="1"><summary>FP8 E4M3 or E5M2 for activations, and why?</summary>

E4M3 for weights and activations, because the extra mantissa bit gives better precision and per-tensor or per-block scaling handles the range. E5M2's wider range suits gradients, whose magnitudes vary more.
</details>

<details class="check" markdown="1"><summary>Your INT8 model's accuracy dropped 4 points. How do you debug it?</summary>

Measure per-layer sensitivity: quantize one layer at a time (or dequantize one at a time) and compare outputs with the float model (cosine similarity or SQNR per layer). Look at activation ranges for outlier channels. Try finer granularity or different calibration (percentile or MSE rather than min-max), keep the most sensitive layers (often the first, the last and some attention projections) in higher precision, and fall back to SmoothQuant or QAT if needed. Check the calibration data matches the deployment distribution.
</details>

<details class="check" markdown="1"><summary>What does the straight-through estimator do, and why is it needed?</summary>

Rounding has zero gradient almost everywhere, so training through fake quantization would get no signal. The STE treats rounding as the identity in the backward pass (usually passing gradients only inside the clipping range), so weights still receive useful updates.
</details>

<details class="check" markdown="1"><summary>When does speculative decoding not help?</summary>

When the draft model's tokens are often rejected (a poor draft or a high-entropy task), when the system is already compute-bound at large batch so verification is not nearly free, or when the draft is so large that its own cost eats the gain.
</details>

<details class="check" markdown="1"><summary>Why does unstructured 50% sparsity often give no speed-up on a GPU?</summary>

Dense tensor cores do the same work whether a value is zero or not, and sparse formats add index overhead and irregular memory access. Speed-ups need either a pattern the hardware understands (2:4) or very high sparsity with specialised kernels.
</details>

## Key Takeaways

- Identify the bottleneck first: capacity, bandwidth or arithmetic; decode is bandwidth-bound, prefill is compute-bound.
- Formats trade range (exponent) for precision (mantissa); microscaling formats add block scales to make 4–8-bit elements usable.
- Granularity of scales matters as much as bits; outliers are the core difficulty for activations.
- GPTQ compensates errors with second-order information; AWQ protects salient channels by scaling; SmoothQuant moves difficulty from activations to weights.
- Shrink the KV cache by design (GQA/MLA), by format (FP8/INT4) and by management (paging, eviction).

## References

| Source | What it covers |
|---|---|
| Benoit Jacob et al., "Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference", *CVPR* 2018 | Affine quantization and QAT |
| Tim Dettmers et al., "LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale", *NeurIPS* 2022 | Outlier features in LLM activations |
| Elias Frantar et al., "GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers", *ICLR* 2023 | GPTQ |
| Ji Lin et al., "AWQ: Activation-aware Weight Quantization for LLM Compression and Acceleration", *MLSys* 2024 | AWQ |
| Guangxuan Xiao et al., "SmoothQuant: Accurate and Efficient Post-Training Quantization for Large Language Models", *ICML* 2023 | SmoothQuant |
| Saleh Ashkboos et al., "QuaRot: Outlier-Free 4-Bit Inference in Rotated LLMs", 2024 | Rotation-based quantization |
| Paulius Micikevicius et al., "FP8 Formats for Deep Learning", 2022 | E4M3 and E5M2 |
| [Open Compute Project, OCP Microscaling Formats (MX) Specification v1.0, 2023](https://www.opencompute.org/documents/ocp-microscaling-formats-mx-v1-0-spec-final-pdf) | MX block formats |
| Elias Frantar and Dan Alistarh, "SparseGPT", *ICML* 2023; Mingjie Sun et al., "A Simple and Effective Pruning Approach for Large Language Models (Wanda)", *ICLR* 2024 | One-shot LLM pruning |
| Asit Mishra et al., "Accelerating Sparse Deep Neural Networks", 2021 | 2:4 sparsity on NVIDIA tensor cores |
| Geoffrey Hinton, Oriol Vinyals and Jeff Dean, "Distilling the Knowledge in a Neural Network", 2015 | Knowledge distillation |
| Yaniv Leviathan, Matan Kalman and Yossi Matias, "Fast Inference from Transformers via Speculative Decoding", *ICML* 2023 | Speculative decoding |

**Next:** [Model Optimization: Coding Drills →](46_model_optimization_coding.md)
