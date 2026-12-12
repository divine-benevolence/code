---
title: "Model Optimization: Coding Drills"
description: "The optimization coding questions, each runnable in NumPy: quantize and dequantize at tensor, channel and group granularity; calibrate activation ranges by min-max, percentile and MSE search; an INT8 matmul with INT32 accumulation and requantization; fake quantization with the straight-through estimator; GPTQ's error compensation on one layer; a 2:4 sparsity mask and Wanda's activation-aware score; the SmoothQuant transform; and a distillation loss."
related:
  - { id: q-formula, why: "The quantization formula derived step by step." }
  - { id: q-calib, why: "Calibration methods compared." }
  - { id: q-gptq, why: "GPTQ, including the Cholesky formulation used here." }
  - { id: q-kernels, why: "How INT8 and INT4 matmul kernels are built." }
  - { id: mo-sparse, why: "Sparsity patterns: unstructured, N:M and block." }
  - { id: mo-prune, why: "Magnitude, movement, SparseGPT and Wanda pruning." }
  - { id: tr-qat, why: "Quantization-aware training end to end." }
---

# Model Optimization: Coding Drills

> **The one-sentence version:** nearly every optimization coding question is a few lines of array code around one idea (a scale, a mask or an error-compensating update), and the interview is about getting the axes, rounding, clamping and accumulation types right, then measuring the error honestly.

**Reach for it when the problem says:**

<ul class="cues">
<li>implement per-channel / per-group quantization</li>
<li>write an INT8 GEMM with requantization</li>
<li>implement fake quantization with STE</li>
<li>implement 2:4 pruning</li>
<li>implement GPTQ / Wanda / SmoothQuant</li>
<li>write the distillation loss</li>
</ul>

## Quantize, dequantize, granularity

Decide the axis before writing anything. For a linear layer stored as `W` of shape `(out, in)`, **per-channel** means one scale per output row; **per-group** means one scale per block of `g` consecutive input columns within each row.

```python
import numpy as np

def quantize(x, bits=8, axis=None, group=None, sym=True):
    """Returns codes, scale, zero-point. axis: reduce over all but this axis; group: block size on the last axis."""
    shape = x.shape
    if group: x = x.reshape(*shape[:-1], shape[-1] // group, group)
    red = tuple(range(x.ndim)) if axis is None and not group else (-1 if group else tuple(i for i in range(x.ndim) if i != axis))
    if sym:
        qmax = 2 ** (bits - 1) - 1
        s = np.abs(x).max(axis=red, keepdims=True) / qmax; s = np.where(s == 0, 1, s); z = 0
        q = np.clip(np.round(x / s), -qmax, qmax)
    else:
        qmax = 2 ** bits - 1
        lo, hi = np.minimum(x.min(axis=red, keepdims=True), 0), np.maximum(x.max(axis=red, keepdims=True), 0)
        s = (hi - lo) / qmax; s = np.where(s == 0, 1, s); z = np.round(-lo / s)
        q = np.clip(np.round(x / s) + z, 0, qmax)
    return q, s, z, shape

def dequantize(q, s, z, shape): return ((q - z) * s).reshape(shape)

def sqnr(x, xh): return 10 * np.log10((x ** 2).mean() / ((x - xh) ** 2).mean())

rng = np.random.default_rng(0)
W = rng.normal(0, 0.02, (64, 256)); W[3, 17] = 0.5                  # one outlier weight
for name, kw in [("per-tensor", {}), ("per-channel", {"axis": 0}), ("per-group 32", {"group": 32})]:
    print(f"INT4 {name:13s} SQNR {sqnr(W, dequantize(*quantize(W, 4, **kw))):5.1f} dB")
relu = np.maximum(rng.normal(0.5, 1, 10000), 0)                      # one-sided activations
for sym in [True, False]:
    print(f"INT8 {'symmetric ' if sym else 'asymmetric'} on ReLU outputs: SQNR {sqnr(relu, dequantize(*quantize(relu, 8, sym=sym))):5.1f} dB")
```

```text
INT4 per-tensor    SQNR   1.2 dB
INT4 per-channel   SQNR  16.0 dB
INT4 per-group 32  SQNR  19.7 dB
INT8 symmetric  on ReLU outputs: SQNR  41.7 dB
INT8 asymmetric on ReLU outputs: SQNR  47.8 dB
```

## Calibrating activation ranges

Weights are known; activation ranges must be estimated from a calibration set. Min-max is hurt by rare large values; clipping at a percentile or at the threshold that minimises reconstruction error usually does better at low bit widths.

```python
import numpy as np

def fake_quant(x, clip, bits):                          # symmetric, clipped at +-clip
    qmax = 2 ** (bits - 1) - 1; s = clip / qmax
    return np.clip(np.round(x / s), -qmax, qmax) * s

def calibrate(x, bits, method):
    if method == "minmax": return np.abs(x).max()
    if method == "p99.9": return np.percentile(np.abs(x), 99.9)
    cands = np.linspace(0.05, 1, 96) * np.abs(x).max()               # "mse": search the clip threshold
    return cands[np.argmin([((x - fake_quant(x, c, bits)) ** 2).mean() for c in cands])]

rng = np.random.default_rng(1)
calib = rng.standard_t(df=3, size=20000)                # heavy tails, like transformer activations
test = rng.standard_t(df=3, size=20000)
for bits in [8, 4]:
    row = []
    for m in ["minmax", "p99.9", "mse"]:
        c = calibrate(calib, bits, m); e = test - fake_quant(test, c, bits)
        row.append(f"{m:6s} clip {c:5.2f} SQNR {10 * np.log10((test ** 2).mean() / (e ** 2).mean()):5.1f} dB")
    print(f"INT{bits}: " + " | ".join(row))
```

```text
INT8: minmax clip 38.98 SQNR  25.6 dB | p99.9  clip 13.79 SQNR  18.4 dB | mse    clip 35.47 SQNR  26.4 dB
INT4: minmax clip 38.98 SQNR   3.3 dB | p99.9  clip 13.79 SQNR   9.0 dB | mse    clip  8.58 SQNR  10.7 dB
```

## An integer matmul

Integer kernels multiply INT8 codes, **accumulate in INT32** (an INT8 product sum overflows INT16 after a few terms), then rescale the result with the product of the two scales, and often requantize it to INT8 for the next layer.

```python
import numpy as np

def qsym(x, axis):                                       # per-row (axis=1) or per-column (axis=0) symmetric INT8
    s = np.abs(x).max(axis=axis, keepdims=True) / 127
    return np.clip(np.round(x / s), -127, 127).astype(np.int8), s

rng = np.random.default_rng(2)
X, W = rng.normal(size=(16, 512)), rng.normal(0, 0.05, (512, 64))
qx, sx = qsym(X, axis=1)                                 # per-token scales, shape (16, 1)
qw, sw = qsym(W, axis=0)                                 # per-output-channel scales, shape (1, 64)
acc = qx.astype(np.int32) @ qw.astype(np.int32)          # INT32 accumulator
Y = acc * (sx * sw)                                      # dequantize: outer product of scales
ref = X @ W
print("max |acc|:", np.abs(acc).max(), "| fits int16?", np.abs(acc).max() < 2 ** 15)
print(f"relative error vs float: {np.linalg.norm(Y - ref) / np.linalg.norm(ref):.4f}")
qy, sy = qsym(Y, axis=1)                                 # requantize the output for the next INT8 layer
print("requantized output dtype:", qy.dtype, "scales shape:", sy.shape)
```

```text
max |acc|: 125666 | fits int16? False
relative error vs float: 0.0101
requantized output dtype: int8 scales shape: (16, 1)
```

## Fake quantization and the straight-through estimator

Quantization-aware training keeps float master weights and quantizes them in the forward pass. Rounding has zero gradient, so the backward pass treats it as the identity inside the clipping range: the **straight-through estimator**. At very low bit widths the scale matters as much as the weights, and **LSQ** learns it too, using the gradient of the quantizer with respect to the scale.

```python
import numpy as np

rng = np.random.default_rng(3)
X = rng.normal(size=(512, 8)); y = X @ rng.normal(size=8)
w0 = np.linalg.lstsq(X, y, rcond=None)[0]                # the float solution
bits = 2; qmax = 2 ** (bits - 1) - 1                     # three levels: -s, 0, +s

def fq(w, s): return np.clip(np.round(w / s), -qmax, qmax) * s
def loss(w, s): return ((X @ fq(w, s) - y) ** 2).mean()

def qat(learn_scale, steps=500, lr=0.1):
    w, s = w0.copy(), np.abs(w0).max() / qmax
    for t in range(steps):
        eta = lr * 0.5 * (1 + np.cos(np.pi * t / steps))           # cosine decay
        g = 2 * X.T @ (X @ fq(w, s) - y) / len(X)                  # dL/d(quantized w)
        v = w / s; inside = np.abs(v) <= qmax
        if learn_scale:                                             # LSQ: d fq / d s
            s -= 0.1 * eta * (g * np.where(inside, np.round(v) - v, np.sign(v) * qmax)).sum()
        w -= eta * g * inside                                       # STE: identity inside the clip range
    return loss(w, s)

print(f"2-bit weights: PTQ {loss(w0, np.abs(w0).max() / qmax):.3f} | QAT, fixed scale {qat(False):.3f} | QAT + learned scale (LSQ) {qat(True):.3f}")
```

```text
2-bit weights: PTQ 1.541 | QAT, fixed scale 1.831 | QAT + learned scale (LSQ) 0.676
```

The middle number is the honest lesson: training the weights through the STE with a scale fixed at the float maximum makes things worse here: the latent weights oscillate across rounding boundaries while the grid itself stays in the wrong place. Learning the scale moves the grid to where the weights need it, more than halving the loss.

## GPTQ on one layer

<div class="callout deeper" markdown="1">
GPTQ minimises the layer's **output** error ‖WX − ŴX‖², not the weight error. It quantizes one input column at a time; after each, it spreads that column's rounding error over the remaining columns, weighted by the inverse Hessian H⁻¹ with H = 2XXᵀ. Taking the Cholesky factor of H⁻¹ lets each update use one row of it.
</div>

```python
import numpy as np

def rtn(W, bits):                                        # round-to-nearest, per output channel
    qmax = 2 ** (bits - 1) - 1; s = np.abs(W).max(1, keepdims=True) / qmax
    return np.clip(np.round(W / s), -qmax, qmax) * s, s

def gptq(W, X, bits, damp=0.01):                         # W: (out, in), X: (in, n samples)
    W = W.copy(); qmax = 2 ** (bits - 1) - 1
    s = np.abs(W).max(1) / qmax                          # fix per-channel scales up front
    H = 2 * X @ X.T; H += damp * np.mean(np.diag(H)) * np.eye(len(H))
    U = np.linalg.cholesky(np.linalg.inv(H)).T           # upper Cholesky factor of H^-1
    Q = np.zeros_like(W)
    for i in range(W.shape[1]):
        Q[:, i] = np.clip(np.round(W[:, i] / s), -qmax, qmax) * s
        err = (W[:, i] - Q[:, i]) / U[i, i]
        W[:, i + 1:] -= np.outer(err, U[i, i + 1:])      # compensate in the columns not yet quantized
    return Q

rng = np.random.default_rng(4)
d_in, d_out, n = 128, 64, 2048
A = rng.normal(size=(d_in, d_in)) * 0.3 + np.eye(d_in)   # correlated input features, as in real layers
X = A @ rng.normal(size=(d_in, n)); W = rng.normal(0, 0.05, (d_out, d_in))
for bits in [4, 3]:
    out = lambda Wq: np.linalg.norm((W - Wq) @ X) / np.linalg.norm(W @ X)
    print(f"INT{bits}: output error RTN {out(rtn(W, bits)[0]):.4f} | GPTQ {out(gptq(W, X, bits)):.4f}")
```

```text
INT4: output error RTN 0.1198 | GPTQ 0.0862
INT3: output error RTN 0.2835 | GPTQ 0.1997
```

## 2:4 sparsity and Wanda

<div class="trace" data-trace="sparsity24"></div>

The 2:4 mask keeps the two largest-scoring weights in every group of four along the input dimension. With magnitude as the score, large weights survive even if their inputs are always small. **Wanda** scores each weight by `|W| × ‖X_j‖`, the size of the weight times the norm of the input feature it multiplies, which better predicts its effect on the output.

```python
import numpy as np

def mask_n_m(score, n=2, m=4):                           # keep the n largest scores in each group of m along axis 1
    g = score.reshape(score.shape[0], -1, m)
    drop = np.argsort(g, axis=-1)[..., : m - n]
    mask = np.ones_like(g, dtype=bool)
    np.put_along_axis(mask, drop, False, axis=-1)
    return mask.reshape(score.shape)

rng = np.random.default_rng(5)
d_in, d_out, n = 256, 128, 1024
feat_scale = np.exp(rng.normal(0, 1.0, d_in))            # some input features are much larger than others
X = rng.normal(size=(d_in, n)) * feat_scale[:, None]
W = rng.normal(0, 0.05, (d_out, d_in))
ref = W @ X
for name, score in [("magnitude", np.abs(W)), ("wanda", np.abs(W) * np.linalg.norm(X, axis=1)[None, :])]:
    M = mask_n_m(score)
    err = np.linalg.norm((W * M) @ X - ref) / np.linalg.norm(ref)
    print(f"2:4 by {name:9s}: sparsity {1 - M.mean():.0%}, every group has 2 non-zeros: {(M.reshape(-1, 4).sum(1) == 2).all()}, output error {err:.3f}")
```

```text
2:4 by magnitude: sparsity 50%, every group has 2 non-zeros: True, output error 0.393
2:4 by wanda    : sparsity 50%, every group has 2 non-zeros: True, output error 0.150
```

## SmoothQuant and the distillation loss

SmoothQuant divides activation channel j by `s_j = max|X_j|^α / max|W_j|^(1−α)` and multiplies the corresponding weight column by it. The product is unchanged, but the activations become much easier to quantize.

```python
import numpy as np

def q8_token(x):                                         # per-token INT8 fake-quant for activations (rows = tokens)
    s = np.abs(x).max(1, keepdims=True) / 127; return np.round(x / s) * s
def q8_chan(w):                                          # per-output-channel INT8 fake-quant for weights (W: in x out)
    s = np.abs(w).max(0, keepdims=True) / 127; return np.round(w / s) * s

rng = np.random.default_rng(6)
X = rng.normal(size=(64, 512)); X[:, [7, 99, 300]] *= 60   # three outlier channels, as in LLM activations
W = rng.normal(0, 0.05, (512, 256)); ref = X @ W
alpha = 0.5
s = np.abs(X).max(0) ** alpha / np.abs(W).max(1) ** (1 - alpha)
Xs, Ws = X / s, W * s[:, None]
print("exact transform:", np.allclose(Xs @ Ws, ref))
for name, (a, b) in {"W8A8 plain": (X, W), "W8A8 smoothed": (Xs, Ws)}.items():
    e = np.linalg.norm(q8_token(a) @ q8_chan(b) - ref) / np.linalg.norm(ref)
    print(f"{name:14s} relative output error {e:.4f}")

def kd_loss(student_logits, teacher_logits, labels, T=2.0, alpha=0.5):
    def log_softmax(z): z = z - z.max(1, keepdims=True); return z - np.log(np.exp(z).sum(1, keepdims=True))
    ls, lt = log_softmax(student_logits / T), log_softmax(teacher_logits / T)
    kl = (np.exp(lt) * (lt - ls)).sum(1).mean() * T * T    # T^2 keeps gradient size comparable across T
    ce = -log_softmax(student_logits)[np.arange(len(labels)), labels].mean()
    return alpha * kl + (1 - alpha) * ce

t = rng.normal(size=(8, 10)) * 3; y = t.argmax(1)
print(f"KD loss: student = teacher {kd_loss(t, t, y):.3f} (only the label term is left) | random student {kd_loss(rng.normal(size=(8, 10)), t, y):.3f}")
```

```text
exact transform: True
W8A8 plain     relative output error 0.0453
W8A8 smoothed  relative output error 0.0093
KD loss: student = teacher 0.184 (only the label term is left) | random student 3.193
```

## Key Takeaways

- Name the quantization axis first: per-channel is one scale per output row; per-group splits the input dimension.
- Clip activation ranges by percentile or MSE search; min-max wastes the grid on rare outliers.
- Integer GEMMs accumulate in INT32 and rescale by the outer product of the two scale vectors.
- QAT trains through rounding with the STE; at very low bit widths, learn the scale too (LSQ).
- GPTQ minimises output error by compensating each column's rounding in the remaining columns.
- 2:4 keeps two per four; Wanda's |W|·‖X‖ score beats magnitude when input scales vary.
- SmoothQuant is an exact rescaling that moves outlier difficulty from activations to weights.

## Check Yourself

<details class="check" markdown="1"><summary>Why can GPTQ beat round-to-nearest even though each individual weight ends up further from its float value?</summary>

The objective is the layer's output on real inputs, not the weights. Because input features are correlated, an error in one weight can be cancelled by adjusting weights that multiply correlated features. GPTQ deliberately moves the remaining weights to cancel the output error already introduced, so the sum of the errors largely cancels even though the per-weight error grows.
</details>

<details class="check" markdown="1"><summary>In the INT8 matmul, why are activation scales per token (row) and weight scales per output channel (column)?</summary>

Those are the two axes that survive the matrix product: Y[i, j] = Σ_k X[i, k] W[k, j], so a scale that depends only on i (the token) and one that depends only on j (the output channel) factor out of the sum as sx[i] · sw[j]. A scale that varied along k, the reduction axis, could not be pulled out of the integer accumulation.
</details>

<details class="check" markdown="1"><summary>What does α control in SmoothQuant?</summary>

How much of the activation range is moved into the weights. α = 0 leaves the activations unchanged; α = 1 flattens them completely and puts all the difficulty into the weights. Values around 0.5 balance the two, and models with stronger activation outliers use larger α.
</details>

## References

| Source | What it covers |
|---|---|
| Raghuraman Krishnamoorthi, "Quantizing deep convolutional networks for efficient inference: A whitepaper", 2018 | Granularity, calibration and QAT |
| Hao Wu et al., "Integer Quantization for Deep Learning Inference: Principles and Empirical Evaluation", NVIDIA, 2020 | Calibration methods and INT8 accumulation |
| Yoshua Bengio, Nicholas Léonard and Aaron Courville, "Estimating or Propagating Gradients Through Stochastic Neurons for Conditional Computation", 2013 | The straight-through estimator |
| Elias Frantar et al., "GPTQ", *ICLR* 2023 | Column-wise quantization with Cholesky-based error compensation |
| Mingjie Sun et al., "A Simple and Effective Pruning Approach for Large Language Models (Wanda)", *ICLR* 2024 | The \|W\|·‖X‖ pruning score |
| Asit Mishra et al., "Accelerating Sparse Deep Neural Networks", 2021 | 2:4 structured sparsity |
| Guangxuan Xiao et al., "SmoothQuant", *ICML* 2023 | Activation smoothing |
| Geoffrey Hinton, Oriol Vinyals and Jeff Dean, "Distilling the Knowledge in a Neural Network", 2015 | Temperature and the T² factor |
| Steven K. Esser et al., "Learned Step Size Quantization", *ICLR* 2020 | LSQ: learning the quantizer scale |
| [PyTorch, torchao](https://github.com/pytorch/ao) | Production quantization and sparsity for PyTorch (see the [TorchAO toolbox chapter](toolbox/torchao.md)) |

**Next:** [Model Optimization: System Design →](47_model_optimization_design.md)
