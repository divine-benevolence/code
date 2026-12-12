---
title: "Queues, Streams & Rate Limiting"
description: "When to make work asynchronous; message queues versus logs (Kafka-style streams); delivery guarantees and why consumers must be idempotent; the outbox pattern; dead-letter queues and back-pressure; and rate limiting with token buckets, leaky buckets and sliding windows, with a live lab."
related:
  - { id: dp-pipeline, why: "Data-pipeline patterns, for streaming designs built on these queues." }
  - { id: dp-resil, why: "Retries, circuit breakers and bulkheads around queues and consumers." }
  - { id: dp-observer, why: "Publish–subscribe as the Observer pattern across machines." }
---

# Queues, Streams & Rate Limiting

> **The one-sentence version:** put a queue between work that arrives and work that gets done, so spikes become backlog instead of outages. Assume every message can be delivered more than once and make handlers idempotent. Protect every shared resource with a rate limiter that says no early and cheaply.

**Reach for it when the problem says:**

<ul class="cues">
<li>spiky traffic, flash sale</li>
<li>slow work (video encoding, emails, model inference)</li>
<li>notify many users / fan-out</li>
<li>exactly once, no double charge</li>
<li>retry, failed jobs</li>
<li>rate limit, quota, abuse, throttle</li>
</ul>

## Asynchronous work

<div class="trace" data-trace="queueFanout"></div>

| | Message queue | Log / stream |
|---|---|---|
| Model | a job is consumed and deleted | an append-only log; consumers track an offset |
| Replay | no | yes: rewind the offset |
| Ordering | per queue, often best-effort | per partition, strict |
| Fan-out | one consumer per message (competing consumers) | many independent consumer groups read everything |
| Good for | tasks: emails, encodes, webhooks | events: click streams, change data capture, feeds |
| Examples | SQS, RabbitMQ, Celery | Kafka, Kinesis, Pulsar |

## Delivery guarantees and idempotency

| Guarantee | Meaning | How |
|---|---|---|
| At most once | may lose messages, never duplicates | ack before processing |
| At least once | never loses, may duplicate | ack after processing; redeliver on timeout |
| "Exactly once" | each message's **effect** happens once | at-least-once delivery + idempotent handlers, or transactional processing within one system |

```python
processed = set()          # in production: a table with a unique constraint on message_id
balance = {"alice": 100}

def handle(msg):
    if msg["id"] in processed: return "duplicate ignored"      # idempotency key
    balance[msg["user"]] -= msg["amount"]
    processed.add(msg["id"])                                    # same transaction as the debit
    return "applied"

charge = {"id": "pay-7f3", "user": "alice", "amount": 30}
print([handle(charge) for _ in range(3)], balance)            # redelivered three times
```

```text
['applied', 'duplicate ignored', 'duplicate ignored'] {'alice': 70}
```

<div class="callout pitfall" markdown="1">
**The dual write.** "Write to the database, then publish an event" fails when the process dies between the two: the row exists but nobody hears about it. Use the **transactional outbox**: write the row and an `outbox` record in one database transaction, and let a relay publish outbox records to the queue. Or use change data capture from the database log.
</div>

## Back-pressure and failure handling

- **Bound every queue.** An unbounded queue turns overload into memory exhaustion and hours of latency. When full, reject or shed load at the edge.
- **Visibility timeout and retries** with exponential back-off and jitter ([chapter 30](30_reliability_and_consistency.md)).
- **Dead-letter queue** after N failed attempts, so one poison message does not block the line, with an alert on its depth.
- **Autoscale consumers on queue depth or age**, not on CPU.
- **Order** only where needed: partition by the entity whose order matters (per user, per order) rather than globally.

## Rate limiting

| Algorithm | Behaviour | Memory | Notes |
|---|---|---|---|
| **Token bucket** | allows bursts up to capacity, then the refill rate | 2 numbers per key | the usual choice for APIs |
| **Leaky bucket** | smooths output to a constant rate | a queue per key | traffic shaping |
| **Fixed window counter** | N requests per calendar window | 1 counter per key | allows 2N at a window boundary |
| **Sliding window log** | exact: keep each request's timestamp | O(N) per key | precise but memory-hungry |
| **Sliding window counter** | weighted blend of the current and previous windows | 2 counters per key | good approximation, cheap |

<div class="lab" data-lab="bucket"></div>

```python
from collections import deque

class SlidingWindowLog:                        # exact, O(limit) memory per key
    def __init__(self, limit, window): self.limit, self.window, self.log = limit, window, deque()
    def allow(self, t):
        while self.log and self.log[0] <= t - self.window: self.log.popleft()
        if len(self.log) < self.limit: self.log.append(t); return True
        return False

class FixedWindow:
    def __init__(self, limit, window): self.limit, self.window, self.cur, self.n = limit, window, None, 0
    def allow(self, t):
        w = int(t // self.window)
        if w != self.cur: self.cur, self.n = w, 0
        if self.n < self.limit: self.n += 1; return True
        return False

# 10 requests at t=0.9 s and 10 more at t=1.1 s, limit 10 per second
times = [0.9] * 10 + [1.1] * 10
fw, sw = FixedWindow(10, 1.0), SlidingWindowLog(10, 1.0)
print("fixed window allowed:", sum(fw.allow(t) for t in times), " sliding log allowed:", sum(sw.allow(t) for t in times))
```

```text
fixed window allowed: 20  sliding log allowed: 10
```

The fixed window lets 20 requests through within 0.2 seconds because they straddle a window boundary; the sliding log correctly allows only 10.

<div class="callout listen" markdown="1">
**Distributed rate limiting** is the real interview question. Keep the counters in a shared store (for example Redis), make the check-and-decrement atomic (a Lua script or an atomic increment with expiry), decide what happens when the store is unreachable (fail open for availability, fail closed for abuse protection), and return `429 Too Many Requests` with a `Retry-After` header.
</div>

## Key Takeaways

- Queues absorb spikes and decouple producers from consumers; logs add replay and many independent readers.
- Delivery is at least once; achieve exactly-once *effects* with idempotency keys stored atomically with the effect.
- Use the transactional outbox instead of dual writes.
- Bound queues, retry with back-off and jitter, dead-letter poison messages, and scale on queue depth.
- Token bucket for APIs; know the fixed-window boundary problem and how sliding windows fix it.

## Check Yourself

<details class="check" markdown="1"><summary>A payment handler is redelivered after a timeout. How do you guarantee the customer is charged once?</summary>

Give each payment request an idempotency key. In the same database transaction as the charge, insert the key into a table with a unique constraint. A redelivery hits the constraint and returns the stored result instead of charging again. Pass the same key to the external payment provider, which typically supports idempotency keys too.
</details>

<details class="check" markdown="1"><summary>When would you choose Kafka over SQS for a notification system?</summary>

When several independent consumers need the same events (push, email, analytics, an audit log), when you need replay after a bug, or when per-user ordering matters. For a simple "send this email" task queue with competing workers, a message queue is simpler.
</details>

<details class="check" markdown="1"><summary>How does the sliding-window counter approximate a sliding log with only two counters?</summary>

Estimate the count in the last W seconds as current_window_count + previous_window_count × (fraction of the previous window still inside the sliding window). It assumes requests in the previous window were spread evenly, which is accurate enough in practice and needs O(1) memory per key.
</details>

## References

| Source | What it covers |
|---|---|
| Jay Kreps, Neha Narkhede, Jun Rao, "Kafka: a Distributed Messaging System for Log Processing", *NetDB* 2011 | The log-based message broker |
| [Chris Richardson, "Pattern: Transactional outbox", microservices.io](https://microservices.io/patterns/data/transactional-outbox.html) | The outbox pattern |
| [Stripe, "Designing robust and predictable APIs with idempotency"](https://stripe.com/blog/idempotency) | Idempotency keys in payment APIs |
| [Cloudflare, "How we built rate limiting capable of scaling to millions of domains"](https://blog.cloudflare.com/counting-things-a-lot-of-different-things/) | The sliding-window counter in production |
| [Amazon SQS Developer Guide: visibility timeout and dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html) | Redelivery and poison messages |

**Next:** [Reliability, Consensus & Observability →](30_reliability_and_consistency.md)
