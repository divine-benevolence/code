---
title: "Greedy & Exchange Arguments"
description: "When a locally best choice is globally safe: interval scheduling by earliest end, jump game, gas station, partition labels, two-pass candy, and the exchange argument that proves each one. Plus how to recognise when greedy fails and DP is needed."
related:
  - { id: prog-greedy, why: "Exchange arguments, matroids and when greedy is provably optimal." }
  - { id: prog-dppat, why: "For the problems where greedy fails and DP takes over." }
---

# Greedy & Exchange Arguments

> **The one-sentence version:** a greedy algorithm sorts by the right key and commits to the best-looking choice without looking back. It is correct only if you can show that any optimal solution can be **exchanged**, step by step, into yours without getting worse. If you cannot argue that in a sentence, suspect DP.

**Reach for it when the problem says:**

<ul class="cues">
<li>maximum number of non-overlapping…</li>
<li>minimum number of arrows / platforms / removals</li>
<li>can you reach the end, fewest jumps</li>
<li>gas station, circular route</li>
<li>partition into as many pieces as possible</li>
<li>assign / schedule to minimise or maximise</li>
</ul>

## Interval scheduling: sort by end

To keep the most non-overlapping intervals, repeatedly take the one that **ends first**. Exchange argument: let OPT be any optimal schedule and g the greedy's first pick. OPT's first interval ends no earlier than g, so replacing it with g leaves the rest of OPT compatible. Repeat for the remaining intervals, and greedy is never worse.

<div class="trace" data-trace="activity"></div>

<div class="template" markdown="1">
<div class="t-h">Template · earliest end first</div>

```python
def max_non_overlapping(intervals):
    count, end = 0, float("-inf")
    for s, e in sorted(intervals, key=lambda iv: iv[1]):
        if s >= end:                 # compatible with everything kept so far
            count, end = count + 1, e
    return count                     # removals needed = len(intervals) - count  (LC 435)
```

</div>

Sorting by **start** or by **length** fails: one long early interval, or a short interval that overlaps two others, beats those keys. Saying which keys you rejected, and why, shows you have checked the argument.

```python
def can_jump(a):                      # LC 55: track the furthest reachable index
    reach = 0
    for i, x in enumerate(a):
        if i > reach: return False
        reach = max(reach, i + x)
    return True

def min_jumps(a):                     # LC 45: BFS by levels, greedily
    jumps = end = far = 0
    for i in range(len(a) - 1):
        far = max(far, i + a[i])
        if i == end: jumps, end = jumps + 1, far
    return jumps

def gas_station(gas, cost):           # LC 134
    if sum(gas) < sum(cost): return -1
    start = tank = 0
    for i, (g, c) in enumerate(zip(gas, cost)):
        tank += g - c
        if tank < 0: start, tank = i + 1, 0     # no start in [old start, i] can pass i
    return start

def partition_labels(s):              # LC 763
    last = {c: i for i, c in enumerate(s)}; out, start, end = [], 0, 0
    for i, c in enumerate(s):
        end = max(end, last[c])
        if i == end: out.append(end - start + 1); start = i + 1
    return out

def candy(r):                         # LC 135: two passes, each enforcing one side
    c = [1] * len(r)
    for i in range(1, len(r)):
        if r[i] > r[i - 1]: c[i] = c[i - 1] + 1
    for i in range(len(r) - 2, -1, -1):
        if r[i] > r[i + 1]: c[i] = max(c[i], c[i + 1] + 1)
    return sum(c)

print(can_jump([2, 3, 1, 1, 4]), can_jump([3, 2, 1, 0, 4]), min_jumps([2, 3, 1, 1, 4]),
      gas_station([1, 2, 3, 4, 5], [3, 4, 5, 1, 2]), partition_labels("ababcbacadefegdehijhklij"), candy([1, 0, 2, 1, 3, 2, 1]))
```

```text
True False 2 3 [9, 7, 8] 12
```

<div class="callout say" markdown="1">
**Gas station, out loud.** "If the total gas is at least the total cost, a solution exists. If I start at s and run dry before reaching i + 1, then no station between s and i can be the start either: each of them begins with at most the tank I had when passing it, which was non-negative. So I can jump straight to i + 1."
</div>

## When greedy fails

| Problem | Tempting greedy | Why it fails | What works |
|---|---|---|---|
| Coin change with coins {1, 3, 4}, amount 6 | largest coin first: 4+1+1 | 3+3 uses fewer coins | DP ([chapter 16](16_dp_knapsack.md)) |
| 0/1 knapsack | best value per weight | a heavy, valuable item can block two lighter ones | DP |
| Longest path, many graphs | take the longest edge | local length ≠ global | DP on DAGs, otherwise NP-hard |
| Interval scheduling by start time | earliest start | one long interval blocks many | sort by end |
| Fractional knapsack | best value per weight | — it **works** here | greedy |
| Huffman coding | merge the two rarest | — it **works** | greedy with a heap |

<div class="callout tip" markdown="1">
**A quick test before committing to greedy:** spend a minute looking for a small counterexample (three or four items). If the problem has a "reuse" or "capacity" structure, or choices interact far ahead, greedy usually fails. If one choice only constrains its immediate neighbours, greedy often works.
</div>

| Problem | Sort / scan key | Greedy choice | Exchange argument in one line |
|---|---|---|---|
| Max non-overlapping intervals | end | earliest end | it leaves the most room |
| Min arrows to burst balloons | end | shoot at the first end | that arrow hits every balloon overlapping it |
| Jump game | index | track the furthest reach | reach only grows |
| Gas station | index | restart after a negative tank | no skipped station could start |
| Partition labels | index | cut when i reaches the furthest last occurrence | any earlier cut splits a letter |
| Hand of straights | value | start each group at the smallest card | the smallest card must start a group |
| Task scheduler | frequency | most frequent first | idle slots come from the most frequent task |
| Assign cookies | both sorted | smallest cookie that satisfies the least greedy child | a bigger cookie would waste capacity |

## Problem Ladder

{% include ladder.html pats="greedy" %}

## Key Takeaways

- Greedy = sort by the right key + commit. It needs a proof, usually an exchange argument.
- For interval scheduling, sort by end, not start or length.
- Jump game, gas station and partition labels are one-pass greedy scans with a running "furthest" or "tank".
- Two-pass greedy (candy) enforces one constraint per pass.
- Coin change with arbitrary denominations and 0/1 knapsack are the classic places where greedy fails.

## Check Yourself

<details class="check" markdown="1"><summary>Why does "minimum arrows to burst balloons" sort by end and shoot at the first end?</summary>

The balloon that ends first must be hit by some arrow at or before its end. Shooting exactly at its end hits it plus every balloon that started before that point, which is the most an arrow for it can do. Any optimal solution's first arrow can be moved to that point without missing anything.
</details>

<details class="check" markdown="1"><summary>Show that "largest coin first" fails for coins {1, 3, 4} and amount 6.</summary>

Greedy takes 4, then 1 and 1: three coins. The optimum is 3 + 3: two coins. Taking 4 early removes the option of two 3s, so a local choice harms the global outcome.
</details>

<details class="check" markdown="1"><summary>Why is minimum-jumps (LC 45) greedy, when it looks like a BFS?</summary>

It *is* a BFS by levels. All indices reachable in j jumps form a contiguous range, and the next range ends at the furthest point reachable from it. Tracking `end` (the current level's boundary) and `far` (the next one's) walks the levels in O(n) without a queue.
</details>

## References

| Source | What it covers |
|---|---|
| Jon Kleinberg and Éva Tardos, *Algorithm Design* (Pearson, 2005), ch. 4 | Greedy algorithms and exchange arguments, including interval scheduling |
| David A. Huffman, "A method for the construction of minimum-redundancy codes", *Proceedings of the IRE* 40(9), 1952 | Huffman coding |
| [LeetCode 435, Non-overlapping Intervals](https://leetcode.com/problems/non-overlapping-intervals/) and [134, Gas Station](https://leetcode.com/problems/gas-station/) | The canonical problems |

**Next:** [Tries & String Algorithms →](19_tries_and_strings.md)
