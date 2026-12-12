---
title: "Binary Search & Bisection"
description: "One invariant-based template for every binary search (lower bound on a half-open range), rotated arrays, peaks, searching a 2D matrix, and binary search on the answer: whenever 'can we do it with x?' flips once, bisect over x."
related:
  - { id: prog-play, why: "Loop invariants as a design tool; binary search is the textbook case." }
  - { id: prog-recur, why: "Divide and conquer and the recurrence T(n) = T(n/2) + O(1)." }
---

# Binary Search & Bisection

> **The one-sentence version:** binary search is not about sorted arrays. It works on any yes/no question whose answer flips from "no" to "yes" exactly once along a range. Keep the invariant "the first yes is in [lo, hi)", halve the range until lo == hi, and you never write an off-by-one again.

**Reach for it when the problem says:**

<ul class="cues">
<li>sorted, find first / last / insert position</li>
<li>rotated sorted array</li>
<li>minimum capacity / speed / days that works</li>
<li>maximise the minimum, minimise the maximum</li>
<li>n up to 10⁹ (a value, not a length)</li>
<li>O(log n) required</li>
</ul>

## One template: lower bound

Every binary search can be phrased as: *find the first index where `pred(i)` is true*, where `pred` is false…false, true…true. Use the half-open range `[lo, hi)`, with `hi = n` meaning "no index satisfies it".

<div class="trace" data-trace="lowerBound"></div>

<div class="template" markdown="1">
<div class="t-h">Template · first index where pred is true</div>

```python
def first_true(lo, hi, pred):          # pred is monotone: F F F T T T on [lo, hi)
    while lo < hi:
        mid = (lo + hi) // 2
        if pred(mid): hi = mid          # mid might be the answer: keep it
        else:         lo = mid + 1      # mid is not: discard it
    return lo                           # == hi; equals the original hi if nothing is true
```

</div>

Every variant is a choice of predicate:

| Question | Predicate on index i | Result |
|---|---|---|
| First index with `a[i] >= x` (lower bound) | `a[i] >= x` | `bisect_left` |
| First index with `a[i] > x` (upper bound) | `a[i] > x` | `bisect_right` |
| Last index with `a[i] <= x` | first `a[i] > x`, minus 1 | may be −1 |
| Count of x | upper − lower | O(log n) |
| Minimum of rotated array | `a[i] <= a[-1]` | index of the minimum |
| Peak element | `a[i] > a[i+1]` | some peak (the predicate is monotone along an ascent) |

```python
from bisect import bisect_left, bisect_right

def first_true(lo, hi, pred):
    while lo < hi:
        mid = (lo + hi) // 2
        if pred(mid): hi = mid
        else: lo = mid + 1
    return lo

a = [2, 4, 4, 4, 7, 9, 12, 15, 15, 20]
lb = first_true(0, len(a), lambda i: a[i] >= 4)
ub = first_true(0, len(a), lambda i: a[i] > 4)
print(lb, ub, ub - lb, (bisect_left(a, 4), bisect_right(a, 4)))

def search_rotated(a, x):
    k = first_true(0, len(a), lambda i: a[i] <= a[-1])     # index of the minimum
    lo, hi = (k, len(a)) if a[k] <= x <= a[-1] else (0, k)  # pick the sorted half
    i = first_true(lo, hi, lambda i: a[i] >= x)
    return i if i < hi and a[i] == x else -1

r = [15, 18, 22, 3, 5, 8, 11]
print([search_rotated(r, x) for x in (3, 11, 15, 22, 9)])
```

```text
1 4 3 (1, 4)
[3, 6, 0, 2, -1]
```

<div class="callout pitfall" markdown="1">
**The infinite loop.** With `lo = mid` (instead of `mid + 1`) and `mid = (lo + hi) // 2`, a range of two elements never shrinks. The half-open template avoids this, because `lo` always moves past `mid`. If you need "last true", search for "first false" and subtract one, rather than inventing a second template.
</div>

## Binary search on the answer

Many optimisation problems hide a monotone yes/no question. *"What is the minimum eating speed so that Koko finishes in h hours?"* Faster speeds always finish sooner, so `can_finish(speed)` goes false…false, true…true. Binary search the speed, and each probe is an O(n) simulation: O(n log(max)) in total.

<div class="trace" data-trace="bisectAnswer"></div>

<div class="template" markdown="1">
<div class="t-h">Template · minimise x such that feasible(x)</div>

```python
def min_feasible(lo, hi, feasible):     # feasible is monotone in x
    while lo < hi:
        mid = (lo + hi) // 2
        if feasible(mid): hi = mid
        else: lo = mid + 1
    return lo

# Capacity to ship within D days (LC 1011): feasible = greedy packing fits in D days
def ship_within(weights, D):
    def days_needed(cap):
        days, load = 1, 0
        for w in weights:
            if load + w > cap: days, load = days + 1, 0
            load += w
        return days
    return min_feasible(max(weights), sum(weights), lambda c: days_needed(c) <= D)
```

</div>

| Problem | Search space | Feasibility check (monotone) |
|---|---|---|
| Koko eating bananas | speed 1 … max(pile) | `Σ ceil(p / speed) ≤ h` |
| Capacity to ship in D days | max(w) … sum(w) | greedy packing uses ≤ D days |
| Split array, minimise largest sum | max … sum | greedy split makes ≤ m parts |
| Minimum days for m bouquets | min(day) … max(day) | count of bouquets ≥ m |
| k-th smallest pair distance | 0 … max − min | pairs with distance ≤ d (two pointers) ≥ k |
| Magnetic force between balls (maximise the minimum) | 1 … range | greedy placement fits m balls (search the **last** true) |
| Square root, real-valued answers | floats | `mid * mid ≤ x`; loop a fixed 60–100 times |

<div class="callout say" markdown="1">
"The answer is monotone: if capacity c works, any larger capacity works. So I'll binary search c between max(weights) and sum(weights), and check each candidate with a greedy pass. That's O(n log(sum))." This sentence names the monotonicity, the bounds, the check and the cost, which is everything the interviewer is looking for.
</div>

## Problem Ladder

{% include ladder.html pats="bsearch bisect-ans" %}

## Key Takeaways

- Rephrase every search as "first index where a monotone predicate becomes true".
- Use a half-open range `[lo, hi)`: `hi = mid` when the predicate holds, `lo = mid + 1` otherwise.
- `bisect_left` and `bisect_right` are the library versions; their difference counts equal elements.
- Rotated arrays: find the rotation point with `a[i] <= a[-1]`, then search the sorted half.
- Binary search on the answer turns "minimum x that works" into log(range) feasibility checks.

## Check Yourself

<details class="check" markdown="1"><summary>For "minimum speed so Koko finishes in h hours", what are the bounds and why?</summary>

Low is 1, the slowest meaningful speed. High is max(piles): at that speed every pile takes one hour, and since h ≥ the number of piles, that always works. Anything faster cannot help.
</details>

<details class="check" markdown="1"><summary>How do you find the <em>last</em> index where a monotone predicate is true (T T T F F)?</summary>

Search for the first index where it is false, using the negated predicate, and subtract one. If the result is −1, no index is true.
</details>

<details class="check" markdown="1"><summary>Why does a peak-finding binary search work on an unsorted array?</summary>

If `a[mid] < a[mid+1]`, the sequence rises to the right, and since the array ends (treat a[n] as −∞), some peak exists to the right. Otherwise one exists at mid or to its left. The predicate `a[i] > a[i+1]` is enough to discard half each time, and it is all the algorithm needs.
</details>

## References

| Source | What it covers |
|---|---|
| Jon Bentley, *Programming Pearls*, 2nd ed. (Addison-Wesley, 2000), column 4 | Writing a correct binary search with invariants |
| Donald Knuth, *The Art of Computer Programming*, vol. 3, §6.2.1 | Binary search analysis |
| [Python docs: bisect](https://docs.python.org/3/library/bisect.html) | `bisect_left`, `bisect_right`, key functions (3.10+) |

**Next:** [Stacks & Monotonic Structures →](07_stacks_and_monotonic.md)
