---
title: "Two Pointers"
description: "Converging pointers on sorted input, same-direction read/write pointers for in-place edits, the Dutch national flag partition, 3Sum, container with most water and trapping rain water, each with a live trace and the invariant that makes it correct."
related:
  - { id: prog-play, why: "Invariants as a problem-solving tool, which is what makes two-pointer proofs short." }
  - { id: prog-complex, why: "Why a sort in front of a linear scan still gives O(n log n) overall." }
---

# Two Pointers

> **The one-sentence version:** put a pointer at each end of a sorted array and compare. The comparison proves that one end can never be part of an answer, so you discard it and move inward. n steps replace n² pairs.

**Reach for it when the problem says:**

<ul class="cues">
<li>sorted array, pair or triplet with a target</li>
<li>palindrome</li>
<li>in-place, O(1) extra space</li>
<li>remove duplicates, move zeroes</li>
<li>partition into classes</li>
<li>container, trapping water</li>
</ul>

## Converging pointers

On a sorted array, if `a[lo] + a[hi]` is too small, every pair using `a[lo]` with anything at or left of `hi` is also too small, so `lo` can never be in an answer: move it right. If the sum is too big, `hi` is useless: move it left. Each step discards one index for good, so the scan is O(n).

<div class="trace" data-trace="twoSumSorted"></div>

<div class="template" markdown="1">
<div class="t-h">Template · converging pointers</div>

```python
def pair_with_sum(a, target):          # a is sorted
    lo, hi = 0, len(a) - 1
    while lo < hi:
        s = a[lo] + a[hi]
        if s == target: return lo, hi
        if s < target: lo += 1          # a[lo] is too small for every remaining partner
        else:          hi -= 1          # a[hi] is too large for every remaining partner
    return None
```

</div>

**3Sum** fixes the first element and runs the template on the rest: O(n²) instead of O(n³). The only subtle part is skipping duplicates so each triplet appears once.

```python
def three_sum(nums):
    nums.sort(); out = []
    for i in range(len(nums) - 2):
        if i and nums[i] == nums[i - 1]: continue       # same first element → same triplets
        if nums[i] > 0: break                           # smallest is positive: no zero sum left
        lo, hi = i + 1, len(nums) - 1
        while lo < hi:
            s = nums[i] + nums[lo] + nums[hi]
            if s < 0: lo += 1
            elif s > 0: hi -= 1
            else:
                out.append([nums[i], nums[lo], nums[hi]])
                lo += 1
                while lo < hi and nums[lo] == nums[lo - 1]: lo += 1
                hi -= 1
    return out

def max_area(h):                        # container with most water
    lo, hi, best = 0, len(h) - 1, 0
    while lo < hi:
        best = max(best, (hi - lo) * min(h[lo], h[hi]))
        if h[lo] < h[hi]: lo += 1       # the shorter wall limits every narrower container
        else: hi -= 1
    return best

print(three_sum([-1, 0, 1, 2, -1, -4]), max_area([1, 8, 6, 2, 5, 4, 8, 3, 7]))
```

```text
[[-1, -1, 2], [-1, 0, 1]] 49
```

<div class="callout say" markdown="1">
For *container with most water*: "Every container that keeps the shorter wall and moves the other one inward is narrower and no taller, because the height is capped by the shorter wall. So the shorter wall can be discarded." That one sentence is the whole correctness proof, and interviewers ask for it.
</div>

## Same-direction pointers: read and write

For in-place edits, `read` scans everything and `write` marks the end of the kept prefix. Elements before `write` are final.

```python
def remove_duplicates(a):               # sorted; keep one of each, return new length
    write = 1
    for read in range(1, len(a)):
        if a[read] != a[write - 1]:
            a[write] = a[read]; write += 1
    return write

def move_zeroes(a):                     # stable: non-zeros keep their order
    write = 0
    for read in range(len(a)):
        if a[read] != 0:
            a[write], a[read] = a[read], a[write]; write += 1
    return a

a = [1, 1, 2, 3, 3, 3, 4]; n = remove_duplicates(a); print(a[:n], move_zeroes([0, 1, 0, 3, 12]))
```

```text
[1, 2, 3, 4] [1, 3, 12, 0, 0]
```

## Three-way partition (Dutch national flag)

Three pointers keep four regions: `[0, lo)` holds 0s, `[lo, mid)` 1s, `[mid, hi]` is unknown and `(hi, end)` holds 2s. Each step shrinks the unknown band by one. This is also the partition step of quickselect and of three-way quicksort.

<div class="trace" data-trace="dutchFlag"></div>

<div class="callout pitfall" markdown="1">
When you swap a 2 to the `hi` end, **do not advance `mid`**. The element that came back from `hi` is unexamined and might be a 0. When you swap a 0 to the `lo` end, you can advance both, because what came back from `lo` is a known 1.
</div>

## Trapping rain water

The water above bar i is `min(max_left, max_right) − h[i]`. Two pointers avoid storing both arrays. Whichever side has the lower running maximum is the side whose water level is already decided, because the other side is guaranteed to have a wall at least that tall.

<div class="trace" data-trace="trapWater"></div>

| Variant | Pointer movement | Key invariant |
|---|---|---|
| Pair sum in sorted array | inward from both ends | discarded index cannot pair with anything left |
| 3Sum / 4Sum | fix k−2, then inward | sorted + skip duplicates |
| Valid palindrome (II) | inward; on mismatch try skipping either side once | prefix and suffix already matched |
| Remove duplicates / move zeroes | read and write, same direction | `[0, write)` is final |
| Sort colors | three pointers | four regions, unknown band shrinks |
| Trapping rain water | inward, move the lower max | the lower side's level is decided |
| Merge two sorted arrays in place | from the **back** | writing never overwrites unread data |

## Problem Ladder

{% include ladder.html pats="two-ptr partition" %}

## Key Takeaways

- Converging pointers need a reason to discard one end; on sorted data, the comparison provides it.
- 3Sum is "fix one, two-pointer the rest", with duplicate skipping at both levels.
- Read and write pointers do in-place filtering with O(1) space; everything before `write` is final.
- The Dutch-flag partition keeps four regions; do not advance `mid` after swapping with `hi`.
- State the invariant out loud. It is your correctness proof.

## Check Yourself

<details class="check" markdown="1"><summary>Why does 3Sum sort first, and what does the sort cost relative to the rest?</summary>

Sorting enables the two-pointer discard argument and makes duplicates adjacent, so they are easy to skip. It costs O(n log n), which is dominated by the O(n²) pair search.
</details>

<details class="check" markdown="1"><summary>In trapping rain water with two pointers, why is it safe to settle the side with the lower running maximum?</summary>

Suppose `left_max ≤ right_max`. The water at `lo` is `min(left_max, true_right_max) − h[lo]`. The true right maximum is at least `right_max`, which is at least `left_max`, so the minimum is exactly `left_max`. The other side cannot change the answer.
</details>

<details class="check" markdown="1"><summary>How do you merge sorted array B into A, where A has room at the end, in O(1) extra space?</summary>

Fill from the back. Keep pointers at the last real element of A, the last element of B and the last slot of A, and write the larger of the two candidates into the slot. Writing backwards never overwrites an element of A that has not been read yet.
</details>

## References

| Source | What it covers |
|---|---|
| Edsger W. Dijkstra, *A Discipline of Programming* (Prentice-Hall, 1976), ch. 14 | The Dutch national flag problem |
| C. A. R. Hoare, "Algorithm 65: Find", *Communications of the ACM* 4(7), 1961 | Partition-based selection (quickselect) |
| [LeetCode 15, 3Sum](https://leetcode.com/problems/3sum/) and [42, Trapping Rain Water](https://leetcode.com/problems/trapping-rain-water/) | The canonical problems |

**Next:** [Sliding Window →](05_sliding_window.md)
