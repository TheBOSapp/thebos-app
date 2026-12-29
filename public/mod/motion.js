/* Ruch (partia 4): przejścia widoków z kaskadą 20 ms, animacja układu listy (FLIP, sprężyna 400/28),
   toczące się cyfry w kafelkach KPI i saldach, wyjście okna (150 ms), wspólny element (okładka projektu → nagłówek),
   morf przycisku (etykieta → spinner → ✓ → etykieta) i „pop” przełączników.
   Tylko transform i opacity (wyjątek: jeden klon okładki animuje rozmiar). Przy „ograniczeniu ruchu” zamiast
   przesunięć i powiększeń jest prosty fade. Żadna funkcja ani dane aplikacji nie są zmieniane. */
(function () {
  'use strict';
  if (window.bosMotion) return;

  /* ---------- sprężyna: sztywność 400, tłumienie 28 (masa 1) → CSS linear() ---------- */
  function spring(k, c) {
    var w0 = Math.sqrt(k), z = c / (2 * w0), a = z * w0, wd = w0 * Math.sqrt(1 - z * z);
    function x(t) { return 1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t)); }
    var T = 0, t;
    for (t = 0; t < 2; t += 0.005) { if (Math.abs(1 - x(t)) > 0.002) T = t; }
    T += 0.005;
    var n = Math.max(14, Math.round(T * 60)), pts = [], i;
    for (i = 0; i <= n; i++) pts.push(+x(T * i / n).toFixed(4));
    pts[n] = 1;
    return { css: 'linear(' + pts.join(',') + ')', ms: Math.round(T * 1000) };
  }
  var SP = spring(400, 28);
  var OK_LINEAR = !!(window.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0,1)'));
  var EASE = 'cubic-bezier(.2,.8,.2,1)';
  var SPRING = OK_LINEAR ? SP.css : EASE;
  var RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function reduced() { return RM.matches; }
  function canAnim() { return typeof Element !== 'undefined' && !!Element.prototype.animate; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- style ---------- */
  var css =
    ':root{--mo-ease:' + EASE + ';--mo-spring:' + SPRING + ';--mo-t:' + Math.min(SP.ms, 420) + 'ms}' +
    /* stary fade kontenera zastępuje kaskada/fade z tego modułu */
    'html #view.vin{animation:none}' +
    /* toczące się cyfry */
    '.mo-col{display:inline-block;height:1.2em;line-height:1.2em;overflow:hidden;vertical-align:top}' +
    '.mo-in{display:block;will-change:transform}.mo-in>span{display:block;height:1.2em;line-height:1.2em}' +
    /* wyjście okna */
    '.mo-ghost{pointer-events:none!important}.mo-ghost>div{animation:none!important}' +
    /* morf przycisku */
    'button.mo-morph{overflow:hidden;white-space:nowrap;padding-left:0!important;padding-right:0!important;display:inline-flex;align-items:center;justify-content:center;transition:width .24s var(--mo-spring),background-color .18s}' +
    'button.mo-ok{background:#1a7f4b!important;color:#fff!important;border-color:transparent!important}' +
    '.mo-spin{width:20px;height:20px;flex:none;animation:mo-spin .7s linear infinite}.mo-chk{width:22px;height:22px;flex:none}' +
    '.mo-chk path{stroke-dasharray:1;stroke-dashoffset:0;animation:mo-draw .32s ease-out backwards}' +
    '@keyframes mo-spin{to{transform:rotate(360deg)}}@keyframes mo-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}' +
    /* przełączniki i przyciski odpowiadają sprężyną */
    '@media(prefers-reduced-motion:no-preference){' +
    'input[type=checkbox],input[type=radio]{transition:transform var(--mo-t) var(--mo-spring)}' +
    'input[type=checkbox]:active,input[type=radio]:active{transform:scale(.86)}' +
    '}' +
    '@media(prefers-reduced-motion:reduce){.mo-spin{animation:none}.mo-chk path{animation:none}}';
  var st = document.createElement('style'); st.id = 'bosMotionCss'; st.textContent = css; document.head.appendChild(st);

  /* ---------- obserwator z „ciszą” (własne zmiany DOM nie wywołują kolejnego przebiegu) ---------- */
  var OBS_CFG = { childList: true, subtree: true };
  var obs = null, pendingView = false, raf = 0;
  function quiet(fn) {
    if (obs) obs.disconnect();
    try { fn(); } catch (e) { console.error('motion', e); }
    if (obs) obs.observe(document.body, OBS_CFG);
  }

  /* ---------- stan ---------- */
  var lastSig = '', seen = {}, snap = null, snapTimer = 0, entering = 0;
  var scrollerOf = function (v) { return (v && v.closest('.main')) || document.scrollingElement || document.documentElement; };

  function view() { return document.getElementById('view'); }
  function sigNow(v) {
    return S.panel + '|' + [].map.call(v.querySelectorAll('[data-ui-tab]:not(.g)'), function (b) { return b.textContent.trim(); }).join('/');
  }

  /* ---------- wejście widoku: kaskada co 20 ms (max 8 elementów), przy ograniczeniu ruchu sam fade ---------- */
  function isGrid(c) {
    if (!c.children || c.children.length < 2 || c.children.length > 16) return false;
    var d = getComputedStyle(c).display; return d === 'grid' || /\b(kpis|cards)\b/.test(c.className);
  }
  function units(v) {
    var out = [], c, i, rows, r, ch;
    for (i = 0; i < v.children.length; i++) {
      c = v.children[i];
      if (c.tagName === 'SCRIPT' || c.tagName === 'STYLE' || c.hidden) continue;
      if (isGrid(c)) { for (ch = 0; ch < c.children.length; ch++) out.push(c.children[ch]); continue; }
      rows = c.querySelectorAll ? c.querySelectorAll('tbody tr, table.tb tr') : [];
      var data = [].filter.call(rows, function (x) { return !x.querySelector('th'); });
      if (data.length >= 3 && (c.matches('.chart,.card') || c.firstElementChild && c.firstElementChild.tagName === 'TABLE')) {
        for (r = 0; r < data.length; r++) out.push(data[r]);
        continue;
      }
      out.push(c);
    }
    return out;
  }
  function enter(v) {
    if (!canAnim()) return;
    if (reduced()) { v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }); entering = 0; return; }
    /* wykresy i paski postępu rysują się przy pierwszym wejściu; klasa działa też na to, co dojdzie chwilę później */
    v.classList.add('mo-draw'); setTimeout(function () { v.classList.remove('mo-draw'); }, 1300);
    var us = units(v), n = 0, vh = innerHeight, i, el, rc;
    for (i = 0; i < us.length && n < 8; i++) {
      el = us[i]; rc = el.getBoundingClientRect();
      if (rc.bottom < 0 || rc.top > vh) continue;
      el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { duration: 220, delay: n * 20, easing: EASE, fill: 'backwards' });
      n++;
    }
    if (!n) v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
    entering = 220 + n * 20;
  }

  /* ---------- układ listy (FLIP): reszta elementów przesuwa się na miejsce, nowe się pojawiają ---------- */
  var SKIP_TAG = /^(BUTTON|INPUT|OPTION|SELECT|TEXTAREA|LABEL|SPAN|I|B|SVG|TH|TD|THEAD|SCRIPT|STYLE|A|P|H1|H2|H3|H4|SMALL)$/;
  function keyOf(el) {
    var t;
    if (el.tagName === 'TR') t = [].slice.call(el.cells, 0, 2).map(function (c) { return c.textContent.trim(); }).join('|');
    else t = el.textContent.trim();
    return t.replace(/\s+/g, ' ').slice(0, 60);
  }
  /* element listy = co najmniej 3 rodzeństwa o tej samej klasie w jednym kontenerze (wiersze, karty, kolumny kanbanu) */
  function collect(v) {
    var conts = v.querySelectorAll('tbody,ul,ol,div,section'), picked = [], out = [], cnt = {}, sc = scrollerOf(v), i, j, c, ch, sig, same, n, el, k, r, skip;
    for (i = 0; i < conts.length; i++) {
      c = conts[i]; ch = c.children; if (ch.length < 3 || ch.length > 120) continue;
      skip = false; for (j = 0; j < picked.length; j++) if (picked[j].contains(c)) { skip = true; break; }
      if (skip) continue;
      sig = ch[0].tagName + '.' + ch[0].className; if (SKIP_TAG.test(ch[0].tagName) || /\bkpi\b/.test(ch[0].className)) continue;
      same = [].filter.call(ch, function (x) { return x.tagName + '.' + x.className === sig; });
      /* w tabeli liczą się wiersze danych: nagłówek i klasy dokładane przez inne moduły nie mogą ich wykluczyć */
      if (c.tagName === 'TBODY') same = [].filter.call(ch, function (x) { return !x.querySelector(':scope>th'); });
      if (same.length < 3) continue;
      for (n = 0; n < same.length; n++) picked.push(same[n]);
      if (picked.length > 120) return null;
    }
    for (i = 0; i < picked.length; i++) {
      el = picked[i]; r = el.getBoundingClientRect(); if (r.height < 28 || r.width < 60) continue;
      k = keyOf(el); if (!k) continue; cnt[k] = (cnt[k] || 0) + 1; k = k + '#' + cnt[k];
      out.push({ k: k, el: el, x: r.left, y: r.top + sc.scrollTop, w: r.width, h: r.height, tr: el.tagName === 'TR' });
    }
    return out;
  }
  function takeSnap() {
    clearTimeout(snapTimer); snapTimer = 0;
    var v = view(); if (!v || S.setup) { snap = null; return; }
    var L = collect(v); if (!L) { snap = null; return; }
    var m = {}; L.forEach(function (o) { m[o.k] = o; }); snap = { sig: lastSig, m: m, sc: scrollerOf(v) };
  }
  function schedSnap(ms) { clearTimeout(snapTimer); snapTimer = setTimeout(takeSnap, ms); }
  function flip(v) {
    if (!snap || snap.sig !== lastSig || reduced() || !canAnim()) { snap = null; return false; }
    var L = collect(v); if (!L) { snap = null; return false; }
    var sc = scrollerOf(v), old = snap.m, now = {}, moved = 0, added = 0, removed = 0, k;
    var dur = Math.min(SP.ms, 400);
    L.forEach(function (o) {
      now[o.k] = 1;
      var p = old[o.k];
      if (!p) { added++; return; }
      var dx = p.x - o.x, dy = p.y - o.y;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      if (Math.abs(dy) > 900 || Math.abs(dx) > 900) return;
      moved++;
      o.el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: dur, easing: SPRING });
    });
    var existed = L.length && Object.keys(old).some(function (kk) { return now[kk]; });
    if (existed) {
      var fresh = L.filter(function (o) { return !old[o.k]; }), gone = Object.keys(old).some(function (kk) { return !now[kk]; });
      fresh.forEach(function (o) { o.el.animate([{ opacity: 0, transform: 'translateY(-8px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE }); });
      /* pojedyncza dopisana pozycja na chwilę się podświetla (nie przy zmianie filtra, która wymienia całą listę) */
      if (fresh.length <= 2 && !gone) fresh.forEach(function (o) {
        var tint = 'color-mix(in srgb,var(--ac) 18%,transparent)', ring = 'inset 0 0 0 2px color-mix(in srgb,var(--ac) 45%,transparent)';
        var cells = o.el.tagName === 'TR' && o.el.offsetHeight < 90 ? [].slice.call(o.el.cells) : [o.el];
        cells.forEach(function (c) { c.animate(cells.length > 1 ? [{ backgroundColor: tint }, { backgroundColor: tint, offset: .4 }, { backgroundColor: 'transparent' }] : [{ boxShadow: ring }, { boxShadow: ring, offset: .4 }, { boxShadow: 'inset 0 0 0 2px transparent' }], { duration: 1600, easing: 'ease-out' }); });
      });
      for (k in old) {
        if (now[k] || old[k].tr) continue; removed++;
        ghost(old[k], sc);
      }
    }
    var changed = moved + added + removed > 0;
    snap = null; if (changed) schedSnap(Math.max(dur, 260) + 220); else takeSnap();
    return changed;
  }
  function ghost(o, sc) {
    try {
      var g = o.el.cloneNode(true);
      g.removeAttribute('id'); [].forEach.call(g.querySelectorAll('[id]'), function (e) { e.removeAttribute('id'); });
      g.setAttribute('inert', ''); g.setAttribute('aria-hidden', 'true');
      g.style.cssText += ';position:fixed;margin:0;left:' + o.x + 'px;top:' + (o.y - sc.scrollTop) + 'px;width:' + o.w + 'px;height:' + o.h + 'px;pointer-events:none;z-index:15;box-sizing:border-box';
      quiet(function () { document.body.appendChild(g); });
      var a = g.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 150, easing: 'ease-out', fill: 'forwards' });
      var rm = function () { quiet(function () { if (g.parentNode) g.parentNode.removeChild(g); }); };
      a.onfinish = rm; setTimeout(rm, 600);
    } catch (e) { }
  }

  /* ---------- toczące się cyfry ---------- */
  function rollEl(el, o, n) {
    var a = o.split(''), b = n.split(''), off = a.length - b.length, html = '', any = 0, i, oc, nc, up;
    for (i = 0; i < b.length; i++) {
      oc = a[i + off]; nc = b[i];
      if (/\d/.test(nc) && oc !== undefined && /\d/.test(oc) && oc !== nc) {
        any++; up = +nc > +oc;
        html += '<span class="mo-col" aria-hidden="true" data-up="' + (up ? 1 : 0) + '"><span class="mo-in"><span>' + (up ? oc : nc) + '</span><span>' + (up ? nc : oc) + '</span></span></span>';
      } else html += esc(nc);
    }
    if (!any) return;
    quiet(function () { el.setAttribute('aria-label', n); el.innerHTML = html; });
    var cols = el.querySelectorAll('.mo-col'), last = cols.length - 1;
    [].forEach.call(cols, function (c, j) {
      var up = c.getAttribute('data-up') === '1', inn = c.firstChild;
      var an = inn.animate(up ? [{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }] : [{ transform: 'translateY(-50%)' }, { transform: 'translateY(0)' }],
        { duration: 440, delay: (last - j) * 35, easing: SPRING, fill: 'both' });
      if (j === 0) an.onfinish = function () { /* zwykły tekst po zakończeniu */ };
    });
    setTimeout(function () { quiet(function () { if (el.isConnected && el.querySelector('.mo-col')) { el.textContent = n; el.removeAttribute('aria-label'); } }); }, 440 + last * 35 + 120);
  }
  function roll(v) {
    var els = v.querySelectorAll('.kpi b, [data-roll]');
    [].forEach.call(els, function (el, i) {
      if (el.querySelector('.mo-col')) return;
      var lab = el.previousElementSibling ? el.previousElementSibling.textContent.trim() : '', key = S.panel + '|' + lab + '|' + i;
      var t = el.textContent.trim(), old = seen[key];
      seen[key] = t;
      if (old !== undefined && old !== t && !reduced() && canAnim() && /\d/.test(t) && /\d/.test(old)) rollEl(el, old, t);
    });
  }

  /* ---------- wspólny element: okładka kafelka projektu rośnie do nagłówka projektu ---------- */
  var shared = null;
  document.addEventListener('click', function (e) {
    try {
      var b = e.target.closest && e.target.closest('[data-v6o]'); if (!b) return;
      var card = b.closest('.card'); var cov = card && card.querySelector('img,[role=img]'); if (!cov) return;
      var r = cov.getBoundingClientRect(); if (!r.width) return;
      shared = { el: cov.cloneNode(true), r: r, t: Date.now() };
    } catch (x) { }
  }, true);
  function trySharedEl() {
    if (!shared) return;
    if (Date.now() - shared.t > 1200) { shared = null; return; }
    var tgt = document.querySelector('#pwcv,.pjm .pjc'); if (!tgt) return;
    var s = shared; shared = null;
    if (reduced() || !canAnim()) return;
    var tr = tgt.getBoundingClientRect(); if (!tr.width) return;
    var g = s.el; g.removeAttribute('id');
    g.style.cssText += ';position:fixed;margin:0;z-index:40;pointer-events:none;object-fit:cover;left:' + s.r.left + 'px;top:' + s.r.top + 'px;width:' + s.r.width + 'px;height:' + s.r.height + 'px;border-radius:14px;overflow:hidden';
    var prev = tgt.style.visibility;
    quiet(function () { tgt.style.visibility = 'hidden'; document.body.appendChild(g); });
    var fin = function () { quiet(function () { tgt.style.visibility = prev; if (g.parentNode) g.parentNode.removeChild(g); }); };
    var a = g.animate([
      { left: s.r.left + 'px', top: s.r.top + 'px', width: s.r.width + 'px', height: s.r.height + 'px', borderRadius: '14px' },
      { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px', borderRadius: '10px' }
    ], { duration: Math.min(SP.ms + 60, 460), easing: SPRING, fill: 'forwards' });
    a.onfinish = fin; setTimeout(fin, 900);
  }

  /* ---------- główny przebieg ---------- */
  function tick() {
    raf = 0;
    var v = view(); if (!v || (typeof S !== 'undefined' && S.setup)) { pendingView = false; return; }
    if (shared) trySharedEl();
    if (!pendingView) return;
    pendingView = false;
    var sig = sigNow(v);
    if (sig !== lastSig) {
      var first = !lastSig; lastSig = sig; seen = {}; snap = null; clearTimeout(snapTimer);
      if (!first) enter(v);
      roll(v);
      schedSnap(first ? 700 : Math.max(entering, 300) + 500);
      return;
    }
    roll(v);
    if (flip(v)) return;
    if (!snap && !snapTimer) schedSnap(450);
  }
  function onMut(recs) {
    var v = view(), i, r;
    if (v) for (i = 0; i < recs.length; i++) {
      r = recs[i];
      if ((r.addedNodes.length || r.removedNodes.length) && (r.target === v || v.contains(r.target))) { pendingView = true; break; }
      /* cały ekran złożony od nowa (#view przyszedł w dodanym fragmencie) */
      if ([].some.call(r.addedNodes, function (n) { return n.nodeType === 1 && (n === v || n.contains(v)); })) { pendingView = true; break; }
    }
    if ((pendingView || shared) && !raf) raf = requestAnimationFrame(tick);
  }
  function start() {
    if (!document.body) { setTimeout(start, 200); return; }
    obs = new MutationObserver(onMut); obs.observe(document.body, OBS_CFG);
    pendingView = true; raf = requestAnimationFrame(tick);
    addEventListener('resize', function () { snap = null; schedSnap(500); });
  }
  start();

  /* ---------- rozwijane menu i sekcje: wyrastają z przycisku, zamykają się płynnie ---------- */
  var POPUP = 'details.ap-menu,details.ap-scope';
  var panelOf = function (d) { return d.querySelector(':scope>.ap-pop,:scope>.ly-pop') || d.querySelector('.ap-pop,.ly-pop') || (d.classList.contains('rw-more') ? d.lastElementChild : null); };
  function menuIn(el, up) {
    if (!el || !el.animate || reduced()) return;
    var y = up ? 10 : -10;
    el.animate([{ opacity: 0, transform: 'translateY(' + y + 'px) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.9,.25,1.12)' });
    var kids = [].filter.call(el.children, function (c) { return c.getClientRects().length; });
    kids.slice(0, 12).forEach(function (c, i) {
      var n = up ? Math.min(kids.length, 12) - 1 - i : i;
      c.animate([{ opacity: 0, transform: 'translateY(' + y / 2 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay: 20 + n * 18, easing: 'ease-out', fill: 'backwards' });
    });
  }
  function menuOut(el, done) {
    var fired = false, end = function () { if (!fired) { fired = true; done(); } };
    if (!el || !el.animate || reduced() || !el.getClientRects().length) return end();
    var a = el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(.95)' }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = function () { end(); a.cancel(); }; setTimeout(end, 250);
  }
  function closeMenu(d) {
    var p = panelOf(d);
    if (d.__closing) return; d.__closing = 1;
    d.classList.add('is-closing');
    menuOut(p, function () { d.__closing = 0; d.classList.remove('is-closing'); d.open = false; });
  }
  /* sekcja <details>: wysokość rozsuwa się zamiast przeskakiwać */
  function fold(d, open) {
    var sum = d.querySelector(':scope>summary');
    if (!sum || !d.animate || reduced()) { d.open = open; return; }
    if (d.__fold) d.__fold.cancel();
    var from = d.getBoundingClientRect().height;
    d.open = true;
    var full = d.getBoundingClientRect().height, to = full;
    if (!open) { d.open = false; to = d.getBoundingClientRect().height; d.open = true; d.classList.add('is-closing'); }
    var prev = d.style.overflow; d.style.overflow = 'hidden';
    var a = d.__fold = d.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 220, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
    var clean = function () { d.style.overflow = prev; d.classList.remove('is-closing'); d.__fold = null; };
    a.onfinish = function () { if (!open) d.open = false; a.onfinish = a.oncancel = null; a.cancel(); clean(); };
    a.oncancel = clean;
  }
  document.addEventListener('click', function (e) {
    var sum = e.target.closest && e.target.closest('summary'), d = sum && sum.parentNode;
    if (!d || d.tagName !== 'DETAILS' || e.defaultPrevented) return;
    if (e.target !== sum && e.target.closest('button,a,input,select,label')) return;
    if (d.matches(POPUP)) {
      if (!d.open) return;               /* otwarcie: zdarzenie „toggle” niżej */
      e.preventDefault(); closeMenu(d);
    } else {
      if (reduced() || d.matches('.ap-filters') && window.matchMedia('(max-width:820px)').matches) return;
      e.preventDefault(); fold(d, !d.open || d.classList.contains('is-closing'));
    }
  });
  document.addEventListener('toggle', function (e) {
    var d = e.target; if (!d || !d.matches || !d.matches(POPUP) || !d.open) return;
    var p = panelOf(d); if (!p) return;
    /* klatkę później, gdy menu jest już ustawione na miejscu */
    requestAnimationFrame(function () {
      if (!d.open) return;
      var r = p.getBoundingClientRect(), s = d.getBoundingClientRect(), up = r.top < s.top;
      p.style.transformOrigin = Math.max(0, Math.min(r.width, s.left + s.width / 2 - r.left)) + 'px ' + (up ? '100%' : '0');
      menuIn(p, up);
    });
  }, true);

  var drawCss = document.createElement('style');
  drawCss.textContent = '@keyframes mo-grow{from{transform:scaleX(0)}}@keyframes mo-line{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes mo-fade{from{opacity:0}}' +
    '.mo-draw .ch-bar>*,.mo-draw .bar>i{transform-origin:left;animation:mo-grow .6s cubic-bezier(.3,.8,.3,1) .15s backwards}' +
    '.mo-draw svg path[pathLength]{stroke-dasharray:1;animation:mo-line .8s ease-out .15s backwards}.mo-draw svg path[fill-opacity],.mo-draw svg circle[r="4"]{animation:mo-fade .5s ease-out .5s backwards}';
  document.head.appendChild(drawCss);

  /* ---------- zakładki i dolny pasek: podświetlenie przesuwa się ze starej pozycji na nową ---------- */
  var ACTIVE = '.btn[aria-selected="true"],.btn[aria-pressed="true"],.btn:not(.g):not([aria-pressed="false"])';
  var segKey = function (g) { return [].map.call(g.querySelectorAll('button'), function (b) { return (b.textContent || '').replace(/[\d()]+/g, '').trim(); }).join('|'); };
  function slide(from, el, radius, color, shadow) {
    var to = el.getBoundingClientRect();
    if (!to.width || (Math.abs(to.left - from.left) < 2 && Math.abs(to.top - from.top) < 2)) return;
    var p = document.createElement('div');
    p.setAttribute('aria-hidden', 'true'); p.className = 'mo-pill';
    p.style.cssText = 'position:fixed;pointer-events:none;z-index:5;left:' + to.left + 'px;top:' + to.top + 'px;width:' + to.width + 'px;height:' + to.height + 'px;transform-origin:0 0;border-radius:' + radius + ';background:' + color + ';box-shadow:' + shadow;
    quiet(function () { document.body.appendChild(p); });
    var a = p.animate([{ transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ',' + (from.height / to.height) + ')', opacity: .9 }, { transform: 'none', opacity: .9, offset: .8 }, { transform: 'none', opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.3,.8,.25,1)' });
    var rm = function () { quiet(function () { p.remove(); }); };
    a.onfinish = rm; setTimeout(rm, 500);
  }
  var tint = 'color-mix(in srgb,var(--ac) 16%,transparent)';
  document.addEventListener('click', function (e) {
    if (reduced() || !document.body.animate) return;
    var b = e.target.closest && e.target.closest('.seg button,#bnav button,#side .nav[data-p]'); if (!b) return;
    var seg = b.closest('.seg'), nav = b.closest('#bnav'), old, find;
    if (seg) {
      old = seg.querySelector(ACTIVE); var key = segKey(seg);
      find = function () { var g = [].filter.call(document.querySelectorAll('.seg'), function (x) { return x.getClientRects().length && segKey(x) === key; })[0]; return g && g.querySelector(ACTIVE); };
    } else if (nav) {
      old = nav.querySelector('button.on'); find = function () { return document.querySelector('#bnav button.on'); };
    } else {
      old = document.querySelector('#side .nav.on'); find = function () { return document.querySelector('#side .nav.on'); };
    }
    if (!old || old === b) return;
    var from = old.getBoundingClientRect(); if (!from.width) return;
    setTimeout(function () {
      var now = find(); if (!now) return;
      slide(from, now, getComputedStyle(now).borderRadius || '12px', tint, 'none');
    }, 40);
  }, true);

  /* ---------- menu boczne: rozwinięte pozycje wchodzą po kolei ---------- */
  document.addEventListener('click', function (e) {
    var h = e.target.closest && e.target.closest('#mntree [data-mg]'); if (!h || reduced()) return;
    var shown = function () { return [].filter.call(document.querySelectorAll('#mntree .nav'), function (x) { return x.getClientRects().length; }); };
    var name = function (x) { return x.dataset.p || x.dataset.mg || x.textContent; };
    var before = {}; shown().forEach(function (x) { before[name(x)] = 1; });
    setTimeout(function () {
      shown().filter(function (x) { return !before[name(x)] && x.animate; }).slice(0, 14).forEach(function (x, i) {
        x.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay: i * 18, easing: 'ease-out', fill: 'backwards' });
      });
    }, 0);
  }, true);

  /* ---------- okno na telefonie: chwyć za górę i zsuń w dół, żeby zamknąć ---------- */
  (function sheetDrag() {
    var y0 = null, dy = 0, box = null, t0 = 0;
    var reset = function () { if (box) { box.style.transform = ''; box.style.transition = ''; } y0 = null; box = null; dy = 0; };
    document.addEventListener('touchstart', function (e) {
      reset();
      var b = e.target.closest && e.target.closest('#sheet.on>div');
      if (!b || innerWidth > 820 || e.touches.length > 1 || b.scrollTop > 0) return;
      /* tylko uchwyt i nagłówek okna, żeby przewijanie i pola działały jak dotąd */
      if (e.touches[0].clientY - b.getBoundingClientRect().top > 64 || e.target.closest('input,select,textarea,button,a,canvas')) return;
      box = b; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0) { box.style.transform = ''; return; }
      e.preventDefault(); box.style.transition = 'none'; box.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    var end = function () {
      if (y0 === null) return;
      var go = dy > 110 || (dy > 40 && dy / Math.max(1, Date.now() - t0) > .5), b = box;
      if (go) { y0 = null; try { close(); } catch (e) { } setTimeout(function () { b.style.transform = ''; b.style.transition = ''; }, 0); box = null; return; }
      b.style.transition = 'transform .2s cubic-bezier(.3,.8,.3,1)'; b.style.transform = '';
      y0 = null;
    };
    document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
  })();

  /* ---------- wyjście okna: fade + skala ~150 ms (klon, bo okno chowa się natychmiast) ---------- */
  (function sheetExit() {
    var sh = document.getElementById('sheet'); if (!sh || !window.MutationObserver) return;
    new MutationObserver(function (recs) {
      var was = (recs[0].oldValue || '').split(/\s+/).indexOf('on') >= 0, is = sh.classList.contains('on');
      if (!(was && !is) || !canAnim()) return;
      var g = sh.cloneNode(true);
      g.removeAttribute('id'); [].forEach.call(g.querySelectorAll('[id]'), function (e) { e.removeAttribute('id'); });
      g.setAttribute('inert', ''); g.setAttribute('aria-hidden', 'true'); g.classList.add('mo-ghost');
      quiet(function () { sh.parentNode.insertBefore(g, sh.nextSibling); });
      var rm = function () { quiet(function () { if (g.parentNode) g.parentNode.removeChild(g); }); };
      var panel = g.firstElementChild, a;
      if (reduced()) a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: 'ease-out', fill: 'forwards' });
      else {
        g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' });
        a = panel ? panel.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 150, easing: 'ease-out', fill: 'forwards' }) : null;
      }
      if (a) a.onfinish = rm; setTimeout(rm, 400);
    }).observe(sh, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  })();

  /* ---------- morf przycisku: etykieta → spinner → ✓ → etykieta (kopiowanie, eksport, pobieranie) ---------- */
  var MORPH_RE = /^(📋\s*)?(Kopiuj|Skopiuj|Pobierz|Eksportuj|Eksport|Generuj|Wygeneruj)/i;
  var SPIN = '<svg class="mo-spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="40 60"/></svg>';
  var CHK = '<svg class="mo-chk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>';
  function morph(btn, orig, quick) {
    if (btn.__mo) return; btn.__mo = 1;
    var w = btn.offsetWidth, h = btn.offsetHeight, prevW = btn.style.width, prevMin = btn.style.minWidth, prevLbl = btn.getAttribute('aria-label');
    var done = function () {
      btn.__mo = 0;
      if (!btn.isConnected) return;
      btn.classList.remove('mo-morph', 'mo-ok'); btn.style.width = prevW; btn.style.minWidth = prevMin;
      btn.innerHTML = orig; if (prevLbl == null) btn.removeAttribute('aria-label'); else btn.setAttribute('aria-label', prevLbl);
      btn.removeAttribute('aria-busy');
    };
    if (reduced() || quick) {
      btn.classList.add('mo-ok'); btn.setAttribute('aria-label', 'Gotowe'); btn.innerHTML = CHK;
      btn.style.width = w + 'px'; btn.style.minWidth = 0;
      setTimeout(done, 1100); return;
    }
    btn.style.width = w + 'px'; btn.style.minWidth = 0; void btn.offsetWidth;
    btn.classList.add('mo-morph'); btn.setAttribute('aria-busy', 'true'); btn.style.width = h + 'px'; btn.innerHTML = SPIN;
    setTimeout(function () { if (!btn.isConnected) { btn.__mo = 0; return; } btn.removeAttribute('aria-busy'); btn.setAttribute('aria-label', 'Gotowe'); btn.classList.add('mo-ok'); btn.innerHTML = CHK; }, 420);
    setTimeout(function () { if (!btn.isConnected) { btn.__mo = 0; return; } btn.style.width = w + 'px'; }, 1400);
    setTimeout(done, 1680);
  }
  document.addEventListener('click', function (e) {
    try {
      var b = e.target.closest && e.target.closest('button'); if (!b || b.disabled || b.__mo) return;
      if (b.closest('[data-no-morph],summary') || b.classList.contains('seg') || b.closest('.seg')) return;
      var txt = (b.textContent || '').trim(); if (!MORPH_RE.test(txt) || txt.length > 40) return;
      var sh = document.getElementById('sheet'), was = sh && sh.classList.contains('on'), orig = b.innerHTML;
      setTimeout(function () {
        if (!b.isConnected || b.disabled) return;
        if (!was && sh && sh.classList.contains('on')) return;
        morph(b, orig, false);
      }, 0);
    } catch (x) { }
  }, true);

  /* ---------- „pop” przełączników (aria-pressed, przypięcia): sprężyna po kliknięciu ---------- */
  var POP_SEL = '[aria-pressed],[data-pin],[data-pinx]';
  document.addEventListener('click', function (e) {
    try {
      if (reduced() || !canAnim()) return;
      var t = e.target.closest && e.target.closest(POP_SEL); if (!t) return;
      var sel = t.hasAttribute('aria-pressed') ? '[aria-pressed]' : (t.hasAttribute('data-pin') ? '[data-pin]' : '[data-pinx]');
      var idx = [].indexOf.call(document.querySelectorAll(sel), t);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        var el = document.querySelectorAll(sel)[idx]; if (!el) return;
        el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: .35 }, { transform: 'scale(1)' }], { duration: Math.min(SP.ms, 380), easing: SPRING });
      }); });
    } catch (x) { }
  }, true);

  window.bosMotion = { spring: SP, springCss: SPRING, morph: function (b) { morph(b, b.innerHTML, false); }, roll: rollEl, reduced: reduced, menuIn: menuIn, menuOut: menuOut, closeMenu: closeMenu };
})();
