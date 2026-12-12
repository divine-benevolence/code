---
title: "Stacks & Monotonic Structures"
description: "Stacks for nesting and parsing (valid parentheses, calculators, decode string, min stack) and the monotonic stack that answers next-greater, previous-smaller, stock span and largest rectangle in one linear pass."
related:
  - { id: prog-recur, why: "Recursion and the call stack; every stack algorithm is a recursion made explicit." }
  - { id: prog-dsi, why: "Why a Python list is the right stack: append and pop at the end are O(1) amortised." }
---

# Stacks & Monotonic Structures

> **The one-sentence version:** a stack holds the work that is still open. For nested structure, push on open and resolve on close. For "next greater" questions, keep the stack monotone: each new element pops everything it beats, and becomes the answer for each element it pops.

**Reach for it when the problem says:**

<ul class="cues">
<li>valid parentheses, nested, balanced</li>
<li>evaluate an expression, calculator</li>
<li>decode string, undo</li>
<li>next greater / next warmer / previous smaller</li>
<li>span, histogram, largest rectangle</li>
<li>remove k digits, smallest subsequence</li>
</ul>

## Nesting and parsing

A stack is the right structure whenever the most recently opened thing must be closed first. Parentheses, HTML tags, function calls, `3[a2[c]]`.

```python
def valid(s):
    pair, st = {")": "(", "]": "[", "}": "{"}, []
    for ch in s:
        if ch in pair:
            if not st or st.pop() != pair[ch]: return False
        else:
            st.append(ch)
    return not st                       # leftover openers are unbalanced

def decode(s):                          # "3[a2[c]]" -> "accaccacc"
    st, cur, k = [], "", 0
    for ch in s:
        if ch.isdigit(): k = k * 10 + int(ch)
        elif ch == "[": st.append((cur, k)); cur, k = "", 0   # save the outer context
        elif ch == "]": prev, n = st.pop(); cur = prev + cur * n
        else: cur += ch
    return cur

def calculate(s):                       # + - * / with precedence, no parentheses (LC 227)
    st, num, op = [], 0, "+"
    for i, ch in enumerate(s + "+"):
        if ch.isdigit(): num = num * 10 + int(ch)
        elif ch in "+-*/":
            if op == "+": st.append(num)
            elif op == "-": st.append(-num)
            elif op == "*": st.append(st.pop() * num)
            else: st.append(int(st.pop() / num))          # truncate toward zero
            num, op = 0, ch
    return sum(st)

print(valid("([]{})"), valid("(]"), decode("3[a2[c]]"), calculate("3+2*2-8/3"))
```

```text
True False accaccacc 5
```

**Min stack** keeps a second stack (or pairs) holding the minimum *at each depth*, so `get_min` is O(1) and survives pops.

## The monotonic stack

*For each element, find the next element to its right that is greater.* The brute force scans right from every index: O(n²). Instead, walk left to right and keep a stack of indices still **waiting** for their answer. Their values are decreasing from bottom to top, because anything smaller than a newer element would already have been answered by it. When a new value arrives, it answers every waiting element it beats.

<div class="trace" data-trace="nextGreater"></div>

<div class="template" markdown="1">
<div class="t-h">Template · next greater element</div>

```python
def next_greater(a):
    ans, st = [-1] * len(a), []          # st: indices waiting for an answer
    for i, x in enumerate(a):
        while st and a[st[-1]] < x:      # x beats the waiting element
            ans[st.pop()] = x            # ...so x is its next greater
        st.append(i)
    return ans
```

</div>

Each index is pushed once and popped at most once: O(n). Four knobs give the whole family:

| Want | Stack order (bottom → top) | Pop while | Answer recorded |
|---|---|---|---|
| Next greater | decreasing | `a[top] < x` | for the popped index |
| Next smaller | increasing | `a[top] > x` | for the popped index |
| Previous greater | decreasing | `a[top] <= x` | for `i`: the top after popping |
| Previous smaller | increasing | `a[top] >= x` | for `i`: the top after popping |
| Circular array | any | as above | loop over `2n` indices, `i % n` |

## Largest rectangle in a histogram

For each bar, the widest rectangle at its height extends to the previous smaller bar on the left and the next smaller bar on the right. One increasing stack finds both: when bar `j` is popped by a shorter bar at `i`, its right limit is `i`, and its left limit is the new top of the stack.

```python
def largest_rectangle(h):
    st, best = [], 0                     # increasing heights
    for i, x in enumerate(h + [0]):      # a sentinel 0 flushes the stack at the end
        while st and h[st[-1]] >= x:
            height = h[st.pop()]
            left = st[-1] + 1 if st else 0
            best = max(best, height * (i - left))
        st.append(i)
    return best

def sum_subarray_mins(a):                # LC 907: each a[i] is the min of left*right subarrays
    n, st, left, right = len(a), [], [0] * len(a), [0] * len(a)
    for i in range(n):
        while st and a[st[-1]] > a[i]: st.pop()
        left[i] = i - (st[-1] if st else -1); st.append(i)
    st = []
    for i in range(n - 1, -1, -1):
        while st and a[st[-1]] >= a[i]: st.pop()        # >= on one side: count ties once
        right[i] = (st[-1] if st else n) - i; st.append(i)
    return sum(x * l * r for x, l, r in zip(a, left, right))

print(largest_rectangle([2, 1, 5, 6, 2, 3]), sum_subarray_mins([3, 1, 2, 4]))
```

```text
10 17
```

<div class="callout pitfall" markdown="1">
**Double counting with equal values.** In "sum of subarray minimums" and similar contribution counts, use a strict comparison on one side and a non-strict one on the other. Otherwise a subarray with two equal minimums is credited to both.
</div>

<div class="callout listen" markdown="1">
The amortised argument is what interviewers want to hear: "Each index is pushed once and popped at most once, so although there is a `while` inside the `for`, the total work is O(n)."
</div>

## Problem Ladder

{% include ladder.html pats="stack mono-stack" %}

## Key Takeaways

- A stack holds open work: push on open, resolve on close. Save the outer context when you descend (decode string, calculators).
- A monotonic stack answers next/previous greater/smaller for every element in O(n).
- The popped element gets its "next" answer from the newcomer; the newcomer gets its "previous" answer from the new top.
- Histogram problems use both limits at once; a sentinel 0 flushes the stack at the end.
- For contribution counting with ties, be strict on one side and non-strict on the other.

## Check Yourself

<details class="check" markdown="1"><summary>Why are the values on the next-greater stack always decreasing from bottom to top?</summary>

Before an index is pushed, every waiting element smaller than it is popped and answered. So whatever remains below the new top is at least as large as the new value. The stack holds exactly the elements still waiting for something bigger.
</details>

<details class="check" markdown="1"><summary>How would you solve "daily temperatures" (days until a warmer day)?</summary>

It is next-greater with distances: when index i pops index j, set `ans[j] = i − j`. Indices left on the stack at the end get 0.
</details>

<details class="check" markdown="1"><summary>What is the trick for "remove k digits to make the smallest number"?</summary>

Keep an increasing stack of digits. While the new digit is smaller than the top and removals remain, pop, because a smaller digit earlier always gives a smaller number. Remove any leftover k from the end, then strip leading zeros.
</details>

## References

| Source | What it covers |
|---|---|
| Cormen et al., *Introduction to Algorithms*, 4th ed., §10.1 | Stacks and queues |
| [LeetCode 84, Largest Rectangle in Histogram](https://leetcode.com/problems/largest-rectangle-in-histogram/) | The canonical monotonic-stack problem |
| [LeetCode 739, Daily Temperatures](https://leetcode.com/problems/daily-temperatures/) | Next greater with distances |

**Next:** [Linked Lists →](08_linked_lists.md)
