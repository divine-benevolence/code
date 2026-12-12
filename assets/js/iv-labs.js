/* Code — the interview guide · iv-labs.js
   The Lab Bench: small calculators that draw with the trace renderer.
   Markup: <div class="lab" data-lab="ID" [data-def='{"k": value}']></div>
   Maths lives in iv-core.js (tested by tools/test_labs.js). */
(function () {
  'use strict';
  const C = window.IVC, F = window.IVF;
  if (!C || !F) return;

  const h = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻';
  const sup = e => String(e).split('').map(d => d === '-' ? SUP[10] : SUP[+d]).join('');
  const sci = x => { if (!isFinite(x)) return '∞'; if (x === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(x))), m = x / 10 ** e; return (Math.round(m * 10) / 10) + '×10' + sup(e); };
  const num = x => { const a = Math.abs(x); return a >= 1e12 ? (x / 1e12).toFixed(1) + ' T' : a >= 1e9 ? (x / 1e9).toFixed(1) + ' B' : a >= 1e6 ? (x / 1e6).toFixed(1) + ' M' : a >= 1e4 ? (x / 1e3).toFixed(1) + ' k' : a >= 100 ? Math.round(x).toString() : a >= 10 ? x.toFixed(1) : a >= 1 ? x.toFixed(2) : x.toPrecision(2); };
  const bytes = (x, bin) => { const k = bin ? 1024 : 1000, u = bin ? ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'] : ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB']; let i = 0; while (x >= k && i < u.length - 1) { x /= k; i++; } return (x >= 100 ? Math.round(x) : x.toFixed(1)) + ' ' + u[i]; };
  const secs = s => s < 1e-6 ? (s * 1e9).toFixed(0) + ' ns' : s < 1e-3 ? (s * 1e6).toFixed(0) + ' µs' : s < 1 ? (s * 1e3).toFixed(0) + ' ms' : s < 120 ? s.toFixed(1) + ' s' : s < 7200 ? (s / 60).toFixed(0) + ' min' : s < 172800 ? (s / 3600).toFixed(0) + ' h' : s < 3.15e7 * 2 ? (s / 86400).toFixed(0) + ' days' : sci(s / 3.15e7) + ' years';
  const L = {};
  window.IVL = L;

  /* ─────────────────────────────────────────────── the frame ── */
  function mount(el) {
    const id = el.dataset.lab, spec = L[id];
    el.classList.add('is-live');
    if (!spec) { el.textContent = 'Missing lab: ' + id; return; }
    let given = {};
    try { given = el.dataset.def ? JSON.parse(el.dataset.def) : {}; } catch (e) { given = {}; }
    const head = h('div', 'lab-head');
    head.append(h('span', 'lab-k', 'Lab'), h('span', 'lab-t', el.dataset.title || spec.title));
    const body = h('div', 'lab-body');
    el.replaceChildren(head, body);
    if (spec.custom) { spec.custom(body, given, el); return; }
    const vals = {}, ctl = h('div', 'lab-ctl');
    const update = () => run();
    (spec.controls || []).forEach(c => {
      const lab = h('label');
      lab.append(h('span', null, c.l));
      let f, out = null;
      const def = given[c.k] != null ? given[c.k] : c.def;
      if (c.type === 'select') {
        f = h('select');
        c.opts.forEach(o => { const op = h('option', null, Array.isArray(o) ? o[1] : o); op.value = Array.isArray(o) ? o[0] : o; f.append(op); });
        f.value = def;
        vals[c.k] = f.value;
        f.addEventListener('change', () => { vals[c.k] = f.value; update(); });
      } else if (c.type === 'toggle') {
        f = h('input'); f.type = 'checkbox'; f.checked = !!def; vals[c.k] = !!def;
        f.addEventListener('change', () => { vals[c.k] = f.checked; update(); });
      } else if (c.type === 'num') {
        f = h('input'); f.type = 'number'; f.value = def; if (c.min != null) f.min = c.min; if (c.step != null) f.step = c.step; vals[c.k] = +def;
        f.addEventListener('input', () => { const x = parseFloat(f.value); if (isFinite(x)) { vals[c.k] = x; update(); } });
      } else if (c.type === 'text') {
        f = h('input'); f.type = 'text'; f.value = def; f.spellcheck = false; vals[c.k] = String(def);
        f.addEventListener('change', () => { vals[c.k] = f.value; update(); });
      } else {
        f = h('input'); f.type = 'range'; f.min = c.min; f.max = c.max; f.step = c.step || 1; f.value = def;
        out = h('output');
        const set = () => { vals[c.k] = c.map ? c.map(+f.value) : +f.value; out.textContent = c.fmt ? c.fmt(vals[c.k]) : String(vals[c.k]); };
        set();
        f.addEventListener('input', () => { set(); update(); });
      }
      f.setAttribute('aria-label', c.l);
      lab.append(f);
      if (out) lab.append(out);
      ctl.append(lab);
    });
    const fig = h('div', 'lab-fig');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'sv'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', spec.title);
    fig.append(svg);
    const stats = h('div', 'lab-out'), note = h('p', 'lab-note');
    note.setAttribute('aria-live', 'polite');
    body.append(ctl, fig, stats, note);
    const scene = new F.Scene(svg);
    function run() {
      let r;
      try { r = spec.compute(Object.assign({}, vals)); } catch (e) { note.textContent = 'Could not compute that: ' + e.message; return; }
      const frame = { parts: r.parts || [] };
      scene.fit([frame]); scene.show(frame);
      stats.replaceChildren(...(r.stats || []).map(s => { const d = h('div', 'lab-stat' + (s.c ? ' sc' + s.c : '')); d.append(h('b', null, s.v), h('span', null, s.l)); return d; }));
      note.innerHTML = r.note || '';
    }
    run();
  }

  /* ════════════════════════════════════════════════ labs ════════════════════════════════════════════════ */

  /* ch 01 — will it pass? */
  L.budget = {
    title: 'Will it pass? Input size versus complexity',
    controls: [
      { k: 'e', l: 'n = 10^', min: 1, max: 9, step: .5, def: 5, map: x => x, fmt: x => num(10 ** x) },
      { k: 'speed', l: 'language', type: 'select', def: '1e7', opts: [['1e7', 'Python (~10⁷ simple ops/s)'], ['3e8', 'C++ / Java / Go (~10⁸–10⁹)']] },
      { k: 'limit', l: 'time limit (s)', type: 'select', def: '1', opts: ['1', '2', '5'] },
    ],
    compute(v) {
      const n = Math.round(10 ** v.e), ops = C.budgetOps(n), sp = +v.speed, lim = +v.limit;
      const items = ops.map(([l, x]) => { const t = x / sp; return { l, v: Math.min(Math.max(x, 1), 1e15), c: t <= lim ? 'k3' : t <= lim * 10 ? 'k4' : 'k2', txt: (isFinite(x) ? sci(x) : '∞') + ' ops · ' + (isFinite(t) ? secs(t) : 'heat death') }; });
      const ok = ops.filter(([, x]) => x / sp <= lim).map(([l]) => l);
      return {
        parts: [{ t: 'bars', id: 'b', W: 720, tw: 210, log: true, max: 1e15, items, line: { v: sp * lim, l: 'budget' } }],
        stats: [{ l: 'n', v: num(n) }, { l: 'slowest class that fits', v: ok[ok.length - 1] || 'none', c: 3 }, { l: 'budget (ops)', v: sci(sp * lim) }],
        note: 'Read the constraint first: <b>n ≤ 10⁵</b> almost always means O(n log n) or better; <b>n ≤ 20</b> invites O(2ⁿ); <b>n ≤ 500</b> allows O(n³).',
      };
    },
  };

  /* ch 26 — back of the envelope */
  L.bote = {
    title: 'Back-of-the-envelope: from users to QPS, storage and servers',
    controls: [
      { k: 'dau', l: 'daily users (M)', min: 1, max: 1000, step: 1, def: 100, fmt: x => x + ' M' },
      { k: 'acts', l: 'writes / user / day', min: .1, max: 50, step: .1, def: 2 },
      { k: 'rw', l: 'reads per write', min: 1, max: 1000, step: 1, def: 100 },
      { k: 'size', l: 'object size (KB)', min: .1, max: 5000, step: .1, def: 1, fmt: x => x + ' KB' },
      { k: 'years', l: 'retention (years)', min: 1, max: 10, step: 1, def: 5 },
      { k: 'repl', l: 'replicas', min: 1, max: 5, step: 1, def: 3 },
      { k: 'peak', l: 'peak ÷ average', min: 1, max: 10, step: .5, def: 3 },
      { k: 'per', l: 'reads/s per server', type: 'select', def: '5000', opts: [['1000', '1 k (heavy app logic)'], ['5000', '5 k (typical service)'], ['50000', '50 k (cache node)']] },
    ],
    compute(v) {
      const r = C.estimate({ dau: v.dau * 1e6, actions: v.acts, rw: v.rw, size: v.size * 1e3, days: v.years * 365, repl: v.repl, peak: v.peak, perServer: +v.per });
      return {
        parts: [{ t: 'bars', id: 'q', W: 640, log: true, title: 'requests per second (log scale)', items: [
          { l: 'writes, average', v: r.wqps, c: 'k1', txt: num(r.wqps) + '/s' }, { l: 'writes, peak', v: r.peakW, c: 'q1', txt: num(r.peakW) + '/s' },
          { l: 'reads, average', v: r.rqps, c: 'k3', txt: num(r.rqps) + '/s' }, { l: 'reads, peak', v: r.peakR, c: 'q3', txt: num(r.peakR) + '/s' }] }],
        stats: [
          { l: 'peak read QPS', v: num(r.peakR), c: 3 }, { l: 'storage incl. replicas', v: bytes(r.storageBytes), c: 5 },
          { l: 'ingress (avg)', v: bytes(r.ingressBps) + '/s' }, { l: 'egress (avg)', v: bytes(r.egressBps) + '/s' },
          { l: 'app servers at peak', v: String(r.servers), c: 4 }],
        note: 'Rules of thumb: a day is ~10⁵ s (86 400), so <b>1 M writes/day ≈ 12/s</b>. Round aggressively and say the units out loud.',
      };
    },
  };

  /* ch 27 — consistent hashing */
  L.ring = {
    title: 'Consistent hashing: add a server, see how many keys move',
    controls: [
      { k: 'n', l: 'servers', min: 2, max: 10, step: 1, def: 4 },
      { k: 'vn', l: 'virtual nodes each', min: 1, max: 200, step: 1, def: 1 },
      { k: 'mode', l: 'scheme', type: 'select', def: 'ring', opts: [['ring', 'consistent hash ring'], ['mod', 'hash(key) mod N']] },
    ],
    compute(v) {
      const keys = Array.from({ length: 3000 }, (_, i) => 'k' + i), names = n => Array.from({ length: n }, (_, i) => 'srv-' + String.fromCharCode(65 + i));
      let own0, own1, pts;
      if (v.mode === 'mod') {
        own0 = keys.map(k => C.hash32('key:' + k) % v.n); own1 = keys.map(k => C.hash32('key:' + k) % (v.n + 1)); pts = [];
      } else {
        const a = C.ring(names(v.n), v.vn, keys), b = C.ring(names(v.n + 1), v.vn, keys);
        own0 = a.own.map(o => o.s); own1 = b.own.map(o => o.s); pts = a.pts;
      }
      const moved = own0.filter((s, i) => s !== own1[i]).length / keys.length;
      const load = Array.from({ length: v.n }, (_, s) => own0.filter(x => x === s).length);
      const ideal = keys.length / v.n, mx = Math.max(...load);
      const parts = [];
      if (v.mode === 'ring') {
        const P = pts.slice(0, 600), ks = keys.slice(0, 160).map(k => C.hash32('key:' + k) / 4294967296);
        parts.push({ t: 'plot', id: 'r', W: 300, H: 300, x: [-1.25, 1.25], y: [-1.25, 1.25], series: [
          { type: 'line', c: 0, key: 'circle', pts: Array.from({ length: 73 }, (_, i) => [Math.cos(i / 72 * 2 * Math.PI), Math.sin(i / 72 * 2 * Math.PI)]) },
          { type: 'pts', key: 'keys', r: 2, pts: ks.map(p => [.86 * Math.cos(p * 2 * Math.PI), .86 * Math.sin(p * 2 * Math.PI)]), cls: 'f0' },
          { type: 'pts', key: 'srv', r: v.vn > 50 ? 3 : 5, pts: P.map(q => [Math.cos(q.pos * 2 * Math.PI), Math.sin(q.pos * 2 * Math.PI)]), cls: P.map(q => 'f' + (q.s % 8 + 1)) }] });
      }
      parts.push({ t: 'bars', id: 'l', W: 380, title: 'keys per server (3000 keys)', max: Math.max(mx, ideal * 1.6), items: load.map((x, s) => ({ l: 'srv-' + String.fromCharCode(65 + s), v: x, c: 'k' + (s % 8 + 1), txt: x + (x > ideal * 1.3 ? ' hot' : '') })), line: { v: ideal, l: 'fair share' } });
      return {
        parts: [{ t: 'row', parts }],
        stats: [{ l: 'keys that move when server ' + (v.n + 1) + ' joins', v: (moved * 100).toFixed(1) + '%', c: moved > .5 ? 2 : 3 }, { l: 'ideal (1 / N+1)', v: (100 / (v.n + 1)).toFixed(1) + '%' }, { l: 'hottest server vs fair share', v: (mx / ideal).toFixed(2) + '×', c: mx / ideal > 1.3 ? 2 : 3 }],
        note: v.mode === 'mod' ? 'With <b>mod N</b>, changing N reshuffles almost every key: a cache cluster that grows by one node loses most of its hits at once.' : v.vn < 20 ? 'Few virtual nodes give lumpy arcs: some servers own far more of the ring. Slide virtual nodes up and watch the bars even out.' : 'Many virtual nodes per server smooth the load, and only ~1/(N+1) of keys move to the newcomer.',
      };
    },
  };

  /* ch 29 — token bucket */
  L.bucket = {
    title: 'Token bucket: a steady rate with room for bursts',
    controls: [
      { k: 'rate', l: 'refill (tokens/s)', min: 1, max: 20, step: 1, def: 5 },
      { k: 'cap', l: 'bucket size', min: 1, max: 40, step: 1, def: 10 },
      { k: 'pat', l: 'traffic', type: 'select', def: 'burst', opts: [['steady', 'steady 4/s'], ['burst', 'burst of 25 at t=2 s, then quiet'], ['spike', 'steady 3/s + spike of 15 at t=6 s'], ['flood', 'flood 12/s']] },
    ],
    compute(v) {
      const T = 10, arr = [];
      const every = (r, a, b) => { for (let t = a; t < b; t += 1 / r) arr.push(+t.toFixed(4)); };
      if (v.pat === 'steady') every(4, .1, T);
      else if (v.pat === 'burst') { for (let i = 0; i < 25; i++) arr.push(2 + i * .02); every(1, 5, T); }
      else if (v.pat === 'spike') { every(3, .1, T); for (let i = 0; i < 15; i++) arr.push(6 + i * .015); }
      else every(12, .05, T);
      arr.sort((a, b) => a - b);
      const r = C.tokenBucket({ rate: v.rate, cap: v.cap, arrivals: arr, T });
      return {
        parts: [{ t: 'plot', id: 'p', W: 680, H: 260, x: [0, T], y: [-2.5, v.cap + 1], xl: 'time (s)', yl: 'tokens in the bucket', xt: [0, 2, 4, 6, 8, 10].map(t => [t, String(t)]), yt: [[0, '0'], [v.cap, String(v.cap)]],
          series: [{ type: 'line', c: 1, pts: r.level, key: 'lvl' },
            { type: 'pts', key: 'ok', r: 3.2, pts: r.out.filter(o => o.ok).map(o => [o.t, -1]), cls: 'f3' },
            { type: 'pts', key: 'no', r: 3.2, pts: r.out.filter(o => !o.ok).map(o => [o.t, -2]), cls: 'f2' }] }],
        stats: [{ l: 'accepted', v: String(r.accepted), c: 3 }, { l: 'rejected (429)', v: String(arr.length - r.accepted), c: 2 }, { l: 'long-run limit', v: v.rate + '/s' }, { l: 'largest instant burst', v: String(v.cap) }],
        note: 'Green dots pass, red dots get <b>429 Too Many Requests</b>. The bucket size sets how big a burst you forgive; the refill rate sets the long-run average.',
      };
    },
  };

  /* ch 28 — quorums */
  L.quorum = {
    title: 'Quorums: when do reads see the latest write?',
    controls: [{ k: 'N', l: 'replicas N', min: 1, max: 9, step: 1, def: 3 }, { k: 'W', l: 'write quorum W', min: 1, max: 9, step: 1, def: 2 }, { k: 'R', l: 'read quorum R', min: 1, max: 9, step: 1, def: 2 }],
    compute(v) {
      const N = v.N, W = Math.min(v.W, N), R = Math.min(v.R, N), q = C.quorum(N, R, W);
      const row = Array.from({ length: N }, (_, i) => 'r' + (i + 1)), cls = {};
      row.forEach((_, i) => { const w = i < W, r = i >= N - R; cls['0,' + i] = w && r ? 'k3' : w ? 'k1' : r ? 'k6' : 'q0'; });
      return {
        parts: [{ t: 'grid', id: 'g', rows: [row], cls, cw: 58, ch: 40, title: 'blue = acknowledged the write · cyan = answered the read · green = both' }],
        stats: [{ l: 'R + W > N ?', v: q.strong ? 'yes: overlap ' + q.overlap : 'no', c: q.strong ? 3 : 2 }, { l: 'writes survive', v: q.writeTol + ' down' }, { l: 'reads survive', v: q.readTol + ' down' }],
        note: q.strong ? 'Every read set shares at least one replica with every write set, so some reply carries the newest version (pick it by version number).' : 'A read can miss every replica that took the write: <b>stale reads are possible</b>. Fine for likes, wrong for a bank balance.',
      };
    },
  };

  /* ch 30 — retries */
  L.backoff = {
    title: 'Retries: exponential backoff, with and without jitter',
    controls: [
      { k: 'base', l: 'base (ms)', min: 10, max: 500, step: 10, def: 100 },
      { k: 'cap', l: 'cap (ms)', min: 500, max: 20000, step: 500, def: 8000 },
      { k: 'jit', l: 'jitter', type: 'select', def: 'none', opts: [['none', 'none'], ['full', 'full: random(0, d)'], ['equal', 'equal: d/2 + random(0, d/2)']] },
    ],
    compute(v) {
      const clients = 24, tries = 6, pts = [], cls = [], hist = {};
      for (let c = 0; c < clients; c++) {
        const d = C.backoff(v.base, v.cap, tries, v.jit, c + 1); let t = 0;
        d.forEach((x, i) => { t += x; pts.push([t / 1000, c]); cls.push('f' + (i % 8 + 1)); const b = Math.floor(t / 100); hist[b] = (hist[b] || 0) + 1; });
      }
      const peak = Math.max(...Object.values(hist)), Tm = Math.max(...pts.map(p => p[0])) * 1.05;
      return {
        parts: [{ t: 'plot', id: 'p', W: 680, H: 280, x: [0, Tm], y: [-1, clients], xl: 'seconds after the outage', yl: 'client', xt: [0, .25, .5, .75, 1].map(f => [f * Tm, (f * Tm).toFixed(1)]), yt: [[0, '1'], [clients - 1, String(clients)]],
          series: [{ type: 'pts', key: 'r', r: 3.4, pts, cls }] }],
        stats: [{ l: 'busiest 100 ms window', v: peak + ' retries', c: peak > clients / 2 ? 2 : 3 }, { l: 'clients', v: String(clients) }],
        note: v.jit === 'none' ? 'Without jitter every client retries at the same instants: vertical stripes are a <b>thundering herd</b> hitting a service that is trying to recover.' : 'Jitter smears retries across time, so the recovering service sees a trickle instead of synchronized waves.',
      };
    },
  };

  /* ch 33 / 36 / 45 — KV-cache memory */
  const MODELS = { 'llama2-7b': ['Llama-2-7B (MHA)', 32, 32, 128, 6.7e9], 'llama3-8b': ['Llama-3-8B (GQA 8)', 32, 8, 128, 8.0e9], 'mistral-7b': ['Mistral-7B (GQA 8)', 32, 8, 128, 7.2e9], 'llama3-70b': ['Llama-3-70B (GQA 8)', 80, 8, 128, 70.6e9] };
  L.kvcache = {
    title: 'KV cache: how much GPU memory does a conversation hold?',
    controls: [
      { k: 'm', l: 'model', type: 'select', def: 'llama3-8b', opts: Object.keys(MODELS).map(k => [k, MODELS[k][0]]) },
      { k: 'seq', l: 'context (tokens)', min: 9, max: 17, step: .5, def: 13, map: e => Math.round(2 ** e), fmt: x => num(x) },
      { k: 'b', l: 'concurrent sequences', min: 1, max: 256, step: 1, def: 16 },
      { k: 'kv', l: 'KV dtype', type: 'select', def: '2', opts: [['2', 'BF16 (2 bytes)'], ['1', 'FP8 (1 byte)'], ['0.5', 'INT4 (½ byte)']] },
      { k: 'wb', l: 'weights', type: 'select', def: '2', opts: [['2', 'BF16'], ['1', 'FP8 / INT8'], ['0.5', 'INT4']] },
      { k: 'gpu', l: 'GPU memory', type: 'select', def: '80', opts: [['24', '24 GB'], ['48', '48 GB'], ['80', '80 GB'], ['141', '141 GB']] },
    ],
    compute(v) {
      const [name, Ly, kvh, hd, P] = MODELS[v.m];
      const per = C.kvBytes({ layers: Ly, kvHeads: kvh, headDim: hd, seq: 1, batch: 1, bytes: +v.kv });
      const kv = per * v.seq * v.b, w = P * +v.wb, mem = +v.gpu * 1e9, free = mem - w - kv;
      return {
        parts: [{ t: 'bars', id: 'm', W: 640, max: Math.max(mem, w + kv), title: name + ' on one ' + v.gpu + ' GB GPU', items: [
          { l: 'weights', v: w, c: 'k1', txt: bytes(w) }, { l: 'KV cache', v: kv, c: kv + w > mem ? 'k2' : 'k5', txt: bytes(kv) }, { l: 'left over', v: Math.max(free, 1), c: free > 0 ? 'k3' : 'k2', txt: free > 0 ? bytes(free) : 'does not fit' }],
          line: { v: mem, l: 'capacity' } }],
        stats: [{ l: 'KV bytes per token', v: bytes(per, true), c: 5 }, { l: 'per sequence', v: bytes(per * v.seq) }, { l: 'max sequences that fit', v: String(Math.max(0, Math.floor((mem - w) / (per * v.seq)))), c: 3 }],
        note: 'Per token: 2 (K and V) × layers × KV heads × head dim × bytes. Grouped-query attention (8 KV heads instead of 32) cuts it 4×; that is why newer models serve far more users per GPU.',
      };
    },
  };

  /* ch 45 — quantization */
  const TENSOR = [0.12, -0.31, 0.05, 0.44, -0.08, 0.27, -0.52, 0.18, 0.02, -0.21, 0.36, -0.14, 0.09, -0.47, 0.23, 0.31];
  L.quant = {
    title: 'Quantize a tensor: bits, symmetric vs asymmetric, and the outlier problem',
    controls: [
      { k: 'bits', l: 'bits', min: 2, max: 8, step: 1, def: 4 },
      { k: 'mode', l: 'scheme', type: 'select', def: 'sym', opts: [['sym', 'symmetric (zero-point 0)'], ['asym', 'asymmetric (min/max)']] },
      { k: 'out', l: 'add one outlier (8.0)', type: 'toggle', def: false },
      { k: 'g', l: 'scale per', type: 'select', def: '16', opts: [['16', 'whole tensor'], ['4', 'group of 4']] },
    ],
    compute(v) {
      const xs = TENSOR.slice(); if (v.out) xs[6] = 8.0;
      const g = +v.g, dq = [], codes = [], scales = [];
      for (let i = 0; i < xs.length; i += g) { const r = C.quantize(xs.slice(i, i + g), v.bits, v.mode); dq.push(...r.dq); codes.push(...r.q); scales.push(r.scale); }
      const mse = xs.reduce((s, x, i) => s + (x - dq[i]) ** 2, 0) / xs.length, sig = xs.reduce((s, x) => s + x * x, 0) / xs.length;
      const nonOut = xs.map((x, i) => [x, dq[i]]).filter((_, i) => !(v.out && i === 6));
      const zeroed = nonOut.filter(([x, d]) => Math.abs(x) > .04 && d === 0).length;
      const cls = {}; codes.forEach((c, i) => { cls['0,' + i] = v.out && i === 6 ? 'k2' : 'q' + (Math.floor(i / g) % 2 ? 6 : 1); cls['1,' + i] = 'q0'; cls['2,' + i] = Math.abs(xs[i] - dq[i]) > .1 ? 'k2' : Math.abs(xs[i] - dq[i]) > .03 ? 'q4' : 'q3'; });
      return {
        parts: [{ t: 'grid', id: 'q', rows: [xs.map(x => x.toFixed(2)), codes, dq.map(x => x.toFixed(2))], rl: ['fp value', 'int code', 'dequant'], cls, cw: 44, ch: 30, small: true }],
        stats: [{ l: 'scale' + (g < 16 ? 's' : ''), v: scales.map(s => s.toPrecision(2)).join(' · ') }, { l: 'SQNR', v: (10 * Math.log10(sig / Math.max(mse, 1e-30))).toFixed(1) + ' dB', c: mse > .005 ? 2 : 3 }, { l: 'small weights flushed to 0', v: zeroed + ' / ' + nonOut.length, c: zeroed ? 2 : 3 }],
        note: v.out && g === 16 ? 'One outlier stretches the scale for <b>everyone</b>: the ordinary weights collapse onto a few codes (or zero). Switch to per-group scales and only the outlier’s group pays.' : 'Each extra bit halves the step size (about +6 dB SQNR). Asymmetric spends the grid on [min, max]; symmetric keeps zero exact and is cheaper in kernels.',
      };
    },
  };

  /* ch 38 / 42 / 45 — roofline */
  const GPUS = { a100: ['A100 SXM 80 GB', 312e12, 2.039e12], h100: ['H100 SXM', 989e12, 3.35e12] };
  L.roofline = {
    title: 'Roofline: is this kernel compute-bound or memory-bound?',
    controls: [
      { k: 'g', l: 'GPU (dense BF16)', type: 'select', def: 'h100', opts: Object.keys(GPUS).map(k => [k, GPUS[k][0]]) },
      { k: 'op', l: 'operation', type: 'select', def: 'decode', opts: [['add', 'elementwise add (BF16)'], ['decode', 'LLM decode: GEMV over weights'], ['gemm', 'square GEMM 4096³'], ['attn', 'attention prefill, seq 4096']] },
      { k: 'b', l: 'batch (decode)', min: 1, max: 512, step: 1, def: 1 },
    ],
    compute(v) {
      const [name, peak, bw] = GPUS[v.g];
      const ai = v.op === 'add' ? 1 / 3 : v.op === 'decode' ? v.b : v.op === 'gemm' ? 4096 / 3 : 4096 / 4;
      const att = C.roofline({ peak, bw, ai }), ridge = peak / bw;
      const X = a => Math.log10(a), Y = f => Math.log10(f / 1e12);
      const curve = []; for (let e = -1; e <= 4; e += .05) curve.push([e, Y(Math.min(peak, bw * 10 ** e))]);
      return {
        parts: [{ t: 'plot', id: 'p', W: 640, H: 300, x: [-1, 4], y: [-1, 3.2], xl: 'arithmetic intensity, FLOP / byte (log)', yl: 'TFLOP/s (log)',
          xt: [[-1, '0.1'], [0, '1'], [1, '10'], [2, '100'], [3, '1000'], [4, '10⁴']], yt: [[-1, '0.1'], [0, '1'], [1, '10'], [2, '100'], [3, '1000']],
          vlines: [X(ridge)], series: [{ type: 'line', c: 1, pts: curve, key: 'roof', l: 'roof' }, { type: 'pts', key: 'op', r: 7, pts: [[X(ai), Y(att)]], cls: ai < ridge ? 'f2' : 'f3' }] }],
        stats: [{ l: 'intensity', v: num(ai) + ' FLOP/B' }, { l: 'ridge point', v: num(ridge) + ' FLOP/B' }, { l: 'attainable', v: num(att / 1e12) + ' TFLOP/s', c: ai < ridge ? 2 : 3 }, { l: 'bound by', v: ai < ridge ? 'memory' : 'compute', c: ai < ridge ? 2 : 3 }],
        note: v.op === 'decode' ? 'At batch 1 each weight byte is read for ~1 FLOP: decode is memory-bound, which is why <b>weight quantization speeds up decoding</b> and why batching helps until you cross the ridge.' : 'Left of the dashed ridge you are paying for bytes; right of it, for FLOPs. Fusion and lower precision move a kernel right; tiling keeps it there.',
      };
    },
  };

  /* ch 36 / 43 — sampling */
  const VOCAB = [' Paris', ' the', ' a', ' located', ' Lyon', ' not', ' famous', ' Marseille', ' home', ' beautiful'];
  const LOGITS = [9.1, 6.2, 5.6, 5.0, 4.1, 3.8, 3.2, 2.9, 2.6, 2.4];
  L.sampling = {
    title: 'Next-token sampling: temperature, top-k, top-p',
    controls: [
      { k: 't', l: 'temperature', min: .05, max: 3, step: .05, def: 1 },
      { k: 'k', l: 'top-k', min: 1, max: 10, step: 1, def: 10 },
      { k: 'p', l: 'top-p', min: .05, max: 1, step: .01, def: 1 },
    ],
    compute(v) {
      const r = C.sampling(LOGITS, v.t, v.k, v.p);
      const ent = -r.pf.reduce((s, q) => s + (q > 0 ? q * Math.log2(q) : 0), 0);
      return {
        parts: [{ t: 'row', parts: [
          { t: 'bars', id: 'a', W: 330, max: 1, title: 'softmax(logits / T)', items: VOCAB.map((w, i) => ({ l: w, v: Math.max(r.p[i], 1e-4), c: 'q1', txt: (r.p[i] * 100).toFixed(1) + '%' })) },
          { t: 'bars', id: 'b', W: 330, max: 1, title: 'after top-k / top-p, renormalised', items: VOCAB.map((w, i) => ({ l: w, v: Math.max(r.pf[i], 1e-4), c: r.pf[i] > 0 ? 'k1' : 'q0', txt: r.pf[i] > 0 ? (r.pf[i] * 100).toFixed(1) + '%' : 'cut' })) }] }],
        stats: [{ l: 'tokens still possible', v: String(r.keep.length), c: 1 }, { l: 'entropy', v: ent.toFixed(2) + ' bits' }],
        note: '“The capital of France is…” Low temperature sharpens toward greedy decoding; high temperature flattens. Top-k keeps a fixed count; top-p keeps the smallest set whose mass reaches p.',
      };
    },
  };

  /* ch 37 — IoU */
  L.iou = {
    title: 'Intersection over union, and what NMS does with it',
    controls: [{ k: 'dx', l: 'shift B right', min: 0, max: 200, step: 2, def: 60 }, { k: 'dy', l: 'shift B down', min: 0, max: 200, step: 2, def: 30 }, { k: 's', l: 'B size', min: 40, max: 220, step: 2, def: 150 }, { k: 'th', l: 'NMS threshold', min: .1, max: .9, step: .05, def: .5 }],
    compute(v) {
      const A = [60, 60, 210, 210], B = [60 + v.dx, 60 + v.dy, 60 + v.dx + v.s, 60 + v.dy + v.s], u = C.iou(A, B);
      return {
        parts: [{ t: 'plot', id: 'p', W: 440, H: 330, x: [0, 440], y: [0, 330], flipY: true, rects: [{ r: A, c: 'k1', l: 'A 0.92' }, { r: B, c: u > v.th ? 'k2 dropped' : 'k3', l: 'B 0.81' }], series: [] }],
        stats: [{ l: 'IoU', v: u.toFixed(3), c: u > v.th ? 2 : 3 }, { l: 'NMS keeps B?', v: u > v.th ? 'no: suppressed' : 'yes', c: u > v.th ? 2 : 3 }],
        note: 'IoU = area(A ∩ B) / area(A ∪ B). NMS keeps the higher-scoring box and drops any other box of the same class whose IoU with it exceeds the threshold.',
      };
    },
  };

  /* ch 40 — spot the bug (reviewing generated code) */
  const BUGS = {
    bisect: { t: 'binary search for the first index with a[i] ≥ x', lines: ['def lower_bound(a, x):', '    lo, hi = 0, len(a) - 1', '    while lo < hi:', '        mid = (lo + hi) // 2', '        if a[mid] < x:', '            lo = mid', '        else:', '            hi = mid', '    return lo'],
      bugs: { 2: 'hi should start at len(a): x may belong after every element.', 6: 'lo = mid never moves when hi = lo + 1: infinite loop. It must be lo = mid + 1.' } },
    softmax: { t: 'a numerically “safe” softmax', lines: ['import numpy as np', 'def softmax(z):', '    e = np.exp(z)', '    return e / e.sum()', '', 'def log_softmax(z):', '    return np.log(softmax(z))'],
      bugs: { 3: 'exp of a large logit overflows to inf; subtract z.max() first.', 7: 'log(softmax) underflows to −inf for tiny probabilities; use z − max − log(sum(exp(z − max))).' } },
    window: { t: 'longest substring with at most k distinct characters', lines: ['from collections import Counter', 'def longest_k(s, k):', '    cnt, left, best = Counter(), 0, 0', '    for right, ch in enumerate(s):', '        cnt[ch] += 1', '        if len(cnt) > k:', '            cnt[s[left]] -= 1', '            left += 1', '        best = max(best, right - left + 1)', '    return best'],
      bugs: { 6: 'if must be while: one step left may not restore the invariant.', 7: 'a count that reaches 0 must be deleted, or len(cnt) never drops.' } },
    attention: { t: 'causal self-attention for one head', lines: ['def attention(q, k, v, mask):', '    s = q @ k.T / k.shape[-1]', '    p = softmax(s, axis=-1)', '    p = np.where(mask, p, 0.0)', '    return p @ v'],
      bugs: { 2: 'scale by sqrt(d), not d: dividing by d shrinks the logits and flattens attention.', 4: 'masking after softmax leaves rows that no longer sum to 1; mask the scores with −inf before softmax.' } },
    lru: { t: 'an LRU cache', lines: ['from collections import OrderedDict', 'class LRU:', '    def __init__(self, cap):', '        self.cap, self.d = cap, OrderedDict()', '    def get(self, k):', '        return self.d.get(k, -1)', '    def put(self, k, v):', '        self.d[k] = v', '        self.d.move_to_end(k)', '        if len(self.d) > self.cap:', '            self.d.popitem(last=True)'],
      bugs: { 6: 'a read must refresh recency: move_to_end(k) when k is present.', 11: 'last=True evicts the most recent entry; the least recent is popitem(last=False).' } },
  };
  L.spotbug = {
    title: 'Spot the bug: review this generated code',
    custom(body, given, el) {
      const pick = el.dataset.set || given.set || 'bisect';
      const sel = h('select'); Object.keys(BUGS).forEach(k => { const o = h('option', null, BUGS[k].t); o.value = k; sel.append(o); }); sel.value = pick;
      const ctl = h('div', 'lab-ctl'), lab = h('label'); lab.append(h('span', null, 'snippet'), sel); ctl.append(lab);
      const code = h('div', 'bug-code'), btn = h('button', 'lb', 'Check my review'), reset = h('button', 'lb', 'Reset'), note = h('p', 'lab-note');
      btn.type = reset.type = 'button'; ctl.append(btn, reset);
      code.setAttribute('role', 'list');
      body.append(ctl, code, note);
      let flagged = new Set();
      const draw = () => {
        const b = BUGS[sel.value]; flagged = new Set(); note.textContent = 'Click every line you would flag in review, then check. There are ' + Object.keys(b.bugs).length + ' bugs.';
        code.replaceChildren(...b.lines.map((ln, i) => {
          const d = h('div', null, ln || ' '); d.dataset.l = i + 1; d.tabIndex = 0; d.setAttribute('role', 'listitem');
          const tog = () => { if (flagged.has(i + 1)) flagged.delete(i + 1); else flagged.add(i + 1); d.classList.toggle('flag'); };
          d.addEventListener('click', tog); d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
          return d;
        }));
      };
      btn.addEventListener('click', () => {
        const b = BUGS[sel.value], rows = Array.from(code.children); let hit = 0;
        rows.forEach((d, i) => { d.classList.remove('flag'); const ln = i + 1, bug = b.bugs[ln];
          if (bug && flagged.has(ln)) { d.classList.add('hit'); hit++; } else if (bug) d.classList.add('missed'); else if (flagged.has(ln)) d.classList.add('miss'); });
        note.innerHTML = '<b>' + hit + ' of ' + Object.keys(b.bugs).length + ' found.</b> ' + Object.keys(b.bugs).map(k => 'Line ' + k + ': ' + b.bugs[k]).join(' ');
      });
      reset.addEventListener('click', draw); sel.addEventListener('change', draw);
      draw();
    },
  };

  /* ─────────────────────────────────────────────── boot ── */
  const boot = () => document.querySelectorAll('.lab[data-lab]:not(.is-live)').forEach(mount);
  if (document.readyState === 'complete') boot();
  else { document.addEventListener('DOMContentLoaded', boot); window.addEventListener('load', boot); }
  L.mount = mount;
})();
