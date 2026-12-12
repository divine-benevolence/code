---
title: "DP I: Foundations, 1D & 2D"
description: "A four-step recipe for any dynamic-programming problem (state in one sentence, recurrence, base cases, order), top-down versus bottom-up, rolling arrays, the 1D family (stairs, house robber, decode ways, word break, Kadane, LIS with patience sorting) and the 2D family (grids, LCS, edit distance)."
related:
  - { id: prog-dp, why: "Memoisation, tabulation and state design from first principles." }
  - { id: prog-dppat, why: "The DP pattern families in depth, beyond what interviews need." }
  - { id: prog-dpcat, why: "A catalogue of DP problems with their recurrences, for revision." }
---

# DP I: Foundations, 1D & 2D

> **The one-sentence version:** dynamic programming is recursion with a memory. Write `dp[i]` as a one-sentence answer to a smaller version of the problem, express it in terms of smaller indices, fill it in an order where those are already known, and the exponential tree collapses into a table.

**Reach for it when the problem says:**

<ul class="cues">
<li>number of ways</li>
<li>minimum cost / maximum value</li>
<li>can we reach / is it possible</li>
<li>longest increasing / common subsequence</li>
<li>edit distance, two strings</li>
<li>grid paths</li>
</ul>

Two properties make a problem DP: **optimal substructure** (the best answer is built from best answers to subproblems) and **overlapping subproblems** (the same subproblem is needed many times). If subproblems do not overlap, it is plain divide and conquer; if a locally best choice is always safe, it may be greedy ([chapter 18](18_greedy.md)).

## The four-step recipe

| Step | Question | House robber example |
|---|---|---|
| 1. **State** | What does `dp[i]` mean, in one sentence? | the most money from houses `0..i` |
| 2. **Recurrence** | How does `dp[i]` follow from smaller states? | `dp[i] = max(dp[i−1], dp[i−2] + a[i])`: skip i, or rob it |
| 3. **Base cases** | What are the smallest states? | `dp[−1] = dp[−2] = 0` |
| 4. **Order and answer** | Which order makes every dependency ready? Where is the answer? | left to right; `dp[n−1]` |

If step 1 takes more than one sentence, or the recurrence needs information the state does not hold, the state is wrong. Add a dimension (an index, a remaining capacity, a "holding / not holding" flag) until the recurrence closes.

<div class="template" markdown="1">
<div class="t-h">Template · top-down and bottom-up</div>

```python
from functools import cache

def rob_top_down(a):
    @cache
    def best(i):                          # most money from houses 0..i
        if i < 0: return 0
        return max(best(i - 1), best(i - 2) + a[i])
    return best(len(a) - 1)

def rob_bottom_up(a):
    prev2 = prev1 = 0                     # rolling array: dp[i-2], dp[i-1]
    for x in a:
        prev2, prev1 = prev1, max(prev1, prev2 + x)
    return prev1
```

</div>

Top-down is quicker to write and only computes reachable states; bottom-up avoids recursion limits and allows **rolling arrays**, keeping only the rows the recurrence reads. In an interview, write whichever you can get right first, then offer the other.

## The 1D family

```python
def decode_ways(s):                      # LC 91: dp over prefixes
    prev2, prev1 = 1, 1 if s[0] != "0" else 0      # ways for s[:i-1], s[:i]
    for i in range(1, len(s)):
        cur = (prev1 if s[i] != "0" else 0) + (prev2 if 10 <= int(s[i - 1:i + 1]) <= 26 else 0)
        prev2, prev1 = prev1, cur
    return prev1

def word_break(s, words):                # LC 139: can s[:i] be segmented?
    words, ok = set(words), [True] + [False] * len(s)
    L = max(map(len, words))
    for i in range(1, len(s) + 1):
        ok[i] = any(ok[j] and s[j:i] in words for j in range(max(0, i - L), i))
    return ok[-1]

def kadane(a):                           # best subarray ending here, or start fresh
    best = cur = a[0]
    for x in a[1:]:
        cur = max(x, cur + x); best = max(best, cur)
    return best

print(decode_ways("226"), decode_ways("2101"), word_break("applepenapple", ["apple", "pen"]), kadane([-2, 1, -3, 4, -1, 2, 1, -5, 4]))
```

```text
3 1 True 6
```

## Longest increasing subsequence

The O(n²) DP sets `dp[i]` = the length of the longest increasing subsequence **ending at** i. The O(n log n) version keeps `tails[k]` = the smallest possible tail of an increasing subsequence of length k + 1, and places each number with `bisect_left`. The array `tails` is always sorted, which is why binary search works.

<div class="trace" data-trace="lis"></div>

```python
from bisect import bisect_left

def lis_n2(a):
    dp = [1] * len(a)
    for i in range(len(a)):
        for j in range(i):
            if a[j] < a[i]: dp[i] = max(dp[i], dp[j] + 1)
    return max(dp)

def lis(a):                              # patience sorting
    tails = []
    for x in a:
        k = bisect_left(tails, x)        # bisect_right for non-decreasing
        if k == len(tails): tails.append(x)
        else: tails[k] = x               # a smaller tail for length k+1
    return len(tails)

a = [10, 9, 2, 5, 3, 7, 101, 18, 4, 19]
print(lis_n2(a), lis(a))
```

```text
5 5
```

## The 2D family

Two sequences or a grid give a 2D state: `dp[i][j]` answers the question for the prefixes `a[:i]` and `b[:j]`, or for the cell (i, j). Each cell reads at most three neighbours: up, left and diagonal.

<div class="trace" data-trace="editDistance"></div>

```python
def edit_distance(a, b):                 # rolling one row
    prev = list(range(len(b) + 1))       # dp[0][j] = j insertions
    for i in range(1, len(a) + 1):
        cur = [i] + [0] * len(b)
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]: cur[j] = prev[j - 1]
            else: cur[j] = 1 + min(prev[j],       # delete a[i-1]
                                   cur[j - 1],    # insert b[j-1]
                                   prev[j - 1])   # replace
        prev = cur
    return prev[-1]

def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            dp[i][j] = dp[i - 1][j - 1] + 1 if a[i - 1] == b[j - 1] else max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]

def min_path_sum(g):
    R, C = len(g), len(g[0]); dp = [float("inf")] * C; dp[0] = 0
    for r in range(R):
        for c in range(C):
            dp[c] = g[r][c] + (min(dp[c], dp[c - 1]) if c else dp[c])
    return dp[-1]

print(edit_distance("kitten", "sitting"), edit_distance("horse", "ros"), lcs("abcde", "ace"), min_path_sum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]))
```

```text
3 3 3 7
```

| Problem | State | Recurrence | Cost |
|---|---|---|---|
| Climbing stairs | ways to reach step i | `dp[i−1] + dp[i−2]` | O(n), O(1) |
| House robber | best from houses 0..i | `max(dp[i−1], dp[i−2] + a[i])` | O(n), O(1) |
| Decode ways | ways to decode `s[:i]` | one digit + two digits if valid | O(n), O(1) |
| Word break | `s[:i]` segmentable? | any j with `ok[j]` and `s[j:i]` a word | O(n·L) |
| Max subarray (Kadane) | best ending at i | `max(a[i], cur + a[i])` | O(n), O(1) |
| LIS | length ending at i / tails | `1 + max dp[j]` / bisect | O(n²) / O(n log n) |
| Unique paths, min path sum | value at cell | from up and left | O(RC), O(C) |
| LCS | LCS of prefixes | diagonal + 1, or max(up, left) | O(nm) |
| Edit distance | distance of prefixes | match: diagonal; else 1 + min of three | O(nm), O(m) |

<div class="callout pitfall" markdown="1">
**Index shifts.** 2D string DPs are cleanest with an extra row and column for the empty prefix, so `dp[i][j]` refers to `a[i−1]` and `b[j−1]`. Mixing "dp index = string index" and "dp index = prefix length" in the same solution is the most common source of off-by-one bugs.
</div>

<div class="callout say" markdown="1">
"Let me define the state first: `dp[i][j]` is the edit distance between the first i characters of a and the first j of b. The last operation was a delete, an insert or a replace, which gives three smaller states." Saying the state before writing code catches most wrong formulations before they cost time.
</div>

## Problem Ladder

{% include ladder.html pats="dp1 dp2" %}

## Key Takeaways

- State in one sentence, recurrence, base cases, order. If the recurrence will not close, add information to the state.
- Top-down with `@cache` is fastest to write; bottom-up avoids recursion limits and allows rolling arrays.
- LIS in O(n log n) keeps the smallest tail for each length and uses `bisect_left`.
- Two-sequence DPs use prefix lengths as indices, with an empty-prefix row and column.
- Most 2D DPs only read the previous row, so O(m) memory suffices.

## Check Yourself

<details class="check" markdown="1"><summary>Why can't the LIS <code>tails</code> array be used directly as the subsequence?</summary>

`tails[k]` is the smallest tail of *some* increasing subsequence of length k + 1, and later numbers overwrite entries from different subsequences. Its length is correct, but its contents may mix elements that never appear together. To reconstruct a sequence, store a parent pointer for each element when it is placed.
</details>

<details class="check" markdown="1"><summary>In edit distance, which neighbour corresponds to deleting <code>a[i−1]</code>, and why?</summary>

`dp[i−1][j]`: after deleting the last character of a's prefix, you still need to turn `a[:i−1]` into `b[:j]`. Inserting `b[j−1]` corresponds to `dp[i][j−1]`, and replacing to `dp[i−1][j−1]`.
</details>

<details class="check" markdown="1"><summary>When should you prefer bottom-up over <code>@cache</code> in Python?</summary>

When the recursion depth can exceed about 1000 frames (long strings, large n), when memory matters and a rolling array can replace the full table, or when the interviewer asks for the iterative form. Top-down is fine when the reachable state space is sparse.
</details>

## References

| Source | What it covers |
|---|---|
| Richard Bellman, *Dynamic Programming* (Princeton University Press, 1957) | The origin of the method and the principle of optimality |
| Robert A. Wagner and Michael J. Fischer, "The string-to-string correction problem", *Journal of the ACM* 21(1), 1974 | The edit-distance DP |
| Jon Bentley, "Programming Pearls: Algorithm design techniques", *Communications of the ACM* 27(9), 1984 | Maximum subarray, credited to Kadane |
| David Aldous and Persi Diaconis, "Longest increasing subsequences: from patience sorting to the Baik-Deift-Johansson theorem", *Bulletin of the AMS* 36(4), 1999 | Patience sorting and LIS |

**Next:** [DP II: The Knapsack Family →](16_dp_knapsack.md)
