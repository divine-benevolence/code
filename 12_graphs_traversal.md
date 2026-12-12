---
title: "Graphs: BFS, DFS & Topological Sort"
description: "Model the problem as a graph, then pick the traversal: BFS for fewest steps (including multi-source BFS and word ladder), DFS for reachability, components and cycle detection with three colours, and Kahn's algorithm for dependency order."
related:
  - { id: prog-graph, why: "Graph algorithms in depth: representations, traversals, shortest paths, MST and flows." }
  - { id: prog-recur, why: "Recursive DFS and how to convert it to an explicit stack." }
---

# Graphs: BFS, DFS & Topological Sort

> **The one-sentence version:** the hard part of a graph problem is noticing it is one. Say what the nodes and edges are, build an adjacency list, then choose: **BFS** for the fewest steps, **DFS** for "is it reachable / how many pieces / is there a cycle", and **topological sort** for "in what order can these dependencies run".

**Reach for it when the problem says:**

<ul class="cues">
<li>grid of cells, islands, regions</li>
<li>minimum number of moves / steps / transformations</li>
<li>connected, reachable, components</li>
<li>prerequisites, dependencies, build order</li>
<li>detect a cycle</li>
<li>clone a graph</li>
</ul>

## Modelling

| Problem | Nodes | Edges |
|---|---|---|
| Number of islands | land cells | 4-neighbours that are land |
| Word ladder | words | differ by one letter (bucket by wildcard `h*t`) |
| Course schedule | courses | prerequisite → course |
| Open the lock | 4-digit states | one wheel turned by ±1 |
| Rotting oranges | cells | 4-neighbours; all rotten cells start at distance 0 |
| Alien dictionary | letters | first differing letter of adjacent words |

## BFS: fewest steps

BFS visits nodes in order of distance from the source, so the first time it reaches the target is via a shortest path, **when every edge has the same cost**. Mark a node visited when you **push** it, not when you pop it, or the same node enters the queue many times.

<div class="trace" data-trace="islands"></div>

<div class="template" markdown="1">
<div class="t-h">Template · BFS on a grid (multi-source ready)</div>

```python
from collections import deque

def bfs(grid, sources):
    R, C = len(grid), len(grid[0])
    dist = {s: 0 for s in sources}                 # mark on push
    q = deque(sources)
    while q:
        r, c = q.popleft()
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] != "#" and (nr, nc) not in dist:
                dist[(nr, nc)] = dist[(r, c)] + 1
                q.append((nr, nc))
    return dist
```

</div>

**Multi-source BFS** starts with every source in the queue at distance 0: rotting oranges, distance to the nearest gate, the 0-1 matrix. It costs the same as a single BFS.

```python
from collections import deque, defaultdict

def oranges(grid):                              # LC 994
    R, C = len(grid), len(grid[0])
    q = deque((r, c) for r in range(R) for c in range(C) if grid[r][c] == 2)
    fresh = sum(row.count(1) for row in grid); minutes = 0
    while q and fresh:
        for _ in range(len(q)):                  # one minute = one BFS level
            r, c = q.popleft()
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == 1:
                    grid[nr][nc] = 2; fresh -= 1; q.append((nr, nc))
        minutes += 1
    return -1 if fresh else minutes

def ladder(begin, end, words):                  # LC 127 with wildcard buckets
    words = set(words)
    if end not in words: return 0
    buckets = defaultdict(list)
    for w in words | {begin}:
        for i in range(len(w)): buckets[w[:i] + "*" + w[i + 1:]].append(w)
    seen, q = {begin}, deque([(begin, 1)])
    while q:
        w, d = q.popleft()
        if w == end: return d
        for i in range(len(w)):
            for nxt in buckets.pop(w[:i] + "*" + w[i + 1:], []):   # pop: each bucket once
                if nxt not in seen: seen.add(nxt); q.append((nxt, d + 1))
    return 0

print(oranges([[2, 1, 1], [1, 1, 0], [0, 1, 1]]), ladder("hit", "cog", ["hot", "dot", "dog", "lot", "log", "cog"]))
```

```text
4 5
```

## DFS: reachability, components, cycles

DFS goes deep before wide. Use it to count components (start a DFS from every unvisited node), to flood fill, and to detect cycles in a **directed** graph with three colours: white (unvisited), grey (on the current path), black (finished). Reaching a grey node means a back edge, which means a cycle.

```python
def has_cycle(n, edges):                        # directed graph, iterative three-colour DFS
    g = [[] for _ in range(n)]
    for a, b in edges: g[a].append(b)
    WHITE, GREY, BLACK = 0, 1, 2
    color = [WHITE] * n
    for s in range(n):
        if color[s]: continue
        stack = [(s, iter(g[s]))]; color[s] = GREY
        while stack:
            u, it = stack[-1]
            v = next(it, None)
            if v is None: color[u] = BLACK; stack.pop()
            elif color[v] == GREY: return True   # back edge
            elif color[v] == WHITE: color[v] = GREY; stack.append((v, iter(g[v])))
    return False

print(has_cycle(4, [(0, 1), (1, 2), (2, 3)]), has_cycle(4, [(0, 1), (1, 2), (2, 0), (2, 3)]))
```

```text
False True
```

## Topological sort (Kahn's algorithm)

For dependencies, repeatedly take a node with no remaining prerequisites (in-degree 0), emit it, and decrement its neighbours' in-degrees. If fewer than n nodes are emitted, the remaining ones form a cycle, so no valid order exists.

<div class="trace" data-trace="topoSort"></div>

<div class="template" markdown="1">
<div class="t-h">Template · Kahn's algorithm</div>

```python
from collections import deque

def topo_order(n, edges):                       # edges: (before, after)
    g, indeg = [[] for _ in range(n)], [0] * n
    for a, b in edges: g[a].append(b); indeg[b] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft(); order.append(u)
        for v in g[u]:
            indeg[v] -= 1
            if indeg[v] == 0: q.append(v)
    return order if len(order) == n else []     # [] → there is a cycle
```

</div>

| Need | Traversal | Cost |
|---|---|---|
| Fewest steps, unit weights | BFS | O(V + E) |
| Fewest steps from many sources | multi-source BFS | O(V + E) |
| Weights 0 or 1 | 0-1 BFS with a deque | O(V + E) |
| Positive weights | Dijkstra ([chapter 13](13_shortest_paths_and_union_find.md)) | O((V + E) log V) |
| Count components / flood fill | DFS or BFS from each unvisited node, or union-find | O(V + E) |
| Cycle in a directed graph | three-colour DFS, or Kahn leaves nodes behind | O(V + E) |
| Cycle in an undirected graph | DFS ignoring the parent edge, or union-find | O(V + E) |
| Dependency order | Kahn's algorithm, or reversed DFS postorder | O(V + E) |
| Bipartite check | BFS 2-colouring | O(V + E) |

<div class="callout pitfall" markdown="1">
**Marking visited on pop.** If you mark a node when you pop it, a node with many neighbours already in the queue is pushed many times. On a grid this can turn O(R·C) into something much larger and time out. Mark it when you push it.
</div>

<div class="callout tip" markdown="1">
**Bidirectional BFS** for word ladder and similar: expand from both ends, always growing the smaller frontier. When the frontiers touch, you have the shortest path, after exploring roughly 2·b^(d/2) nodes instead of b^d.
</div>

## Problem Ladder

{% include ladder.html pats="grid-bfs topo" %}

## Key Takeaways

- Name the nodes and edges first; many problems (word ladder, open the lock) are graphs in disguise.
- BFS finds fewest-step paths with unit weights; mark visited on push; snapshot the queue length to count levels.
- Multi-source BFS starts every source at distance 0, at no extra cost.
- Directed cycle detection uses three colours: reaching a grey node is a back edge.
- Kahn's algorithm gives a topological order; leftover nodes mean a cycle.

## Check Yourself

<details class="check" markdown="1"><summary>Why does BFS give shortest paths only when all edges have equal weight?</summary>

BFS explores in order of the number of edges. With unequal weights, a path with more edges can be cheaper. Use Dijkstra for positive weights and a deque-based 0-1 BFS when weights are 0 or 1.
</details>

<details class="check" markdown="1"><summary>How do you detect a cycle in an <em>undirected</em> graph with DFS, and why are three colours unnecessary?</summary>

During DFS, reaching an already-visited node that is not the parent you came from means a cycle. In an undirected graph every edge is traversable both ways, so the only "harmless" revisit is the edge back to the parent. Union-find also works: an edge whose endpoints are already connected closes a cycle.
</details>

<details class="check" markdown="1"><summary>For alien dictionary, how do you build the edges, and which edge case makes the input invalid?</summary>

Compare each pair of adjacent words; the first differing letters give an edge `a → b`. Then topologically sort the letters. The invalid case is a word followed by its own proper prefix, such as "abc" before "ab": no ordering of letters can produce that, so return "".
</details>

## References

| Source | What it covers |
|---|---|
| Arthur B. Kahn, "Topological sorting of large networks", *Communications of the ACM* 5(11), 1962 | Kahn's algorithm |
| Robert Tarjan, "Depth-first search and linear graph algorithms", *SIAM Journal on Computing* 1(2), 1972 | DFS as a foundation for graph algorithms |
| Cormen et al., *Introduction to Algorithms*, 4th ed., ch. 20 | BFS, DFS, topological sort |

**Next:** [Shortest Paths, MST & Union-Find →](13_shortest_paths_and_union_find.md)
