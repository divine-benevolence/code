---
title: "Intervals & Sweep Line"
description: "Sort by start and merge; insert an interval; intersect two interval lists; count the maximum overlap with a min-heap of end times or with +1/−1 events; calendars, car pooling and the skyline problem."
related:
  - { id: prog-greedy, why: "Interval scheduling as a greedy algorithm, with the exchange-argument proof." }
---

# Intervals & Sweep Line

> **The one-sentence version:** sort the intervals by start and most interval problems become a single left-to-right pass. For "how many overlap at once", turn each interval into a +1 at its start and a −1 at its end, sort the events, and the running sum is the overlap.

**Reach for it when the problem says:**

<ul class="cues">
<li>intervals, ranges, bookings</li>
<li>merge overlapping</li>
<li>insert an interval</li>
<li>how many rooms / platforms / cars at once</li>
<li>free time, gaps</li>
<li>skyline, calendar</li>
</ul>

## Merge after sorting

Once intervals are sorted by start, each one either overlaps the last merged interval (its start is ≤ that interval's end) or starts a new one. Nothing earlier can be affected, because every earlier interval ends no later than the last merged one.

<div class="trace" data-trace="mergeIntervals"></div>

<div class="template" markdown="1">
<div class="t-h">Template · merge intervals</div>

```python
def merge(intervals):
    out = []
    for s, e in sorted(intervals):
        if out and s <= out[-1][1]:            # overlaps (use < if touching ends don't merge)
            out[-1][1] = max(out[-1][1], e)    # max: the new one may be nested inside
        else:
            out.append([s, e])
    return out
```

</div>

```python
def merge(intervals):
    out = []
    for s, e in sorted(intervals):
        if out and s <= out[-1][1]: out[-1][1] = max(out[-1][1], e)
        else: out.append([s, e])
    return out

def insert(intervals, new):                    # intervals already sorted and disjoint
    out, i, n = [], 0, len(intervals)
    while i < n and intervals[i][1] < new[0]: out.append(intervals[i]); i += 1   # wholly left
    s, e = new
    while i < n and intervals[i][0] <= e:                                        # overlapping
        s, e = min(s, intervals[i][0]), max(e, intervals[i][1]); i += 1
    return out + [[s, e]] + intervals[i:]

def intersect(A, B):                           # two sorted disjoint lists, two pointers
    i = j = 0; out = []
    while i < len(A) and j < len(B):
        lo, hi = max(A[i][0], B[j][0]), min(A[i][1], B[j][1])
        if lo <= hi: out.append([lo, hi])
        if A[i][1] < B[j][1]: i += 1           # the one that ends first is used up
        else: j += 1
    return out

print(merge([[1, 3], [8, 10], [2, 6], [15, 18], [9, 9]]))
print(insert([[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]))
print(intersect([[0, 2], [5, 10], [13, 23], [24, 25]], [[1, 5], [8, 12], [15, 24], [25, 26]]))
```

```text
[[1, 6], [8, 10], [15, 18]]
[[1, 2], [3, 10], [12, 16]]
[[1, 2], [5, 5], [8, 10], [15, 23], [24, 24], [25, 25]]
```

## Counting overlap: heap of ends, or events

*How many meeting rooms do we need?* Sort meetings by start. Keep a min-heap of the end times of meetings in progress. Before placing a meeting, pop every meeting that ended by its start; the heap size afterwards is the number of rooms in use.

<div class="trace" data-trace="meetingRooms"></div>

The **event** formulation is often simpler and generalises further: +1 at each start, −1 at each end. Sort the events so that an end at time t comes **before** a start at t, if back-to-back meetings may share a room. The running sum's maximum is the answer.

```python
import heapq

def rooms_heap(meetings):
    ends = []
    for s, e in sorted(meetings):
        if ends and ends[0] <= s: heapq.heapreplace(ends, e)   # reuse the room freed earliest
        else: heapq.heappush(ends, e)
    return len(ends)

def rooms_sweep(meetings):
    events = sorted([(s, 1) for s, _ in meetings] + [(e, -1) for _, e in meetings])
    run = best = 0
    for _, d in events:                       # (t, -1) sorts before (t, +1): ends first
        run += d; best = max(best, run)
    return best

def car_pooling(trips, capacity):             # LC 1094 with a difference array
    d = [0] * 1001
    for p, a, b in trips: d[a] += p; d[b] -= p
    run = 0
    for x in d:
        run += x
        if run > capacity: return False
    return True

m = [[0, 30], [5, 10], [15, 20], [10, 15], [25, 35]]
print(rooms_heap(m), rooms_sweep(m), car_pooling([[2, 1, 5], [3, 3, 7]], 4), car_pooling([[2, 1, 5], [3, 5, 7]], 4))
```

```text
2 2 False True
```

## The skyline problem

Sweep the x-coordinates; at each, the skyline height is the tallest building currently active. Keep a max-heap of `(−height, end)` with **lazy deletion**: pop heights whose building has already ended only when they reach the top. Emit a key point whenever the maximum changes. It is O(n log n) and the canonical "sweep plus heap" problem.

| Variant | Sort key | Pass | Data structure |
|---|---|---|---|
| Merge intervals | start | extend or append | list |
| Insert interval | (already sorted) | left / overlap / right | list |
| Interval list intersections | (both sorted) | advance the one that ends first | two pointers |
| Meeting rooms II, max overlap | start | pop ended, push end | min-heap of ends, or events |
| Car pooling, booking counts | position | difference array | array |
| My Calendar I (online) | — | find neighbours of the new booking | sorted list + bisect |
| Employee free time | start | merge everything, report gaps | heap / sort |
| Skyline | x of events | track active max | max-heap + lazy deletion |
| Non-overlapping intervals (min removals) | **end** | greedy keep | [chapter 18](18_greedy.md) |

<div class="callout pitfall" markdown="1">
**Closed or half-open?** Decide whether `[1, 3]` and `[3, 5]` overlap, and ask if the statement does not say. Meetings are usually half-open (one can start when another ends), so ends sort before starts. Merging closed intervals usually treats touching as overlapping (`s <= last_end`).
</div>

## Problem Ladder

{% include ladder.html pats="intervals sweep" %}

## Key Takeaways

- Sort by start; then each interval either extends the last merged one or starts a new one. Use `max` for the new end, because intervals can be nested.
- Insert into sorted intervals in three phases: wholly left, overlapping, wholly right.
- Maximum overlap is a heap of end times, or a sweep over +1/−1 events with ends sorted before starts at equal times.
- Difference arrays handle range additions over a bounded coordinate space in O(n + range).
- Skyline-type problems combine a sweep with a max-heap and lazy deletion.

## Check Yourself

<details class="check" markdown="1"><summary>Why must the merge use <code>max(last_end, e)</code> rather than just <code>e</code>?</summary>

An interval can be nested inside the previous one, for example [1, 10] followed by [2, 3]. Replacing the end with 3 would shrink the merged interval.
</details>

<details class="check" markdown="1"><summary>In the event sweep for meeting rooms, what goes wrong if starts sort before ends at the same time?</summary>

A meeting ending at 10 and another starting at 10 would briefly count as overlapping, which inflates the answer by one. Sorting tuples `(t, -1)` before `(t, +1)` processes the end first.
</details>

<details class="check" markdown="1"><summary>How would you implement "My Calendar I" (reject a booking that overlaps an existing one) online?</summary>

Keep bookings in a sorted list of starts. For a new [s, e), use `bisect` to find the neighbours: the booking just before must end by s, and the one just after must start at or after e. A plain list makes each insert O(n); a balanced tree or `sortedcontainers.SortedList` makes it O(log n).
</details>

## References

| Source | What it covers |
|---|---|
| Mark de Berg et al., *Computational Geometry: Algorithms and Applications*, 3rd ed. (Springer, 2008), ch. 2 | The sweep-line paradigm |
| [LeetCode 56, Merge Intervals](https://leetcode.com/problems/merge-intervals/), [253, Meeting Rooms II](https://leetcode.com/problems/meeting-rooms-ii/) and [218, The Skyline Problem](https://leetcode.com/problems/the-skyline-problem/) | The canonical problems |

**Next:** [Trees & BSTs →](11_trees.md)
