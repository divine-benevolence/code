---
title: "Heaps & Top-K"
description: "Binary heaps as arrays, sift-up and sift-down, heapify in O(n), the size-k heap for top-k and streams, k-way merging, two heaps for a running median, scheduling with priorities, and when quickselect beats a heap."
related:
  - { id: prog-dsi, why: "How heapq is implemented, and why heapify is O(n) rather than O(n log n)." }
  - { id: prog-greedy, why: "Many heap problems are greedy algorithms that need 'the best available item' repeatedly." }
---

# Heaps & Top-K

> **The one-sentence version:** a heap gives you the smallest item in O(1) and lets you add or remove items in O(log n). To keep the k largest of anything, keep a **min**-heap of size k: its root is the bar a newcomer must clear.

**Reach for it when the problem says:**

<ul class="cues">
<li>top k, k most frequent, k closest</li>
<li>kth largest / smallest</li>
<li>a stream, online</li>
<li>merge k sorted lists or arrays</li>
<li>median of a stream</li>
<li>schedule by priority, earliest deadline</li>
</ul>

## The heap as an array

A binary heap is a complete binary tree stored in a list: the children of index i are at 2i+1 and 2i+2. Each parent is no larger than its children (for a min-heap). **Push** appends at the end and sifts up; **pop** moves the last element to the root and sifts down. Both are O(log n). Building a heap from n items with `heapify` is O(n), because most nodes are near the bottom and sift only a short way.

<div class="trace" data-trace="heapOps"></div>

## Top-k with a size-k heap

<div class="trace" data-trace="topK"></div>

<div class="template" markdown="1">
<div class="t-h">Template · k largest in a stream</div>

```python
import heapq

def k_largest(stream, k):
    h = []                                 # min-heap of the best k so far
    for x in stream:
        if len(h) < k: heapq.heappush(h, x)
        elif x > h[0]: heapq.heapreplace(h, x)   # pop the root and push x in one sift
    return sorted(h, reverse=True)         # h[0] is the kth largest
```

</div>

The cost is O(n log k) time and O(k) memory, which matters for streams: you never hold all n items. For "k smallest", use a max-heap of size k (negate the keys).

```python
import heapq
from collections import Counter

def top_k_frequent(nums, k):
    return [x for x, _ in heapq.nlargest(k, Counter(nums).items(), key=lambda kv: kv[1])]

def k_closest(points, k):                  # max-heap of size k on distance
    h = []
    for x, y in points:
        d = -(x * x + y * y)
        if len(h) < k: heapq.heappush(h, (d, x, y))
        elif d > h[0][0]: heapq.heapreplace(h, (d, x, y))
    return sorted((x, y) for _, x, y in h)

class MedianFinder:                        # two heaps: lo is a max-heap, hi a min-heap
    def __init__(self): self.lo, self.hi = [], []
    def add(self, x):
        heapq.heappush(self.lo, -x)
        heapq.heappush(self.hi, -heapq.heappop(self.lo))   # move lo's max across
        if len(self.hi) > len(self.lo):                     # keep len(lo) >= len(hi)
            heapq.heappush(self.lo, -heapq.heappop(self.hi))
    def median(self):
        return -self.lo[0] if len(self.lo) > len(self.hi) else (-self.lo[0] + self.hi[0]) / 2

m = MedianFinder(); meds = []
for x in [5, 15, 1, 3, 8, 7]: m.add(x); meds.append(m.median())
print(top_k_frequent([1, 1, 1, 2, 2, 3, 4, 4, 4, 4], 2), k_closest([[3, 3], [5, -1], [-2, 4], [1, 1]], 2), meds)
```

```text
[4, 1] [(1, 1), (3, 3)] [5, 10.0, 5, 4.0, 5, 6.0]
```

## K-way merge and scheduling

A heap that holds **one frontier item per source** merges k sorted sources in O(N log k): merge k sorted lists, the kth smallest in a sorted matrix, the smallest range covering k lists. Push `(value, source, position)` so ties never compare payloads.

Scheduling problems pop "the best available item" repeatedly. *Task scheduler* pops the most frequent remaining task each slot. *IPO* pushes every project you can now afford into a max-heap of profits and takes the best. *Meeting rooms II* keeps a min-heap of end times ([chapter 10](10_intervals_and_sweep.md)).

```python
import heapq
from collections import Counter

def least_interval(tasks, n):              # LC 621, simulated with a heap
    h = [-c for c in Counter(tasks).values()]; heapq.heapify(h)
    time = 0
    while h:
        used = []
        for _ in range(n + 1):             # one cooling cycle
            if h: used.append(heapq.heappop(h) + 1)
        for c in used:
            if c: heapq.heappush(h, c)
        time += n + 1 if h else len(used)
    return time

def max_capital(k, w, profits, capital):   # LC 502 IPO
    proj = sorted(zip(capital, profits)); avail, i = [], 0
    for _ in range(k):
        while i < len(proj) and proj[i][0] <= w:
            heapq.heappush(avail, -proj[i][1]); i += 1
        if not avail: break
        w -= heapq.heappop(avail)
    return w

print(least_interval(list("AAABBB"), 2), max_capital(2, 0, [1, 2, 3], [0, 1, 1]))
```

```text
8 4
```

| Need | Use | Cost |
|---|---|---|
| k largest of n, stream | min-heap of size k | O(n log k), O(k) memory |
| kth largest, all data in memory, one query | quickselect | O(n) average, O(n²) worst |
| All items in order | sort | O(n log n) |
| Repeated min with insertions | heap | O(log n) per operation |
| Min with deletions of arbitrary items | heap + lazy deletion, or a sorted container | O(log n) amortised |
| Running median | two heaps | O(log n) add, O(1) query |

<div class="callout pitfall" markdown="1">
**Comparing payloads on ties.** `heappush(h, (dist, node))` raises `TypeError` when two distances are equal and the nodes are not comparable. Push `(dist, counter, node)`, where `counter` is an increasing integer from `itertools.count()`.
</div>

<div class="callout listen" markdown="1">
When you choose a heap, also say what you rejected: "Sorting is O(n log n) and needs all the data; a size-k heap is O(n log k) and works on a stream; quickselect is O(n) on average but needs everything in memory and mutates it." Naming the trade-off is worth more than the choice itself.
</div>

## Problem Ladder

{% include ladder.html pats="heap kway" %}

## Key Takeaways

- `heapq` is a min-heap on a list; push and pop are O(log n), `heapify` is O(n), and `h[0]` is the minimum.
- Top-k largest uses a min-heap of size k; its root is the kth largest so far.
- K-way merge keeps one frontier item per source in the heap: O(N log k).
- A running median uses two heaps whose sizes differ by at most one.
- Break ties with a counter so the heap never compares payloads.

## Check Yourself

<details class="check" markdown="1"><summary>Why is <code>heapify</code> O(n) when n pushes would be O(n log n)?</summary>

`heapify` sifts down from the last parent up to the root. Half the nodes are leaves and do no work, a quarter sift at most one level, an eighth two levels, and so on. The sum n·Σ h/2^(h+1) is bounded by n, so the total is O(n).
</details>

<details class="check" markdown="1"><summary>For "kth largest element in an array", when would you choose quickselect over a heap?</summary>

When all the data is in memory, a single query is needed, and mutating or copying the array is acceptable. Quickselect is O(n) on average, versus O(n log k) for the heap. Randomise the pivot to avoid the O(n²) worst case. For a stream, or many queries as data arrives, use the heap.
</details>

<details class="check" markdown="1"><summary>In the two-heap median, why push into <code>lo</code> first and then move its maximum to <code>hi</code>?</summary>

It keeps the ordering invariant (everything in `lo` ≤ everything in `hi`) without comparing x to both roots by hand. After the move, rebalance the sizes so `lo` has the same number of elements as `hi`, or one more.
</details>

## References

| Source | What it covers |
|---|---|
| J. W. J. Williams, "Algorithm 232: Heapsort", *Communications of the ACM* 7(6), 1964 | The binary heap |
| Robert W. Floyd, "Algorithm 245: Treesort 3", *Communications of the ACM* 7(12), 1964 | Linear-time heap construction |
| [Python docs: heapq](https://docs.python.org/3/library/heapq.html) | The library, including priority-queue notes |

**Next:** [Intervals & Sweep Line →](10_intervals_and_sweep.md)
