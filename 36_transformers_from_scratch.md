---
title: "Transformers from Scratch"
description: "The transformer pieces interviewers ask for, in NumPy: scaled dot-product attention with a causal mask, multi-head and grouped-query attention, RMSNorm and LayerNorm, rotary position embeddings, a pre-norm decoder block, a KV-cached decode loop that matches the full recompute, and temperature, top-k and top-p sampling."
related:
  - { id: lm-attn, why: "Attention in depth: SDPA, masking, multi-head and FlashAttention." }
  - { id: lm-gqa, why: "GQA, MQA and MLA: why the KV cache shrinks." }
  - { id: lm-kv, why: "KV-cache shapes and exact memory arithmetic." }
  - { id: lm-sample, why: "Decoding strategies and speculative decoding." }
  - { id: pt-tfm, why: "A transformer built from scratch in PyTorch." }
---

# Transformers from Scratch

> **The one-sentence version:** attention is `softmax(QKᵀ/√d + mask) V`; a decoder block is two residual sub-layers (attention, then an MLP) each behind a norm; and decoding reuses cached keys and values so each new token costs one row of work rather than a full recompute.

**Reach for it when the problem says:**

<ul class="cues">
<li>implement self-attention / multi-head attention</li>
<li>add a causal mask</li>
<li>implement a KV cache for generation</li>
<li>implement top-k / top-p sampling</li>
<li>implement RoPE, LayerNorm, RMSNorm</li>
<li>how much memory does the KV cache take?</li>
</ul>

## Attention, masks and heads

Shapes first, always: `x` is `(T, d_model)`; per head, `Q`, `K`, `V` are `(T, d_head)`; scores are `(T, T)`. The causal mask sets every entry above the diagonal to −∞ before the softmax, so a token sees only itself and earlier tokens. **Grouped-query attention** (GQA) gives several query heads one shared key/value head, which divides the KV cache by the group size.

```python
import numpy as np

def softmax(s, axis=-1):
    s = s - s.max(axis=axis, keepdims=True); e = np.exp(s)
    return e / e.sum(axis=axis, keepdims=True)

def attention(q, k, v, causal=True):                    # q: (h, Tq, d), k/v: (h, Tk, d)
    d = q.shape[-1]; Tq, Tk = q.shape[-2], k.shape[-2]
    s = q @ k.transpose(0, 2, 1) / np.sqrt(d)           # (h, Tq, Tk)
    if causal:                                          # query i (at absolute Tk-Tq+i) sees keys <= it
        mask = np.triu(np.ones((Tq, Tk), bool), k=Tk - Tq + 1)
        s = np.where(mask, -np.inf, s)
    return softmax(s) @ v

def mha(x, Wq, Wk, Wv, Wo, n_heads, n_kv_heads):        # GQA when n_kv_heads < n_heads
    T, D = x.shape; dh = D // n_heads; g = n_heads // n_kv_heads
    q = (x @ Wq).reshape(T, n_heads, dh).transpose(1, 0, 2)
    k = (x @ Wk).reshape(T, n_kv_heads, dh).transpose(1, 0, 2)
    v = (x @ Wv).reshape(T, n_kv_heads, dh).transpose(1, 0, 2)
    k, v = np.repeat(k, g, axis=0), np.repeat(v, g, axis=0)   # share each KV head across g query heads
    out = attention(q, k, v).transpose(1, 0, 2).reshape(T, D)
    return out @ Wo

rng = np.random.default_rng(0)
T, D, H, KVH = 5, 16, 4, 2
x = rng.normal(size=(T, D))
Wq, Wo = rng.normal(0, D ** -0.5, (D, D)), rng.normal(0, D ** -0.5, (D, D))
Wk, Wv = rng.normal(0, D ** -0.5, (D, D // H * KVH)), rng.normal(0, D ** -0.5, (D, D // H * KVH))
y = mha(x, Wq, Wk, Wv, Wo, H, KVH)
x2 = x.copy(); x2[-1] += 10                              # change only the LAST token
y2 = mha(x2, Wq, Wk, Wv, Wo, H, KVH)
print("output", y.shape, "| earlier rows unchanged by a future token:", np.allclose(y[:-1], y2[:-1]))
print("Wk shape", Wk.shape, "-> KV cache is", H // KVH, "x smaller than full multi-head")
```

```text
output (5, 16) | earlier rows unchanged by a future token: True
Wk shape (16, 8) -> KV cache is 2 x smaller than full multi-head
```

## Norms, RoPE and the decoder block

Modern decoders are **pre-norm**: `x = x + Attn(Norm(x))`, then `x = x + MLP(Norm(x))`. **RMSNorm** drops LayerNorm's mean subtraction and bias. **RoPE** rotates each pair of query/key dimensions by an angle proportional to position, so the dot product between a query at position m and a key at position n depends only on m − n.

```python
import numpy as np

def layernorm(x, g, b, eps=1e-5):
    mu, var = x.mean(-1, keepdims=True), x.var(-1, keepdims=True)
    return g * (x - mu) / np.sqrt(var + eps) + b

def rmsnorm(x, g, eps=1e-6):
    return g * x / np.sqrt((x * x).mean(-1, keepdims=True) + eps)

def rope(x, pos, base=10000.0):                         # x: (T, d) with d even; pos: (T,)
    d = x.shape[-1]; inv = base ** (-np.arange(0, d, 2) / d)
    ang = pos[:, None] * inv[None, :]                   # (T, d/2)
    c, s = np.cos(ang), np.sin(ang)
    x1, x2 = x[..., 0::2], x[..., 1::2]
    out = np.empty_like(x); out[..., 0::2] = x1 * c - x2 * s; out[..., 1::2] = x1 * s + x2 * c
    return out

def swiglu_mlp(x, W1, W3, W2):                          # the LLaMA-style gated MLP
    a = x @ W1; return ((a / (1 + np.exp(-a))) * (x @ W3)) @ W2

rng = np.random.default_rng(1)
q, k = rng.normal(size=8), rng.normal(size=8)
def score(m, n): return rope(q[None], np.array([m]))[0] @ rope(k[None], np.array([n]))[0]
print("RoPE scores depend only on m - n:", round(score(3, 1), 6), round(score(10, 8), 6), round(score(52, 50), 6))
x = rng.normal(3, 2, size=(2, 6))
print("layernorm row means", np.round(layernorm(x, 1, 0).mean(-1), 6) + 0.0, "| rmsnorm row rms", np.round(np.sqrt((rmsnorm(x, 1) ** 2).mean(-1)), 4))
```

```text
RoPE scores depend only on m - n: -1.107646 -1.107646 -1.107646
layernorm row means [0. 0.] | rmsnorm row rms [1. 1.]
```

## Decoding with a KV cache

<div class="trace" data-trace="kvDecode"></div>

During generation, the keys and values of past tokens never change, so you compute each token's `k` and `v` once and append them to a cache. The test every interviewer accepts: **cached decoding must produce exactly the same outputs as recomputing attention over the whole prefix**.

```python
import numpy as np

def softmax(s):
    s = s - s.max(-1, keepdims=True); e = np.exp(s); return e / e.sum(-1, keepdims=True)

class TinyDecoder:                                       # one attention layer, one head, for clarity
    def __init__(self, vocab, d, seed=0):
        r = np.random.default_rng(seed)
        self.E = r.normal(0, 1, (vocab, d)); self.Wq, self.Wk, self.Wv = (r.normal(0, d ** -0.5, (d, d)) for _ in range(3))
        self.d = d
    def full(self, toks):                                # recompute everything: O(T^2) per step
        x = self.E[toks]; q, k, v = x @ self.Wq, x @ self.Wk, x @ self.Wv
        s = q @ k.T / np.sqrt(self.d); s[np.triu(np.ones_like(s, bool), 1)] = -np.inf
        return (softmax(s) @ v) @ self.E.T              # logits for every position
    def step(self, tok, cache):                          # one new token: O(T) per step
        x = self.E[tok]; q = x @ self.Wq
        cache["k"].append(x @ self.Wk); cache["v"].append(x @ self.Wv)
        K, V = np.stack(cache["k"]), np.stack(cache["v"])
        return (softmax(q @ K.T / np.sqrt(self.d)) @ V) @ self.E.T

m = TinyDecoder(vocab=50, d=16)
prompt = [3, 14, 15, 9]
cache = {"k": [], "v": []}
for t in prompt[:-1]: m.step(t, cache)                   # prefill
toks = list(prompt); logits = m.step(toks[-1], cache)
for _ in range(6):                                       # greedy decode with the cache
    toks.append(int(logits.argmax())); logits = m.step(toks[-1], cache)
ref = list(prompt)
for _ in range(6): ref.append(int(m.full(ref)[-1].argmax()))
print("cached :", toks); print("full   :", ref); print("same:", toks == ref, "| cache rows:", len(cache["k"]))
```

```text
cached : [3, 14, 15, 9, 0, 4, 29, 4, 29, 6]
full   : [3, 14, 15, 9, 0, 4, 29, 4, 29, 6]
same: True | cache rows: 10
```

The cache size per token is `2 × layers × kv_heads × head_dim × bytes`; [chapter 33](33_llm_system_design.md) works it through for real models, and the lab there lets you vary every term.

## Sampling

<div class="lab" data-lab="sampling"></div>

**Temperature** divides the logits before the softmax (T < 1 sharpens, T > 1 flattens). **Top-k** keeps the k most likely tokens. **Top-p** (nucleus) keeps the smallest set whose cumulative probability reaches p. After filtering, renormalise and sample.

```python
import numpy as np

def sample(logits, temperature=1.0, top_k=None, top_p=None, rng=None):
    rng = rng or np.random.default_rng()
    if temperature == 0: return int(np.argmax(logits))   # greedy
    z = np.asarray(logits, float) / temperature
    p = np.exp(z - z.max()); p /= p.sum()
    order = np.argsort(-p)
    keep = np.zeros_like(p, bool)
    if top_k is not None: keep[order[:top_k]] = True
    else: keep[:] = True
    if top_p is not None:
        cum = np.cumsum(p[order])
        cutoff = np.searchsorted(cum, top_p) + 1         # smallest prefix reaching top_p
        nucleus = np.zeros_like(p, bool); nucleus[order[:cutoff]] = True
        keep &= nucleus
    p = np.where(keep, p, 0); p /= p.sum()
    return int(rng.choice(len(p), p=p))

logits = np.array([3.0, 2.5, 1.0, 0.2, -1.0, -2.0])
rng = np.random.default_rng(0)
for kw in [dict(temperature=0), dict(temperature=1.0), dict(temperature=0.5), dict(temperature=1.0, top_k=2), dict(temperature=1.0, top_p=0.9)]:
    draws = np.bincount([sample(logits, rng=rng, **kw) for _ in range(5000)], minlength=6) / 5000
    print(f"{str(kw):40s}", np.round(draws, 2))
```

```text
{'temperature': 0}                       [1. 0. 0. 0. 0. 0.]
{'temperature': 1.0}                     [0.55 0.34 0.07 0.03 0.01 0.  ]
{'temperature': 0.5}                     [0.72 0.26 0.01 0.   0.   0.  ]
{'temperature': 1.0, 'top_k': 2}         [0.62 0.38 0.   0.   0.   0.  ]
{'temperature': 1.0, 'top_p': 0.9}       [0.57 0.36 0.07 0.   0.   0.  ]
```

<div class="callout pitfall" markdown="1">
**Top-p off-by-one.** The nucleus must *include* the token that crosses p, or a distribution where the top token alone has probability above p would keep nothing. `searchsorted(cum, p) + 1` (or "keep while the cumulative sum *before* the token is below p") gets this right.
</div>

<div class="callout ai" markdown="1">
**In the AI-assisted round.** "Implement multi-head attention" is short enough that an assistant will write it instantly. What the interviewer then probes is whether you can explain the mask offset when the query is shorter than the key (as in decoding), why scores divide by √d, where GQA repeats heads, and how you would test the cache. The `allclose(y[:-1], y2[:-1])` causality test above is the kind of check that earns credit.
</div>

## Key Takeaways

- Attention: `softmax(QKᵀ/√d + mask) V`; get the `(heads, T, d_head)` shapes right before anything else.
- Test causality by perturbing a future token and checking earlier outputs do not change.
- GQA shares each KV head across a group of query heads, shrinking the cache by that factor.
- Pre-norm blocks, RMSNorm, RoPE and a gated MLP are the modern defaults.
- KV-cached decoding must match full recompute exactly; prefill once, then one row per step.
- Temperature reshapes; top-k and top-p truncate; renormalise before sampling.

## Check Yourself

<details class="check" markdown="1"><summary>Why divide the scores by √d_head?</summary>

If the entries of q and k have unit variance, their dot product over d dimensions has variance d. Without scaling, large d pushes the softmax into saturation, where it is nearly one-hot and its gradient is nearly zero. Dividing by √d keeps the score variance at about 1.
</details>

<details class="check" markdown="1"><summary>In decoding, the new token's query has length 1 and the cache has length t. What mask does it need?</summary>

None. The single query sits at the last position, so every cached key is in its past. The general rule in the code, `triu(k = Tk − Tq + 1)`, gives an all-false mask when Tq = 1. Mask bugs usually appear in chunked prefill, where Tq > 1 and the offset matters.
</details>

<details class="check" markdown="1"><summary>What is the time complexity of generating n tokens with and without a KV cache?</summary>

Without a cache, step t recomputes keys, values and scores for all t positions, which is O(t²) score work, so generating n tokens costs O(n³) in total. With a cache, step t computes one query against t cached keys, O(t), so O(n²) in total, paid for with O(n) cache memory per layer.
</details>

## References

| Source | What it covers |
|---|---|
| Ashish Vaswani et al., "Attention Is All You Need", *NeurIPS* 2017 | Scaled dot-product and multi-head attention |
| Joshua Ainslie et al., "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints", *EMNLP* 2023 | Grouped-query attention |
| Jianlin Su et al., "RoFormer: Enhanced Transformer with Rotary Position Embedding", 2021 | RoPE |
| Biao Zhang and Rico Sennrich, "Root Mean Square Layer Normalization", *NeurIPS* 2019 | RMSNorm |
| Noam Shazeer, "GLU Variants Improve Transformer", 2020 | SwiGLU |
| Ari Holtzman et al., "The Curious Case of Neural Text Degeneration", *ICLR* 2020 | Nucleus (top-p) sampling |
| [Andrej Karpathy, nanoGPT](https://github.com/karpathy/nanoGPT) | A minimal GPT implementation |

**Next:** [Vision Coding →](37_vision_coding.md)
