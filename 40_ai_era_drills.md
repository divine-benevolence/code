---
title: "Drills: AI-Assisted, Debugging & Review Rounds"
description: "Practice material for the newer round formats: a minute-by-minute plan for an AI-assisted round, a four-level progressive in-memory database with tests at every level, a debugging drill run the disciplined way, a code-review drill with a written review, prompts that work and prompts that waste time, and a spot-the-bug lab."
related:
  - { id: swe-debug, why: "Error handling and systematic debugging in depth." }
  - { id: swe-review, why: "What a good code review looks like." }
  - { id: swe-test, why: "Unit, property and integration tests: the verification habit." }
  - { id: dp-resil, why: "Retries, backoff and circuit breakers, which the review drill critiques." }
---

# Drills: AI-Assisted, Debugging & Review Rounds

> **The one-sentence version:** the new formats test how you work, not what you remember, so practise the working loop itself: clarify, plan, build in small verified steps, test the edges, debug by narrowing the cause, and review code as if you will have to maintain it.

**Reach for it when the problem says:**

<ul class="cues">
<li>AI tools allowed / bring your own editor</li>
<li>multi-level / progressive coding assessment</li>
<li>here is a codebase, fix the failing test</li>
<li>review this pull request</li>
<li>extend your solution: requirements change</li>
</ul>

## What gets scored

<figure class="plate" data-plate="rubric"><div class="fig"></div><figcaption><b>What an AI-assisted round tends to reward.</b> Illustrative weights distilled from the public write-ups in <a href="39_interviews_in_the_ai_era.html">chapter 39</a>: framing and verification dominate; typing speed barely registers.</figcaption></figure>

A plan for a 60-minute AI-assisted round:

| Minutes | What you do | What the interviewer sees |
|---|---|---|
| 0–5 | Restate the problem, ask about inputs, scale, edge cases and what "done" means | Framing |
| 5–10 | Sketch the data structures and the interface; say which parts you will ask the assistant to draft | Decomposition |
| 10–40 | Generate in small pieces; read each one; run it; write a test per behaviour | Verification, ownership |
| 40–50 | Handle the follow-up (a new requirement or scale); refactor rather than bolt on | Design under change |
| 50–60 | Summarise complexity, known gaps and what you would do with more time | Communication |

## Drill 1: a progressive in-memory database

Progressive assessments give one problem in levels, each building on the last, with hidden tests per level. This drill follows the shape that candidates report and that [chapter 22](22_design_a_data_structure.md) introduced. Try it yourself first, under a 90-minute timer, then compare.

- **Level 1.** Records have fields. `set(ts, key, field, value)`, `get(ts, key, field)` returning the value or `None`, `delete(ts, key, field)` returning whether something was deleted.
- **Level 2.** `scan(ts, key)` returns `"field(value)"` strings sorted by field; `scan_prefix(ts, key, prefix)` filters by field prefix.
- **Level 3.** `set_with_ttl(ts, key, field, value, ttl)`: the field exists for `ts ≤ t < ts + ttl`. All reads respect expiry.
- **Level 4.** `backup(ts)` saves the live state and returns the number of non-empty records; `restore(ts, ts_restore)` restores the latest backup taken at or before `ts_restore`, with each field keeping the **remaining** lifetime it had at backup time.

```python
import bisect

class InMemoryDB:
    def __init__(self):
        self.data = {}                                  # key -> {field: (value, expires_at or None)}
        self.backups = []                               # sorted list of (ts, snapshot with remaining ttl)

    def _alive(self, entry, ts):
        return entry[1] is None or ts < entry[1]

    def _fields(self, ts, key):                         # live fields only; one place for expiry rules
        return {f: e[0] for f, e in self.data.get(key, {}).items() if self._alive(e, ts)}

    # level 1
    def set(self, ts, key, field, value):
        self.data.setdefault(key, {})[field] = (value, None)

    def get(self, ts, key, field):
        return self._fields(ts, key).get(field)

    def delete(self, ts, key, field):
        if field in self._fields(ts, key):
            del self.data[key][field]; return True
        return False

    # level 2
    def scan(self, ts, key):
        return self.scan_prefix(ts, key, "")

    def scan_prefix(self, ts, key, prefix):
        f = self._fields(ts, key)
        return [f"{k}({f[k]})" for k in sorted(f) if k.startswith(prefix)]

    # level 3
    def set_with_ttl(self, ts, key, field, value, ttl):
        self.data.setdefault(key, {})[field] = (value, ts + ttl)

    # level 4
    def backup(self, ts):
        snap = {}
        for key, fields in self.data.items():
            live = {f: (v, None if exp is None else exp - ts) for f, (v, exp) in fields.items() if exp is None or ts < exp}
            if live: snap[key] = live
        self.backups.append((ts, snap))                 # calls arrive in time order, so this stays sorted
        return len(snap)

    def restore(self, ts, ts_restore):
        i = bisect.bisect_right([b[0] for b in self.backups], ts_restore) - 1
        if i < 0: return
        _, snap = self.backups[i]
        self.data = {k: {f: (v, None if rem is None else ts + rem) for f, (v, rem) in fs.items()} for k, fs in snap.items()}

db = InMemoryDB()
db.set(1, "user1", "name", "ada"); db.set(2, "user1", "city", "paris"); db.set(3, "user1", "country", "fr")
assert db.get(4, "user1", "name") == "ada" and db.get(4, "user1", "age") is None
assert db.delete(5, "user1", "city") and not db.delete(6, "user1", "city")
print("L1 ok")
db.set(7, "user1", "nickname", "countess")
print("L2", db.scan(8, "user1"), db.scan_prefix(8, "user1", "n"))
db.set_with_ttl(10, "user2", "session", "abc", ttl=5)
print("L3", db.get(14, "user2", "session"), db.get(15, "user2", "session"))
db.set_with_ttl(20, "user2", "token", "xyz", ttl=10)
print("L4 backup ->", db.backup(25))                    # token has 5 units of life left
db.delete(26, "user1", "name"); db.set(27, "user3", "x", "1")
db.restore(100, 25)                                     # restore at t=100 the state saved at t=25
print("L4", db.get(101, "user1", "name"), db.get(101, "user3", "x"), db.get(104, "user2", "token"), db.get(105, "user2", "token"))
```

```text
L1 ok
L2 ['country(fr)', 'name(ada)', 'nickname(countess)'] ['name(ada)', 'nickname(countess)']
L3 abc None
L4 backup -> 2
L4 ada None xyz None
```

<div class="callout tip" markdown="1">
**Why this structure survives all four levels.** Every read goes through `_fields`, so adding expiry at level 3 changed one function instead of every method. Storing `(value, expires_at)` from level 1 (with `None`) meant level 3 added no migration. Storing *remaining* lifetime in backups made level 4's subtle requirement a two-line change. Designing for the next level without building it is exactly what is being measured.
</div>

## Drill 2: debug it the disciplined way

A teammate's function should return the k most frequent words, ties broken alphabetically. A user reports wrong answers. Do not read the code hoping to spot the problem; **reproduce, minimise, explain, fix, add a regression test**.

```python
from collections import Counter
import heapq

def top_k_words_buggy(words, k):
    cnt = Counter(words)
    heap = []
    for w, c in cnt.items():
        heapq.heappush(heap, (c, w))
        if len(heap) > k: heapq.heappop(heap)          # keeps the k largest (count, word) pairs
    return [w for c, w in sorted(heap, reverse=True)]

# 1. reproduce with the user's input
words = ["b", "a", "c", "a", "b", "c", "d"]
print("got     ", top_k_words_buggy(words, 2), "expected ['a', 'b']")
# 2. minimise: two words, same count
print("minimal ", top_k_words_buggy(["a", "b"], 1), "expected ['a']")
# 3. explain: ties compare by word, so the heap keeps the alphabetically LARGER word,
#    and sorted(reverse=True) also orders ties Z..A. Both use the wrong direction for words.

def top_k_words(words, k):                              # 4. fix: order by (-count, word)
    cnt = Counter(words)
    return heapq.nsmallest(k, cnt, key=lambda w: (-cnt[w], w))

# 5. regression tests, including the minimal case
assert top_k_words(["a", "b"], 1) == ["a"]
assert top_k_words(words, 2) == ["a", "b"]
assert top_k_words(["x"] * 3 + ["y"] * 3 + ["z"], 3) == ["x", "y", "z"]
print("fixed   ", top_k_words(words, 2))
```

```text
got      ['c', 'b'] expected ['a', 'b']
minimal  ['b'] expected ['a']
fixed    ['a', 'b']
```

<div class="callout listen" markdown="1">
Narrate the loop: "I can reproduce it. Here is the smallest failing input. The cause is that ties are ordered by the word in the wrong direction, twice. I'll fix the ordering key and add the minimal case as a test." That sentence is worth more than finding the bug silently.
</div>

## Drill 3: review this pull request

The assistant, or a colleague, produced this helper. Write the review before reading the table below.

```python
import time, requests

def fetch_with_retry(url, payload={}, retries=5):
    for i in range(retries):
        try:
            r = requests.post(url, json=payload)
            return r.json()
        except Exception:
            time.sleep(2 ** i)
    return None
```

| Line | Issue | Why it matters | Suggested change |
|---|---|---|---|
| `payload={}` | Mutable default argument | Shared across calls; a caller mutating it leaks state | `payload=None`, then `payload = payload or {}` |
| `requests.post` with retries | Retrying a non-idempotent request | A timeout after the server committed causes a duplicate order or payment | Retry only idempotent calls, or send an idempotency key |
| no `timeout=` | Can hang for ever | One slow server blocks the worker | `timeout=(3, 10)` |
| `r.json()` with no status check | 4xx and 5xx are treated as success | A 500 page parses or raises a confusing error | `r.raise_for_status()`; retry only 5xx, 429 and network errors |
| `except Exception` | Swallows every error, including bugs | A `TypeError` in our own code is retried five times, then hidden | Catch `requests.RequestException` |
| `time.sleep(2 ** i)` | No jitter, no cap, sleeps after the last attempt | Synchronised retries from many clients (thundering herd); up to 31 s wasted | Capped exponential backoff with full jitter ([chapter 30](30_reliability_and_consistency.md)) |
| `return None` | Failure looks like an empty result | Callers cannot tell "no data" from "service down" | Raise after the last attempt, with the last error attached |

<div class="callout ai" markdown="1">
**This is the shape of most generated-code defects:** the happy path works, and the failures hide in error handling, defaults, timeouts, idempotency and concurrency. Reviewing those five places first finds most problems quickly.
</div>

## Drill 4: spot the bug

<div class="lab" data-lab="spotbug"></div>

Each snippet is plausible code of the kind an assistant writes, with two planted defects. Click the lines you would flag, then check. The softmax and attention bugs come from [chapters 36](36_transformers_from_scratch.md) and [38](38_numerical_and_performance.md); the window and binary-search ones from Part I.

## Prompts that help and prompts that hurt

| Instead of | Try | Why |
|---|---|---|
| "Solve this problem" | "Write a function `scan_prefix(ts, key, prefix)` that returns …; fields are stored as …" | Small, checkable, fits your design |
| "Fix the bug" | "This input gives X, expected Y. The tie-break looks wrong. Explain the ordering in line 7." | You stay in charge of the diagnosis |
| "Make it faster" | "This is O(n²) because of the inner scan. Replace it with a monotonic stack." | You choose the algorithm; the tool types it |
| Accepting a 60-line answer | "Give me only the changed function" | Less to read means more actually read |
| Asking it to write the tests and stopping | Asking for tests, then adding edge cases yourself | Generated tests often mirror the code's own assumptions |

## Key Takeaways

- Spend the first minutes on framing and interfaces; generate in small pieces; read and test every piece.
- In progressive problems, put one seam (like `_fields`) where later requirements will land, and store what later levels will need.
- Debug by reproduce → minimise → explain → fix → regression test, out loud.
- Review error handling, defaults, timeouts, idempotency and concurrency first.

## Check Yourself

<details class="check" markdown="1"><summary>At level 4 of the drill, why store remaining lifetime in the backup instead of the absolute expiry time?</summary>

The requirement says a restored field keeps the lifetime it had left when it was backed up. With absolute times, a field backed up at t = 25 with expiry 30 and restored at t = 100 would already be expired. Storing 5 remaining units and adding it to the restore time gives expiry 105, as required.
</details>

<details class="check" markdown="1"><summary>Why is retrying a POST dangerous, and what makes it safe?</summary>

The request may have succeeded on the server even though the client saw a timeout, so a retry can repeat a side effect such as a charge. An idempotency key that the server stores with the result lets it recognise the retry and return the original result instead of acting twice.
</details>

## References

| Source | What it covers |
|---|---|
| [Glassdoor, Anthropic software engineer interview reports](https://www.glassdoor.co.in/Interview/Anthropic-Software-Engineer-Interview-Questions-EI_IE8109027.0,9_KO10,27.htm) | Candidate reports of multi-stage progressive problems |
| [interviewing.io, Anthropic interview questions](https://interviewing.io/anthropic-interview-questions) | Reported take-home and live formats |
| [interviewing.io, How to use AI in Meta's AI-assisted coding interview](https://interviewing.io/blog/how-to-use-ai-in-meta-s-ai-assisted-coding-interview-with-real-prompts-and-examples) | Prompting in an AI-assisted round |
| [Karl Hörnlund, "AI Interview Success", Canva Engineering](https://www.canva.dev/blog/engineering/ai-interview-success/) | What interviewers look for when AI is allowed |
| [Stripe API reference, idempotent requests](https://docs.stripe.com/api/idempotent_requests) | Idempotency keys |
| [Marc Brooker, "Exponential Backoff And Jitter", AWS Architecture Blog, 2015](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/) | Backoff with jitter |
| David J. Agans, *Debugging: The 9 Indispensable Rules*, AMACOM, 2002 | Reproduce, divide and conquer, change one thing at a time |

**Next:** [Sample Questions Across Big Tech →](41_big_tech_question_bank.md)
