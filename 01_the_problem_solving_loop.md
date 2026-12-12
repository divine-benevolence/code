---
title: "The Problem-Solving Loop"
description: "A repeatable six-step loop for any coding round: clarify, examples, brute force, pattern, code, test. Includes the complexity budget that turns input sizes into an algorithm class, and a live lab to feel it."
related:
  - { id: prog-complex, why: "Big-O, amortised cost and what Python operations really cost, derived properly." }
  - { id: prog-play, why: "A longer playbook for unfamiliar problems: invariants, reductions, working backwards." }
  - { id: prog-recur, why: "Recursion trees and the master theorem, for when you need to justify a divide-and-conquer bound." }
---

# The Problem-Solving Loop

> **The one-sentence version:** the candidates who look fast are running the same six steps every time: clarify, examples, brute force, pattern, code, test. The input size tells you which complexity the interviewer expects before you write a line.

**Reach for this chapter when:**

<ul class="cues">
<li>you freeze on a problem you have not seen</li>
<li>you jump straight to code and then rewrite it twice</li>
<li>you are not sure whether O(n²) is acceptable</li>
<li>your solutions are right but your feedback says "communication"</li>
</ul>

## The six steps

| Step | Time in a 45-minute round | What you say | What it protects you from |
|---|---|---|---|
| **1. Clarify** | 2–4 min | "Can the array be empty? Negative numbers? Duplicates? How large is n?" | Solving the wrong problem |
| **2. Examples** | 2–3 min | Work one normal case and one edge case by hand, out loud | Misreading the output format |
| **3. Brute force** | 1–2 min | "The obvious way is O(n²): try every pair. I'll improve it." | Silence; it also gives you a test oracle |
| **4. Pattern** | 3–6 min | "Sorted plus pairs → two pointers, O(n)." State time and space. | Coding an approach that cannot meet the budget |
| **5. Code** | 15–20 min | Narrate intent per block, not per keystroke | Bugs from rushing, and an interviewer who cannot follow |
| **6. Test** | 5 min | Trace your own example through the code; then edge cases | Off-by-one errors the interviewer will find for you |

<div class="callout say" markdown="1">
"Before I code: I'll use a hash map from prefix sum to count, which is O(n) time and O(n) space. The edge case is a subarray that starts at index 0, so I'll seed the map with `{0: 1}`. Does that sound reasonable?" One sentence like this covers steps 4 and 5 and invites a correction before it costs you ten minutes.
</div>

## The complexity budget

Interview platforms and online judges run about 10⁷ simple Python operations, or 10⁸–10⁹ in C++, per second. The constraint on n is therefore a strong hint about the intended algorithm.

<figure class="plate" data-plate="budget" data-n="100000"><div class="fig"></div><figcaption><b>Operations at n = 100,000, log scale.</b> Green fits in a second of Python; amber needs a compiled language; red does not finish. At this size the interviewer wants O(n log n) or better; O(n²) is already 10¹⁰.</figcaption></figure>

| Constraint on n | Usual intended class | Typical patterns |
|---|---|---|
| n ≤ 10–12 | O(n!) or O(2ⁿ · n) | Backtracking, permutations, bitmask DP |
| n ≤ 20–25 | O(2ⁿ) | Subsets, meet-in-the-middle |
| n ≤ 500 | O(n³) | Interval DP, Floyd–Warshall |
| n ≤ 5,000 | O(n²) | 2D DP, all pairs |
| n ≤ 10⁵–10⁶ | O(n log n) or O(n) | Sorting, heaps, two pointers, sliding window, prefix sums |
| n ≥ 10⁹ (a value, not a length) | O(log n) or O(1) | Binary search on the answer, maths |

Drag n in the lab and switch the language to see which classes survive.

<div class="lab" data-lab="budget"></div>

## Recognising the pattern

Step 4 is where practice pays. The pattern chapters each open with **cues**: phrases in a problem statement that point to the pattern. A few of the strongest:

| The statement says… | Think first of | Chapter |
|---|---|---|
| contiguous subarray, sum equals k | prefix sums + hash map | [03](03_arrays_hashing_prefix_sums.md) |
| sorted, find a pair or triplet | two pointers | [04](04_two_pointers.md) |
| longest/shortest substring with a condition | sliding window | [05](05_sliding_window.md) |
| minimum capacity/speed that works | binary search on the answer | [06](06_binary_search.md) |
| next greater / previous smaller | monotonic stack | [07](07_stacks_and_monotonic.md) |
| top k, kth largest, a stream | heap | [09](09_heaps_and_top_k.md) |
| prerequisites, build order | topological sort | [12](12_graphs_traversal.md) |
| all combinations / arrangements | backtracking | [14](14_backtracking.md) |
| count ways, minimum cost, can we reach | dynamic programming | [15](15_dp_foundations.md) |

The [Pattern Atlas](atlas.md) lets you tick the cues you see and filters the patterns that match.

## A worked example, start to finish

*Problem: given an array of integers and k, count the contiguous subarrays whose sum is k.*

**Clarify.** Negatives allowed? (Yes, which rules out a sliding window, because the sum is not monotone as the window grows.) Size? (n up to 2·10⁴.) **Examples.** `[1, 1, 1]`, k = 2 → 2. **Brute force.** Every (i, j) pair with a running sum: O(n²), which would pass at 2·10⁴, but say you can do better. **Pattern.** "Sum of a subarray = difference of two prefix sums", so count earlier prefixes equal to `pre − k`. **Code** and **test**:

```python
def subarray_sum(nums, k):
    seen = {0: 1}                 # prefix sum -> how many times seen
    pre = count = 0
    for x in nums:
        pre += x
        count += seen.get(pre - k, 0)
        seen[pre] = seen.get(pre, 0) + 1
    return count

def brute(nums, k):               # step 3 doubles as a test oracle
    return sum(sum(nums[i:j + 1]) == k for i in range(len(nums)) for j in range(i, len(nums)))

import random
random.seed(1)
for _ in range(500):
    a = [random.randint(-3, 3) for _ in range(random.randint(0, 12))]
    k = random.randint(-4, 4)
    assert subarray_sum(a, k) == brute(a, k)
print(subarray_sum([1, 1, 1], 2), subarray_sum([1, 2, -1, 3, 1, 2, -2, 1], 3), "· 500 random cases agree")
```

```text
2 5 · 500 random cases agree
```

The brute force from step 3 became a randomized test in three lines. In a live round you will not run 500 cases, but saying "I would check this against the brute force on random small inputs" is exactly the verification signal interviewers look for.

<div class="callout pitfall" markdown="1">
**Optimising before it works.** If the optimal idea does not come within about five minutes, code the brute force cleanly, test it, then improve it. A working O(n²) with a clear plan for O(n) usually scores better than an unfinished O(n).
</div>

<div class="callout ai" markdown="1">
In AI-assisted rounds, steps 1–4 and step 6 become **more** important, not less: they are how you steer and check the assistant. "Generate a solution" is a weak prompt. "Implement the prefix-sum approach I described, seeded with `{0: 1}`, and write three tests including negatives" is a strong one. [Chapter 40](40_ai_era_drills.md) drills this.
</div>

## When you are stuck

Work through these in order, out loud:

1. **Solve a smaller case by hand** and watch what you do. Your hands often know the algorithm.
2. **Ask what would make it easy.** Sorted input? A known answer size? Then pay for that property: sort it (O(n log n)), or binary search the answer.
3. **Change the representation.** Prefix sums, a graph, a bitmask, the difference array.
4. **Ask what repeats.** Repeated subproblems mean DP; a repeated "best so far" means a heap or monotonic structure.
5. **Ask for a hint, precisely.** "I have an O(n²) DP; I suspect the inner loop can be a heap. Am I on the right track?" This is a fair move and costs much less than ten silent minutes.

## Key Takeaways

- Run the same six steps every time: clarify, examples, brute force, pattern, code, test.
- The constraint on n tells you the intended complexity: about 10⁷ Python operations per second.
- The brute force is not wasted. It is your test oracle and your fallback.
- State the plan and complexity before coding, and ask whether it sounds reasonable.
- Test by tracing your own example through your own code, then edge cases: empty, one element, all equal, negatives, maximum size.

## Check Yourself

<details class="check" markdown="1"><summary>n ≤ 2·10⁵ and you have an O(n²) idea. What do you do?</summary>

Say the O(n²) idea and its cost (4·10¹⁰ operations, far over budget). Then look for an O(n log n) or O(n) pattern: sorting, a heap, two pointers, a window or prefix sums. If none comes quickly, code the O(n²) version cleanly and keep looking for the improvement out loud.
</details>

<details class="check" markdown="1"><summary>Why does "negatives allowed" rule out a sliding window for subarray sum = k?</summary>

A sliding window needs monotonicity: growing the window must only increase the sum, and shrinking it only decrease it, so you know which edge to move. With negatives, adding an element can lower the sum, so neither move is safe. Prefix sums with a hash map do not need monotonicity.
</details>

<details class="check" markdown="1"><summary>Name five edge cases worth testing for almost any array problem.</summary>

Empty input; a single element; all elements equal; negative numbers or zeros; the largest allowed size (for complexity). Also duplicates and an already-sorted or reverse-sorted input when order matters.
</details>

## Problem Ladder

Warm-up problems for practising the loop itself; every chapter in Part I has its own ladder.

{% include ladder.html pats="hash prefix" %}

## References

| Source | What it covers |
|---|---|
| Gayle Laakmann McDowell, *Cracking the Coding Interview*, 6th ed. (CareerCup, 2015) | The classic step-by-step approach to coding rounds |
| Steven Skiena, *The Algorithm Design Manual*, 3rd ed. (Springer, 2020) | Problem recognition and the "war stories" style of reasoning |
| [LeetCode](https://leetcode.com/) | The problems linked in every ladder |
| [interviewing.io](https://interviewing.io/) | Public recordings and write-ups of real mock interviews |

**Next:** [Python for Interviews →](02_python_for_interviews.md)
