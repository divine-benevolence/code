---
title: "Storage, Replication & Sharding"
description: "Single-leader, multi-leader and leaderless replication; synchronous versus asynchronous acknowledgement and what a failover can lose; quorums (R + W > N) with a live lab; partitioning by range or hash; hot partitions and key salting; secondary indexes; B-trees versus LSM trees; and isolation levels."
related:
  - { id: dp-dist, why: "Distributed patterns built on these primitives: saga, outbox, CQRS, event sourcing." }
  - { id: swe-data, why: "Data engineering basics: batch and stream pipelines that feed these stores." }
---

# Storage, Replication & Sharding

> **The one-sentence version:** replicate for availability and read throughput, partition (shard) when one machine cannot hold the data or absorb the writes. Each choice has one question you must answer out loud: for replication, *what can a failover lose*; for sharding, *which key, and what happens to the hottest one*.

**Reach for it when the problem says:**

<ul class="cues">
<li>too much data for one machine</li>
<li>too many writes for one primary</li>
<li>high availability, failover</li>
<li>read replicas, replication lag</li>
<li>multi-region</li>
<li>hot partition, celebrity, skew</li>
</ul>

## Replication

<div class="trace" data-trace="replication"></div>

| Scheme | Writes go to | Strength | Weakness | Examples |
|---|---|---|---|---|
| **Single leader** | one primary; followers replay its log | simple, no write conflicts | failover is delicate; one write bottleneck | PostgreSQL, MySQL, most managed SQL |
| **Multi-leader** | several leaders (often one per region) | local writes in every region | write conflicts need resolution (last-write-wins, CRDTs) | multi-region active-active setups |
| **Leaderless** | any N replicas, with read and write quorums | no failover; tolerates slow nodes | weaker consistency; read repair, anti-entropy | Dynamo-style stores, Cassandra |

**Synchronous** replication acknowledges a write only after a follower has it, so a failover loses nothing, but every write pays a round trip and a dead follower can block writes. **Asynchronous** replication acknowledges immediately, so it is fast, but a crash can lose acknowledged writes. Most production systems run **semi-synchronous**: one synchronous follower, the rest asynchronous.

## Quorums

With N replicas, a write waits for W acknowledgements and a read queries R replicas. If **R + W > N**, every read set overlaps every write set in at least one replica, so a read can see the latest write (given version numbers to tell which copy is newest). Move the sliders and watch the overlap.

<div class="lab" data-lab="quorum"></div>

| Setting (N = 3) | Behaviour |
|---|---|
| W = 3, R = 1 | fast reads, writes fail if any replica is down |
| W = 2, R = 2 | the balanced default; tolerates one failure for both |
| W = 1, R = 1 | fastest, but reads can miss the latest write |
| W = 1, R = 3 | fast writes, slow reads that need every replica |

## Partitioning (sharding)

| Strategy | How | Good for | Problem |
|---|---|---|---|
| **Range** | key ranges per shard (A–F, G–M…) | range scans, time-ordered data | hot ranges (all of today's writes hit one shard) |
| **Hash** | `hash(key)` → shard | even spread of writes | range scans hit every shard |
| **Consistent hash** | hash ring with virtual nodes | adding nodes moves ~1/N of data | same as hash for scans |
| **Directory** | a lookup service maps key → shard | flexible moves, tenants | the directory is a dependency |

Choose the **shard key** from the dominant access pattern: the key that most queries filter on, with high cardinality and even traffic. `user_id` for user data; `(chat_id)` for messages; never a timestamp alone for write-heavy tables.

```python
import hashlib
from collections import Counter

def shard(key, n=8): return int(hashlib.md5(str(key).encode()).hexdigest(), 16) % n

# 1,000 normal users post 10 times each; one celebrity's comment thread gets 20,000 writes
writes = [f"post:{u}" for u in range(1000) for _ in range(10)] + ["post:celeb"] * 20000
load = Counter(shard(k) for k in writes)
print("plain key   max/avg:", round(max(load.values()) / (len(writes) / 8), 2))

# salting: spread the hot key over 8 sub-keys; readers fan out to all 8 and merge
salted = [k if k != "post:celeb" else f"{k}#{i % 8}" for i, k in enumerate(writes)]
load = Counter(shard(k) for k in salted)
print("salted key  max/avg:", round(max(load.values()) / (len(writes) / 8), 2))
```

```text
plain key   max/avg: 5.62
salted key  max/avg: 1.7
```

<div class="callout tip" markdown="1">
**Salting trades read cost for write spread.** The hot key's writes now land on eight shards, but reading it means querying all eight and merging. Apply it only to keys you have detected as hot, and say so.
</div>

## Secondary indexes on sharded data

A **local** index lives on each shard and covers that shard's rows: writes stay local, but a query by the indexed field must ask every shard (scatter-gather). A **global** index is itself partitioned by the indexed field: queries hit one index shard, but a write may update an index on another machine, usually asynchronously.

## Storage engines and isolation

| Engine | Writes | Reads | Used by |
|---|---|---|---|
| **B-tree** | update pages in place (plus a write-ahead log) | predictable, good for point and range reads | PostgreSQL, MySQL InnoDB |
| **LSM tree** | append to a memtable, flush sorted files, compact in the background | may check several files (Bloom filters help) | RocksDB, Cassandra, Bigtable |

| Isolation level | Prevents | Still allows |
|---|---|---|
| Read committed | dirty reads and writes | non-repeatable reads, lost updates |
| Snapshot isolation (repeatable read) | non-repeatable reads | write skew |
| Serializable | all anomalies | — (costs throughput) |

<div class="callout listen" markdown="1">
Answer "SQL or NoSQL?" with access patterns, not fashion: "Orders need multi-row transactions and ad-hoc reporting, so Postgres, sharded by customer id when we outgrow one primary. The click stream is append-only and queried by (url, day), so a wide-column store partitioned by url."
</div>

<div class="callout pitfall" markdown="1">
**Reading your own write from a lagging replica.** A user updates their profile and the next page, served by a follower, shows the old one. Read from the leader for a short time after a user's write, or carry a session token with the last write's log position and wait for a replica that has caught up.
</div>

## Key Takeaways

- Single-leader replication is the default; know what asynchronous replication can lose at failover.
- R + W > N makes read and write quorums overlap; W = R = 2 of 3 tolerates one failure.
- Shard by the key that most queries filter on; hash for even writes, range for scans.
- Detect hot keys and salt them; accept that reads must then fan out.
- Local indexes make reads scatter; global indexes make writes cross shards.

## Check Yourself

<details class="check" markdown="1"><summary>Why is a timestamp a bad shard key for a write-heavy events table, and what is better?</summary>

All current writes share nearly the same timestamp range, so they all hit the shard that owns "now": one hot shard, the rest idle. Use a composite key such as `(hash(source_id), timestamp)`, which spreads writes while keeping each source's events ordered and range-scannable.
</details>

<details class="check" markdown="1"><summary>With N = 5, which (R, W) pairs guarantee overlap, and which one would you choose for a read-heavy store?</summary>

Any pair with R + W ≥ 6, such as (1, 5), (2, 4), (3, 3), (4, 2), (5, 1). For a read-heavy store, (2, 4) or (1, 5) makes reads cheap, but (1, 5) blocks writes whenever any replica is down, so (2, 4) is the safer choice.
</details>

<details class="check" markdown="1"><summary>What is write skew, and which isolation level prevents it?</summary>

Two transactions each read an overlapping set of rows, make decisions based on what they read, and write to different rows. Under snapshot isolation neither sees the other's write, so together they break an invariant, for example two doctors both going off call when at least one must remain. Serializable isolation, or an explicit lock (`SELECT … FOR UPDATE`) on the rows read, prevents it.
</details>

## References

| Source | What it covers |
|---|---|
| Martin Kleppmann, *Designing Data-Intensive Applications* (O'Reilly, 2017), ch. 5–7 | Replication, partitioning, transactions |
| Giuseppe DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store", *SOSP* 2007 | Leaderless replication, quorums, consistent hashing |
| Patrick O'Neil et al., "The log-structured merge-tree (LSM-tree)", *Acta Informatica* 33(4), 1996 | LSM trees |
| Hal Berenson et al., "A Critique of ANSI SQL Isolation Levels", *SIGMOD* 1995 | Snapshot isolation and its anomalies |

**Next:** [Queues, Streams & Rate Limiting →](29_async_queues_and_rate_limits.md)
