---
title: "Trees & BSTs"
description: "Recursive tree DFS as 'what does each subtree return to its parent?', the four traversals with a live trace, diameter and maximum path sum, lowest common ancestor, BST validation with bounds, iterative inorder, level-order BFS, construction from traversals and serialization."
related:
  - { id: prog-recur, why: "Recursion, stack depth and how to reason about recursive cost." }
  - { id: prog-graph, why: "Trees are graphs without cycles; the graph chapter generalises every traversal here." }
---

# Trees & BSTs

> **The one-sentence version:** almost every binary-tree problem is a DFS where you decide, in one sentence, what each subtree returns to its parent. The answer is assembled on the way back up. Use BFS with a queue when the problem talks about levels.

**Reach for it when the problem says:**

<ul class="cues">
<li>binary tree, depth, height, balanced</li>
<li>path sum, diameter, maximum path</li>
<li>lowest common ancestor</li>
<li>valid BST, kth smallest in a BST</li>
<li>level order, right side view, zigzag</li>
<li>serialize, construct from traversals</li>
</ul>

## Traversals

Preorder visits a node before its children, inorder between them, postorder after them, and level order visits nodes level by level. **Inorder on a BST yields the keys in sorted order**, which is behind half the BST problems.

<div class="trace" data-trace="traversals"></div>

## DFS: what does a subtree return?

<div class="template" markdown="1">
<div class="t-h">Template · return a value up, update a global answer</div>

```python
def solve(root):
    best = 0
    def dfs(node):                       # returns: what the PARENT needs from this subtree
        nonlocal best
        if not node: return 0            # base case: the empty tree
        L, R = dfs(node.left), dfs(node.right)
        best = max(best, L + R)          # answer THROUGH this node (may bend here)
        return 1 + max(L, R)             # what the parent can extend (one side only)
    dfs(root)
    return best                          # this instance: the diameter in edges
```

</div>

The key distinction: what the parent can **use** (a path that goes up through one child) is not the same as the best answer **at** this node (a path that bends here and uses both children). Diameter, maximum path sum, longest univalue path and "binary tree cameras" all follow this split.

```python
from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def build(level):                        # level order with None for missing children
    if not level: return None
    it = iter(level); root = TreeNode(next(it)); q = deque([root])
    while q:
        node = q.popleft()
        for side in ("left", "right"):
            v = next(it, None)
            if v is not None:
                child = TreeNode(v); setattr(node, side, child); q.append(child)
    return root

def max_path_sum(root):                  # LC 124: values may be negative
    best = float("-inf")
    def gain(n):
        nonlocal best
        if not n: return 0
        L, R = max(gain(n.left), 0), max(gain(n.right), 0)   # drop negative branches
        best = max(best, n.val + L + R)
        return n.val + max(L, R)
    gain(root); return best

def lca(root, p, q):                     # LC 236: returns p, q, their LCA, or None
    if not root or root.val in (p, q): return root
    L, R = lca(root.left, p, q), lca(root.right, p, q)
    return root if L and R else L or R

def is_bst(root, lo=float("-inf"), hi=float("inf")):     # bounds, not just parent checks
    return not root or (lo < root.val < hi and is_bst(root.left, lo, root.val) and is_bst(root.right, root.val, hi))

t = build([-10, 9, 20, None, None, 15, 7])
u = build([3, 5, 1, 6, 2, 0, 8, None, None, 7, 4])
print(max_path_sum(t), lca(u, 5, 4).val, lca(u, 5, 1).val, is_bst(build([5, 1, 4, None, None, 3, 6])), is_bst(build([5, 3, 8, 1, 4])))
```

```text
42 5 3 False True
```

<div class="callout pitfall" markdown="1">
**Validating a BST by comparing each node only with its children** accepts `[5, 4, 6, null, null, 3, 7]`. There, 3 is a valid left child of 6, but it sits in the right subtree of 5, so the tree is not a BST. Pass down the `(lo, hi)` bounds, or check that the inorder sequence is strictly increasing.
</div>

## BFS: level by level

Snapshot the queue length at the start of each level and process exactly that many nodes.

```python
from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def levels(root):
    out, q = [], deque([root] if root else [])
    while q:
        level = []
        for _ in range(len(q)):           # exactly this level's nodes
            n = q.popleft(); level.append(n.val)
            if n.left: q.append(n.left)
            if n.right: q.append(n.right)
        out.append(level)
    return out

def build_pre_in(pre, ino):               # LC 105 in O(n) with an index map
    pos = {v: i for i, v in enumerate(ino)}; it = iter(pre)
    def go(lo, hi):
        if lo > hi: return None
        v = next(it); n = TreeNode(v)
        n.left, n.right = go(lo, pos[v] - 1), go(pos[v] + 1, hi)
        return n
    return go(0, len(ino) - 1)

def kth_smallest(root, k):                # iterative inorder: stop early
    st, n = [], root
    while True:
        while n: st.append(n); n = n.left
        n = st.pop(); k -= 1
        if k == 0: return n.val
        n = n.right

r = build_pre_in([8, 4, 2, 1, 6, 5, 7, 12, 10, 14], [1, 2, 4, 5, 6, 7, 8, 10, 12, 14])
print(levels(r), [lv[-1] for lv in levels(r)], kth_smallest(r, 3))
```

```text
[[8], [4, 12], [2, 6, 10, 14], [1, 5, 7]] [8, 12, 14, 7] 4
```

| Problem | DFS returns | Global answer |
|---|---|---|
| Max depth | height | — |
| Balanced? | height, or −1 for "unbalanced" | — |
| Diameter | longest downward path | L + R at each node |
| Max path sum | best downward gain, ≥ 0 | val + L + R |
| LCA | p, q, the LCA or None | the node where both sides return non-null |
| Validate BST | — (bounds passed down) | — |
| Path sum II | — (path passed down) | paths that hit the target at a leaf |
| House robber III | (rob this, skip this) | max of the pair at the root |
| Serialize | preorder with `#` for null | — |

<div class="callout listen" markdown="1">
State the complexity with the **height**: "O(n) time, O(h) stack space, which is O(log n) for a balanced tree and O(n) for a degenerate one." For deep trees in Python, mention the ~1000-frame recursion limit and offer an iterative version.
</div>

## Problem Ladder

{% include ladder.html pats="tree-dfs tree-bfs" %}

## Key Takeaways

- Decide in one sentence what each subtree returns to its parent; handle `None` as the base case.
- Separate what the parent can extend (one branch) from the answer at this node (both branches).
- Validate BSTs with bounds passed down, or with a strictly increasing inorder traversal.
- BFS by levels: snapshot `len(q)` and process exactly that many nodes.
- Space is O(h): mention the difference between balanced and degenerate trees, and Python's recursion limit.

## Check Yourself

<details class="check" markdown="1"><summary>Why does the LCA recursion return <code>root</code> when both subtrees return something non-null?</summary>

The left subtree contains one target and the right subtree contains the other, so this node is the deepest node with both below it. If only one side is non-null, both targets are on that side (or one is the ancestor of the other) and that side's result is passed up.
</details>

<details class="check" markdown="1"><summary>How do you serialize a binary tree so it can be rebuilt exactly?</summary>

Write a preorder traversal with a marker such as `#` for every null child. Deserialize by reading tokens in the same order: a value creates a node and recursively builds its left then its right subtree, and `#` returns None. Level order with nulls works too.
</details>

<details class="check" markdown="1"><summary>What is the iterative inorder traversal, and why is it useful for "kth smallest in a BST"?</summary>

Push nodes while going left; pop one, visit it, then move to its right child and repeat. It visits keys in sorted order and can stop after k visits, so it costs O(h + k) instead of O(n).
</details>

## References

| Source | What it covers |
|---|---|
| Cormen et al., *Introduction to Algorithms*, 4th ed., ch. 12 | Binary search trees |
| [LeetCode 124, Binary Tree Maximum Path Sum](https://leetcode.com/problems/binary-tree-maximum-path-sum/) and [236, Lowest Common Ancestor](https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/) | The canonical problems |

**Next:** [Graphs: BFS, DFS & Topological Sort →](12_graphs_traversal.md)
