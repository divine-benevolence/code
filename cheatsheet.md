---
title: "Complexity Cheat Sheet"
description: "One page to revise from: which complexity fits which input size, the cost of every Python built-in operation interviewers ask about, data-structure and algorithm complexities, the recurrences behind them, latency and capacity numbers for design rounds, and the ML arithmetic (FLOPs, memory, KV cache) for ML and inference rounds."
wide: true
---

# Complexity Cheat Sheet

> **The one-sentence version:** read the constraints, find the largest complexity that fits in about 10⁸ simple operations, and pick a pattern that achieves it; every table here exists to make that step fast.

## What fits in about one second

Python manages roughly 10⁷ simple operations per second, compiled languages roughly 10⁸–10⁹. Interview limits are usually set so that the intended algorithm does about 10⁷–10⁸ operations. The [budget lab](01_the_problem_solving_loop.md) draws this.

| n up to | Target complexity | Typical patterns |
|---|---|---|
| 10–12 | O(n!), O(n · 2ⁿ) | Permutations, brute-force backtracking |
| 20–25 | O(2ⁿ), O(n² · 2ⁿ) | Subsets, bitmask DP |
| 100–500 | O(n³) | Interval DP, Floyd–Warshall |
| 1,000–5,000 | O(n²) | Two-dimensional DP, all pairs |
| 10⁵–10⁶ | O(n log n) | Sorting, heaps, binary search, divide and conquer |
| 10⁶–10⁸ | O(n) | Two pointers, sliding window, prefix sums, hashing |
| beyond 10⁸, or a value range | O(log n), O(1) | Binary search on the answer, maths |

## Python built-ins

| Operation | Average cost | Note |
|---|---|---|
| `list.append`, `list.pop()` | O(1) amortised | |
| `list.pop(0)`, `list.insert(0, x)` | O(n) | Use `collections.deque` |
| `x in list` | O(n) | Use a set |
| `list[i:j]` | O(j − i) | Slices copy |
| `list.sort()`, `sorted()` | O(n log n) | Timsort, stable |
| `dict[k]`, `k in dict`, `set.add` | O(1) | O(n) worst case on collisions |
| `deque.append/appendleft/pop/popleft` | O(1) | `deque[i]` in the middle is O(n) |
| `heapq.heappush/heappop` | O(log n) | Min-heap; negate keys for max |
| `heapq.heapify` | O(n) | Not O(n log n) |
| `bisect.bisect_left`, `insort` | O(log n), O(n) | `insort` shifts elements |
| `str + str` in a loop | O(n²) total | Build a list and `"".join` it |
| `Counter(iterable)` | O(n) | `most_common(k)` is O(n log k) |

## Data structures

| Structure | Access | Search | Insert | Delete | Notes |
|---|---|---|---|---|---|
| Array | O(1) | O(n) | O(n) | O(n) | O(1) append at the end |
| Hash map / set | n/a | O(1) | O(1) | O(1) | Average; unordered |
| Binary heap | O(1) top | O(n) | O(log n) | O(log n) | Top-k in O(n log k) |
| Balanced BST | O(log n) | O(log n) | O(log n) | O(log n) | Ordered; `sortedcontainers` in Python |
| Trie | n/a | O(L) | O(L) | O(L) | L = key length |
| Union-find | n/a | O(α(n)) | O(α(n)) | n/a | With path compression and union by rank |
| Fenwick tree | O(log n) prefix | n/a | O(log n) update | n/a | Point update, prefix query |
| Segment tree | O(log n) range | n/a | O(log n) update | n/a | Range queries with any associative op |

## Algorithms

| Algorithm | Time | Space |
|---|---|---|
| BFS / DFS | O(V + E) | O(V) |
| Topological sort (Kahn) | O(V + E) | O(V) |
| Dijkstra with a binary heap | O((V + E) log V) | O(V) |
| Bellman–Ford | O(V · E) | O(V) |
| Floyd–Warshall | O(V³) | O(V²) |
| Kruskal / Prim | O(E log E) / O(E log V) | O(V) |
| Binary search | O(log n) | O(1) |
| Quickselect | O(n) average | O(1) |
| KMP / Z-function | O(n + m) | O(m) |
| 0/1 knapsack | O(n · W) | O(W) with a rolling array |
| Longest increasing subsequence | O(n log n) | O(n) |
| Edit distance, LCS | O(n · m) | O(min(n, m)) rolling |
| Sieve of Eratosthenes | O(n log log n) | O(n) |

## Recurrences you should recognise

| Recurrence | Solution | Example |
|---|---|---|
| T(n) = T(n/2) + O(1) | O(log n) | Binary search |
| T(n) = 2T(n/2) + O(n) | O(n log n) | Merge sort |
| T(n) = 2T(n/2) + O(1) | O(n) | Tree traversal |
| T(n) = T(n − 1) + O(n) | O(n²) | Selection sort |
| T(n) = 2T(n − 1) + O(1) | O(2ⁿ) | Naive Fibonacci, subsets |
| T(n) = n · T(n − 1) | O(n!) | Permutations |

## Numbers for design rounds

| Quantity | Approximate value |
|---|---|
| Seconds per day | 86,400 ≈ 10⁵ |
| 1 million requests per day | ≈ 12 per second on average |
| L1 cache / main memory reference | ~1 ns / ~100 ns |
| Read 1 MB sequentially from memory | ~10 µs (tens of GB/s) |
| Round trip within a data centre | ~0.5 ms |
| Read 1 MB from an SSD | ~0.1–1 ms |
| Round trip across a continent | ~50–150 ms |
| A commodity server | 10³–10⁴ simple requests per second |
| Replication factor in most stores | 3 |

Ratios matter more than exact values; [chapter 26](26_back_of_the_envelope.md) has the full list and a calculator.

## ML and inference arithmetic

| Quantity | Formula | Example |
|---|---|---|
| Linear layer FLOPs | 2 · batch · d_in · d_out | |
| Transformer forward FLOPs per token | ≈ 2 · parameters | 70B → 140 GFLOP per token |
| Training FLOPs | ≈ 6 · parameters · tokens | |
| Weight memory | parameters · bytes per weight | 70B in BF16 → 140 GB; in INT4 → 35 GB |
| KV cache per token | 2 · layers · kv_heads · head_dim · bytes | 80 · 8 · 128, BF16 → 320 KiB |
| Conv output size | ⌊(N + 2P − K)/S⌋ + 1 | 224, K3, S2, P1 → 112 |
| Attention memory (naive) | batch · heads · T² · bytes | Why FlashAttention tiles it |
| Roofline | min(peak, bandwidth · FLOP per byte) | H100 ridge ≈ 295 FLOP/byte |
| Decode upper bound | bandwidth / bytes read per token | 7B BF16 on 3.35 TB/s → ~240 tokens/s |

See [chapter 38](38_numerical_and_performance.md), [chapter 33](33_llm_system_design.md) and [chapter 45](45_model_optimization_concepts.md) for the derivations.
