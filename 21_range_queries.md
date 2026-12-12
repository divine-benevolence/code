---
title: "Range Queries: Fenwick & Segment Trees"
description: "When prefix sums are not enough because the array changes: Fenwick (binary indexed) trees for prefix sums with point updates, coordinate compression for counting inversions and 'smaller after self', segment trees for range minimum and lazy range updates, and a sorted-list alternative."
related:
  - { id: prog-bits, why: "Lowest-set-bit arithmetic, which is the whole of the Fenwick tree." }
  - { id: prog-dsi, why: "Array-backed trees and why they beat pointer-based ones in Python." }
---

# Range Queries: Fenwick & Segment Trees

> **The one-sentence version:** a prefix-sum array answers range sums in O(1) but needs O(n) to absorb one update. A Fenwick tree makes both O(log n) by storing sums over power-of-two blocks. A segment tree does the same for any associative operation (min, max, gcd) and supports lazy range updates.

**Reach for it when the problem says:**

<ul class="cues">
<li>range sum query, mutable</li>
<li>update a value, then query again (many times)</li>
<li>count of smaller numbers after self</li>
<li>number of inversions, reverse pairs</li>
<li>range minimum / maximum with updates</li>
<li>add v to every element in [l, r]</li>
</ul>

## Fenwick tree

Index i (1-based) stores the sum of the block ending at i whose length is i's lowest set bit, `i & −i`. A prefix query walks down by removing that bit; an update walks up by adding it. Both take O(log n) steps.

<div class="trace" data-trace="fenwick"></div>

<div class="template" markdown="1">
<div class="t-h">Template · Fenwick tree (1-based)</div>

```python
class Fenwick:
    def __init__(self, n): self.t = [0] * (n + 1)
    def add(self, i, delta):                 # a[i] += delta
        while i < len(self.t): self.t[i] += delta; i += i & -i
    def prefix(self, i):                     # a[1] + ... + a[i]
        s = 0
        while i > 0: s += self.t[i]; i -= i & -i
        return s
    def range_sum(self, l, r): return self.prefix(r) - self.prefix(l - 1)
```

</div>

## Counting with a Fenwick tree over values

*Count of smaller numbers after self*: walk from the right, and for each value ask how many values already inserted are smaller, then insert it. Values can be large or negative, so **compress** them to ranks 1..m first.

```python
class Fenwick:
    def __init__(self, n): self.t = [0] * (n + 1)
    def add(self, i, d=1):
        while i < len(self.t): self.t[i] += d; i += i & -i
    def prefix(self, i):
        s = 0
        while i > 0: s += self.t[i]; i -= i & -i
        return s

def count_smaller(nums):                     # LC 315
    rank = {v: i + 1 for i, v in enumerate(sorted(set(nums)))}   # coordinate compression
    bit, out = Fenwick(len(rank)), []
    for x in reversed(nums):
        out.append(bit.prefix(rank[x] - 1))  # strictly smaller, already to the right
        bit.add(rank[x])
    return out[::-1]

def inversions(a):
    rank = {v: i + 1 for i, v in enumerate(sorted(set(a)))}
    bit, inv = Fenwick(len(rank)), 0
    for seen, x in enumerate(a):
        inv += seen - bit.prefix(rank[x])    # earlier elements that are larger
        bit.add(rank[x])
    return inv

print(count_smaller([5, 2, 6, 1]), inversions([8, 4, 2, 1]), inversions([3, 1, 2]))
```

```text
[2, 1, 1, 0] 6 2
```

## Segment tree

A segment tree stores the answer for every node's range in an array of size 2n (iterative form) or 4n (recursive form). It works for any **associative** operation, and with **lazy propagation** it supports "add v to every element in [l, r]" in O(log n).

```python
class SegTree:                               # iterative, range-min, point update
    def __init__(self, a):
        self.n = n = len(a); self.t = [float("inf")] * n + a
        for i in range(n - 1, 0, -1): self.t[i] = min(self.t[2 * i], self.t[2 * i + 1])
    def update(self, i, v):
        i += self.n; self.t[i] = v
        while i > 1: i //= 2; self.t[i] = min(self.t[2 * i], self.t[2 * i + 1])
    def query(self, l, r):                   # min over [l, r)
        res, l, r = float("inf"), l + self.n, r + self.n
        while l < r:
            if l & 1: res = min(res, self.t[l]); l += 1
            if r & 1: r -= 1; res = min(res, self.t[r])
            l //= 2; r //= 2
        return res

st = SegTree([5, 3, 8, 6, 1, 4, 7, 2])
print(st.query(0, 4), st.query(2, 7)); st.update(4, 9); print(st.query(2, 7), st.query(0, 8))
```

```text
3 1
4 2
```

| Need | Structure | Update | Query | Build |
|---|---|---|---|---|
| Static range sums | prefix sums | O(n) | O(1) | O(n) |
| Point update + prefix/range sum | Fenwick | O(log n) | O(log n) | O(n log n), or O(n) |
| Range add + point query | Fenwick over a difference array | O(log n) | O(log n) | — |
| Point update + range min/max/gcd | segment tree | O(log n) | O(log n) | O(n) |
| Range add + range sum / min | segment tree with lazy propagation | O(log n) | O(log n) | O(n) |
| Static range min | sparse table | — | O(1) | O(n log n) |
| Order statistics, online | `sortedcontainers.SortedList` or Fenwick over ranks | O(log n) | O(log n) | — |

<div class="callout tip" markdown="1">
**Merge sort solves the counting problems too.** Inversions, count of smaller after self and reverse pairs can all be counted during the merge step of merge sort, in O(n log n) with no extra structure. Mention both approaches: the Fenwick version extends to online queries, and the merge-sort version needs no compression.
</div>

<div class="callout listen" markdown="1">
Interviewers rarely expect a lazy segment tree written from memory in 45 minutes. They do expect you to recognise that the problem needs "updates and queries in O(log n)", name the structure, and write a Fenwick tree, which is about ten lines, correctly.
</div>

## Problem Ladder

{% include ladder.html pats="range" %}

## Key Takeaways

- Prefix sums for static arrays; a Fenwick tree once updates are interleaved with queries.
- Fenwick: update adds `i & −i`, query subtracts it; indices are 1-based.
- Compress values to ranks before using a Fenwick tree as a counter over values.
- Segment trees handle any associative operation and, with lazy propagation, range updates.
- Merge sort is an alternative for offline counting problems.

## Check Yourself

<details class="check" markdown="1"><summary>Which positions does a Fenwick prefix query for i = 11 visit, and why does it stop?</summary>

11 = 1011₂ → 10 = 1010₂ → 8 = 1000₂ → 0. It sums t[11] (covering a[11]), t[10] (a[9..10]) and t[8] (a[1..8]), which together cover 1..11 exactly. Each step removes the lowest set bit, so it takes at most log₂ n steps.
</details>

<details class="check" markdown="1"><summary>How do you support "add v to a[l..r]" and "read a[i]" with a Fenwick tree?</summary>

Store the difference array in the Fenwick tree: add v at l and −v at r + 1. Then a[i] is the prefix sum up to i. Supporting range sums as well needs two Fenwick trees.
</details>

<details class="check" markdown="1"><summary>Why must the segment-tree operation be associative?</summary>

A query combines the stored values of O(log n) nodes whose ranges tile [l, r) in a fixed grouping that differs from query to query. The result is only correct if the grouping does not matter, which is exactly associativity. Sum, min, max, gcd and matrix product qualify; average does not, unless you store (sum, count).
</details>

## References

| Source | What it covers |
|---|---|
| Peter M. Fenwick, "A new data structure for cumulative frequency tables", *Software: Practice and Experience* 24(3), 1994 | The Fenwick tree |
| Jon Louis Bentley, "Solutions to Klee's rectangle problems" (Carnegie Mellon University technical report, 1977) | Origin of the segment tree |
| [sortedcontainers documentation](https://grantjenks.com/docs/sortedcontainers/) | A sorted list for Python with O(log n) operations |

**Next:** [Design-a-Data-Structure →](22_design_a_data_structure.md)
