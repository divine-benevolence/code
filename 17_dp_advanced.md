---
title: "DP III: Intervals, Bitmasks, Trees & States"
description: "The DP shapes that appear in harder rounds: interval DP (palindromes, burst balloons) filled by length, bitmask DP over subsets (travelling salesman, assignment), DP on trees returning a tuple, and state-machine DP for the stock problems with cooldowns, fees and k transactions."
related:
  - { id: prog-dppat, why: "Interval, bitmask and tree DP in more depth, with proofs." }
  - { id: prog-bits, why: "Bitmask manipulation, which bitmask DP is built on." }
  - { id: prog-dpcat, why: "A catalogue of recurrences across all DP families." }
---

# DP III: Intervals, Bitmasks, Trees & States

> **The one-sentence version:** when a 1D or 2D index is not enough, name the state explicitly. An **interval** `[i, j]` filled by length, a **subset** encoded as a bitmask, a **subtree** returning a small tuple, or a **machine state** such as holding or not holding a stock.

**Reach for it when the problem says:**

<ul class="cues">
<li>palindromic substring / subsequence</li>
<li>burst balloons, merge stones, matrix chain</li>
<li>visit every node once, assign each person a task (n ≤ 20)</li>
<li>rob houses on a tree</li>
<li>buy and sell stock with cooldown / fee / k transactions</li>
<li>at each step you are in one of a few modes</li>
</ul>

## Interval DP

`dp[i][j]` answers the question for the substring or subarray `a[i..j]`. It depends on shorter intervals inside it, so fill by **increasing length**, or iterate i downwards and j upwards.

<div class="trace" data-trace="palindromeDP"></div>

```python
def longest_pal_subseq(s):                 # LC 516
    n = len(s); dp = [[0] * n for _ in range(n)]
    for i in range(n - 1, -1, -1):          # i downwards, j upwards: inner intervals are ready
        dp[i][i] = 1
        for j in range(i + 1, n):
            dp[i][j] = dp[i + 1][j - 1] + 2 if s[i] == s[j] else max(dp[i + 1][j], dp[i][j - 1])
    return dp[0][n - 1]

def burst_balloons(nums):                  # LC 312: choose the LAST balloon burst in (i, j)
    a = [1] + nums + [1]; n = len(a)
    dp = [[0] * n for _ in range(n)]
    for length in range(2, n):
        for i in range(n - length):
            j = i + length
            dp[i][j] = max(dp[i][k] + a[i] * a[k] * a[j] + dp[k][j] for k in range(i + 1, j))
    return dp[0][n - 1]

def longest_pal_substring(s):              # expand around centres: O(n²) time, O(1) space
    best = ""
    for c in range(2 * len(s) - 1):
        l, r = c // 2, (c + 1) // 2
        while l >= 0 and r < len(s) and s[l] == s[r]: l -= 1; r += 1
        if r - l - 1 > len(best): best = s[l + 1:r]
    return best

print(longest_pal_subseq("bbbab"), burst_balloons([3, 1, 5, 8]), longest_pal_substring("forgeeksskeegfor"))
```

```text
4 167 geeksskeeg
```

<div class="callout tip" markdown="1">
**Burst balloons: think about the last move, not the first.** If k is the *last* balloon burst between i and j, its neighbours at that moment are exactly a[i] and a[j], and the two sides are independent subproblems. Choosing the first balloon instead leaves neighbours that depend on later choices, and the recurrence does not close.
</div>

## Bitmask DP

When n ≤ 20 and the state is "which items have been used", encode the used set as the bits of an integer: 2ⁿ states. The travelling-salesman DP `dp[mask][v]` = the cheapest path that visits exactly `mask` and ends at `v` costs O(2ⁿ · n²), far better than n!.

```python
from functools import cache

def tsp(dist):                              # Held–Karp
    n = len(dist); FULL = (1 << n) - 1
    @cache
    def go(mask, v):                        # min cost to finish, at v, having visited mask
        if mask == FULL: return dist[v][0]
        return min(dist[v][u] + go(mask | 1 << u, u) for u in range(n) if not mask >> u & 1)
    return go(1, 0)

def min_assignment(cost):                   # person i = popcount(mask) gets one unused task
    n = len(cost); dp = [float("inf")] * (1 << n); dp[0] = 0
    for mask in range(1 << n):
        i = bin(mask).count("1")
        if i == n: continue
        for t in range(n):
            if not mask >> t & 1:
                dp[mask | 1 << t] = min(dp[mask | 1 << t], dp[mask] + cost[i][t])
    return dp[-1]

D = [[0, 10, 15, 20], [10, 0, 35, 25], [15, 35, 0, 30], [20, 25, 30, 0]]
print(tsp(D), min_assignment([[9, 2, 7, 8], [6, 4, 3, 7], [5, 8, 1, 8], [7, 6, 9, 4]]))
```

```text
80 13
```

## DP on trees

Return a small tuple from each subtree and combine the children's tuples at the parent. *House robber III* returns `(best if this node is robbed, best if it is not)`.

```python
class T:
    def __init__(self, v, l=None, r=None): self.v, self.l, self.r = v, l, r

def rob_tree(root):
    def go(n):                              # (rob n, skip n)
        if not n: return 0, 0
        lr, ls = go(n.l); rr, rs = go(n.r)
        return n.v + ls + rs, max(lr, ls) + max(rr, rs)
    return max(go(root))

print(rob_tree(T(3, T(4, T(1), T(3)), T(5, None, T(1)))))
```

```text
9
```

## State-machine DP: the stock problems

Draw the states and the transitions; each day applies every transition once. With **cooldown**, the states are *hold*, *sold today* and *rest*.

<div class="trace" data-trace="stockStates"></div>

```python
def max_profit_cooldown(p):                 # LC 309
    hold, sold, rest = float("-inf"), 0, 0
    for x in p:
        hold, sold, rest = max(hold, rest - x), hold + x, max(rest, sold)
    return max(sold, rest)

def max_profit_k(k, p):                     # LC 188: buy[j], sell[j] for the j-th transaction
    buy, sell = [float("-inf")] * (k + 1), [0] * (k + 1)
    for x in p:
        for j in range(1, k + 1):
            buy[j] = max(buy[j], sell[j - 1] - x)
            sell[j] = max(sell[j], buy[j] + x)
    return sell[k]

def max_profit_fee(p, fee):                 # LC 714
    hold, cash = float("-inf"), 0
    for x in p: hold, cash = max(hold, cash - x), max(cash, hold + x - fee)
    return cash

print(max_profit_cooldown([1, 2, 3, 0, 2]), max_profit_k(2, [3, 2, 6, 5, 0, 3]), max_profit_fee([1, 3, 2, 8, 4, 9], 2))
```

```text
3 7 8
```

| Shape | State | Order | Typical cost | Examples |
|---|---|---|---|---|
| Interval | `[i, j]` | by length | O(n²)–O(n³) | palindromes, burst balloons, matrix chain, merge stones |
| Bitmask | subset (+ last item) | by mask | O(2ⁿ·n) – O(2ⁿ·n²) | TSP, assignment, shortest path visiting all nodes |
| Tree | subtree → tuple | postorder | O(n) | house robber III, tree diameter, cameras |
| State machine | (day, mode) | by day | O(n·modes) | stock with cooldown, fee, k transactions |
| Digit DP | (position, tight, …) | by position | O(digits·states) | count numbers ≤ N with a digit property |

<div class="callout pitfall" markdown="1">
**Simultaneous updates in state machines.** `hold = max(hold, rest − x)` followed by `rest = max(rest, sold)` on separate lines reads the *new* `hold` where the old one was meant. Use tuple assignment, as above, so every transition reads yesterday's values.
</div>

## Problem Ladder

{% include ladder.html pats="dp-adv" %}

## Key Takeaways

- Interval DP: `dp[i][j]` from shorter intervals; fill by length, or i down and j up.
- For merge-and-score problems, choose the **last** operation inside the interval.
- Bitmask DP turns n! orderings into 2ⁿ·n states; use it when n ≤ ~20.
- Tree DP returns a tuple per subtree, combined in postorder.
- State-machine DP: draw the modes and transitions, then update all of them simultaneously each step.

## Check Yourself

<details class="check" markdown="1"><summary>Why is "expand around centres" preferred to an interval DP for the longest palindromic substring?</summary>

Both are O(n²) time, but expansion uses O(1) space instead of an n × n table and is shorter to write. There are 2n − 1 centres (characters and gaps), and each expansion stops at the first mismatch. Manacher's algorithm reaches O(n) if needed.
</details>

<details class="check" markdown="1"><summary>How many states does Held–Karp have for n = 16, and is it feasible?</summary>

2¹⁶ masks × 16 end nodes ≈ 10⁶ states, each with up to 16 transitions: about 1.7·10⁷ operations. That is feasible in Python in a few seconds and instant in C++. By contrast, 15! ≈ 1.3·10¹² permutations is not.
</details>

<details class="check" markdown="1"><summary>For stocks with at most k transactions, when can you ignore k?</summary>

When k ≥ n/2, the limit can never bind, because a transaction needs at least two days. The problem then reduces to summing every positive day-to-day increase, which is O(n).
</details>

## References

| Source | What it covers |
|---|---|
| Michael Held and Richard M. Karp, "A dynamic programming approach to sequencing problems", *Journal of SIAM* 10(1), 1962 | The bitmask DP for the travelling salesman |
| Glenn Manacher, "A new linear-time on-line algorithm for finding the smallest initial palindrome of a string", *Journal of the ACM* 22(3), 1975 | Linear-time palindromes |
| Cormen et al., *Introduction to Algorithms*, 4th ed., §14.2 | Matrix-chain multiplication, the classic interval DP |

**Next:** [Greedy & Exchange Arguments →](18_greedy.md)
