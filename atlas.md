---
title: "Pattern Atlas"
description: "Every pattern in the guide on one page: tap the cues you see in a problem statement, or search, and the Atlas shows which patterns they point to, the move that defines each, its cost, and the chapter and trace that teach it."
wide: true
---

# Pattern Atlas

> **The one-sentence version:** problem statements give themselves away through a handful of cues ("sorted", "contiguous subarray", "k largest", "minimum number of steps"); tap the cues you see, and the patterns they point to rise to the top.

<div class="finder">
<div class="pb-tools"><input type="search" id="atlasQ" placeholder="Search patterns, cues or moves…" aria-label="Search patterns"><span class="pb-count" id="atlasCount"></span></div>
<div class="cue-chips" id="cueChips" aria-label="Cues found in problem statements"></div>
<div class="atlas-grid" id="atlasGrid">
{%- for p in site.data.patterns -%}
{%- case p.k -%}{%- when 2 -%}{%- assign kc = "c6" -%}{%- when 4 -%}{%- assign kc = "c5" -%}{%- else -%}{%- assign kc = "c" | append: p.k -%}{%- endcase -%}
{%- case p.k -%}{%- when 1 -%}{%- assign part = "Coding" -%}{%- when 2 -%}{%- assign part = "Design in code" -%}{%- when 3 -%}{%- assign part = "System design" -%}{%- when 4 -%}{%- assign part = "ML coding" -%}{%- else -%}{%- assign part = "Optimization" -%}{%- endcase %}
<a class="pat {{ kc }}" id="p-{{ p.id }}" href="{{ '/' | append: p.ch | append: '.html' | relative_url }}" data-cues="{{ p.cues | join: '|' }}"><span class="pk">{{ part }} · ch {{ p.ch | slice: 0, 2 }}</span><b>{{ p.n }}</b><span class="pw">{{ p.w }}</span><span class="pc">{{ p.c }}</span>{% if p.trace %}<span class="ps">▶ trace: {{ p.trace }}</span>{% endif %}</a>
{%- endfor %}
</div>
</div>

## Reading the cues

A cue is a hint, not a proof. "Sorted array" suggests two pointers or binary search, but if the question asks for all subsets it is still backtracking. Use the Atlas to shortlist two or three patterns, then check each against the constraints: the input size tells you which complexity will pass ([chapter 1](01_the_problem_solving_loop.md)), and the question tells you whether you need one answer, the best answer, all answers or a count.

| The problem says… | Think first of | Chapter |
|---|---|---|
| sorted input, find a pair or triple | Two pointers | [4](04_two_pointers.md) |
| contiguous subarray or substring, longest or shortest | Sliding window | [5](05_sliding_window.md) |
| subarray sum equals k, count subarrays | Prefix sums + hash map | [3](03_arrays_hashing_prefix_sums.md) |
| minimise the maximum, smallest capacity that works | Binary search on the answer | [6](06_binary_search.md) |
| next greater or smaller element | Monotonic stack | [7](07_stacks_and_monotonic.md) |
| k largest, k closest, median of a stream | Heap | [9](09_heaps_and_top_k.md) |
| overlapping intervals, meeting rooms | Sort and sweep | [10](10_intervals_and_sweep.md) |
| shortest path, fewest steps, unweighted | BFS | [12](12_graphs_traversal.md) |
| prerequisites, ordering with dependencies | Topological sort | [12](12_graphs_traversal.md) |
| connected components with merges | Union-find | [13](13_shortest_paths_and_union_find.md) |
| all combinations, permutations, subsets | Backtracking | [14](14_backtracking.md) |
| number of ways, minimum cost, can you reach | Dynamic programming | [15](15_dp_foundations.md) |
| capacity or budget, choose items | Knapsack | [16](16_dp_knapsack.md) |
| prefix matching, word search | Trie | [19](19_tries_and_strings.md) |
| range sums with updates | Fenwick or segment tree | [21](21_range_queries.md) |
| get and put in O(1) with eviction | Hash map + linked list | [22](22_design_a_data_structure.md) |

## Machine-readable

The same data is published as [patterns.json](assets/data/patterns.json) for tools and agents: each pattern's id, name, chapter, cues, the defining move, its cost and its trace.
