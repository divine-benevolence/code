/* Code — The Interview Guide · figures.
   Draws the frames that iv-core.js (and the stories below) produce, and
   wraps them in a player: play / step / scrub, the code with the current
   line lit, a note per step, and inputs you can edit.

   Markup (no inline styles in content):
     <div class="trace" data-trace="twoSumSorted"></div>      a stepped trace
     <figure class="plate" data-plate="bigO"><div class="fig"></div>
       <figcaption>…</figcaption></figure>                     a still figure

   Rendering is keyed: every element carries a key, so a pointer that moves
   from cell 2 to cell 3 is the same <g> sliding (CSS transition on
   transform), not a new one popping in. */
(function () {
  'use strict';
  const C = window.IVC;
  if (!C) return;
  const NS = 'http://www.w3.org/2000/svg';
  const F = {};
  window.IVF = F;

  /* ───────────────────────────────────────── tiny keyed virtual DOM ── */
  const v = (tag, a, kids) => ({ tag, a: a || {}, kids: kids == null ? [] : kids });
  function patch(parent, list) {
    const old = new Map();
    Array.from(parent.childNodes).forEach(n => { if (n.nodeType === 1 && n.dataset && n.dataset.k) old.set(n.dataset.k, n); else n.remove(); });
    let prev = null;
    list.forEach((vn, i) => {
      if (vn == null) return;
      const key = vn.a.key != null ? String(vn.a.key) : '_' + i;
      let el = old.get(key);
      if (el && el.tagName.toLowerCase() !== vn.tag.toLowerCase()) { el.remove(); el = null; }
      if (!el) { el = document.createElementNS(NS, vn.tag); el.dataset.k = key; }
      old.delete(key);
      const seen = { 'data-k': 1 };
      Object.keys(vn.a).forEach(k => {
        if (k === 'key') return;
        const val = vn.a[k];
        if (val == null || val === false) return;
        seen[k] = 1;
        if (k === 'style') { if (el.getAttribute('style') !== val) el.setAttribute('style', val); return; }
        const s = String(val);
        if (el.getAttribute(k) !== s) el.setAttribute(k, s);
      });
      Array.from(el.attributes).forEach(at => { if (!seen[at.name]) el.removeAttribute(at.name); });
      if (typeof vn.kids === 'string' || typeof vn.kids === 'number') { const t = String(vn.kids); if (el.textContent !== t) el.textContent = t; }
      else patch(el, vn.kids);
      const want = prev ? prev.nextSibling : parent.firstChild;
      if (want !== el) parent.insertBefore(el, want);
      prev = el;
    });
    old.forEach(n => n.remove());
  }
  F.patch = patch;
  F.v = v;

  /* ─────────────────────────────────────────────── class helpers ── */
  /* core speaks k1..k8 (solid), q0..q8 (tint), dim, w (blank), x (masked) */
  const cellCls = c => {
    const out = ['cell'];
    String(c || '').split(/\s+/).filter(Boolean).forEach(t => {
      let m;
      if ((m = t.match(/^k(\d)$/))) out.push('f' + m[1]);
      else if ((m = t.match(/^q(\d)$/))) out.push('t' + m[1]);
      else if ((m = t.match(/^h(\d)$/))) out.push('heat', 'h' + m[1]);
      else if (t === 'x') out.push('mask');
      else if (t === 'w' || t === 'heat') { /* plain */ }
      else out.push(t);
    });
    return out.join(' ');
  };
  const strokeOf = c => typeof c === 'number' ? 's' + c : '';
  const tw = (s, px) => String(s).length * (px || 8.4);
  const esc = s => String(s);
  const isNum = x => typeof x === 'number' && isFinite(x);
  const fmtv = x => isNum(x) && !Number.isInteger(x) ? C.fmt(x) : (x == null ? '' : String(x));

  /* ───────────────────────────────────────────── part: array tape ── */
  function measureArr(p) {
    const vals = p.vals || [];
    const cw = p.w || Math.max(36, Math.min(64, Math.max(...vals.map(x => tw(fmtv(x), 8.6)), 10) + 18));
    const rows = {};
    (p.ptrs || []).forEach(q => { rows[q.i] = (rows[q.i] || 0) + 1; });
    const pr = Math.max(0, ...Object.values(rows));
    const bh = p.bars ? 120 : 0;
    return { w: Math.max(cw * Math.max(vals.length, 1), tw(p.label || '', 7) + 10) + 4, h: 18 + bh + 36 + (p.idx || p.idx1 ? 15 : 0) + pr * 21 + (p.ranges && p.ranges.some(r => r.l) ? 0 : 0) + 6, cw, pr };
  }
  function drawArr(p, ox, oy, D, key) {
    const vals = p.vals || [], cw = D.cw, out = [];
    const ch = 36, y0 = oy + 18 + (p.bars ? 120 : 0), cls = p.cls || {};
    if (p.label) out.push(v('text', { key: key + 'L', class: 'lbl', x: ox, y: oy + 8 }, p.label));
    (p.ranges || []).forEach((r, j) => {
      if (r.a > r.b || r.a < 0) return;
      const x1 = ox + r.a * cw - 3, x2 = ox + (r.b + 1) * cw + 3;
      out.push(v('rect', { key: key + 'R' + j, class: 'range n f' + (r.c || 6) + ' s' + (r.c || 6), x: 0, y: 0, width: x2 - x1, height: ch + 8, rx: 9,
        style: 'transform:translate(' + x1 + 'px,' + (y0 - 4) + 'px)' }));
      if (r.l) out.push(v('text', { key: key + 'RL' + j, class: 'sm n', x: 0, y: 0, style: 'transform:translate(' + (x1 + 4) + 'px,' + (y0 - 10) + 'px)' }, r.l));
    });
    if (p.bars) {
      const hi = Math.max(1, ...vals.map((x, i) => (+x || 0) + ((p.water && p.water[i]) || 0)));
      const sc = 108 / hi, base = y0 - 4;
      vals.forEach((x, i) => {
        const hgt = Math.max(0, (+x || 0) * sc), wv = ((p.water && p.water[i]) || 0) * sc;
        const c = cls[i] && /^k(\d)/.test(cls[i]) ? 'f' + cls[i][1] : 'f0';
        out.push(v('rect', { key: key + 'b' + i, class: 'vbar ' + c, x: ox + i * cw + 4, y: base - hgt, width: cw - 8, height: hgt, rx: 3 }));
        if (wv > 0) out.push(v('rect', { key: key + 'wt' + i, class: 'water', x: ox + i * cw + 4, y: base - hgt - wv, width: cw - 8, height: wv, rx: 3 }));
        else out.push(v('rect', { key: key + 'wt' + i, class: 'water', x: ox + i * cw + 4, y: base - hgt, width: cw - 8, height: 0 }));
      });
    }
    vals.forEach((x, i) => {
      const c = cls[i] === 'dim' ? 'cell dim' : cellCls(cls[i]);
      out.push(v('g', { key: key + 'c' + i, class: 'n', style: 'transform:translate(' + (ox + i * cw) + 'px,' + y0 + 'px)' }, [
        v('rect', { class: c + (p.ghost && !cls[i] ? '' : ''), x: 1, y: 0, width: cw - 2, height: ch, rx: 7 }),
        v('text', { class: 'v', x: cw / 2, y: ch / 2 + 1 }, fmtv(x)),
      ]));
      if (p.idx || p.idx1) out.push(v('text', { key: key + 'i' + i, class: 'ix', x: ox + i * cw + cw / 2, y: y0 + ch + 9 }, String(p.idx1 ? i + 1 : i)));
    });
    const stack = {};
    (p.ptrs || []).forEach(q => {
      const r = stack[q.i] = (stack[q.i] || 0) + 1;
      const cx = ox + (q.i + .5) * cw, cy = y0 + ch + (p.idx || p.idx1 ? 16 : 4) + (r - 1) * 21;
      out.push(v('g', { key: key + 'p' + q.l, class: 'n ptr c' + (q.c || 1), style: 'transform:translate(' + cx + 'px,' + cy + 'px)' }, [
        v('path', { class: 'f' + (q.c || 1), d: 'M0 0 L6 8 L-6 8 Z' }),
        v('text', { class: 'lbl mid pl', x: 0, y: 15 }, q.l),
      ]));
    });
    return out;
  }

  /* ─────────────────────────────────────────────── part: grid ── */
  function measureGrid(p) {
    const rows = p.rows || [], nC = Math.max(1, ...rows.map(r => r.length)), cw = p.cw || 34, ch = p.ch || 32;
    const rlw = p.rl ? (p.rlw || Math.max(22, ...p.rl.map(s => tw(s, 7.2))) + 8) : 0;
    const rrw = p.rr ? Math.max(...p.rr.map(s => tw(s, 7.4))) + 12 : 0;
    const top = (p.title ? 18 : 0) + (p.cl ? 18 : 0);
    const xs = [0]; for (let c = 0; c < nC; c++) xs.push(xs[c] + ((p.cws && p.cws[c]) || cw));
    return { w: Math.max(rlw + xs[nC] + rrw, p.title ? tw(p.title, 7) : 0) + 2, h: top + rows.length * ch + 6, cw, ch, rlw, top, xs };
  }
  function drawGrid(p, ox, oy, D, key) {
    const out = [], rows = p.rows || [], cls = p.cls || {}, { cw, ch, rlw, top } = D;
    const X = c => (D.xs ? D.xs[c] : c * cw), CW = c => (D.xs ? D.xs[c + 1] - D.xs[c] : cw);
    if (p.title) out.push(v('text', { key: key + 'T', class: 'lbl', x: ox, y: oy + 8 }, p.title));
    const gx = ox + rlw, gy = oy + top;
    (p.cl || []).forEach((s, c) => out.push(v('text', { key: key + 'cl' + c, class: 'ix', x: gx + X(c) + CW(c) / 2, y: gy - 9 }, s)));
    (p.rl || []).forEach((s, r) => out.push(v('text', { key: key + 'rl' + r, class: 'sm end', x: gx - 7, y: gy + r * ch + ch / 2 }, s)));
    (p.rr || []).forEach((s, r) => out.push(v('text', { key: key + 'rr' + r, class: 'sm', x: gx + X((rows[r] || []).length) + 8, y: gy + r * ch + ch / 2 }, s)));
    rows.forEach((row, r) => row.forEach((val, c) => {
      const k = cls[r + ',' + c] || '';
      const w = CW(c);
      out.push(v('g', { key: key + 'g' + r + '_' + c, transform: 'translate(' + (gx + X(c)) + ',' + (gy + r * ch) + ')' }, [
        v('rect', { class: cellCls(k), x: 1, y: 1, width: w - 2, height: ch - 2, rx: 5 }),
        v('text', { class: 'v gv' + (/dimtxt/.test(k) ? ' dimtxt' : '') + (p.small ? ' small' : ''), x: w / 2, y: ch / 2 + 1 }, fmtv(val)),
      ]));
    }));
    (p.arrows || []).forEach((ar, j) => {
      const [r1, c1, r2, c2, col] = ar;
      const x1 = gx + c1 * cw + cw / 2, y1 = gy + r1 * ch + ch / 2, x2 = gx + c2 * cw + cw / 2, y2 = gy + r2 * ch + ch / 2;
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, sh = Math.min(13, L / 3);
      const ax = x1 + dx / L * sh, ay = y1 + dy / L * sh, bx = x2 - dx / L * sh, by = y2 - dy / L * sh;
      out.push(v('path', { key: key + 'a' + j, class: 'arrow s' + (col || 1), d: 'M' + ax + ' ' + ay + ' L' + bx + ' ' + by, 'marker-end': 'url(#ivah' + (col || 1) + ')' }));
    });
    return out;
  }

  /* ─────────────────────────────────────────── part: key → value ── */
  function layoutKV(p) {
    const items = p.items || [], maxW = p.maxW || 600;
    let x = 0, y = 18, w = 0;
    const pos = items.map(it => {
      const bw = tw(it[0], 7.6) + tw(it[1], 7.6) + 30;
      if (x + bw > maxW && x > 0) { x = 0; y += 30; }
      const r = { x, y, bw }; x += bw + 8; w = Math.max(w, x); return r;
    });
    return { pos, w: Math.max(w, tw(p.label || '', 7) + 8, 40), h: y + 30 };
  }
  function measureKV(p) { const L = layoutKV(p); return { w: L.w, h: L.h }; }
  function drawKV(p, ox, oy, D, key) {
    const L = layoutKV(p), out = [];
    if (p.label) out.push(v('text', { key: key + 'L', class: 'lbl', x: ox, y: oy + 8 }, p.label));
    (p.items || []).forEach((it, i) => {
      const q = L.pos[i], kw = tw(it[0], 7.6) + 12;
      out.push(v('g', { key: key + 'kv' + it[0], class: 'n kv', style: 'transform:translate(' + (ox + q.x) + 'px,' + (oy + q.y) + 'px)' }, [
        v('rect', { class: cellCls(it[2] || 'q0'), x: 0, y: 0, width: q.bw, height: 24, rx: 12 }),
        v('text', { class: 'kvk', x: 8, y: 12.5 }, String(it[0])),
        v('text', { class: 'kvv', x: kw + 4, y: 12.5 }, '→ ' + fmtv(it[1])),
      ]));
    });
    if (!(p.items || []).length) out.push(v('text', { key: key + 'E', class: 'sm', x: ox, y: oy + 30 }, '(empty)'));
    return out;
  }

  /* ───────────────────────────────────────────── part: graph ── */
  function measureGraph(p) { return { w: p.W || 400, h: p.H || 240 }; }
  function nodeFill(c) {
    if (!c || c === 'q0') return { f: 'cellf', s: 'line2' };
    let m = String(c).match(/^k(\d)/); if (m) return { f: 'f' + m[1], s: 's' + m[1], solid: true };
    m = String(c).match(/^q(\d)/); if (m) return { f: 't' + m[1], s: 's' + m[1] };
    return { f: 'cellf', s: 'line2' };
  }
  function drawGraph(p, ox, oy, D, key) {
    const out = [], r = p.r || 20, byId = {};
    (p.nodes || []).forEach(n => { byId[n.id] = n; });
    (p.edges || []).forEach((e, j) => {
      const a = byId[e.a], b = byId[e.b];
      if (!a || !b || e.c === 'hide' || a.c === 'hide' || b.c === 'hide') return;
      const x1 = ox + a.x, y1 = oy + a.y, x2 = ox + b.x, y2 = oy + b.y;
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const ra = a.sq ? r * .9 : r, rb = b.sq ? r * .9 : r;
      const bend = e.bend || 0, mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
      const sx = x1 + ux * ra, sy = y1 + uy * ra, ex = x2 - ux * (rb + (e.dir ? 3 : 0)), ey = y2 - uy * (rb + (e.dir ? 3 : 0));
      const col = typeof e.c === 'number' && e.c > 0 ? e.c : 0;
      const d = bend ? 'M' + sx + ' ' + sy + ' Q' + mx + ' ' + my + ' ' + ex + ' ' + ey : 'M' + sx + ' ' + sy + ' L' + ex + ' ' + ey;
      out.push(v('path', { key: key + 'e' + e.a + '-' + e.b + '-' + j, class: 'edge' + (col ? ' on s' + col : '') + (e.c === 'dim' ? ' dim' : '') + (e.dash ? ' dash' : ''),
        d, 'marker-end': e.dir ? 'url(#ivah' + (col || 0) + ')' : null, 'marker-start': e.dir === 2 ? 'url(#ivahs' + (col || 0) + ')' : null }));
      if (e.l != null && e.l !== '') {
        out.push(v('g', { key: key + 'el' + e.a + '-' + e.b + '-' + j, transform: 'translate(' + mx + ',' + my + ')' }, [
          v('rect', { class: 'elbg', x: -tw(e.l, 7) / 2 - 4, y: -9, width: tw(e.l, 7) + 8, height: 18, rx: 6 }),
          v('text', { class: 'sm mid el', x: 0, y: 0.5 }, String(e.l)),
        ]));
      }
    });
    (p.nodes || []).forEach(n => {
      if (n.c === 'hide') return;
      const nf = nodeFill(n.c), x = ox + n.x, y = oy + n.y;
      const kids = [n.sq ? v('rect', { class: nf.f + ' ' + nf.s + ' nb', x: -r * .95, y: -r * .8, width: r * 1.9, height: r * 1.6, rx: 7 })
                         : v('circle', { class: nf.f + ' ' + nf.s + ' nb', r }),
        v('text', { class: 'v' + (nf.solid ? ' on' : '') + (p.small ? ' small' : ''), x: 0, y: 1 }, String(n.l))];
      if (n.sub) kids.push(v('text', { class: 'sm mid', x: 0, y: r + 11 }, n.sub));
      if (n.tag) kids.push(v('text', { class: 'tag-t mid ' + (nf.s || ''), x: 0, y: -r - 9 }, n.tag));
      out.push(v('g', { key: key + 'n' + n.id, class: 'n node', style: 'transform:translate(' + x + 'px,' + y + 'px)' }, kids));
    });
    return out;
  }

  /* ───────────────────────────────────────────── part: tree ── */
  function treeToGraph(p) {
    const nodes = [], edges = [], cls = p.cls || {};
    if (p.heap) {
      const h = p.heap, n = h.length, depth = n ? Math.floor(Math.log2(n)) + 1 : 1, W = Math.max(280, Math.pow(2, depth - 1) * 52);
      h.forEach((val, i) => {
        const lv = Math.floor(Math.log2(i + 1)), pos = i + 1 - Math.pow(2, lv), slots = Math.pow(2, lv);
        nodes.push({ id: 'h' + i, x: (pos + .5) * W / slots, y: 26 + lv * 56, l: String(val), c: cls[i] || 'q0' });
        if (i) edges.push({ a: 'h' + ((i - 1) >> 1), b: 'h' + i });
      });
      return { t: 'graph', W, H: 26 + Math.max(1, depth) * 56, r: 18, nodes, edges };
    }
    const N = p.nodes || [], pos = {};
    let x = 0, maxD = 0;
    const walk = (u, d) => { if (u < 0 || !N[u]) return; walk(N[u].l, d + 1); pos[u] = [x++, d]; maxD = Math.max(maxD, d); walk(N[u].r, d + 1); };
    walk(p.root, 0);
    N.forEach(n => {
      if (!pos[n.id]) return;
      nodes.push({ id: 't' + n.id, x: 26 + pos[n.id][0] * 44, y: 26 + pos[n.id][1] * 56, l: String(n.v), c: cls[n.id] || 'q0' });
      [n.l, n.r].forEach(k => { if (k >= 0) edges.push({ a: 't' + n.id, b: 't' + k }); });
    });
    return { t: 'graph', W: Math.max(120, x * 44 + 8), H: 30 + (maxD + 1) * 56, r: 17, nodes, edges };
  }

  /* ────────────────────────────────────── part: lanes / timeline ── */
  function measureLanes(p) { return { w: 92 + (p.TW || 540) + 8, h: 22 + (p.lanes || []).length * 32 + 8 }; }
  function drawLanes(p, ox, oy, D, key) {
    const out = [], T = p.T || 10, TW = p.TW || 540, lx = ox + 92, sc = TW / T, lanes = p.lanes || [];
    const step = T <= 24 ? 1 : T <= 60 ? 5 : 10;
    for (let t = 0; t <= T; t += step) {
      out.push(v('line', { key: key + 'gl' + t, class: 'gridl', x1: lx + t * sc, x2: lx + t * sc, y1: oy + 16, y2: oy + 20 + lanes.length * 32 }));
      out.push(v('text', { key: key + 'gt' + t, class: 'ix', x: lx + t * sc, y: oy + 8 }, String(t)));
    }
    lanes.forEach((l, i) => out.push(v('text', { key: key + 'ln' + i, class: 'sm end lane-l', x: lx - 10, y: oy + 22 + i * 32 + 13 }, l)));
    (p.blocks || []).forEach((b, j) => {
      const x = lx + b.a * sc, w = Math.max(2, (b.b - b.a) * sc);
      out.push(v('g', { key: key + 'b' + j, class: 'n blk', style: 'transform:translate(' + x + 'px,' + (oy + 22 + b.lane * 32) + 'px)' }, [
        v('rect', { class: cellCls(b.c || 'q0'), x: 0, y: 0, width: w - 1.5, height: 26, rx: 6 }),
        w > tw(b.l || '', 7) + 6 ? v('text', { class: 'v small', x: w / 2, y: 13.5 }, b.l || '') : null,
      ].filter(Boolean)));
    });
    if (p.now != null) out.push(v('line', { key: key + 'now', class: 'now n', x1: 0, x2: 0, y1: oy + 16, y2: oy + 24 + lanes.length * 32, style: 'transform:translateX(' + (lx + p.now * sc) + 'px)' }));
    return out;
  }

  /* ────────────────────────────────────────── part: 2-D plot ── */
  function measurePlot(p) { return { w: p.W || 420, h: p.H || 300 }; }
  function drawPlot(p, ox, oy, D, key) {
    const out = [], W = p.W || 420, H = p.H || 300, m = { l: 34, r: 10, t: 10, b: 26 };
    const [x0, x1] = p.x || [0, 1], [y0, y1] = p.y || [0, 1];
    const X = x => ox + m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r);
    const Y = y => p.flipY ? oy + m.t + (y - y0) / (y1 - y0) * (H - m.t - m.b) : oy + H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
    out.push(v('rect', { key: key + 'frame', class: 'plotbg', x: ox + m.l, y: oy + m.t, width: W - m.l - m.r, height: H - m.t - m.b, rx: 6 }));
    (p.xt || []).forEach((t, i) => { out.push(v('text', { key: key + 'xt' + i, class: 'ix', x: X(t[0]), y: oy + H - 10 }, t[1])); out.push(v('line', { key: key + 'xg' + i, class: 'gridl', x1: X(t[0]), x2: X(t[0]), y1: oy + m.t, y2: oy + H - m.b })); });
    (p.yt || []).forEach((t, i) => { out.push(v('text', { key: key + 'yt' + i, class: 'ix end2', x: ox + m.l - 6, y: Y(t[0]) }, t[1])); out.push(v('line', { key: key + 'yg' + i, class: 'gridl', x1: ox + m.l, x2: ox + W - m.r, y1: Y(t[0]), y2: Y(t[0]) })); });
    if (p.xl) out.push(v('text', { key: key + 'xl', class: 'sm', x: ox + W - m.r, y: oy + H - 2, 'text-anchor': 'end' }, p.xl));
    if (p.yl) out.push(v('text', { key: key + 'yl', class: 'sm', x: ox + m.l + 4, y: oy + m.t + 8 }, p.yl));
    (p.vlines || []).forEach((xv, i) => out.push(v('line', { key: key + 'vl' + i, class: 'now', x1: X(xv), x2: X(xv), y1: oy + m.t, y2: oy + H - m.b })));
    (p.series || []).forEach((s, si) => {
      const sk = key + 's' + (s.key || si);
      if (s.type === 'line' || s.type === 'area') {
        const pts = s.pts.filter(q => isFinite(q[1]));
        if (!pts.length) return;
        const d = pts.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(Math.max(y0, Math.min(y1, q[1]))).toFixed(1)).join(' ');
        if (s.type === 'area') out.push(v('path', { key: sk + 'a', class: 'area f' + (s.c || 1), d: d + ' L' + X(pts[pts.length - 1][0]) + ' ' + Y(y0) + ' L' + X(pts[0][0]) + ' ' + Y(y0) + ' Z' }));
        out.push(v('path', { key: sk, class: 'curve s' + (s.c || 1) + (s.dash ? ' dashc' : ''), d }));
        if (s.l) { const q = pts[pts.length - 1]; out.push(v('text', { key: sk + 'l', class: 'sm cl c' + (s.c || 1), x: X(q[0]) + 4, y: Y(Math.max(y0, Math.min(y1, q[1]))) }, s.l)); }
      } else if (s.type === 'pts') {
        s.pts.forEach((q, i) => {
          const c = Array.isArray(s.cls) ? s.cls[i] : s.cls || 'f1';
          const shape = /cen/.test(c) ? v('path', { class: c.replace('cen', '') + ' cen', d: 'M0 -9 L9 0 L0 9 L-9 0 Z' }) : v('circle', { class: c, r: s.r || 4 });
          out.push(v('g', { key: sk + 'p' + i, class: 'n pt', style: 'transform:translate(' + X(q[0]).toFixed(1) + 'px,' + Y(q[1]).toFixed(1) + 'px)' }, [shape]));
        });
      } else if (s.type === 'segs') {
        s.segs.forEach((g, i) => out.push(v('path', { key: sk + 'g' + i, class: 'moveseg', d: 'M' + X(g[0][0]) + ' ' + Y(g[0][1]) + ' L' + X(g[1][0]) + ' ' + Y(g[1][1]), 'marker-end': 'url(#ivah0)' })));
      }
    });
    (p.rects || []).forEach((b, i) => {
      const [a0, b0, a1, b1] = b.r, xA = X(a0), xB = X(a1), yA = Y(b0), yB = Y(b1);
      const x = Math.min(xA, xB), y = Math.min(yA, yB), w = Math.abs(xB - xA), hh = Math.abs(yB - yA);
      const col = (String(b.c).match(/k(\d)/) || [0, 0])[1];
      out.push(v('g', { key: key + 'r' + i, class: 'bx' + (/dropped/.test(b.c) ? ' dropped' : '') }, [
        v('rect', { class: 'boxr s' + col + ' f' + col, x, y, width: w, height: hh, rx: 3 }),
        v('rect', { class: 'boxt f' + col, x, y: y - 15, width: tw(b.l, 6.6) + 8, height: 15, rx: 3 }),
        v('text', { class: 'boxl', x: x + 4, y: y - 7 }, b.l),
        b.sub ? v('text', { class: 'sm', x: x + 4, y: y + 10 }, b.sub) : null,
      ].filter(Boolean)));
    });
    return out;
  }

  /* ───────────────────────────────────────── part: architecture ── */
  /* boxes by kind (client, lb, svc, cache, db, queue, cdn, blob, worker, model,
     gpu), edges, and packets that slide along edges between frames */
  const KIND = { client: 'CLIENT', lb: 'LOAD BAL.', svc: 'SERVICE', cache: 'CACHE', db: 'DATABASE', queue: 'QUEUE', cdn: 'CDN', blob: 'OBJECT STORE',
    worker: 'WORKER', model: 'MODEL', gpu: 'GPU', idx: 'INDEX', gw: 'GATEWAY', user: 'USER', mon: 'MONITOR', feat: 'FEATURES', vec: 'VECTOR DB', note: '' };
  function measureArch(p) { return { w: p.W || 640, h: p.H || 300 }; }
  function archAnchor(n, toward) {
    const w = n.w || 112, h = n.h || 52, dx = toward[0] - n.x, dy = toward[1] - n.y;
    if (Math.abs(dx) * h > Math.abs(dy) * w) return [n.x + Math.sign(dx) * w / 2, n.y + dy * (w / 2) / Math.abs(dx || 1)];
    return [n.x + dx * (h / 2) / Math.abs(dy || 1), n.y + Math.sign(dy) * h / 2];
  }
  function drawArch(p, ox, oy, D, key) {
    const out = [], by = {};
    (p.nodes || []).forEach(n => { by[n.id] = n; });
    (p.groups || []).forEach((g, i) => {
      out.push(v('rect', { key: key + 'G' + i, class: 'agrp s' + (g.c || 0), x: ox + g.x, y: oy + g.y, width: g.w, height: g.h, rx: 14 }));
      out.push(v('text', { key: key + 'GL' + i, class: 'sm agl', x: ox + g.x + 10, y: oy + g.y + 12 }, g.l));
    });
    const seg = (e) => {
      const a = by[e.a], b = by[e.b];
      const A = archAnchor(a, [b.x, b.y]), B = archAnchor(b, [a.x, a.y]);
      return [[ox + A[0], oy + A[1]], [ox + B[0], oy + B[1]]];
    };
    (p.edges || []).forEach((e, j) => {
      if (!by[e.a] || !by[e.b]) return;
      const [A, B] = seg(e), hot = e.c && e.c !== 'dim';
      out.push(v('path', { key: key + 'e' + j, class: 'edge' + (hot ? ' on s' + e.c : '') + (e.c === 'dim' ? ' dim' : '') + (e.dash ? ' dash' : '') + (e.flow ? ' flow' : ''),
        d: 'M' + A[0] + ' ' + A[1] + ' L' + B[0] + ' ' + B[1], 'marker-end': e.dir === 0 ? null : 'url(#ivah' + (hot ? e.c : 0) + ')' }));
      if (e.l) {
        const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
        out.push(v('g', { key: key + 'el' + j, transform: 'translate(' + mx + ',' + my + ')' }, [
          v('rect', { class: 'elbg', x: -tw(e.l, 6.6) / 2 - 4, y: -9, width: tw(e.l, 6.6) + 8, height: 17, rx: 6 }),
          v('text', { class: 'sm mid el', x: 0, y: 0 }, e.l)]));
      }
    });
    (p.nodes || []).forEach(n => {
      const w = n.w || 112, h = n.h || 52, x = ox + n.x, y = oy + n.y, nf = nodeFill(n.c || 'q0'), k = n.kind || 'svc';
      const kids = [];
      if (k === 'db' || k === 'vec') {
        kids.push(v('path', { class: nf.f + ' ' + nf.s + ' nb', d: 'M' + (-w / 2) + ' ' + (-h / 2 + 7) + ' a' + w / 2 + ' 7 0 0 1 ' + w + ' 0 v' + (h - 14) + ' a' + w / 2 + ' 7 0 0 1 ' + (-w) + ' 0 Z' }));
        kids.push(v('path', { class: 'nbl ' + nf.s, d: 'M' + (-w / 2) + ' ' + (-h / 2 + 7) + ' a' + w / 2 + ' 7 0 0 0 ' + w + ' 0' }));
      } else if (k === 'queue') {
        kids.push(v('rect', { class: nf.f + ' ' + nf.s + ' nb', x: -w / 2, y: -h / 2, width: w, height: h, rx: 8 }));
        for (let i = 1; i <= 4; i++) kids.push(v('line', { class: 'nbl ' + nf.s, x1: w / 2 - i * 11, x2: w / 2 - i * 11, y1: -h / 2 + 5, y2: -h / 2 + 13 }));
      } else if (k === 'client' || k === 'user') {
        kids.push(v('rect', { class: nf.f + ' ' + nf.s + ' nb', x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2 }));
      } else {
        kids.push(v('rect', { class: nf.f + ' ' + nf.s + ' nb', x: -w / 2, y: -h / 2, width: w, height: h, rx: k === 'cache' ? 14 : 9 }));
        if (n.stack) { kids.unshift(v('rect', { class: 'stk ' + nf.s, x: -w / 2 + 6, y: -h / 2 - 6, width: w, height: h, rx: 9 })); }
      }
      if (KIND[k]) kids.push(v('text', { class: 'akind' + (nf.solid ? ' on' : ''), x: 0, y: -h / 2 + 12 }, n.kl || KIND[k]));
      kids.push(v('text', { class: 'aname' + (nf.solid ? ' on' : ''), x: 0, y: KIND[k] ? 6 : 1 }, n.l));
      if (n.sub) kids.push(v('text', { class: 'sm mid', x: 0, y: h / 2 + 12 }, n.sub));
      out.push(v('g', { key: key + 'N' + n.id, class: 'n anode' + (n.c === 'dim' ? ' dim' : ''), style: 'transform:translate(' + x + 'px,' + y + 'px)' }, kids));
    });
    (p.pkts || []).forEach(pk => {
      if (!by[pk.a] || !by[pk.b]) return;
      const [A, B] = seg(pk), t = pk.t == null ? .5 : pk.t, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t;
      out.push(v('g', { key: key + 'P' + pk.id, class: 'n pkt c' + (pk.c || 4), style: 'transform:translate(' + x + 'px,' + y + 'px)' }, [
        v('circle', { class: 'f' + (pk.c || 4), r: 7 }),
        pk.l ? v('text', { class: 'pktl', x: 11, y: -9 }, pk.l) : null].filter(Boolean)));
    });
    return out;
  }

  /* ─────────────────────────────────────── part: horizontal bars ── */
  /* {t:'bars', items:[{l, v, c, txt}], log:true|false, max, W, lw, line:{v, l}} */
  function measureBars(p) { const lw = p.lw || Math.max(60, ...(p.items || []).map(it => tw(it.l, 7.2))) + 12; return { w: p.W || 560, h: (p.title ? 18 : 0) + (p.items || []).length * 26 + (p.line ? 16 : 4), lw }; }
  function drawBars(p, ox, oy, D, key) {
    const out = [], items = p.items || [], lw = D.lw, W = (p.W || 560) - lw - (p.tw || 120), top = oy + (p.title ? 18 : 0) + (p.line ? 12 : 0);
    if (p.title) out.push(v('text', { key: key + 'T', class: 'lbl', x: ox, y: oy + 8 }, p.title));
    const vals = items.map(it => it.v).filter(x => isFinite(x) && x > 0);
    const lo = p.log ? Math.min(...vals) / 2 : 0, hi = p.max || Math.max(...vals);
    const sx = x => !isFinite(x) ? W : p.log ? Math.max(2, W * (Math.log10(x) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) : Math.max(2, W * x / hi);
    items.forEach((it, i) => {
      const y = top + i * 26, w = Math.min(W, sx(it.v)), col = (String(it.c || 'k1').match(/(\d)/) || [0, 1])[1], solid = /^k/.test(it.c || 'k1');
      out.push(v('text', { key: key + 'l' + i, class: 'sm end', x: ox + lw - 8, y: y + 10 }, it.l));
      out.push(v('rect', { key: key + 'b' + i, class: 'vbar ' + (solid ? 'f' : 't') + col, x: ox + lw, y: y + 1, width: w, height: 18, rx: 4 }));
      out.push(v('text', { key: key + 'v' + i, class: 'sm', x: ox + lw + w + 6, y: y + 10 }, it.txt != null ? it.txt : fmtv(it.v)));
    });
    if (p.line) {
      const x = ox + lw + sx(p.line.v);
      out.push(v('line', { key: key + 'ln', class: 'now', x1: x, x2: x, y1: top - 10, y2: top + items.length * 26 }));
      out.push(v('text', { key: key + 'lnl', class: 'sm', x: x + 4, y: top - 6 }, p.line.l || ''));
    }
    return out;
  }

  /* ────────────────────────────────────────────── part: text ── */
  function measureText(p) { return { w: Math.min(720, tw(p.s || '', 7.6)), h: 22 }; }
  function drawText(p, ox, oy, D, key) { return [v('text', { key: key + 'tx', class: 'ttx', x: ox, y: oy + 11 }, p.s || '')]; }

  /* ─────────────────────────────────────────────── dispatch ── */
  const R = {
    arr: [measureArr, drawArr], grid: [measureGrid, drawGrid], kv: [measureKV, drawKV], graph: [measureGraph, drawGraph],
    lanes: [measureLanes, drawLanes], bars: [measureBars, drawBars], plot: [measurePlot, drawPlot], text: [measureText, drawText], arch: [measureArch, drawArch],
  };
  const norm = p => p.t === 'tree' ? Object.assign(treeToGraph(p), { id: p.id }) : p;
  function measure(p) {
    p = norm(p);
    if (p.t === 'row') {
      const kids = p.parts.map(measure);
      return { w: kids.reduce((a, k) => a + k.w, 0) + 28 * (kids.length - 1), h: Math.max(...kids.map(k => k.h)), kids };
    }
    return R[p.t] ? R[p.t][0](p) : { w: 0, h: 0 };
  }
  function merge(a, b) {
    if (!a) return b;
    const m = Object.assign({}, a);
    Object.keys(b).forEach(k => { if (typeof b[k] === 'number') m[k] = Math.max(a[k] || 0, b[k]); });
    if (a.kids && b.kids) m.kids = a.kids.map((x, i) => merge(x, b.kids[i] || x));
    return m;
  }
  function draw(p, ox, oy, D) {
    p = norm(p);
    if (p.t === 'row') {
      let x = ox; const out = [];
      p.parts.forEach((q, i) => { const d = D.kids[i]; out.push(...draw(q, x, oy, d)); x += d.w + 28; });
      return out;
    }
    return R[p.t] ? R[p.t][1](p, ox, oy, D, (p.id || p.t) + ':') : [];
  }

  const DEFS = (() => {
    let s = '';
    for (let c = 0; c <= 8; c++) {
      s += '<marker id="ivah' + c + '" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="ah ' + (c ? 'f' + c : 'ahd') + '"/></marker>';
      s += '<marker id="ivahs' + c + '" viewBox="0 0 10 10" refX="2" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="ah ' + (c ? 'f' + c : 'ahd') + '"/></marker>';
    }
    return s;
  })();

  /* A scene: a stack of parts with sizes fixed across all frames, so nothing
     jumps while the trace plays. */
  function Scene(svg) {
    this.svg = svg; this.dims = null;
    const defs = document.createElementNS(NS, 'defs'); defs.innerHTML = DEFS; defs.dataset.k = 'defs';
    this.layer = document.createElementNS(NS, 'g'); this.layer.dataset.k = 'layer';
    svg.append(defs, this.layer);
  }
  Scene.prototype.fit = function (frames) {
    let dims = null;
    frames.forEach(f => {
      const d = f.parts.map(p => ({ id: p.id || p.t, m: measure(p) }));
      if (!dims) dims = d;
      else d.forEach((x, i) => { if (dims[i] && dims[i].id === x.id) dims[i].m = merge(dims[i].m, x.m); else dims[i] = x; });
    });
    this.dims = dims || [];
    const W = Math.max(60, ...this.dims.map(d => d.m.w)), H = this.dims.reduce((a, d) => a + d.m.h + 14, 0);
    this.svg.setAttribute('viewBox', (-6) + ' ' + (-6) + ' ' + (W + 12) + ' ' + (H + 4));
    this.svg.setAttribute('width', W + 12);
    this.W = W;
  };
  Scene.prototype.show = function (frame) {
    let y = 0; const out = [];
    frame.parts.forEach((p, i) => {
      const d = (this.dims[i] && this.dims[i].m) || measure(p), w = d.w;
      const ox = p.t === 'text' ? 0 : Math.max(0, (this.W - w) / 2);
      out.push(...draw(p, ox, y, d));
      y += d.h + 14;
    });
    patch(this.layer, out);
  };
  F.Scene = Scene;
  F.measure = measure;

  /* ─────────────────────────────────────────────── the player ── */
  const motion = () => document.documentElement.getAttribute('data-motion') || 'full';
  const h = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };

  function Player(host, spec, name) {
    this.host = host; this.spec = spec; this.name = name;
    this.i = 0; this.timer = 0; this.speed = 1; this.playing = false; this.played = false;
    this.inputs = {};
    let given = {};
    try { given = host.dataset.inputs ? JSON.parse(host.dataset.inputs) : {}; } catch (e) { given = {}; }
    (spec.inputs || []).forEach(inp => { this.inputs[inp.k] = given[inp.k] != null ? String(given[inp.k]) : inp.def; });
    this.build();
    this.run();
  }
  Player.prototype.build = function () {
    const host = this.host, spec = this.spec;
    host.classList.add('is-live');
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', 'Trace: ' + (host.dataset.title || spec.title));
    host.tabIndex = 0;
    const head = h('div', 'trace-head');
    head.append(h('span', 'trace-k', host.dataset.kicker || 'Trace'), h('span', 'trace-t', host.dataset.title || spec.title));
    const ctl = h('div', 'tr-ctl');
    const btn = (txt, label, fn, cls) => { const b = h('button', cls || null, txt); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.addEventListener('click', fn); ctl.append(b); return b; };
    btn('⏮', 'Back to the start', () => { this.stop(); this.go(0); });
    btn('◀', 'Previous step', () => { this.stop(); this.go(this.i - 1); });
    this.playBtn = btn('▶ Play', 'Play', () => this.toggle(), 'play');
    btn('▶|', 'Next step', () => { this.stop(); this.go(this.i + 1); });
    this.speedBtn = btn('1×', 'Speed', () => { this.speed = this.speed === 1 ? 2 : this.speed === 2 ? .5 : 1; this.speedBtn.textContent = (this.speed === .5 ? '½' : this.speed) + '×'; });
    this.pos = h('span', 'tr-pos', '');
    ctl.append(this.pos);
    head.append(ctl);
    this.scrub = h('input', 'tr-scrub'); this.scrub.type = 'range'; this.scrub.min = 0; this.scrub.value = 0; this.scrub.setAttribute('aria-label', 'Step');
    this.scrub.addEventListener('input', () => { this.stop(); this.go(+this.scrub.value); });
    const body = this.body = h('div', 'tr-body');
    const stage = h('div', 'tr-stage');
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('class', 'sv');
    this.svg.setAttribute('role', 'img');
    stage.append(this.svg);
    body.append(stage);
    this.codeBox = null;
    if (spec.code && host.dataset.code !== 'off') {
      body.classList.add('has-code');
      this.codeBox = h('div', 'tr-code');
      this.codeBox.setAttribute('aria-label', 'Code being traced');
      body.append(this.codeBox);
    }
    this.note = h('div', 'tr-note');
    this.note.setAttribute('aria-live', 'polite');
    host.replaceChildren(head, this.scrub, body, this.note);
    if ((spec.inputs || []).length && host.dataset.edit !== 'off') {
      const box = h('div', 'tr-in');
      this.fields = {};
      spec.inputs.forEach(inp => {
        const lab = h('label', null, inp.l);
        let f;
        if (inp.type === 'choice') { f = h('select'); inp.opts.forEach(o => { const op = h('option', null, o); op.value = o; f.append(op); }); f.value = this.inputs[inp.k]; f.addEventListener('change', () => this.apply()); }
        else { f = h('input'); f.type = 'text'; f.value = this.inputs[inp.k]; f.spellcheck = false; f.addEventListener('keydown', e => { if (e.key === 'Enter') this.apply(); }); if (/int|float/.test(inp.type) && inp.type !== 'ints') f.classList.add('short'); }
        lab.append(f); box.append(lab); this.fields[inp.k] = f;
      });
      const run = h('button', 'tr-run', 'Run ↻'); run.type = 'button'; run.addEventListener('click', () => this.apply());
      this.err = h('span', 'tr-err', '');
      box.append(run, this.err);
      host.append(box);
    }
    host.addEventListener('keydown', e => {
      if (e.target.closest('input,select,textarea')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.stop(); this.go(this.i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.stop(); this.go(this.i - 1); }
      else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); this.toggle(); }
      else if (e.key === 'Home') { e.preventDefault(); this.stop(); this.go(0); }
      else if (e.key === 'End') { e.preventDefault(); this.stop(); this.go(this.frames.length - 1); }
    });
    this.scene = new Scene(this.svg);
  };
  Player.prototype.parsed = function () {
    const o = {};
    (this.spec.inputs || []).forEach(inp => {
      const raw = this.inputs[inp.k];
      o[inp.k] = inp.type === 'choice' ? raw : inp.type === 'float' ? parseFloat(raw) : (C.parse[inp.type] || String)(raw);
    });
    return o;
  };
  Player.prototype.apply = function () {
    Object.keys(this.fields || {}).forEach(k => { this.inputs[k] = this.fields[k].value; });
    this.stop(); this.run(); this.go(0); this.play();
  };
  Player.prototype.run = function () {
    let frames;
    try {
      const inp = this.parsed();
      frames = this.spec.gen(inp);
      if (!frames || !frames.length) throw new Error('nothing to show for that input');
      if (this.err) this.err.textContent = '';
    } catch (e) {
      if (this.err) this.err.textContent = 'Could not run that: ' + e.message;
      if (this.frames) return;
      frames = [{ note: 'This trace could not start.', line: 0, parts: [{ t: 'text', s: String(e.message) }] }];
    }
    this.frames = frames;
    this.scene.fit(frames);
    /* a wide picture gets the full width; its code moves underneath */
    this.body.classList.toggle('code-below', this.scene.W > (+this.host.dataset.wide || 520));
    this.scrub.max = frames.length - 1;
    if (this.codeBox) {
      const code = typeof this.spec.code === 'function' ? this.spec.code(this.parsed()) : this.spec.code;
      const ol = h('ol');
      code.forEach(line => ol.append(h('li', null, line)));
      this.codeBox.replaceChildren(ol);
      this.lines = Array.from(ol.children);
    }
    this.go(Math.min(this.i, frames.length - 1));
  };
  Player.prototype.go = function (i) {
    if (!this.frames) return;
    i = Math.max(0, Math.min(this.frames.length - 1, i));
    this.i = i;
    const f = this.frames[i];
    this.scene.show(f);
    this.scrub.value = i;
    this.scrub.style.setProperty('--p', (this.frames.length > 1 ? 100 * i / (this.frames.length - 1) : 100) + '%');
    this.pos.textContent = (i + 1) + ' / ' + this.frames.length;
    this.note.innerHTML = '<b class="st">' + (i === this.frames.length - 1 ? 'done' : 'step ' + (i + 1)) + '</b><span>' + (f.note || '&nbsp;') + '</span>';
    if (this.lines) {
      this.lines.forEach((li, k) => li.classList.toggle('on', k + 1 === f.line));
      const on = this.lines[f.line - 1];
      if (on && this.codeBox.scrollHeight > this.codeBox.clientHeight) {
        const top = on.offsetTop - this.codeBox.clientHeight / 2;
        this.codeBox.scrollTop = Math.max(0, top);
      }
    }
  };
  Player.prototype.delay = function () { return (motion() === 'calm' ? 1600 : 1150) / this.speed; };
  Player.prototype.play = function () {
    if (this.playing) return;
    if (this.i >= this.frames.length - 1) this.go(0);
    this.playing = true; this.played = true;
    this.playBtn.textContent = '❚❚ Pause'; this.playBtn.setAttribute('aria-label', 'Pause');
    const tick = () => {
      if (!this.playing) return;
      if (this.i >= this.frames.length - 1) { this.stop(); return; }
      this.go(this.i + 1);
      this.timer = setTimeout(tick, this.delay());
    };
    this.timer = setTimeout(tick, this.delay() * .6);
  };
  Player.prototype.stop = function () {
    this.playing = false; clearTimeout(this.timer);
    if (this.playBtn) { this.playBtn.textContent = '▶ Play'; this.playBtn.setAttribute('aria-label', 'Play'); }
  };
  Player.prototype.toggle = function () { if (this.playing) this.stop(); else this.play(); };
  F.Player = Player;

  /* ─────────────────────────────────────── stories (system design) ── */
  /* A story is a list of steps over one architecture; each step names the
     edges that are hot, which boxes are lit and where packets are. */
  F.stories = {};
  F.story = function (name, spec) {
    F.stories[name] = spec;
    C.traces[name] = {
      title: spec.title, ch: spec.ch, code: spec.code, inputs: spec.inputs,
      gen(inp) {
        const steps = typeof spec.steps === 'function' ? spec.steps(inp) : spec.steps;
        return steps.map(s => {
          const nodes = spec.nodes.map(n => Object.assign({}, n, { c: (s.lit && s.lit[n.id]) || n.c || 'q0', sub: (s.subs && s.subs[n.id]) || n.sub }));
          const edges = spec.edges.map(e => {
            const id = e.a + '>' + e.b, hot = s.hot && (s.hot[id] || s.hot[e.b + '>' + e.a]);
            return Object.assign({}, e, { c: hot || (s.dimOthers ? 'dim' : e.c), flow: !!hot && !s.still });
          });
          const parts = [{ t: 'arch', id: 'a', W: spec.W, H: spec.H, nodes, edges, groups: spec.groups, pkts: s.pkts || [] }];
          if (s.extra) parts.push(...s.extra);
          return { note: s.note, line: s.line || 0, parts };
        });
      },
    };
  };

  /* ─────────────────────────────────────────────── plates ── */
  /* A plate is a still: a function returning one frame's parts. */
  F.plates = {};
  F.renderPlate = function (fig, name) {
    const fn = F.plates[name];
    const box = fig.querySelector('.fig') || fig;
    if (!fn) { box.textContent = 'Missing figure: ' + name; return; }
    const frame = fn(fig.dataset);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sv');
    svg.setAttribute('role', 'img');
    const cap = fig.querySelector('figcaption');
    if (cap) svg.setAttribute('aria-label', cap.textContent.trim());
    box.replaceChildren(svg);
    const sc = new Scene(svg);
    sc.fit([frame]);
    sc.show(frame);
  };

  /* ─────────────────────────────────────────────── boot ── */
  F.mount = function (root) {
    (root || document).querySelectorAll('.trace[data-trace]:not(.is-live)').forEach(el => {
      const name = el.dataset.trace, spec = C.traces[name];
      if (!spec) { el.textContent = 'Missing trace: ' + name; return; }
      const pl = new Player(el, spec, name);
      el._player = pl;
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(es => es.forEach(e => {
          if (e.isIntersecting && e.intersectionRatio > .45) { if (!pl.played && motion() !== 'off' && el.dataset.autoplay !== 'off') pl.play(); }
          else if (!e.isIntersecting) pl.stop();
        }), { threshold: [0, .45, .8] });
        io.observe(el);
      }
    });
    (root || document).querySelectorAll('figure.plate[data-plate]:not(.is-live)').forEach(fig => { fig.classList.add('is-live'); F.renderPlate(fig, fig.dataset.plate); });
  };
  /* deferred scripts after this one (plates, stories, labs) register first */
  const boot = () => F.mount(document);
  if (document.readyState === 'complete') boot();
  else { document.addEventListener('DOMContentLoaded', boot); window.addEventListener('load', boot); }
})();
