---
title: "Reliability, Consensus & Observability"
description: "Timeouts, retries with exponential back-off and jitter (live lab), circuit breakers and bulkheads; consistency models and CAP/PACELC without the folklore; leader election and Raft-style consensus; distributed locks with fencing tokens; and SLOs, metrics, logs and traces."
related:
  - { id: dp-resil, why: "Resilience patterns (retry, circuit breaker, bulkhead, timeout) with code." }
  - { id: swe-obs, why: "Logging, monitoring, tracing and alerting in depth." }
  - { id: swe-debug, why: "Systematic debugging, for the 'what went wrong in production?' follow-ups." }
---

# Reliability, Consensus & Observability

> **The one-sentence version:** every remote call needs a timeout, every retry needs back-off with jitter and an idempotent target, and every piece of state that must agree across machines needs a majority quorum. Then you need to be able to *see* all of it: SLOs, metrics, logs and traces.

**Reach for it when the problem says:**

<ul class="cues">
<li>what happens when X fails?</li>
<li>a downstream service is slow</li>
<li>retry storm, cascading failure</li>
<li>exactly one leader / scheduler / lock holder</li>
<li>strong consistency, linearizable</li>
<li>how would you know it is broken?</li>
</ul>

## Timeouts, retries and back-off

Without a timeout, a slow dependency holds your threads until you run out of them. Without back-off, retries from thousands of clients arrive in synchronised waves and keep the dependency down. **Exponential back-off** spaces attempts out; **jitter** de-synchronises clients. Compare "no jitter" and "full jitter" in the lab.

<div class="lab" data-lab="backoff"></div>

```python
import random

def backoff_delays(base, cap, attempts, jitter, rng):
    out = []
    for n in range(attempts):
        d = min(cap, base * 2 ** n)
        if jitter == "full": d = rng.uniform(0, d)
        elif jitter == "equal": d = d / 2 + rng.uniform(0, d / 2)
        out.append(round(d))
    return out

class CircuitBreaker:
    def __init__(self, threshold, cooldown, clock):
        self.threshold, self.cooldown, self.clock = threshold, cooldown, clock
        self.failures, self.opened_at, self.state = 0, None, "closed"
    def call(self, fn):
        if self.state == "open":
            if self.clock() - self.opened_at < self.cooldown: return "rejected fast"
            self.state = "half-open"                      # let one trial request through
        try:
            r = fn(); self.failures, self.state = 0, "closed"; return r
        except Exception:
            self.failures += 1
            if self.state == "half-open" or self.failures >= self.threshold:
                self.state, self.opened_at = "open", self.clock()
            return "failed"

rng = random.Random(3)
print(backoff_delays(100, 8000, 8, "none", rng), backoff_delays(100, 8000, 8, "full", rng))
t = [0]
def down(): raise TimeoutError
cb = CircuitBreaker(threshold=3, cooldown=30, clock=lambda: t[0])
log = [cb.call(down) for _ in range(5)]
t[0] = 31; log.append(cb.call(lambda: "ok")); log.append(cb.state)
print(log)
```

```text
[100, 200, 400, 800, 1600, 3200, 6400, 8000] [24, 109, 148, 483, 1001, 210, 84, 6700]
['failed', 'failed', 'failed', 'rejected fast', 'rejected fast', 'ok', 'closed']
```

| Mechanism | Protects against | Note |
|---|---|---|
| Timeout | slow dependencies holding resources | set from the dependency's p99, not a round number |
| Retry with back-off + jitter | transient failures | only idempotent operations; cap attempts; use a retry budget |
| Circuit breaker | hammering a dependency that is down | open → fail fast → half-open trial → closed |
| Bulkhead | one dependency exhausting a shared pool | separate thread or connection pools per dependency |
| Load shedding | overload | reject early (429/503) with priority for important traffic |
| Hedged requests | tail latency | send a second request after the p95 delay; cancel the loser |
| Graceful degradation | partial outages | serve stale cache, drop non-essential features |

## Consistency models

<figure class="plate" data-plate="cap"><div class="fig"></div><figcaption><b>A menu of consistency models, strongest at the top.</b> Choose per feature, not per company: a bank balance needs linearizability, a profile needs read-your-writes, a like count can be eventually consistent.</figcaption></figure>

**CAP, precisely.** During a network **partition**, a system must choose between **consistency** (linearizability) and **availability** (every non-failed node answers). Without a partition there is no forced choice, but there is still a trade-off between **latency** and consistency. That refinement is PACELC: *if Partition, then Availability or Consistency; Else, Latency or Consistency*. In an interview, say which side each feature takes during a partition.

## Leader election and consensus

When exactly one node must act (a scheduler, a primary, a lock holder), the nodes need consensus. Raft elects a leader per **term** with a majority vote, and replicates a log that is committed once a majority has it. Majorities of the same cluster always overlap, so two leaders can never be elected in the same term.

<div class="trace" data-trace="election"></div>

<div class="callout pitfall" markdown="1">
**A lock without a fencing token.** A process acquires a distributed lock, pauses for a long garbage collection, its lease expires, another process takes the lock, and then the first one wakes up and writes. The fix is a **fencing token**: a number that increases with every lock grant, sent with every write, and the storage rejects writes carrying an older token. Raft's term number plays the same role.
</div>

| Need | Tool |
|---|---|
| Leader election, configuration, service discovery | etcd, ZooKeeper, Consul (Raft / Zab inside) |
| Replicated state machine for your own service | a Raft library, or a database that already uses consensus |
| A cluster-wide lock | a lease in etcd/ZooKeeper + fencing tokens |
| Globally consistent transactions | Spanner-style systems (consensus + synchronised clocks) |

## Observability

Define **SLIs** (what you measure: availability, latency, freshness), **SLOs** (the target: 99.9 % of requests under 300 ms over 30 days) and the resulting **error budget** (0.1 % may fail; spend it on releases, freeze when it is gone). Then instrument:

| Signal | Answers | Examples |
|---|---|---|
| **Metrics** | is something wrong, and how big is it? | RED (rate, errors, duration) per endpoint; USE (utilisation, saturation, errors) per resource |
| **Logs** | what exactly happened to this request? | structured JSON with request ids |
| **Traces** | where did the time go across services? | OpenTelemetry spans with propagated context |
| **Alerts** | does a human need to act now? | on SLO burn rate, not on every CPU spike |

<div class="callout listen" markdown="1">
Interviewers ask "how would you know?" more than "how would you build it?". A strong close to any design: "I'd alert on the error-budget burn rate for the read endpoint and on queue age for the workers, with dashboards for p99 latency, cache hit rate and replication lag. Traces would show whether a slow request is waiting on the database or on the model."
</div>

## Key Takeaways

- Every remote call gets a timeout; every retry gets exponential back-off, jitter and an idempotent target.
- Circuit breakers fail fast when a dependency is down; bulkheads stop one dependency from exhausting shared pools.
- CAP is about behaviour during partitions; PACELC adds the everyday latency–consistency trade-off. Choose per feature.
- Majority quorums and terms give one leader per term; distributed locks need fencing tokens.
- SLIs, SLOs and error budgets decide what to alert on; metrics, logs and traces explain it.

## Check Yourself

<details class="check" markdown="1"><summary>Why does full jitter reduce load on a recovering service compared with plain exponential back-off?</summary>

With plain back-off, every client that failed at the same moment retries at the same moments (after 100 ms, 200 ms, 400 ms…), producing synchronised spikes. Full jitter picks a random delay in [0, d], spreading the retries evenly over each interval, so the service sees a smooth trickle instead of waves.
</details>

<details class="check" markdown="1"><summary>Why does a 5-node Raft cluster tolerate 2 failures but a 4-node cluster only 1?</summary>

A leader needs a majority: 3 of 5, or 3 of 4. Five nodes can lose two and still form a majority of three; four nodes can lose only one. That is why consensus clusters use odd sizes.
</details>

<details class="check" markdown="1"><summary>A design shows the like counter as strongly consistent across regions. What would you suggest?</summary>

Likes tolerate staleness, so make the counter eventually consistent: count locally per region (or per shard) and merge asynchronously, for example with a CRDT counter or periodic aggregation. Reserve strong consistency for state where a stale read causes real harm, such as balances or inventory.
</details>

## References

| Source | What it covers |
|---|---|
| Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", *USENIX ATC* 2014 | Raft |
| Seth Gilbert and Nancy Lynch, "Brewer's conjecture and the feasibility of consistent, available, partition-tolerant web services", *SIGACT News* 33(2), 2002 | The CAP theorem |
| Daniel Abadi, "Consistency Tradeoffs in Modern Distributed Database System Design", *IEEE Computer* 45(2), 2012 | PACELC |
| [Marc Brooker, "Exponential Backoff And Jitter", AWS Architecture Blog, 2015](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/) | Back-off and jitter strategies compared |
| [Martin Kleppmann, "How to do distributed locking", 2016](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html) | Fencing tokens |
| Jeffrey Dean and Luiz André Barroso, "The Tail at Scale", *Communications of the ACM* 56(2), 2013 | Hedged requests and tail latency |
| Betsy Beyer et al., *Site Reliability Engineering* (O'Reilly, 2016), ch. 4 and 6 | SLOs, error budgets and monitoring |

**Next:** [The Classic Designs Casebook →](31_classic_designs.md)
