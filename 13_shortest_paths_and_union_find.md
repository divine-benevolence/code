---
title: "Shortest Paths, MST & Union-Find"
description: "Dijkstra with a heap and stale-entry skipping, 0-1 BFS, Bellman-Ford for k-stop limits and negative edges, union-find with path compression and union by size, Kruskal and Prim for minimum spanning trees, and when to reach for each."
related:
  - { id: prog-graph, why: "Proofs and variants: Bellman-Ford, Floyd-Warshall, A*, flows and matchings." }
  - { id: prog-greedy, why: "Why Dijkstra, Kruskal and Prim are greedy algorithms, and the cut property behind MSTs." }
---

# Shortest Paths, MST & Union-Find

> **The one-sentence version:** Dijkstra is BFS with a heap: always settle the closest unsettled node, because with non-negative weights nothing found later can beat it. Union-find answers "are these connected?" in near-constant time and grows connections one edge at a time, which is exactly what Kruskal's MST needs.

**Reach for it when the problem says:**

<ul class="cues">
<li>weighted graph, cheapest, minimum cost, network delay</li>
<li>within k stops</li>
<li>minimise the maximum edge on a path (minimum effort)</li>
<li>connected components, merging groups</li>
<li>redundant connection, accounts merge</li>
<li>connect all points at minimum cost</li>
</ul>

## Dijkstra

Keep a min-heap of `(distance, node)`. Pop the smallest; if it is stale (a better distance was already recorded), skip it; otherwise relax its edges. Python's `heapq` has no decrease-key, so you push duplicates and skip the stale ones, which costs O((V + E) log V) in total.

<div class="trace" data-trace="dijkstra"></div>

<div class="template" markdown="1">
<div class="t-h">Template · Dijkstra with lazy deletion</div>

```python
import heapq

def dijkstra(n, adj, src):                # adj[u] = [(v, w), ...], all w >= 0
    dist = [float("inf")] * n; dist[src] = 0
    h = [(0, src)]
    while h:
        d, u = heapq.heappop(h)
        if d > dist[u]: continue          # stale entry
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(h, (dist[v], v))
    return dist
```

</div>

The same skeleton solves more than sums of weights. For *path with minimum effort*, the cost of a path is its **largest** step, so relax with `max(d, w)` instead of `d + w`. Dijkstra works for any path cost that never decreases as the path grows.

```python
import heapq
from collections import deque

def min_effort(H):                         # LC 1631: minimise the max |height diff| on a path
    R, C = len(H), len(H[0]); best = [[float("inf")] * C for _ in range(R)]; best[0][0] = 0
    h = [(0, 0, 0)]
    while h:
        e, r, c = heapq.heappop(h)
        if (r, c) == (R - 1, C - 1): return e
        if e > best[r][c]: continue
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < R and 0 <= nc < C:
                ne = max(e, abs(H[nr][nc] - H[r][c]))
                if ne < best[nr][nc]: best[nr][nc] = ne; heapq.heappush(h, (ne, nr, nc))

def cheapest_k_stops(n, flights, src, dst, k):   # LC 787: Bellman-Ford, k+1 rounds
    cost = [float("inf")] * n; cost[src] = 0
    for _ in range(k + 1):
        nxt = cost[:]                              # copy: each round adds at most one edge
        for a, b, p in flights:
            if cost[a] + p < nxt[b]: nxt[b] = cost[a] + p
        cost = nxt
    return -1 if cost[dst] == float("inf") else cost[dst]

def zero_one_bfs(n, adj, src):             # weights are 0 or 1: deque instead of heap
    dist = [float("inf")] * n; dist[src] = 0; dq = deque([src])
    while dq:
        u = dq.popleft()
        for v, w in adj[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                (dq.appendleft if w == 0 else dq.append)(v)
    return dist

print(min_effort([[1, 2, 2], [3, 8, 2], [5, 3, 5]]),
      cheapest_k_stops(4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1),
      zero_one_bfs(4, [[(1, 1), (2, 0)], [(3, 0)], [(1, 0), (3, 1)], []], 0))
```

```text
2 700 [0, 0, 0, 0]
```

<div class="callout pitfall" markdown="1">
**Dijkstra with a stop limit.** "Cheapest flight within k stops" breaks plain Dijkstra: the cheapest way to reach a node may use too many stops, and Dijkstra discards the more expensive route with fewer stops. Use Bellman-Ford limited to k + 1 rounds (copy the array each round), or Dijkstra over `(node, stops)` states.
</div>

## Union-find

Each set is a tree with a root. `find` follows parents to the root; `union` links one root under the other. Two optimisations make each operation effectively constant: **path compression** (point nodes at their root as you find it) and **union by size** (hang the smaller tree under the larger).

<div class="trace" data-trace="unionFind"></div>

<div class="template" markdown="1">
<div class="t-h">Template · union-find</div>

```python
class DSU:
    def __init__(self, n):
        self.parent, self.size, self.sets = list(range(n)), [1] * n, n
    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]   # path halving
            x = self.parent[x]
        return x
    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb: return False                          # already connected: cycle edge
        if self.size[ra] < self.size[rb]: ra, rb = rb, ra
        self.parent[rb] = ra; self.size[ra] += self.size[rb]; self.sets -= 1
        return True
```

</div>

## Minimum spanning trees

**Kruskal**: sort edges by weight and add each one that joins two different components (union returns True). **Prim**: grow one tree from a start node, always adding the cheapest edge that leaves it (a heap of crossing edges). Both rely on the **cut property**: the lightest edge crossing any cut belongs to some MST.

```python
class DSU:
    def __init__(self, n): self.p = list(range(n))
    def find(self, x):
        while self.p[x] != x: self.p[x] = self.p[self.p[x]]; x = self.p[x]
        return x
    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b: return False
        self.p[b] = a; return True

def min_cost_connect(points):              # LC 1584 with Kruskal
    n = len(points)
    edges = sorted((abs(x1 - x2) + abs(y1 - y2), i, j)
                   for i, (x1, y1) in enumerate(points) for j, (x2, y2) in enumerate(points) if i < j)
    d, total, used = DSU(n), 0, 0
    for w, i, j in edges:
        if d.union(i, j):
            total += w; used += 1
            if used == n - 1: break
    return total

def redundant(edges):                       # LC 684: first edge that closes a cycle
    d = DSU(len(edges) + 1)
    for a, b in edges:
        if not d.union(a, b): return [a, b]

print(min_cost_connect([[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]), redundant([[1, 2], [1, 3], [2, 3]]))
```

```text
20 [2, 3]
```

| Problem shape | Algorithm | Cost |
|---|---|---|
| Single source, non-negative weights | Dijkstra | O((V + E) log V) |
| Weights 0/1 | 0-1 BFS | O(V + E) |
| Negative weights, or a limit on edges | Bellman-Ford | O(V·E), or O(k·E) for k rounds |
| All pairs, V ≤ ~400 | Floyd-Warshall | O(V³) |
| Bottleneck path (minimise the max edge) | Dijkstra with `max`, or Kruskal until connected, or binary search + BFS | O(E log V) |
| Dynamic connectivity, merging groups | union-find | ≈ O(α(n)) per operation |
| MST, dense graph | Prim with an O(V²) array | O(V²) |
| MST, sparse graph | Kruskal | O(E log E) |

<div class="callout say" markdown="1">
"Union-find with path compression and union by size is O(α(n)) amortised per operation, where α is the inverse Ackermann function. That is at most 4 for any input that fits in the universe, so effectively constant."
</div>

## Problem Ladder

{% include ladder.html pats="dijkstra dsu" %}

## Key Takeaways

- Dijkstra settles the closest node first; with `heapq`, push duplicates and skip stale entries.
- Dijkstra generalises to any path cost that never decreases along a path, such as the maximum edge.
- Stop limits and negative weights need Bellman-Ford (k + 1 rounds, copying the array each round).
- Union-find with path compression and union by size is effectively O(1) per operation; `union` returning False means the edge closes a cycle.
- Kruskal = sorted edges + union-find; Prim = a heap of edges leaving the tree. Both follow from the cut property.

## Check Yourself

<details class="check" markdown="1"><summary>Why does Dijkstra fail with negative edge weights?</summary>

Dijkstra assumes that once a node is popped with distance d, no later path can be shorter, because every remaining path starts at least d away and edges only add. A negative edge discovered later can lower the distance of an already-settled node, and Dijkstra never revisits it.
</details>

<details class="check" markdown="1"><summary>In Bellman-Ford limited to k stops, why must each round read from a copy of the previous distances?</summary>

Updating in place lets one round chain several edges: a distance improved early in the round can be used again later in the same round. That path would use more than one new edge, breaking the "at most k + 1 edges" limit. Reading from the previous round's array adds exactly one edge per round.
</details>

<details class="check" markdown="1"><summary>How would you solve "accounts merge" with union-find?</summary>

Give each email an id. For each account, union every email with the account's first email. Then group emails by their root, sort each group, and attach the name of any account that owns an email in the group.
</details>

## References

| Source | What it covers |
|---|---|
| Edsger W. Dijkstra, "A note on two problems in connexion with graphs", *Numerische Mathematik* 1, 1959 | Dijkstra's algorithm |
| Robert E. Tarjan, "Efficiency of a good but not linear set union algorithm", *Journal of the ACM* 22(2), 1975 | The inverse-Ackermann bound for union-find |
| Joseph B. Kruskal, "On the shortest spanning subtree of a graph", *Proceedings of the AMS* 7(1), 1956 | Kruskal's algorithm |
| R. C. Prim, "Shortest connection networks and some generalizations", *Bell System Technical Journal* 36(6), 1957 | Prim's algorithm |
| Richard Bellman, "On a routing problem", *Quarterly of Applied Mathematics* 16(1), 1958 | Bellman-Ford |

**Next:** [Backtracking →](14_backtracking.md)
