---
title: "Concurrency in Interviews"
description: "Races, locks, condition variables and semaphores; a bounded blocking queue and producer-consumer; ordering threads; a thread-safe token-bucket rate limiter; a concurrent web crawler with a thread pool; deadlock and how to prevent it; and threads vs processes vs asyncio in Python (GIL included)."
related:
  - { id: prog-conc, why: "Threads, the GIL, asyncio and multiprocessing in depth." }
  - { id: dp-resil, why: "Resilience patterns (retries, circuit breakers, bulkheads) for concurrent services." }
  - { id: nv-cuda, why: "GPU concurrency (warps, blocks, streams), for NVIDIA-style rounds." }
---

# Concurrency in Interviews

> **The one-sentence version:** find the shared mutable state, protect every read-modify-write of it with one lock, make threads **wait on a condition** instead of spinning, and acquire multiple locks in one global order so they can never deadlock.

**Reach for it when the problem says:**

<ul class="cues">
<li>thread-safe, concurrent, many clients</li>
<li>producer and consumer, bounded buffer</li>
<li>print in order, alternate between threads</li>
<li>rate limiter used by many threads</li>
<li>crawl / fetch in parallel</li>
<li>deadlock, starvation</li>
</ul>

## The race

`counter += 1` is three steps: read, add, write. If two threads interleave between the read and the write, one update is lost. Step through both schedules.

<div class="trace" data-trace="race"></div>

```python
import threading

class Counter:
    def __init__(self): self.n, self.lock = 0, threading.Lock()
    def incr(self):
        with self.lock:               # the read-modify-write is now atomic w.r.t. other incr()
            self.n += 1

c = Counter()
threads = [threading.Thread(target=lambda: [c.incr() for _ in range(10000)]) for _ in range(8)]
for t in threads: t.start()
for t in threads: t.join()
print(c.n)
```

```text
80000
```

## Waiting on a condition: the bounded blocking queue

A producer must wait when the buffer is full and a consumer when it is empty. Use a **condition variable**: `wait()` releases the lock and sleeps until notified, and always re-check the predicate in a `while`, because wake-ups can be spurious or stolen by another thread.

<div class="template" markdown="1">
<div class="t-h">Template · bounded blocking queue</div>

```python
import threading
from collections import deque

class BoundedBlockingQueue:
    def __init__(self, capacity):
        self.q, self.cap = deque(), capacity
        self.lock = threading.Lock()
        self.not_full = threading.Condition(self.lock)
        self.not_empty = threading.Condition(self.lock)
    def put(self, x):
        with self.not_full:
            while len(self.q) == self.cap: self.not_full.wait()     # WHILE, not if
            self.q.append(x); self.not_empty.notify()
    def get(self):
        with self.not_empty:
            while not self.q: self.not_empty.wait()
            x = self.q.popleft(); self.not_full.notify()
            return x
```

</div>

```python
import threading
from collections import deque

class BoundedBlockingQueue:
    def __init__(self, capacity):
        self.q, self.cap = deque(), capacity
        self.lock = threading.Lock()
        self.not_full, self.not_empty = threading.Condition(self.lock), threading.Condition(self.lock)
    def put(self, x):
        with self.not_full:
            while len(self.q) == self.cap: self.not_full.wait()
            self.q.append(x); self.not_empty.notify()
    def get(self):
        with self.not_empty:
            while not self.q: self.not_empty.wait()
            x = self.q.popleft(); self.not_full.notify(); return x

q, out = BoundedBlockingQueue(2), []
STOP = object()
def producer():
    for i in range(10): q.put(i)
    q.put(STOP)                         # poison pill tells the consumer to finish
def consumer():
    while (x := q.get()) is not STOP: out.append(x * x)
ts = [threading.Thread(target=producer), threading.Thread(target=consumer)]
for t in ts: t.start()
for t in ts: t.join()
print(out)

# Print in order (LC 1114): each thread waits for the previous one's event
first_done, second_done, log = threading.Event(), threading.Event(), []
def first(): log.append("first"); first_done.set()
def second(): first_done.wait(); log.append("second"); second_done.set()
def third(): second_done.wait(); log.append("third")
ts = [threading.Thread(target=f) for f in (third, second, first)]   # started in the wrong order
for t in ts: t.start()
for t in ts: t.join()
print(log)
```

```text
[0, 1, 4, 9, 16, 25, 36, 49, 64, 81]
['first', 'second', 'third']
```

## A thread-safe rate limiter

A token bucket refills at `rate` tokens per second up to `capacity`; each request takes one token or is rejected. The refill-and-take must happen under one lock, or two threads can spend the same token. [Chapter 29](29_async_queues_and_rate_limits.md) has a live lab for the algorithm itself.

```python
import threading

class TokenBucket:
    def __init__(self, rate, capacity, clock):
        self.rate, self.cap, self.clock = rate, capacity, clock
        self.tokens, self.last = float(capacity), clock()
        self.lock = threading.Lock()
    def allow(self):
        with self.lock:                                   # refill + spend as one unit
            now = self.clock()
            self.tokens = min(self.cap, self.tokens + (now - self.last) * self.rate)
            self.last = now
            if self.tokens >= 1: self.tokens -= 1; return True
            return False

t = [0.0]                                                  # a fake clock keeps the demo deterministic
tb = TokenBucket(rate=2, capacity=3, clock=lambda: t[0])
burst = [tb.allow() for _ in range(5)]
t[0] = 1.0; after = [tb.allow() for _ in range(3)]
print(burst, after)
```

```text
[True, True, True, False, False] [True, True, False]
```

<div class="callout tip" markdown="1">
**Inject the clock.** Passing `clock` as a parameter makes time-based code testable, as in the demo above. Interviewers notice this. It is also how you would test TTLs, retries with back-off and sliding-window counters.
</div>

## A concurrent web crawler

A commonly asked practical problem: crawl every URL on the same host, starting from one URL, fetching pages in parallel. Use a thread pool, a lock-protected `seen` set, and track outstanding futures so you know when you are done.

```python
from concurrent.futures import ThreadPoolExecutor, FIRST_COMPLETED, wait
from urllib.parse import urlparse
import threading, time

WEB = {                                       # a fake web: url -> links, with fake latency
    "http://a.com/": ["http://a.com/x", "http://a.com/y", "http://b.com/"],
    "http://a.com/x": ["http://a.com/y", "http://a.com/z"],
    "http://a.com/y": ["http://a.com/"],
    "http://a.com/z": [], "http://b.com/": ["http://b.com/q"],
}
def fetch_links(url): time.sleep(0.05); return WEB.get(url, [])

def crawl(start, workers=4):
    host = urlparse(start).netloc
    seen, lock = {start}, threading.Lock()
    with ThreadPoolExecutor(workers) as pool:
        pending = {pool.submit(fetch_links, start)}
        while pending:
            done, pending = wait(pending, return_when=FIRST_COMPLETED)
            for f in done:
                for link in f.result():
                    if urlparse(link).netloc != host: continue
                    with lock:                      # check-and-add must be atomic
                        if link in seen: continue
                        seen.add(link)
                    pending.add(pool.submit(fetch_links, link))
    return sorted(seen)

print(crawl("http://a.com/"))
```

```text
['http://a.com/', 'http://a.com/x', 'http://a.com/y', 'http://a.com/z']
```

## Deadlock

Four conditions must all hold for a deadlock: mutual exclusion, hold-and-wait, no pre-emption and a circular wait. Break any one. In practice, **acquire locks in a single global order** (for example by account id in a bank transfer), or use `acquire(timeout=…)` and back off.

| Primitive | Use | Python |
|---|---|---|
| Lock / mutex | protect a critical section | `threading.Lock`, `with lock:` |
| Re-entrant lock | the same thread re-acquires (recursion) | `threading.RLock` |
| Condition variable | wait for a predicate on shared state | `threading.Condition`; `wait()` in a `while` |
| Semaphore | at most k concurrent holders | `threading.Semaphore(k)` |
| Event | one-shot "it happened" signal | `threading.Event` |
| Thread-safe queue | producer–consumer without hand-written conditions | `queue.Queue(maxsize)` |
| Atomic / lock-free | counters, flags (C++, Java, CUDA) | `std::atomic`, `AtomicInteger`, `atomicAdd` |

<div class="callout listen" markdown="1">
**Threads, processes or asyncio in Python?** CPython's GIL lets only one thread run Python bytecode at a time, so threads help with **I/O-bound** work (network, disk), and processes (`multiprocessing`, `ProcessPoolExecutor`) are needed for **CPU-bound** work. `asyncio` serves thousands of concurrent I/O tasks on one thread. Python 3.13 added an experimental free-threaded build without the GIL; mention it, but do not rely on it. NumPy and PyTorch release the GIL inside their kernels, which is why threaded data loading works.
</div>

## Problem Ladder

{% include ladder.html pats="concur" %}

## Key Takeaways

- Every read-modify-write of shared state needs a lock; `x += 1` is not atomic.
- Wait on condition variables in a `while` loop; notify after changing the state.
- Use `queue.Queue` in real code; be able to write the bounded blocking queue by hand.
- Prevent deadlock with a global lock order or timeouts.
- In Python, threads are for I/O and processes for CPU-bound work; inject clocks to test time-based code.

## Check Yourself

<details class="check" markdown="1"><summary>Why must <code>wait()</code> be inside a <code>while</code> loop rather than an <code>if</code>?</summary>

A woken thread re-acquires the lock only after the notifier releases it, and in the meantime another thread may have consumed the item or filled the slot. Spurious wake-ups are also allowed. Re-checking the predicate after every wake-up is the only safe pattern.
</details>

<details class="check" markdown="1"><summary>Two threads transfer money: A→B and B→A, each locking the source account and then the destination. What goes wrong, and what is the fix?</summary>

Each thread can hold its first lock and wait forever for the other's: a circular wait. Always lock the two accounts in a fixed order, such as by smaller account id first, regardless of transfer direction.
</details>

<details class="check" markdown="1"><summary>In the crawler, why is the check-and-add on <code>seen</code> under a lock, given that the main loop runs on one thread?</summary>

In this version only the main thread touches `seen`, so the lock is defensive. In the common variant where worker threads parse pages and enqueue links themselves, many threads run the check-and-add concurrently, and without a lock two of them can both see a URL as new and fetch it twice. Saying which threads touch which state is the point of the question.
</details>

## References

| Source | What it covers |
|---|---|
| [Python docs: threading](https://docs.python.org/3/library/threading.html) | Lock, RLock, Condition, Semaphore, Event |
| [Python docs: concurrent.futures](https://docs.python.org/3/library/concurrent.futures.html) | Thread and process pools, `wait` |
| [PEP 703, Making the Global Interpreter Lock Optional](https://peps.python.org/pep-0703/) | The free-threaded CPython build |
| E. G. Coffman, M. Elphick, A. Shoshani, "System deadlocks", *Computing Surveys* 3(2), 1971 | The four conditions for deadlock |
| Maurice Herlihy and Nir Shavit, *The Art of Multiprocessor Programming*, 2nd ed. (Morgan Kaufmann, 2020) | Locks, conditions and lock-free structures |

**Next:** [The System Design Framework →](25_system_design_framework.md)
