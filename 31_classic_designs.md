---
title: "The Classic Designs Casebook"
description: "Ten designs that come up again and again, each as requirements, numbers, the core design, the deep dive interviewers push on, and the traps: URL shortener, news feed, chat, notifications, typeahead, web crawler, ride hailing, video streaming, a distributed key-value store and a payment system."
related:
  - { id: swe-mlsd, why: "System design from the Software Engineering guide, with an ML-systems slant." }
  - { id: dp-dist, why: "The distributed patterns these designs use: saga, outbox, CQRS, event sourcing." }
---

# The Classic Designs Casebook

> **The one-sentence version:** most system-design questions are one of about ten designs, and each has one deep dive that separates a good answer from a great one: ID generation for the shortener, fan-out for the feed, connection state for chat, the trie for typeahead, politeness for the crawler, the geo-index for ride hailing, idempotency for payments.

**Use this chapter when:**

<ul class="cues">
<li>you know the building blocks but not how they combine</li>
<li>you want the deep dive for a named design</li>
<li>you have a week and need ten designs in your head</li>
</ul>

## URL shortener

**Numbers.** 100 M new links a month ≈ 40 writes/s; 100:1 reads ≈ 4,000 reads/s, more at peak. Five years ≈ 6 B links × ~500 B ≈ 3 TB.

<div class="trace" data-trace="shortener"></div>

**Deep dive: generating codes.** Options: hash the URL and truncate (collisions to handle, and the same URL always maps to the same code), a random code with a uniqueness check, or a **counter in base 62** with ID blocks leased to each server (no coordination per request; codes are guessable unless you shuffle the bits). Seven base-62 characters give 62⁷ ≈ 3.5·10¹² codes.

```python
import string
ALPHABET = string.digits + string.ascii_lowercase + string.ascii_uppercase   # 62 symbols

def b62(n):
    s = ""
    while True:
        n, r = divmod(n, 62); s = ALPHABET[r] + s
        if n == 0: return s

def unb62(s):
    n = 0
    for ch in s: n = n * 62 + ALPHABET.index(ch)
    return n

class IdBlocks:                              # each API server leases 10,000 ids at a time
    def __init__(self): self.next_block = 125_000_000
    def lease(self, size=10_000):
        start = self.next_block; self.next_block += size
        return iter(range(start, start + size))

ids = IdBlocks(); server_a, server_b = ids.lease(), ids.lease()
codes = [b62(next(server_a)) for _ in range(3)] + [b62(next(server_b))]
print(codes, unb62(codes[0]), f"{62 ** 7:.2e}")
```

```text
['8sud2', '8sud3', '8sud4', '8swOk'] 125000000 3.52e+12
```

**Traps.** 301 versus 302 (a 301 is cached by browsers, so you lose click analytics); custom aliases need a uniqueness check; expired links; abuse (malware links) needs scanning.

## News feed

**Numbers.** 300 M daily users, 2 posts a day each, 50 feed loads a day each: ≈ 7,000 posts/s and ≈ 170,000 feed reads/s.

<div class="trace" data-trace="feedFanout"></div>

**Deep dive: fan-out.** Push (fan-out on write) makes reads one list fetch but costs a write per follower; pull (fan-out on read) is cheap to write and expensive to read. The answer is **hybrid**: push for normal accounts, pull for accounts above a follower threshold, merged at read time. Then ranking: candidate posts → a ranking model → the page ([chapter 32](32_ml_system_design.md)).

## Chat (one-to-one and groups)

**Core.** Clients hold a **WebSocket** to a gateway; a session service maps user → gateway. A message is written to the store (partitioned by `chat_id`, ordered by a per-chat sequence number), then routed to the recipients' gateways, or to push notifications if they are offline.

**Deep dives.** Ordering (a per-chat sequence from the partition leader, not client clocks); delivery and read receipts as small acknowledgements; idempotent sends with client message ids; large groups (fan-out on read past a size threshold); end-to-end encryption means the server stores ciphertext only.

## Notification system

**Core.** Producers publish events → a notification service applies user preferences, de-duplication and rate limits → per-channel queues (push, SMS, email) → workers call providers (APNs, FCM, SMS gateways) with retries → delivery logs.

**Deep dives.** Idempotency keys so retries do not double-notify; per-user rate limits and quiet hours; templates and localisation; a dead-letter queue per provider; priority lanes so a password reset never waits behind marketing.

## Typeahead / autocomplete

**Core.** Offline: aggregate query logs into (prefix → top-k completions), rebuilt periodically. Online: serve from a **trie** or a prefix → list map held in memory and sharded by prefix, with a CDN or browser cache for the shortest prefixes.

**Deep dives.** Storing the top-k list at each trie node makes lookup O(prefix length); freshness for trending queries (a small real-time layer merged with the batch one); personalisation as a re-rank on top; latency budget under ~100 ms, so debounce on the client.

## Web crawler

**Core.** A URL frontier (priority queues per host) → fetchers (async I/O) → parse → extract links → de-duplicate (a seen-URL set; content fingerprints for near-duplicates) → back to the frontier; pages go to object storage.

**Deep dives.** **Politeness**: one connection per host, robots.txt, crawl-delay, implemented as per-host queues with next-allowed-time. URL normalisation; traps (infinite calendars); a Bloom filter for the seen set at billions of URLs; recrawl scheduling by change rate. [Chapter 24](24_concurrency.md) has the in-process version.

## Ride hailing (geo matching)

**Core.** Drivers send locations every few seconds → a location service keeps the latest position in memory, indexed by **geohash** or **S2/H3 cell** → a rider request queries nearby cells → a matching service offers the ride to the best driver, with a timeout and a fallback to the next.

**Deep dives.** Write volume (1 M drivers × an update every 4 s = 250,000 writes/s, kept in memory and not in a database); querying a cell plus its neighbours; consistency of a driver being matched twice (a lock or compare-and-set on driver state); surge pricing per cell.

## Video streaming

**Core.** Upload → object storage → a transcoding pipeline (a DAG of jobs on a queue) → many renditions (resolutions and bitrates), cut into segments → CDN. Players use **adaptive bitrate** (HLS/DASH) and switch renditions per segment based on bandwidth.

**Deep dives.** Resumable chunked uploads; transcoding cost and parallelism (segment-level jobs); CDN hit rate and pre-positioning popular content; view counting as an approximate, eventually consistent counter.

## Distributed key-value store

**Core.** Consistent hashing with virtual nodes for partitioning, N replicas per key, tunable R and W quorums, versioning (vector clocks or last-write-wins), hinted handoff for temporary failures, Merkle trees for anti-entropy, gossip for membership. This is Dynamo; [chapter 28](28_data_storage_and_sharding.md) has the quorum lab.

## Payment system

**Core.** An API accepts a payment intent with an **idempotency key** → a ledger service writes double-entry records in a transaction → a payment-service-provider call → webhooks update state → reconciliation jobs compare the ledger with the provider's reports daily.

**Deep dives.** Exactly-once *effects* (idempotency keys at every hop); a state machine for payment status; the outbox pattern for events; never floats for money (integer minor units); audit trails; reconciliation as the safety net for everything else.

| Design | The deep dive that matters | The number to compute |
|---|---|---|
| URL shortener | ID generation, cache for reads | reads/s, code length |
| News feed | push vs pull vs hybrid fan-out | follower distribution, writes per post |
| Chat | connection state, ordering, offline delivery | concurrent connections per gateway |
| Notifications | idempotency, preferences, rate limits | messages/s per channel |
| Typeahead | top-k per trie node, freshness | QPS at 1–2 characters |
| Web crawler | politeness, de-duplication | pages/s, seen-set size |
| Ride hailing | geo-index, double matching | location writes/s |
| Video | transcoding pipeline, ABR, CDN | storage per minute × renditions |
| KV store | partitioning, quorums, conflict resolution | replicas, R/W |
| Payments | idempotency, ledger, reconciliation | — correctness over scale |

<div class="callout say" markdown="1">
"For the feed, the deep dive I'd pick is fan-out, because the follower distribution is extremely skewed. Pushing to 300 followers is cheap, but pushing a celebrity's post to 40 million timelines is a write storm. So I'll push for accounts under about 10,000 followers and pull for the rest at read time."
</div>

## Key Takeaways

- Each classic design has a signature deep dive; lead with it.
- Shortener: base-62 IDs from leased blocks, cache the read path, 302 for analytics.
- Feed: hybrid fan-out by follower count, then ranking.
- Chat: WebSockets, per-chat sequence numbers, idempotent sends.
- Payments: idempotency keys, a double-entry ledger and reconciliation.

## Check Yourself

<details class="check" markdown="1"><summary>Why might a URL shortener avoid sequential IDs, and how can it keep the benefits?</summary>

Sequential codes are guessable, which lets anyone enumerate every link. Keep the counter for collision-free generation, but pass it through a reversible bit permutation or a block cipher with a secret key before base-62 encoding, so codes look random but stay unique.
</details>

<details class="check" markdown="1"><summary>In ride hailing, how do you avoid offering the same driver to two riders at once?</summary>

Make the driver's state change atomic: a compare-and-set from `available` to `offered` on the driver's record (or a short lease lock), held only by the matching request that won it. The losing request picks the next candidate. The offer has a timeout that returns the driver to `available`.
</details>

<details class="check" markdown="1"><summary>Why do payment systems store money as integers?</summary>

Binary floating point cannot represent most decimal fractions exactly (0.1 + 0.2 ≠ 0.3), so sums drift and reconciliation fails. Store integer minor units (cents) with a currency code, or use a decimal type with explicit rounding rules.
</details>

## References

| Source | What it covers |
|---|---|
| Alex Xu, *System Design Interview*, vols. 1–2 (2020, 2022) | Worked versions of most designs in this chapter |
| Giuseppe DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store", *SOSP* 2007 | The distributed key-value store |
| [Uber Engineering, "H3: Uber's Hexagonal Hierarchical Spatial Index"](https://www.uber.com/blog/h3/) | Geo-indexing for ride hailing |
| [Apple, HTTP Live Streaming documentation](https://developer.apple.com/streaming/) | Adaptive bitrate streaming |
| [RFC 6455, The WebSocket Protocol](https://www.rfc-editor.org/rfc/rfc6455) | Persistent connections for chat |
| Martin Kleppmann, *Designing Data-Intensive Applications* (O'Reilly, 2017) | The theory under every design here |

**Next:** [ML System Design →](32_ml_system_design.md)
