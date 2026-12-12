---
title: "DP II: The Knapsack Family"
description: "0/1 knapsack as an items × capacity table, the one-row version and why its loop runs backwards, unbounded knapsack and coin change, counting combinations versus permutations, subset sum, partition, target sum and multi-dimensional capacities, each with a live table."
related:
  - { id: prog-dppat, why: "Knapsack variants with proofs, including bounded knapsack and pseudo-polynomial time." }
  - { id: prog-dpcat, why: "A catalogue of recurrences for revision." }
---

# DP II: The Knapsack Family

> **The one-sentence version:** whenever you pick items under a budget (weight, sum, count), the state is *(items considered so far, capacity used)*. Each item is either taken or skipped. In one-row form, iterate capacity **downwards** when each item can be used once, and **upwards** when it can be reused.

**Reach for it when the problem says:**

<ul class="cues">
<li>capacity, budget, weight limit</li>
<li>subset that sums to…</li>
<li>partition into two equal halves</li>
<li>fewest coins, number of ways to make change</li>
<li>assign + or − to reach a target</li>
<li>at most m zeros and n ones</li>
</ul>

## 0/1 knapsack

`dp[i][c]` = the best value using the first i items with capacity c. For item i, either skip it (`dp[i−1][c]`) or take it (`dp[i−1][c − w] + v`, if it fits).

<div class="trace" data-trace="knapsack"></div>

<div class="template" markdown="1">
<div class="t-h">Template · 0/1 and unbounded in one row</div>

```python
def knapsack_01(weights, values, W):
    dp = [0] * (W + 1)                      # dp[c] = best value with capacity c
    for w, v in zip(weights, values):
        for c in range(W, w - 1, -1):       # DOWNWARDS: dp[c - w] is still last item's row
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[W]

def knapsack_unbounded(weights, values, W):
    dp = [0] * (W + 1)
    for w, v in zip(weights, values):
        for c in range(w, W + 1):           # UPWARDS: dp[c - w] may already include this item
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[W]
```

</div>

The loop direction is the whole difference. Going **down**, `dp[c − w]` has not been updated for the current item yet, so the item is used at most once. Going **up**, `dp[c − w]` may already include the current item, so it can be used again. The cost is O(n·W), which is **pseudo-polynomial**: polynomial in the *value* W, not in the number of bits needed to write it.

## Coin change: minimum, combinations, permutations

<div class="trace" data-trace="coin1d"></div>

```python
def min_coins(coins, amount):              # LC 322: unbounded, minimise count
    INF = amount + 1; dp = [0] + [INF] * amount
    for c in coins:
        for a in range(c, amount + 1):
            dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] < INF else -1

def count_combinations(coins, amount):     # LC 518: coins OUTER → each multiset once
    dp = [1] + [0] * amount
    for c in coins:
        for a in range(c, amount + 1):
            dp[a] += dp[a - c]
    return dp[amount]

def count_permutations(coins, amount):     # LC 377: amount OUTER → orders counted separately
    dp = [1] + [0] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a: dp[a] += dp[a - c]
    return dp[amount]

print(min_coins([1, 2, 5], 11), min_coins([2], 3), count_combinations([1, 2, 5], 5), count_permutations([1, 2, 3], 4))
```

```text
3 -1 4 7
```

<div class="callout tip" markdown="1">
**Loop order decides what you count.** With coins in the outer loop, every way of making an amount is built in coin order (all 1s, then 2s, then 5s), so 1+2+2 and 2+1+2 are the same combination and counted once. With the amount in the outer loop, the last coin can be any coin, so different orders are different sequences.
</div>

## Subset sum and its disguises

Boolean knapsack: `can[s]` = some subset sums to s. Many problems reduce to it.

```python
def can_partition(nums):                   # LC 416: is there a subset with half the total?
    total = sum(nums)
    if total % 2: return False
    can = 1                                 # bitset: bit s set ⇔ sum s reachable
    for x in nums: can |= can << x
    return bool(can >> (total // 2) & 1)

def target_sum(nums, target):              # LC 494: +/- signs → subset with sum (total+target)/2
    total = sum(nums)
    if (total + target) % 2 or abs(target) > total: return 0
    P = (total + target) // 2; dp = [1] + [0] * P
    for x in nums:
        for s in range(P, x - 1, -1): dp[s] += dp[s - x]
    return dp[P]

def ones_and_zeroes(strs, m, n):           # LC 474: two capacities
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for s in strs:
        z, o = s.count("0"), s.count("1")
        for i in range(m, z - 1, -1):
            for j in range(n, o - 1, -1):
                dp[i][j] = max(dp[i][j], dp[i - z][j - o] + 1)
    return dp[m][n]

print(can_partition([1, 5, 11, 5]), can_partition([1, 2, 3, 5]), target_sum([1, 1, 1, 1, 1], 3), ones_and_zeroes(["10", "0001", "111001", "1", "0"], 5, 3))
```

```text
True False 5 4
```

<div class="callout say" markdown="1">
**Target sum, out loud.** "Split the numbers into a plus set P and a minus set N. Then P − N = target and P + N = total, so P = (total + target) / 2. The question becomes: how many subsets sum to P? That's a counting 0/1 knapsack." Reductions like this are what interviewers remember.
</div>

| Problem | Capacity | Each item | Value / goal | Loop |
|---|---|---|---|---|
| 0/1 knapsack | weight | once | max value | capacity ↓ |
| Unbounded knapsack | weight | any number | max value | capacity ↑ |
| Coin change (fewest coins) | amount | any number | min count | amount ↑ |
| Coin change II (combinations) | amount | any number | count | coins outer, amount ↑ |
| Combination sum IV (orderings) | amount | any number | count | amount outer |
| Partition equal subset | total / 2 | once | reachable? | sum ↓ or bitset |
| Target sum | (total + target) / 2 | once | count | sum ↓ |
| Last stone weight II | total / 2 | once | closest reachable sum | sum ↓ |
| Ones and zeroes | (zeros, ones) | once | max count | both ↓ |
| Perfect squares | n | any square | min count | n ↑ |

<div class="callout pitfall" markdown="1">
**Using the 2D table when one row will do, or one row with the wrong direction.** If you are unsure, write the 2D version first (`dp[i][c]` reads only row i − 1, or row i for unbounded), then compress it and say why the direction is safe.
</div>

## Problem Ladder

{% include ladder.html pats="knap" %}

## Key Takeaways

- State = (items considered, capacity used); each item is taken or skipped.
- One-row form: capacity downwards for 0/1, upwards for unbounded.
- Coins outer loop counts combinations; amount outer loop counts orderings.
- Subset sum, partition, target sum and last stone weight are the same boolean or counting knapsack.
- O(n·W) is pseudo-polynomial; say so, and check that W is small enough.

## Check Yourself

<details class="check" markdown="1"><summary>What goes wrong if you iterate capacity upwards in 0/1 knapsack?</summary>

When you compute `dp[c]`, the value `dp[c − w]` has already been updated with the current item, so taking the item again is possible. The result becomes the unbounded knapsack, which can use one item many times.
</details>

<details class="check" markdown="1"><summary>Why is knapsack's O(n·W) not polynomial time?</summary>

The input encodes W in about log₂ W bits, and O(n·W) is exponential in that bit length. With W up to 10⁴ the table is small; with W up to 10⁹ the DP is useless, so you need a different state (for example value as the dimension) or a different algorithm.
</details>

<details class="check" markdown="1"><summary>How does the bitset trick for partition work, and what does it cost?</summary>

Bit s of an integer means "sum s is reachable". Adding item x shifts every reachable sum by x, so `can |= can << x`. Python's big integers make each shift O(total / 64) word operations, so this runs far faster than the list-based DP, though the asymptotic cost is still O(n·total).
</details>

## References

| Source | What it covers |
|---|---|
| Silvano Martello and Paolo Toth, *Knapsack Problems: Algorithms and Computer Implementations* (Wiley, 1990) | The knapsack family in depth |
| Cormen et al., *Introduction to Algorithms*, 4th ed., ch. 14 | Dynamic programming, with the knapsack as a recurring exercise |
| [LeetCode 322, Coin Change](https://leetcode.com/problems/coin-change/) and [416, Partition Equal Subset Sum](https://leetcode.com/problems/partition-equal-subset-sum/) | The canonical problems |

**Next:** [DP III: Intervals, Bitmasks, Trees & States →](17_dp_advanced.md)
