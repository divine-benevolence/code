---
title: "Numerical & Performance Coding"
description: "Floating point that interviewers test: log-sum-exp, online softmax and the FlashAttention merge, Welford's running variance, Kahan summation and low-precision overflow; vectorising loops with broadcasting and einsum; strides and memory layout; blocked matrix multiply; and the roofline model for deciding whether a kernel is limited by memory or by compute."
related:
  - { id: vec-roof, why: "When vectorization pays off, with the roofline worked through." }
  - { id: vec-ml, why: "Vectorized ML kernels: matmul, softmax and attention." }
  - { id: lm-cuda, why: "CUDA, Triton and FlashAttention kernels for language models." }
  - { id: nv-cuda, why: "CUDA programming: threads, blocks, shared memory." }
  - { id: lm-dtypes, why: "Number formats from FP32 to FP4, and where each overflows." }
---

# Numerical & Performance Coding

> **The one-sentence version:** compute in a way that cannot overflow (subtract the max, work in log space, keep running statistics), move loops into array operations, and before optimising anything work out whether the code is limited by memory traffic or by arithmetic, because the two have different cures.

**Reach for it when the problem says:**

<ul class="cues">
<li>implement a numerically stable softmax / log-sum-exp</li>
<li>compute softmax in one pass / in tiles</li>
<li>running mean and variance over a stream</li>
<li>vectorise this loop</li>
<li>why is this kernel slow? is it memory-bound?</li>
<li>my fp16 training produces inf/NaN</li>
</ul>

## Stable reductions

`exp(1000)` overflows float64 and `exp(89)` already overflows float32. The fix is the identity `log Σ eˣⁱ = m + log Σ eˣⁱ⁻ᵐ` with `m = max xᵢ`, so every exponent is at most zero. **Online softmax** keeps the running max and rescales the running sum whenever the max grows, which gives the result in a single pass. The same rescaling lets two tiles' partial results be merged, which is the core trick of FlashAttention.

<div class="trace" data-trace="onlineSoftmax"></div>

```python
import numpy as np, math

def logsumexp(x):
    m = np.max(x); return m + np.log(np.sum(np.exp(x - m)))

def online_softmax(xs):                                  # one pass: running max m, running sum l
    m, l = -math.inf, 0.0
    for x in xs:
        m_new = max(m, x)
        l = l * math.exp(m - m_new) + math.exp(x - m_new)
        m = m_new
    return [math.exp(x - m) / l for x in xs]

def merge(a, b):                                         # combine (m, l, acc) of two tiles: FlashAttention's update
    (ma, la, acc_a), (mb, lb, acc_b) = a, b
    m = max(ma, mb); ca, cb = math.exp(ma - m), math.exp(mb - m)
    return m, la * ca + lb * cb, acc_a * ca + acc_b * cb

def tile_stats(s, v):                                    # scores s and values v of one tile
    m = s.max(); p = np.exp(s - m); return m, p.sum(), p @ v

x = np.array([1000.0, 1001.0, 1002.0])
with np.errstate(over="ignore", invalid="ignore"): naive = np.exp(x) / np.exp(x).sum()
print("naive softmax:", naive, "| stable logsumexp:", round(logsumexp(x), 4))
xs = [2, 1, 5, 3, 9, 4, 1, 8]
print([round(p, 4) for p in online_softmax(xs)])
rng = np.random.default_rng(0); s, v = rng.normal(size=8) * 3, rng.normal(size=(8, 4))
m, l, acc = merge(tile_stats(s[:4], v[:4]), tile_stats(s[4:], v[4:]))
ref = (np.exp(s - s.max()) / np.exp(s - s.max()).sum()) @ v
print("tiled attention row == full:", np.allclose(acc / l, ref))
```

```text
naive softmax: [nan nan nan] | stable logsumexp: 1002.4076
[0.0007, 0.0002, 0.0131, 0.0018, 0.7158, 0.0048, 0.0002, 0.2633]
tiled attention row == full: True
```

<div class="callout pitfall" markdown="1">
The naive softmax returns `nan`: `np.exp(1000.0)` is `inf` (NumPy normally prints a RuntimeWarning, silenced above), and `inf / inf` is `nan`. In an interview, say this out loud before writing the stable version.
</div>

## Running statistics and summation error

**Welford's algorithm** updates the mean and the sum of squared deviations one sample at a time; the textbook formula `E[x²] − E[x]²` cancels catastrophically when the mean is large compared with the spread. **Kahan summation** carries the rounding error of each addition into the next one.

```python
import numpy as np

class Welford:
    def __init__(self): self.n, self.mean, self.m2 = 0, 0.0, 0.0
    def push(self, x):
        self.n += 1; d = x - self.mean
        self.mean += d / self.n; self.m2 += d * (x - self.mean)
    @property
    def var(self): return self.m2 / self.n

def kahan_sum(xs):
    s = c = np.float32(0)
    for x in xs:
        y = np.float32(x) - c; t = s + y
        c = (t - s) - y; s = t
    return s

data = 1e9 + np.array([4.0, 7.0, 13.0, 16.0])           # large mean, variance 22.5
w = Welford()
for x in data: w.push(x)
naive = (data ** 2).mean() - data.mean() ** 2
print("true var 22.5 | welford", w.var, "| E[x^2]-E[x]^2", naive)

xs = np.full(100_000, 0.1, dtype=np.float32)
plain = np.float32(0)
for x in xs: plain += x
print("float32 sum of 100,000 x 0.1: loop", plain, "| kahan", kahan_sum(xs), "| float64", round(float(xs.astype(np.float64).sum()), 2))
print("float16 max", np.finfo(np.float16).max, "| float16(70000) ->", np.float16(70000.0), "| bfloat16 keeps float32's exponent range")
```

```text
true var 22.5 | welford 22.5 | E[x^2]-E[x]^2 -128.0
float32 sum of 100,000 x 0.1: loop 9998.557 | kahan 10000.0 | float64 10000.0
float16 max 6.55e+04 | float16(70000) -> inf | bfloat16 keeps float32's exponent range
```

## Vectorising

Loops in Python cost tens of nanoseconds per iteration; NumPy pushes the loop into C. The tools are **broadcasting** (align trailing dimensions; size-1 dimensions stretch), boolean masks, `np.add.at` for scatter-adds with repeated indices, and **einsum** to state a contraction by its indices.

```python
import numpy as np

rng = np.random.default_rng(0)
X, Y = rng.normal(size=(500, 16)), rng.normal(size=(300, 16))

def pdist_loop(X, Y):
    D = np.empty((len(X), len(Y)))
    for i in range(len(X)):
        for j in range(len(Y)): D[i, j] = ((X[i] - Y[j]) ** 2).sum()
    return D

def pdist_vec(X, Y):                                      # ||x - y||^2 = ||x||^2 - 2 x.y + ||y||^2
    return (X ** 2).sum(1)[:, None] - 2 * X @ Y.T + (Y ** 2).sum(1)[None, :]

print("pairwise distances agree:", np.allclose(pdist_loop(X[:50], Y[:40]), pdist_vec(X[:50], Y[:40])))

counts = np.zeros(5); idx = np.array([0, 1, 1, 3, 1])
counts[idx] += 1; print("fancy-index += :", counts, "(repeats collapse)")
counts = np.zeros(5); np.add.at(counts, idx, 1); print("np.add.at      :", counts)

Q, K = rng.normal(size=(2, 4, 6, 8)), rng.normal(size=(2, 4, 6, 8))   # (batch, heads, T, d)
S1 = np.einsum("bhqd,bhkd->bhqk", Q, K); S2 = Q @ K.transpose(0, 1, 3, 2)
print("einsum == matmul:", np.allclose(S1, S2), S1.shape)

A = np.arange(12, dtype=np.float32).reshape(3, 4)
print("strides", A.strides, "| transpose", A.T.strides, "contiguous?", A.T.flags["C_CONTIGUOUS"])
```

```text
pairwise distances agree: True
fancy-index += : [1. 1. 0. 1. 0.] (repeats collapse)
np.add.at      : [1. 3. 0. 1. 0.]
einsum == matmul: True (2, 4, 6, 6)
strides (16, 4) | transpose (4, 16) contiguous? False
```

## Blocking for the cache

A matrix multiply does 2n³ arithmetic on 3n² numbers, so in principle each number can be reused n times. A naive triple loop does not achieve that reuse because it streams whole rows and columns through the cache. **Blocking** (tiling) works on b×b sub-matrices that fit in fast memory: in a CPU's L1/L2 cache, or in a GPU's shared memory, where each thread block loads one tile of A and one of B, multiplies them and moves along the k dimension.

```python
import numpy as np

def matmul_blocked(A, B, b=32):
    n, k = A.shape; _, m = B.shape; C = np.zeros((n, m))
    for i in range(0, n, b):
        for j in range(0, m, b):
            for p in range(0, k, b):                     # one tile of A times one tile of B
                C[i:i + b, j:j + b] += A[i:i + b, p:p + b] @ B[p:p + b, j:j + b]
    return C

def intensity_gemm(n, bytes_per=2): return 2 * n ** 3 / (3 * n * n * bytes_per)      # FLOP per byte, ideal reuse
def intensity_tile(b, bytes_per=2): return 2 * b ** 3 / (2 * b * b * bytes_per)     # per tile pair loaded

rng = np.random.default_rng(0); A, B = rng.normal(size=(100, 70)), rng.normal(size=(70, 90))
print("blocked == A @ B:", np.allclose(matmul_blocked(A, B), A @ B))
for b in [16, 64, 128]: print(f"tile {b:3d}: {intensity_tile(b):5.0f} FLOP per byte loaded")
print(f"whole 4096^3 GEMM, BF16, perfect reuse: {intensity_gemm(4096):.0f} FLOP/byte")
```

```text
blocked == A @ B: True
tile  16:     8 FLOP per byte loaded
tile  64:    32 FLOP per byte loaded
tile 128:    64 FLOP per byte loaded
whole 4096^3 GEMM, BF16, perfect reuse: 1365 FLOP/byte
```

## The roofline

<div class="lab" data-lab="roofline"></div>

Attainable throughput is `min(peak FLOP/s, bandwidth × arithmetic intensity)`. The **ridge point** `peak / bandwidth` is the intensity a kernel needs before compute becomes the limit: about 295 FLOP/byte for an H100 SXM in dense BF16 (989 TFLOP/s over 3.35 TB/s). An elementwise add is far to the left; a large GEMM is to the right; **LLM decode at batch 1 has an intensity of about 1**, which is why it is limited by memory bandwidth and why weight quantization and batching both speed it up.

```python
peak, bw = 989e12, 3.35e12                              # H100 SXM, dense BF16, HBM3
ridge = peak / bw
def attainable(ai): return min(peak, bw * ai)

ops = {"elementwise add (3 tensors, BF16)": 1 / 3, "LLM decode, batch 1 (BF16 weights)": 1.0,
       "LLM decode, batch 64": 64.0, "GEMM 4096^3 (BF16)": 4096 / 3}
print(f"ridge point: {ridge:.0f} FLOP/byte")
for name, ai in ops.items():
    print(f"{name:38s} AI {ai:7.1f}  -> {attainable(ai) / 1e12:6.1f} TFLOP/s  ({'memory' if ai < ridge else 'compute'}-bound)")

params, bytes_per = 70e9, 2                             # 70B model, BF16 weights, batch 1
print(f"70B, batch 1: at most {bw / (params * bytes_per):.1f} tokens/s at 3.35 TB/s in BF16, {bw / (params * 0.5):.1f} with INT4 weights")
```

```text
ridge point: 295 FLOP/byte
elementwise add (3 tensors, BF16)      AI     0.3  ->    1.1 TFLOP/s  (memory-bound)
LLM decode, batch 1 (BF16 weights)     AI     1.0  ->    3.4 TFLOP/s  (memory-bound)
LLM decode, batch 64                   AI    64.0  ->  214.4 TFLOP/s  (memory-bound)
GEMM 4096^3 (BF16)                     AI  1365.3  ->  989.0 TFLOP/s  (compute-bound)
70B, batch 1: at most 23.9 tokens/s at 3.35 TB/s in BF16, 95.7 with INT4 weights
```

<div class="callout deeper" markdown="1">
These numbers assume one GPU reads all the weights. A 70B model in BF16 (140 GB) does not fit in one 80 GB H100, so in practice it is split across GPUs with tensor parallelism and the aggregate bandwidth grows with the GPU count. The bound is still the right first estimate: decode speed is roughly bandwidth divided by bytes read per token.
</div>

<div class="callout listen" markdown="1">
When asked "how would you speed this up?", interviewers listen for the order: **measure** (profile, find the hot spot), **classify** (memory- or compute-bound, from intensity), then **pick the cure** (fusion, lower precision and batching for memory-bound work; tensor cores, better tiling and occupancy for compute-bound work).
</div>

## Key Takeaways

- Subtract the max before `exp`; work in log space; prefer `log_softmax` to `log(softmax)`.
- Online softmax rescales the running sum when the max grows; the same merge combines tiles in FlashAttention.
- Welford for streaming variance; Kahan or pairwise summation for long float32 sums; float16 overflows at 65,504.
- Vectorise with broadcasting and einsum; use `np.add.at` for scatter with repeated indices.
- Roofline: attainable = min(peak, bandwidth × intensity); decode at batch 1 is memory-bound.

## Check Yourself

<details class="check" markdown="1"><summary>Why does bfloat16 rarely overflow in training where float16 does?</summary>

bfloat16 has 8 exponent bits, the same as float32, so its range reaches about 3.4 × 10³⁸. float16 has 5 exponent bits and tops out at 65,504, so activations and gradients overflow unless loss scaling is used. bfloat16 pays for its range with only 7 mantissa bits.
</details>

<details class="check" markdown="1"><summary>A kernel reads two float32 vectors of length n and writes their elementwise product. What is its arithmetic intensity, and what limits it?</summary>

n multiplications over 3 × 4n = 12n bytes, so 1/12 FLOP per byte. That is far below any GPU's ridge point, so it is memory-bound: the cure is to fuse it with neighbouring operations so the data is read once, not to optimise the arithmetic.
</details>

<details class="check" markdown="1"><summary>Batch-1 decode of a 7B model in BF16 on a GPU with 3.35 TB/s of bandwidth: roughly what is the best-case token rate?</summary>

Each token reads all 14 GB of weights, so at most 3.35e12 / 14e9 ≈ 240 tokens per second, ignoring the KV cache and overheads. In INT4 the weights are 3.5 GB and the bound rises to about 960 tokens per second.
</details>

## References

| Source | What it covers |
|---|---|
| Maxim Milakov and Natalia Gimelshein, "Online normalizer calculation for softmax", 2018 | Online softmax |
| Tri Dao et al., "FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness", *NeurIPS* 2022 | Tiled attention with the softmax merge |
| B. P. Welford, "Note on a Method for Calculating Corrected Sums of Squares and Products", *Technometrics* 4(3), 1962 | Welford's algorithm |
| William Kahan, "Further remarks on reducing truncation errors", *CACM* 8(1), 1965 | Compensated summation |
| David Goldberg, "What Every Computer Scientist Should Know About Floating-Point Arithmetic", *ACM Computing Surveys* 23(1), 1991 | Floating-point error |
| Samuel Williams, Andrew Waterman and David Patterson, "Roofline: An Insightful Visual Performance Model for Multicore Architectures", *CACM* 52(4), 2009 | The roofline model |
| [NVIDIA H100 Tensor Core GPU datasheet](https://www.nvidia.com/en-us/data-center/h100/) | H100 SXM peak throughput and HBM3 bandwidth |
| [NumPy documentation: broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html) | Broadcasting rules |

**Next:** [Part V, the Toolbox: NumPy →](toolbox/numpy.md)
