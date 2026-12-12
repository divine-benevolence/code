---
title: "The System Design Framework"
description: "A 45-minute plan for any system-design round: requirements (functional and non-functional), estimates, API and data model, a simple high-level design, deep dives on the bottleneck, and failure modes. What changes at senior and staff levels, and the vocabulary that signals experience."
related:
  - { id: swe-arch, why: "Layers, boundaries and architectural styles, the background behind every box you draw." }
  - { id: swe-api, why: "Designing HTTP APIs people can depend on: resources, idempotency, pagination, versioning." }
  - { id: dp-dist, why: "Distributed-system design patterns (sharding, saga, CQRS, outbox) in depth." }
---

# The System Design Framework

> **The one-sentence version:** a system-design round is a conversation you are expected to lead. Agree on what to build and how big it is, draw the simplest design that works, then spend most of the time on the one or two places it will break, with numbers.

**Reach for this chapter when:**

<ul class="cues">
<li>"Design X" with no further detail</li>
<li>you tend to draw boxes for 40 minutes</li>
<li>you are not sure what "senior" looks like in a design round</li>
<li>the interviewer keeps asking "what happens when…"</li>
</ul>

## The 45-minute plan

| Phase | Minutes | Output | Common mistake |
|---|---|---|---|
| **1. Requirements** | 5 | 3–5 functional requirements, 3–5 non-functional ones (scale, latency, availability, consistency), explicit non-goals | Designing for features nobody asked for |
| **2. Estimates** | 3–5 | QPS (average and peak), storage per year, bandwidth, read:write ratio | Skipping it, then being unable to justify a cache or a shard |
| **3. API and data model** | 5 | Endpoints with request and response shapes; entities, keys and the main access patterns | Choosing a database before knowing the access patterns |
| **4. High-level design** | 10 | Client → load balancer → stateless services → storage, plus caches and queues only where step 2 demands them | Drawing every box you know |
| **5. Deep dives** | 15 | The bottleneck and the hard parts: hot keys, fan-out, consistency, failure handling | Staying shallow everywhere |
| **6. Wrap-up** | 2–3 | Failure modes, monitoring, what you would do next | Running out of time mid-sentence |

<div class="trace" data-trace="readPath"></div>

The read path above is the skeleton of most designs: a stateless tier behind a load balancer, a shared cache in front of the source of truth. Step through it and note how each component earns its place. The cache exists because reads are 100× writes; the app tier is stateless so the load balancer can send any request anywhere.

## Phase 1: requirements that drive the design

Functional requirements say **what** the system does. Non-functional requirements decide **how** it is built, so ask for them explicitly:

| Ask about | Why it changes the design |
|---|---|
| Users, requests per second, growth | sizes every tier ([chapter 26](26_back_of_the_envelope.md)) |
| Read : write ratio | caches and replicas for reads; queues and partitioning for writes |
| Latency target (p50, p99) | what can be synchronous; whether a CDN or edge cache is needed |
| Consistency | can a user see stale data? Money and inventory: no. Likes and feeds: yes |
| Availability target | 99.9 % is 8.8 hours of downtime a year, 99.99 % is 53 minutes |
| Durability | can we lose the last second of writes? |
| Geography | one region or many; data residency |

## Phase 3: API and data model

Write the two or three endpoints that matter, with their shapes, then the data model **from the access patterns**:

```text
POST /v1/urls            {long_url, custom_alias?, ttl?}  → 201 {short_code}
GET  /{short_code}                                        → 301 Location: long_url
GET  /v1/urls/{code}/stats?from=&to=                      → {clicks_by_day: [...]}

urls(code PK, long_url, owner_id, created_at, expires_at)     -- point lookups by code
clicks(code, day, count) PRIMARY KEY (code, day)              -- range scans per code
```

| Access pattern | Fits | Examples |
|---|---|---|
| Joins, transactions, flexible queries | relational | PostgreSQL, MySQL |
| Huge volume of key → value or key → wide row, simple lookups | key-value / wide-column | DynamoDB, Cassandra, Bigtable |
| Documents with nested fields, evolving schema | document | MongoDB |
| Full-text search, faceting | search index | Elasticsearch, OpenSearch |
| Time-ordered metrics | time-series | Prometheus, InfluxDB |
| Nearest neighbours over embeddings | vector index | FAISS, pgvector, dedicated vector databases |
| Large files and blobs | object storage | S3, GCS |

## Phase 5: deep dives

Pick the deep dives yourself, and say why: "The interesting parts are the hot-key problem for celebrity posts and the fan-out cost. Let me start with fan-out." Good deep dives come with numbers, alternatives and a decision. The building-block chapters supply the material:

<div class="cards">
<a class="card c3" href="27_caching_and_load_balancing.html"><span class="k">27</span><h4>Caching & load balancing</h4><p>Cache-aside, invalidation, hot keys, consistent hashing, CDNs.</p></a>
<a class="card c3" href="28_data_storage_and_sharding.html"><span class="k">28</span><h4>Storage & sharding</h4><p>Replication, quorums, partitioning, secondary indexes.</p></a>
<a class="card c3" href="29_async_queues_and_rate_limits.html"><span class="k">29</span><h4>Queues & rate limits</h4><p>Async work, fan-out, exactly-once effects, token buckets.</p></a>
<a class="card c3" href="30_reliability_and_consistency.html"><span class="k">30</span><h4>Reliability & consensus</h4><p>Retries, timeouts, leader election, consistency models, observability.</p></a>
</div>

<div class="callout listen" markdown="1">
**What changes with level.** A mid-level candidate produces a working design and answers the questions asked. A senior candidate drives: they pick the deep dives, quantify them and name trade-offs unprompted. A staff candidate also covers operations and evolution (migrations, multi-region, cost, team boundaries) and says which complexity to *defer*. The same diagram can score very differently depending on who led the conversation.
</div>

<div class="callout say" markdown="1">
"Before I add anything: the simplest design is a stateless service in front of one Postgres instance. With 1,200 writes per second and about 100,000 reads per second at peak, Postgres takes the writes, but not the reads. So the first addition is a cache, sized for the hot set. Let me estimate that."
</div>

<div class="callout pitfall" markdown="1">
**Buzzword architecture.** Kafka, Kubernetes, microservices and a service mesh in the first diagram, with no number that requires them, reads as pattern-matching. Every component should answer a requirement or an estimate you have already stated.
</div>

## Phase 6: failure modes and wrap-up

Walk the diagram box by box and say what happens when it fails: a dead app server (the load balancer health-checks it out), a cache flush (thundering herd on the database: request coalescing, staggered TTLs), a database primary failure (failover, and the replication lag you may lose), a full queue (back-pressure, dead-letter queue). Then name the metrics you would alert on: latency p99, error rate, saturation, queue depth.

## Key Takeaways

- Requirements → estimates → API and data model → simple design → deep dives → failure modes.
- Non-functional requirements (scale, latency, consistency, availability) decide the architecture; ask for them.
- Derive the data model from access patterns, then choose the store.
- Every component must be justified by a requirement or a number.
- Lead the conversation: pick the deep dives, quantify them, name the trade-off and decide.

## Check Yourself

<details class="check" markdown="1"><summary>An interviewer says "Design Instagram". What are your first three questions?</summary>

Which features are in scope (upload, feed, follow, likes, comments, stories?); how many users and what read and write rates (daily actives, posts per day, feed views per day); and what latency and consistency matter (feed p99, whether a new post must appear in followers' feeds immediately). Then state the non-goals.
</details>

<details class="check" markdown="1"><summary>Why should the app tier be stateless?</summary>

So any instance can serve any request: the load balancer can route freely, instances can be added or replaced at will, and a crash loses no user state. Sessions and state live in a shared store (cache or database) or in signed tokens.
</details>

<details class="check" markdown="1"><summary>What is the difference between 99.9 % and 99.99 % availability, in downtime per year, and why does it matter for design?</summary>

About 8.8 hours versus 53 minutes. Four nines usually rules out manual failover and single-region designs, and every dependency in the request path must be at least as available, since availabilities of serial dependencies multiply.
</details>

## References

| Source | What it covers |
|---|---|
| Martin Kleppmann, *Designing Data-Intensive Applications* (O'Reilly, 2017) | Storage, replication, partitioning, consistency: the theory behind every deep dive |
| Alex Xu, *System Design Interview – An Insider's Guide*, vols. 1–2 (2020, 2022) | Worked interview designs and a step-by-step framework |
| [Hello Interview, system design in a hurry](https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction) | A delivery framework and level expectations from former interviewers |
| Betsy Beyer et al., *Site Reliability Engineering* (O'Reilly, 2016) | Availability targets, error budgets and monitoring |

**Next:** [Back-of-the-Envelope Estimation →](26_back_of_the_envelope.md)
