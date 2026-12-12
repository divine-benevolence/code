/* Code — The Interview Guide · core.
   Pure functions only: every trace generator returns a list of frames
   { note, line, parts } plus a `.result`, which tools/test_labs.js checks
   against brute force. The renderer (iv-figs.js) draws the parts:
     arr   {vals, cls:{i:'k1'|'q1'|'dim'}, ptrs:[{i,l,c}], ranges:[{a,b,c,l}], bars, water, idx}
     grid  {rows:[[v]], cls:{'r,c':cls}, rl, cl, arrows:[[r1,c1,r2,c2,c]], cw, ch}
     kv    {label, items:[[k,v,cls]]}
     graph {nodes:[{id,x,y,l,c,sub,tag}], edges:[{a,b,c,dir,l,dash}], W, H, r}
     lanes {lanes:[..], blocks:[{lane,a,b,l,c}], T, now}
     plot  {W,H,x:[..],y:[..],series:[{type,pts,c,l}],vlines,rects}
     text  {s}        row {parts:[..]}  (side by side)
   Colour classes: k1..k8 solid marker, q1..q8 tint, dim. */
(function (root) {
  'use strict';
  const C = {};
  const clone = a => JSON.parse(JSON.stringify(a));
  const A = (id, vals, o) => Object.assign({ t: 'arr', id, vals: vals.slice() }, o || {});
  const fr = () => { const f = []; f.add = (note, line, parts) => { f.push({ note, line, parts: clone(parts) }); return f; }; return f; };
  const range = n => Array.from({ length: n }, (_, i) => i);
  const fmt = x => (Math.round(x * 1000) / 1000).toString();
  C.fmt = fmt;

  /* seeded RNG so every figure is the same on every load */
  C.rng = function (seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

  /* ---------------------------------------------------------------- input parsing */
  C.parse = {
    ints: s => String(s).split(/[\s,]+/).filter(Boolean).map(Number).filter(x => !Number.isNaN(x)),
    int: s => parseInt(s, 10),
    str: s => String(s),
    pairs: s => String(s).split(/[;|]/).map(p => p.trim()).filter(Boolean).map(p => p.split(/[\s,\-:]+/).filter(Boolean).map(Number)),
    grid: s => String(s).split(/[;|\/]/).map(r => r.trim()).filter(Boolean).map(r => r.replace(/\s+/g, '').split('')),
    words: s => String(s).split(/[\s,]+/).filter(Boolean),
  };

  const T = {};
  C.traces = T;

  /* ═══════════════════════════════ 03 · prefix sums ═══════════════════════════════ */
  T.subarraySumK = {
    title: 'Subarray sum equals k — prefix sums + a hash map', ch: '03',
    inputs: [{ k: 'nums', l: 'nums', def: '1, 2, -1, 3, 1, 2, -2, 1', type: 'ints' }, { k: 'k', l: 'k', def: '3', type: 'int' }],
    code: ['def subarray_sum(nums, k):', '    seen = {0: 1}          # prefix sum -> how many times', '    pre = count = 0', '    for x in nums:', '        pre += x', '        count += seen.get(pre - k, 0)', '        seen[pre] = seen.get(pre, 0) + 1', '    return count'],
    gen({ nums, k }) {
      const f = fr(), seen = { 0: 1 }; let pre = 0, count = 0; const P = [];
      const parts = (i, hit) => [A('a', nums, { label: 'nums', ptrs: i >= 0 ? [{ i, l: 'i', c: 1 }] : [], cls: Object.fromEntries(range(nums.length).filter(j => j > i).map(j => [j, 'dim'])) }),
        A('p', P, { label: 'prefix', cls: hit != null ? { [P.length - 1]: 'k1' } : {} }),
        { t: 'kv', id: 'seen', label: 'seen (prefix → count)', items: Object.keys(seen).map(s => [s, seen[s], hit != null && +s === hit ? 'k3' : 'q0']) },
        { t: 'text', id: 'c', s: 'count = ' + count }];
      f.add('Start with <code>seen = {0: 1}</code>: the empty prefix, so a subarray that starts at index 0 can be counted.', 2, parts(-1));
      nums.forEach((x, i) => {
        pre += x; P.push(pre);
        const need = pre - k, got = seen[need] || 0;
        f.add(`prefix = ${pre}. A subarray ending here sums to k exactly when an earlier prefix equals <b>${pre} − ${k} = ${need}</b>.`, 5, parts(i, null));
        count += got;
        f.add(got ? `Found ${need} in the map ${got}× → <b>${got}</b> new subarray${got > 1 ? 's' : ''} end here (count = ${count}).` : `No earlier prefix ${need}; nothing ends here.`, 6, parts(i, got ? need : null));
        seen[pre] = (seen[pre] || 0) + 1;
        f.add(`Record prefix ${pre}.`, 7, parts(i, pre));
      });
      f.add(`<b>${count}</b> subarrays sum to ${k}. One pass, O(n) time and space.`, 8, parts(nums.length, null));
      f.result = count; return f;
    }
  };

  /* ═══════════════════════════════ 04 · two pointers ═══════════════════════════════ */
  T.twoSumSorted = {
    title: 'Two pointers from both ends — pair with a target sum', ch: '04',
    inputs: [{ k: 'nums', l: 'sorted nums', def: '1, 3, 4, 6, 8, 11, 14, 17', type: 'ints' }, { k: 'target', l: 'target', def: '18', type: 'int' }],
    code: ['def two_sum_sorted(nums, target):', '    lo, hi = 0, len(nums) - 1', '    while lo < hi:', '        s = nums[lo] + nums[hi]', '        if s == target:', '            return lo, hi', '        if s < target:', '            lo += 1        # need a bigger sum', '        else:', '            hi -= 1        # need a smaller sum', '    return None'],
    gen({ nums, target }) {
      const a = nums.slice().sort((x, y) => x - y), f = fr(); let lo = 0, hi = a.length - 1;
      const P = (c) => [A('a', a, { label: 'nums', ptrs: [{ i: lo, l: 'lo', c: 1 }, { i: hi, l: 'hi', c: 2 }], cls: Object.assign(Object.fromEntries(range(a.length).filter(i => i < lo || i > hi).map(i => [i, 'dim'])), c || {}), ranges: [{ a: lo, b: hi, c: 6 }] }),
        { t: 'text', id: 's', s: lo < hi ? `nums[lo] + nums[hi] = ${a[lo]} + ${a[hi]} = ${a[lo] + a[hi]}   (target ${target})` : '' }];
      f.add('Sorted input: the smallest sum uses the two left cells, the largest the two right ones. Start at both ends.', 2, P());
      while (lo < hi) {
        const s = a[lo] + a[hi];
        if (s === target) { f.add(`${a[lo]} + ${a[hi]} = ${target}. <b>Found it</b> — every pair we skipped was provably too small or too big.`, 6, P({ [lo]: 'k3', [hi]: 'k3' })); f.result = [lo, hi]; return f; }
        if (s < target) { f.add(`${s} &lt; ${target}: nums[lo] can't be in any answer (even paired with the biggest value it falls short). Discard it.`, 8, P({ [lo]: 'q2' })); lo++; }
        else { f.add(`${s} &gt; ${target}: nums[hi] can't be in any answer (even with the smallest value it overshoots). Discard it.`, 10, P({ [hi]: 'q2' })); hi--; }
      }
      f.add('The pointers met: no pair sums to the target. O(n) time, O(1) space.', 11, P()); f.result = null; return f;
    }
  };

  T.dutchFlag = {
    title: 'Three-way partition (Dutch national flag) — three pointers, one pass', ch: '04',
    inputs: [{ k: 'nums', l: 'nums (0/1/2)', def: '2, 0, 2, 1, 1, 0, 2, 1, 0, 1', type: 'ints' }],
    code: ['def sort_colors(a):', '    lo, mid, hi = 0, 0, len(a) - 1', '    while mid <= hi:', '        if a[mid] == 0:', '            a[lo], a[mid] = a[mid], a[lo]', '            lo += 1; mid += 1', '        elif a[mid] == 1:', '            mid += 1', '        else:', '            a[mid], a[hi] = a[hi], a[mid]', '            hi -= 1      # do NOT advance mid: the swapped-in value is unseen'],
    gen({ nums }) {
      const a = nums.map(x => Math.max(0, Math.min(2, x))), f = fr(); let lo = 0, mid = 0, hi = a.length - 1;
      const col = v => v === 0 ? 'k2' : v === 1 ? 'q0' : 'k1';
      const P = () => [A('a', a, { label: 'a', cls: Object.fromEntries(a.map((v, i) => [i, (i >= mid && i <= hi) ? 'q4' : col(v)])), ptrs: [{ i: lo, l: 'lo', c: 2 }, { i: Math.min(mid, a.length - 1), l: 'mid', c: 4 }, { i: Math.max(hi, 0), l: 'hi', c: 1 }], ranges: mid <= hi ? [{ a: mid, b: hi, c: 4, l: 'unseen' }] : [] })];
      f.add('Invariant: <b>[0, lo)</b> are 0s, <b>[lo, mid)</b> are 1s, <b>(hi, end]</b> are 2s, and <b>[mid, hi]</b> is still unseen (amber).', 2, P());
      while (mid <= hi) {
        if (a[mid] === 0) { [a[lo], a[mid]] = [a[mid], a[lo]]; f.add('a[mid] = 0 → swap it to the 0-zone; both lo and mid move on.', 5, P()); lo++; mid++; }
        else if (a[mid] === 1) { f.add('a[mid] = 1 → already in the right zone; just move mid.', 8, P()); mid++; }
        else { [a[mid], a[hi]] = [a[hi], a[mid]]; f.add('a[mid] = 2 → swap it to the end; hi shrinks. mid stays: the value that came back is unseen.', 10, P()); hi--; }
        f.add('', 3, P());
      }
      f.add('mid passed hi: nothing unseen is left. One pass, O(1) extra space.', 3, P());
      f.result = a; return f.filter(x => x.note !== '' || x === f[f.length - 1]).concat([]).map(x => x) && Object.assign(f.filter(x => x.note !== ''), { result: a });
    }
  };

  T.trapWater = {
    title: 'Trapping rain water — two pointers that move the lower wall', ch: '04',
    inputs: [{ k: 'h', l: 'heights', def: '0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1', type: 'ints' }],
    code: ['def trap(h):', '    l, r = 0, len(h) - 1', '    lmax = rmax = water = 0', '    while l < r:', '        if h[l] < h[r]:              # left wall is the limit', '            lmax = max(lmax, h[l])', '            water += lmax - h[l]', '            l += 1', '        else:                        # right wall is the limit', '            rmax = max(rmax, h[r])', '            water += rmax - h[r]', '            r -= 1', '    return water'],
    gen({ h }) {
      const f = fr(), W = h.map(() => 0); let l = 0, r = h.length - 1, lmax = 0, rmax = 0, water = 0;
      const P = (c) => [A('h', h, { label: 'height', bars: true, water: W.slice(), ptrs: [{ i: l, l: 'l', c: 1 }, { i: r, l: 'r', c: 2 }], cls: c || {} }), { t: 'text', id: 't', s: `lmax = ${lmax}   rmax = ${rmax}   water = ${water}` }];
      f.add('Water above a bar = min(highest wall left, highest wall right) − its height. Whichever side is lower is the one we can settle.', 2, P());
      while (l < r) {
        if (h[l] < h[r]) { lmax = Math.max(lmax, h[l]); W[l] = lmax - h[l]; water += W[l]; f.add(`h[l]=${h[l]} &lt; h[r]=${h[r]}: a wall ≥ ${h[r]} exists on the right, so bar l holds lmax − h[l] = ${W[l]}.`, 7, P({ [l]: 'k1' })); l++; }
        else { rmax = Math.max(rmax, h[r]); W[r] = rmax - h[r]; water += W[r]; f.add(`h[r]=${h[r]} ≤ h[l]=${h[l]}: bar r is bounded by rmax, holds ${W[r]}.`, 11, P({ [r]: 'k2' })); r--; }
      }
      f.add(`<b>${water}</b> units of water. O(n) time, O(1) space — no prefix-max arrays needed.`, 13, P()); f.result = water; return f;
    }
  };

  /* ═══════════════════════════════ 05 · sliding window ═══════════════════════════════ */
  T.longestUnique = {
    title: 'Variable window — longest substring without repeats', ch: '05',
    inputs: [{ k: 's', l: 's', def: 'abcabcbbxyz', type: 'str' }],
    code: ['def longest_unique(s):', '    last = {}                  # char -> last index seen', '    left = best = 0', '    for right, ch in enumerate(s):', '        if ch in last and last[ch] >= left:', '            left = last[ch] + 1   # jump past the repeat', '        last[ch] = right', '        best = max(best, right - left + 1)', '    return best'],
    gen({ s }) {
      const a = s.split(''), f = fr(), last = {}; let left = 0, best = 0, bl = 0, br = -1;
      const P = (right, c) => [A('s', a, { label: 's', idx: true, ranges: right >= 0 ? [{ a: left, b: right, c: 3, l: 'window' }] : [], ptrs: right >= 0 ? [{ i: left, l: 'L', c: 1 }, { i: right, l: 'R', c: 2 }] : [], cls: c || {} }),
        { t: 'kv', id: 'last', label: 'last index', items: Object.keys(last).map(k => [k, last[k], last[k] >= left ? 'q3' : 'q0']) },
        { t: 'text', id: 'b', s: `best = ${best}` + (br >= 0 ? `  ("${s.slice(bl, br + 1)}")` : '') }];
      f.add('Grow the window on the right; when a character repeats inside it, jump the left edge past the earlier copy.', 3, P(-1));
      a.forEach((ch, right) => {
        if (ch in last && last[ch] >= left) { f.add(`'${ch}' is already in the window at ${last[ch]}. Move L to ${last[ch] + 1}.`, 6, P(right, { [last[ch]]: 'k2', [right]: 'k2' })); left = last[ch] + 1; }
        last[ch] = right;
        if (right - left + 1 > best) { best = right - left + 1; bl = left; br = right; }
        f.add(`Window [${left}, ${right}] = "${s.slice(left, right + 1)}", length ${right - left + 1}.`, 8, P(right));
      });
      f.add(`Longest: <b>${best}</b>. Each index enters and leaves the window at most once → O(n).`, 9, P(-1, Object.fromEntries(range(br - bl + 1).map(i => [bl + i, 'k3']))));
      f.result = best; return f;
    }
  };

  T.windowMax = {
    title: 'Fixed window + monotonic deque — sliding-window maximum', ch: '05',
    inputs: [{ k: 'nums', l: 'nums', def: '1, 3, -1, -3, 5, 3, 6, 7, 2, 1', type: 'ints' }, { k: 'k', l: 'k', def: '3', type: 'int' }],
    code: ['from collections import deque', 'def max_sliding_window(nums, k):', '    dq, out = deque(), []      # indices; their values decrease', '    for i, x in enumerate(nums):', '        while dq and nums[dq[-1]] <= x:', '            dq.pop()           # smaller & older: can never be a max', '        dq.append(i)', '        if dq[0] <= i - k:', '            dq.popleft()       # fell out of the window', '        if i >= k - 1:', '            out.append(nums[dq[0]])', '    return out'],
    gen({ nums, k }) {
      const f = fr(), dq = [], out = []; k = Math.max(1, Math.min(k, nums.length));
      const P = (i, c) => [A('a', nums, { label: 'nums', idx: true, ptrs: i >= 0 ? [{ i, l: 'i', c: 1 }] : [], ranges: i >= 0 ? [{ a: Math.max(0, i - k + 1), b: i, c: 6, l: 'window' }] : [], cls: Object.assign(Object.fromEntries(dq.map(j => [j, 'q5'])), c || {}) }),
        A('d', dq.map(j => nums[j]), { label: 'deque (values)', cls: dq.length ? { 0: 'k5' } : {} }), A('o', out, { label: 'out' })];
      f.add('The deque keeps candidates for the max, values strictly decreasing from front to back. The front is always the window max.', 3, P(-1));
      nums.forEach((x, i) => {
        while (dq.length && nums[dq[dq.length - 1]] <= x) { const j = dq.pop(); f.add(`nums[${j}] = ${nums[j]} ≤ ${x}: it is older and smaller, so it can never be a maximum again. Pop it.`, 6, P(i, { [j]: 'k2' })); }
        dq.push(i); f.add(`Push index ${i} (value ${x}).`, 7, P(i));
        if (dq[0] <= i - k) { const j = dq.shift(); f.add(`Front index ${j} left the window. Pop it from the front.`, 9, P(i, { [j]: 'dim' })); }
        if (i >= k - 1) { out.push(nums[dq[0]]); f.add(`Window max = nums[${dq[0]}] = <b>${nums[dq[0]]}</b>.`, 11, P(i, { [dq[0]]: 'k3' })); }
      });
      f.add(`Done: [${out.join(', ')}]. Each index is pushed and popped at most once → O(n).`, 12, P(-1)); f.result = out; return f;
    }
  };

  /* ═══════════════════════════════ 06 · binary search ═══════════════════════════════ */
  T.lowerBound = {
    title: 'Binary search with an invariant — lower_bound (bisect_left)', ch: '06',
    inputs: [{ k: 'nums', l: 'sorted nums', def: '2, 4, 4, 4, 7, 9, 12, 15, 15, 20', type: 'ints' }, { k: 'x', l: 'x', def: '9', type: 'int' }],
    code: ['def lower_bound(a, x):', '    lo, hi = 0, len(a)            # the answer is in [lo, hi]', '    while lo < hi:', '        mid = (lo + hi) // 2', '        if a[mid] < x:', '            lo = mid + 1          # mid and everything left: too small', '        else:', '            hi = mid              # mid is >= x: it could be the answer', '    return lo                     # first index with a[i] >= x'],
    gen({ nums, x }) {
      const a = nums.slice().sort((p, q) => p - q), f = fr(); let lo = 0, hi = a.length;
      const P = (mid, c) => [A('a', a, { label: 'a', idx: true, ghost: true, cls: Object.assign(Object.fromEntries(range(a.length).map(i => [i, i < lo ? 'q2' : i >= hi ? 'q3' : 'q0'])), c || {}), ptrs: [{ i: lo, l: 'lo', c: 1 }, { i: hi, l: 'hi', c: 2 }].concat(mid != null ? [{ i: mid, l: 'mid', c: 4 }] : []) })];
      f.add(`Find the first index with a[i] ≥ ${x}. Red = known too small, green = known ≥ x, white = still unknown. The answer always lies in [lo, hi].`, 2, P());
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        f.add(`mid = (${lo} + ${hi}) // 2 = ${mid}; a[mid] = ${a[mid]}.`, 4, P(mid, { [mid]: 'k4' }));
        if (a[mid] < x) { lo = mid + 1; f.add(`${a[mid]} &lt; ${x}: the answer is right of mid. lo = ${lo}.`, 6, P(null)); }
        else { hi = mid; f.add(`${a[mid]} ≥ ${x}: mid might be the answer; keep it. hi = ${hi}.`, 8, P(null)); }
      }
      f.add(`lo == hi == <b>${lo}</b>${lo < a.length ? ` (a[${lo}] = ${a[lo]})` : ' (past the end: every value is smaller)'}. ⌈log₂(${a.length + 1})⌉ = ${Math.ceil(Math.log2(a.length + 1))} probes at most.`, 9, P(null, lo < a.length ? { [lo]: 'k3' } : {}));
      f.result = lo; return f;
    }
  };

  T.bisectAnswer = {
    title: 'Bisect the answer — minimum eating speed', ch: '06',
    inputs: [{ k: 'piles', l: 'piles', def: '3, 6, 7, 11', type: 'ints' }, { k: 'h', l: 'hours h', def: '8', type: 'int' }],
    code: ['def min_speed(piles, h):', '    def ok(k):                       # can we finish at speed k?', '        return sum((p + k - 1) // k for p in piles) <= h', '    lo, hi = 1, max(piles)', '    while lo < hi:', '        mid = (lo + hi) // 2', '        if ok(mid):', '            hi = mid                 # feasible: try slower', '        else:', '            lo = mid + 1             # infeasible: must be faster', '    return lo'],
    gen({ piles, h }) {
      piles = piles.map(p => Math.max(1, Math.min(40, p))); const f = fr(), M = Math.max(...piles), ks = range(M).map(i => i + 1), known = {};
      let lo = 1, hi = M;
      const hours = k => piles.reduce((s, p) => s + Math.ceil(p / k), 0);
      const P = (mid) => [A('p', piles, { label: 'piles' }), A('k', ks, { label: 'speed k', cls: Object.fromEntries(ks.map(k => [k - 1, known[k] === true ? 'q3' : known[k] === false ? 'q2' : (k < lo || k > hi) ? 'dim' : 'q0'])), ptrs: [{ i: lo - 1, l: 'lo', c: 1 }, { i: hi - 1, l: 'hi', c: 2 }].concat(mid ? [{ i: mid - 1, l: 'mid', c: 4 }] : []) }),
        { t: 'text', id: 't', s: mid ? `ok(${mid}): hours = ${piles.map(p => '⌈' + p + '/' + mid + '⌉').join(' + ')} = ${hours(mid)} ${hours(mid) <= h ? '≤' : '>'} ${h}` : 'feasible(k) is monotone: F F F … F T T … T' }];
      f.add('We are not searching an array; we search the <b>answer space</b> k ∈ [1, max(piles)]. Feasibility flips once from false to true.', 4, P());
      while (lo < hi) {
        const mid = (lo + hi) >> 1, ok = hours(mid) <= h; known[mid] = ok;
        for (let k = 1; k <= M; k++) { if (ok && k >= mid) known[k] = known[k] ?? true; if (!ok && k <= mid) known[k] = known[k] ?? false; }
        f.add(`Test k = ${mid}: ${hours(mid)} hours → ${ok ? '<b>feasible</b>, so every faster speed is too' : '<b>too slow</b>, so every slower speed is too'}.`, ok ? 8 : 10, P(mid));
        if (ok) hi = mid; else lo = mid + 1;
      }
      f.add(`Smallest feasible speed: <b>${lo}</b>. O(n log max) instead of trying every k.`, 11, P(lo)); f.result = lo; return f;
    }
  };

  /* ═══════════════════════════════ 07 · monotonic stack ═══════════════════════════════ */
  T.nextGreater = {
    title: 'Monotonic stack — next greater element', ch: '07',
    inputs: [{ k: 'a', l: 'a', def: '2, 7, 3, 5, 4, 6, 8, 1, 3', type: 'ints' }],
    code: ['def next_greater(a):', '    ans = [-1] * len(a)', '    st = []                        # indices; values decreasing', '    for i, x in enumerate(a):', '        while st and a[st[-1]] < x:', '            ans[st.pop()] = x      # x is the first bigger value to its right', '        st.append(i)', '    return ans'],
    gen({ a }) {
      const f = fr(), ans = a.map(() => -1), st = [];
      const P = (i, c) => [A('a', a, { label: 'a', bars: true, idx: true, ptrs: i >= 0 ? [{ i, l: 'i', c: 1 }] : [], cls: Object.assign(Object.fromEntries(st.map(j => [j, 'q5'])), c || {}) }),
        A('st', st.map(j => a[j]), { label: 'stack (bottom → top)', cls: st.length ? { [st.length - 1]: 'k5' } : {} }), A('ans', ans, { label: 'ans', cls: Object.fromEntries(ans.map((v, j) => [j, v >= 0 ? 'q3' : 'q0'])) })];
      f.add('The stack holds indices still waiting for a bigger value. Their values decrease from bottom to top.', 3, P(-1));
      a.forEach((x, i) => {
        while (st.length && a[st[st.length - 1]] < x) { const j = st.pop(); ans[j] = x; f.add(`${x} &gt; a[${j}] = ${a[j]}: it is the first bigger value to the right of ${j}. Pop and record.`, 6, P(i, { [j]: 'k3', [i]: 'k1' })); }
        st.push(i); f.add(`Push ${i} (value ${x}); it now waits for something bigger.`, 7, P(i));
      });
      f.add(`Left on the stack: nothing bigger to their right (−1). Every index pushed and popped once → O(n).`, 8, P(-1)); f.result = ans; return f;
    }
  };

  /* ═══════════════════════════════ 08 · linked lists ═══════════════════════════════ */
  T.reverseList = {
    title: 'Reverse a linked list — three pointers', ch: '08',
    inputs: [{ k: 'vals', l: 'values', def: '1, 2, 3, 4, 5', type: 'ints' }],
    code: ['def reverse(head):', '    prev, cur = None, head', '    while cur:', '        nxt = cur.next      # save the rest of the list', '        cur.next = prev     # flip one arrow', '        prev, cur = cur, nxt', '    return prev'],
    gen({ vals }) {
      vals = vals.slice(0, 8); const n = vals.length, f = fr(), next = range(n).map(i => i + 1 < n ? i + 1 : -1);
      let prev = -1, cur = n ? 0 : -1, nxt = -1;
      const P = () => {
        const nodes = vals.map((v, i) => ({ id: 'n' + i, x: 60 + i * 86, y: 70, l: String(v), c: i === cur ? 'k1' : i === prev ? 'k2' : i === nxt ? 'k4' : 'q0', tag: [i === prev ? 'prev' : '', i === cur ? 'cur' : '', i === nxt ? 'nxt' : ''].filter(Boolean).join(' · ') }));
        nodes.push({ id: 'nil', x: 60 + n * 86, y: 70, l: '∅', c: 'q0', sq: true, tag: cur === -1 && prev >= 0 ? '' : '' });
        nodes.push({ id: 'nil0', x: -26, y: 70, l: '∅', c: 'q0', sq: true });
        const edges = [];
        next.forEach((j, i) => { const to = j === -1 ? (i < (prev === -1 ? 0 : 0) ? 'nil0' : (j === -1 && i === n - 1 && next[i] === -1 && vals.length && isFlipped(i) ? 'nil0' : 'nil')) : 'n' + j; edges.push({ a: 'n' + i, b: to, dir: 1, c: isFlipped(i) ? 2 : 0, bend: isFlipped(i) ? -26 : 0 }); });
        return [{ t: 'graph', id: 'g', W: 60 + n * 86 + 60, H: 130, r: 22, nodes, edges }];
      };
      const flipped = {}; const isFlipped = i => !!flipped[i];
      f.add('Each node points right. We walk once, flipping one arrow per step; <code>nxt</code> remembers where the rest of the list is.', 2, P());
      while (cur !== -1) {
        nxt = next[cur]; f.add(`Save nxt = ${nxt === -1 ? 'None' : vals[nxt]} before we lose it.`, 4, P());
        next[cur] = prev; flipped[cur] = true; f.add(`Flip: ${vals[cur]}.next → ${prev === -1 ? 'None' : vals[prev]}.`, 5, P());
        prev = cur; cur = nxt; nxt = -1; f.add(`Advance: prev = ${vals[prev]}, cur = ${cur === -1 ? 'None' : vals[cur]}.`, 6, P());
      }
      f.add(`cur is None: return prev = ${prev === -1 ? 'None' : vals[prev]}, the new head. O(n) time, O(1) space.`, 7, P());
      const out = []; let p = prev; while (p !== -1) { out.push(vals[p]); p = next[p]; }
      f.result = out; return f;
    }
  };

  T.floyd = {
    title: "Floyd's tortoise and hare — find where the cycle starts", ch: '08',
    inputs: [{ k: 'n', l: 'nodes', def: '10', type: 'int' }, { k: 'entry', l: 'cycle starts at', def: '3', type: 'int' }],
    code: ['def cycle_start(head):', '    slow = fast = head', '    while fast and fast.next:', '        slow, fast = slow.next, fast.next.next', '        if slow is fast:             # they met inside the cycle', '            slow = head', '            while slow is not fast:  # walk both at speed 1', '                slow, fast = slow.next, fast.next', '            return slow              # the cycle entry', '    return None'],
    gen({ n, entry }) {
      n = Math.max(3, Math.min(14, n)); entry = Math.max(0, Math.min(n - 2, entry));
      const nxt = i => i + 1 < n ? i + 1 : entry, f = fr(), L = n - entry;
      const pos = range(n).map(i => {
        if (i < entry) return [40 + i * 70, 150];
        const k = i - entry, ang = Math.PI - 2 * Math.PI * k / L, cx = 40 + entry * 70 + 90, R = Math.max(70, L * 13);
        return [cx + R * Math.cos(ang), 150 - R * Math.sin(ang)];
      });
      const W = Math.max(...pos.map(p => p[0])) + 50, H = 150 + Math.max(70, L * 13) + 40;
      let slow = 0, fast = 0, phase = 1;
      const P = (c) => [{ t: 'graph', id: 'g', W, H, r: 19, nodes: range(n).map(i => ({ id: 'n' + i, x: pos[i][0], y: pos[i][1] + 10, l: String(i), c: (c && c[i]) || (i === slow && i === fast ? 'k3' : i === slow ? 'k1' : i === fast ? 'k2' : 'q0'), tag: [i === slow ? '🐢 slow' : '', i === fast ? '🐇 fast' : ''].filter(Boolean).join(' ') })), edges: range(n).map(i => ({ a: 'n' + i, b: 'n' + nxt(i), dir: 1, c: i === n - 1 ? 7 : 0 })) }];
      f.add(`A list of ${n} nodes whose tail links back to node ${entry}. Slow moves 1 step, fast moves 2.`, 2, P());
      for (let g = 0; g < 4 * n; g++) {
        slow = nxt(slow); fast = nxt(nxt(fast)); f.add(`slow → ${slow}, fast → ${fast}.`, 4, P());
        if (slow === fast) { f.add(`They meet at node ${slow}. Inside a cycle the gap closes by 1 per step, so they must meet.`, 5, P()); break; }
      }
      slow = 0; phase = 2; f.add('Reset slow to the head; now both move 1 step. (Distance head→entry = distance meeting→entry, modulo the cycle length.)', 6, P());
      while (slow !== fast) { slow = nxt(slow); fast = nxt(fast); f.add(`slow → ${slow}, fast → ${fast}.`, 8, P()); }
      f.add(`They meet again at node <b>${slow}</b>: the cycle entry. O(n) time, O(1) space.`, 9, P({ [slow]: 'k3' }));
      f.result = slow; void phase; return f;
    }
  };

  /* ═══════════════════════════════ 09 · heaps ═══════════════════════════════ */
  const heapTree = (h, c) => ({ t: 'tree', id: 'ht', heap: h.slice(), cls: c || {} });
  T.heapOps = {
    title: 'A binary heap is an array — sift up on push, sift down on pop', ch: '09',
    inputs: [{ k: 'ops', l: 'ops', def: 'push 7, push 3, push 9, push 1, push 5, push 2, pop, pop, push 4', type: 'str' }],
    code: ['def push(h, x):', '    h.append(x); i = len(h) - 1', '    while i > 0 and h[(i - 1) // 2] > h[i]:     # parent bigger? swap up', '        p = (i - 1) // 2', '        h[i], h[p] = h[p], h[i]; i = p', 'def pop(h):', '    top, last = h[0], h.pop()', '    if h:', '        h[0] = last; i = 0', '        while True:                             # swap down with the smaller child', '            kids = [j for j in (2*i + 1, 2*i + 2) if j < len(h)]', '            c = min(kids, key=h.__getitem__, default=None)', '            if c is None or h[i] <= h[c]: break', '            h[i], h[c] = h[c], h[i]; i = c', '    return top'],
    gen({ ops }) {
      const h = [], out = [], f = fr();
      const P = (c, note) => [heapTree(h, c), A('arr', h, { label: 'array', idx: true, cls: c || {} }), A('out', out, { label: 'popped' })];
      f.add('Children of index i live at 2i+1 and 2i+2; its parent at (i−1)//2. The smallest value is always at index 0.', 0, P());
      String(ops).split(',').map(s => s.trim()).filter(Boolean).slice(0, 18).forEach(op => {
        const m = op.match(/push\s+(-?\d+)/i);
        if (m) {
          const x = +m[1]; h.push(x); let i = h.length - 1; f.add(`push ${x}: append at index ${i}.`, 2, P({ [i]: 'k1' }));
          while (i > 0 && h[(i - 1) >> 1] > h[i]) { const p = (i - 1) >> 1; [h[i], h[p]] = [h[p], h[i]]; f.add(`Parent ${h[i]} &gt; ${h[p]}: swap up.`, 5, P({ [p]: 'k1', [i]: 'q1' })); i = p; }
          f.add(`Heap property holds again (${Math.floor(Math.log2(h.length)) + 1} levels → O(log n)).`, 3, P({ [i]: 'k3' }));
        } else if (/pop/i.test(op) && h.length) {
          const top = h[0], last = h.pop(); out.push(top);
          if (h.length) {
            h[0] = last; let i = 0; f.add(`pop → ${top}. Move the last value (${last}) to the root.`, 9, P({ 0: 'k2' }));
            for (;;) {
              const kids = [2 * i + 1, 2 * i + 2].filter(j => j < h.length); if (!kids.length) break;
              const c = kids.reduce((a, b) => h[b] < h[a] ? b : a); if (h[i] <= h[c]) break;
              [h[i], h[c]] = [h[c], h[i]]; f.add(`${h[c]} &gt; smaller child ${h[i]}: swap down.`, 14, P({ [c]: 'k2', [i]: 'q2' })); i = c;
            }
            f.add('Sifted down into place.', 13, P({ [i]: 'k3' }));
          } else f.add(`pop → ${top}. The heap is now empty.`, 7, P());
        }
      });
      f.result = out; return f;
    }
  };

  T.topK = {
    title: 'Top-k largest with a size-k min-heap', ch: '09',
    inputs: [{ k: 'nums', l: 'stream', def: '5, 1, 9, 3, 12, 7, 2, 15, 8, 6', type: 'ints' }, { k: 'k', l: 'k', def: '3', type: 'int' }],
    code: ['import heapq', 'def top_k(stream, k):', '    h = []                          # min-heap of the k largest so far', '    for x in stream:', '        if len(h) < k:', '            heapq.heappush(h, x)', '        elif x > h[0]:              # beats the smallest of the top k', '            heapq.heapreplace(h, x)', '    return sorted(h, reverse=True)'],
    gen({ nums, k }) {
      k = Math.max(1, Math.min(k, 7)); const h = [], f = fr();
      const push = x => { h.push(x); let i = h.length - 1; while (i > 0 && h[(i - 1) >> 1] > h[i]) { const p = (i - 1) >> 1; [h[i], h[p]] = [h[p], h[i]]; i = p; } };
      const rep = x => { h[0] = x; let i = 0; for (;;) { const ks = [2 * i + 1, 2 * i + 2].filter(j => j < h.length); if (!ks.length) break; const c = ks.reduce((a, b) => h[b] < h[a] ? b : a); if (h[i] <= h[c]) break; [h[i], h[c]] = [h[c], h[i]]; i = c; } };
      const P = (i, c) => [A('s', nums, { label: 'stream', ptrs: i >= 0 ? [{ i, l: 'x', c: 1 }] : [], cls: Object.fromEntries(range(nums.length).filter(j => j > i).map(j => [j, 'dim'])) }), heapTree(h, c), { t: 'text', id: 't', s: h.length ? `heap[0] = ${h[0]} is the k-th largest so far` : '' }];
      f.add(`Keep only the k = ${k} largest seen so far. The root is the weakest member — the one to beat.`, 3, P(-1));
      nums.forEach((x, i) => {
        if (h.length < k) { push(x); f.add(`Fewer than k: push ${x}.`, 6, P(i)); }
        else if (x > h[0]) { const old = h[0]; rep(x); f.add(`${x} &gt; root ${old}: replace the root and sift down.`, 8, P(i, { 0: 'k3' })); }
        else f.add(`${x} ≤ root ${h[0]}: it cannot be in the top ${k}. Skip.`, 7, P(i, { 0: 'q2' }));
      });
      const res = h.slice().sort((a, b) => b - a);
      f.add(`Top ${k}: <b>${res.join(', ')}</b>. O(n log k) time, O(k) memory — works on an endless stream.`, 9, P(nums.length)); f.result = res; return f;
    }
  };

  /* ═══════════════════════════════ 10 · intervals ═══════════════════════════════ */
  T.mergeIntervals = {
    title: 'Merge overlapping intervals — sort by start, extend or open', ch: '10',
    inputs: [{ k: 'iv', l: 'intervals', def: '1-3; 8-10; 2-6; 15-18; 17-20; 9-12', type: 'pairs' }],
    code: ['def merge(iv):', '    iv.sort()                          # by start', '    out = []', '    for s, e in iv:', '        if out and s <= out[-1][1]:', '            out[-1][1] = max(out[-1][1], e)   # overlap: extend', '        else:', '            out.append([s, e])             # gap: start a new one', '    return out'],
    gen({ iv }) {
      iv = iv.filter(p => p.length >= 2).map(p => [Math.min(p[0], p[1]), Math.max(p[0], p[1])]).slice(0, 10).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const out = [], f = fr(), Tm = Math.max(1, ...iv.map(p => p[1])) + 1;
      const P = (cur) => [{ t: 'lanes', id: 'l', T: Tm, lanes: iv.map((p, i) => 'iv ' + i).concat(['merged']), blocks: iv.map((p, i) => ({ lane: i, a: p[0], b: p[1], l: p[0] + '–' + p[1], c: i === cur ? 'k1' : i < cur ? 'q1' : 'q0' })).concat(out.map((p, j) => ({ lane: iv.length, a: p[0], b: p[1], l: p[0] + '–' + p[1], c: 'k' + (3 + (j % 4)) }))), now: cur >= 0 && cur < iv.length ? iv[cur][0] : null }];
      f.add('After sorting by start, an interval can only overlap the <b>last</b> merged one.', 2, P(-1));
      iv.forEach(([s, e], i) => {
        if (out.length && s <= out[out.length - 1][1]) { out[out.length - 1][1] = Math.max(out[out.length - 1][1], e); f.add(`${s} ≤ ${out[out.length - 1][1]} (end of last): overlap. Extend to ${out[out.length - 1][1]}.`, 6, P(i)); }
        else { out.push([s, e]); f.add(`${s} starts after the last merged interval ends: open a new one.`, 8, P(i)); }
      });
      f.add(`<b>${out.length}</b> merged intervals. O(n log n) for the sort, O(n) for the sweep.`, 9, P(iv.length)); f.result = out; return f;
    }
  };

  T.meetingRooms = {
    title: 'Minimum meeting rooms — a min-heap of end times', ch: '10',
    inputs: [{ k: 'iv', l: 'meetings', def: '0-30; 5-10; 15-20; 7-12; 22-28; 11-16', type: 'pairs' }],
    code: ['import heapq', 'def min_rooms(iv):', '    iv.sort()                          # by start time', '    ends = []                          # min-heap: when each room frees up', '    for s, e in iv:', '        if ends and ends[0] <= s:', '            heapq.heapreplace(ends, e)     # reuse the room that frees first', '        else:', '            heapq.heappush(ends, e)        # every room is busy: open one', '    return len(ends)'],
    gen({ iv }) {
      iv = iv.filter(p => p.length >= 2).map(p => [Math.min(p[0], p[1]), Math.max(p[0], p[1])]).slice(0, 10).sort((a, b) => a[0] - b[0]);
      const rooms = [], f = fr(), placed = [], Tm = Math.max(1, ...iv.map(p => p[1])) + 1;
      const P = (cur) => [{ t: 'lanes', id: 'l', T: Tm, lanes: (rooms.length ? rooms : [0]).map((_, r) => 'room ' + (r + 1)), blocks: placed.map(p => ({ lane: p.r, a: p.s, b: p.e, l: p.s + '–' + p.e, c: p.i === cur ? 'k1' : 'k' + (3 + (p.r % 5)) })), now: cur >= 0 && cur < iv.length ? iv[cur][0] : null },
        A('h', rooms.slice().sort((a, b) => a - b), { label: 'end times (heap)' })];
      f.add('Sort by start. Keep, for every room, the time it frees up. The earliest-freeing room is the only one worth checking.', 3, P(-1));
      iv.forEach(([s, e], i) => {
        let best = -1; rooms.forEach((t, r) => { if (t <= s && (best < 0 || t < rooms[best])) best = r; });
        const minEnd = rooms.length ? Math.min(...rooms) : null;
        if (rooms.length && minEnd <= s) { const r = rooms.indexOf(minEnd); rooms[r] = e; placed.push({ s, e, r, i }); f.add(`Meeting ${s}–${e}: room ${r + 1} is free since ${minEnd}. Reuse it.`, 7, P(i)); }
        else { rooms.push(e); placed.push({ s, e, r: rooms.length - 1, i }); f.add(`Meeting ${s}–${e}: every room is busy (earliest frees at ${minEnd ?? '—'}). Open room ${rooms.length}.`, 9, P(i)); }
        void best;
      });
      f.add(`<b>${rooms.length}</b> rooms. Equivalent to the maximum number of meetings overlapping at one instant (a sweep line).`, 10, P(iv.length)); f.result = rooms.length; return f;
    }
  };

  /* ═══════════════════════════════ 11 · trees ═══════════════════════════════ */
  C.buildTree = function (arr) {
    /* level-order array with null for missing → nodes {id, v, l, r} */
    const nodes = []; if (!arr.length || arr[0] == null) return { nodes, root: -1 };
    nodes.push({ id: 0, v: arr[0], l: -1, r: -1 }); const q = [0]; let i = 1;
    while (q.length && i < arr.length) {
      const p = q.shift();
      if (i < arr.length && arr[i] != null) { nodes.push({ id: nodes.length, v: arr[i], l: -1, r: -1 }); nodes[p].l = nodes.length - 1; q.push(nodes.length - 1); } i++;
      if (i < arr.length && arr[i] != null) { nodes.push({ id: nodes.length, v: arr[i], l: -1, r: -1 }); nodes[p].r = nodes.length - 1; q.push(nodes.length - 1); } i++;
    }
    return { nodes, root: 0 };
  };
  T.traversals = {
    title: 'Tree traversals — the same walk, three moments to record', ch: '11',
    inputs: [{ k: 'tree', l: 'level order (null = none)', def: '8, 4, 12, 2, 6, 10, 14, 1, null, 5, 7', type: 'str' }, { k: 'order', l: 'order', def: 'inorder', type: 'choice', opts: ['preorder', 'inorder', 'postorder', 'level'] }],
    code: inp => inp && inp.order === 'level'
      ? ['def level_order(root):', '    q, out = deque([root]), []', '    while q:', '        node = q.popleft()', '        out.append(node.val)', '        for kid in (node.left, node.right):', '            if kid: q.append(kid)', '    return out']
      : ['def dfs(node, out):', '    if not node:', '        return', '    ' + (inp && inp.order === 'preorder' ? 'out.append(node.val)       # PRE: before the children' : '# (pre slot)'), '    dfs(node.left, out)', '    ' + (!inp || inp.order === 'inorder' ? 'out.append(node.val)       # IN: between the children' : '# (in slot)'), '    dfs(node.right, out)', '    ' + (inp && inp.order === 'postorder' ? 'out.append(node.val)       # POST: after the children' : '# (post slot)')],
    gen({ tree, order }) {
      const arr = String(tree).split(/[\s,]+/).filter(Boolean).slice(0, 15).map(s => /null|none|-/i.test(s) ? null : Number(s));
      const { nodes, root } = C.buildTree(arr); const f = fr(), out = [], done = {};
      const P = (cur, c) => [{ t: 'tree', id: 'tr', nodes: nodes.map(n => ({ id: n.id, v: n.v, l: n.l, r: n.r })), root, cls: Object.assign(Object.fromEntries(nodes.map(n => [n.id, done[n.id] ? 'q3' : 'q0'])), cur != null ? { [cur]: 'k1' } : {}, c || {}) }, A('o', out, { label: 'out' })];
      f.add(`Every DFS visits each node three times: before its left subtree, between, and after. <b>${order}</b> records the value at ${order === 'preorder' ? 'the first' : order === 'inorder' ? 'the middle' : order === 'postorder' ? 'the last' : '— (level order uses a queue instead)'} moment.`, 1, P(null));
      if (root < 0) { f.result = out; return f; }
      if (order === 'level') {
        const q = [root];
        while (q.length) { const u = q.shift(); out.push(nodes[u].v); done[u] = 1; f.add(`Dequeue ${nodes[u].v} and record it; enqueue its children.`, 5, P(u)); [nodes[u].l, nodes[u].r].forEach(k => { if (k >= 0) q.push(k); }); }
      } else {
        const go = u => {
          if (u < 0) return;
          if (order === 'preorder') { out.push(nodes[u].v); done[u] = 1; f.add(`Arrive at ${nodes[u].v}: record it (pre).`, 4, P(u)); } else f.add(`Arrive at ${nodes[u].v}; go left first.`, 5, P(u));
          go(nodes[u].l);
          if (order === 'inorder') { out.push(nodes[u].v); done[u] = 1; f.add(`Back at ${nodes[u].v} from the left: record it (in).`, 6, P(u)); }
          go(nodes[u].r);
          if (order === 'postorder') { out.push(nodes[u].v); done[u] = 1; f.add(`Both subtrees done: record ${nodes[u].v} (post).`, 8, P(u)); }
        };
        go(root);
      }
      f.add(`${order}: <b>${out.join(', ')}</b>${order === 'inorder' ? ' — sorted, because this is a BST.' : '.'}`, 0, P(null)); f.result = out; return f;
    }
  };

  /* ═══════════════════════════════ 12 · graphs ═══════════════════════════════ */
  T.islands = {
    title: 'Grid BFS — count islands by flooding each one', ch: '12',
    inputs: [{ k: 'g', l: 'grid rows (1 land, 0 water)', def: '11000110; 11000100; 00100000; 00011011; 10011001; 10000011', type: 'grid' }],
    code: ['def num_islands(g):', '    R, C, n = len(g), len(g[0]), 0', '    for r in range(R):', '        for c in range(C):', "            if g[r][c] == '1':", "                n += 1; g[r][c] = '#'; q = deque([(r, c)])", '                while q:', '                    y, x = q.popleft()', '                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):', '                        ny, nx = y + dy, x + dx', "                        if 0 <= ny < R and 0 <= nx < C and g[ny][nx] == '1':", "                            g[ny][nx] = '#'; q.append((ny, nx))", '    return n'],
    gen({ g }) {
      g = g.slice(0, 10).map(r => r.slice(0, 14)); const R = g.length, Cc = Math.max(...g.map(r => r.length)); const f = fr();
      const lab = g.map(r => range(Cc).map(c => r[c] === '1' ? 0 : -1)); let n = 0;
      const cls = (q, cur) => { const o = {}; for (let r = 0; r < R; r++) for (let c = 0; c < Cc; c++) { const v = lab[r][c]; o[r + ',' + c] = v === -1 ? 'w' : v === 0 ? 'q0' : 'k' + (1 + (v - 1) % 8); } (q || []).forEach(([y, x]) => { o[y + ',' + x] += ' ring'; }); if (cur) o[cur[0] + ',' + cur[1]] += ' cur'; return o; };
      const P = (q, cur) => [{ t: 'grid', id: 'g', rows: lab.map(r => r.map(v => v === -1 ? '' : v === 0 ? '' : v)), cls: cls(q, cur), cw: 34, ch: 34 }, { t: 'text', id: 't', s: `islands = ${n}` + (q ? `   queue: ${q.length}` : '') }];
      f.add('Scan cells left to right. Each time we hit unvisited land, that is a new island: flood it with BFS so we never count it again.', 3, P());
      for (let r = 0; r < R; r++) for (let c = 0; c < Cc; c++) {
        if (lab[r][c] !== 0) continue;
        n++; lab[r][c] = n; const q = [[r, c]]; f.add(`New land at (${r}, ${c}) → island #${n}. Mark it and start a BFS.`, 6, P(q, [r, c]));
        while (q.length) {
          const [y, x] = q.shift(); const added = [];
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dy, dx]) => { const ny = y + dy, nx = x + dx; if (ny >= 0 && ny < R && nx >= 0 && nx < Cc && lab[ny][nx] === 0) { lab[ny][nx] = n; q.push([ny, nx]); added.push([ny, nx]); } });
          f.add(`Pop (${y}, ${x}); ${added.length ? 'claim ' + added.length + ' new neighbour' + (added.length > 1 ? 's' : '') : 'no unvisited land around it'}.`, added.length ? 12 : 8, P(q, [y, x]));
        }
      }
      f.add(`<b>${n}</b> islands. Every cell is enqueued at most once → O(R·C).`, 13, P()); f.result = n; return f;
    }
  };

  C.layerLayout = function (n, edges, W, H) {
    /* longest-path layering for a DAG, falling back gracefully on cycles */
    const indeg = range(n).map(() => 0), adj = range(n).map(() => []); edges.forEach(([a, b]) => { adj[a].push(b); indeg[b]++; });
    const layer = range(n).map(() => 0), q = range(n).filter(i => !indeg[i]), d = indeg.slice(), seen = [];
    while (q.length) { const u = q.shift(); seen.push(u); adj[u].forEach(v => { layer[v] = Math.max(layer[v], layer[u] + 1); if (--d[v] === 0) q.push(v); }); }
    const L = Math.max(0, ...layer) + 1, by = range(L).map(() => []); range(n).forEach(i => by[layer[i]].push(i));
    return range(n).map(i => { const l = layer[i], k = by[l].indexOf(i), m = by[l].length; return [50 + (W - 100) * (L > 1 ? l / (L - 1) : .5), 40 + (H - 80) * (m > 1 ? k / (m - 1) : .5)]; });
  };
  T.topoSort = {
    title: "Topological sort — Kahn's algorithm peels off in-degree 0", ch: '12',
    inputs: [{ k: 'n', l: 'nodes', def: '8', type: 'int' }, { k: 'edges', l: 'edges a>b', def: '0>2, 1>2, 1>3, 2>4, 3>4, 3>5, 4>6, 5>6, 6>7, 0>5', type: 'str' }],
    code: ['def topo(n, edges):', '    g, indeg = defaultdict(list), [0] * n', '    for a, b in edges:', '        g[a].append(b); indeg[b] += 1', '    q = deque(i for i in range(n) if indeg[i] == 0)', '    order = []', '    while q:', '        u = q.popleft(); order.append(u)', '        for v in g[u]:', '            indeg[v] -= 1', '            if indeg[v] == 0: q.append(v)', '    return order if len(order) == n else []    # [] means a cycle'],
    gen({ n, edges }) {
      n = Math.max(2, Math.min(12, n)); const E = String(edges).split(/[,;]/).map(s => s.match(/(\d+)\s*[>-]+\s*(\d+)/)).filter(Boolean).map(m => [+m[1], +m[2]]).filter(([a, b]) => a < n && b < n && a !== b);
      const W = 640, H = 260, pos = C.layerLayout(n, E, W, H), indeg = range(n).map(() => 0), adj = range(n).map(() => []); E.forEach(([a, b]) => { adj[a].push(b); indeg[b]++; });
      const f = fr(), order = [], q = range(n).filter(i => !indeg[i]), out = {};
      const P = (u, hot) => [{ t: 'graph', id: 'g', W, H, r: 20, nodes: range(n).map(i => ({ id: 'v' + i, x: pos[i][0], y: pos[i][1], l: String(i), sub: out[i] ? '' : 'in ' + indeg[i], c: i === u ? 'k1' : out[i] ? 'q3' : q.includes(i) ? 'k4' : 'q0' })), edges: E.map(([a, b]) => ({ a: 'v' + a, b: 'v' + b, dir: 1, c: hot && hot[0] === a && hot[1] === b ? 1 : out[a] ? 'dim' : 0 })) }, A('q', q, { label: 'queue (in-degree 0)' }), A('o', order, { label: 'order' })];
      f.add('Count incoming edges. Anything with in-degree 0 has no unmet prerequisite: it can go next (amber = in the queue).', 5, P(-1));
      while (q.length) {
        const u = q.shift(); order.push(u); out[u] = 1; f.add(`Take ${u}; append it to the order.`, 8, P(u));
        adj[u].forEach(v => { indeg[v]--; if (!indeg[v]) q.push(v); f.add(`Remove edge ${u}→${v}: in-degree of ${v} drops to ${indeg[v]}${indeg[v] ? '' : ' — ready'}.`, indeg[v] ? 10 : 11, P(u, [u, v])); });
      }
      const ok = order.length === n;
      f.add(ok ? `Order: <b>${order.join(' → ')}</b>. O(V + E).` : `Only ${order.length} of ${n} nodes came out: the rest sit on a <b>cycle</b>, so no valid order exists.`, 12, P(-1));
      f.result = ok ? order : []; f.edges = E; return f;
    }
  };

  /* ═══════════════════════════════ 13 · shortest paths & union-find ═══════════════════════════════ */
  C.GRAPH1 = { n: 7, pos: [[60, 140], [190, 50], [190, 230], [330, 140], [470, 50], [470, 230], [600, 140]], edges: [[0, 1, 4], [0, 2, 2], [1, 2, 1], [1, 3, 5], [2, 3, 8], [2, 5, 10], [3, 4, 2], [3, 5, 6], [4, 6, 3], [5, 6, 1], [4, 5, 2]] };
  T.dijkstra = {
    title: "Dijkstra — always settle the closest unsettled node", ch: '13',
    inputs: [{ k: 'src', l: 'source', def: '0', type: 'int' }],
    code: ['def dijkstra(adj, src):', '    dist = {src: 0}', '    pq = [(0, src)]', '    while pq:', '        d, u = heapq.heappop(pq)', '        if d > dist.get(u, inf):', '            continue                     # stale entry', '        for v, w in adj[u]:', '            if d + w < dist.get(v, inf):', '                dist[v] = d + w', '                heapq.heappush(pq, (d + w, v))', '    return dist'],
    gen({ src }) {
      const G = C.GRAPH1, n = G.n; src = Math.max(0, Math.min(n - 1, src | 0));
      const adj = range(n).map(() => []); G.edges.forEach(([a, b, w]) => { adj[a].push([b, w]); adj[b].push([a, w]); });
      const dist = range(n).map(() => Infinity), prev = range(n).map(() => -1), done = {}, pq = [[0, src]]; dist[src] = 0; const f = fr();
      const tree = () => { const s = {}; range(n).forEach(v => { if (prev[v] >= 0) s[Math.min(v, prev[v]) + '-' + Math.max(v, prev[v])] = 1; }); return s; };
      const P = (u, hot) => { const tr = tree(); return [{ t: 'graph', id: 'g', W: 660, H: 280, r: 22, nodes: range(n).map(i => ({ id: 'v' + i, x: G.pos[i][0], y: G.pos[i][1], l: String(i), sub: dist[i] === Infinity ? '∞' : 'd=' + dist[i], c: i === u ? 'k1' : done[i] ? 'k3' : dist[i] < Infinity ? 'q4' : 'q0' })), edges: G.edges.map(([a, b, w]) => ({ a: 'v' + a, b: 'v' + b, l: String(w), c: hot && ((hot[0] === a && hot[1] === b) || (hot[0] === b && hot[1] === a)) ? 1 : tr[Math.min(a, b) + '-' + Math.max(a, b)] ? 3 : 0 })) }, A('pq', pq.slice().sort((x, y) => x[0] - y[0]).map(e => e[0] + ':' + e[1]), { label: 'heap (dist:node)', w: 50 })]; };
      f.add(`dist[${src}] = 0, everything else ∞. The heap hands back the smallest tentative distance first.`, 3, P(-1));
      while (pq.length) {
        pq.sort((x, y) => x[0] - y[0]); const [d, u] = pq.shift();
        if (d > dist[u] || done[u]) { f.add(`Pop ${d}:${u} — stale (we already settled ${u} at ${dist[u]}). Skip.`, 7, P(-1)); continue; }
        done[u] = 1; f.add(`Pop node ${u} at distance ${d}: no shorter path can exist (all weights ≥ 0), so it is <b>settled</b>.`, 5, P(u));
        adj[u].forEach(([v, w]) => { if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; pq.push([d + w, v]); f.add(`Relax ${u}→${v}: ${d} + ${w} = ${d + w} beats the old value. Update and push.`, 10, P(u, [u, v])); } });
      }
      f.add(`Shortest distances: ${dist.map((d, i) => i + ':' + d).join('  ')}. Green edges form the shortest-path tree. O((V+E) log V).`, 12, P(-1)); f.result = dist; return f;
    }
  };

  T.unionFind = {
    title: 'Union-Find — union by size with path compression', ch: '13',
    inputs: [{ k: 'n', l: 'elements', def: '10', type: 'int' }, { k: 'ops', l: 'unions a-b', def: '0-1, 2-3, 4-5, 1-3, 6-7, 5-7, 8-9, 3-7, find 6', type: 'str' }],
    code: ['class DSU:', '    def __init__(self, n):', '        self.p, self.sz = list(range(n)), [1] * n', '    def find(self, x):', '        while self.p[x] != x:', '            self.p[x] = self.p[self.p[x]]     # path halving', '            x = self.p[x]', '        return x', '    def union(self, a, b):', '        a, b = self.find(a), self.find(b)', '        if a == b: return False', '        if self.sz[a] < self.sz[b]: a, b = b, a   # hang small under big', '        self.p[b] = a; self.sz[a] += self.sz[b]', '        return True'],
    gen({ n, ops }) {
      n = Math.max(2, Math.min(14, n)); const p = range(n), sz = range(n).map(() => 1), f = fr(); let comps = n;
      const layout = () => {
        const kids = range(n).map(() => []); range(n).forEach(i => { if (p[i] !== i) kids[p[i]].push(i); });
        const roots = range(n).filter(i => p[i] === i), pos = {}; let x = 0;
        const place = (u, d) => { if (!kids[u].length) { pos[u] = [x++, d]; return; } kids[u].forEach(k => place(k, d + 1)); const xs = kids[u].map(k => pos[k][0]); pos[u] = [(Math.min(...xs) + Math.max(...xs)) / 2, d]; };
        roots.forEach(r => { place(r, 0); x += .6; });
        return pos;
      };
      const P = (hot) => { const pos = layout(); const W = Math.max(...Object.values(pos).map(q => q[0])) * 56 + 100; return [{ t: 'graph', id: 'g', W: Math.max(W, 300), H: 210, r: 18, nodes: range(n).map(i => ({ id: 'e' + i, x: 50 + pos[i][0] * 56, y: 36 + pos[i][1] * 62, l: String(i), c: hot && hot.includes(i) ? 'k1' : p[i] === i ? 'k5' : 'q5' })), edges: range(n).filter(i => p[i] !== i).map(i => ({ a: 'e' + i, b: 'e' + p[i], dir: 1, c: 5 })) }, A('par', p, { label: 'parent', idx: true }), { t: 'text', id: 't', s: `components = ${comps}` }]; };
      const find = x => { const path = [x]; while (p[x] !== x) { p[x] = p[p[x]]; x = p[x]; path.push(x); } return [x, path]; };
      f.add('Each element starts as its own root (violet). parent[i] = i.', 3, P());
      String(ops).split(',').map(s => s.trim()).filter(Boolean).slice(0, 16).forEach(op => {
        let m = op.match(/find\s+(\d+)/i);
        if (m) { const x = +m[1] % n; const before = p.slice(); const [r, path] = find(x); f.add(`find(${x}) walks ${path.join(' → ')}; path halving re-points nodes closer to root ${r}${before.join() !== p.join() ? ' (the tree just got flatter)' : ''}.`, 6, P(path)); return; }
        m = op.match(/(\d+)\s*-\s*(\d+)/); if (!m) return;
        const a0 = +m[1] % n, b0 = +m[2] % n; let [a] = find(a0), [b] = find(b0);
        if (a === b) { f.add(`union(${a0}, ${b0}): same root ${a} — already connected (this edge would close a cycle).`, 11, P([a0, b0])); return; }
        if (sz[a] < sz[b]) [a, b] = [b, a]; p[b] = a; sz[a] += sz[b]; comps--;
        f.add(`union(${a0}, ${b0}): roots ${a} (size ${sz[a] - sz[b]}) and ${b} (size ${sz[b]}). Hang the smaller tree under the bigger.`, 13, P([a, b]));
      });
      f.add(`Near-constant time per operation: O(α(n)) amortised with both tricks. ${comps} components remain.`, 14, P()); f.result = comps; f.parent = p; return f;
    }
  };

  /* ═══════════════════════════════ 14 · backtracking ═══════════════════════════════ */
  T.backtrack = {
    title: 'Backtracking — the recursion tree of choose / explore / un-choose', ch: '14',
    inputs: [{ k: 'nums', l: 'nums', def: '1, 2, 3', type: 'ints' }, { k: 'mode', l: 'generate', def: 'subsets', type: 'choice', opts: ['subsets', 'permutations', 'combinations k=2'] }],
    code: inp => (inp && inp.mode === 'permutations')
      ? ['def permutations(nums):', '    out, path, used = [], [], [False] * len(nums)', '    def go():', '        if len(path) == len(nums):', '            out.append(path[:]); return', '        for i, x in enumerate(nums):', '            if used[i]: continue', '            used[i] = True; path.append(x)      # choose', '            go()                                # explore', '            path.pop(); used[i] = False         # un-choose', '    go(); return out']
      : ['def subsets(nums' + (inp && /comb/.test(inp.mode) ? ', k' : '') + '):', '    out, path = [], []', '    def go(start):', '        ' + (inp && /comb/.test(inp.mode) ? 'if len(path) == k: out.append(path[:]); return' : 'out.append(path[:])            # every node is a subset'), '        for i in range(start, len(nums)):', '            path.append(nums[i])           # choose', '            go(i + 1)                      # explore', '            path.pop()                     # un-choose', '    go(0); return out'],
    gen({ nums, mode }) {
      nums = nums.slice(0, mode === 'permutations' ? 4 : 5); const f = fr(), out = [], nodes = [], edges = [];
      const perm = mode === 'permutations', comb = /comb/.test(mode), K = 2;
      /* build the full tree first, then reveal it */
      const build = (path, used, start, parent, depth) => {
        const id = nodes.length; nodes.push({ id, path: path.slice(), depth, parent, kids: [] }); if (parent >= 0) nodes[parent].kids.push(id);
        if (perm) { if (path.length === nums.length) return id; nums.forEach((x, i) => { if (!used[i]) { used[i] = true; path.push(x); build(path, used, 0, id, depth + 1); path.pop(); used[i] = false; } }); }
        else { if (comb && path.length === K) return id; for (let i = start; i < nums.length; i++) { path.push(nums[i]); build(path, used, i + 1, id, depth + 1); path.pop(); } }
        return id;
      };
      build([], nums.map(() => false), 0, -1, 0);
      let x = 0; const pos = {}; const place = u => { const nd = nodes[u]; if (!nd.kids.length) { pos[u] = x++; return; } nd.kids.forEach(place); pos[u] = (pos[nd.kids[0]] + pos[nd.kids[nd.kids.length - 1]]) / 2; }; place(0);
      const depthMax = Math.max(...nodes.map(n => n.depth)), dx = Math.max(34, Math.min(56, 760 / Math.max(1, x)));
      const W = x * dx + 40, H = depthMax * 66 + 70, shown = {}, emitted = {};
      const label = nd => nd.path.length ? nd.path.join('') : '∅';
      const P = (cur) => [{ t: 'graph', id: 'g', W, H, r: 16, small: true, nodes: nodes.map(nd => ({ id: 'b' + nd.id, x: 24 + pos[nd.id] * dx, y: 30 + nd.depth * 66, l: label(nd), c: nd.id === cur ? 'k1' : emitted[nd.id] ? 'k3' : shown[nd.id] ? 'q1' : 'hide' })), edges: nodes.filter(nd => nd.parent >= 0).map(nd => ({ a: 'b' + nd.parent, b: 'b' + nd.id, c: shown[nd.id] ? (onPath(cur, nd.id) ? 1 : 0) : 'hide' })) }, A('o', out.map(o => o.length ? o.join('') : '∅'), { label: 'output', w: 48 })];
      const onPath = (cur, id) => { let u = cur; while (u >= 0) { if (u === id) return true; u = nodes[u].parent; } return false; };
      const isLeaf = nd => perm ? nd.path.length === nums.length : comb ? nd.path.length === K : true;
      const walk = u => {
        const nd = nodes[u]; shown[u] = 1;
        if (isLeaf(nd)) { out.push(nd.path.slice()); emitted[u] = 1; f.add(`Record [${nd.path.join(', ')}].`, perm ? 5 : 4, P(u)); }
        else f.add(nd.path.length ? `Chose ${nd.path[nd.path.length - 1]}: path = [${nd.path.join(', ')}]. Explore further.` : 'Start with an empty path.', perm ? 8 : 6, P(u));
        nd.kids.forEach(k => { walk(k); f.add(`Back at [${nd.path.join(', ')}]: un-choose and try the next option.`, perm ? 10 : 8, P(u)); });
      };
      walk(0);
      f.add(`<b>${out.length}</b> results${perm ? ` (n! = ${out.length})` : comb ? ` (C(${nums.length},2) = ${out.length})` : ` (2ⁿ = ${out.length})`}. The tree <i>is</i> the search space; pruning means not drawing a branch.`, 0, P(-1));
      f.result = out; return f;
    }
  };

  T.nQueens = {
    title: 'N-Queens — place row by row, prune attacked squares', ch: '14',
    inputs: [{ k: 'n', l: 'n', def: '5', type: 'int' }],
    code: ['def solve(n):', '    cols, d1, d2, out, q = set(), set(), set(), [], []', '    def go(r):', '        if r == n: out.append(q[:]); return', '        for c in range(n):', '            if c in cols or r - c in d1 or r + c in d2:', '                continue                        # attacked: prune', '            cols.add(c); d1.add(r - c); d2.add(r + c); q.append(c)', '            go(r + 1)', '            cols.remove(c); d1.remove(r - c); d2.remove(r + c); q.pop()', '    go(0); return out'],
    gen({ n }) {
      n = Math.max(4, Math.min(7, n)); const f = fr(), q = [], cols = new Set(), d1 = new Set(), d2 = new Set(); let sols = 0; const first = [];
      const P = (try_) => { const cls = {}; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const att = cols.has(c) || d1.has(r - c) || d2.has(r + c); cls[r + ',' + c] = ((r + c) % 2 ? 'q0' : 'w') + (att && r >= q.length ? ' att' : ''); } q.forEach((c, r) => { cls[r + ',' + c] = 'k5'; }); if (try_) cls[try_[0] + ',' + try_[1]] = try_[2]; return [{ t: 'grid', id: 'b', rows: range(n).map(r => range(n).map(c => q[r] === c ? '♛' : '')), cls, cw: 40, ch: 40 }, { t: 'text', id: 't', s: `solutions found: ${sols}` }]; };
      let budget = 140;
      const go = r => {
        if (budget <= 0) return; if (r === n) { sols++; if (!first.length) first.push(q.slice()); f.add(`Row ${n} reached: <b>solution #${sols}</b> [${q.join(', ')}].`, 4, P()); budget -= 4; return; }
        for (let c = 0; c < n && budget > 0; c++) {
          if (cols.has(c) || d1.has(r - c) || d2.has(r + c)) { if (budget > 30) f.add(`(${r}, ${c}) is attacked — prune.`, 7, P([r, c, 'k2'])); budget--; continue; }
          cols.add(c); d1.add(r - c); d2.add(r + c); q.push(c); f.add(`Place a queen at row ${r}, column ${c}.`, 8, P()); budget--;
          go(r + 1);
          cols.delete(c); d1.delete(r - c); d2.delete(r + c); q.pop(); if (budget > 0) f.add(`Undo row ${r}, column ${c}; try the next column.`, 10, P()); budget--;
        }
      };
      go(0);
      const all = (() => { let cnt = 0; const cs = new Set(), a = new Set(), b = new Set(); const g = r => { if (r === n) { cnt++; return; } for (let c = 0; c < n; c++) { if (cs.has(c) || a.has(r - c) || b.has(r + c)) continue; cs.add(c); a.add(r - c); b.add(r + c); g(r + 1); cs.delete(c); a.delete(r - c); b.delete(r + c); } }; g(0); return cnt; })();
      f.add(`The full search finds <b>${all}</b> solutions for n = ${n}. Sets for columns and both diagonals make each attack test O(1).`, 11, P()); f.result = all; return f;
    }
  };

  /* ═══════════════════════════════ 15 · DP foundations ═══════════════════════════════ */
  T.editDistance = {
    title: 'Edit distance — a 2-D table where each cell looks up, left and diagonally', ch: '15',
    inputs: [{ k: 'a', l: 'word a', def: 'kitten', type: 'str' }, { k: 'b', l: 'word b', def: 'sitting', type: 'str' }],
    code: ['def edit_distance(a, b):', '    m, n = len(a), len(b)', '    dp = [[0] * (n + 1) for _ in range(m + 1)]', '    for i in range(m + 1): dp[i][0] = i       # delete everything', '    for j in range(n + 1): dp[0][j] = j       # insert everything', '    for i in range(1, m + 1):', '        for j in range(1, n + 1):', '            if a[i - 1] == b[j - 1]:', '                dp[i][j] = dp[i - 1][j - 1]     # free match', '            else:', '                dp[i][j] = 1 + min(dp[i - 1][j],      # delete', '                                   dp[i][j - 1],      # insert', '                                   dp[i - 1][j - 1])  # replace', '    return dp[m][n]'],
    gen({ a, b }) {
      a = a.slice(0, 9); b = b.slice(0, 10); const m = a.length, n = b.length, f = fr();
      const dp = range(m + 1).map(() => range(n + 1).map(() => null));
      const P = (cur, arrows, path) => { const cls = {}; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) cls[i + ',' + j] = dp[i][j] == null ? 'w' : (i === 0 || j === 0) ? 'q0' : 'q1'; (path || []).forEach(([i, j]) => { cls[i + ',' + j] = 'k3'; }); if (cur) cls[cur[0] + ',' + cur[1]] = 'k1'; return [{ t: 'grid', id: 'dp', rows: dp.map(r => r.map(v => v == null ? '' : v)), cls, rl: ['∅'].concat(a.split('')), cl: ['∅'].concat(b.split('')), arrows: arrows || [], cw: 36, ch: 32 }]; };
      for (let i = 0; i <= m; i++) dp[i][0] = i; for (let j = 0; j <= n; j++) dp[0][j] = j;
      f.add('dp[i][j] = edits to turn a[:i] into b[:j]. Row 0 and column 0 are the base cases: insert or delete everything.', 5, P());
      let budget = 0;
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) { dp[i][j] = dp[i - 1][j - 1]; if (budget++ < 70) f.add(`'${a[i - 1]}' = '${b[j - 1]}': copy the diagonal, ${dp[i][j]}.`, 9, P([i, j], [[i - 1, j - 1, i, j, 3]])); }
        else { const d = dp[i - 1][j], ins = dp[i][j - 1], r = dp[i - 1][j - 1]; dp[i][j] = 1 + Math.min(d, ins, r); if (budget++ < 70) f.add(`'${a[i - 1]}' ≠ '${b[j - 1]}': 1 + min(delete ${d}, insert ${ins}, replace ${r}) = ${dp[i][j]}.`, 11, P([i, j], [[i - 1, j, i, j, 2], [i, j - 1, i, j, 2], [i - 1, j - 1, i, j, 2]])); }
      }
      const path = [[m, n]]; let i = m, j = n;
      while (i > 0 || j > 0) { if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) { i--; j--; } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) { i--; j--; } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) i--; else j--; path.push([i, j]); }
      f.add(`Answer in the corner: <b>${dp[m][n]}</b>. The green path traces one optimal edit script back. O(m·n) time; O(min(m,n)) memory with two rows.`, 14, P(null, [], path));
      f.result = dp[m][n]; return f;
    }
  };

  T.lis = {
    title: 'Longest increasing subsequence in O(n log n) — patience piles + bisect', ch: '15',
    inputs: [{ k: 'nums', l: 'nums', def: '10, 9, 2, 5, 3, 7, 101, 18, 4, 19', type: 'ints' }],
    code: ['from bisect import bisect_left', 'def lis_length(nums):', '    tails = []          # tails[k] = smallest tail of an increasing run of length k+1', '    for x in nums:', '        i = bisect_left(tails, x)', '        if i == len(tails):', '            tails.append(x)       # x extends the longest run', '        else:', '            tails[i] = x          # x is a smaller tail for length i+1', '    return len(tails)'],
    gen({ nums }) {
      const tails = [], f = fr();
      const P = (i, c) => [A('a', nums, { label: 'nums', ptrs: i >= 0 ? [{ i, l: 'x', c: 1 }] : [], cls: Object.fromEntries(range(nums.length).filter(j => j > i).map(j => [j, 'dim'])) }), A('t', tails, { label: 'tails', idx: true, cls: c || {} })];
      f.add('tails[k] is the smallest possible last value of an increasing subsequence of length k+1. It is always sorted — so we can bisect it.', 3, P(-1));
      nums.forEach((x, i) => {
        let lo = 0, hi = tails.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m] < x) lo = m + 1; else hi = m; }
        if (lo === tails.length) { tails.push(x); f.add(`${x} is bigger than every tail: it extends the longest run to length ${tails.length}.`, 7, P(i, { [lo]: 'k3' })); }
        else { const old = tails[lo]; tails[lo] = x; f.add(`bisect_left → ${lo}. ${x} replaces ${old}: a run of length ${lo + 1} can now end lower, which only helps later.`, 9, P(i, { [lo]: 'k4' })); }
      });
      f.add(`LIS length = <b>${tails.length}</b>. (tails itself is not necessarily a valid subsequence — only its length is.)`, 10, P(nums.length)); f.result = tails.length; return f;
    }
  };

  /* ═══════════════════════════════ 16 · knapsack ═══════════════════════════════ */
  T.knapsack = {
    title: '0/1 knapsack — each cell is “skip it” vs “take it”', ch: '16',
    inputs: [{ k: 'w', l: 'weights', def: '1, 3, 4, 5', type: 'ints' }, { k: 'v', l: 'values', def: '1, 4, 5, 7', type: 'ints' }, { k: 'W', l: 'capacity', def: '7', type: 'int' }],
    code: ['def knapsack(w, v, W):', '    n = len(w)', '    dp = [[0] * (W + 1) for _ in range(n + 1)]   # dp[i][c]: best with items[:i], capacity c', '    for i in range(1, n + 1):', '        for c in range(W + 1):', '            dp[i][c] = dp[i - 1][c]                   # skip item i-1', '            if w[i - 1] <= c:', '                dp[i][c] = max(dp[i][c],', '                               dp[i - 1][c - w[i - 1]] + v[i - 1])   # take it', '    return dp[n][W]'],
    gen({ w, v, W }) {
      const n = Math.min(w.length, v.length, 6); w = w.slice(0, n); v = v.slice(0, n); W = Math.max(1, Math.min(W, 12)); const f = fr();
      const dp = range(n + 1).map(i => range(W + 1).map(() => i === 0 ? 0 : null));
      const P = (cur, arrows, chosen) => { const cls = {}; for (let i = 0; i <= n; i++) for (let c = 0; c <= W; c++) cls[i + ',' + c] = dp[i][c] == null ? 'w' : i === 0 ? 'q0' : 'q4'; (chosen || []).forEach(([i, c]) => { cls[i + ',' + c] = 'k3'; }); if (cur) cls[cur[0] + ',' + cur[1]] = 'k1'; return [{ t: 'grid', id: 'dp', rows: dp.map(r => r.map(x => x == null ? '' : x)), cls, rl: ['—'].concat(w.map((x, i) => `#${i} w${x} v${v[i]}`)), cl: range(W + 1).map(String), arrows: arrows || [], cw: 34, ch: 32, rlw: 96 }]; };
      f.add('Rows = items considered so far, columns = capacity. Row 0: no items, value 0.', 3, P());
      for (let i = 1; i <= n; i++) for (let c = 0; c <= W; c++) {
        const skip = dp[i - 1][c];
        if (w[i - 1] <= c) { const take = dp[i - 1][c - w[i - 1]] + v[i - 1]; dp[i][c] = Math.max(skip, take); f.add(`cap ${c}: skip → ${skip}; take (w ${w[i - 1]}) → dp[${i - 1}][${c - w[i - 1]}] + ${v[i - 1]} = ${take}. Keep ${dp[i][c]}.`, 8, P([i, c], [[i - 1, c, i, c, skip >= take ? 3 : 2], [i - 1, c - w[i - 1], i, c, take > skip ? 3 : 2]])); }
        else { dp[i][c] = skip; f.add(`cap ${c} &lt; weight ${w[i - 1]}: cannot take item ${i - 1}; copy from above (${skip}).`, 5, P([i, c], [[i - 1, c, i, c, 3]])); }
      }
      const chosen = [], items = []; let c = W;
      for (let i = n; i >= 1; i--) { chosen.push([i, c]); if (dp[i][c] !== dp[i - 1][c]) { items.push(i - 1); c -= w[i - 1]; } }
      f.add(`Best value <b>${dp[n][W]}</b> using items ${items.reverse().join(', ') || '—'}. Walk back: a cell that differs from the one above means “taken”. O(n·W).`, 10, P(null, [], chosen));
      f.result = dp[n][W]; return f;
    }
  };

  T.coin1d = {
    title: 'One row is enough — iteration order decides 0/1 vs unbounded', ch: '16',
    inputs: [{ k: 'coins', l: 'coins / weights', def: '1, 2, 5', type: 'ints' }, { k: 'amount', l: 'amount', def: '7', type: 'int' }, { k: 'mode', l: 'each item', def: 'unlimited', type: 'choice', opts: ['unlimited', 'at most once'] }],
    code: inp => ['def count_ways(coins, amount):', '    ways = [1] + [0] * amount          # ways[a]: ways to make a', '    for c in coins:', (inp && inp.mode === 'at most once') ? '        for a in range(amount, c - 1, -1): # RIGHT-to-left: c used once' : '        for a in range(c, amount + 1):     # LEFT-to-right: c reusable', '            ways[a] += ways[a - c]', '    return ways[amount]'],
    gen({ coins, amount, mode }) {
      amount = Math.max(1, Math.min(amount, 14)); coins = coins.filter(c => c > 0).slice(0, 5); const once = mode === 'at most once', ways = [1].concat(range(amount).map(() => 0)), f = fr();
      const P = (c, a, src) => [A('c', coins, { label: 'coins', cls: c != null ? { [coins.indexOf(c)]: 'k5' } : {} }), A('w', ways, { label: 'ways[a]', idx: true, ptrs: a != null ? [{ i: a, l: 'a', c: 1 }].concat(src != null ? [{ i: src, l: 'a−c', c: 4 }] : []) : [], cls: a != null ? { [a]: 'k1', [src]: 'q4' } : {} })];
      f.add('ways[0] = 1 (the empty combination). Process one coin at a time, adding ways[a − c] into ways[a].', 2, P());
      coins.forEach(c => {
        const order = once ? range(amount - c + 1).map(k => amount - k) : range(amount - c + 1).map(k => c + k);
        order.forEach(a => { if (a < c) return; ways[a] += ways[a - c]; f.add(`coin ${c}, a = ${a}: += ways[${a - c}] ${once ? '(still from the previous coins — we go right-to-left)' : '(may already include coin ' + c + ' — reuse allowed)'} → ${ways[a]}.`, 5, P(c, a, a - c)); });
      });
      f.add(`<b>${ways[amount]}</b> ways. Same code, one reversed loop: left-to-right reads values already updated this round (unbounded); right-to-left reads only last round's (0/1).`, 6, P()); f.result = ways[amount]; return f;
    }
  };

  /* ═══════════════════════════════ 17 · interval & state DP ═══════════════════════════════ */
  T.palindromeDP = {
    title: 'Interval DP — longest palindromic subsequence, filled by length', ch: '17',
    inputs: [{ k: 's', l: 's', def: 'character', type: 'str' }],
    code: ['def lps(s):', '    n = len(s)', '    dp = [[0] * n for _ in range(n)]', '    for i in range(n): dp[i][i] = 1', '    for length in range(2, n + 1):         # short intervals first', '        for i in range(n - length + 1):', '            j = i + length - 1', '            if s[i] == s[j]:', '                dp[i][j] = dp[i + 1][j - 1] + 2', '            else:', '                dp[i][j] = max(dp[i + 1][j], dp[i][j - 1])', '    return dp[0][n - 1]'],
    gen({ s }) {
      s = s.slice(0, 10); const n = s.length, f = fr(), dp = range(n).map(() => range(n).map(() => null));
      const P = (cur, ar) => { const cls = {}; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) cls[i + ',' + j] = j < i ? 'x' : dp[i][j] == null ? 'w' : 'q' + (1 + ((j - i) % 8)); if (cur) cls[cur[0] + ',' + cur[1]] = 'k1'; return [{ t: 'grid', id: 'dp', rows: dp.map((r, i) => r.map((v, j) => j < i ? '' : v == null ? '' : v)), cls, rl: s.split(''), cl: s.split(''), arrows: ar || [], cw: 34, ch: 32 }]; };
      for (let i = 0; i < n; i++) dp[i][i] = 1;
      f.add('dp[i][j] = LPS of s[i..j]. Length-1 intervals are 1. Bigger intervals depend only on smaller ones, so fill diagonal by diagonal.', 4, P());
      for (let L = 2; L <= n; L++) for (let i = 0; i + L - 1 < n; i++) {
        const j = i + L - 1;
        if (s[i] === s[j]) { dp[i][j] = (L === 2 ? 0 : dp[i + 1][j - 1]) + 2; f.add(`s[${i}] = s[${j}] = '${s[i]}': wrap the inside, ${dp[i][j]}.`, 9, P([i, j], L > 2 ? [[i + 1, j - 1, i, j, 3]] : [])); }
        else { dp[i][j] = Math.max(dp[i + 1][j], dp[i][j - 1]); f.add(`'${s[i]}' ≠ '${s[j]}': drop one end, max(${dp[i + 1][j]}, ${dp[i][j - 1]}) = ${dp[i][j]}.`, 11, P([i, j], [[i + 1, j, i, j, 2], [i, j - 1, i, j, 2]])); }
      }
      f.add(`Answer top-right: <b>${dp[0][n - 1]}</b>. Interval DP = iterate by length; O(n²) states, O(1) each here.`, 12, P([0, n - 1])); f.result = dp[0][n - 1]; return f;
    }
  };

  T.stockStates = {
    title: 'State-machine DP — buy/sell with a cooldown', ch: '17',
    inputs: [{ k: 'p', l: 'prices', def: '1, 2, 3, 0, 2, 5, 1, 4', type: 'ints' }],
    code: ['def max_profit(prices):', '    hold, sold, rest = -inf, 0, 0       # best cash in each state', '    for p in prices:', '        hold, sold, rest = (max(hold, rest - p),   # keep holding / buy', '                            hold + p,              # sell today', '                            max(rest, sold))       # cool down / wait', '    return max(sold, rest)'],
    gen({ p }) {
      p = p.slice(0, 11); const f = fr(), rows = [[], [], []]; let hold = -Infinity, sold = 0, rest = 0;
      const show = x => x === -Infinity ? '−∞' : x;
      const P = (j) => { const cls = {}; for (let r = 0; r < 3; r++) for (let c = 0; c < p.length; c++) cls[r + ',' + c] = c > j ? 'w' : c === j ? ['k1', 'k3', 'k4'][r] : ['q1', 'q3', 'q4'][r]; return [A('p', p, { label: 'price', bars: true, ptrs: j >= 0 ? [{ i: j, l: 'day', c: 1 }] : [] }), { t: 'grid', id: 'g', rows: rows.map(r => p.map((_, c) => r[c] == null ? '' : show(r[c]))), cls, rl: ['hold', 'sold', 'rest'], cl: p.map((_, i) => 'd' + i), cw: 40, ch: 30, rlw: 50 }]; };
      f.add('Three states: <b>hold</b> a share, just <b>sold</b> (must rest tomorrow), or <b>rest</b> (free to buy). Each day every state is a max over its incoming arrows.', 2, P(-1));
      p.forEach((x, j) => { [hold, sold, rest] = [Math.max(hold, rest - x), hold + x, Math.max(rest, sold)]; rows[0][j] = hold; rows[1][j] = sold; rows[2][j] = rest; f.add(`Day ${j}, price ${x}: hold = ${show(hold)}, sold = ${show(sold)}, rest = ${show(rest)}.`, 4, P(j)); });
      f.add(`Best final cash: <b>${Math.max(sold, rest)}</b>. Draw the states and arrows first; the code writes itself.`, 7, P(p.length)); f.result = Math.max(sold, rest); return f;
    }
  };

  /* ═══════════════════════════════ 18 · greedy ═══════════════════════════════ */
  T.activity = {
    title: 'Greedy interval scheduling — always take the earliest finish', ch: '18',
    inputs: [{ k: 'iv', l: 'intervals', def: '1-4; 3-5; 0-6; 5-7; 3-9; 5-9; 6-10; 8-11; 8-12; 2-14; 12-16', type: 'pairs' }],
    code: ['def max_non_overlapping(iv):', '    iv.sort(key=lambda p: p[1])     # by END time', '    count, end = 0, -inf', '    for s, e in iv:', '        if s >= end:                  # compatible with what we took', '            count += 1; end = e', '    return count'],
    gen({ iv }) {
      iv = iv.filter(q => q.length >= 2).map(q => [Math.min(q[0], q[1]), Math.max(q[0], q[1])]).slice(0, 12).sort((a, b) => a[1] - b[1]); const f = fr(), st = iv.map(() => 'q0'); let end = -Infinity, count = 0; const Tm = Math.max(1, ...iv.map(q => q[1])) + 1;
      const P = (cur) => [{ t: 'lanes', id: 'l', T: Tm, lanes: iv.map((q, i) => '#' + i), blocks: iv.map((q, i) => ({ lane: i, a: q[0], b: q[1], l: q[0] + '–' + q[1], c: i === cur ? (st[i] === 'k3' ? 'k3' : st[i] === 'q2' ? 'k2' : 'k1') : st[i] })), now: end === -Infinity ? null : end }];
      f.add('Sorted by end time. The interval that ends first leaves the most room for everything after it — the exchange argument.', 2, P(-1));
      iv.forEach(([s, e], i) => { if (s >= end) { st[i] = 'k3'; count++; end = e; f.add(`[${s}, ${e}] starts at ${s} ≥ ${end === e ? 'last end' : end}: take it. end = ${e}.`, 6, P(i)); } else { st[i] = 'q2'; f.add(`[${s}, ${e}] starts before ${end}: conflicts. Skip.`, 5, P(i)); } });
      f.add(`<b>${count}</b> non-overlapping intervals — provably the maximum. O(n log n).`, 7, P(-1)); f.result = count; return f;
    }
  };

  /* ═══════════════════════════════ 19 · tries & strings ═══════════════════════════════ */
  T.trie = {
    title: 'A trie — shared prefixes become shared paths', ch: '19',
    inputs: [{ k: 'words', l: 'insert', def: 'car, cart, care, cat, dog, do, dot', type: 'words' }, { k: 'q', l: 'search prefix', def: 'car', type: 'str' }],
    code: ['class Trie:', '    def __init__(self):', '        self.root = {}', '    def insert(self, w):', '        node = self.root', '        for ch in w:', '            node = node.setdefault(ch, {})', "        node['$'] = True               # end-of-word marker", '    def starts_with(self, p):', '        node = self.root', '        for ch in p:', '            if ch not in node: return False', '            node = node[ch]', '        return True'],
    gen({ words, q }) {
      words = words.slice(0, 9).map(w => w.slice(0, 8)); const f = fr(), nodes = [{ id: 0, ch: '•', par: -1, kids: {}, end: false, depth: 0 }];
      const layout = () => { let x = 0; const pos = {}; const place = u => { const ks = Object.values(nodes[u].kids); if (!ks.length) { pos[u] = x++; return; } ks.forEach(place); pos[u] = (pos[ks[0]] + pos[ks[ks.length - 1]]) / 2; }; place(0); return [pos, x]; };
      const P = (hot, c) => { const [pos, X] = layout(), D = Math.max(...nodes.map(n => n.depth)); return [{ t: 'graph', id: 'g', W: Math.max(320, X * 48 + 40), H: D * 56 + 60, r: 16, nodes: nodes.map(n => ({ id: 't' + n.id, x: 30 + pos[n.id] * 48, y: 28 + n.depth * 56, l: n.ch, c: (hot || []).includes(n.id) ? (c || 'k1') : n.end ? 'k3' : 'q0' })), edges: nodes.filter(n => n.par >= 0).map(n => ({ a: 't' + n.par, b: 't' + n.id, c: (hot || []).includes(n.id) ? 1 : 0 })) }]; };
      f.add('Each edge is one character. A node is shared by every word with that prefix. Green = a word ends here.', 3, P());
      words.forEach(w => { let u = 0; const path = [0], created = []; for (const ch of w) { if (!(ch in nodes[u].kids)) { const id = nodes.length; nodes.push({ id, ch, par: u, kids: {}, end: false, depth: nodes[u].depth + 1 }); nodes[u].kids[ch] = id; created.push(ch); } u = nodes[u].kids[ch]; path.push(u); } nodes[u].end = true; f.add(`insert "${w}": ${created.length ? 'new nodes for “' + created.join('') + '”' : 'every node already exists — just mark the end'}.`, 7, P(path)); });
      let u = 0; const path = [0]; let ok = true; for (const ch of q) { if (!(ch in nodes[u].kids)) { ok = false; break; } u = nodes[u].kids[ch]; path.push(u); }
      const count = (() => { let c = 0; const dfs = v => { if (nodes[v].end) c++; Object.values(nodes[v].kids).forEach(dfs); }; if (ok) dfs(u); return c; })();
      f.add(ok ? `starts_with("${q}") walks ${q.length} edges → <b>True</b>; ${count} word${count === 1 ? '' : 's'} below it. Cost O(len(prefix)), independent of how many words are stored.` : `starts_with("${q}") falls off the trie → <b>False</b>.`, ok ? 14 : 12, P(path, ok ? 'k4' : 'k2'));
      f.result = { nodes: nodes.length, ok, count }; return f;
    }
  };

  T.kmp = {
    title: 'KMP prefix function — how far can a mismatch fall back?', ch: '19',
    inputs: [{ k: 'p', l: 'pattern', def: 'aabaaabaab', type: 'str' }],
    code: ['def prefix_function(p):', '    pi = [0] * len(p)        # pi[i]: longest proper border of p[:i+1]', '    k = 0', '    for i in range(1, len(p)):', '        while k and p[i] != p[k]:', '            k = pi[k - 1]        # fall back to the next shorter border', '        if p[i] == p[k]:', '            k += 1', '        pi[i] = k', '    return pi'],
    gen({ p }) {
      p = p.slice(0, 14); const a = p.split(''), pi = a.map(() => null), f = fr(); pi[0] = 0; let k = 0;
      const P = (i, c) => [A('p', a, { label: 'p', idx: true, ptrs: [{ i: Math.max(0, i), l: 'i', c: 1 }, { i: k, l: 'k', c: 5 }], ranges: k > 0 && i >= 0 ? [{ a: 0, b: k - 1, c: 5 }, { a: i - k, b: i - 1, c: 1 }] : [], cls: c || {} }), A('pi', pi.map(x => x == null ? '' : x), { label: 'pi', idx: true })];
      f.add('pi[i] = length of the longest prefix of p that is also a suffix ending at i. On a mismatch we never re-read text: we jump k back to pi[k−1].', 2, P(0));
      for (let i = 1; i < a.length; i++) {
        while (k && a[i] !== a[k]) { f.add(`p[${i}]='${a[i]}' ≠ p[${k}]='${a[k]}': fall back k = pi[${k - 1}] = ${pi[k - 1]}.`, 6, P(i, { [i]: 'k2', [k]: 'k2' })); k = pi[k - 1]; }
        if (a[i] === a[k]) { k++; f.add(`p[${i}] = p[${k - 1}] = '${a[i]}': extend the border, k = ${k}.`, 8, P(i, { [i]: 'k3', [k - 1]: 'k3' })); }
        pi[i] = k; f.add(`pi[${i}] = ${k}.`, 9, P(i));
      }
      f.add(`pi = [${pi.join(', ')}]. Matching text against p then costs O(n + m) total.`, 10, P(a.length - 1)); f.result = pi; return f;
    }
  };

  /* ═══════════════════════════════ 20 · bits & math ═══════════════════════════════ */
  T.sieve = {
    title: 'Sieve of Eratosthenes — each prime crosses out its multiples', ch: '20',
    inputs: [{ k: 'n', l: 'up to', def: '100', type: 'int' }],
    code: ['def primes_up_to(n):', '    is_p = [True] * (n + 1)', '    is_p[0] = is_p[1] = False', '    for p in range(2, int(n ** 0.5) + 1):', '        if is_p[p]:', '            for m in range(p * p, n + 1, p):   # smaller multiples already gone', '                is_p[m] = False', '    return [i for i, ok in enumerate(is_p) if ok]'],
    gen({ n }) {
      n = Math.max(10, Math.min(n, 150)); const cols = 10, rows = Math.ceil(n / cols), st = range(n + 1).map(() => 0), by = range(n + 1).map(() => 0), f = fr(); let pi = 0;
      const P = (cur) => { const cls = {}, vals = []; for (let r = 0; r < rows; r++) { vals.push([]); for (let c = 0; c < cols; c++) { const v = r * cols + c + 1; vals[r].push(v <= n ? v : ''); cls[r + ',' + c] = v > n ? 'x' : v === 1 ? 'dim' : st[v] === 1 ? 'k' + (1 + by[v] % 8) : st[v] === 2 ? 'q' + (1 + by[v] % 8) + ' dimtxt' : 'q0'; if (v === cur) cls[r + ',' + c] += ' cur'; } } return [{ t: 'grid', id: 'g', rows: vals, cls, cw: 38, ch: 30 }]; };
      f.add('Start with every number marked prime. Solid = confirmed prime; tinted = crossed out, in the colour of the prime that removed it first.', 2, P());
      for (let p = 2; p <= n; p++) {
        if (st[p]) continue; st[p] = 1; by[p] = pi++;
        if (p * p > n) continue;
        for (let m = p * p; m <= n; m += p) if (!st[m]) { st[m] = 2; by[m] = by[p]; }
        f.add(`${p} is prime. Cross out ${p * p}, ${p * p + p}, … — anything smaller already fell to a smaller prime.`, 6, P(p));
      }
      for (let p = 2; p <= n; p++) if (!st[p]) { st[p] = 1; by[p] = pi++; }
      const primes = range(n + 1).filter(i => st[i] === 1);
      f.add(`${primes.length} primes ≤ ${n}. Only primes up to √${n} ≈ ${Math.floor(Math.sqrt(n))} did any work. O(n log log n).`, 8, P()); f.result = primes; return f;
    }
  };

  T.bitTricks = {
    title: 'Bit tricks you will be asked about', ch: '20',
    inputs: [{ k: 'x', l: 'x', def: '44', type: 'int' }],
    code: ['x & (x - 1)      # clear the lowest set bit   (popcount loop, power-of-two test)', 'x & -x           # isolate the lowest set bit  (Fenwick trees)', 'x | (x + 1)      # set the lowest clear bit', 'x ^ (x >> 1)     # Gray code', '(x >> k) & 1     # read bit k', 'x ^ y ^ y == x   # XOR cancels: single number, swap'],
    gen({ x }) {
      x = Math.max(1, Math.min(255, x | 0)); const f = fr(), B = 8;
      const bits = v => range(B).map(i => (v >> (B - 1 - i)) & 1);
      const row = (l, v, c) => ({ l, v: bits(v & 255), d: v & 255, c });
      const P = rs => [{ t: 'grid', id: 'g', rows: rs.map(r => r.v), cls: Object.fromEntries(rs.flatMap((r, i) => r.v.map((b, j) => [i + ',' + j, b ? r.c : 'q0']))), rl: rs.map(r => r.l), cl: range(B).map(i => String(B - 1 - i)), cw: 32, ch: 30, rlw: 92, rr: rs.map(r => '= ' + r.d) }];
      f.add(`x = ${x}: eight bits, most significant on the left.`, 0, P([row('x', x, 'k1')]));
      f.add('x − 1 flips the lowest 1 and every 0 below it. AND with x keeps everything above: the lowest set bit is gone.', 1, P([row('x', x, 'k1'), row('x − 1', x - 1, 'k4'), row('x & (x−1)', x & (x - 1), 'k3')]));
      f.add("−x is two's complement (flip, add 1): only the lowest set bit survives the AND. That is the step size in a Fenwick tree.", 2, P([row('x', x, 'k1'), row('−x', -x, 'k5'), row('x & −x', x & -x, 'k3')]));
      f.add('x + 1 turns the lowest 0 into 1 (and the 1s below it into 0s); OR restores them.', 3, P([row('x', x, 'k1'), row('x + 1', x + 1, 'k4'), row('x | (x+1)', x | (x + 1), 'k3')]));
      f.add('Gray code: consecutive integers differ in exactly one bit.', 4, P([row('x', x, 'k1'), row('x >> 1', x >> 1, 'k6'), row('x ^ (x>>1)', x ^ (x >> 1), 'k7')]));
      f.result = { clr: x & (x - 1), low: x & -x }; return f;
    }
  };

  /* ═══════════════════════════════ 21 · Fenwick ═══════════════════════════════ */
  T.fenwick = {
    title: 'Fenwick tree — each cell owns a power-of-two block', ch: '21',
    inputs: [{ k: 'a', l: 'a[1..n]', def: '3, 2, -1, 6, 5, 4, -3, 3, 7, 2, 3, 1', type: 'ints' }, { k: 'q', l: 'prefix sum up to', def: '11', type: 'int' }],
    code: ['class Fenwick:                       # 1-indexed', '    def __init__(self, n): self.t = [0] * (n + 1)', '    def add(self, i, d):', '        while i < len(self.t):', '            self.t[i] += d', '            i += i & -i                  # climb to the next owner', '    def prefix(self, i):', '        s = 0', '        while i > 0:', '            s += self.t[i]', '            i -= i & -i                  # drop the lowest set bit', '        return s'],
    gen({ a, q }) {
      a = a.slice(0, 16); const n = a.length, t = range(n + 1).map(() => 0), f = fr(); q = Math.max(1, Math.min(n, q | 0));
      const P = (hot, c, rg) => [A('a', a, { label: 'a', idx1: true }), A('t', t.slice(1), { label: 'tree t', idx1: true, cls: Object.fromEntries((hot || []).map(i => [i - 1, c || 'k1'])), ranges: (rg || []).map(i => ({ a: i - (i & -i), b: i - 1, c: 5, l: '' })) })];
      f.add('t[i] stores the sum of the last (i & −i) elements ending at i. Updates climb, queries descend — both touch O(log n) cells.', 1, P());
      a.forEach((d, k) => { const i0 = k + 1, path = []; let i = i0; while (i <= n) { t[i] += d; path.push(i); i += i & -i; } if (k < 6) f.add(`add(${i0}, ${d}) updates t at ${path.join(' → ')} — every block that covers index ${i0}.`, 6, P(path, 'k4', path)); });
      f.add('All values inserted (O(n log n); an O(n) build also exists).', 6, P());
      let i = q, s = 0; const path = []; while (i > 0) { s += t[i]; path.push(i); f.add(`prefix(${q}): add t[${i}] (covers a[${i - (i & -i) + 1}..${i}]) → s = ${s}; i −= ${i & -i}.`, 10, P(path.slice(), 'k3', path.slice())); i -= i & -i; }
      f.add(`prefix(${q}) = <b>${s}</b> from ${path.length} cells. Range sum [l, r] = prefix(r) − prefix(l−1).`, 12, P(path, 'k3', path)); f.result = s; return f;
    }
  };

  /* ═══════════════════════════════ 22 · LRU ═══════════════════════════════ */
  T.lru = {
    title: 'LRU cache — a hash map pointing into a doubly linked list', ch: '22',
    inputs: [{ k: 'cap', l: 'capacity', def: '3', type: 'int' }, { k: 'ops', l: 'ops', def: 'put 1 A, put 2 B, put 3 C, get 1, put 4 D, get 2, get 3, put 5 E, get 1', type: 'str' }],
    code: ['class LRU:', '    def __init__(self, cap):', '        self.cap, self.d = cap, OrderedDict()   # dict + linked list in one', '    def get(self, k):', '        if k not in self.d: return -1', '        self.d.move_to_end(k)                     # mark most recent', '        return self.d[k]', '    def put(self, k, v):', '        self.d[k] = v; self.d.move_to_end(k)', '        if len(self.d) > self.cap:', '            self.d.popitem(last=False)            # evict least recent'],
    gen({ cap, ops }) {
      cap = Math.max(1, Math.min(cap, 6)); const L = [], f = fr(), res = [];
      const P = (hot, c) => { const nodes = [{ id: 'H', x: 40, y: 60, l: 'LRU', sq: true, c: 'q0' }].concat(L.map(([k, v], i) => ({ id: 'k' + k, x: 130 + i * 100, y: 60, l: k + ':' + v, c: k === hot ? (c || 'k1') : 'q6' }))).concat([{ id: 'T', x: 130 + Math.max(L.length, cap) * 100, y: 60, l: 'MRU', sq: true, c: 'q0' }]);
        const ids = ['H'].concat(L.map(([k]) => 'k' + k)).concat(['T']); const edges = []; for (let i = 0; i + 1 < ids.length; i++) edges.push({ a: ids[i], b: ids[i + 1], dir: 2 });
        return [{ t: 'graph', id: 'g', W: 170 + Math.max(L.length, cap) * 100, H: 120, r: 24, nodes, edges }, { t: 'kv', id: 'm', label: 'hash map: key → node', items: L.map(([k]) => [k, '•', k === hot ? 'k1' : 'q6']) }, A('r', res, { label: 'get results' })]; };
      f.add(`Capacity ${cap}. Least-recently-used at the left, most-recent at the right. The map makes lookup O(1); the list makes reordering O(1).`, 2, P());
      String(ops).split(',').map(s => s.trim()).filter(Boolean).slice(0, 14).forEach(op => {
        let m = op.match(/get\s+(\S+)/i);
        if (m) { const k = m[1], i = L.findIndex(e => e[0] === k); if (i < 0) { res.push(-1); f.add(`get(${k}): miss → −1.`, 5, P()); } else { const e = L.splice(i, 1)[0]; L.push(e); res.push(e[1]); f.add(`get(${k}) → ${e[1]}. Unlink it and re-append at the MRU end.`, 6, P(k, 'k3')); } return; }
        m = op.match(/put\s+(\S+)\s+(\S+)/i); if (!m) return;
        const k = m[1], v = m[2], i = L.findIndex(e => e[0] === k); if (i >= 0) L.splice(i, 1); L.push([k, v]); f.add(`put(${k}, ${v}) at the MRU end.`, 9, P(k));
        if (L.length > cap) { const ev = L.shift(); f.add(`Over capacity: evict the LRU node, key ${ev[0]} — delete from the list <i>and</i> the map.`, 11, P(k, 'k1')); }
      });
      f.add(`Every operation is O(1). In an interview, write the dict + doubly-linked list yourself unless told OrderedDict is fine.`, 11, P()); f.result = res; return f;
    }
  };

  /* ═══════════════════════════════ 24 · concurrency ═══════════════════════════════ */
  T.race = {
    title: 'A lost update — why counter += 1 is not atomic', ch: '24',
    inputs: [{ k: 'mode', l: 'mode', def: 'no lock', type: 'choice', opts: ['no lock', 'with lock'] }],
    code: inp => (inp && inp.mode === 'with lock') ? ['lock = threading.Lock()', 'def worker():', '    for _ in range(2):', '        with lock:              # read-modify-write is now one unit', '            tmp = counter       # READ', '            tmp = tmp + 1       # ADD', '            counter = tmp       # WRITE'] : ['def worker():', '    for _ in range(2):', '        tmp = counter           # READ', '        tmp = tmp + 1           # ADD', '        counter = tmp           # WRITE   ← another thread may have written in between'],
    gen({ mode }) {
      const lock = mode === 'with lock', f = fr(), blocks = []; let counter = 0, t = 0;
      const sched = lock ? [['A', 2], ['B', 2]] : [['A', 1], ['B', 1], ['A', 1], ['B', 1]];
      const P = (note) => [{ t: 'lanes', id: 'l', T: 14, lanes: ['thread A', 'thread B', 'counter'], blocks: blocks.slice(), now: t }];
      f.add(lock ? 'Each increment holds the lock for its read, add and write.' : 'Two threads each add 1 twice. Expected final value: 4. The scheduler interleaves them as it likes.', 1, P());
      const tmp = { A: 0, B: 0 }, line = lock ? { R: 5, D: 6, W: 7 } : { R: 3, D: 4, W: 5 };
      if (lock) {
        ['A', 'A', 'B', 'B'].forEach(th => {
          const lane = th === 'A' ? 0 : 1;
          tmp[th] = counter; blocks.push({ lane, a: t, b: t + 1, l: 'R ' + counter, c: 'k1' }); t++; f.add(`${th} reads ${counter} (holding the lock).`, line.R, P());
          tmp[th]++; blocks.push({ lane, a: t, b: t + 1, l: '+1', c: 'k4' }); t++; f.add(`${th} computes ${tmp[th]}.`, line.D, P());
          counter = tmp[th]; blocks.push({ lane, a: t, b: t + 1, l: 'W ' + counter, c: 'k3' }); blocks.push({ lane: 2, a: t, b: t + 1, l: String(counter), c: 'q3' }); t++; f.add(`${th} writes ${counter} and releases the lock.`, line.W, P());
        });
      } else {
        const steps = [['A', 'R'], ['B', 'R'], ['A', 'D'], ['A', 'W'], ['B', 'D'], ['B', 'W'], ['A', 'R'], ['A', 'D'], ['B', 'R'], ['A', 'W'], ['B', 'D'], ['B', 'W']];
        steps.forEach(([th, op]) => {
          const lane = th === 'A' ? 0 : 1;
          if (op === 'R') { tmp[th] = counter; blocks.push({ lane, a: t, b: t + 1, l: 'R ' + counter, c: 'k1' }); f.add(`${th} reads counter = ${counter}.`, line.R, P()); }
          if (op === 'D') { tmp[th]++; blocks.push({ lane, a: t, b: t + 1, l: '→' + tmp[th], c: 'k4' }); f.add(`${th} computes ${tmp[th]} in its own register.`, line.D, P()); }
          if (op === 'W') { const lost = tmp[th] <= counter; counter = tmp[th]; blocks.push({ lane, a: t, b: t + 1, l: 'W ' + counter, c: lost ? 'k2' : 'k3' }); blocks.push({ lane: 2, a: t, b: t + 1, l: String(counter), c: lost ? 'q2' : 'q3' }); f.add(lost ? `${th} writes ${counter} — <b>overwriting</b> the other thread's increment. Lost update.` : `${th} writes ${counter}.`, line.W, P()); }
          t++;
        });
      }
      f.add(`Final counter = <b>${counter}</b> (expected 4). ${lock ? 'The lock serialises read-modify-write.' : 'Fix it with a lock, an atomic, or by giving each thread its own counter and summing at the end.'}`, 0, P());
      f.result = counter; return f;
    }
  };

  /* ═══════════════════════════════ 33 · continuous batching ═══════════════════════════════ */
  T.batching = {
    title: 'Static vs continuous batching — who waits for whom', ch: '33',
    inputs: [{ k: 'lens', l: 'output lengths', def: '6, 2, 9, 3, 4, 2, 7, 3', type: 'ints' }, { k: 'mode', l: 'scheduler', def: 'continuous', type: 'choice', opts: ['continuous', 'static'] }],
    code: inp => (inp && inp.mode === 'static') ? ['while queue:', '    batch = take(queue, B)                 # wait for a full batch', '    while any(not r.done for r in batch):', '        step(batch)                        # finished requests still hold a slot', '    emit(batch)'] : ['running = []', 'while queue or running:', '    while queue and len(running) < B:', '        running.append(queue.pop(0))       # admit as soon as a slot frees', '    step(running)                          # one decode token for each', '    running = [r for r in running if not r.done]'],
    gen({ lens, mode }) {
      lens = lens.filter(x => x > 0).slice(0, 10); const B = 3, f = fr(), blocks = []; let t = 0; const finish = {};
      const P = () => [{ t: 'lanes', id: 'l', T: Math.max(12, lens.reduce((a, b) => a + b, 0) / B * 1.9 | 0), lanes: range(B).map(i => 'slot ' + i), blocks: blocks.slice(), now: t }];
      f.add(`${lens.length} requests, ${B} batch slots, each needs a different number of output tokens.`, 0, P());
      if (mode === 'static') {
        for (let s = 0; s < lens.length; s += B) {
          const batch = lens.slice(s, s + B), T0 = t, M = Math.max(...batch);
          batch.forEach((L, k) => { blocks.push({ lane: k, a: T0, b: T0 + L, l: 'r' + (s + k), c: 'k' + (1 + (s + k) % 8) }); if (L < M) blocks.push({ lane: k, a: T0 + L, b: T0 + M, l: 'idle', c: 'q2' }); finish[s + k] = T0 + L; });
          t = T0 + M; f.add(`Batch ${s / B}: runs ${M} steps — as long as its longest request. Red = a slot sitting idle.`, 3, P());
        }
      } else {
        const slots = range(B).map(() => 0); let next = 0;
        while (next < lens.length) { let k = slots.indexOf(Math.min(...slots)); const a = slots[k]; blocks.push({ lane: k, a, b: a + lens[next], l: 'r' + next, c: 'k' + (1 + next % 8) }); finish[next] = a + lens[next]; slots[k] = a + lens[next]; t = Math.min(...slots); f.add(`r${next} joins slot ${k} at step ${a}, the moment it frees up.`, 4, P()); next++; }
        t = Math.max(...slots);
      }
      const total = Math.max(...Object.values(finish)), busy = lens.reduce((a, b) => a + b, 0);
      f.add(`Finished at step <b>${total}</b>; slot utilisation ${Math.round(100 * busy / (total * B))}%. ${mode === 'static' ? 'Try the continuous scheduler.' : 'This is iteration-level scheduling (Orca), the default in vLLM-class servers.'}`, 0, P());
      f.result = total; return f;
    }
  };

  /* ═══════════════════════════════ 34 · k-means ═══════════════════════════════ */
  C.blobs = function (n, k, seed) {
    const r = C.rng(seed), centers = [[2.2, 2.4], [7.4, 3.1], [4.6, 7.6], [8.2, 8.1]].slice(0, k), pts = [];
    const g = () => { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    for (let i = 0; i < n; i++) { const c = centers[i % k]; pts.push([c[0] + g() * 1.05, c[1] + g() * 1.05]); }
    return pts;
  };
  T.kmeans = {
    title: "k-means (Lloyd's algorithm) — assign, then move the centroids", ch: '34',
    inputs: [{ k: 'k', l: 'k', def: '3', type: 'int' }, { k: 'seed', l: 'init seed', def: '4', type: 'int' }],
    code: ['def kmeans(X, k, iters=10):', '    C = X[rng.choice(len(X), k, replace=False)]      # random init', '    for _ in range(iters):', '        d = ((X[:, None, :] - C[None]) ** 2).sum(-1)  # (n, k) distances', '        lab = d.argmin(1)                             # assign step', '        C = np.stack([X[lab == j].mean(0) for j in range(k)])   # update step', '    return C, lab'],
    gen({ k, seed }) {
      k = Math.max(2, Math.min(4, k)); const X = C.blobs(60, 3, 11), r = C.rng(seed + 7), f = fr();
      let cen = []; const used = new Set(); while (cen.length < k) { const i = Math.floor(r() * X.length); if (!used.has(i)) { used.add(i); cen.push(X[i].slice()); } }
      let lab = X.map(() => -1); const inertia = [];
      const P = (moves) => [{ t: 'plot', id: 'p', W: 420, H: 300, x: [0, 10.5], y: [0, 10.5], series: [{ type: 'pts', pts: X, cls: lab.map(l => l < 0 ? 'f0' : 'f' + (l + 1)), r: 4.2 }, { type: 'pts', pts: cen, cls: cen.map((_, j) => 'f' + (j + 1) + ' cen'), r: 9, shape: 'x', key: 'c' }].concat(moves ? [{ type: 'segs', segs: moves, c: 'ink' }] : []) }, { t: 'text', id: 't', s: inertia.length ? 'inertia (sum of squared distances): ' + inertia.map(fmt).join(' → ') : '' }];
      f.add(`${X.length} points, ${k} centroids picked at random (✕).`, 2, P());
      for (let it = 0; it < 6; it++) {
        const nl = X.map(p => { let b = 0, bd = Infinity; cen.forEach((c, j) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (d < bd) { bd = d; b = j; } }); return b; });
        const changed = nl.some((l, i) => l !== lab[i]); lab = nl;
        inertia.push(X.reduce((s, p, i) => s + (p[0] - cen[lab[i]][0]) ** 2 + (p[1] - cen[lab[i]][1]) ** 2, 0));
        f.add(`Iteration ${it + 1} · assign: every point joins its nearest centroid.${changed ? '' : ' Nothing changed — converged.'}`, 5, P());
        if (!changed) break;
        const old = cen.map(c => c.slice());
        cen = cen.map((c, j) => { const m = X.filter((_, i) => lab[i] === j); return m.length ? [m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length] : c; });
        f.add('Update: move each centroid to the mean of its points.', 6, P(old.map((o, j) => [o, cen[j]])));
      }
      f.add('Both steps can only lower the inertia, so Lloyd converges — to a local optimum that depends on the initialisation (k-means++ helps).', 7, P());
      f.result = inertia; return f;
    }
  };

  /* ═══════════════════════════════ 35 · conv2d ═══════════════════════════════ */
  T.conv2d = {
    title: 'conv2d by hand — slide, multiply, sum', ch: '35',
    inputs: [{ k: 'stride', l: 'stride', def: '1', type: 'int' }, { k: 'pad', l: 'padding', def: '0', type: 'int' }],
    code: ['def conv2d(x, w, stride=1, pad=0):         # x: (H, W), w: (k, k)', '    x = np.pad(x, pad)', '    k = w.shape[0]', '    Ho = (x.shape[0] - k) // stride + 1', '    Wo = (x.shape[1] - k) // stride + 1', '    y = np.zeros((Ho, Wo))', '    for i in range(Ho):', '        for j in range(Wo):', '            patch = x[i*stride:i*stride+k, j*stride:j*stride+k]', '            y[i, j] = (patch * w).sum()', '    return y'],
    gen({ stride, pad }) {
      stride = Math.max(1, Math.min(2, stride | 0)); pad = Math.max(0, Math.min(1, pad | 0));
      const x0 = [[1, 2, 0, 1, 3], [0, 1, 3, 2, 1], [2, 1, 0, 1, 0], [1, 0, 2, 3, 1], [0, 2, 1, 0, 2]], w = [[1, 0, -1], [2, 0, -2], [1, 0, -1]], k = 3;
      const H = 5 + 2 * pad, x = range(H).map(i => range(H).map(j => (i - pad >= 0 && i - pad < 5 && j - pad >= 0 && j - pad < 5) ? x0[i - pad][j - pad] : 0));
      const Ho = Math.floor((H - k) / stride) + 1, y = range(Ho).map(() => range(Ho).map(() => null)), f = fr();
      const P = (i, j) => { const cx = {}; for (let a = 0; a < H; a++) for (let b = 0; b < H; b++) { const pd = a < pad || b < pad || a >= H - pad || b >= H - pad; cx[a + ',' + b] = (i != null && a >= i * stride && a < i * stride + k && b >= j * stride && b < j * stride + k) ? 'k1' : pd ? 'q0 dimtxt' : 'q6'; } const cy = {}; for (let a = 0; a < Ho; a++) for (let b = 0; b < Ho; b++) cy[a + ',' + b] = (a === i && b === j) ? 'k3' : y[a][b] == null ? 'w' : 'q3'; const cw = {}; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) cw[a + ',' + b] = w[a][b] > 0 ? 'q1' : w[a][b] < 0 ? 'q2' : 'q0'; return [{ t: 'row', id: 'r', parts: [{ t: 'grid', id: 'x', title: 'input x' + (pad ? ' (padded)' : ''), rows: x, cls: cx, cw: 30, ch: 30 }, { t: 'grid', id: 'w', title: 'kernel w (Sobel-x)', rows: w, cls: cw, cw: 30, ch: 30 }, { t: 'grid', id: 'y', title: 'output y', rows: y.map(r => r.map(v => v == null ? '' : v)), cls: cy, cw: 34, ch: 30 }] }]; };
      f.add(`Output size = (${H} − ${k}) / ${stride} + 1 = ${Ho}. Each output cell is one dot product between the kernel and a ${k}×${k} patch.`, 4, P(null, null));
      for (let i = 0; i < Ho; i++) for (let j = 0; j < Ho; j++) { let s = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) s += x[i * stride + a][j * stride + b] * w[a][b]; y[i][j] = s; f.add(`y[${i}][${j}] = Σ patch ⊙ w = ${s}.`, 10, P(i, j)); }
      f.add('Real libraries lower this to one big matmul (im2col) or use Winograd/FFT — but this loop is what you write in an interview.', 11, P(null, null)); f.result = y; f.x = x; f.w = w; return f;
    }
  };

  /* ═══════════════════════════════ 36 · attention + KV cache ═══════════════════════════════ */
  T.kvDecode = {
    title: 'Causal attention while decoding — the KV cache grows one row per token', ch: '36',
    inputs: [{ k: 'toks', l: 'tokens', def: 'The cat sat on the mat', type: 'str' }],
    code: ['K_cache, V_cache = [], []', 'for t, x in enumerate(tokens):', '    q, k, v = x @ Wq, x @ Wk, x @ Wv', '    K_cache.append(k); V_cache.append(v)        # store, never recompute', '    K, V = np.stack(K_cache), np.stack(V_cache)  # (t+1, d)', '    s = q @ K.T / np.sqrt(d)                     # scores vs every past token', '    p = np.exp(s - s.max()); p /= p.sum()        # softmax', '    out = p @ V                                  # (d,)'],
    gen({ toks }) {
      const T_ = String(toks).split(/\s+/).filter(Boolean).slice(0, 8), n = T_.length, r = C.rng(5), d = 4;
      const E = T_.map(() => range(d).map(() => r() * 2 - 1)); const S = range(n).map(() => range(n).map(() => null)); const f = fr();
      const P = (t) => { const cls = {}; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = S[i][j]; cls[i + ',' + j] = j > i ? 'x' : v == null ? 'w' : 'heat h' + Math.min(9, Math.floor(v * 10)); if (i === t && j <= t) cls[i + ',' + j] += ' cur'; } return [{ t: 'grid', id: 'att', title: 'attention weights (row = query, col = key)', rows: S.map(row => row.map(v => v == null ? '' : v.toFixed(2))), cls, rl: T_, cl: T_, cw: 46, ch: 30, rlw: 46 }, A('kv', T_.slice(0, t + 1), { label: 'KV cache (rows stored)', w: 52, cls: { [t]: 'k5' } })]; };
      f.add('Upper triangle is masked: a token may only attend to itself and the past.', 0, P(-1));
      for (let t = 0; t < n; t++) {
        const sc = range(t + 1).map(j => E[t].reduce((s, x, k) => s + x * E[j][k], 0) / Math.sqrt(d) * 2.2);
        const m = Math.max(...sc), e = sc.map(s => Math.exp(s - m)), z = e.reduce((a, b) => a + b, 0); e.forEach((x, j) => { S[t][j] = x / z; });
        f.add(`Step ${t}: “${T_[t]}” computes q, k, v; appends k, v to the cache; attends over ${t + 1} cached row${t ? 's' : ''}. Row sums to 1.`, 6, P(t));
      }
      f.add(`Decoding n tokens costs O(n·d) memory for the cache and O(n) work per step instead of O(n²) recomputation.`, 7, P(n - 1));
      f.result = S; return f;
    }
  };

  /* ═══════════════════════════════ 37 · NMS ═══════════════════════════════ */
  C.iou = (a, b) => { const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]), x2 = Math.min(a[2], b[2]), y2 = Math.min(a[3], b[3]); const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); const u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter; return u > 0 ? inter / u : 0; };
  T.nms = {
    title: 'Non-maximum suppression — keep the best box, drop its look-alikes', ch: '37',
    inputs: [{ k: 'thr', l: 'IoU threshold', def: '0.5', type: 'float' }],
    code: ['def nms(boxes, scores, thr=0.5):', '    order = scores.argsort()[::-1]       # best first', '    keep = []', '    while order.size:', '        i = order[0]; keep.append(i)', '        ious = iou(boxes[i], boxes[order[1:]])', '        order = order[1:][ious < thr]      # drop heavy overlaps', '    return keep'],
    gen({ thr }) {
      thr = Math.max(.05, Math.min(.95, +thr || .5));
      const B = [[1, 1, 4.2, 4.4], [1.4, 1.3, 4.6, 4.7], [0.8, 1.6, 3.9, 4.9], [5.2, 2, 8.6, 5.6], [5.6, 2.4, 8.9, 6.2], [2.6, 5.8, 5.6, 8.8], [6.6, 6.4, 9.2, 9.1], [3.1, 6.2, 6.1, 9.3]], S = [.92, .81, .66, .88, .74, .79, .58, .63];
      const order = range(B.length).sort((a, b) => S[b] - S[a]), st = B.map(() => 'cand'), keep = [], f = fr();
      const P = (cur, cmp) => [{ t: 'plot', id: 'p', W: 400, H: 330, x: [0, 10], y: [0, 10], flipY: true, rects: B.map((b, i) => ({ r: b, l: 'b' + i + ' ' + S[i].toFixed(2), c: i === cur ? 'k1' : st[i] === 'keep' ? 'k3' : st[i] === 'drop' ? 'k2 dropped' : (cmp && cmp[i] != null) ? 'k4' : 'k0', sub: cmp && cmp[i] != null ? 'IoU ' + cmp[i].toFixed(2) : '' })) }, A('k', keep.map(i => 'b' + i), { label: 'keep', w: 44 })];
      f.add(`${B.length} raw detections. Sort by score; threshold ${thr}.`, 2, P(-1));
      let ord = order.slice();
      while (ord.length) {
        const i = ord[0]; keep.push(i); st[i] = 'keep'; const cmp = {}; ord.slice(1).forEach(j => { cmp[j] = C.iou(B[i], B[j]); });
        f.add(`Keep b${i} (score ${S[i]}). Compare it with every remaining box.`, 6, P(i, cmp));
        ord.slice(1).forEach(j => { if (cmp[j] >= thr) st[j] = 'drop'; });
        f.add(`Drop the ones with IoU ≥ ${thr}: ${ord.slice(1).filter(j => cmp[j] >= thr).map(j => 'b' + j).join(', ') || 'none'}.`, 7, P(i));
        ord = ord.slice(1).filter(j => cmp[j] < thr);
      }
      f.add(`Kept ${keep.length} of ${B.length}. Raise the threshold and more overlapping boxes survive; lower it and close objects get merged.`, 8, P(-1)); f.result = keep; return f;
    }
  };

  /* ═══════════════════════════════ 38 · online softmax & reduction ═══════════════════════════════ */
  T.onlineSoftmax = {
    title: 'Online softmax — one pass with a running max (the FlashAttention trick)', ch: '38',
    inputs: [{ k: 'xs', l: 'logits', def: '2, 1, 5, 3, 9, 4, 1, 8', type: 'ints' }],
    code: ['def online_softmax(xs):', '    m, l = -inf, 0.0                 # running max, running sum of exp(x - m)', '    for x in xs:', '        m_new = max(m, x)', '        l = l * exp(m - m_new) + exp(x - m_new)   # rescale the old sum', '        m = m_new', '    return [exp(x - m) / l for x in xs]'],
    gen({ xs }) {
      xs = xs.slice(0, 12); let m = -Infinity, l = 0; const f = fr();
      const P = (i, extra) => [A('x', xs, { label: 'x', ptrs: i >= 0 ? [{ i, l: 'x', c: 1 }] : [], cls: Object.assign(Object.fromEntries(range(xs.length).filter(j => j > i).map(j => [j, 'dim'])), extra || {}) }), { t: 'text', id: 't', s: `m = ${m === -Infinity ? '−∞' : m}    l = ${fmt(l)}` }];
      f.add('Safe softmax subtracts the max, which normally needs a first pass. Online softmax keeps a running max m and fixes the sum whenever m grows.', 2, P(-1));
      xs.forEach((x, i) => { const mn = Math.max(m, x), resc = m === -Infinity ? 0 : Math.exp(m - mn); l = l * resc + Math.exp(x - mn); f.add(mn > m ? `New max ${mn}: rescale the old sum by e^(${m === -Infinity ? '−∞' : m} − ${mn}) = ${fmt(resc)}, then add e^(${x} − ${mn}).` : `Max unchanged (${m}); add e^(${x} − ${m}) = ${fmt(Math.exp(x - m))}.`, 5, P(i, mn > m ? { [i]: 'k4' } : {})); m = mn; });
      const p = xs.map(x => Math.exp(x - m) / l);
      f.add(`Probabilities: ${p.map(fmt).join(', ')} — identical to two-pass softmax. Tiles of attention can be combined the same way.`, 7, [A('x', xs, { label: 'x' }), A('p', p.map(v => v.toFixed(2)), { label: 'softmax', w: 46 })]);
      f.result = p; return f;
    }
  };

  T.reduction = {
    title: 'Parallel reduction — log₂ n rounds of pairwise adds', ch: '42',
    inputs: [{ k: 'a', l: 'values', def: '3, 1, 7, 0, 4, 1, 6, 3, 5, 2, 8, 1, 2, 4, 9, 6', type: 'ints' }],
    code: ['__global__ void reduce(float* x, float* out) {', '  extern __shared__ float s[];', '  unsigned t = threadIdx.x;', '  s[t] = x[blockIdx.x * blockDim.x + t];', '  __syncthreads();', '  for (unsigned stride = blockDim.x / 2; stride > 0; stride >>= 1) {', '    if (t < stride) s[t] += s[t + stride];   // sequential addressing: no bank conflicts', '    __syncthreads();                         // everyone finishes the round', '  }', '  if (t == 0) out[blockIdx.x] = s[0];', '}'],
    gen({ a }) {
      let n = 1; while (n < a.length) n <<= 1; n = Math.min(n, 16); const s = a.slice(0, n).concat(range(Math.max(0, n - a.length)).map(() => 0)); const rows = [s.slice()], f = fr();
      const P = (stride) => [{ t: 'grid', id: 'g', rows: rows.map(r => r.map(v => v == null ? '' : v)), cls: Object.fromEntries(rows.flatMap((r, i) => r.map((v, j) => [i + ',' + j, v == null ? 'x' : i === rows.length - 1 && stride && j < stride ? 'k1' : i === rows.length - 1 && stride && j < 2 * stride ? 'q1' : i === 0 ? 'q6' : 'q0']))), rl: rows.map((_, i) => i ? 'round ' + i : 'load'), cw: 34, ch: 30, rlw: 62 }];
      f.add(`${n} threads each load one value into shared memory.`, 4, P());
      for (let st = n / 2; st >= 1; st >>= 1) { const cur = rows[rows.length - 1].slice(), nx = cur.map((v, j) => j < st ? cur[j] + cur[j + st] : null); rows.push(nx); f.add(`stride ${st}: threads 0…${st - 1} add the element ${st} to their right. ${st} active, ${n - st} idle.`, 7, P(st)); }
      f.add(`Sum = <b>${rows[rows.length - 1][0]}</b> after log₂ ${n} = ${Math.log2(n)} rounds. Work O(n), depth O(log n).`, 10, P()); f.result = rows[rows.length - 1][0]; return f;
    }
  };

  /* ═══════════════════════════════ 46 · 2:4 sparsity ═══════════════════════════════ */
  T.sparsity24 = {
    title: '2:4 structured sparsity — keep the 2 largest of every 4', ch: '46',
    inputs: [{ k: 'seed', l: 'weights seed', def: '3', type: 'int' }],
    code: ['def mask_2_4(W):                              # W: (rows, cols), cols % 4 == 0', '    g = np.abs(W).reshape(-1, 4)              # groups of 4 along the input dim', '    idx = np.argsort(g, axis=1)[:, :2]        # the 2 smallest in each group', '    m = np.ones_like(g, dtype=bool)', '    np.put_along_axis(m, idx, False, axis=1)', '    return m.reshape(W.shape)                 # exactly 50 % zeros, hardware-friendly'],
    gen({ seed }) {
      const r = C.rng(seed + 1), R = 4, Cc = 8, W = range(R).map(() => range(Cc).map(() => Math.round((r() * 2 - 1) * 90) / 10)); const mask = range(R).map(() => range(Cc).map(() => null)), f = fr();
      const P = (gr, gc) => { const cls = {}; for (let i = 0; i < R; i++) for (let j = 0; j < Cc; j++) { const m = mask[i][j]; cls[i + ',' + j] = (gr === i && Math.floor(j / 4) === gc) ? (m === false ? 'k2' : m === true ? 'k3' : 'k4') : m === false ? 'x' : m === true ? 'q3' : ((Math.floor(j / 4)) % 2 ? 'q6' : 'q5'); } return [{ t: 'grid', id: 'w', title: 'W (rows = output channels, groups of 4 along the input)', rows: W.map((row, i) => row.map((v, j) => mask[i][j] === false ? '0' : v)), cls, cw: 44, ch: 32 }]; };
      f.add('Each row is cut into groups of 4 consecutive weights.', 1, P(-1, -1));
      for (let i = 0; i < R; i++) for (let g = 0; g < Cc / 4; g++) { const idx = [0, 1, 2, 3].map(k => g * 4 + k).sort((a, b) => Math.abs(W[i][a]) - Math.abs(W[i][b])); idx.forEach((j, k) => { mask[i][j] = k >= 2; }); f.add(`Row ${i}, group ${g}: keep |${W[i][idx[3]]}| and |${W[i][idx[2]]}|, zero the two smallest.`, 5, P(i, g)); }
      f.add('Exactly half the weights are zero in a pattern sparse tensor cores can skip: ~2× math throughput, plus 2-bit indices per kept value. Accuracy is usually recovered by a short fine-tune.', 6, P(-1, -1));
      f.result = mask; f.W = W; return f;
    }
  };

  /* ═══════════════════════════════ labs: pure maths ═══════════════════════════════ */
  C.budgetOps = function (n) {
    /* operations for each complexity class at input size n */
    const lg = Math.log2(Math.max(2, n));
    return [['O(1)', 1], ['O(log n)', lg], ['O(√n)', Math.sqrt(n)], ['O(n)', n], ['O(n log n)', n * lg], ['O(n²)', n * n], ['O(n³)', n ** 3], ['O(2ⁿ)', n > 1000 ? Infinity : 2 ** n], ['O(n!)', n > 170 ? Infinity : (() => { let p = 1; for (let i = 2; i <= n; i++) p *= i; return p; })()]];
  };

  C.estimate = function (o) {
    /* back-of-the-envelope: DAU, actions/user/day, read:write, object size (bytes), retention (days), peak factor */
    const writes = o.dau * o.actions, reads = writes * o.rw, day = 86400;
    const wqps = writes / day, rqps = reads / day;
    const storage = writes * o.size * o.days * o.repl;
    return { wqps, rqps, peakW: wqps * o.peak, peakR: rqps * o.peak, storageBytes: storage, ingressBps: wqps * o.size, egressBps: rqps * o.size, servers: Math.ceil(rqps * o.peak / o.perServer) };
  };

  C.hash32 = function (s) { /* FNV-1a, deterministic across browsers and Node */ let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; return h >>> 0; };
  C.ring = function (servers, vnodes, keys) {
    const pts = []; servers.forEach((s, si) => { for (let v = 0; v < vnodes; v++) pts.push({ pos: C.hash32(s + '#' + v) / 4294967296, s: si }); });
    pts.sort((a, b) => a.pos - b.pos);
    const own = keys.map(k => { const p = C.hash32('key:' + k) / 4294967296; let i = pts.findIndex(q => q.pos >= p); if (i < 0) i = 0; return { k, pos: p, s: pts.length ? pts[i].s : -1 }; });
    const load = servers.map((_, si) => own.filter(o => o.s === si).length);
    return { pts, own, load };
  };
  C.tokenBucket = function (o) {
    /* o: {rate tokens/s, cap, arrivals:[t...], T} → per-request accept/reject and token level trace */
    let tokens = o.cap, last = 0; const out = [], level = [[0, tokens]];
    o.arrivals.forEach(t => { tokens = Math.min(o.cap, tokens + (t - last) * o.rate); last = t; level.push([t, tokens]); const ok = tokens >= 1; if (ok) tokens -= 1; out.push({ t, ok }); level.push([t, tokens]); });
    level.push([o.T, Math.min(o.cap, tokens + (o.T - last) * o.rate)]);
    return { out, level, accepted: out.filter(x => x.ok).length };
  };
  C.quorum = function (N, R, W) { return { strong: R + W > N, readTol: N - R, writeTol: N - W, overlap: R + W - N }; };
  C.kvBytes = function (o) { /* layers, kvHeads, headDim, seq, batch, bytesPerElem */ return 2 * o.layers * o.kvHeads * o.headDim * o.seq * o.batch * o.bytes; };
  C.roofline = function (o) { /* peak FLOP/s, bandwidth B/s, intensity FLOP/B → attainable */ return Math.min(o.peak, o.bw * o.ai); };
  C.quantize = function (xs, bits, mode) {
    /* symmetric or asymmetric uniform quantization; returns codes, dequantized values, scale, zero-point, error */
    const qmax = mode === 'sym' ? 2 ** (bits - 1) - 1 : 2 ** bits - 1, qmin = mode === 'sym' ? -(2 ** (bits - 1) - 1) : 0;
    const lo = Math.min(0, ...xs), hi = Math.max(0, ...xs);
    let scale, zp;
    if (mode === 'sym') { scale = Math.max(Math.abs(lo), Math.abs(hi)) / qmax || 1; zp = 0; }
    else { scale = (hi - lo) / (qmax - qmin) || 1; zp = Math.round(qmin - lo / scale); }
    const q = xs.map(x => Math.max(qmin, Math.min(qmax, Math.round(x / scale) + zp)));
    const dq = q.map(c => (c - zp) * scale);
    const mse = xs.reduce((s, x, i) => s + (x - dq[i]) ** 2, 0) / xs.length;
    const sig = xs.reduce((s, x) => s + x * x, 0) / xs.length;
    return { q, dq, scale, zp, qmin, qmax, mse, sqnr: 10 * Math.log10(sig / Math.max(mse, 1e-30)) };
  };
  C.sampling = function (logits, temp, topk, topp) {
    const t = Math.max(1e-3, temp), z = logits.map(l => l / t), m = Math.max(...z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0);
    let p = e.map(x => x / s); const order = p.map((v, i) => i).sort((a, b) => p[b] - p[a]); const keep = new Set();
    let cum = 0; order.forEach((i, r) => { if (r < topk && (cum < topp || r === 0)) { keep.add(i); cum += p[i]; } });
    const zs = order.filter(i => keep.has(i)).reduce((a, i) => a + p[i], 0); const pf = p.map((v, i) => keep.has(i) ? v / zs : 0);
    return { p, pf, keep: [...keep] };
  };
  C.backoff = function (base, cap, n, jitter, seed) { const r = C.rng(seed || 1); return range(n).map(i => { const e = Math.min(cap, base * 2 ** i); return jitter === 'full' ? r() * e : jitter === 'equal' ? e / 2 + r() * e / 2 : e; }); };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.IVC = C;
})(typeof window !== 'undefined' ? window : this);
