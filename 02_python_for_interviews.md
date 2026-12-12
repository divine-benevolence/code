---
title: "Python for Interviews"
description: "The fifteen standard-library tools that do most of the work in coding rounds (Counter, defaultdict, deque, heapq, bisect, functools.cache, itertools), what each operation costs, and the Python traps that cost candidates the most time."
related:
  - { id: prog-dsi, why: "How dict, list, deque and heapq are built, which explains every cost in this chapter." }
  - { id: prog-ref, why: "Full complexity tables for the Python built-ins." }
  - { id: prog-iter, why: "Iterators and generators in depth, for lazy pipelines and itertools." }
  - { id: prog-data, why: "The data model: __lt__, __hash__ and __eq__, which decide how your objects behave in heaps, sets and sorts." }
---

# Python for Interviews

> **The one-sentence version:** most interview solutions are a pattern plus one standard-library container; knowing exactly what `deque`, `heapq`, `bisect`, `Counter` and `functools.cache` cost lets you write the optimal version in a few lines and state its complexity with confidence.

**Reach for this chapter when:**

<ul class="cues">
<li>you are choosing a language for the coding rounds</li>
<li>you wrote <code>list.pop(0)</code> in a BFS</li>
<li>you need a max-heap in Python</li>
<li>a recursive solution hits <code>RecursionError</code></li>
</ul>

## What operations cost

<figure class="plate" data-plate="pycost"><div class="fig"></div><figcaption><b>The cost of everyday operations.</b> Green is O(1), blue O(log n), red O(n). The classic bug is the red cell in the first column: <code>list.pop(0)</code> and <code>list.insert(0, x)</code> shift every element, so a BFS built on them is O(n²).</figcaption></figure>

## The toolkit

| Tool | Use it for | Key operations |
|---|---|---|
| `dict`, `set` | Seen-before checks, complements, counting | O(1) average insert / lookup / delete |
| `collections.Counter` | Frequencies, anagram signatures | `Counter(s)`, `c.most_common(k)`, `c1 - c2` |
| `collections.defaultdict` | Adjacency lists, grouping | `g = defaultdict(list); g[u].append(v)` |
| `collections.deque` | BFS queues, sliding-window deques | O(1) `append`, `appendleft`, `pop`, `popleft` |
| `heapq` | Top-k, Dijkstra, merging streams | min-heap on a list; `heappush`, `heappop`, `heapreplace`, `nlargest` |
| `bisect` | Sorted-array search, LIS patience sort | `bisect_left`, `bisect_right`, `insort` |
| `functools.cache` | Top-down DP | memoize a pure function of hashable arguments |
| `itertools` | Combinatorics, pairwise, accumulate | `combinations`, `permutations`, `product`, `accumulate`, `pairwise` |
| `sorted(..., key=)` | Custom orders | stable sort; sort by several keys with a tuple |
| `math` | gcd, comb, inf | `math.gcd`, `math.comb`, `math.inf`, `math.isqrt` |

```python
from collections import Counter, defaultdict, deque
from heapq import heappush, heappop, nlargest
from bisect import bisect_left, insort
from functools import cache
from itertools import accumulate, combinations, pairwise

words = ["eat", "tea", "tan", "ate", "nat", "bat"]
groups = defaultdict(list)
for w in words:
    groups["".join(sorted(w))].append(w)          # anagram signature
print(sorted(groups.values()))

print(Counter("mississippi").most_common(2))

q = deque([0]); q.append(1); q.appendleft(-1); print(q.popleft(), list(q))

h = []
for x in [5, 1, 9, 3]: heappush(h, -x)            # max-heap by negation
print(-heappop(h), nlargest(2, [5, 1, 9, 3]))

a = [1, 3, 3, 3, 7]; print(bisect_left(a, 3), bisect_left(a, 4)); insort(a, 4); print(a)

@cache
def ways(n):                                       # climbing stairs, top-down DP
    return 1 if n <= 1 else ways(n - 1) + ways(n - 2)
print(ways(40))

print(list(accumulate([3, 1, 4, 1, 5])), list(pairwise("abc")), len(list(combinations(range(6), 3))))
```

```text
[['bat'], ['eat', 'tea', 'ate'], ['tan', 'nat']]
[('i', 4), ('s', 4)]
-1 [0, 1]
9 [9, 5]
1 4
[1, 3, 3, 3, 4, 7]
165580141
[3, 4, 8, 9, 14] [('a', 'b'), ('b', 'c')] 20
```

## The traps

<div class="callout pitfall" markdown="1">
**Aliased rows.** `grid = [[0] * m] * n` creates *n references to the same row*; writing `grid[0][0] = 1` changes every row. Use `[[0] * m for _ in range(n)]`.
</div>

```python
bad = [[0] * 3] * 2;  bad[0][0] = 1
good = [[0] * 3 for _ in range(2)];  good[0][0] = 1
print(bad, good)

def append_to(x, acc=[]):          # the default list is created once, at definition
    acc.append(x); return acc
print(append_to(1), append_to(2))

print(-7 // 2, int(-7 / 2), -7 % 3)   # floor division rounds toward -inf

import heapq
h = []
heapq.heappush(h, (1, "task-b")); heapq.heappush(h, (1, "task-a"))
print(heapq.heappop(h))            # ties fall through to the second field
```

```text
[[1, 0, 0], [1, 0, 0]] [[1, 0, 0], [0, 0, 0]]
[1, 2] [1, 2]
-4 -3 2
(1, 'task-a')
```

| Trap | Symptom | Fix |
|---|---|---|
| Mutable default argument | State leaks between calls | Default to `None`, create inside |
| `list.pop(0)` in a loop | O(n²) BFS, time limit exceeded | `collections.deque.popleft()` |
| Heap of tuples with uncomparable payloads | `TypeError: '<' not supported` on ties | Push `(priority, counter, item)` with an increasing counter |
| Recursion depth | `RecursionError` past ~1000 frames | Iterative DFS with an explicit stack, or `sys.setrecursionlimit` with care |
| `//` and `%` on negatives | Off-by-one on negative inputs | Remember floor semantics; `int(a / b)` truncates toward zero |
| String concatenation in a loop | O(n²) building | Collect parts in a list, `"".join(parts)` |
| `@cache` on a method or with list arguments | Unhashable type, or memory leak via `self` | Cache a nested function; pass tuples |

<div class="callout tip" markdown="1">
**Python or C++?** Use the language you think in. Python is shorter, so you finish sooner and have time to test; most interviewers accept it everywhere. The exceptions are GPU and systems roles (NVIDIA, Apple's lower-level teams, inference engines), where a C++ round, sometimes with CUDA, is common. [Chapter 42](42_apple_and_nvidia.md) covers what to expect there.
</div>

## Writing interview-quality Python

- **Name things for the reader.** `left`, `right`, `window_sum`, `best`, not `i2`, `tmp`, `x`.
- **Guard clauses first.** `if not nums: return 0` at the top reads better than a nested `else`.
- **One helper per idea.** `neighbors(r, c)` for grids, `in_bounds(r, c)`, `is_valid(state)`.
- **Type hints are cheap** and show care: `def top_k(nums: list[int], k: int) -> list[int]:`.
- **No clever one-liners** that you then have to explain for two minutes.

## Key Takeaways

- Most solutions are one pattern plus one container: dict/set, Counter, defaultdict, deque, heapq, bisect or cache.
- Know the costs: `list.pop(0)` is O(n), `deque.popleft()` is O(1), `x in list` is O(n), `x in set` is O(1) on average.
- `heapq` is a min-heap; negate keys for a max-heap and add a counter to break ties.
- Build grids with a comprehension, never `[[0] * m] * n`.
- Choose the language you are fastest and most accurate in, except for C++-heavy systems roles.

## Check Yourself

<details class="check" markdown="1"><summary>Why does a BFS that uses <code>queue.pop(0)</code> on a list risk a time-limit failure?</summary>

`list.pop(0)` shifts every remaining element one place left, which is O(n). Doing it for each of n nodes gives O(n²). `deque.popleft()` is O(1), so the BFS stays O(V + E).
</details>

<details class="check" markdown="1"><summary>How do you keep the k largest items of a stream with <code>heapq</code>, and what does it cost?</summary>

Keep a min-heap of size k. For each item, push it, and if the heap grows past k, pop the smallest; or use `heapreplace` when the item beats the root. Each step is O(log k), so the total is O(n log k) time and O(k) space. The root is always the kth largest so far.
</details>

<details class="check" markdown="1"><summary>What does <code>bisect_left(a, x)</code> return, and how does it differ from <code>bisect_right</code>?</summary>

`bisect_left` returns the first index i where `a[i] >= x`, the leftmost insertion point. `bisect_right` returns the first index where `a[i] > x`. Their difference is the count of elements equal to x.
</details>

## References

| Source | What it covers |
|---|---|
| [Python docs: Time complexity (wiki)](https://wiki.python.org/moin/TimeComplexity) | Costs of list, deque, set and dict operations |
| [Python docs: collections](https://docs.python.org/3/library/collections.html) | Counter, defaultdict, deque |
| [Python docs: heapq](https://docs.python.org/3/library/heapq.html) | Heap operations and the priority-queue recipe with tie-breaking counters |
| [Python docs: bisect](https://docs.python.org/3/library/bisect.html) | Binary search over sorted lists |
| [Python docs: functools.cache](https://docs.python.org/3/library/functools.html#functools.cache) | Memoization |
| [Python docs: itertools](https://docs.python.org/3/library/itertools.html) | Combinatoric iterators, accumulate, pairwise |

**Next:** [Arrays, Hashing & Prefix Sums →](03_arrays_hashing_prefix_sums.md)
