---
title: "Back-of-the-Envelope Estimation"
description: "The numbers and shortcuts for sizing a system in two minutes: powers of two and ten, seconds per day, latency ratios, per-server throughput, QPS, storage and bandwidth, with a worked estimate and a live calculator. Includes GPU-era numbers for ML serving."
related:
  - { id: chips-mem, why: "The memory wall and bandwidth numbers behind the latency list." }
  - { id: swe-perf, why: "Measuring real systems once the envelope says where to look." }
---

# Back-of-the-Envelope Estimation

> **The one-sentence version:** a day is about 10⁵ seconds, so a million events a day is about 12 per second. With a handful of such anchors you can size QPS, storage, bandwidth and server count in two minutes, and every later design decision can point back to a number.

**Reach for it when:**

<ul class="cues">
<li>the interviewer gives you daily active users</li>
<li>you need to justify a cache, a shard or a queue</li>
<li>"how many servers?"</li>
<li>"how much storage over five years?"</li>
<li>"will it fit in memory?"</li>
</ul>

## The anchors

| Quantity | Value | Use |
|---|---|---|
| Seconds in a day | 86,400 ≈ 10⁵ | events/day ÷ 10⁵ = events/s |
| Seconds in a year | ≈ 3·10⁷ | yearly totals |
| 1 million / day | ≈ 12 per second | quick conversion |
| 1 billion / day | ≈ 12,000 per second | quick conversion |
| Peak ÷ average | 2–10×, often 3× | provision for peaks |
| 2¹⁰, 2²⁰, 2³⁰, 2⁴⁰ | ≈ 10³, 10⁶, 10⁹, 10¹² (KB, MB, GB, TB) | storage |
| A request to a typical stateless service | 1,000–10,000 per second per server | server counts |
| An in-memory cache node | ~100,000 simple operations per second | cache sizing |
| One relational primary | ~1,000s of writes per second, more with batching | when to shard |
| A server's RAM | 64–512 GB | will the hot set fit? |
| A modern data-centre GPU | 80–192 GB of HBM at 3–8 TB/s | LLM serving ([chapter 33](33_llm_system_design.md)) |

## Latency ratios

<figure class="plate" data-plate="latency"><div class="fig"></div><figcaption><b>The classic latency list, log scale.</b> Exact numbers drift with hardware; the ratios are what matter. Memory is about 200× slower than L1 cache, a same-datacentre round trip about 5,000× slower than memory, and a cross-continent round trip about 300× slower again. That is why caches sit next to the app and CDNs sit next to the user.</figcaption></figure>

## A worked estimate

*A photo-sharing service: 100 M daily active users, each uploads 0.2 photos and views 50 a day. Photos average 1 MB; metadata is 1 KB. Keep everything for 5 years with 3 replicas of metadata.*

```python
DAU = 100e6
uploads_day, views_day = DAU * 0.2, DAU * 50
day = 86_400
w_qps, r_qps = uploads_day / day, views_day / day
peak = 3
photo_tb_year = uploads_day * 365 * 1e6 / 1e12
meta_tb_5y = uploads_day * 365 * 5 * 1e3 * 3 / 1e12
egress_gbps = r_qps * peak * 1e6 * 8 / 1e9        # if every view fetched the full photo
servers = r_qps * peak / 5_000                     # metadata reads at 5k/s per server

print(f"writes {w_qps:,.0f}/s  reads {r_qps:,.0f}/s  (peak ×{peak}: {r_qps*peak:,.0f}/s)")
print(f"photos {photo_tb_year:,.0f} TB/year, metadata {meta_tb_5y:,.1f} TB over 5 years ×3 replicas")
print(f"egress at peak if uncached {egress_gbps:,.0f} Gbit/s → a CDN is mandatory")
print(f"metadata servers at peak: {servers:,.0f}")
```

```text
writes 231/s  reads 57,870/s  (peak ×3: 173,611/s)
photos 7,300 TB/year, metadata 109.5 TB over 5 years ×3 replicas
egress at peak if uncached 1,389 Gbit/s → a CDN is mandatory
metadata servers at peak: 35
```

The numbers decide the design. 230 writes per second fits one database primary, with room to spare. 58,000 reads per second (174,000 at peak) needs a cache in front of the metadata. About 1.4 Tbit/s of egress at peak, if every view fetched the full photo from the origin, is impractical without a CDN and resized thumbnails. And 7 PB of photos a year belongs in object storage, not a database.

## The calculator

Drag the inputs to see how each one moves the answer. Try the read-to-write ratio first: it is the number that most often changes the architecture.

<div class="lab" data-lab="bote"></div>

<div class="callout say" markdown="1">
"Let me round aggressively: 100 million users times 50 views is 5 billion a day; divided by 10⁵ seconds, that's 50,000 per second, call it 150,000 at peak. A cache node does about 100,000 operations a second, so a handful of cache nodes covers it." Rounding to one significant figure is expected; spending three minutes on exact arithmetic is not.
</div>

<div class="callout pitfall" markdown="1">
**Forgetting the peak, the replicas or the index.** Average load hides the peak (×2–10). Storage forgets replication (×3) and indexes (often +20–50 %). Bandwidth forgets that one page view can fetch many objects. State each multiplier as you apply it.
</div>

## Estimates for ML systems

| Question | Rule of thumb |
|---|---|
| Model weights in memory | parameters × bytes per parameter (BF16 = 2, FP8/INT8 = 1, INT4 = 0.5) |
| KV cache per token | 2 × layers × KV heads × head dim × bytes; try the [KV-cache lab](33_llm_system_design.md) |
| Decode speed, memory-bound | ≈ memory bandwidth ÷ bytes read per token (≈ the weights at batch 1) |
| Training compute | ≈ 6 × parameters × tokens FLOPs |
| Embedding index | vectors × dimension × 4 bytes (float32), before compression |
| Feature store reads | requests/s × features per request |

For example, an 8B-parameter model in BF16 is 16 GB of weights. At about 3.35 TB/s of memory bandwidth on an H100 SXM, batch-1 decoding reads all of them per token, so it peaks at roughly 3.35e12 / 16e9 ≈ 200 tokens per second. Batching raises total throughput because the same weight read serves many sequences. [Chapter 38](38_numerical_and_performance.md) has the roofline lab.

## Key Takeaways

- Anchors: a day ≈ 10⁵ s; 1 M/day ≈ 12/s; KB, MB, GB, TB ≈ 10³, 10⁶, 10⁹, 10¹² bytes.
- Compute average and peak QPS, storage over the retention period with replicas, and bandwidth.
- Let the numbers choose the components: one database, a cache, a CDN, object storage, shards.
- Round to one significant figure and state each multiplier.
- For LLMs: weights = parameters × bytes; batch-1 decode ≈ bandwidth ÷ weight bytes.

## Check Yourself

<details class="check" markdown="1"><summary>A service gets 2 billion requests a day. What is the average and a reasonable peak QPS?</summary>

2·10⁹ / 10⁵ ≈ 2·10⁴, so about 23,000 per second on average (using 86,400 s), and around 70,000 per second at a 3× peak.
</details>

<details class="check" markdown="1"><summary>Will 500 million user profiles of 2 KB each fit in a single cache node's memory?</summary>

500·10⁶ × 2·10³ B = 10¹² B = 1 TB, more than a typical node's 64–512 GB. Either cache only the hot fraction (often 10–20 % of users drive most reads), or shard the cache across several nodes with consistent hashing.
</details>

<details class="check" markdown="1"><summary>Why is a 70B-parameter model in BF16 not servable on one 80 GB GPU, and what are two fixes?</summary>

70·10⁹ × 2 B = 140 GB of weights alone, before any KV cache. Either shard it across GPUs with tensor parallelism (for example 2–4 GPUs), or quantize the weights to FP8 (70 GB, still tight with KV cache) or INT4 (35 GB). See [chapter 45](45_model_optimization_concepts.md).
</details>

## References

| Source | What it covers |
|---|---|
| Jeff Dean, "Designs, Lessons and Advice from Building Large Distributed Systems" (LADIS keynote, 2009) | The original "numbers everyone should know" |
| [Peter Norvig, "Teach Yourself Programming in Ten Years"](https://norvig.com/21-days.html) | A widely copied table of approximate timings |
| [NVIDIA H100 Tensor Core GPU datasheet](https://www.nvidia.com/en-us/data-center/h100/) | HBM capacity and bandwidth used in the ML estimates |
| Jared Kaplan et al., "Scaling Laws for Neural Language Models", arXiv:2001.08361, 2020 | The ≈ 6·N·D training-compute approximation |

**Next:** [Load Balancing, Caching & CDNs →](27_caching_and_load_balancing.md)
