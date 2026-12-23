/* Code — The Interview Guide · interface: preferences, contents, tape, progress, search,
   code blocks, the Pattern Atlas finder and the Problem Bank tracker. */
(function () {
  'use strict';
  var IV = window.IV || {}, doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var norm = function (p) { return (p || '/').replace(/\.html$/, '').replace(/\/index$/, '/').replace(/\/$/, '') || '/'; };
  var here = norm(IV.path);
  var chapterPaths = (IV.paths || []).map(norm);
  var NCH = chapterPaths.length;
  window.IVUI = { store: store };

  // ------------------------------------------------------- preferences
  var THEMES = [
    { v: 'whiteboard', n: 'Whiteboard', bg: '#FBFBF7', ink: '#151924', a: ['#2F6BFF', '#F03E50', '#0FA47A'], dots: true },
    { v: 'paper', n: 'Paper', bg: '#F6F1E7', ink: '#221B12', a: ['#2D5BD8', '#D7263D', '#D99000'] },
    { v: 'blueprint', n: 'Blueprint', bg: '#0E2A55', ink: '#EAF2FF', a: ['#6FB2FF', '#FFD35C', '#4FE3B0'], lines: true },
    { v: 'midnight', n: 'Midnight', bg: '#0B0E17', ink: '#ECEEF5', a: ['#5B8CFF', '#FF5C6E', '#2FD39A'] },
    { v: 'terminal', n: 'Terminal', bg: '#050806', ink: '#C8FFD6', a: ['#39FF7F', '#39C8FF', '#F5E14B'] },
    { v: 'synthwave', n: 'Synthwave', bg: '#140B24', ink: '#FBEFFF', a: ['#FF4FD8', '#29F0FF', '#FFE14D'] }
  ];
  var CODE_THEMES = [
    { v: 'auto', n: 'Auto', d: 'matches page' }, { v: 'porcelain', n: 'Porcelain', d: 'light, cool' }, { v: 'sunlit', n: 'Sunlit', d: 'light, warm' },
    { v: 'nightowl', n: 'Night Owl', d: 'dark, blue' }, { v: 'neon', n: 'Neon', d: 'dark, vivid' }, { v: 'phosphor', n: 'Phosphor', d: 'black, green' }
  ];
  var DEFAULTS = { theme: 'whiteboard', accent: 'auto', code: 'auto', size: 'm', prose: 'serif', motion: 'full', grid: 'on' };
  var saved = store.get('iv-prefs', {});
  var prefs = Object.assign({}, DEFAULTS, saved);
  if (!saved.theme && matchMedia('(prefers-color-scheme: dark)').matches) prefs.theme = 'midnight';
  if (!saved.motion && matchMedia('(prefers-reduced-motion: reduce)').matches) prefs.motion = 'off';
  function applyPrefs() {
    Object.keys(DEFAULTS).forEach(function (k) { doc.setAttribute('data-' + k, prefs[k]); });
    $$('[data-pref]').forEach(function (g) { $$('[data-v]', g).forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === prefs[g.getAttribute('data-pref')])); }); });
    $$('.cb-menu button[data-v]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === prefs.code)); });
    var tc = $('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', getComputedStyle(doc).getPropertyValue('--bg').trim() || '#FBFBF7');
    document.dispatchEvent(new CustomEvent('iv:theme'));
  }
  function setPref(k, v) { prefs[k] = v; var s = store.get('iv-prefs', {}); s[k] = v; store.set('iv-prefs', s); applyPrefs(); }
  var thBox = $('.themegrid');
  if (thBox) THEMES.forEach(function (t) {
    var b = document.createElement('button'); b.className = 'th-card'; b.setAttribute('role', 'radio'); b.setAttribute('data-v', t.v); b.title = t.n;
    var cells = '';
    for (var i = 0; i < 6; i++) cells += '<rect x="' + (8 + i * 14) + '" y="20" width="12" height="11" rx="2" fill="' + (i === 1 ? t.a[0] : i === 4 ? t.a[1] : t.ink) + '" opacity="' + (i === 1 || i === 4 ? 1 : .14) + '"/>';
    b.innerHTML = '<span class="th-mini" style="background:' + t.bg + '"><svg viewBox="0 0 100 42" preserveAspectRatio="none">' +
      (t.dots ? '<pattern id="pd' + t.v + '" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="' + t.ink + '" opacity=".2"/></pattern><rect width="100" height="42" fill="url(#pd' + t.v + ')"/>' : '') +
      (t.lines ? '<g stroke="' + t.ink + '" stroke-opacity=".14"><path d="M0 10H100M0 20H100M0 30H100M20 0V42M40 0V42M60 0V42M80 0V42"/></g>' : '') +
      '<rect x="8" y="7" width="40" height="4" rx="2" fill="' + t.ink + '" opacity=".8"/>' + cells +
      '<path d="M22 38l-3-4h6zM78 38l-3-4h6z" fill="' + t.a[2] + '"/></svg></span><span class="th-name">' + t.n + '</span>';
    thBox.appendChild(b);
  });
  var ctBox = $('.codethemes');
  if (ctBox) CODE_THEMES.forEach(function (t) { var b = document.createElement('button'); b.className = 'ct-chip'; b.setAttribute('role', 'radio'); b.setAttribute('data-v', t.v); b.innerHTML = '<b>' + t.n + '</b>' + t.d; ctBox.appendChild(b); });
  $$('[data-pref]').forEach(function (g) { g.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) setPref(g.getAttribute('data-pref'), b.getAttribute('data-v')); }); });
  var pfd = $('#pfDefaults'); if (pfd) pfd.addEventListener('click', function () { store.del('iv-prefs'); prefs = Object.assign({}, DEFAULTS); applyPrefs(); });
  applyPrefs();
  var prefsBox = $('#prefs'), prefsBtn = $('#prefsOpen');
  function openPrefs(open) { if (!prefsBox) return; prefsBox.hidden = !open; prefsBtn.setAttribute('aria-expanded', String(open)); }
  if (prefsBtn) prefsBtn.addEventListener('click', function (e) { e.stopPropagation(); openPrefs(prefsBox.hidden); });
  document.addEventListener('click', function (e) {
    if (prefsBox && !prefsBox.hidden && !prefsBox.contains(e.target) && !prefsBtn.contains(e.target)) openPrefs(false);
    $$('.cb-menu').forEach(function (m) { if (!m.hidden && !m.parentNode.contains(e.target)) m.hidden = true; });
  });

  // --------------------------------------------------------- contents rail
  var desktop = function () { return window.innerWidth >= 1180; };
  var navBtn = $('#navToggle'), scrim = $('#scrim');
  function setNav(open, persist) {
    document.body.classList.toggle('rl-open', open);
    if (navBtn) navBtn.setAttribute('aria-expanded', String(open));
    if (scrim) scrim.hidden = !open || desktop();
    if (persist) store.set('iv-nav', open);
  }
  var wide = document.body.classList.contains('is-wide');
  setNav(desktop() && !wide && store.get('iv-nav', true) !== false, false);
  if (navBtn) navBtn.addEventListener('click', function () { setNav(!document.body.classList.contains('rl-open'), true); });
  if (scrim) scrim.addEventListener('click', function () { setNav(false, false); });
  window.addEventListener('resize', function () { if (scrim) scrim.hidden = !document.body.classList.contains('rl-open') || desktop(); });
  var cur = $('.rl-item.is-here'); if (cur) { var list = $('#rlList'); if (list) list.scrollTop = Math.max(0, cur.offsetTop - 160); }
  var filter = $('#navFilter');
  if (filter) {
    filter.addEventListener('input', function () {
      var q = filter.value.trim().toLowerCase(), lastPart = null, partHas = false;
      $$('#rlList > li').forEach(function (li) {
        if (li.classList.contains('rl-part')) { if (lastPart) lastPart.classList.toggle('hide', !partHas && !!q); lastPart = li; partHas = false; return; }
        var hit = !q || li.textContent.toLowerCase().indexOf(q) !== -1; li.classList.toggle('hide', !hit); if (hit) partHas = true;
      });
      if (lastPart) lastPart.classList.toggle('hide', !partHas && !!q);
    });
    filter.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var a = $('#rlList > li.rl-item:not(.hide) a'); if (a) location.href = a.href; } });
  }

  // ---------------------------------------------------- content polish
  var content = $('#content');
  var END = /^(Key Takeaways|Check Yourself|References|Problem Ladder)$/i;
  if (content) {
    var h1 = $('h1', content);
    $$('p', content).forEach(function (p) { if (/^←\s*Back to/.test(p.textContent.trim())) p.classList.add('back-link'); });
    var bq = h1 && h1.nextElementSibling; while (bq && bq.classList && bq.classList.contains('back-link')) bq = bq.nextElementSibling;
    if (bq && bq.tagName === 'BLOCKQUOTE') bq.classList.add('dek');
    if (IV.chapter) {
      var secs = $$('h2', content).filter(function (h) { return !h.closest('.tour, .ten'); }).filter(function (h) { return !END.test(h.textContent.trim()); });
      secs.forEach(function (h, i) {
        var no = document.createElement('span'); no.className = 'h-no';
        no.innerHTML = '§' + String(i + 1).padStart(2, '0') + '<i>' + IV.n + '.' + (i + 1) + '</i>'; h.insertBefore(no, h.firstChild);
      });
      $$('h2', content).filter(function (h) { return !h.closest('.tour, .ten'); }).forEach(function (h) { if (END.test(h.textContent.trim())) h.classList.add('h-end'); });
    }
    $$('h2[id], h3[id]', content).forEach(function (h) { var a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#'; a.setAttribute('aria-label', 'Link to this section'); h.appendChild(a); });
    $$('table', content).forEach(function (t) { if (t.closest('.tbl, .lab, .trace')) return; var w = document.createElement('div'); w.className = 'tbl'; t.parentNode.insertBefore(w, t); w.appendChild(t); });
    var fno = 0;
    $$('figure.plate, .trace', content).forEach(function (f) { if (f.closest('.hero-trace')) return; fno++; f.setAttribute('data-fno', IV.n + '.' + fno); });
    $$('a[href^="http"]', content).forEach(function (a) { if (a.hostname !== location.hostname) a.rel = 'noopener'; });
  }

  // ------------------------------------------------------------- code
  $$('#content div.highlighter-rouge').forEach(function (b) {
    var m = b.className.match(/language-(\w+)/), lang = m ? m[1] : 'text';
    var pre = $('pre', b); if (!pre) return;
    var prev = b.previousElementSibling;
    var isOut = (lang === 'text' || lang === 'plaintext') && prev && prev.classList.contains('language-python') && prev.classList.contains('highlighter-rouge');
    var head = document.createElement('div'); head.className = 'cb-head';
    var src = pre.textContent;
    if (isOut) {
      b.classList.add('is-output'); prev.classList.add('has-output');
      head.innerHTML = '<span class="cb-lang">stdout</span><span class="cb-sp"></span><span>printed by the block above</span>';
      var ptag = $('.cb-tag', prev); if (ptag) { ptag.textContent = 'ran · output below'; ptag.classList.remove('norun'); }
    } else {
      var norun = /^\s*(#|\/\/)\s*no-run/.test(src);
      head.innerHTML = '<span class="cb-lang">' + lang + '</span>' + (lang === 'python' ? '<span class="cb-tag' + (norun ? ' norun' : '') + '">' + (norun ? 'sketch · not run here' : 'python') + '</span>' : '') +
        '<span class="cb-sp"></span><button class="cb-btn cb-theme" type="button" aria-haspopup="true">theme</button><button class="cb-btn cb-copy" type="button">copy</button>';
    }
    var hl = $('.highlight', b) || b; hl.insertBefore(head, hl.firstChild);
    var cp = $('.cb-copy', head);
    if (cp) cp.addEventListener('click', function () {
      var ok = function () { cp.textContent = 'copied'; cp.classList.add('ok'); setTimeout(function () { cp.textContent = 'copy'; cp.classList.remove('ok'); }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(pre.textContent).then(ok, function () {}); else ok();
    });
    var tb = $('.cb-theme', head);
    if (tb) {
      var menu = document.createElement('div'); menu.className = 'cb-menu'; menu.hidden = true;
      CODE_THEMES.forEach(function (t) { var o = document.createElement('button'); o.setAttribute('data-v', t.v); o.setAttribute('role', 'radio'); o.textContent = t.n; o.addEventListener('click', function () { setPref('code', t.v); menu.hidden = true; }); menu.appendChild(o); });
      b.appendChild(menu);
      tb.addEventListener('click', function (e) { e.stopPropagation(); $$('.cb-menu').forEach(function (x) { if (x !== menu) x.hidden = true; }); menu.hidden = !menu.hidden; });
    }
  });
  applyPrefs();

  // ------------------------------------------------- reading progress
  // iv-progress = { "/04_two_pointers": { s: [section ids seen], n: 9, done: 1 } }
  var prog = store.get('iv-progress', {});
  function level(p) { var r = prog[p]; if (!r) return 0; if (r.done) return 4; return r.n ? Math.min(3, Math.floor(4 * (r.s || []).length / r.n)) : 0; }
  window.IVUI.level = level;
  function drawTape(el, withCaret) {
    if (!el) return; el.innerHTML = '';
    var hi = chapterPaths.indexOf(here);
    chapterPaths.forEach(function (p, i) {
      var c = document.createElement('i'); c.setAttribute('data-k', (IV.ks || [])[i] || 0);
      if (level(p) === 4) c.classList.add('read');
      if (i === hi && withCaret) c.classList.add('here');
      c.title = IV.chapters[i] + ' · ' + IV.titles[i];
      el.appendChild(c);
    });
    if (withCaret && hi >= 0) {
      var caret = document.createElement('span'); caret.className = 'caret';
      caret.style.left = 'calc(' + ((hi + .5) / NCH * 100) + '%)'; el.appendChild(caret);
    }
  }
  function paintProgress() {
    $$('a[data-path]').forEach(function (a) {
      var p = norm(a.getAttribute('data-path')), lv = level(p);
      $$('.rl-meter i', a).forEach(function (c, j) { c.classList.toggle('on', j < lv); });
      var li = a.closest('.rl-item'); if (li) li.classList.toggle('read', lv === 4);
    });
    var done = chapterPaths.filter(function (p) { return level(p) === 4; }).length;
    drawTape($('#rlTape'), false); drawTape($('#pfTape'), false); drawTape($('#chTape'), true);
    var rc = $('#rlCount'); if (rc) rc.textContent = done + '/' + NCH + ' read';
    var pc = $('#pfCount'); if (pc) pc.textContent = done + ' of ' + NCH + ' chapters read';
    var mr = $('#markRead'); if (mr) mr.setAttribute('aria-pressed', String(level(here) === 4));
    $$('[data-read-path]').forEach(function (el) { el.classList.toggle('read', level(norm(el.getAttribute('data-read-path'))) === 4); });
    document.dispatchEvent(new CustomEvent('iv:progress', { detail: { level: level, paths: chapterPaths } }));
  }
  function wireReset(btn) {
    if (!btn) return; var label = btn.textContent, armed = null;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!armed) { btn.classList.add('confirm'); btn.textContent = 'Click again to reset'; armed = setTimeout(function () { btn.classList.remove('confirm'); btn.textContent = label; armed = null; }, 3200); return; }
      clearTimeout(armed); armed = null; btn.classList.remove('confirm'); prog = {}; store.del('iv-progress'); seen = {}; paintProgress(); paintToc(); btn.textContent = 'Cleared'; setTimeout(function () { btn.textContent = label; }, 1400);
    });
  }
  wireReset($('#rlReset')); wireReset($('#pfReset'));
  var mr = $('#markRead');
  if (mr) mr.addEventListener('click', function () { var r = prog[here] || { s: [], n: 0 }; r.done = level(here) === 4 ? 0 : 1; prog[here] = r; store.set('iv-progress', prog); paintProgress(); });
  var h2s = (content && IV.chapter) ? $$('h2[id]', content).filter(function (h) { return !h.classList.contains('h-end'); }) : [];
  var seen = {};
  if (prog[here] && prog[here].s) prog[here].s.forEach(function (id) { seen[id] = true; });
  var toc = $('#rlToc');
  if (toc) h2s.forEach(function (h) {
    var li = document.createElement('li'), a = document.createElement('a'); a.href = '#' + h.id; a.setAttribute('data-sec', h.id);
    var t = h.cloneNode(true); $$('.h-no, .anchor', t).forEach(function (x) { x.remove(); }); a.textContent = t.textContent.trim(); li.appendChild(a); toc.appendChild(li);
  });
  function paintToc() { $$('#rlToc a').forEach(function (a) { a.classList.toggle('seen', !!seen[a.getAttribute('data-sec')]); }); }
  function record() {
    if (!h2s.length) return;
    var r = prog[here] || { s: [], n: h2s.length }; r.n = h2s.length; r.s = Object.keys(seen);
    if (r.s.length >= r.n) r.done = 1;
    prog[here] = r; store.set('iv-progress', prog); paintProgress(); paintToc();
  }
  var fill = $('#readbarFill');
  function onScroll() {
    var y = window.scrollY, H = document.documentElement.scrollHeight - window.innerHeight, p = H > 0 ? Math.min(1, Math.max(0, y / H)) : 0;
    if (fill) fill.style.width = (p * 100).toFixed(2) + '%';
    var changed = false, vh = window.innerHeight;
    h2s.forEach(function (h, i) {
      if (seen[h.id]) return;
      var nextTop = i + 1 < h2s.length ? h2s[i + 1].getBoundingClientRect().top : (($('.h-end', content) || $('.ch-end') || content).getBoundingClientRect().top);
      if (nextTop < vh * 0.85) { seen[h.id] = true; changed = true; }
    });
    if (changed) record();
    var nowId = null; h2s.forEach(function (h) { if (h.getBoundingClientRect().top < vh * 0.3) nowId = h.id; });
    $$('#rlToc a').forEach(function (a) { a.classList.toggle('now', a.getAttribute('data-sec') === nowId); });
  }
  var ticking = false;
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); } }, { passive: true });
  paintProgress(); paintToc(); onScroll();

  // home: part tiles fill as chapters are read
  $$('.pm[data-first]').forEach(function (pm) {
    var a = chapterPaths.indexOf(norm(pm.getAttribute('data-first'))), b = chapterPaths.indexOf(norm(pm.getAttribute('data-last')));
    var g = $('.pm-glyph', pm); if (!g || a < 0 || b < 0) return;
    var paint = function () { g.innerHTML = ''; for (var i = a; i <= b; i++) { var c = document.createElement('i'); if (level(chapterPaths[i]) === 4) c.className = 'read'; g.appendChild(c); } };
    paint(); document.addEventListener('iv:progress', paint);
  });

  // ------------------------------------------------------------- search
  var pal = $('#palette'), palIn = $('#palInput'), palRes = $('#palResults'), index = null, sel = 0, items = [];
  function loadIndex(cb) {
    if (index) return cb();
    fetch((IV.base || '') + '/assets/data/search.json').then(function (r) { return r.json(); }).then(function (j) { index = j; cb(); }).catch(function () { index = []; cb(); });
  }
  var KIND = { page: 'chapter', sec: 'section', pat: 'pattern', prob: 'problem', lab: 'lab', tool: 'page' };
  var reEsc = function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  function score(it, q) {
    var t = it.t.toLowerCase(), k = (it.k || '').toLowerCase(), s = (it.s || '').toLowerCase(), sc = 0, words = q.split(/\s+/).filter(Boolean);
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (t === w) sc += 60; else if (t.indexOf(w) === 0) sc += 30; else if (new RegExp('\\b' + reEsc(w)).test(t)) sc += 22; else if (t.indexOf(w) !== -1) sc += 14;
      else if (k.indexOf(w) !== -1) sc += 8; else if (s.indexOf(w) !== -1) sc += 4; else return 0;
    }
    return sc + ({ page: 6, pat: 6, lab: 4, prob: 3, sec: 0 }[it.kind] || 0);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function render() {
    var q = palIn.value.trim().toLowerCase();
    if (!q) items = index.filter(function (it) { return it.kind === 'page'; }).slice(0, 14);
    else items = index.map(function (it) { return [score(it, q), it]; }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 40).map(function (x) { return x[1]; });
    sel = 0;
    if (!items.length) { palRes.innerHTML = '<li class="pal-empty">Nothing matches “' + esc(q) + '”.</li>'; return; }
    var rx = q ? new RegExp('(' + q.split(/\s+/).filter(Boolean).map(reEsc).join('|') + ')', 'ig') : null;
    palRes.innerHTML = items.map(function (it, i) {
      var t = esc(it.t); if (rx) t = t.replace(rx, '<mark>$1</mark>');
      var href = /^https?:/.test(it.u) ? it.u : (IV.base || '') + it.u;
      return '<li' + (i === 0 ? ' class="on"' : '') + ' role="option"><a href="' + href + '"><span class="pr-k">' + (KIND[it.kind] || it.kind) + (it.n ? '<br>' + esc(it.n) : '') + '</span><span class="pr-t">' + t + '</span><span class="pr-s">' + esc(it.s || '') + '</span></a></li>';
    }).join('');
  }
  function move(dlt) { var lis = $$('li', palRes); if (!lis.length) return; sel = (sel + dlt + lis.length) % lis.length; lis.forEach(function (l, i) { l.classList.toggle('on', i === sel); }); lis[sel].scrollIntoView({ block: 'nearest' }); }
  function openPal() { if (!pal) return; pal.hidden = false; palIn.value = ''; loadIndex(render); setTimeout(function () { palIn.focus(); }, 10); }
  function closePal() { if (pal) pal.hidden = true; }
  var sb = $('#searchOpen'); if (sb) sb.addEventListener('click', openPal);
  if (pal) {
    pal.addEventListener('click', function (e) { if (e.target === pal) closePal(); });
    palIn.addEventListener('input', function () { if (index) render(); });
    palIn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { var a = $$('li a', palRes)[sel]; if (a) { location.href = a.href; closePal(); } } else if (e.key === 'Escape') closePal();
    });
  }
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openPal(); }
    else if (e.key === 'Escape') { closePal(); openPrefs(false); if (!desktop()) setNav(false, false); }
  });

  // ------------------------------------------------- Pattern Atlas finder
  var cueBox = $('#cueChips'), atlas = $('#atlasGrid');
  if (cueBox && atlas) {
    var pats = $$('.pat', atlas), on = {};
    var cues = {};
    pats.forEach(function (p) { (p.getAttribute('data-cues') || '').split('|').filter(Boolean).forEach(function (c) { cues[c] = (cues[c] || 0) + 1; }); });
    Object.keys(cues).sort().forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { on[c] = !on[c]; b.setAttribute('aria-pressed', String(!!on[c])); paintAtlas(); });
      cueBox.appendChild(b);
    });
    var aq = $('#atlasQ'), ac = $('#atlasCount');
    var paintAtlas = function () {
      var sel = Object.keys(on).filter(function (c) { return on[c]; }), words = (aq ? aq.value : '').trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0;
      pats.forEach(function (p) {
        var pc = (p.getAttribute('data-cues') || '').split('|'), txt = p.textContent.toLowerCase();
        var hits = sel.filter(function (c) { return pc.indexOf(c) >= 0; }).length;
        var okText = words.every(function (w) { return txt.indexOf(w) >= 0; });
        var ok = okText && (!sel.length || hits > 0);
        p.classList.toggle('dimmed', !ok); p.classList.toggle('match', ok && sel.length > 0 && hits === sel.length);
        p.style.order = ok ? (sel.length ? -hits : 0) : 1; if (ok) n++;
      });
      if (ac) ac.textContent = n + ' of ' + pats.length + ' patterns';
    };
    if (aq) aq.addEventListener('input', paintAtlas);
    paintAtlas();
  }

  // ------------------------------------------------- chapter ladders share the solved set
  $$('table.ladder tr[data-id]').forEach(function (tr) {
    var id = tr.getAttribute('data-id'), ck = $('input[type="checkbox"]', tr), s = store.get('iv-solved', {});
    if (!ck) return; ck.checked = !!s[id]; tr.classList.toggle('solved', ck.checked);
    ck.addEventListener('change', function () {
      var s2 = store.get('iv-solved', {});
      if (ck.checked) s2[id] = 1; else s2[id] = 0;
      store.set('iv-solved', s2); tr.classList.toggle('solved', ck.checked);
    });
  });

  // ------------------------------------------------- Problem Bank tracker
  var pbt = $('#pbTable');
  if (pbt) {
    var solved = store.get('iv-solved', {});
    var rows = $$('tbody tr', pbt), pq = $('#pbQ'), pp = $('#pbPat'), pd = $('#pbDiff'), pc = $('#pbCo'), ps = $('#pbShow'), cnt = $('#pbCount'), bar = $('#pbBar');
    rows.forEach(function (tr) {
      var id = tr.getAttribute('data-id'), ck = $('input[type="checkbox"]', tr);
      if (!ck) return;
      ck.checked = !!solved[id]; tr.classList.toggle('solved', ck.checked);
      ck.addEventListener('change', function () { if (ck.checked) solved[id] = 1; else delete solved[id]; store.set('iv-solved', solved); tr.classList.toggle('solved', ck.checked); pbPaint(); });
    });
    var pbPaint = function () {
      var w = (pq ? pq.value : '').trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0, ns = 0;
      rows.forEach(function (tr) {
        var q = tr.textContent.toLowerCase() + ' ' + (tr.getAttribute('data-q') || '');
        var ok = w.every(function (x) { return q.indexOf(x) >= 0; }) &&
          (!pp || !pp.value || tr.getAttribute('data-pat') === pp.value) &&
          (!pd || !pd.value || tr.getAttribute('data-d') === pd.value) &&
          (!pc || !pc.value || (tr.getAttribute('data-co') || '').split(' ').indexOf(pc.value) >= 0) &&
          (!ps || !ps.value || (ps.value === 'todo' ? !solved[tr.getAttribute('data-id')] : !!solved[tr.getAttribute('data-id')]));
        tr.classList.toggle('hide', !ok); if (ok) n++;
      });
      rows.forEach(function (tr) { if (solved[tr.getAttribute('data-id')]) ns++; });
      if (cnt) cnt.textContent = n + ' shown · ' + ns + ' of ' + rows.length + ' solved';
      if (bar) bar.style.width = (100 * ns / Math.max(1, rows.length)).toFixed(1) + '%';
    };
    [pq, pp, pd, pc, ps].forEach(function (el) { if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', pbPaint); });
    var hq = /[?&]pat=([^&]+)/.exec(location.search); if (hq && pp) pp.value = decodeURIComponent(hq[1]);
    var hc = /[?&]co=([^&]+)/.exec(location.search); if (hc && pc) pc.value = decodeURIComponent(hc[1]);
    pbPaint();
  }
})();
