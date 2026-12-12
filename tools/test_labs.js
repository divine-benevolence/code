#!/usr/bin/env node
/* Checks that every animated trace computes the right answer, and that the
   lab maths agrees with first principles. Each generator is run on random
   inputs and compared with a brute-force reference.
   Run: node tools/test_labs.js */
'use strict';
const path = require('path');
const C = require(path.join(__dirname, '..', 'assets', 'js', 'iv-core.js'));
const T = C.traces;

let pass = 0, fail = 0;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function check(name, ok, info) {
  if (ok) pass++;
  else { fail++; console.log('FAIL ' + name + (info ? ' — ' + info : '')); }
}
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const arr = (n, a, b) => Array.from({ length: n }, () => ri(a, b));
const run = (name, inp) => {
  const f = T[name].gen(inp);
  if (!f.length) throw new Error(name + ' produced no frames');
  f.forEach((fr, i) => { if (!Array.isArray(fr.parts)) throw new Error(name + ' frame ' + i + ' has no parts'); });
  return f.result;
};
const R = 60; /* random cases per trace */

/* ── every trace runs on its defaults and produces frames ── */
for (const [k, t] of Object.entries(T)) {
  const inp = {};
  (t.inputs || []).forEach(i => { inp[i.k] = i.type === 'choice' ? i.def : i.type === 'float' ? parseFloat(i.def) : (C.parse[i.type] || String)(i.def); });
  let ok = true, msg = '';
  try { const f = t.gen(inp); ok = f.length > 0 && f.every(x => Array.isArray(x.parts) && typeof x.note === 'string'); } catch (e) { ok = false; msg = e.message; }
  check('defaults: ' + k, ok, msg);
}

/* ── arrays and hashing ── */
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 12), -3, 4), k = ri(-3, 6);
  let c = 0; for (let i = 0; i < a.length; i++) { let s = 0; for (let j = i; j < a.length; j++) { s += a[j]; if (s === k) c++; } }
  check('subarraySumK', run('subarraySumK', { nums: a, k }) === c, JSON.stringify([a, k]));
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(2, 10), 0, 30).sort((x, y) => x - y), t = ri(0, 60);
  const res = run('twoSumSorted', { nums: a, target: t });
  let exists = false; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] + a[j] === t) exists = true;
  check('twoSumSorted', exists ? (res && res[0] < res[1] && a[res[0]] + a[res[1]] === t) : res == null, JSON.stringify([a, t, res]));
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 14), 0, 2);
  check('dutchFlag', eq(run('dutchFlag', { nums: a.slice() }), a.slice().sort((x, y) => x - y)), JSON.stringify(a));
}
for (let r = 0; r < R; r++) {
  const h = arr(ri(1, 14), 0, 6);
  let w = 0; for (let i = 0; i < h.length; i++) w += Math.max(0, Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - h[i]);
  check('trapWater', run('trapWater', { h }) === w, JSON.stringify(h));
}

/* ── windows, bisection, stacks ── */
for (let r = 0; r < R; r++) {
  const s = Array.from({ length: ri(0, 14) }, () => 'abcde'[ri(0, 4)]).join('');
  let best = 0; for (let i = 0; i < s.length; i++) for (let j = i; j < s.length; j++) if (new Set(s.slice(i, j + 1)).size === j - i + 1) best = Math.max(best, j - i + 1);
  check('longestUnique', run('longestUnique', { s }) === best, s);
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 12), -5, 9), k = ri(1, a.length);
  const ref = []; for (let i = 0; i + k <= a.length; i++) ref.push(Math.max(...a.slice(i, i + k)));
  check('windowMax', eq(run('windowMax', { nums: a, k }), ref), JSON.stringify([a, k]));
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(0, 12), 0, 20).sort((x, y) => x - y), x = ri(-1, 22);
  const ref = a.findIndex(v => v >= x);
  check('lowerBound', run('lowerBound', { nums: a, x }) === (ref < 0 ? a.length : ref), JSON.stringify([a, x]));
}
for (let r = 0; r < R; r++) {
  const piles = arr(ri(1, 6), 1, 30), h = ri(piles.length, piles.length * 4);
  let k = 1; while (piles.reduce((s, p) => s + Math.ceil(p / k), 0) > h) k++;
  check('bisectAnswer', run('bisectAnswer', { piles, h }) === k, JSON.stringify([piles, h]));
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 12), 0, 9);
  const ref = a.map((x, i) => { const j = a.findIndex((y, jj) => jj > i && y > x); return j < 0 ? -1 : a[j]; });
  check('nextGreater', eq(run('nextGreater', { a }), ref), JSON.stringify(a));
}

/* ── lists, heaps, intervals ── */
for (let r = 0; r < 20; r++) { const v = arr(ri(1, 8), 0, 9); check('reverseList', eq(run('reverseList', { vals: v }), v.slice().reverse()), JSON.stringify(v)); }
for (let n = 3; n <= 12; n++) for (let e = 0; e < n - 1; e++) check('floyd', run('floyd', { n, entry: e }) === e, n + ',' + e);
for (let r = 0; r < R; r++) {
  const ops = [], heap = [], popped = [];
  for (let i = 0; i < ri(1, 12); i++) { if (heap.length && rnd() < .35) { ops.push('pop'); heap.sort((a, b) => a - b); popped.push(heap.shift()); } else { const x = ri(0, 30); ops.push('push ' + x); heap.push(x); } }
  check('heapOps', eq(run('heapOps', { ops: ops.join(', ') }), popped), ops.join(','));
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 12), 0, 40), k = ri(1, a.length);
  check('topK', eq(run('topK', { nums: a, k }), a.slice().sort((x, y) => y - x).slice(0, Math.min(k, 7))), JSON.stringify([a, k])); /* the trace draws at most 7 */
}
const randIv = () => Array.from({ length: ri(1, 8) }, () => { const s = ri(0, 20); return [s, s + ri(1, 8)]; });
for (let r = 0; r < R; r++) {
  const iv = randIv(), s = iv.slice().sort((a, b) => a[0] - b[0]), out = [];
  s.forEach(([a, b]) => { if (out.length && a <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b); else out.push([a, b]); });
  check('mergeIntervals', eq(run('mergeIntervals', { iv: iv.map(x => x.slice()) }), out), JSON.stringify(iv));
  let peak = 0; for (let t = 0; t < 40; t++) peak = Math.max(peak, iv.filter(([a, b]) => a <= t && t < b).length);
  check('meetingRooms', run('meetingRooms', { iv: iv.map(x => x.slice()) }) === peak, JSON.stringify(iv));
  let best = 0; const n = iv.length;
  for (let m = 0; m < 1 << n; m++) { const ch = iv.filter((_, i) => m >> i & 1).sort((a, b) => a[0] - b[0]); if (ch.every((x, i) => !i || x[0] >= ch[i - 1][1])) best = Math.max(best, ch.length); }
  check('activity', run('activity', { iv: iv.map(x => x.slice()) }) === best, JSON.stringify(iv));
}

/* ── trees and graphs ── */
{
  const r1 = run('traversals', { tree: '8, 4, 12, 2, 6, 10, 14, 1, null, 5, 7', order: 'inorder' });
  check('traversals inorder', eq(r1, [1, 2, 4, 5, 6, 7, 8, 10, 12, 14]), JSON.stringify(r1));
  check('traversals preorder', eq(run('traversals', { tree: '8, 4, 12, 2, 6, 10, 14, 1, null, 5, 7', order: 'preorder' }), [8, 4, 2, 1, 6, 5, 7, 12, 10, 14]));
  check('traversals postorder', eq(run('traversals', { tree: '8, 4, 12, 2, 6, 10, 14, 1, null, 5, 7', order: 'postorder' }), [1, 2, 5, 7, 6, 4, 10, 14, 12, 8]));
  check('traversals level', eq(run('traversals', { tree: '8, 4, 12, 2, 6, 10, 14, 1, null, 5, 7', order: 'level' }), [8, 4, 12, 2, 6, 10, 14, 1, 5, 7]));
}
for (let r = 0; r < R; r++) {
  const H = ri(1, 6), W = ri(1, 8), g = Array.from({ length: H }, () => Array.from({ length: W }, () => rnd() < .45 ? '1' : '0').join(''));
  const seen = new Set(); let c = 0;
  const dfs = (i, j) => { if (i < 0 || j < 0 || i >= H || j >= W || g[i][j] !== '1' || seen.has(i + ',' + j)) return; seen.add(i + ',' + j); dfs(i + 1, j); dfs(i - 1, j); dfs(i, j + 1); dfs(i, j - 1); };
  for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) if (g[i][j] === '1' && !seen.has(i + ',' + j)) { c++; dfs(i, j); }
  check('islands', run('islands', { g: g.map(s => s.split('')) }) === c, g.join(';'));
}
for (let r = 0; r < R; r++) {
  const n = ri(2, 8), edges = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rnd() < .3) edges.push([a, b]);
  const perm = Array.from({ length: n }, (_, i) => i).sort(() => rnd() - .5), E = edges.map(([a, b]) => [perm[a], perm[b]]);
  const order = run('topoSort', { n, edges: E.map(e => e.join('>')).join(', ') }), pos = {};
  (order || []).forEach((u, i) => { pos[u] = i; });
  check('topoSort', order && order.length === n && E.every(([a, b]) => pos[a] < pos[b]), JSON.stringify([n, E, order]));
}
{
  const cyc = run('topoSort', { n: 3, edges: '0>1, 1>2, 2>0' });
  check('topoSort cycle', !cyc || cyc.length < 3, JSON.stringify(cyc));
}
{
  const G = C.GRAPH1, n = G.n;
  for (let s = 0; s < n; s++) {
    const d = Array(n).fill(Infinity); d[s] = 0;
    for (let it = 0; it < n; it++) G.edges.forEach(([a, b, w]) => { if (d[a] + w < d[b]) d[b] = d[a] + w; if (d[b] + w < d[a]) d[a] = d[b] + w; });
    check('dijkstra src ' + s, eq(run('dijkstra', { src: s }), d), JSON.stringify(run('dijkstra', { src: s })));
  }
}
for (let r = 0; r < R; r++) {
  const n = ri(2, 10), ops = Array.from({ length: ri(1, 10) }, () => ri(0, n - 1) + '-' + ri(0, n - 1));
  const p = Array.from({ length: n }, (_, i) => i), f = x => p[x] === x ? x : (p[x] = f(p[x]));
  ops.forEach(o => { const [a, b] = o.split('-').map(Number); p[f(a)] = f(b); });
  const comps = new Set(Array.from({ length: n }, (_, i) => f(i))).size;
  check('unionFind', run('unionFind', { n, ops: ops.join(', ') }) === comps, ops.join(','));
}

/* ── backtracking and dynamic programming ── */
{
  const s = run('backtrack', { nums: [1, 2, 3], mode: 'subsets' });
  check('backtrack subsets', s.length === 8 && new Set(s.map(x => x.join(','))).size === 8);
  const p = run('backtrack', { nums: [1, 2, 3], mode: 'permutations' });
  check('backtrack permutations', p.length === 6 && new Set(p.map(x => x.join(','))).size === 6);
  const c = run('backtrack', { nums: [1, 2, 3, 4], mode: 'combinations k=2' });
  check('backtrack combinations', c.length === 6 && c.every(x => x.length === 2));
  [[4, 2], [5, 10], [6, 4]].forEach(([n, k]) => check('nQueens ' + n, run('nQueens', { n }) === k));
}
const ed = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? (j ? 0 : i) : j)); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] : 1 + Math.min(d[i - 1][j], d[i][j - 1], d[i - 1][j - 1]); return d[a.length][b.length]; };
for (let r = 0; r < R; r++) {
  const w = () => Array.from({ length: ri(0, 7) }, () => 'abcd'[ri(0, 3)]).join(''), a = w(), b = w();
  check('editDistance', run('editDistance', { a, b }) === ed(a, b), a + '/' + b);
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 11), 0, 20); let best = 0;
  for (let m = 1; m < 1 << a.length; m++) { const s = a.filter((_, i) => m >> i & 1); if (s.every((x, i) => !i || x > s[i - 1])) best = Math.max(best, s.length); }
  check('lis', run('lis', { nums: a }) === best, JSON.stringify(a));
}
for (let r = 0; r < R; r++) {
  const n = ri(1, 6), w = arr(n, 1, 6), v = arr(n, 1, 9), W = ri(1, 12); let best = 0; /* the trace draws W ≤ 12 */
  for (let m = 0; m < 1 << n; m++) { let ww = 0, vv = 0; for (let i = 0; i < n; i++) if (m >> i & 1) { ww += w[i]; vv += v[i]; } if (ww <= W) best = Math.max(best, vv); }
  check('knapsack', run('knapsack', { w, v, W }) === best, JSON.stringify([w, v, W]));
}
for (let r = 0; r < R; r++) {
  const coins = Array.from(new Set(arr(ri(1, 4), 1, 7))).sort((a, b) => a - b), amount = ri(1, 14); /* drawn up to 14 */
  const un = Array(amount + 1).fill(0); un[0] = 1; coins.forEach(c => { for (let a = c; a <= amount; a++) un[a] += un[a - c]; });
  const once = Array(amount + 1).fill(0); once[0] = 1; coins.forEach(c => { for (let a = amount; a >= c; a--) once[a] += once[a - c]; });
  check('coin1d unlimited', run('coin1d', { coins, amount, mode: 'unlimited' }) === un[amount], JSON.stringify([coins, amount]));
  check('coin1d once', run('coin1d', { coins, amount, mode: 'at most once' }) === once[amount], JSON.stringify([coins, amount]));
}
for (let r = 0; r < R; r++) {
  const s = Array.from({ length: ri(1, 10) }, () => 'abc'[ri(0, 2)]).join(''); let best = 0;
  for (let m = 1; m < 1 << s.length; m++) { const t = s.split('').filter((_, i) => m >> i & 1).join(''); if (t === t.split('').reverse().join('')) best = Math.max(best, t.length); }
  check('palindromeDP', run('palindromeDP', { s }) === best, s);
}
for (let r = 0; r < R; r++) {
  const p = arr(ri(1, 9), 0, 9);
  const best = (i, holding) => { if (i >= p.length) return 0; let b = best(i + 1, holding); b = Math.max(b, holding ? p[i] + best(i + 2, false) : -p[i] + best(i + 1, true)); return b; };
  check('stockStates', run('stockStates', { p }) === best(0, false), JSON.stringify(p));
}

/* ── strings, bits, ranges ── */
for (let r = 0; r < R; r++) {
  const p = Array.from({ length: ri(1, 12) }, () => 'ab'[ri(0, 1)]).join('');
  const ref = p.split('').map((_, i) => { let best = 0; for (let L = 1; L <= i; L++) if (p.slice(0, L) === p.slice(i - L + 1, i + 1)) best = L; return best; });
  check('kmp', eq(run('kmp', { p }), ref), p);
}
for (const n of [10, 30, 100, 150]) {
  const ref = []; for (let x = 2; x <= n; x++) { let pr = true; for (let d = 2; d * d <= x; d++) if (x % d === 0) pr = false; if (pr) ref.push(x); }
  check('sieve ' + n, eq(run('sieve', { n }), ref));
}
for (let r = 0; r < 30; r++) { const x = ri(1, 255), res = run('bitTricks', { x }); check('bitTricks', res.clr === (x & (x - 1)) && res.low === (x & -x), String(x)); }
{
  const res = run('trie', { words: ['car', 'cart', 'care', 'cat', 'dog', 'do', 'dot'], q: 'car' });
  check('trie count', res.ok && res.count === 3, JSON.stringify(res));
  check('trie miss', !run('trie', { words: ['car', 'dog'], q: 'cow' }).ok);
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 12), -5, 9), q = ri(1, a.length);
  check('fenwick', run('fenwick', { a, q }) === a.slice(0, q).reduce((s, x) => s + x, 0), JSON.stringify([a, q]));
}
for (let r = 0; r < R; r++) {
  const a = arr(ri(1, 16), 0, 9);
  check('reduction', run('reduction', { a }) === a.reduce((s, x) => s + x, 0), JSON.stringify(a));
}

/* ── design and systems ── */
{
  const res = run('lru', { cap: 3, ops: 'put 1 A, put 2 B, put 3 C, get 1, put 4 D, get 2, get 3, put 5 E, get 1' });
  check('lru', eq(res, ['A', -1, 'C', -1]), JSON.stringify(res));
  const res2 = run('lru', { cap: 2, ops: 'put 1 A, put 2 B, get 1, put 3 C, get 2, get 1, get 3' });
  check('lru 2', eq(res2, ['A', -1, 'A', 'C']), JSON.stringify(res2));
}
check('race no lock loses an update', run('race', { mode: 'no lock' }) < 4);
check('race with lock', run('race', { mode: 'with lock' }) === 4);

/* ── ML coding ── */
{
  const xs = [2, 1, 5, 3, 9, 4, 1, 8], p = run('onlineSoftmax', { xs }), m = Math.max(...xs), e = xs.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0);
  check('onlineSoftmax', p.every((q, i) => Math.abs(q - e[i] / s) < 1e-12));
  const conv = run('conv2d', { stride: 1, pad: 0 });
  check('conv2d shape', conv.length === 3 && conv[0].length === 3);
  const conv2 = run('conv2d', { stride: 2, pad: 1 });
  check('conv2d stride 2 pad 1', conv2.length === 3 && conv2[0].length === 3);
  const kv = run('kvDecode', { toks: 'The cat sat on the mat' });
  check('kvDecode rows sum to 1', kv.every((row, i) => Math.abs(row.slice(0, i + 1).reduce((a, b) => a + b, 0) - 1) < 1e-9));
  const keep = run('nms', { thr: .5 });
  check('nms keeps at least one box', keep.length >= 1);
  const mask = run('sparsity24', { seed: 3 });
  check('sparsity24 keeps 2 of every 4', mask.every(row => [0, 4].every(g => row.slice(g, g + 4).filter(Boolean).length === 2)));
  const inertia = run('kmeans', { k: 3, seed: 4 });
  check('kmeans inertia decreases', Array.isArray(inertia) && inertia.every((x, i) => !i || x <= inertia[i - 1] + 1e-9), JSON.stringify(inertia));
}

/* ── lab maths ── */
check('quorum strong', C.quorum(3, 2, 2).strong && !C.quorum(3, 1, 2).strong);
check('kvBytes Llama-3-8B bf16 = 128 KiB/token', C.kvBytes({ layers: 32, kvHeads: 8, headDim: 128, seq: 1, batch: 1, bytes: 2 }) === 131072);
check('roofline', C.roofline({ peak: 100, bw: 10, ai: 1 }) === 10 && C.roofline({ peak: 100, bw: 10, ai: 100 }) === 100);
{
  const q8 = C.quantize([.1, -.5, .3, .9], 8, 'sym'), q4 = C.quantize([.1, -.5, .3, .9], 4, 'sym');
  check('quantize: more bits, less error', q8.mse < q4.mse);
  check('quantize: codes in range', q4.q.every(c => c >= q4.qmin && c <= q4.qmax));
  const qa = C.quantize([0, 1, 2, 3], 2, 'asym');
  check('quantize asym exact on a uniform grid', qa.mse < 1e-12, JSON.stringify(qa));
}
{
  const s = C.sampling([3, 2, 1, 0], 1, 2, 1);
  check('sampling top-k keeps 2', s.keep.length === 2 && Math.abs(s.pf.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const g = C.sampling([3, 2, 1, 0], .01, 4, 1);
  check('sampling low temperature is greedy', g.pf[0] > .999);
}
{
  const b = C.tokenBucket({ rate: 1, cap: 3, arrivals: [0, 0, 0, 0, 0], T: 5 });
  check('token bucket admits the burst size', b.accepted === 3, JSON.stringify(b.out));
}
{
  const keys = Array.from({ length: 2000 }, (_, i) => 'k' + i);
  const a = C.ring(['a', 'b', 'c', 'd'], 100, keys), b = C.ring(['a', 'b', 'c', 'd', 'e'], 100, keys);
  const moved = a.own.filter((o, i) => o.s !== b.own[i].s).length / keys.length;
  check('ring moves about 1/(N+1)', moved > .1 && moved < .32, String(moved));
  check('ring: moved keys go to the newcomer', a.own.every((o, i) => o.s === b.own[i].s || b.own[i].s === 4));
}
{
  const e = C.estimate({ dau: 1e6, actions: 1, rw: 1, size: 1, days: 1, repl: 1, peak: 1, perServer: 1 });
  check('estimate: 1 M writes/day ≈ 11.6/s', Math.abs(e.wqps - 1e6 / 86400) < 1e-9);
}
check('iou', Math.abs(C.iou([0, 0, 2, 2], [1, 1, 3, 3]) - 1 / 7) < 1e-12 && C.iou([0, 0, 1, 1], [2, 2, 3, 3]) === 0);

console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
