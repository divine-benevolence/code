---
title: "Backtracking"
description: "Choose, explore, un-choose: one template that generates subsets, permutations and combinations, handles duplicates, and solves constraint problems (N-Queens, Sudoku, word search, palindrome partitioning) with pruning that cuts the tree early."
related:
  - { id: prog-recur, why: "Recursion trees and how to count their nodes, which is how you bound a backtracking search." }
  - { id: prog-bits, why: "Bitmasks, which make N-Queens and subset enumeration faster." }
---

# Backtracking

> **The one-sentence version:** backtracking is a depth-first walk over a tree of partial solutions. At each node you **choose** an option, **explore** everything below it, then **un-choose** it. Its speed comes entirely from pruning, which means abandoning a branch the moment it cannot lead to a valid answer.

**Reach for it when the problem says:**

<ul class="cues">
<li>all subsets / permutations / combinations</li>
<li>generate every valid…</li>
<li>place n queens, fill a Sudoku</li>
<li>find a word in a grid</li>
<li>partition a string into…</li>
<li>n is small (≤ 10–20)</li>
</ul>

## The template

<div class="trace" data-trace="backtrack"></div>

<div class="template" markdown="1">
<div class="t-h">Template · choose → explore → un-choose</div>

```python
def backtrack(path, choices):
    if is_complete(path):
        results.append(path[:])          # COPY: path keeps changing after this
        return
    for c in choices_from(path, choices):
        if not feasible(path, c): continue   # prune as early as possible
        path.append(c)                   # choose
        backtrack(path, choices)         # explore
        path.pop()                       # un-choose
```

</div>

The three classic generators differ only in what "the remaining choices" are:

```python
def subsets(nums):
    out = []
    def go(start, path):
        out.append(path[:])                     # every node is a subset
        for i in range(start, len(nums)):
            path.append(nums[i]); go(i + 1, path); path.pop()
    go(0, []); return out

def permutations(nums):
    out, used = [], [False] * len(nums)
    def go(path):
        if len(path) == len(nums): out.append(path[:]); return
        for i, x in enumerate(nums):
            if used[i]: continue
            used[i] = True; path.append(x); go(path); path.pop(); used[i] = False
    go([]); return out

def subsets_with_dup(nums):                      # LC 90: sort, then skip equal siblings
    nums.sort(); out = []
    def go(start, path):
        out.append(path[:])
        for i in range(start, len(nums)):
            if i > start and nums[i] == nums[i - 1]: continue
            path.append(nums[i]); go(i + 1, path); path.pop()
    go(0, []); return out

def combination_sum(cands, target):              # LC 39: reuse allowed → recurse with i, not i+1
    cands.sort(); out = []
    def go(start, rem, path):
        if rem == 0: out.append(path[:]); return
        for i in range(start, len(cands)):
            if cands[i] > rem: break              # sorted: every later candidate is too big
            path.append(cands[i]); go(i, rem - cands[i], path); path.pop()
    go(0, target, []); return out

print(len(subsets([1, 2, 3])), len(permutations([1, 2, 3, 4])), subsets_with_dup([1, 2, 2]), combination_sum([2, 3, 6, 7], 7))
```

```text
8 24 [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]] [[2, 2, 3], [7]]
```

| Generate | Next choices | Leaf condition | Count |
|---|---|---|---|
| Subsets | indices after `start` | every node | 2ⁿ |
| Combinations of size k | indices after `start` | `len(path) == k` | C(n, k) |
| Permutations | unused indices | `len(path) == n` | n! |
| Combination sum (reuse) | indices from `start` (same i again) | `rem == 0` | depends on target |
| With duplicates | skip `nums[i] == nums[i−1]` when `i > start` | — | fewer |

## Constraint problems and pruning

N-Queens places one queen per row; a placement is feasible if its column and both diagonals are free. Keeping three sets (or bitmasks) makes the check O(1), so each node costs O(1) and pruning does all the work.

<div class="trace" data-trace="nQueens"></div>

```python
def n_queens(n):
    cols, d1, d2, count = set(), set(), set(), 0
    def place(r):
        nonlocal count
        if r == n: count += 1; return
        for c in range(n):
            if c in cols or r - c in d1 or r + c in d2: continue
            cols.add(c); d1.add(r - c); d2.add(r + c)
            place(r + 1)
            cols.remove(c); d1.remove(r - c); d2.remove(r + c)
    place(0); return count

def exist(board, word):                         # LC 79: mark in place, restore on the way out
    R, C = len(board), len(board[0])
    def dfs(r, c, i):
        if i == len(word): return True
        if not (0 <= r < R and 0 <= c < C) or board[r][c] != word[i]: return False
        board[r][c] = "#"                       # choose
        found = any(dfs(r + dr, c + dc, i + 1) for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        board[r][c] = word[i]                   # un-choose
        return found
    return any(dfs(r, c, 0) for r in range(R) for c in range(C))

B = [list("ABCE"), list("SFCS"), list("ADEE")]
print([n_queens(n) for n in range(1, 9)], exist(B, "ABCCED"), exist(B, "ABCB"))
```

```text
[1, 0, 0, 2, 10, 4, 40, 92] True False
```

<div class="callout pitfall" markdown="1">
**Appending `path` instead of `path[:]`.** Every result would be the same list object, which is empty by the end of the search. Always copy at the leaf, or build immutable tuples as you go.
</div>

<div class="callout listen" markdown="1">
Bound the search out loud: "There are 2ⁿ subsets and copying each costs O(n), so O(n·2ⁿ). That's fine for n ≤ 20." For permutations it is O(n·n!), fine for n ≤ 8 or so. Then name the pruning: "Sorting lets me `break` as soon as a candidate exceeds the remaining target."
</div>

| Problem | Pruning that matters |
|---|---|
| Combination sum | sort and `break` when a candidate exceeds the remainder |
| N-Queens | O(1) column and diagonal checks |
| Sudoku | pick the empty cell with the fewest legal digits first |
| Word search | stop on the first mismatching letter; for many words, use a trie ([chapter 19](19_tries_and_strings.md)) |
| Palindrome partitioning | precompute `is_pal[i][j]` with DP |
| Generate parentheses | never let closes exceed opens |

## Problem Ladder

{% include ladder.html pats="backtrack" %}

## Key Takeaways

- Choose, explore, un-choose; copy the path at the leaf.
- Subsets, combinations and permutations differ only in which choices remain at each node.
- Handle duplicates by sorting and skipping equal siblings at the same depth (`i > start`).
- Pruning is the whole game: sort to enable `break`, keep O(1) feasibility checks, fill the most constrained slot first.
- State the size of the search tree (2ⁿ, n!, C(n, k)) and why it fits the constraints.

## Check Yourself

<details class="check" markdown="1"><summary>In <code>subsets_with_dup</code>, why is the duplicate check <code>i > start</code> and not <code>i > 0</code>?</summary>

The rule is "do not use the same value twice as siblings at the same depth", because that would generate identical branches. `i > start` only skips later siblings. Using a duplicate deeper in the same branch (for example [2, 2]) is still allowed. `i > 0` would wrongly forbid it.
</details>

<details class="check" markdown="1"><summary>Why does combination sum recurse with <code>i</code> rather than <code>i + 1</code>?</summary>

Each candidate may be used any number of times, so after choosing `cands[i]` the same candidate must still be available. Passing `i` also keeps the combination non-decreasing, which avoids generating permutations of the same multiset.
</details>

<details class="check" markdown="1"><summary>How do you generate all valid parentheses strings of n pairs without generating invalid ones?</summary>

Track the number of opens and closes used. Add "(" while opens < n; add ")" only while closes < opens. Every leaf at length 2n is valid, and there are Catalan(n) of them.
</details>

## References

| Source | What it covers |
|---|---|
| Donald Knuth, *The Art of Computer Programming*, vol. 4B (Addison-Wesley, 2022), §7.2.2 | Backtrack programming, including dancing links |
| Niklaus Wirth, *Algorithms + Data Structures = Programs* (Prentice-Hall, 1976), §3.4–3.7 | The classic presentation of backtracking and N-Queens |
| [OEIS A000170](https://oeis.org/A000170) | Number of solutions to the N-Queens problem |

**Next:** [DP I: Foundations, 1D & 2D →](15_dp_foundations.md)
