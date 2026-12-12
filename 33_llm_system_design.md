---
title: "LLM & GenAI System Design"
description: "Designing LLM products and LLM serving: prefill versus decode, TTFT and inter-token latency, KV-cache memory (live lab), continuous batching and paged attention, prefix caching, speculative decoding, quantization and model routing; RAG end to end (chunking, hybrid retrieval, reranking, evaluation); agents and tools; guardrails, evals and cost."
related:
  - { id: lm-serve, why: "Serving and deployment for language models in depth." }
  - { id: lm-kv, why: "KV-cache mechanics: what is stored, how it grows, how it is paged." }
  - { id: lm-rag, why: "Retrieval-augmented generation in depth." }
  - { id: inf-serve, why: "Inference serving and middleware: engines, routers, batching." }
  - { id: dp-rag, why: "RAG as a design pattern, with variants and failure modes." }
  - { id: agents-prod, why: "Deploying agents in production: tools, state, safety and evaluation." }
---

# LLM & GenAI System Design

> **The one-sentence version:** an LLM request has two phases with opposite bottlenecks: **prefill** processes the prompt in parallel and is compute-bound, while **decode** emits one token at a time and is memory-bandwidth-bound. Almost every serving technique, from batching and KV-cache paging to quantization and speculative decoding, exists to feed decode more work per byte read. Around the model, a GenAI product is retrieval, tools, guardrails and evaluation.

**Reach for it when the problem says:**

<ul class="cues">
<li>design a chatbot / assistant / copilot</li>
<li>design RAG over company documents</li>
<li>serve an LLM to many users, reduce cost</li>
<li>time to first token, tokens per second</li>
<li>long context, KV cache, GPU memory</li>
<li>hallucinations, safety, evaluation</li>
</ul>

## A RAG assistant, end to end

<div class="trace" data-trace="ragServe"></div>

| Component | Decisions to state |
|---|---|
| **Ingestion** | parsing (PDF, HTML, tables), chunking by structure (~300–800 tokens, with overlap), metadata (source, date, ACLs), re-indexing on change |
| **Retrieval** | dense embeddings + BM25 (hybrid) for names and codes; top-k ≈ 20–50 for recall; filter by permissions **before** ranking |
| **Reranking** | a cross-encoder keeps the best ~5: precision before tokens get expensive |
| **Generation** | a prompt with citations; instruct the model to abstain without evidence; stream the answer |
| **Guardrails** | input checks (prompt injection, PII), output checks (policy, grounding against the retrieved chunks) |
| **Evaluation** | retrieval recall@k on a labelled set; answer faithfulness and correctness (human + LLM-as-judge with spot checks); latency and cost per answer |

<div class="callout pitfall" markdown="1">
**Retrieval is the usual failure, not generation.** When answers are wrong, check first whether the right chunk was retrieved at all. Measure retrieval recall separately from answer quality, or you will tune prompts for a problem that lives in chunking or search.
</div>

## Serving: prefill, decode and the KV cache

| Metric | Meaning | Dominated by |
|---|---|---|
| **TTFT** (time to first token) | queueing + prefill of the prompt | prompt length, compute, queue depth |
| **ITL / TPOT** (time per output token) | one decode step | memory bandwidth, batch size |
| **Throughput** | tokens per second across all users | batching efficiency, KV-cache capacity |
| **Goodput** | requests per second that meet the latency SLO | all of the above |

During decode, every step reads the model weights and the KV cache of every sequence in the batch. The KV cache grows with context length and with the number of concurrent sequences, and it, not the weights, usually sets the batch size. Size it with the lab: switch the model from Llama 2 7B (no grouped-query attention) to Llama 3 8B (8 KV heads) and see the per-token cost drop by 4×.

<div class="lab" data-lab="kvcache"></div>

```python
def kv_bytes_per_token(layers, kv_heads, head_dim, bytes_per=2):
    return 2 * layers * kv_heads * head_dim * bytes_per          # K and V, every layer

models = {"Llama-2-7B (MHA)": (32, 32, 128), "Llama-3-8B (GQA)": (32, 8, 128), "Llama-3-70B (GQA)": (80, 8, 128)}
for name, (L, H, D) in models.items():
    per_tok = kv_bytes_per_token(L, H, D)
    print(f"{name:20s} {per_tok / 1024:6.0f} KiB/token   8k context × 32 seqs = {per_tok * 8192 * 32 / 2**30:6.1f} GiB")
```

```text
Llama-2-7B (MHA)        512 KiB/token   8k context × 32 seqs =  128.0 GiB
Llama-3-8B (GQA)        128 KiB/token   8k context × 32 seqs =   32.0 GiB
Llama-3-70B (GQA)       320 KiB/token   8k context × 32 seqs =   80.0 GiB
```

## Batching

Static batching waits for a full batch and holds every slot until the longest sequence finishes. **Continuous (in-flight) batching** schedules at the granularity of one decode step: a finished sequence leaves and a waiting one joins immediately. Compare the two schedulers.

<div class="trace" data-trace="batching"></div>

## The serving toolbox

| Technique | What it does | Trade-off |
|---|---|---|
| Continuous batching | refills slots every step | scheduler complexity |
| **PagedAttention** | KV cache in fixed-size blocks, like virtual memory | near-zero fragmentation, more sequences per GPU |
| **Prefix caching** | reuse the KV cache of a shared prompt prefix (system prompt, documents) | memory for cached prefixes; cache-aware routing |
| Chunked prefill | split long prompts so decode steps are not stalled | slightly higher TTFT for the long prompt |
| Prefill/decode disaggregation | separate GPU pools for the two phases | KV transfer between pools |
| **Speculative decoding** | a small draft model proposes k tokens; the large model verifies them in one pass | speed-up depends on the acceptance rate |
| **Quantization** | FP8/INT8/INT4 weights, FP8 KV cache | quality checks per task ([chapter 45](45_model_optimization_concepts.md)) |
| Tensor / pipeline parallelism | split a model that does not fit on one GPU | communication cost |
| Model routing / cascades | send easy requests to a small model | a router to build and evaluate |
| Semantic caching | reuse answers for near-identical prompts | staleness, wrong hits |

<div class="callout say" markdown="1">
"Decode at batch 1 is memory-bound: an 8B model in BF16 reads 16 GB per token, so on 3.35 TB/s we get roughly 200 tokens a second, whatever the compute. Batching 32 sequences reuses each weight read 32 times, so throughput rises almost linearly until the KV cache fills memory or we become compute-bound. That's why I'd start with continuous batching and paged KV, then FP8 to fit more sequences."
</div>

## Agents and tools

An agent is a loop: the model chooses a tool call, the system executes it, the result goes back into the context, and the loop repeats until the model answers. Design points: a typed tool schema; timeouts and budgets on steps and tokens; idempotent or confirmable side effects (never let a model send money without a check); state outside the context window; and tracing every step for debugging and evaluation.

## Evaluation and cost

- **Offline evals** before every model, prompt or retrieval change: a versioned set of real questions with references; task metrics; LLM-as-judge validated against human labels.
- **Online**: thumbs up/down, resolution rate, escalations, A/B tests; guardrail hit rates.
- **Cost per request** = input tokens × input price + output tokens × output price, or GPU-seconds × GPU price when self-hosting. Cut it with shorter prompts, prefix caching, routing to smaller models and quantization.

<div class="callout ai" markdown="1">
This is the design round most likely to be asked at OpenAI, Anthropic and any team building LLM products. Expect follow-ups on **multi-tenancy** (quotas per customer, priority classes, fairness under load) and on **safety** (prompt injection through retrieved documents, data leakage across tenants, output filtering). [Chapter 43](43_openai_and_anthropic.md) has practice prompts.
</div>

## Key Takeaways

- Prefill is compute-bound and sets TTFT; decode is memory-bound and sets per-token latency.
- KV-cache memory = 2 × layers × KV heads × head dim × bytes × tokens × sequences; it usually limits the batch.
- Continuous batching, paged KV, prefix caching, quantization and speculative decoding all raise useful work per byte read.
- In RAG, measure retrieval recall separately; use hybrid search, permission filters and a reranker.
- Evaluate offline before every change, track cost per request, and design guardrails and tenancy explicitly.

## Check Yourself

<details class="check" markdown="1"><summary>Why does grouped-query attention matter so much for serving cost?</summary>

The KV cache scales with the number of KV heads. Llama 3 8B uses 8 KV heads instead of 32, so each token's cache is 4× smaller than in a comparable multi-head model. That means 4× more concurrent sequences or 4× longer contexts in the same memory, and less memory traffic per decode step.
</details>

<details class="check" markdown="1"><summary>Users complain that responses take 6 seconds to start during peak hours, though tokens then stream quickly. What do you look at?</summary>

TTFT is high but ITL is fine, so look at queueing and prefill: queue depth and admission policy, long prompts (chunked prefill, prompt trimming), the prefix-cache hit rate for the shared system prompt, and whether decode-heavy batches are starving prefill. Fixes include autoscaling on queue time, prefix caching, chunked prefill and separate prefill capacity.
</details>

<details class="check" markdown="1"><summary>How does speculative decoding produce exactly the large model's output distribution?</summary>

The draft proposes k tokens; the target model scores all k positions in one forward pass. Each draft token is accepted with probability min(1, p_target / p_draft); at the first rejection, a token is resampled from the normalised residual distribution max(0, p_target − p_draft). This rejection-sampling scheme makes the output distribution identical to sampling from the target model alone.
</details>

## References

| Source | What it covers |
|---|---|
| Woosuk Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention", *SOSP* 2023 | PagedAttention and vLLM |
| Gyeong-In Yu et al., "Orca: A Distributed Serving System for Transformer-Based Generative Models", *OSDI* 2022 | Iteration-level (continuous) batching |
| Yaniv Leviathan, Matan Kalman, Yossi Matias, "Fast Inference from Transformers via Speculative Decoding", *ICML* 2023 | Speculative decoding |
| Joshua Ainslie et al., "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints", *EMNLP* 2023 | Grouped-query attention |
| Patrick Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", *NeurIPS* 2020 | RAG |
| Yinmin Zhong et al., "DistServe: Disaggregating Prefill and Decoding for Goodput-optimized LLM Serving", *OSDI* 2024 | Prefill/decode disaggregation and goodput |
| [Meta, Llama 3 model card](https://github.com/meta-llama/llama3/blob/main/MODEL_CARD.md) | Llama 3 architecture details used in the KV-cache numbers |

**Next:** [Classic ML from Scratch →](34_classic_ml_from_scratch.md)
