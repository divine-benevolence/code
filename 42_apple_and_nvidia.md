---
title: "Spotlight: Apple & NVIDIA"
description: "Two hardware companies whose ML interviews reach below the framework: what candidates report about Apple's team-specific loops and NVIDIA's C++ and CUDA rounds; on-device ML design under memory, power and privacy budgets; weight palettization as Core ML does it; the GPU memory hierarchy; coalescing and shared-memory bank conflicts worked out in code; a warp-per-row matrix-vector kernel; parallel reduction; and the roofline."
related:
  - { id: nv-arch, why: "GPU microarchitecture: SMs, warps, tensor cores and memory." }
  - { id: nv-cuda, why: "CUDA programming from threads and blocks upward." }
  - { id: lm-cuda, why: "Writing and tuning kernels, Triton and FlashAttention." }
  - { id: chips-npu, why: "NPUs and edge AI: the hardware behind on-device ML." }
  - { id: inf-edge, why: "Inference on edge and embedded devices." }
---

# Spotlight: Apple & NVIDIA

> **The one-sentence version:** both companies build the hardware the models run on, so beyond the usual coding rounds their ML interviews ask whether you can reason about the machine: memory sizes, bandwidth, power, parallel execution and what compression does to them.

<div class="callout caveat" markdown="1">
Everything about interview formats here comes from public candidate reports and prep companies, cited at the end, not from Apple or NVIDIA. Both companies hire team by team, and loops differ widely. Use this as a map of likely topics, and ask your recruiter about your loop.
</div>

## Apple: what candidates report

- **Team-specific loops.** Exponent's guide describes the ML engineer loop as varying by team and seniority, usually three to six weeks from recruiter screen to decision, mixing ML fundamentals, coding and cross-functional work. Glassdoor's aggregate lists phone interviews, one-on-ones and skills tests as the most common stages.
- **Coding plus ML.** One reported loop had two LeetCode-style rounds and three ML or NLP rounds. A reported coding problem was a subset-sum variant ([chapter 16](16_dp_knapsack.md)).
- **ML system design for their own product.** Candidates report being asked to design an ML system for the team's product, with the constraints that come with it.
- **Background.** Exponent says many ML teams look for a PhD or master's in a quantitative field; this is a third-party claim, not an Apple requirement.

The theme that runs through Apple ML work, and so through its design questions, is **on-device inference**: the model runs on a phone or laptop with fixed memory, a power and thermal budget, and the expectation that personal data stays on the device.

### Designing for the device

| Constraint | Typical question | Levers |
|---|---|---|
| Memory | "Will a 3B-parameter model fit alongside the apps the user is running?" | Low-bit weights (4-bit, palettized), sharing weights between features via adapters |
| Latency | "Keystroke suggestions must appear within one frame" | Smaller models, caching, running on the Neural Engine, speculative or early-exit decoding |
| Power and heat | "Photo indexing must not drain the battery" | Run when charging, batch work, lower precision |
| Privacy | "Personalise without sending data to a server" | On-device fine-tuning or adapters, federated learning, differential privacy |
| Updates | "Ship a better model without a 2 GB download" | Small adapters, delta updates |

Apple's published description of its 2024 on-device foundation model (about 3B parameters) says the weights were compressed with **low-bit palettization**, a mix of 2-bit and 4-bit configurations averaging about 3.7 bits per weight. Palettization stores each weight as an index into a small table of values learned by clustering, which `coremltools` supports alongside pruning and linear quantization.

```python
import numpy as np

def palettize(W, bits=4, iters=25):                     # k-means on the weight values: a 2^bits-entry lookup table
    w = W.ravel(); k = 2 ** bits
    lut = np.quantile(w, (np.arange(k) + 0.5) / k)      # initialise at quantiles
    for _ in range(iters):
        idx = np.abs(w[:, None] - lut[None, :]).argmin(1)
        for j in range(k):
            if (idx == j).any(): lut[j] = w[idx == j].mean()
    return lut, idx.reshape(W.shape)

def uniform_sym(W, bits=4):                             # per-tensor symmetric linear quantization
    qmax = 2 ** (bits - 1) - 1; s = np.abs(W).max() / qmax
    return np.clip(np.round(W / s), -qmax, qmax) * s

def sqnr(W, Wq): return 10 * np.log10((W ** 2).mean() / ((W - Wq) ** 2).mean())

rng = np.random.default_rng(0)
W = rng.standard_t(df=4, size=(256, 256)) * 0.02          # heavy-tailed, like real weight matrices
lut, idx = palettize(W, 4)
print(f"4-bit uniform     SQNR {sqnr(W, uniform_sym(W, 4)):5.1f} dB")
print(f"4-bit palettized  SQNR {sqnr(W, lut[idx]):5.1f} dB  (16-entry table)")
for b in [16, 4, 3.7, 2]:
    print(f"3B params at {b:>4} bits/weight: {3e9 * b / 8 / 1e9:4.2f} GB")
```

```text
4-bit uniform     SQNR   5.9 dB
4-bit palettized  SQNR  15.3 dB  (16-entry table)
3B params at   16 bits/weight: 6.00 GB
3B params at    4 bits/weight: 1.50 GB
3B params at  3.7 bits/weight: 1.39 GB
3B params at    2 bits/weight: 0.75 GB
```

The palette spends its 16 levels where the weights are dense, near zero, instead of spacing them evenly out to the largest outlier, so it reconstructs the matrix far better at the same bit width. [Chapter 45](45_model_optimization_concepts.md) covers quantization granularity, which attacks the same outlier problem differently.

## NVIDIA: what candidates report

- **C++ for CUDA-heavy roles.** Guides say that if the role relies heavily on CUDA, expect the coding rounds in C++; some candidates report a take-home on parallel programming followed by a C++ round.
- **Deep-learning fundamentals.** Reported questions include dropout, batch normalisation, Adam and cross-entropy ([chapter 35](35_neural_nets_from_scratch.md)), recent transformer developments and parallel training methods.
- **CUDA kernels.** One candidate reports writing a CUDA matrix-vector product; others report reductions, tiling and memory-hierarchy questions.
- **Design then GPU efficiency.** Exponent describes LLM-focused roles opening with a design question such as an LRU cache ([chapter 22](22_design_a_data_structure.md)) and moving on to CUDA and multithreading for GPU efficiency.

### The memory hierarchy

<figure class="plate" data-plate="gpu"><div class="fig"></div><figcaption><b>Where data lives on an H100 SXM.</b> Registers per thread, shared memory per SM (up to 228 KB), a 50 MB L2 shared by 132 SMs, 80 GB of HBM3 at 3.35 TB/s, and NVLink at 900 GB/s to other GPUs. Each step down is larger and slower; kernels are fast when they reuse data in the upper levels.</figcaption></figure>

Two rules account for most kernel interview questions:

- **Coalescing.** The 32 threads of a warp should read consecutive addresses, so the hardware serves the warp with a few 32-byte sectors. Strided access multiplies the traffic.
- **Bank conflicts.** Shared memory has 32 banks, each 4 bytes wide. If several threads of a warp touch different addresses in the same bank, the accesses are serialised.

```python
from collections import Counter

def sectors_per_warp(stride, elem=4, warp=32, sector=32):    # global-memory traffic for one warp-wide load
    return len({(t * stride * elem) // sector for t in range(warp)})

def bank_conflict_degree(stride, banks=32, warp=32):          # shared memory: max threads hitting one bank
    return max(Counter((t * stride) % banks for t in range(warp)).values())

print("stride  sectors  efficiency | bank conflicts")
for s in [1, 2, 4, 8, 32, 33]:
    n = sectors_per_warp(s)
    print(f"{s:6d}  {n:7d}  {128 / (n * 32):9.0%} | {bank_conflict_degree(s):2d}-way")

# parallel reduction: interleaved addressing (thread t touches s[2*stride*t]) vs sequential (s[t])
print("interleaved round with stride 4 ->", bank_conflict_degree(2 * 4), "-way conflict; sequential addressing ->", bank_conflict_degree(1), "-way")
```

```text
stride  sectors  efficiency | bank conflicts
     1        4       100% |  1-way
     2        8        50% |  2-way
     4       16        25% |  4-way
     8       32        12% |  8-way
    32       32        12% | 32-way
    33       32        12% |  1-way
interleaved round with stride 4 -> 8 -way conflict; sequential addressing -> 1 -way
```

The last row of the table is the **padding trick**: a 32×32 tile stored with rows of 33 floats makes a column read touch 32 different banks. The reduction line is why the kernel below indexes `s[t] += s[t + stride]` rather than the textbook's interleaved version.

### Parallel reduction

<div class="trace" data-trace="reduction"></div>

```cuda
__global__ void reduce_sum(const float* x, float* out, int n) {
    extern __shared__ float s[];
    unsigned t = threadIdx.x, i = blockIdx.x * blockDim.x * 2 + t;
    float v = (i < n ? x[i] : 0.f) + (i + blockDim.x < n ? x[i + blockDim.x] : 0.f);  // add two on load
    s[t] = v;
    __syncthreads();
    for (unsigned stride = blockDim.x / 2; stride > 32; stride >>= 1) {
        if (t < stride) s[t] += s[t + stride];        // sequential addressing: no bank conflicts
        __syncthreads();
    }
    if (t < 32) {                                     // last warp: shuffles, no shared memory or barriers
        v = s[t] + s[t + 32];
        for (int off = 16; off > 0; off >>= 1) v += __shfl_down_sync(0xffffffff, v, off);
        if (t == 0) atomicAdd(out, v);                // combine blocks (or launch a second pass)
    }
}
// launch: reduce_sum<<<blocks, 256, 256 * sizeof(float)>>>(x, out, n);  blockDim must be a power of two >= 64
```

### Matrix-vector product

The naive kernel gives each thread one row. Then the 32 threads of a warp read `A[row * N + j]` for 32 different rows, a stride of N floats, which is the worst case in the table above. Giving **each row to a whole warp** makes the lanes read consecutive elements of one row, and a warp shuffle combines their partial sums.

```cuda
__global__ void matvec_warp_per_row(const float* A, const float* x, float* y, int M, int N) {
    int row  = blockIdx.x * (blockDim.x / 32) + threadIdx.x / 32;
    int lane = threadIdx.x % 32;
    if (row >= M) return;                             // whole warp exits together: row is per warp
    float sum = 0.f;
    for (int j = lane; j < N; j += 32)                // lanes read 32 consecutive floats: coalesced
        sum += A[(size_t)row * N + j] * x[j];
    for (int off = 16; off > 0; off >>= 1)
        sum += __shfl_down_sync(0xffffffff, sum, off);
    if (lane == 0) y[row] = sum;
}
// launch with 256 threads per block = 8 rows per block: matvec_warp_per_row<<<(M + 7) / 8, 256>>>(A, x, y, M, N);
```

<div class="callout listen" markdown="1">
**The follow-up is always "how fast can it go?"** A matrix-vector product reads every element of A once and does two FLOPs with it, so in FP32 its intensity is about 0.5 FLOP per byte. It is memory-bound on any GPU, and the right target is a large fraction of HBM bandwidth, not of peak FLOP/s. Say that before tuning anything. The same reasoning makes LLM decode memory-bound.
</div>

### The roofline

<div class="lab" data-lab="roofline"></div>

Switch the lab to "LLM decode" and raise the batch: the point slides right along the bandwidth slope until it meets the ridge, which is why batching requests is the first lever for decode throughput. [Chapter 38](38_numerical_and_performance.md) derives the model.

## Key Takeaways

- Apple ML loops are team-specific; expect coding, ML depth and on-device design under memory, latency, power and privacy budgets.
- Palettization (k-means lookup tables) fits heavy-tailed weights better than uniform levels at the same bit width.
- NVIDIA loops for CUDA roles expect C++, kernel reasoning and deep-learning fundamentals.
- Coalesce global loads across a warp; avoid shared-memory bank conflicts (sequential addressing, padding); finish reductions with warp shuffles.
- Matrix-vector products and decode are memory-bound: compare against bandwidth, not peak FLOP/s.

## Check Yourself

<details class="check" markdown="1"><summary>A 7B-parameter model must run on a phone with 8 GB of RAM shared with the OS and apps. What do you propose?</summary>

At 16 bits the weights alone are 14 GB, so it cannot fit. At about 4 bits they are 3.5 GB, which may fit but leaves little headroom; at 2–3 bits with palettization and quality recovery (QAT or adapters) the weights drop to roughly 2–2.6 GB. Also budget the KV cache and activations, and consider a smaller distilled model for latency-critical features, sending only harder requests to a larger model if the privacy design allows it.
</details>

<details class="check" markdown="1"><summary>Why does `if (row >= M) return;` not break the warp shuffle in the matrix-vector kernel?</summary>

`row` is the same for all 32 lanes of a warp, so either the whole warp returns or none of it does. `__shfl_down_sync(0xffffffff, …)` requires every lane named in the mask to participate; if lanes of one warp could exit separately, the mask would name lanes that are gone and the behaviour would be undefined.
</details>

<details class="check" markdown="1"><summary>How many 32-byte sectors does a warp read when each thread loads one float at stride 2, and what fraction of the traffic is useful?</summary>

The 32 threads span 32 × 2 × 4 = 256 bytes, which is 8 sectors, but only 128 of those 256 bytes are used, so efficiency is 50%.
</details>

## References

| Source | What it covers |
|---|---|
| [Exponent, Apple machine learning engineer interview guide](https://www.tryexponent.com/guides/apple-machine-learning-engineer-interview) | Reported Apple ML loop and timeline |
| [Glassdoor, Apple interview reviews (example report)](https://www.glassdoor.com/Interview/Apple-Interview-E1138-RVW83470630.htm) | Candidate-reported Apple ML questions |
| [Apple Machine Learning Research, "Introducing Apple's On-Device and Server Foundation Models", June 2024](https://machinelearning.apple.com/research/introducing-apple-foundation-models) | The on-device model and its low-bit palettization |
| [Core ML Tools, optimization overview](https://apple.github.io/coremltools/docs-guides/source/opt-overview.html) | Palettization, pruning and linear quantization in Core ML |
| [Exponent, NVIDIA software engineer interview guide](https://www.tryexponent.com/guides/nvidia-software-engineer-interview) | Reported NVIDIA formats, LRU cache then CUDA for LLM roles |
| [interviewing.io, NVIDIA interview questions](https://interviewing.io/nvidia-interview-questions) | C++ for CUDA-heavy roles |
| [igotanoffer, NVIDIA software engineer interview](https://igotanoffer.com/en/advice/nvidia-software-engineer-interview) | Reported NVIDIA process |
| [Glassdoor, NVIDIA interview reviews (example report)](https://www.glassdoor.com/Interview/NVIDIA-Interview-E7633-RVW46786522.htm) | Candidate-reported deep-learning and CUDA questions |
| [NVIDIA, CUDA C++ Programming Guide](https://docs.nvidia.com/cuda/cuda-c-programming-guide/) | Warps, shared memory, shuffles |
| [NVIDIA, CUDA C++ Best Practices Guide](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/) | Coalescing and bank conflicts |
| [Mark Harris, "Optimizing Parallel Reduction in CUDA", NVIDIA](https://developer.download.nvidia.com/assets/cuda/files/reduction.pdf) | The reduction kernel's successive optimisations |
| [NVIDIA H100 Tensor Core GPU](https://www.nvidia.com/en-us/data-center/h100/) | H100 SXM specifications |

**Next:** [Spotlight: OpenAI & Anthropic →](43_openai_and_anthropic.md)
