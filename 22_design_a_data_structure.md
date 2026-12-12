---
title: "Design-a-Data-Structure"
description: "The 'implement a class with O(1) operations' round: LRU and LFU caches, insert-delete-getRandom, a time-based key-value store, snapshot arrays, hit counters and iterators. How to combine two structures so each covers the other's weakness, and how these questions grow into practical, multi-part rounds."
related:
  - { id: prog-dsi, why: "How dict, OrderedDict and deque are built, which is what these designs reuse." }
  - { id: dp-proxy, why: "Caching proxies as a design pattern, the same idea one level up." }
  - { id: dp-iter, why: "The Iterator pattern, for the iterator-design questions." }
---

# Design-a-Data-Structure

> **The one-sentence version:** these questions ask for a class whose operations meet stated costs, usually O(1). The answer is almost always **two structures glued together**: a hash map for "find it", plus a list, array or heap for "order it", with an invariant that keeps them in sync.

**Reach for it when the problem says:**

<ul class="cues">
<li>implement a class with get / put / …</li>
<li>each operation in O(1) (or O(log n))</li>
<li>least recently / least frequently used</li>
<li>get a random element</li>
<li>value at a timestamp, snapshot</li>
<li>iterator, peek, flatten</li>
</ul>

## The LRU cache

A hash map finds a key in O(1) but has no order. A doubly linked list keeps recency order and removes any node in O(1), but cannot find a key. Together: the map points at list nodes. `get` moves the node to the front; `put` inserts at the front and evicts from the back.

<div class="trace" data-trace="lru"></div>

<div class="template" markdown="1">
<div class="t-h">Template · LRU with an explicit doubly linked list</div>

```python
class Node:
    __slots__ = ("key", "val", "prev", "next")
    def __init__(self, key=0, val=0): self.key, self.val, self.prev, self.next = key, val, None, None

class LRUCache:
    def __init__(self, capacity):
        self.cap, self.map = capacity, {}
        self.head, self.tail = Node(), Node()            # sentinels: no empty-list cases
        self.head.next, self.tail.prev = self.tail, self.head
    def _unlink(self, n): n.prev.next, n.next.prev = n.next, n.prev
    def _push_front(self, n):
        n.prev, n.next = self.head, self.head.next
        self.head.next.prev = n; self.head.next = n
    def get(self, key):
        if key not in self.map: return -1
        n = self.map[key]; self._unlink(n); self._push_front(n)
        return n.val
    def put(self, key, val):
        if key in self.map: self._unlink(self.map[key])
        n = self.map[key] = Node(key, val); self._push_front(n)
        if len(self.map) > self.cap:
            lru = self.tail.prev; self._unlink(lru); del self.map[lru.key]   # node stores its key
```

</div>

<div class="callout listen" markdown="1">
Many interviewers accept `collections.OrderedDict` (`move_to_end`, `popitem(last=False)`), but then ask how it works. Offer both: "In production I'd use `OrderedDict`; here's the map plus doubly linked list it is built on." The sentinel head and tail, and storing the key in each node so eviction can delete it from the map, are the two details they check.
</div>

## The family

```python
import random
from bisect import bisect_right
from collections import defaultdict, OrderedDict

class RandomizedSet:                      # LC 380: array + value -> index
    def __init__(self): self.a, self.pos = [], {}
    def insert(self, x):
        if x in self.pos: return False
        self.pos[x] = len(self.a); self.a.append(x); return True
    def remove(self, x):
        if x not in self.pos: return False
        i, last = self.pos[x], self.a[-1]
        self.a[i], self.pos[last] = last, i          # move the last element into the hole
        self.a.pop(); del self.pos[x]; return True
    def get_random(self): return random.choice(self.a)

class TimeMap:                            # LC 981: per key, timestamps arrive increasing
    def __init__(self): self.d = defaultdict(lambda: ([], []))
    def set(self, k, v, t): ts, vs = self.d[k]; ts.append(t); vs.append(v)
    def get(self, k, t):
        ts, vs = self.d[k]; i = bisect_right(ts, t)  # last timestamp <= t
        return vs[i - 1] if i else ""

class LFUCache:                           # LC 460: freq -> OrderedDict of keys, plus min_freq
    def __init__(self, cap):
        self.cap, self.val, self.freq = cap, {}, {}
        self.buckets, self.min_f = defaultdict(OrderedDict), 0
    def _touch(self, k):
        f = self.freq[k]; del self.buckets[f][k]
        if not self.buckets[f] and self.min_f == f: self.min_f += 1
        self.freq[k] = f + 1; self.buckets[f + 1][k] = None
    def get(self, k):
        if k not in self.val: return -1
        self._touch(k); return self.val[k]
    def put(self, k, v):
        if self.cap == 0: return
        if k in self.val: self.val[k] = v; self._touch(k); return
        if len(self.val) == self.cap:
            old, _ = self.buckets[self.min_f].popitem(last=False)   # LRU among the least frequent
            del self.val[old], self.freq[old]
        self.val[k], self.freq[k], self.min_f = v, 1, 1
        self.buckets[1][k] = None

tm = TimeMap(); tm.set("foo", "bar", 1); tm.set("foo", "bar2", 4)
lfu = LFUCache(2); out = []
for op in [("put", 1, 1), ("put", 2, 2), ("get", 1), ("put", 3, 3), ("get", 2), ("get", 3), ("put", 4, 4), ("get", 1), ("get", 3), ("get", 4)]:
    out.append(lfu.get(op[1]) if op[0] == "get" else lfu.put(op[1], op[2]))
rs = RandomizedSet(); print(rs.insert(1), rs.insert(2), rs.remove(1), rs.a, rs.pos)
print([tm.get("foo", t) for t in (0, 1, 3, 4, 5)], [x for x in out if x is not None])
```

```text
True True True [2] {2: 0}
['', 'bar', 'bar', 'bar2', 'bar2'] [1, -1, 3, -1, 3, 4]
```

| Design | Structures | Invariant to state |
|---|---|---|
| LRU cache | hash map → doubly linked list nodes | list order = recency; map and list hold the same keys |
| LFU cache | key → value, key → freq, freq → ordered keys, `min_freq` | `min_freq` is the smallest non-empty bucket |
| Insert / delete / getRandom O(1) | array + value → index | `pos[a[i]] == i` for every i |
| Time-based key-value store | key → (sorted timestamps, values) | timestamps per key are increasing |
| Snapshot array | per index: list of (snap_id, value) | binary search the last snap ≤ id |
| Hit counter (last 300 s) | deque of (time, count), or a 300-slot ring | expire from the front |
| Min stack | stack of (value, min so far) | top's min is the global min |
| Peeking / flattening iterator | cached next element, or a stack of iterators | `peeked` is always the next value or a sentinel |
| Median finder | two heaps ([chapter 09](09_heaps_and_top_k.md)) | sizes differ by ≤ 1 |

## From LeetCode design to a practical round

AI labs and many product teams increasingly ask the same thing at a larger scale: a **multi-part practical problem** that starts small and grows. Public candidate reports of Anthropic's CodeSignal screen describe one problem extended over several stages, each harder than the last ([Glassdoor reports, collected in chapter 43](43_openai_and_anthropic.md)). A typical shape:

1. **Level 1:** an in-memory key-value store with `set`, `get`, `delete`.
2. **Level 2:** scans and filters (`scan(prefix)`, sorted output).
3. **Level 3:** time-to-live per key, with a timestamp argument on every call.
4. **Level 4:** transactions or snapshots (`begin`, `commit`, `rollback`, or "value at time t").

The skills are this chapter's: choose structures per operation, keep invariants, and design level 1 so it does not have to be rewritten for level 4. Keep data access behind small methods, store timestamps from the start, and write a quick test per level. [Chapter 40](40_ai_era_drills.md) has a full multi-level drill.

<div class="callout pitfall" markdown="1">
**Over-engineering level 1.** Do not build the transaction log before it is asked for. Build the simplest clean version, with seams where the next level will plug in, and pass the tests. Speed through the early levels is part of the score.
</div>

## Problem Ladder

{% include ladder.html pats="design-ds" %}

## Key Takeaways

- Glue two structures: a map for lookup, plus a list, array, heap or bucket structure for order.
- LRU: hash map + doubly linked list with sentinels; nodes store their key for eviction.
- O(1) random removal: swap with the last element, then pop, and fix the moved element's index.
- LFU adds frequency buckets and a `min_freq` pointer.
- State the invariant that keeps the structures in sync; it is your correctness argument.

## Check Yourself

<details class="check" markdown="1"><summary>Why must LRU list nodes store their key?</summary>

On eviction you find the least recent node via the list's tail, but you must also delete its entry from the hash map, which requires the key. Without it you would need an O(n) search of the map.
</details>

<details class="check" markdown="1"><summary>In LFU, why does <code>min_freq</code> reset to 1 on every insert of a new key?</summary>

A new key has frequency 1, which is the smallest possible frequency, so it is now the minimum. `min_freq` only increases inside `_touch`, when the bucket it points at becomes empty.
</details>

<details class="check" markdown="1"><summary>How would you make the LRU cache thread-safe, and what does that cost?</summary>

Guard every public method with one lock, because even `get` mutates the list order. This serialises access. Under heavy contention you can shard into N independent LRUs by key hash, each with its own lock, at the price of only approximate global recency.
</details>

## References

| Source | What it covers |
|---|---|
| [Python docs: collections.OrderedDict](https://docs.python.org/3/library/collections.html#collections.OrderedDict) | `move_to_end`, `popitem(last=False)` |
| [LeetCode 146, LRU Cache](https://leetcode.com/problems/lru-cache/) and [460, LFU Cache](https://leetcode.com/problems/lfu-cache/) | The canonical problems |
| [Glassdoor, Anthropic software-engineer interview questions](https://www.glassdoor.co.in/Interview/Anthropic-Software-Engineer-Interview-Questions-EI_IE8109027.0,9_KO10,27.htm) | Candidate reports of a multi-stage CodeSignal problem |
| [Exponent, NVIDIA software engineer interview guide](https://www.tryexponent.com/guides/nvidia-software-engineer-interview) | Reports of an LRU-cache design question for LLM-focused roles |

**Next:** [Object-Oriented & Low-Level Design →](23_object_oriented_design.md)
