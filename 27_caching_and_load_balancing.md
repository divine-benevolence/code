---
title: "Load Balancing, Caching & CDNs"
description: "L4 and L7 load balancing and its algorithms; cache-aside, read-through, write-through and write-behind; invalidation and the delete-after-write rule; thundering herds and hot keys; consistent hashing with virtual nodes (with a live lab); and CDNs at the edge."
related:
  - { id: dp-proxy, why: "Caching proxies and the Proxy pattern, the in-process version of the same idea." }
  - { id: chips-cache, why: "Hardware caches: the same hit-rate and eviction ideas one level down." }
  - { id: dp-dist, why: "Distributed patterns that build on these components." }
---

# Load Balancing, Caching & CDNs

> **The one-sentence version:** a load balancer spreads requests over identical stateless servers; a cache keeps hot answers close to whoever asks; a CDN is a cache next to the user. The hard parts are deciding how a cached copy goes stale, what happens when many requests miss at once, and how keys move when you add a cache node.

**Reach for it when the problem says:**

<ul class="cues">
<li>read-heavy, hot items, low latency</li>
<li>p99 latency target</li>
<li>celebrity / viral content</li>
<li>global users, static assets, video</li>
<li>add or remove cache servers without a storm</li>
</ul>

## Load balancing

| Layer | Sees | Can do | Examples |
|---|---|---|---|
| **L4** (transport) | IPs and ports | fast connection-level balancing, TLS passthrough | AWS NLB, IPVS, Maglev |
| **L7** (application) | HTTP paths, headers, cookies | route by path, retries, auth, rate limits, canaries | Envoy, NGINX, AWS ALB |

| Algorithm | Good for | Caveat |
|---|---|---|
| Round robin / weighted | identical, short requests | ignores current load |
| Least connections / least outstanding requests | variable request cost (LLM calls!) | needs live counts |
| Power of two choices | large fleets | pick 2 at random, send to the less loaded: nearly as good as global least-load |
| Consistent hashing on a key | cache affinity, sticky sessions | hot keys still land on one server |

Health checks remove dead instances; connection draining lets in-flight requests finish during deploys.

## Caching patterns

| Pattern | Read | Write | Use when |
|---|---|---|---|
| **Cache-aside** (lazy) | app checks cache, on miss reads DB and fills | app writes DB, then **deletes** the key | the default; tolerant of cache failure |
| **Read-through** | the cache library loads on miss | — | same as cache-aside, logic inside the cache client |
| **Write-through** | — | write cache and DB synchronously | reads must see fresh data; writes are not latency-critical |
| **Write-behind** (write-back) | — | write cache, flush to DB asynchronously | write-heavy, can tolerate loss on cache failure |
| **Refresh-ahead** | refresh popular keys before expiry | — | predictable hot keys |

<div class="trace" data-trace="writePath"></div>

The write path above shows why the default is *update the database, then delete the cache key*. Deleting is idempotent; setting the new value can race with another writer and leave the older value cached. The remaining race, a slow reader refilling a stale value after the delete, is closed by short TTLs, versioned values or a delayed second delete.

## When many requests miss at once

| Problem | Cause | Fixes |
|---|---|---|
| **Thundering herd / cache stampede** | a hot key expires; thousands of requests miss together and hit the DB | request coalescing (one loader, others wait), a lock per key, early probabilistic refresh, stale-while-revalidate |
| **Synchronised expiry** | many keys set at once with the same TTL | add jitter to TTLs |
| **Hot key** | one key (a celebrity) gets more traffic than one cache node can serve | replicate the key on several nodes (key#1…key#k), a local in-process cache, CDN for public content |
| **Cold start** | an empty cache after a deploy or failure | warm from logs, ramp traffic gradually |
| **Cache penetration** | requests for keys that do not exist bypass the cache every time | cache negative results briefly, a Bloom filter in front |

## Consistent hashing

With `hash(key) mod N`, adding one server remaps almost every key, and the cache is effectively flushed. A **hash ring** places servers and keys on a circle; each key belongs to the next server clockwise. Adding a server moves only the keys between it and its predecessor, about 1/N of them. **Virtual nodes** (many points per server) even out the load.

<div class="lab" data-lab="ring"></div>

```python
import bisect, hashlib

def h(s): return int(hashlib.md5(s.encode()).hexdigest()[:12], 16)

class Ring:
    def __init__(self, servers, vnodes=100):
        self.points = sorted((h(f"{s}#{i}"), s) for s in servers for i in range(vnodes))
        self.keys = [p for p, _ in self.points]
    def owner(self, key):
        i = bisect.bisect(self.keys, h(key)) % len(self.keys)   # next point clockwise
        return self.points[i][1]

keys = [f"user:{i}" for i in range(20000)]
for vn in (1, 100):
    a, b = Ring(["s1", "s2", "s3", "s4"], vn), Ring(["s1", "s2", "s3", "s4", "s5"], vn)
    moved = sum(a.owner(k) != b.owner(k) for k in keys) / len(keys)
    load = [sum(b.owner(k) == s for k in keys) / len(keys) for s in ("s1", "s2", "s3", "s4", "s5")]
    print(f"vnodes={vn:<3} moved {moved:.0%}  load after adding s5: " + " ".join(f"{x:.0%}" for x in load))
mod_moved = sum(h(k) % 4 != h(k) % 5 for k in keys) / len(keys)
print(f"hash mod N: moved {mod_moved:.0%}")
```

```text
vnodes=1   moved 3%  load after adding s5: 30% 27% 26% 14% 3%
vnodes=100 moved 17%  load after adding s5: 21% 19% 22% 21% 17%
hash mod N: moved 80%
```

With one point per server, the arcs are uneven: the new server s5 happened to land on a small arc, so it took only 3 % of the keys and the others stayed unbalanced. With 100 virtual nodes it takes close to its fair share of a fifth (17 % here), the load evens out, and `mod N` would have moved 80 % of all keys.

## CDNs

A CDN caches content at edge locations near users. It serves static assets (images, video segments, JS) and, increasingly, cached API responses and edge compute. Key decisions: **pull** (the edge fetches from the origin on a miss, the default) or **push** (you upload ahead of time, for large planned releases); cache keys and TTLs set via `Cache-Control`; and invalidation by versioned URLs (`app.3f9a.js`) rather than purges.

<div class="callout listen" markdown="1">
Interviewers want the **hit rate** and its effect stated as numbers: "With a 95 % hit rate the database sees one read in twenty, so 150,000 reads per second becomes 7,500, which a primary plus two replicas can handle." A cache without a hit-rate estimate is decoration.
</div>

<div class="callout pitfall" markdown="1">
**Caching without an invalidation story.** For every cache you add, say how entries become stale, how long staleness is acceptable, and what clears them: TTL, delete-on-write, versioned keys or events.
</div>

## Key Takeaways

- L4 balances connections; L7 routes requests. Least-outstanding-requests or power-of-two-choices suits variable-cost work.
- Cache-aside with delete-after-write is the default; add TTLs with jitter.
- Plan for stampedes (coalescing, stale-while-revalidate), hot keys (replication, local caches) and penetration (negative caching, Bloom filters).
- Consistent hashing with virtual nodes moves about 1/N of keys on a resize; `mod N` moves almost all of them.
- CDNs cache at the edge; invalidate with versioned URLs.

## Check Yourself

<details class="check" markdown="1"><summary>Why does the write path delete the cache key instead of updating it with the new value?</summary>

Two concurrent writers can apply their database updates in one order and their cache updates in the other, leaving the older value cached indefinitely. A delete is idempotent: whatever the order, the next reader refills from the database's current value.
</details>

<details class="check" markdown="1"><summary>A celebrity's profile key gets 500,000 reads per second; one cache node handles 100,000. What do you do?</summary>

Replicate the hot key: store it under k suffixed keys (`profile:42#0…#9`) on different nodes and have readers pick a random suffix. Add a short-TTL in-process cache on app servers for the hottest keys, and serve public parts from the CDN. Detect hot keys automatically from request sampling.
</details>

<details class="check" markdown="1"><summary>Why do virtual nodes improve load balance on a hash ring?</summary>

With one point per server, the arc each server owns is random and can be very uneven. With many points per server, each server owns many small arcs, and the sum of many random arcs concentrates around 1/N. It also spreads a departing server's keys over all the others instead of dumping them on one neighbour.
</details>

## References

| Source | What it covers |
|---|---|
| David Karger et al., "Consistent hashing and random trees", *STOC* 1997 | Consistent hashing |
| Michael Mitzenmacher, "The power of two choices in randomized load balancing", *IEEE TPDS* 12(10), 2001 | Power-of-two-choices load balancing |
| Rajesh Nishtala et al., "Scaling Memcache at Facebook", *NSDI* 2013 | Leases against stampedes and stale sets, regional pools, hot keys |
| Daniel E. Eisenbud et al., "Maglev: A Fast and Reliable Software Network Load Balancer", *NSDI* 2016 | Google's L4 load balancer |
| [MDN: HTTP caching and Cache-Control](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching) | Browser and CDN caching semantics |

**Next:** [Storage, Replication & Sharding →](28_data_storage_and_sharding.md)
