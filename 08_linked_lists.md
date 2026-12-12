---
title: "Linked Lists"
description: "Pointer surgery without fear: the dummy head, in-place reversal (whole, between positions and in k-groups), merging, the gap trick for nth-from-end, and Floyd's fast and slow pointers for cycles, middles and the duplicate-number problem, with the proof of why they meet at the cycle entry."
related:
  - { id: prog-dsi, why: "Why Python lists are arrays, not linked lists, and what that means for cost." }
  - { id: dp-iter, why: "The Iterator pattern, which is what a linked-list traversal is." }
---

# Linked Lists

> **The one-sentence version:** linked-list problems test whether you can change pointers without losing the rest of the list. Name `prev`, `cur` and `nxt`, save `nxt` before you overwrite `cur.next`, put a dummy node in front so the head is not a special case, and use two pointers at different speeds or with a fixed gap for anything about positions.

**Reach for it when the problem says:**

<ul class="cues">
<li>reverse a list, or part of it</li>
<li>merge sorted lists</li>
<li>remove the nth node from the end</li>
<li>detect a cycle, find where it starts</li>
<li>middle of the list, palindrome list</li>
<li>O(1) extra space</li>
</ul>

## In-place reversal

Three names, four lines, and the order of the lines is the whole algorithm: save the next node, point the current node backwards, then advance both names.

<div class="trace" data-trace="reverseList"></div>

<div class="template" markdown="1">
<div class="t-h">Template · reverse, and the dummy head</div>

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def reverse(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next          # 1. save the rest of the list
        cur.next = prev         # 2. flip the arrow
        prev, cur = cur, nxt    # 3. advance
    return prev                 # the old tail is the new head

def merge(a, b):                # dummy head: no special case for the first node
    dummy = tail = ListNode()
    while a and b:
        if a.val <= b.val: tail.next, a = a, a.next
        else:              tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b
    return dummy.next
```

</div>

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

def build(xs):
    dummy = cur = ListNode()
    for x in xs: cur.next = ListNode(x); cur = cur.next
    return dummy.next

def show(h):
    out = []
    while h: out.append(h.val); h = h.next
    return out

def reverse_k_group(head, k):
    dummy = ListNode(0, head); group_prev = dummy
    while True:
        kth = group_prev
        for _ in range(k):
            kth = kth.next
            if not kth: return dummy.next          # fewer than k left: keep as is
        group_next = kth.next
        prev, cur = group_next, group_prev.next    # reverse the group onto group_next
        while cur is not group_next:
            nxt = cur.next; cur.next = prev; prev, cur = cur, nxt
        first = group_prev.next                    # old first is the new last
        group_prev.next = kth
        group_prev = first

def remove_nth_from_end(head, n):
    dummy = ListNode(0, head); fast = slow = dummy
    for _ in range(n + 1): fast = fast.next        # gap of n+1 nodes
    while fast: fast, slow = fast.next, slow.next
    slow.next = slow.next.next                     # slow stops just before the target
    return dummy.next

print(show(reverse_k_group(build(range(1, 9)), 3)), show(remove_nth_from_end(build([1, 2, 3, 4, 5]), 2)))
```

```text
[3, 2, 1, 6, 5, 4, 7, 8] [1, 2, 3, 5]
```

## Fast and slow pointers

If one pointer moves two steps for each step of the other, then:

- when `fast` reaches the end, `slow` is at the **middle**;
- if there is a cycle, `fast` enters it and gains one node per step on `slow`, so they **must meet** inside it;
- after they meet, restart one pointer from the head and move both one step at a time: they meet again at the **cycle entry**.

<div class="trace" data-trace="floyd"></div>

<div class="callout say" markdown="1">
**Why the restart finds the entry.** Let the tail before the cycle be μ nodes and the cycle length λ. When they meet, slow has walked μ + a and fast 2(μ + a), and the difference μ + a is a multiple of λ. So from the meeting point, walking μ more steps brings you to a multiple of λ past the entry, which is the entry itself. A pointer starting at the head reaches the entry after the same μ steps.
</div>

```python
def find_duplicate(nums):              # LC 287: values in 1..n, length n+1, read-only, O(1) space
    slow = fast = nums[0]              # treat i -> nums[i] as a linked list; the duplicate is the entry
    while True:
        slow, fast = nums[slow], nums[nums[fast]]
        if slow == fast: break
    slow = nums[0]
    while slow != fast: slow, fast = nums[slow], nums[fast]
    return slow

print(find_duplicate([1, 3, 4, 2, 2]), find_duplicate([3, 1, 3, 4, 2]))
```

```text
2 3
```

| Problem | Technique | Watch out for |
|---|---|---|
| Reverse list / reverse between m and n | prev / cur / nxt | reconnect both ends of the reversed piece |
| Merge two / k sorted lists | dummy head; heap for k lists | ties: `<=` keeps it stable |
| Remove nth from end | gap of n+1 from a dummy | removing the head itself |
| Reorder list (L0 Ln L1 Ln−1 …) | middle → reverse second half → interleave | cut the list at the middle |
| Palindrome list | middle → reverse second half → compare | restore the list if asked |
| Linked-list cycle II | Floyd, then restart from head | `fast and fast.next` in the loop test |
| Copy list with random pointer | map old → new, or interleave copies | interleaving avoids the O(n) map |
| Intersection of two lists | walk A then B, and B then A | both pointers travel lenA + lenB |

<div class="callout pitfall" markdown="1">
**Losing the list.** Writing `cur.next = prev` before saving `cur.next` drops the rest of the list. In an interview, draw three boxes with arrows and update the drawing line by line as you write the code.
</div>

## Problem Ladder

{% include ladder.html pats="llist fast-slow" %}

## Key Takeaways

- Reverse with `nxt = cur.next; cur.next = prev; prev, cur = cur, nxt`, in that order.
- A dummy head removes the special case for the first node in merges and deletions.
- A fixed gap finds the nth from the end; speeds 1 and 2 find the middle and detect cycles.
- After Floyd's pointers meet, restarting one from the head finds the cycle entry, because μ + a is a multiple of the cycle length.
- Many array problems with values in 1..n are linked lists in disguise (find the duplicate).

## Check Yourself

<details class="check" markdown="1"><summary>How do you find the middle of a list in one pass, and which middle do you get for even lengths?</summary>

Move `slow` one step and `fast` two steps while `fast and fast.next`. Starting both at the head, `slow` ends at the second of the two middles for even lengths. Start `fast` at `head.next` to get the first middle, which is what you need to split a list for merge sort.
</details>

<details class="check" markdown="1"><summary>Why does fast-and-slow always meet inside a cycle and never skip over each other?</summary>

Once both are in the cycle, the distance from fast to slow, measured along the cycle, shrinks by exactly one on every step. A distance that drops by one each step must reach zero; it cannot jump past it.
</details>

<details class="check" markdown="1"><summary>How do you merge k sorted lists in O(N log k)?</summary>

Push the head of each list into a min-heap as `(value, index, node)`. The index breaks ties, since nodes are not comparable. Pop the smallest, append it to the output, and push its successor. Each of the N nodes costs one O(log k) heap operation.
</details>

## References

| Source | What it covers |
|---|---|
| Donald Knuth, *The Art of Computer Programming*, vol. 2, §3.1, exercise 6 | Cycle detection with two pointers, which Knuth attributes to R. W. Floyd |
| [LeetCode 142, Linked List Cycle II](https://leetcode.com/problems/linked-list-cycle-ii/) and [287, Find the Duplicate Number](https://leetcode.com/problems/find-the-duplicate-number/) | The canonical problems |

**Next:** [Heaps & Top-K →](09_heaps_and_top_k.md)
