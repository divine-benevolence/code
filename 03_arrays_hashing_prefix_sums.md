---
title: "Arrays, Hashing & Prefix Sums"
description: "The most common first move in a coding round: trade space for time with a hash map, and turn range questions into differences of prefix sums. Complement lookups, counting, anagram signatures, subarray sums with negatives, 2D prefix sums and difference arrays."
related:
  - { id: prog-dsi, why: "How Python's dict achieves O(1) average lookups, and when it does not." }
  - { id: prog-complex, why: "Amortised analysis, which is why appending to a dict or list is O(1) on average." }
---

# Arrays, Hashing & Prefix Sums

> **The one-sentence version:** when a brute force compares every pair, ask what you would need to have *seen already* to answer in one look. Store it in a hash map. When the question is about a contiguous range, store prefix sums, because any range sum is the difference of two prefixes.

**Reach for it when the problem says:**

<ul class="cues">
<li>pair that sums to target</li>
<li>duplicates, seen before</li>
<li>group anagrams, frequency</li>
<li>contiguous subarray with sum k</li>
<li>number of subarrays…</li>
<li>range sum, many queries</li>
</ul>

## Complement lookup

Two Sum is the template for a whole family: walk once, and for each `x` ask the map whether its partner `target − x` has been seen. One pass, O(n) time, O(n) space; the brute force is O(n²).

<div class="template" markdown="1">
<div class="t-h">Template · complement map</div>

```python
def two_sum(nums, target):
    where = {}                              # value -> index
    for i, x in enumerate(nums):
        if target - x in where:
            return [where[target - x], i]
        where[x] = i                        # insert AFTER the check: no self-pairing
    return []
```

</div>

The same shape answers "longest consecutive sequence" (a set of values; start counting only at numbers whose predecessor is absent), "contains duplicate within k" (map value → last index) and "isomorphic strings" (two maps that must agree).

## Counting and signatures

A `Counter` or a sorted tuple is a *signature*: two things are equivalent exactly when their signatures match. Anagrams share `sorted(word)` or a 26-length count tuple; a valid Sudoku has no repeated `(row, value)`, `(col, value)` or `(box, value)` key.

```python
from collections import Counter, defaultdict

def group_anagrams(words):
    groups = defaultdict(list)
    for w in words:
        key = [0] * 26
        for ch in w: key[ord(ch) - 97] += 1
        groups[tuple(key)].append(w)       # O(L) signature instead of O(L log L) sort
    return list(groups.values())

def longest_consecutive(nums):
    s, best = set(nums), 0
    for x in s:
        if x - 1 not in s:                  # only start at the beginning of a run
            y = x
            while y + 1 in s: y += 1
            best = max(best, y - x + 1)
    return best

print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))
print(longest_consecutive([100, 4, 200, 1, 3, 2]))
```

```text
[['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']]
4
```

<div class="callout tip" markdown="1">
`longest_consecutive` looks like a nested loop but is O(n): the inner `while` only runs from the start of each run, so every number is visited by it once in total. Saying this out loud ("amortised over all starts, each element is touched twice") is the kind of analysis interviewers want to hear.
</div>

## Prefix sums

Define `pre[i] = nums[0] + … + nums[i−1]`, with `pre[0] = 0`. Then the sum of `nums[i:j]` is `pre[j] − pre[i]`. Range queries become O(1) after O(n) preprocessing. Add a hash map and you can **count** subarrays with a given sum, negatives included, in one pass: at each position, the number of earlier prefixes equal to `pre − k` is the number of subarrays ending here with sum k.

<div class="trace" data-trace="subarraySumK"></div>

<div class="template" markdown="1">
<div class="t-h">Template · prefix sum + hash map</div>

```python
def count_subarrays(nums, k):
    seen = {0: 1}                 # the empty prefix: subarrays that start at index 0
    pre = count = 0
    for x in nums:
        pre += x
        count += seen.get(pre - k, 0)
        seen[pre] = seen.get(pre, 0) + 1
    return count
```

</div>

| Variant | What goes in the map | Note |
|---|---|---|
| Count subarrays with sum k | prefix → count | Seed `{0: 1}` |
| Longest subarray with sum k | prefix → **first** index | Never overwrite; you want the earliest |
| Equal 0s and 1s (LC 525) | Map 0 → −1, then longest sum 0 | A change of representation turns it into the row above |
| Sum divisible by k (LC 974) | `pre % k` → count | Python's `%` is already non-negative |
| Subarray sum multiple of k, length ≥ 2 (LC 523) | `pre % k` → first index | Check `i − first ≥ 2` |
| Product except self (LC 238) | prefix products × suffix products | Two passes, no division |

## 2D prefix sums and difference arrays

The same idea in two dimensions: `P[r][c]` holds the sum of the rectangle above and to the left, and any sub-rectangle is four lookups by inclusion–exclusion. Its inverse, the **difference array**, handles many range *updates*: add v to `d[l]`, subtract it at `d[r+1]`, and a single prefix-sum pass applies every update at once.

```python
def prefix_2d(g):
    R, C = len(g), len(g[0])
    P = [[0] * (C + 1) for _ in range(R + 1)]
    for r in range(R):
        for c in range(C):
            P[r + 1][c + 1] = g[r][c] + P[r][c + 1] + P[r + 1][c] - P[r][c]
    return lambda r1, c1, r2, c2: P[r2 + 1][c2 + 1] - P[r1][c2 + 1] - P[r2 + 1][c1] + P[r1][c1]

g = [[3, 0, 1, 4], [5, 6, 3, 2], [1, 2, 0, 1], [4, 1, 0, 1]]
rect = prefix_2d(g)
print(rect(1, 1, 2, 2), rect(0, 0, 3, 3))

def apply_ranges(n, updates):          # car pooling, flight bookings, range addition
    d = [0] * (n + 1)
    for l, r, v in updates:
        d[l] += v; d[r + 1] -= v
    out, run = [], 0
    for i in range(n):
        run += d[i]; out.append(run)
    return out

print(apply_ranges(6, [(1, 3, 2), (2, 5, 3), (0, 1, -1)]))
```

```text
11 34
[-1, 1, 5, 5, 3, 3]
```

<div class="callout pitfall" markdown="1">
**Forgetting `{0: 1}`.** Without it, subarrays that start at index 0 are never counted. Trace `[3]` with k = 3: the prefix is 3, and you need an earlier prefix of 0, which only the seed provides.
</div>

<div class="callout listen" markdown="1">
Interviewers listen for *why* a hash map is O(1): "average case, assuming a good hash; worst case O(n) per operation under adversarial collisions." It also helps to say when a plain array beats a map. If keys are small integers (letters, ages, values ≤ 10⁵), an array of counts is faster and uses less memory.
</div>

## Problem Ladder

{% include ladder.html pats="hash prefix" %}

## Key Takeaways

- Hash maps turn "find the partner" from O(n) per element into O(1): store what you have seen, look up what you need.
- Signatures (sorted strings, count tuples) turn equivalence questions into dictionary keys.
- `sum(nums[i:j]) = pre[j] − pre[i]`; counting subarrays with sum k is counting earlier prefixes equal to `pre − k`.
- Prefix sums work with negatives, where sliding windows fail.
- Difference arrays apply many range updates in one O(n) pass; 2D prefix sums answer rectangle queries in O(1).

## Check Yourself

<details class="check" markdown="1"><summary>For "longest subarray with sum k", why must you store the <em>first</em> index of each prefix and never overwrite it?</summary>

The subarray from index i+1 to j has length j − i. To maximise it for a fixed j, you want the smallest i with `pre[i] = pre[j] − k`, which is the first time that prefix appeared. Overwriting would keep a later, shorter one.
</details>

<details class="check" markdown="1"><summary>How do you count subarrays whose sum is divisible by k, and why does it work?</summary>

Two prefixes with the same remainder mod k differ by a multiple of k, so the subarray between them is divisible by k. Count prefixes by `pre % k`, seeded with `{0: 1}`, and add the current remainder's count at each step. In Python `%` is non-negative, but in C++ or Java fix negative remainders with `((pre % k) + k) % k`.
</details>

<details class="check" markdown="1"><summary>When is an array of counts better than a dict?</summary>

When the keys are small dense integers, such as 26 letters, ASCII codes or values bounded by about 10⁶. Indexing an array has no hashing cost, the memory is contiguous and the order is defined.
</details>

## References

| Source | What it covers |
|---|---|
| Cormen, Leiserson, Rivest, Stein, *Introduction to Algorithms*, 4th ed. (MIT Press, 2022), ch. 11 | Hash tables, expected O(1) operations |
| [Python docs: collections](https://docs.python.org/3/library/collections.html) | Counter and defaultdict |
| [LeetCode 560, Subarray Sum Equals K](https://leetcode.com/problems/subarray-sum-equals-k/) | The canonical prefix-sum + hash-map problem |

**Next:** [Two Pointers →](04_two_pointers.md)
