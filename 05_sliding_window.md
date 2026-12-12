---
title: "Sliding Window"
description: "Variable windows that grow on the right and shrink on the left, fixed windows, the 'exactly k = at most k − at most k−1' trick, minimum window substring, and the monotonic deque that gives a window maximum in O(1) amortised."
related:
  - { id: prog-play, why: "Amortised arguments in general, for proving 'each element enters and leaves once'." }
  - { id: prog-dsi, why: "How collections.deque is built, and why both ends are O(1)." }
---

# Sliding Window

> **The one-sentence version:** for a contiguous range that must satisfy a rule, move the right edge forward one step at a time, and whenever the window breaks the rule, move the left edge until it is valid again. Each index enters once and leaves once, so the whole scan is O(n).

**Reach for it when the problem says:**

<ul class="cues">
<li>longest / shortest substring or subarray</li>
<li>at most k distinct, at most k replacements</li>
<li>contains all characters of…</li>
<li>window of size k</li>
<li>maximum of every window</li>
</ul>

The precondition is **monotonicity**: if a window is valid, every smaller window inside it must be valid too (for "longest" problems), or every larger one (for "shortest" problems). Without it, for example a sum target with negative numbers, use prefix sums instead ([chapter 03](03_arrays_hashing_prefix_sums.md)).

## The variable window

<div class="trace" data-trace="longestUnique"></div>

<div class="template" markdown="1">
<div class="t-h">Template · longest valid window</div>

```python
def longest_valid(s):
    state = {}                          # whatever the rule needs: counts, sum, distinct…
    left = best = 0
    for right, ch in enumerate(s):
        state[ch] = state.get(ch, 0) + 1          # 1. admit s[right]
        while not valid(state):                   # 2. shrink until the rule holds
            state[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)        # 3. record the valid window
    return best
```

</div>

For **shortest** windows, flip the inner loop: *while the window is valid*, record it and shrink. Minimum window substring is the classic example. Track how many required characters are still missing, so validity is an O(1) check instead of comparing two counters.

```python
from collections import Counter

def min_window(s, t):
    need, missing = Counter(t), len(t)
    left, best = 0, (0, float("inf"))
    for right, ch in enumerate(s):
        if need[ch] > 0: missing -= 1
        need[ch] -= 1                              # negative = surplus inside the window
        while missing == 0:                        # valid: try to shrink
            if right - left < best[1] - best[0]: best = (left, right)
            need[s[left]] += 1
            if need[s[left]] > 0: missing += 1     # we just dropped a required char
            left += 1
    return "" if best[1] == float("inf") else s[best[0]:best[1] + 1]

def at_most_k_distinct(a, k):
    cnt, left, total = Counter(), 0, 0
    for right, x in enumerate(a):
        cnt[x] += 1
        while len(cnt) > k:
            cnt[a[left]] -= 1
            if cnt[a[left]] == 0: del cnt[a[left]]
            left += 1
        total += right - left + 1                  # every window ending at right
    return total

def exactly_k_distinct(a, k):                      # LC 992
    return at_most_k_distinct(a, k) - at_most_k_distinct(a, k - 1)

print(min_window("ADOBECODEBANC", "ABC"), exactly_k_distinct([1, 2, 1, 2, 3], 2))
```

```text
BANC 7
```

<div class="callout tip" markdown="1">
**"Exactly k" is not monotone, but "at most k" is.** Adding an element can move a window from 2 distinct values to 3, so you cannot shrink greedily towards "exactly 2". Count with "at most k" and subtract "at most k − 1". The same trick works for "subarrays with exactly k odd numbers" and "binary subarrays with sum k".
</div>

## The fixed window

When the size is fixed at k, slide both edges together: add `a[right]`, remove `a[right − k]`. Anagram search keeps a 26-slot count and compares it with the pattern's count, or better, tracks how many letters currently match.

## Window maximum with a monotonic deque

A heap gives the window maximum in O(log k) but needs lazy deletion. A **monotonic deque** does it in O(1) amortised. Keep indices whose values are decreasing from front to back. When a new value arrives, pop every smaller value from the back: they are older *and* smaller, so they can never be a maximum again. Pop the front when it falls out of the window.

<div class="trace" data-trace="windowMax"></div>

```python
from collections import deque

def window_max(a, k):
    dq, out = deque(), []                     # indices, values decreasing
    for i, x in enumerate(a):
        while dq and a[dq[-1]] <= x: dq.pop()  # dominated: older and not larger
        dq.append(i)
        if dq[0] <= i - k: dq.popleft()        # fell out of the window
        if i >= k - 1: out.append(a[dq[0]])
    return out

print(window_max([1, 3, -1, -3, 5, 3, 6, 7], 3))
```

```text
[3, 3, 5, 5, 6, 7]
```

| Variant | Window state | Valid when | Answer recorded |
|---|---|---|---|
| Longest substring without repeats | last index of each char | no count > 1 | after shrinking |
| Longest with ≤ k replacements (LC 424) | counts, max count | `len − max_count ≤ k` | after shrinking |
| Max consecutive ones with k flips | number of zeros | zeros ≤ k | after shrinking |
| Minimum window substring | needed counts, `missing` | `missing == 0` | while shrinking |
| Minimum size subarray sum ≥ s | running sum (positives) | `sum ≥ s` | while shrinking |
| Exactly k distinct | counts | via at-most(k) − at-most(k−1) | count windows |
| Window maximum / minimum | monotonic deque | — | `a[dq[0]]` each step |
| Longest subarray with |max − min| ≤ limit | two deques (max and min) | `max − min ≤ limit` | after shrinking |

<div class="callout pitfall" markdown="1">
**Using `if` instead of `while` to shrink.** One step left may not restore validity. The inner loop must be a `while`. The total work is still O(n), because `left` only ever moves forward.
</div>

## Problem Ladder

{% include ladder.html pats="window deque" %}

## Key Takeaways

- Windows need monotonic validity; with negative numbers in a sum, switch to prefix sums.
- Longest: grow, shrink while invalid, record. Shortest: grow, record and shrink while valid.
- Keep an O(1) validity check (a `missing` counter or the current max count), not a full comparison.
- "Exactly k" = "at most k" − "at most k − 1".
- A monotonic deque gives the window max or min in O(1) amortised; each index is pushed and popped once.

## Check Yourself

<details class="check" markdown="1"><summary>Why is the sliding window O(n) even though it has a nested loop?</summary>

The inner loop only advances `left`, and `left` never moves backwards or past `right`. Across the whole run `left` moves at most n times and `right` moves n times, so the total work is O(n).
</details>

<details class="check" markdown="1"><summary>In "longest repeating character replacement", why is it fine never to decrease <code>max_count</code> when the window shrinks?</summary>

The answer only improves when a window has a larger `max_count`. A stale, too-large `max_count` can make an invalid window look valid, but such a window has the same length as the best one already recorded, so the result is unchanged. The window just slides instead of shrinking.
</details>

<details class="check" markdown="1"><summary>Why does the window-maximum deque pop smaller elements from the back, not the front?</summary>

The newcomer is both newer and at least as large as anything smaller behind it in the deque. For the rest of their lives in the window, those elements are dominated by the newcomer, so they can never be the maximum. The front holds the oldest surviving candidate, which leaves only when it falls out of the window.
</details>

## References

| Source | What it covers |
|---|---|
| [Python docs: collections.deque](https://docs.python.org/3/library/collections.html#collections.deque) | O(1) operations at both ends |
| [LeetCode 76, Minimum Window Substring](https://leetcode.com/problems/minimum-window-substring/) | The canonical shortest-window problem |
| [LeetCode 239, Sliding Window Maximum](https://leetcode.com/problems/sliding-window-maximum/) | The monotonic deque |

**Next:** [Binary Search & Bisection →](06_binary_search.md)
