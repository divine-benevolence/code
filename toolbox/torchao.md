---
title: "TorchAO"
description: "Quantization, sparsity and low-precision training for PyTorch models with torchao, and how to measure the speed-up honestly."
related:
  - { id: q, why: "Quantization, the deep guide." }
  - { id: mo, why: "The Model Optimization Atlas." }
---

# TorchAO — Quantization & Optimization for PyTorch

> *"One call to quantize a transformer, one benchmark to see if it was worth it."*

<figure class="plate" data-plate="aoflow"><div class="fig"></div><figcaption><b>The torchao workflow.</b> Quantize the module in place (for example INT4 weight-only), compile it so the quantized kernels are fused, then measure tokens per second and memory on the target GPU.</figcaption></figure>

## Installation

```bash
pip install torchao
```

## Import Convention

```python
import torch
from torchao.quantization import (
    quantize_,
    Int8WeightOnlyConfig,
    Int8DynamicActivationInt8WeightConfig,
    Int4WeightOnlyConfig,
    FqnToConfig,
)
```

The API is one function, `quantize_`, and one config class per scheme. Older tutorials call functions such as `int8_weight_only()` and `autoquant()`; current releases (checked with 0.18) no longer have them.

## Quick Start — One-Line Quantization

```python
import torch
from torchvision.models import vit_b_16, ViT_B_16_Weights
from torchao.quantization import quantize_, Int8WeightOnlyConfig

# Load model
model = vit_b_16(weights=ViT_B_16_Weights.DEFAULT).eval().cuda()

# Quantize in-place — one line!
quantize_(model, Int8WeightOnlyConfig())

x = torch.randn(1, 3, 224, 224).cuda()
with torch.no_grad():
    out = model(x)    # the nn.Linear layers now hold int8 weights
```

> ⚠️ **Pitfall**: by default `quantize_` touches only `nn.Linear` layers. On a ResNet-50 that is the final classifier alone, and the file shrinks from 97.8 MB to 91.9 MB. For a CNN, use a tool that quantizes convolutions (PT2E quantization, TensorRT, OpenVINO); torchao is at its best on transformers.

## Weight-Only Quantization

```python
from torchao.quantization import Int8WeightOnlyConfig, Int4WeightOnlyConfig

# INT8 weight-only: the safest scheme
quantize_(model, Int8WeightOnlyConfig())
# Weights: 1 byte each (4x smaller than float32, 2x smaller than bfloat16)
# Activations: stay in the model's dtype, so the maths is not faster

# INT4 weight-only: for LLMs on a GPU, with the model in bfloat16
quantize_(model, Int4WeightOnlyConfig(group_size=128))
# Weights: half a byte each, plus a scale and zero-point per group
# group_size=32: better accuracy, slightly larger and slower

# Check the size on disk. Do not sum p.element_size() over the parameters:
# a quantized tensor still reports the dtype it stands for, so nothing changes.
import io

def model_size_mb(model):
    buffer = io.BytesIO()
    torch.save(model.state_dict(), buffer)
    return buffer.tell() / 1024**2

print(f"Original: {model_size_mb(original_model):.1f} MB")   # ViT-B/16, float32: 330.3 MB
print(f"INT8: {model_size_mb(int8_model):.1f} MB")           # 166.3 MB
```

The ViT halves instead of shrinking 4×, because torchvision keeps the query, key and value projections inside `nn.MultiheadAttention` as plain parameters, which the default filter does not see. Models built from separate `nn.Linear` layers, as in `transformers`, get closer to the full ratio.

## Dynamic Quantization (Activations + Weights)

```python
from torchao.quantization import Int8DynamicActivationInt8WeightConfig

# Both weights AND activations quantized
quantize_(model, Int8DynamicActivationInt8WeightConfig())
# Activation scales are computed at run time, so no calibration data is needed
# Best for: compute-bound layers (large batches, CPUs with VNNI or AMX),
# because the matrix multiply itself runs in INT8
```

> ⚠️ **Pitfall**: Dynamic activation quantization is more aggressive than weight-only. Always validate accuracy on your specific task before deploying.

## A Different Scheme per Layer

```python
from torchao.quantization import FqnToConfig

# Keep the classifier in full precision, quantize every other linear layer
quantize_(
    model,
    FqnToConfig({"heads.head": None, "_default": Int8WeightOnlyConfig()}),
    filter_fn=None,
)
```

> 🔥 **Pro Tip**: Start with one scheme everywhere, measure accuracy, then move the most sensitive layers (usually the first, the last and the output head) back to a higher precision.

## Compile + Quantize

```python
import torch

# Quantize THEN compile
quantize_(model, Int8WeightOnlyConfig())
model = torch.compile(model)

# Warmup (compilation happens on the first runs)
for _ in range(3):
    with torch.no_grad():
        model(torch.randn(1, 3, 224, 224).cuda())
```

> 🔥 **Pro Tip**: Combine `quantize_` with `torch.compile`. Weight-only schemes have to turn the weights back into floats before multiplying, and the compiler can fuse that step into the matmul kernel. Uncompiled, a weight-only model is often slower than the original.

## Sparsity

```python
from torchao.sparsity import sparsify_, apply_fake_sparsity
from torchao.sparsity.sparse_api import SemiSparseWeightConfig

# 1. Prune: zero the 2 smallest of every 4 weights (this changes the model)
apply_fake_sparsity(model)

# 2. Fine-tune with the zeros held fixed, to recover the accuracy

# 3. Switch the pruned layers to the 2:4 sparse kernels (CUDA only)
sparsify_(model, SemiSparseWeightConfig())
```

`sparsify_` does not prune: it expects weights that already have two zeros in every four and changes how they are stored and multiplied. NVIDIA tensor cores from Ampere on run such layers up to 2× faster in theory; the accuracy comes from the fine-tuning in step 2.

## Float8 Training (Transformer Engine style)

```python
from torchao.float8 import convert_to_float8_training

# Convert model to use float8 for matmuls during training
convert_to_float8_training(model)

# Training loop remains the same
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4)
for batch in dataloader:
    loss = model(batch).loss
    loss.backward()
    optimizer.step()
    optimizer.zero_grad()

# Benefits:
# - ~2x faster matmuls on H100 GPUs
# - Convergence close to BF16 training (compare the loss curves)
# - Dynamic scaling factor per tensor
```

## Benchmarking

```python
import torch
from torch.utils.benchmark import Timer

def benchmark_model(model, input_shape=(1, 3, 224, 224), device='cuda'):
    """Benchmark inference throughput"""
    x = torch.randn(*input_shape, device=device)
    model = model.eval().to(device)

    # Warmup
    with torch.no_grad():
        for _ in range(10):
            model(x)

    # Benchmark
    timer = Timer(
        stmt='model(x)',
        globals={'model': model, 'x': x},
    )
    result = timer.blocked_autorange(min_run_time=5.0)
    print(f"Latency: {result.median * 1000:.2f} ms")
    print(f"Throughput: {1 / result.median:.1f} img/s")
    return result

# Compare original vs quantized
print("=== Original ===")
benchmark_model(original_model)

print("=== INT8 Weight-Only ===")
benchmark_model(int8_model)

print("=== INT8 + Compiled ===")
benchmark_model(compiled_int8_model)
```

## Common Patterns

```python
# --- Quantize specific layers only ---
from torchao.quantization import quantize_

def filter_fn(module, fqn):
    """Only quantize layers with enough parameters"""
    if isinstance(module, torch.nn.Linear):
        return module.in_features >= 256 and module.out_features >= 256
    return False

quantize_(model, Int8WeightOnlyConfig(), filter_fn=filter_fn)

# --- Export a quantized model with torch.export (do not compile it first) ---
quantize_(model, Int8WeightOnlyConfig())
with torch.no_grad():
    exported = torch.export.export(model, (torch.randn(1, 3, 224, 224).cuda(),))

# --- Quantization-Aware Training (QAT) ---
from torchao.quantization import Int4WeightOnlyConfig
from torchao.quantization.qat import QATConfig

base = Int4WeightOnlyConfig(group_size=32)
quantize_(model, QATConfig(base, step="prepare"))   # insert fake quantization
train(model)                                        # fine-tune as usual
quantize_(model, QATConfig(base, step="convert"))   # real INT4 weights

# --- Profile memory savings ---
import torch

def profile_memory(model, input_shape=(32, 3, 224, 224)):
    """Profile peak memory usage"""
    torch.cuda.reset_peak_memory_stats()
    x = torch.randn(*input_shape, device='cuda')
    with torch.no_grad():
        model(x)
    peak_mb = torch.cuda.max_memory_allocated() / 1024 / 1024
    print(f"Peak memory: {peak_mb:.1f} MB")
    return peak_mb
```

## Prefer / Avoid

| ❌ Avoid | ✅ Prefer | Why |
|----------|-----------|-----|
| Manual quantization code | `quantize_()` one-liner | Less error-prone |
| Quantize without compile | `quantize_()` + `torch.compile()` | Missed kernel fusion |
| INT4 as the first try | INT8 first, then INT4 with small groups | Small models lose more accuracy at INT4 |
| Skip accuracy validation | Always benchmark before/after | Catch regressions |
| QAT as the first step | Quantize the trained model (PTQ) | Simpler, usually sufficient |
| Same quantization for all layers | `FqnToConfig` per layer | Sensitive layers keep their precision |
| `quantize_` on a CNN | PT2E, TensorRT or OpenVINO | The default filter skips convolutions |

## References

| Source | What it covers |
|---|---|
| [torchao on GitHub](https://github.com/pytorch/ao) | Quantization, sparsity and float8 APIs |

**Next:** [TorchMetrics →](torchmetrics.md)
