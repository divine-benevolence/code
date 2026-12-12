/* Code — the interview guide · iv-plates.js
   Architecture stories (system design traces) and still plates.
   Loaded after iv-figs.js; registers into IVF before it boots. */
(function () {
  'use strict';
  const F = window.IVF, C = window.IVC;
  if (!F || !C) return;
  const story = F.story, P = F.plates;

  /* ══════════════════════════════ stories: system design ══════════════════════════════ */

  /* ch 25 / 27 — a read path through a cache, then a second read that hits */
  story('readPath', {
    title: 'A read, a miss, a fill, a hit — the cache-aside read path', W: 720, H: 300,
    nodes: [
      { id: 'c', kind: 'client', x: 70, y: 150, l: 'browser', w: 104 },
      { id: 'lb', kind: 'lb', x: 230, y: 150, l: 'L7 / round-robin', w: 128 },
      { id: 'app', kind: 'svc', x: 410, y: 150, l: 'app × 3', stack: true, sub: 'stateless' },
      { id: 'ca', kind: 'cache', x: 610, y: 64, l: 'Redis', sub: 'TTL 300 s' },
      { id: 'db', kind: 'db', x: 610, y: 236, l: 'Postgres', sub: 'primary', h: 60 },
    ],
    edges: [{ a: 'c', b: 'lb' }, { a: 'lb', b: 'app' }, { a: 'app', b: 'ca', l: 'GET user:42' }, { a: 'app', b: 'db', l: 'SELECT' }],
    steps: [
      { note: 'The request leaves the browser. Everything to the right is ours to design.', hot: {}, pkts: [{ id: 'r', a: 'c', b: 'lb', t: .15, l: 'GET /u/42', c: 1 }] },
      { note: 'The load balancer picks one of three identical app servers. They hold no session state, so any of them will do.', hot: { 'c>lb': 1 }, pkts: [{ id: 'r', a: 'c', b: 'lb', t: .9, l: 'GET /u/42', c: 1 }] },
      { note: 'The app asks the cache first: GET user:42.', hot: { 'lb>app': 1 }, lit: { app: 'q1' }, pkts: [{ id: 'r', a: 'app', b: 'ca', t: .5, c: 1, l: 'GET' }] },
      { note: 'Miss: the key is not there (cold cache, expired TTL or evicted).', hot: { 'app>ca': 2 }, lit: { ca: 'k2', app: 'q1' }, pkts: [{ id: 'r', a: 'app', b: 'ca', t: .95, c: 2, l: 'miss' }] },
      { note: 'Fall through to the database. This is the slow, expensive hop the cache exists to avoid.', hot: { 'app>db': 4 }, lit: { db: 'k4', app: 'q1' }, pkts: [{ id: 'r', a: 'app', b: 'db', t: .85, c: 4, l: 'SELECT …' }] },
      { note: 'Write the row back into the cache with a TTL (the “aside” in cache-aside: the app, not the cache, does the filling).', hot: { 'app>ca': 3 }, lit: { ca: 'k3', app: 'q1' }, pkts: [{ id: 'r', a: 'app', b: 'ca', t: .8, c: 3, l: 'SET ttl' }] },
      { note: 'Respond. First read: ~1 network hop + 1 cache miss + 1 DB query.', hot: { 'lb>app': 3, 'c>lb': 3 }, pkts: [{ id: 'r', a: 'c', b: 'lb', t: .1, c: 3, l: '200 OK' }] },
      { note: 'A second request for the same user lands on a different app server. It does not matter: the cache is shared.', hot: { 'c>lb': 1, 'lb>app': 1 }, pkts: [{ id: 'r2', a: 'lb', b: 'app', t: .7, c: 1, l: 'GET /u/42' }] },
      { note: 'Hit. The database never sees it. With a 95% hit rate the DB serves 1 read in 20.', hot: { 'app>ca': 3 }, lit: { ca: 'k3', db: 'dim' }, pkts: [{ id: 'r2', a: 'app', b: 'ca', t: .9, c: 3, l: 'hit' }] },
    ],
  });

  /* ch 27 — the write path and the invalidation race */
  story('writePath', {
    title: 'Writes: update the database, then delete the cache key', W: 560, H: 280,
    nodes: [
      { id: 'w', kind: 'svc', x: 120, y: 70, l: 'writer', sub: 'PUT name=Ada' },
      { id: 'r', kind: 'svc', x: 120, y: 210, l: 'reader', sub: 'GET name' },
      { id: 'ca', kind: 'cache', x: 420, y: 70, l: 'cache' },
      { id: 'db', kind: 'db', x: 420, y: 210, l: 'database', h: 60 },
    ],
    edges: [{ a: 'w', b: 'db', l: '1 UPDATE' }, { a: 'w', b: 'ca', l: '2 DEL' }, { a: 'r', b: 'ca' }, { a: 'r', b: 'db' }],
    steps: [
      { note: 'Order matters. The safe default: write the source of truth first, then delete (not update) the cached copy.', hot: {}, subs: { ca: 'name = Ana (old)', db: 'name = Ana' } },
      { note: 'Step 1: UPDATE the row. The database now says Ada.', hot: { 'w>db': 1 }, lit: { db: 'k1' }, subs: { ca: 'name = Ana (old)', db: 'name = Ada' } },
      { note: 'Step 2: DEL the key. The next reader misses and refills from the database.', hot: { 'w>ca': 2 }, lit: { ca: 'k2' }, subs: { ca: '— deleted —', db: 'name = Ada' } },
      { note: 'Reader misses, reads Ada from the DB and fills the cache. Consistent.', hot: { 'r>db': 3, 'r>ca': 3 }, lit: { ca: 'k3' }, subs: { ca: 'name = Ada', db: 'name = Ada' } },
      { note: 'Why delete rather than SET the new value? Two writers racing to SET can leave the older value last. A delete is idempotent.', hot: {}, dimOthers: true, subs: { ca: 'name = Ada', db: 'name = Ada' } },
      { note: 'The remaining race: a slow reader that read Ana before the UPDATE can SET it after the DEL. Fixes: short TTLs, versioned values, or delayed double-delete.', hot: { 'r>ca': 2 }, lit: { r: 'k2', ca: 'k2' }, subs: { ca: 'name = Ana (stale!)', db: 'name = Ada' } },
    ],
  });

  /* ch 28 — leader/follower replication and what async replication can lose */
  story('replication', {
    title: 'Leader–follower replication: who acknowledges, and what a crash can lose', W: 720, H: 300,
    nodes: [
      { id: 'c', kind: 'client', x: 80, y: 150, l: 'client' },
      { id: 'L', kind: 'db', x: 300, y: 150, l: 'leader', h: 64, sub: 'log: 1 2 3' },
      { id: 'f1', kind: 'db', x: 560, y: 60, l: 'follower A', h: 60, sub: 'log: 1 2 3' },
      { id: 'f2', kind: 'db', x: 560, y: 240, l: 'follower B', h: 60, sub: 'log: 1 2' },
    ],
    edges: [{ a: 'c', b: 'L', l: 'write' }, { a: 'L', b: 'f1', l: 'replicate' }, { a: 'L', b: 'f2', l: 'replicate' }],
    steps: [
      { note: 'All writes go to one leader. Followers replay the leader’s log in order; B is one entry behind (replication lag).', hot: {} },
      { note: 'Write #4 arrives at the leader and is appended to its log.', hot: { 'c>L': 1 }, lit: { L: 'k1' }, subs: { L: 'log: 1 2 3 4' }, pkts: [{ id: 'w', a: 'c', b: 'L', t: .9, c: 1, l: '#4' }] },
      { note: 'Asynchronous: the leader acks the client now and ships #4 later. Fast, but #4 lives on one machine for a moment.', hot: { 'c>L': 3 }, lit: { L: 'k1' }, subs: { L: 'log: 1 2 3 4' }, pkts: [{ id: 'w', a: 'c', b: 'L', t: .1, c: 3, l: 'ack' }] },
      { note: 'The leader crashes before shipping #4.', hot: {}, lit: { L: 'k2' }, subs: { L: '✕ down' }, dimOthers: true },
      { note: 'Failover: A has the longest log, so it is promoted. Write #4 is gone, even though the client was told “ok”.', hot: {}, lit: { L: 'dim', f1: 'k3' }, subs: { L: '✕ down', f1: 'leader · log: 1 2 3' } },
      { note: 'Synchronous (or semi-sync) replication fixes this: ack only after at least one follower has #4. You pay a round trip per write.', hot: { 'L>f1': 3, 'c>L': 1 }, lit: { L: 'k1', f1: 'k3' }, subs: { L: 'log: 1 2 3 4', f1: 'log: 1 2 3 4' }, pkts: [{ id: 'w', a: 'L', b: 'f1', t: .8, c: 3, l: '#4' }] },
      { note: 'Reads from a lagging follower (B) can go backwards in time: read-your-writes needs reading from the leader or a session token.', hot: { 'L>f2': 4 }, lit: { f2: 'k4' } },
    ],
  });

  /* ch 29 — a queue absorbs a spike; retries and a dead-letter queue */
  story('queueFanout', {
    title: 'A queue between producers and workers: absorb the spike, retry, dead-letter', W: 740, H: 300,
    nodes: [
      { id: 'api', kind: 'svc', x: 80, y: 150, l: 'API', sub: 'enqueue + 202' },
      { id: 'q', kind: 'queue', x: 290, y: 150, l: 'jobs', w: 140, sub: 'depth 0' },
      { id: 'w1', kind: 'worker', x: 500, y: 60, l: 'worker 1' },
      { id: 'w2', kind: 'worker', x: 500, y: 150, l: 'worker 2' },
      { id: 'w3', kind: 'worker', x: 500, y: 240, l: 'worker 3' },
      { id: 'dlq', kind: 'queue', x: 670, y: 240, l: 'DLQ', w: 96 },
      { id: 'db', kind: 'db', x: 670, y: 90, l: 'store', w: 96, h: 56 },
    ],
    edges: [{ a: 'api', b: 'q', l: 'produce' }, { a: 'q', b: 'w1' }, { a: 'q', b: 'w2' }, { a: 'q', b: 'w3' }, { a: 'w1', b: 'db' }, { a: 'w2', b: 'db' }, { a: 'w3', b: 'dlq', dash: true }],
    steps: [
      { note: 'The API does not do the work. It validates, enqueues a job and returns 202 Accepted with a job id.', hot: { 'api>q': 1 }, pkts: [{ id: 'j', a: 'api', b: 'q', t: .6, c: 1, l: 'job' }] },
      { note: 'A spike: 10× the usual traffic. The queue grows instead of the API falling over. Depth is your autoscaling signal.', hot: { 'api>q': 2 }, lit: { q: 'k4' }, subs: { q: 'depth 48 000' } },
      { note: 'Workers pull at their own pace (back-pressure for free). Each job is processed at least once.', hot: { 'q>w1': 3, 'q>w2': 3, 'q>w3': 3 }, lit: { q: 'q4' }, subs: { q: 'depth 31 000' } },
      { note: 'Worker 1 crashes mid-job. No ack arrived, so after the visibility timeout the job reappears for someone else. That is why handlers must be idempotent.', hot: { 'q>w2': 3 }, lit: { w1: 'k2' }, subs: { q: 'depth 30 999 (+1 redelivered)' } },
      { note: 'Writes use an idempotency key (job id): processing the redelivered job twice updates the store once.', hot: { 'w2>db': 3 }, lit: { db: 'k3' } },
      { note: 'A poison message fails every attempt. After N retries with backoff it goes to the dead-letter queue for a human, instead of blocking the line forever.', hot: { 'w3>dlq': 2 }, lit: { w3: 'q2', dlq: 'k2' } },
    ],
  });

  /* ch 30 — leader election with terms */
  story('election', {
    title: 'Leader election: heartbeats, a timeout, a vote, a higher term', W: 700, H: 300,
    nodes: [
      { id: 'n1', kind: 'svc', x: 350, y: 60, l: 'node 1', sub: 'leader · term 1' },
      { id: 'n2', kind: 'svc', x: 150, y: 230, l: 'node 2', sub: 'follower · term 1' },
      { id: 'n3', kind: 'svc', x: 550, y: 230, l: 'node 3', sub: 'follower · term 1' },
    ],
    edges: [{ a: 'n1', b: 'n2', dir: 0 }, { a: 'n1', b: 'n3', dir: 0 }, { a: 'n2', b: 'n3', dir: 0 }],
    steps: [
      { note: 'Node 1 leads term 1 and sends heartbeats. Followers reset a randomized election timer on every heartbeat.', hot: { 'n1>n2': 3, 'n1>n3': 3 }, lit: { n1: 'k1' } },
      { note: 'Node 1 dies (or is partitioned away). Heartbeats stop.', hot: {}, lit: { n1: 'k2' }, subs: { n1: '✕ unreachable' } },
      { note: 'Node 2’s timer fires first (randomized timeouts make ties rare). It becomes a candidate for term 2 and votes for itself.', hot: {}, lit: { n1: 'dim', n2: 'k4' }, subs: { n1: '✕ unreachable', n2: 'candidate · term 2' } },
      { note: 'It asks node 3 for a vote. Node 3 has not voted in term 2 and node 2’s log is at least as up to date: yes.', hot: { 'n2>n3': 4 }, lit: { n1: 'dim', n2: 'k4' }, subs: { n1: '✕ unreachable', n2: 'candidate · term 2', n3: 'voted 2 · term 2' }, pkts: [{ id: 'v', a: 'n2', b: 'n3', t: .7, c: 4, l: 'vote?' }] },
      { note: '2 of 3 votes is a majority. Node 2 leads term 2. Two leaders in one term are impossible: two majorities of 3 always share a node.', hot: { 'n2>n3': 3 }, lit: { n1: 'dim', n2: 'k1' }, subs: { n1: '✕ unreachable', n2: 'leader · term 2', n3: 'follower · term 2' } },
      { note: 'Node 1 comes back still believing it leads term 1. The first message it sees carries term 2, so it steps down. Terms act as fencing tokens.', hot: { 'n1>n2': 1 }, lit: { n2: 'k1', n1: 'q0' }, subs: { n1: 'follower · term 2', n2: 'leader · term 2', n3: 'follower · term 2' } },
    ],
  });

  /* ch 31 — URL shortener */
  story('shortener', {
    title: 'A URL shortener: the write path makes an ID, the read path is a cache lookup', W: 760, H: 300,
    nodes: [
      { id: 'u', kind: 'client', x: 70, y: 150, l: 'user' },
      { id: 'api', kind: 'svc', x: 240, y: 150, l: 'shortener API', w: 128, stack: true },
      { id: 'id', kind: 'svc', x: 450, y: 50, l: 'ID ranges', kl: 'ID ALLOCATOR', sub: 'blocks of 10 000' },
      { id: 'ca', kind: 'cache', x: 450, y: 250, l: 'hot codes', sub: 'LRU' },
      { id: 'kv', kind: 'db', x: 660, y: 150, l: 'code → URL', kl: 'KV STORE', h: 64, w: 130 },
    ],
    edges: [{ a: 'u', b: 'api' }, { a: 'api', b: 'id' }, { a: 'api', b: 'kv' }, { a: 'api', b: 'ca' }, { a: 'ca', b: 'kv', dash: true }],
    steps: [
      { note: 'Write: POST a long URL. Reads will outnumber writes 100:1, so design the read path first and keep the write path simple.', hot: { 'u>api': 1 }, pkts: [{ id: 'p', a: 'u', b: 'api', t: .7, c: 1, l: 'POST long-url' }] },
      { note: 'Each API server leases a block of IDs (say 10 000) from the allocator, so it mints IDs locally with no coordination per request.', hot: { 'api>id': 5 }, lit: { id: 'k5' }, pkts: [{ id: 'p', a: 'api', b: 'id', t: .6, c: 5, l: 'lease' }] },
      { note: 'ID 125 000 017 in base 62 is “8sV5b” — 7 characters cover 62⁷ ≈ 3.5 × 10¹² links.', hot: {}, lit: { api: 'k5' }, subs: { api: '125000017 → 8sV5b' } },
      { note: 'Store code → URL in a key-value store. No joins, no transactions: a single-key put.', hot: { 'api>kv': 3 }, lit: { kv: 'k3' }, pkts: [{ id: 'p', a: 'api', b: 'kv', t: .8, c: 3, l: 'PUT' }] },
      { note: 'Read: GET /8sV5b. Popular links follow a power law, so a small LRU cache absorbs most reads.', hot: { 'u>api': 1, 'api>ca': 3 }, lit: { ca: 'k3' }, pkts: [{ id: 'g', a: 'api', b: 'ca', t: .8, c: 3, l: 'hit' }] },
      { note: 'Answer 302 (not 301) if you need click analytics: a 301 is cached by the browser and you never see the repeat visits.', hot: { 'u>api': 4 }, pkts: [{ id: 'g', a: 'u', b: 'api', t: .2, c: 4, l: '302 Location' }] },
    ],
  });

  /* ch 31 — news feed fan-out */
  story('feedFanout', {
    title: 'News feed: fan-out on write for most users, pull on read for celebrities', W: 760, H: 320,
    nodes: [
      { id: 'a', kind: 'user', x: 70, y: 90, l: 'Ana posts', sub: '300 followers' },
      { id: 's', kind: 'user', x: 70, y: 240, l: 'star posts', sub: '40 M followers' },
      { id: 'post', kind: 'svc', x: 250, y: 160, l: 'post service' },
      { id: 'fan', kind: 'worker', x: 440, y: 90, l: 'fan-out', stack: true },
      { id: 'tl', kind: 'cache', x: 640, y: 90, l: 'timelines', sub: 'one list per user' },
      { id: 'pd', kind: 'db', x: 440, y: 250, l: 'posts', h: 60 },
      { id: 'rd', kind: 'svc', x: 640, y: 250, l: 'feed read', sub: 'merge at read time' },
    ],
    edges: [{ a: 'a', b: 'post' }, { a: 's', b: 'post' }, { a: 'post', b: 'pd' }, { a: 'post', b: 'fan' }, { a: 'fan', b: 'tl' }, { a: 'tl', b: 'rd' }, { a: 'pd', b: 'rd', dash: true }],
    steps: [
      { note: 'Every post is stored once in the posts table.', hot: { 'a>post': 1, 'post>pd': 1 }, lit: { pd: 'k1' } },
      { note: 'Fan-out on write: push Ana’s post id into each of her 300 followers’ timeline lists. Reads become one list fetch.', hot: { 'post>fan': 3, 'fan>tl': 3 }, lit: { fan: 'k3', tl: 'q3' } },
      { note: 'A celebrity with 40 M followers would mean 40 M writes per post: a write storm, and minutes of delay for the last follower.', hot: { 's>post': 2, 'post>fan': 2 }, lit: { s: 'k2', fan: 'k2' } },
      { note: 'Hybrid: skip fan-out for accounts above a threshold. Store their posts once…', hot: { 's>post': 1, 'post>pd': 1 }, lit: { pd: 'k1' } },
      { note: '…and merge them in at read time: precomputed timeline + recent posts from the few celebrities you follow.', hot: { 'tl>rd': 3, 'pd>rd': 4 }, lit: { rd: 'k3' } },
    ],
  });

  /* ch 32 — a two-stage recommender */
  story('recsys', {
    title: 'Recommendation: retrieve thousands cheaply, rank hundreds carefully', W: 780, H: 320,
    nodes: [
      { id: 'u', kind: 'user', x: 70, y: 160, l: 'user request' },
      { id: 'cg', kind: 'idx', x: 240, y: 80, l: 'two-tower + ANN', kl: 'RETRIEVAL', w: 140, sub: '10⁹ → 10³' },
      { id: 'fs', kind: 'feat', x: 240, y: 250, l: 'feature store', w: 130 },
      { id: 'rk', kind: 'model', x: 450, y: 160, l: 'ranker', sub: '10³ → 10²', w: 118 },
      { id: 'rr', kind: 'svc', x: 630, y: 160, l: 'policy + diversity', kl: 'RE-RANK', w: 140, sub: '10² → 10' },
      { id: 'log', kind: 'queue', x: 630, y: 280, l: 'impressions + clicks', w: 160 },
    ],
    edges: [{ a: 'u', b: 'cg' }, { a: 'cg', b: 'rk' }, { a: 'fs', b: 'rk', l: 'features' }, { a: 'rk', b: 'rr' }, { a: 'rr', b: 'log', dash: true }, { a: 'log', b: 'fs', dash: true, l: 'training data' }],
    steps: [
      { note: 'You cannot score a billion items per request. Stage 1 embeds the user and asks an approximate-nearest-neighbour index for ~1000 candidates in a few ms.', hot: { 'u>cg': 1 }, lit: { cg: 'k1' } },
      { note: 'Stage 2 fetches rich features (user history, item stats, context) for those candidates.', hot: { 'fs>rk': 6 }, lit: { fs: 'k6' } },
      { note: 'A heavier model (gradient-boosted trees or a deep net) predicts P(click), P(watch time) and so on, for each of the 1000.', hot: { 'cg>rk': 1 }, lit: { rk: 'k5' } },
      { note: 'Re-rank: business rules, diversity, freshness and de-duplication pick the final 10.', hot: { 'rk>rr': 3 }, lit: { rr: 'k3' } },
      { note: 'Log what was shown and what was clicked. Today’s impressions are tomorrow’s training labels — and the source of feedback-loop bias.', hot: { 'rr>log': 4, 'log>fs': 4 }, lit: { log: 'k4' } },
    ],
  });

  /* ch 33 — RAG serving */
  story('ragServe', {
    title: 'Serving a RAG chatbot: retrieve, rerank, generate, stream', W: 800, H: 320,
    nodes: [
      { id: 'u', kind: 'user', x: 70, y: 160, l: 'user' },
      { id: 'gw', kind: 'gw', x: 220, y: 160, l: 'auth · quotas', w: 116 },
      { id: 'em', kind: 'model', x: 390, y: 60, l: 'embedder', sub: 'query → 1024-d' },
      { id: 'vdb', kind: 'vec', x: 580, y: 60, l: 'chunks', h: 60, sub: 'HNSW, top-50' },
      { id: 'rr', kind: 'model', x: 580, y: 180, l: 'reranker', sub: 'top-50 → top-5' },
      { id: 'llm', kind: 'gpu', x: 390, y: 260, l: 'LLM', w: 120, stack: true, sub: 'continuous batching · KV cache' },
      { id: 'gd', kind: 'svc', x: 220, y: 280, l: 'guardrails', w: 110 },
    ],
    edges: [{ a: 'u', b: 'gw' }, { a: 'gw', b: 'em' }, { a: 'em', b: 'vdb' }, { a: 'vdb', b: 'rr' }, { a: 'rr', b: 'llm', l: 'prompt + 5 chunks' }, { a: 'llm', b: 'gd' }, { a: 'gd', b: 'u', l: 'SSE tokens' }],
    steps: [
      { note: 'The gateway authenticates and enforces per-tenant token quotas: an LLM request can cost 1000× a normal one.', hot: { 'u>gw': 1 }, lit: { gw: 'k1' } },
      { note: 'Embed the question (a small, fast model) …', hot: { 'gw>em': 6 }, lit: { em: 'k6' } },
      { note: '… and pull the 50 nearest chunks from the vector index. Recall matters more than precision here.', hot: { 'em>vdb': 6 }, lit: { vdb: 'k6' } },
      { note: 'A cross-encoder reranker reads query and chunk together and keeps the best 5. Precision is restored before tokens get expensive.', hot: { 'vdb>rr': 5 }, lit: { rr: 'k5' } },
      { note: 'The LLM prefills the prompt (compute-bound), then decodes token by token (memory-bound), sharing the GPU with other requests.', hot: { 'rr>llm': 4 }, lit: { llm: 'k4' } },
      { note: 'Stream tokens back as they come: time-to-first-token is the latency users feel. Guardrails check the output (and citations) on the way.', hot: { 'llm>gd': 3, 'gd>u': 3 }, lit: { gd: 'k3' }, pkts: [{ id: 't', a: 'gd', b: 'u', t: .5, c: 3, l: 'tok tok tok' }] },
    ],
  });

  /* ch 47 — an optimization pipeline */
  story('optPipeline', {
    title: 'Shipping a smaller model: calibrate, quantize, gate, compile, canary', W: 800, H: 300,
    nodes: [
      { id: 'm', kind: 'model', x: 80, y: 90, l: 'BF16 model', sub: '16 GB' },
      { id: 'cal', kind: 'blob', x: 80, y: 230, l: 'calibration set', w: 128, sub: '512 samples' },
      { id: 'q', kind: 'worker', x: 270, y: 160, l: 'quantize', kl: 'PTQ', sub: 'W4A16, group 128' },
      { id: 'ev', kind: 'svc', x: 450, y: 160, l: 'eval gate', kl: 'QUALITY', sub: 'Δacc ≤ 1 pt' },
      { id: 'cmp', kind: 'gpu', x: 620, y: 80, l: 'build engine', kl: 'COMPILE', sub: 'kernels, fusion' },
      { id: 'can', kind: 'mon', x: 620, y: 240, l: 'canary 5%', sub: 'p99, cost, quality' },
    ],
    edges: [{ a: 'm', b: 'q' }, { a: 'cal', b: 'q', l: 'activation ranges' }, { a: 'q', b: 'ev' }, { a: 'ev', b: 'cmp' }, { a: 'cmp', b: 'can' }, { a: 'ev', b: 'q', dash: true, l: 'fail: fall back' }],
    steps: [
      { note: 'Start from the trained model and a small calibration set that looks like production traffic.', hot: {}, lit: { m: 'k1', cal: 'k6' } },
      { note: 'Post-training quantization: weights to 4 bits per group of 128, scales chosen to minimise output error on the calibration set.', hot: { 'm>q': 1, 'cal>q': 6 }, lit: { q: 'k5' }, subs: { m: '16 GB → 4.5 GB' } },
      { note: 'Gate on quality you can defend: task accuracy, perplexity, and a slice of hard cases. Averages hide regressions on rare inputs.', hot: { 'q>ev': 4 }, lit: { ev: 'k4' } },
      { note: 'If a layer is sensitive (often the first, last, or attention outputs), keep it in higher precision and try again.', hot: { 'ev>q': 2 }, lit: { ev: 'k2', q: 'q5' } },
      { note: 'Compile for the target: fused kernels, chosen tile sizes, a static engine per GPU type.', hot: { 'ev>cmp': 3 }, lit: { cmp: 'k3' } },
      { note: 'Canary 5% of traffic and compare p50/p99 latency, cost per 1k tokens and online quality against the baseline before ramping.', hot: { 'cmp>can': 3 }, lit: { can: 'k3' } },
    ],
  });

  /* ══════════════════════════════════ plates (stills) ══════════════════════════════════ */

  const arch = (o) => ({ parts: [Object.assign({ t: 'arch', id: 'a', edges: [], nodes: [] }, o)] });

  /* ch 00 — the shape of a big-tech loop */
  P.loop = () => arch({
    W: 820, H: 270,
    groups: [{ x: 300, y: 14, w: 370, h: 240, l: 'ONSITE / VIRTUAL ONSITE · 4–6 rounds', c: 1 }],
    nodes: [
      { id: 'r', kind: 'user', x: 70, y: 70, l: 'recruiter call', w: 120 },
      { id: 's', kind: 'svc', x: 70, y: 190, l: 'screen', kl: '45–60 MIN', sub: 'online assessment or live', w: 120 },
      { id: 'c', kind: 'svc', x: 390, y: 64, l: 'coding × 2', kl: 'DSA', c: 'q1' },
      { id: 'd', kind: 'svc', x: 580, y: 64, l: 'system design', kl: 'DESIGN', c: 'q3' },
      { id: 'm', kind: 'model', x: 390, y: 180, l: 'ML / domain', kl: 'ROLE-SPECIFIC', c: 'q5' },
      { id: 'b', kind: 'svc', x: 580, y: 180, l: 'behavioral', kl: 'VALUES', c: 'q4' },
      { id: 'h', kind: 'svc', x: 750, y: 130, l: 'debrief', kl: 'DECISION', w: 110, sub: 'committee / HM' },
    ],
    edges: [{ a: 'r', b: 's' }, { a: 's', b: 'c' }, { a: 'd', b: 'h' }, { a: 'b', b: 'h' }],
  });

  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const big = x => x < 1e4 ? String(Math.round(x * 10) / 10) : (() => { const e = Math.floor(Math.log10(x)), m = x / 10 ** e; return (Math.round(m * 10) / 10) + '×10' + String(e).split('').map(d => SUP[+d]).join(''); })();
  F.big = big;
  /* ch 01 — operations per complexity class at n = 10⁵ */
  P.budget = (ds) => {
    const n = +(ds.n || 100000), rows = C.budgetOps(n);
    return { parts: [{ t: 'bars', id: 'b', W: 640, log: true, title: 'operations at n = ' + n.toLocaleString('en-US') + ' (log scale)',
      line: { v: 1e8, l: '10⁸' }, max: 1e12,
      items: rows.map(([l, v]) => ({ l, v: Math.min(v, 1e12), c: v <= 1e7 ? 'k3' : v <= 1e8 ? 'k4' : 'k2', txt: !isFinite(v) || v > 1e12 ? '> 10¹² ✕' : big(v) })) }] };
  };

  /* ch 02 — cost of everyday Python operations */
  P.pycost = () => {
    const ops = ['index / len', 'append / pop()', 'insert(0) / pop(0)', 'x in …', 'add / remove', 'min / max', 'sort'];
    const cols = ['list', 'deque', 'set / dict', 'heapq'];
    const t = [['O(1)', 'O(n)', 'O(1)', 'O(1)'], ['O(1)*', 'O(1)', 'O(1)*', 'O(log n)'], ['O(n)', 'O(1)', '—', '—'], ['O(n)', 'O(n)', 'O(1) avg', 'O(n)'], ['O(n)', 'O(n)', 'O(1) avg', 'O(log n)'], ['O(n)', 'O(n)', 'O(n)', 'O(1) min'], ['O(n log n)', '—', '—', '—']];
    const heat = s => /^O\(1/.test(s) ? 'q3' : /log/.test(s) && !/n log/.test(s) ? 'q6' : /n log/.test(s) ? 'q4' : /^O\(n/.test(s) ? 'q2' : 'w';
    const cls = {}; t.forEach((r, i) => r.forEach((s, j) => { cls[i + ',' + j] = heat(s); }));
    return { parts: [{ t: 'grid', id: 'g', rows: t, cls, rl: ops, cl: cols, cw: 104, ch: 32 }, { t: 'text', id: 'n', s: '* amortised · deque index is O(n) in the middle · heapq gives min only' }] };
  };

  /* ch 23 — an LLD class diagram */
  P.lld = () => arch({
    W: 780, H: 300,
    nodes: [
      { id: 'lot', kind: 'svc', kl: 'CLASS', x: 110, y: 70, l: 'ParkingLot', sub: 'levels, park(), leave()', w: 150, c: 'q1' },
      { id: 'lvl', kind: 'svc', kl: 'CLASS', x: 110, y: 220, l: 'Level', sub: 'spots by size', w: 130, c: 'q1' },
      { id: 'sp', kind: 'svc', kl: 'CLASS', x: 330, y: 220, l: 'Spot', sub: 'size, vehicle?', w: 120, c: 'q1' },
      { id: 've', kind: 'svc', kl: 'ABSTRACT', x: 560, y: 70, l: 'Vehicle', sub: 'size', w: 120, c: 'q5' },
      { id: 'car', kind: 'svc', kl: 'CLASS', x: 470, y: 220, l: 'Car', w: 90, c: 'q5' },
      { id: 'bus', kind: 'svc', kl: 'CLASS', x: 580, y: 220, l: 'Bus', w: 90, c: 'q5' },
      { id: 'fee', kind: 'svc', kl: 'INTERFACE', x: 330, y: 70, l: 'FeePolicy', sub: 'strategy', w: 130, c: 'q3' },
      { id: 'tk', kind: 'svc', kl: 'CLASS', x: 710, y: 220, l: 'Ticket', w: 96, c: 'q4' },
    ],
    edges: [{ a: 'lot', b: 'lvl', l: '1..*' }, { a: 'lvl', b: 'sp', l: '1..*' }, { a: 'car', b: 've', l: 'is-a' }, { a: 'bus', b: 've', l: 'is-a' }, { a: 'lot', b: 'fee', l: 'uses' }, { a: 'sp', b: 'car', dash: true, l: 'holds' }, { a: 'lot', b: 'tk', dash: true }],
  });

  /* ch 26 — latency numbers (the classic list, popularised by Jeff Dean and Peter Norvig) */
  P.latency = () => ({ parts: [{ t: 'bars', id: 'l', W: 720, log: true, title: 'approximate latency, log scale (the classic list; ratios matter more than exact values)',
    items: [
      ['L1 cache reference', .5, '0.5 ns', 'k3'], ['branch mispredict', 5, '5 ns', 'k3'], ['L2 cache reference', 7, '7 ns', 'k3'], ['mutex lock/unlock', 25, '25 ns', 'k6'],
      ['main memory reference', 100, '100 ns', 'k6'], ['compress 1 KB (fast codec)', 3e3, '3 µs', 'k1'], ['send 1 KB over 1 Gbps', 1e4, '10 µs', 'k1'],
      ['random 4 KB read, SSD', 1.5e5, '150 µs', 'k5'], ['read 1 MB sequentially, RAM', 2.5e5, '250 µs', 'k5'], ['round trip, same datacenter', 5e5, '500 µs', 'k4'],
      ['read 1 MB sequentially, SSD', 1e6, '1 ms', 'k4'], ['disk seek', 1e7, '10 ms', 'k8'], ['read 1 MB sequentially, disk', 2e7, '20 ms', 'k8'], ['packet CA → Netherlands → CA', 1.5e8, '150 ms', 'k2'],
    ].map(([l, v, txt, c]) => ({ l, v, txt, c })) }] });

  /* ch 30 — consistency menu */
  P.cap = () => {
    const rows = [['linearizable', 'reads see the latest write', 'consensus (Raft, Paxos), single leader + sync', 'config, locks, money'],
      ['sequential', 'one global order, maybe stale', 'total-order broadcast', 'replicated logs'],
      ['causal', 'causes before effects', 'vector clocks, sessions', 'comments, chat'],
      ['read-your-writes', 'you see your own writes', 'sticky sessions, leader reads', 'profiles, settings'],
      ['eventual', 'replicas converge if writes stop', 'async replication, CRDTs', 'likes, counters, feeds']];
    const cls = {}; rows.forEach((r, i) => r.forEach((_, j) => { cls[i + ',' + j] = j === 0 ? 'k' + [5, 1, 6, 3, 4][i] : 'q0'; }));
    return { parts: [{ t: 'grid', id: 'g', rows, cls, cl: ['model', 'guarantee', 'typical mechanism', 'good for'], cws: [130, 220, 300, 160], small: true, ch: 32 }, { t: 'text', id: 't', s: 'stronger (top) costs latency, and availability during partitions' }] };
  };

  /* ch 32 — the funnel */
  P.funnel = () => ({ parts: [{ t: 'bars', id: 'f', W: 640, log: true, title: 'items considered per request at each stage (log scale)', items: [
    { l: 'corpus', v: 1e9, txt: '~10⁹ items', c: 'k0' }, { l: 'retrieval (ANN)', v: 1e3, txt: '~10³ · ~10 ms', c: 'k1' },
    { l: 'ranking model', v: 1e2, txt: '~10² · ~50 ms', c: 'k5' }, { l: 're-rank / policy', v: 10, txt: '~10 shown', c: 'k3' }] }] });

  /* ch 39 — what is shifting */
  P.aiShift = () => {
    const rows = [['memorised patterns', 'speed on known puzzles', 'reasoning out loud, trade-offs'], ['code from scratch', 'syntax recall', 'reading, reviewing, debugging code'],
      ['solo', 'no tools', 'AI allowed in some rounds — and judged on how you use it'], ['take-home', 'easy to outsource', 'live extension or walkthrough of your own work'],
      ['system design', 'boxes and arrows', 'still central; deeper on failure modes and cost']];
    const cls = {}; rows.forEach((r, i) => { cls[i + ',0'] = 'q0'; cls[i + ',1'] = 'q2'; cls[i + ',2'] = 'q3'; });
    return { parts: [{ t: 'grid', id: 'g', rows, cls, cl: ['round', 'weakening signal', 'what replaces it'], cws: [160, 170, 380], small: true, ch: 32 }] };
  };

  /* ch 40 — a review rubric */
  P.rubric = () => ({ parts: [{ t: 'bars', id: 'r', W: 640, max: 10, title: 'what an AI-assisted round tends to reward (illustrative weights)', items: [
    { l: 'problem framing', v: 9, txt: 'clarify, constrain, plan', c: 'k1' }, { l: 'verification', v: 9, txt: 'tests, edge cases, reads the diff', c: 'k3' },
    { l: 'decomposition', v: 8, txt: 'small prompts, small steps', c: 'k6' }, { l: 'debugging', v: 8, txt: 'reproduce → bisect → fix', c: 'k4' },
    { l: 'communication', v: 7, txt: 'narrates choices', c: 'k5' }, { l: 'raw typing speed', v: 2, txt: 'barely matters now', c: 'q0' }] }] });

  /* ch 41 — round mix by company (publicly reported, simplified) */
  P.matrix = () => {
    const co = ['Google', 'Meta', 'Amazon', 'Apple', 'Microsoft', 'NVIDIA', 'OpenAI', 'Anthropic'];
    const cols = ['DSA coding', 'system design', 'ML / domain', 'practical / debug', 'behavioral'];
    const v = [[3, 2, 1, 1, 1], [3, 2, 1, 1, 2], [2, 2, 1, 1, 3], [2, 2, 2, 2, 1], [2, 2, 1, 1, 2], [2, 1, 3, 2, 1], [1, 2, 2, 3, 2], [1, 2, 2, 3, 2]];
    const lab = ['', 'some', 'core', 'heavy'], cls = {};
    v.forEach((r, i) => r.forEach((x, j) => { cls[i + ',' + j] = ['w', 'q1', 'k6', 'k1'][x]; }));
    return { parts: [{ t: 'grid', id: 'g', rows: v.map(r => r.map(x => lab[x])), cls, rl: co, cl: cols, cw: 116, ch: 30 }, { t: 'text', id: 't', s: 'as publicly reported, 2024–2026 · varies by team and level' }] };
  };

  /* ch 42 — the GPU memory hierarchy (H100 SXM figures from NVIDIA's datasheet) */
  P.gpu = () => arch({
    W: 800, H: 300,
    groups: [{ x: 210, y: 16, w: 400, h: 268, l: 'ONE GPU · 132 SMs (H100 SXM)', c: 1 }],
    nodes: [
      { id: 'host', kind: 'svc', kl: 'HOST', x: 90, y: 150, l: 'CPU + DRAM', w: 120, sub: 'PCIe / NVLink-C2C' },
      { id: 'reg', kind: 'svc', kl: 'PER THREAD', x: 300, y: 70, l: 'registers', w: 120, c: 'k3', sub: 'fastest' },
      { id: 'sm', kind: 'cache', kl: 'PER SM', x: 300, y: 170, l: 'shared mem / L1', w: 130, c: 'k6', sub: 'up to 228 KB' },
      { id: 'l2', kind: 'cache', kl: 'SHARED', x: 500, y: 120, l: 'L2', w: 110, c: 'k5', sub: '50 MB' },
      { id: 'hbm', kind: 'db', kl: 'DEVICE', x: 500, y: 230, l: 'HBM3', w: 120, h: 62, c: 'k4', sub: '80 GB · 3.35 TB/s' },
      { id: 'nv', kind: 'svc', kl: 'GPU ↔ GPU', x: 710, y: 150, l: 'NVLink', w: 110, sub: '900 GB/s' },
    ],
    edges: [{ a: 'reg', b: 'sm', dir: 0 }, { a: 'sm', b: 'l2', dir: 0 }, { a: 'l2', b: 'hbm', dir: 0 }, { a: 'hbm', b: 'host', dir: 0, dash: true }, { a: 'l2', b: 'nv', dir: 0 }],
  });

  /* ch 43 — what frontier-lab loops emphasise (publicly reported) */
  P.labloop = () => arch({
    W: 800, H: 250,
    nodes: [
      { id: 'a', kind: 'svc', kl: 'SCREEN', x: 90, y: 70, l: 'practical coding', w: 140, sub: 'real-world, multi-part', c: 'q1' },
      { id: 'b', kind: 'svc', kl: 'SCREEN', x: 90, y: 190, l: 'take-home / project', w: 140, sub: 'some roles', c: 'q0' },
      { id: 'c', kind: 'svc', kl: 'ONSITE', x: 320, y: 70, l: 'build / extend', w: 130, sub: 'refactor, debug', c: 'q1' },
      { id: 'd', kind: 'svc', kl: 'ONSITE', x: 320, y: 190, l: 'system design', w: 130, sub: 'at real scale', c: 'q3' },
      { id: 'e', kind: 'model', kl: 'ONSITE', x: 530, y: 70, l: 'ML depth', w: 130, sub: 'for research roles', c: 'q5' },
      { id: 'f', kind: 'svc', kl: 'ONSITE', x: 530, y: 190, l: 'mission & values', w: 130, sub: 'safety, judgment', c: 'q4' },
      { id: 'g', kind: 'svc', kl: 'AFTER', x: 720, y: 130, l: 'references', w: 110, c: 'q0' },
    ],
    edges: [{ a: 'a', b: 'c' }, { a: 'b', b: 'c', dash: true }, { a: 'c', b: 'd', dir: 0 }, { a: 'e', b: 'g' }, { a: 'f', b: 'g' }],
  });

  /* ch 44 — STAR */
  P.star = () => ({ parts: [{ t: 'lanes', id: 'l', T: 10, TW: 560, lanes: ['Situation', 'Task', 'Action', 'Result', 'Reflection'], blocks: [
    { lane: 0, a: 0, b: 1.2, c: 'q0', l: 'context' }, { lane: 1, a: 1.2, b: 2.2, c: 'q6', l: 'goal' },
    { lane: 2, a: 2.2, b: 7.4, c: 'k1', l: 'what YOU did and why' },
    { lane: 3, a: 7.4, b: 9, c: 'k3', l: 'numbers' }, { lane: 4, a: 9, b: 10, c: 'k4', l: 'lesson' }] },
    { t: 'text', id: 't', s: 'time budget of a two-minute answer (in tenths): most of it goes to Action' }] });

  /* ch 45 — number formats as bit layouts */
  P.numfmt = () => {
    const F_ = [['FP32', 1, 8, 23, '±3.4e38 · ~7 digits'], ['TF32', 1, 8, 10, 'tensor-core math format'], ['BF16', 1, 8, 7, 'FP32 range · ~3 digits'], ['FP16', 1, 5, 10, 'max 65 504'],
      ['FP8 E4M3', 1, 4, 3, 'max 448 · weights/acts'], ['FP8 E5M2', 1, 5, 2, 'max 57 344 · gradients'], ['FP4 E2M1', 1, 2, 1, 'max 6 · needs block scales'], ['INT8', 0, 0, 8, '−128 … 127'], ['INT4', 0, 0, 4, '−8 … 7']];
    const rows = [], cls = {};
    F_.forEach(([n, s, e, m], i) => {
      const r = []; let j = 0;
      for (let k = 0; k < s; k++) { r.push(''); cls[i + ',' + j++] = 'k2'; }
      for (let k = 0; k < e; k++) { r.push(''); cls[i + ',' + j++] = 'k1'; }
      for (let k = 0; k < m; k++) { r.push(''); cls[i + ',' + j++] = s ? 'k3' : 'k5'; }
      rows.push(r);
    });
    return { parts: [{ t: 'grid', id: 'g', rows, cls, rl: F_.map(x => x[0]), rr: F_.map(x => x[4]), cw: 15, ch: 22 }, { t: 'text', id: 't', s: 'red = sign · blue = exponent (range) · green = mantissa (precision) · violet = integer bits' }] };
  };

  /* ch 47 — the accuracy / latency trade-off */
  P.pareto = () => {
    const pts = [['BF16', 100, 61.2], ['FP8', 58, 61.0], ['W8A8', 55, 60.8], ['W4A16', 38, 60.3], ['W4A16 + 2:4', 30, 58.9], ['W3A16', 33, 57.1], ['distilled ½', 47, 59.0]];
    return { parts: [{ t: 'plot', id: 'p', W: 600, H: 320, x: [20, 110], y: [56, 62], xl: 'latency, % of BF16 →', yl: '↑ accuracy', xt: [[25, '25'], [50, '50'], [75, '75'], [100, '100']], yt: [[57, '57'], [59, '59'], [61, '61']],
      series: [{ type: 'line', c: 3, pts: [[30, 58.9], [38, 60.3], [55, 60.8], [58, 61.0], [100, 61.2]], l: 'front' },
        { type: 'pts', r: 6, pts: pts.map(p => [p[1], p[2]]), cls: pts.map(p => p[0] === 'W3A16' || p[0] === 'distilled ½' ? 'f2' : 'f1') }],
      rects: [] }, { t: 'text', id: 't', s: 'illustrative numbers: points below the front are dominated — something else is both faster and better' }] };
  };

  /* ══════════════════════════════════ toolbox plates ══════════════════════════════════ */
  P.broadcast = () => {
    const A = [[1, 2, 3], [4, 5, 6]], b = [[10, 20, 30]], out = A.map(r => r.map((x, j) => x + b[0][j]));
    const g = (id, title, rows, c, ghost) => { const cls = {}; rows.forEach((r, i) => r.forEach((_, j) => { cls[i + ',' + j] = ghost && i > 0 ? 'q' + c : 'k' + c; })); return { t: 'grid', id, title, rows, cls, cw: 40, ch: 32 }; };
    return { parts: [{ t: 'row', parts: [g('a', 'A  (2, 3)', A, 1), g('b', 'b  (1, 3) → stretched', [b[0], b[0]], 4, true), g('o', 'A + b  (2, 3)', out, 3)] },
      { t: 'text', id: 't', s: 'shapes align from the right; a dimension of size 1 is repeated — without copying memory' }] };
  };
  P.channels = () => {
    const px = [[[12, 40, 200], [30, 160, 90]], [[220, 210, 30], [5, 5, 5]]];
    const ch = (k, name, c) => { const rows = px.map(r => r.map(p => p[k])); const cls = {}; rows.forEach((r, i) => r.forEach((x, j) => { cls[i + ',' + j] = 'h' + Math.min(9, Math.floor(x / 26)); })); return { t: 'grid', id: name, title: name, rows, cls, cw: 44, ch: 34 }; };
    return { parts: [{ t: 'row', parts: [ch(0, 'B (channel 0)'), ch(1, 'G (channel 1)'), ch(2, 'R (channel 2)')] }, { t: 'text', id: 't', s: 'cv2.imread gives (H, W, 3) uint8 in BGR order — convert before handing to anything that expects RGB' }] };
  };
  P.anatomy = () => {
    const xs = Array.from({ length: 30 }, (_, i) => i / 3);
    return { parts: [{ t: 'plot', id: 'p', W: 560, H: 300, x: [0, 10], y: [-1.2, 1.2], xl: 'ax.set_xlabel', yl: 'ax.set_ylabel', xt: [[0, '0'], [5, '5'], [10, '10']], yt: [[-1, '−1'], [0, '0'], [1, '1']],
      series: [{ type: 'line', c: 1, pts: xs.map(x => [x, Math.sin(x)]), l: 'ax.plot' }, { type: 'pts', r: 4, pts: xs.filter((_, i) => i % 3 === 0).map(x => [x, Math.cos(x) * .8]), cls: 'f7' }] },
      { t: 'text', id: 't', s: 'Figure ⊃ Axes ⊃ (lines, markers, ticks, labels) — use the object API: fig, ax = plt.subplots()' }] };
  };
  P.progress = () => ({ parts: [{ t: 'lanes', id: 'l', T: 100, TW: 520, lanes: ['epoch 1/3', 'epoch 2/3', 'eval'], now: 62, blocks: [
    { lane: 0, a: 0, b: 100, c: 'k3', l: '100% 1563/1563 [00:41, 38.1 it/s]' }, { lane: 1, a: 0, b: 62, c: 'k1', l: '62% 969/1563 · loss 0.41' }] },
    { t: 'text', id: 't', s: 'nested bars: position= and leave=False for the inner loop; set_postfix for live metrics' }] });
  P.transforms = () => arch({
    W: 800, H: 150,
    nodes: [
      { id: 'a', kind: 'blob', x: 70, y: 75, l: 'PIL / tensor', w: 112 },
      { id: 'b', kind: 'worker', kl: 'AUGMENT', x: 230, y: 75, l: 'RandomResizedCrop', w: 150 },
      { id: 'c', kind: 'worker', kl: 'AUGMENT', x: 400, y: 75, l: 'HorizontalFlip', w: 130 },
      { id: 'd', kind: 'worker', kl: 'DTYPE', x: 555, y: 75, l: 'ToDtype(float32)', w: 130 },
      { id: 'e', kind: 'worker', kl: 'STATS', x: 720, y: 75, l: 'Normalize(μ, σ)', w: 130 },
    ],
    edges: [{ a: 'a', b: 'b' }, { a: 'b', b: 'c' }, { a: 'c', b: 'd' }, { a: 'd', b: 'e' }],
  });
  P.aoflow = () => arch({
    W: 760, H: 160,
    nodes: [
      { id: 'm', kind: 'model', x: 80, y: 80, l: 'nn.Module', sub: 'bf16' },
      { id: 'q', kind: 'worker', kl: 'quantize_()', x: 280, y: 80, l: 'int4 weight-only', w: 150, c: 'k5' },
      { id: 'c', kind: 'worker', kl: 'torch.compile', x: 480, y: 80, l: 'fused kernels', w: 140, c: 'k1' },
      { id: 'b', kind: 'mon', kl: 'MEASURE', x: 670, y: 80, l: 'tokens/s, memory', w: 140, c: 'k3' },
    ],
    edges: [{ a: 'm', b: 'q' }, { a: 'q', b: 'c' }, { a: 'c', b: 'b' }],
  });
  P.confusion = () => {
    const M = [[48, 2, 0], [5, 37, 8], [1, 6, 43]], cls = {};
    M.forEach((r, i) => r.forEach((x, j) => { cls[i + ',' + j] = i === j ? 'k3' : x > 4 ? 'k2' : 'q2'; }));
    return { parts: [{ t: 'grid', id: 'g', title: 'rows = true class, columns = predicted', rows: M, cls, rl: ['cat', 'dog', 'fox'], cl: ['cat', 'dog', 'fox'], cw: 52, ch: 38 },
      { t: 'text', id: 't', s: 'accuracy 128/150 = 0.853 · recall(dog) 37/50 = 0.74 · precision(dog) 37/45 = 0.822' }] };
  };
  P.runs = () => {
    const curve = (k, s) => Array.from({ length: 40 }, (_, i) => [i, 2.2 * Math.exp(-i / k) + s + .03 * Math.sin(i)]);
    return { parts: [{ t: 'plot', id: 'p', W: 560, H: 280, x: [0, 40], y: [0, 3], xl: 'step (k)', yl: 'val loss', xt: [[0, '0'], [20, '20'], [40, '40']], yt: [[.5, '0.5'], [1.5, '1.5'], [2.5, '2.5']],
      series: [{ type: 'line', c: 1, pts: curve(8, .35), l: 'lr 3e-4' }, { type: 'line', c: 7, pts: curve(14, .62), l: 'lr 1e-4' }, { type: 'line', c: 4, pts: curve(4, .95), l: 'lr 1e-3' }] },
      { t: 'text', id: 't', s: 'one run per config, logged with its hyper-parameters — compare curves, not final numbers' }] };
  };
  P.detect = () => ({ parts: [{ t: 'plot', id: 'p', W: 520, H: 300, x: [0, 640], y: [0, 480], flipY: true, xt: [[0, '0'], [320, '320'], [640, '640']], yt: [[0, '0'], [240, '240'], [480, '480']],
    rects: [{ r: [60, 120, 250, 420], c: 'k1', l: 'person 0.91' }, { r: [300, 220, 560, 400], c: 'k3', l: 'car 0.87' }, { r: [420, 60, 500, 140], c: 'k4', l: 'light 0.55' }], series: [] },
    { t: 'text', id: 't', s: 'results[0].boxes.xyxy, .conf, .cls — pixel coordinates in the original image' }] });
  P.trtbuild = () => arch({
    W: 800, H: 170,
    nodes: [
      { id: 'p', kind: 'model', x: 70, y: 85, l: 'PyTorch' },
      { id: 'o', kind: 'blob', kl: 'EXPORT', x: 230, y: 85, l: 'ONNX graph', w: 120 },
      { id: 'b', kind: 'gpu', kl: 'BUILDER', x: 410, y: 85, l: 'fuse · pick kernels', w: 150, c: 'k1', sub: 'FP16 / INT8 / FP8' },
      { id: 'e', kind: 'blob', kl: 'ARTIFACT', x: 590, y: 85, l: '.engine / .plan', w: 130, c: 'k3', sub: 'per GPU + version' },
      { id: 'r', kind: 'svc', kl: 'RUNTIME', x: 740, y: 85, l: 'execute', w: 96 },
    ],
    edges: [{ a: 'p', b: 'o' }, { a: 'o', b: 'b' }, { a: 'b', b: 'e' }, { a: 'e', b: 'r' }],
  });
})();
