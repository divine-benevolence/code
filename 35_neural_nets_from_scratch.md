---
title: "Neural Nets from Scratch"
description: "Forward and backward passes by hand in NumPy: a two-layer MLP with softmax cross-entropy, the (p − y) gradient, numerical gradient checking, conv2d with output-size arithmetic and im2col, batch normalisation, dropout, Adam, and the same pieces as a PyTorch module and custom autograd function."
related:
  - { id: tr-backprop, why: "Backpropagation and autograd from the Training guide, derived carefully." }
  - { id: pt-autograd, why: "How PyTorch's autograd records and replays operations." }
  - { id: pt-cnn, why: "CNNs in PyTorch: layers, shapes and training." }
  - { id: tr-optim, why: "Optimizers in depth: SGD, momentum, Adam, AdamW and schedules." }
  - { id: math-ai, why: "Matrix calculus and autodiff, the maths behind every gradient here." }
---

# Neural Nets from Scratch

> **The one-sentence version:** every layer is a pair of functions. **Forward** computes outputs and caches what backward needs; **backward** takes the gradient of the loss with respect to its outputs and returns the gradients with respect to its inputs and parameters. Get the shapes right, check one gradient numerically, and you can build any network.

**Reach for it when the problem says:**

<ul class="cues">
<li>implement backprop for an MLP</li>
<li>derive the softmax cross-entropy gradient</li>
<li>implement conv2d, output shape?</li>
<li>implement batch norm / dropout / Adam</li>
<li>write a custom autograd function</li>
<li>why is my loss NaN?</li>
</ul>

## A two-layer MLP, forward and backward

For logits `z` and one-hot labels `y`, the gradient of mean softmax cross-entropy with respect to the logits is simply **(softmax(z) − y) / n**. Everything else is the chain rule through matrix products: for `h = x W`, `dW = xᵀ dh` and `dx = dh Wᵀ`.

```python
import numpy as np

def softmax(z):
    z = z - z.max(axis=1, keepdims=True)                # stability: shift by the row max
    e = np.exp(z); return e / e.sum(axis=1, keepdims=True)

def forward(params, X):
    W1, b1, W2, b2 = params
    h = X @ W1 + b1                                     # (n, H)
    a = np.maximum(h, 0)                                # ReLU
    z = a @ W2 + b2                                     # (n, C)
    return z, (X, h, a)

def loss_and_grads(params, X, y):
    W1, b1, W2, b2 = params
    z, (X, h, a) = forward(params, X)
    p = softmax(z); n = len(X)
    loss = -np.log(p[np.arange(n), y] + 1e-12).mean()
    dz = p.copy(); dz[np.arange(n), y] -= 1; dz /= n    # (p - onehot) / n
    dW2, db2 = a.T @ dz, dz.sum(0)
    da = dz @ W2.T
    dh = da * (h > 0)                                   # ReLU gate
    dW1, db1 = X.T @ dh, dh.sum(0)
    return loss, [dW1, db1, dW2, db2]

def grad_check(params, X, y, i=0, eps=1e-5):            # compare one parameter tensor numerically
    _, g = loss_and_grads(params, X, y)
    P = params[i]; num = np.zeros_like(P)
    for idx in np.ndindex(P.shape):
        old = P[idx]
        P[idx] = old + eps; lp, _ = loss_and_grads(params, X, y)
        P[idx] = old - eps; lm, _ = loss_and_grads(params, X, y)
        P[idx] = old; num[idx] = (lp - lm) / (2 * eps)
    return np.abs(num - g[i]).max() / (np.abs(num).max() + np.abs(g[i]).max())

rng = np.random.default_rng(0)
X = rng.normal(size=(300, 2)); y = ((X[:, 0] ** 2 + X[:, 1] ** 2) > 1.2).astype(int)   # a circle: not linear
params = [rng.normal(0, np.sqrt(2 / 2), (2, 32)), np.zeros(32), rng.normal(0, np.sqrt(2 / 32), (32, 2)), np.zeros(2)]
print("relative gradient error W1:", f"{grad_check(params, X[:20], y[:20], 0):.1e}")
for step in range(2000):
    loss, g = loss_and_grads(params, X, y)
    for P, G in zip(params, g): P -= 0.5 * G
acc = (forward(params, X)[0].argmax(1) == y).mean()
print(f"loss {loss:.3f}  train accuracy {acc:.3f}")
```

```text
relative gradient error W1: 7.5e-11
loss 0.015  train accuracy 1.000
```

<div class="callout listen" markdown="1">
The **gradient check** is the strongest verification signal in an ML coding round. A relative error around 1e-7 to 1e-9 says the analytic gradient is right; 1e-3 or worse means a bug. Mention that you would check on a tiny batch in float64, because the finite differences are noisy in float32.
</div>

## Convolution

<div class="trace" data-trace="conv2d"></div>

The output size along each spatial dimension is **⌊(N + 2P − K) / S⌋ + 1** for input N, padding P, kernel K and stride S. In code, **im2col** unrolls every receptive field into a column so the whole convolution becomes one matrix product, which is how many libraries implement it on CPUs.

```python
import numpy as np

def conv2d_naive(x, w, stride=1, pad=0):              # x: (C, H, W), w: (F, C, K, K)
    C, H, W_ = x.shape; F, _, K, _ = w.shape
    x = np.pad(x, ((0, 0), (pad, pad), (pad, pad)))
    Ho, Wo = (H + 2 * pad - K) // stride + 1, (W_ + 2 * pad - K) // stride + 1
    out = np.zeros((F, Ho, Wo))
    for f in range(F):
        for i in range(Ho):
            for j in range(Wo):
                patch = x[:, i * stride:i * stride + K, j * stride:j * stride + K]
                out[f, i, j] = (patch * w[f]).sum()
    return out

def conv2d_im2col(x, w, stride=1, pad=0):
    C, H, W_ = x.shape; F, _, K, _ = w.shape
    x = np.pad(x, ((0, 0), (pad, pad), (pad, pad)))
    Ho, Wo = (H + 2 * pad - K) // stride + 1, (W_ + 2 * pad - K) // stride + 1
    cols = np.lib.stride_tricks.sliding_window_view(x, (K, K), axis=(1, 2))[:, ::stride, ::stride]  # (C, Ho, Wo, K, K)
    cols = cols.transpose(1, 2, 0, 3, 4).reshape(Ho * Wo, C * K * K)                               # one row per output pixel
    return (cols @ w.reshape(F, -1).T).T.reshape(F, Ho, Wo)

rng = np.random.default_rng(0)
x, w = rng.normal(size=(3, 9, 9)), rng.normal(size=(4, 3, 3, 3))
for s, p in [(1, 0), (2, 1)]:
    a, b = conv2d_naive(x, w, s, p), conv2d_im2col(x, w, s, p)
    print(f"stride {s} pad {p}: out {a.shape}, im2col matches: {np.allclose(a, b)}")
```

```text
stride 1 pad 0: out (4, 7, 7), im2col matches: True
stride 2 pad 1: out (4, 5, 5), im2col matches: True
```

## Batch norm, dropout and Adam

```python
import numpy as np

def batchnorm_forward(x, gamma, beta, eps=1e-5):       # x: (n, d); training mode
    mu, var = x.mean(0), x.var(0)
    xhat = (x - mu) / np.sqrt(var + eps)
    return gamma * xhat + beta, (xhat, var, gamma, eps)

def batchnorm_backward(dout, cache):                    # the compact closed form
    xhat, var, gamma, eps = cache; n = len(xhat)
    dgamma, dbeta = (dout * xhat).sum(0), dout.sum(0)
    dxhat = dout * gamma
    dx = (n * dxhat - dxhat.sum(0) - xhat * (dxhat * xhat).sum(0)) / (n * np.sqrt(var + eps))
    return dx, dgamma, dbeta

def dropout(x, p, rng, train=True):                    # inverted dropout: scale at train time
    if not train or p == 0: return x
    mask = (rng.uniform(size=x.shape) >= p) / (1 - p)
    return x * mask

class Adam:
    def __init__(self, params, lr=1e-3, b1=0.9, b2=0.999, eps=1e-8):
        self.p, self.lr, self.b1, self.b2, self.eps, self.t = params, lr, b1, b2, eps, 0
        self.m = [np.zeros_like(x) for x in params]; self.v = [np.zeros_like(x) for x in params]
    def step(self, grads):
        self.t += 1
        for P, G, m, v in zip(self.p, grads, self.m, self.v):
            m[:] = self.b1 * m + (1 - self.b1) * G
            v[:] = self.b2 * v + (1 - self.b2) * G * G
            mh, vh = m / (1 - self.b1 ** self.t), v / (1 - self.b2 ** self.t)   # bias correction
            P -= self.lr * mh / (np.sqrt(vh) + self.eps)

rng = np.random.default_rng(0)
x = rng.normal(3, 2, size=(64, 5)); g, b = np.ones(5), np.zeros(5)
out, cache = batchnorm_forward(x, g, b)
dout = rng.normal(size=out.shape)
dx, _, _ = batchnorm_backward(dout, cache)
num = np.zeros_like(x); e = 1e-5
for idx in np.ndindex(x.shape):                         # check dx numerically
    xp = x.copy(); xp[idx] += e; xm = x.copy(); xm[idx] -= e
    num[idx] = ((batchnorm_forward(xp, g, b)[0] - batchnorm_forward(xm, g, b)[0]) * dout).sum() / (2 * e)
print(np.round(out.mean(0), 6) + 0.0, np.round(out.std(0), 3), f"bn grad error {np.abs(num - dx).max():.1e}")
print(round(dropout(np.ones((1000, 100)), 0.3, rng).mean(), 2))

w = np.array([5.0, -3.0]); opt = Adam([w], lr=0.1)       # minimise ||w||^2
for _ in range(200): opt.step([2 * w])
print(np.round(w, 3) + 0.0)
```

```text
[0. 0. 0. 0. 0.] [1. 1. 1. 1. 1.] bn grad error 3.1e-10
1.0
[0. 0.]
```

## The same thing in PyTorch

In PyTorch interviews you are usually asked to write the module and training loop cleanly, or a custom autograd function for an operation with a hand-derived backward.

```python
# no-run: requires PyTorch
import torch, torch.nn as nn, torch.nn.functional as F

class MLP(nn.Module):
    def __init__(self, d_in, hidden, n_classes, p_drop=0.1):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(d_in, hidden), nn.ReLU(), nn.Dropout(p_drop), nn.Linear(hidden, n_classes))
    def forward(self, x): return self.net(x)              # logits: F.cross_entropy applies log-softmax

class ClampedReLU(torch.autograd.Function):              # a custom op with a hand-written backward
    @staticmethod
    def forward(ctx, x, cap):
        ctx.save_for_backward(x); ctx.cap = cap
        return x.clamp(0, cap)
    @staticmethod
    def backward(ctx, g):
        (x,) = ctx.saved_tensors
        return g * ((x > 0) & (x < ctx.cap)), None        # no gradient for cap

def train(model, loader, epochs=3, lr=1e-3, device="cuda"):
    model.to(device); opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    for _ in range(epochs):
        model.train()
        for x, y in loader:
            x, y = x.to(device), y.to(device)
            loss = F.cross_entropy(model(x), y)
            opt.zero_grad(set_to_none=True); loss.backward(); opt.step()
    return model

# torch.autograd.gradcheck(ClampedReLU.apply, (torch.randn(8, dtype=torch.double, requires_grad=True), 1.0))
```

| Layer | Forward | Backward (given dout) |
|---|---|---|
| Linear `y = xW + b` | matrix product | `dW = xᵀ dout`, `db = Σ dout`, `dx = dout Wᵀ` |
| ReLU | `max(0, x)` | `dout · (x > 0)` |
| Softmax + cross-entropy | `−log p_y` | `(p − onehot(y)) / n` |
| Conv2d | sliding dot products | conv of dout with the kernel (dx), with the input (dW) |
| Batch norm | normalise over the batch | closed form above; three terms |
| Dropout (inverted) | `x · mask / (1 − p)` | `dout · mask / (1 − p)` |

<div class="callout pitfall" markdown="1">
**Loss is NaN.** In order of likelihood: an unstable softmax or log (subtract the max, use log-softmax), a learning rate that is too high, a division by a zero variance (missing ε), exploding gradients (clip them), or bad data (NaN or inf in the inputs). Check the first step's loss: for C balanced classes it should be close to ln C.
</div>

## Key Takeaways

- Each layer caches what backward needs; backward maps dout to dinputs and dparams.
- Softmax cross-entropy's gradient with respect to logits is `(p − y)/n`; compute softmax with the max subtracted.
- Always gradient-check one layer numerically, in float64, on a tiny batch.
- Conv output size is ⌊(N + 2P − K)/S⌋ + 1; im2col turns convolution into a matrix product.
- Adam keeps running first and second moments with bias correction; inverted dropout scales at training time so inference needs no change.

## Check Yourself

<details class="check" markdown="1"><summary>Derive why the gradient of softmax cross-entropy with respect to logit z_j is p_j − y_j.</summary>

L = −Σ y_k log p_k with p_k = e^{z_k}/Σ e^{z}. Then ∂ log p_k/∂z_j = δ_kj − p_j, so ∂L/∂z_j = −Σ y_k (δ_kj − p_j) = −y_j + p_j Σ y_k = p_j − y_j, because the one-hot labels sum to 1.
</details>

<details class="check" markdown="1"><summary>What is the output shape of a 3×3 convolution with stride 2 and padding 1 on a 224×224×64 input with 128 filters?</summary>

⌊(224 + 2 − 3)/2⌋ + 1 = 111 + 1 = 112, so the output is 112×112×128. The layer has 3·3·64·128 weights plus 128 biases, which is 73,856 parameters.
</details>

<details class="check" markdown="1"><summary>Why does batch norm behave differently at inference, and what bug does that cause?</summary>

At training time it normalises with the batch's mean and variance and updates running averages; at inference it uses the running averages, so outputs do not depend on other samples in the batch. Forgetting `model.eval()` makes inference use batch statistics, so predictions change with batch size and composition.
</details>

## References

| Source | What it covers |
|---|---|
| David Rumelhart, Geoffrey Hinton, Ronald Williams, "Learning representations by back-propagating errors", *Nature* 323, 1986 | Backpropagation |
| Sergey Ioffe and Christian Szegedy, "Batch Normalization", *ICML* 2015 | Batch norm |
| Nitish Srivastava et al., "Dropout: A Simple Way to Prevent Neural Networks from Overfitting", *JMLR* 15, 2014 | Dropout |
| Diederik Kingma and Jimmy Ba, "Adam: A Method for Stochastic Optimization", *ICLR* 2015 | Adam |
| Kaiming He et al., "Delving Deep into Rectifiers", *ICCV* 2015 | He initialisation, used in the MLP |
| [Stanford CS231n course notes](https://cs231n.github.io/) | Backprop, convolution and im2col, gradient checking |
| [PyTorch docs: extending torch.autograd](https://pytorch.org/docs/stable/notes/extending.html) | Custom autograd functions |

**Next:** [Transformers from Scratch →](36_transformers_from_scratch.md)
