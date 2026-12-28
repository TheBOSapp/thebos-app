/* Zgłaszanie błędów: przycisk w pasku górnym otwiera Zgłoszenia IT (mod/it.js) z gotowym formularzem i automatycznie zebranymi danymi technicznymi.
   Zbieramy tylko: ekran, rolę, urządzenie, ostatnie kroki i błędy. Bez haseł i bez wpisanych danych.
   Nic nie jest wysyłane na zewnątrz: zgłoszenie jest zwykłym zgłoszeniem IT w danych firmy. */
(function () {
  'use strict';
  var SK = 'bos_rep', ERR = [], TRAIL = [], CLK = [];
  function hm() { return new Date().toTimeString().slice(0, 8); }
  function cut(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  try { var o = JSON.parse(sessionStorage.getItem(SK) || '{}'); ERR = o.e || []; TRAIL = o.t || []; CLK = o.c || []; } catch (e) {}
  var tm = 0;
  function persist() { if (tm) return; tm = setTimeout(function () { tm = 0; try { sessionStorage.setItem(SK, JSON.stringify({ e: ERR, t: TRAIL, c: CLK })); } catch (e) {} }, 400); }
  function push(a, v, n) { if (a.length && a[a.length - 1].replace(/^\S+ /, '') === v) return; a.push(hm() + ' ' + v); while (a.length > n) a.shift(); persist(); }

  /* ---- zbieranie błędów, kroków i kliknięć ---- */
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) { push(ERR, 'nie załadowano: ' + cut(e.target.src || e.target.href, 120), 8); return; }
    push(ERR, cut(e.message || 'błąd', 160) + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0) + ':' + (e.colno || 0), 8);
  }, true);
  window.addEventListener('unhandledrejection', function (e) { push(ERR, 'obietnica: ' + cut(e.reason && (e.reason.message || e.reason), 160), 8); });
  try { var ce = console.error; console.error = function () { try { push(ERR, 'konsola: ' + cut([].slice.call(arguments).map(String).join(' '), 160), 8); } catch (x) {} return ce.apply(console, arguments); }; } catch (e) {}
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button,a,summary,[role=tab],[role=button]'); if (!b || b.id === 'tbb') return;
    var t = cut(b.getAttribute('aria-label') || b.textContent, 40); if (t) push(CLK, t, 8);
  }, true);
  function panelName(id) { try { var p = PANELS.filter(function (x) { return x[0] === id; })[0]; return p ? p[1] : id; } catch (e) { return id; } }
  function track() { try { if (S && S.panel && !S.setup) push(TRAIL, panelName(S.panel) + ' (' + S.panel + ')', 8); } catch (e) {} }
  try { var ro = renderApp; renderApp = function () { var r = ro.apply(this, arguments); track(); return r; }; } catch (e) {}

  /* ---- dane o ekranie i urządzeniu ---- */
  function crumbs() {
    var n = document.querySelector('#tbar nav.bc'); if (!n) return '';
    return [].map.call(n.querySelectorAll('button,b,a'), function (x) { return (x.title || x.textContent || '').replace(/\s+/g, ' ').replace(/^Przejdź do:\s*/i, '').trim(); }).filter(Boolean).join(' › ');
  }
  function collect(how) {
    var v = document.getElementById('view'), tabs = [], sh = document.querySelector('.sheet.on h3,#sheet.on h3');
    if (v) [].forEach.call(v.querySelectorAll('.seg'), function (g) { var a = g.querySelector('[aria-selected="true"],[aria-pressed="true"]'); if (a) tabs.push(cut(a.textContent, 40)); });
    var cur = '', prev = '', i;
    try { cur = S.panel; } catch (e) {}
    for (i = TRAIL.length - 1; i >= 0; i--) { var id = (TRAIL[i].match(/\(([^)]+)\)$/) || [])[1]; if (id && id !== cur) { prev = TRAIL[i].replace(/^\S+ /, '').replace(/ \([^)]+\)$/, ''); break; } }
    var dark = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'ciemny (system)' : 'jasny (system)');
    var lm = ''; try { lm = new Date(document.lastModified).toLocaleString('pl-PL',{useGrouping:'always'}); } catch (e) {}
    var o = {
      at: new Date().toLocaleString('pl-PL',{useGrouping:'always'}), how: how || 'przycisk',
      screen: crumbs(), screenName: panelName(cur), panel: cur, prev: prev,
      tabs: tabs.join(' / '), sheet: sh ? cut(sh.textContent, 60) : '',
      role: '', mode: '', firm: '',
      view: innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1) + 'x', input: matchMedia('(pointer:coarse)').matches ? 'dotyk' : 'mysz',
      theme: dark, online: navigator.onLine ? 'tak' : 'nie', ua: navigator.userAgent, url: location.pathname + location.hash,
      build: lm, clicks: CLK.slice(), trail: TRAIL.slice(), errors: ERR.slice()
    };
    try { o.role = S.role; o.mode = S.mode; o.firm = (S.biz && (S.biz.name || S.biz.n)) || ''; } catch (e) {}
    return o;
  }
  function lines(c) {
    var L = [
      'Ekran: ' + (c.screen || c.screenName) + (c.tabs ? '  [zakładki: ' + c.tabs + ']' : ''),
      'Panel: ' + c.panel + ' (' + c.screenName + ')' + (c.prev ? '; poprzedni ekran: ' + c.prev : ''),
      c.sheet ? 'Otwarte okno: ' + c.sheet : '',
      'Rola: ' + c.role + ' | tryb: ' + c.mode + (c.firm ? ' | firma: ' + c.firm : ''),
      'Urządzenie: ' + c.view + ', ' + c.input + ', motyw ' + c.theme + ', online: ' + c.online,
      'Przeglądarka: ' + c.ua,
      'Wersja strony: ' + (c.build || '?') + ' | adres: ' + c.url,
      'Zgłoszono: ' + c.at + ' (' + c.how + ')',
      'Ostatnie kliknięcia: ' + (c.clicks.length ? c.clicks.join('; ') : 'brak'),
      'Ostatnie ekrany: ' + (c.trail.length ? c.trail.join('; ') : 'brak'),
      'Błędy aplikacji: ' + (c.errors.length ? c.errors.join(' || ') : 'brak')
    ];
    return L.filter(Boolean);
  }
  window.bosBug = { collect: collect, lines: lines };

  /* ---- przycisk w pasku górnym ---- */
  var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2l1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/></svg>';
  var IT = function () { return (window.bosIt && window.bosIt.ID) || 'ph_it2'; };
  function can() { try { return window.bosIt && typeof allowed === 'function' && allowed().indexOf(IT()) >= 0; } catch (e) { return false; } }
  function start() {
    var c = collect('przycisk');
    var go = function () {
      try { if (typeof close === 'function') close(); } catch (e) {}
      try { if (S.panel !== IT()) { S.panel = IT(); save(); renderApp(); } } catch (e) { console.error('zgłoszenie', e); }
      setTimeout(function () { try { window.bosIt.form('app', c); } catch (e) { console.error('zgłoszenie', e); } }, 80);
    };
    /* zrzut robimy przed przejściem do Zgłoszeń IT, żeby uchwycić ekran z błędem */
    if (window.bosShot) window.bosShot.capture().then(function (d) { c.shot = d; go(); }, go); else go();
  }
  window.bosBugStart = start;
  function ensure() {
    var t = document.getElementById('tbar');
    if (!t || t.querySelector('#tbb')) return;
    try { if (S.setup || !S.biz) return; } catch (e) { return; }
    if (!can()) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'tbb'; b.className = 'btn g tbi';
    b.setAttribute('aria-label', 'Zgłoś błąd lub problem'); b.title = 'Zgłoś błąd lub problem'; b.innerHTML = ICON;
    b.addEventListener('click', start);
    t.insertBefore(b, t.querySelector('#tbp') || null);
  }
  var st = document.createElement('style'); st.id = 'bosRep';
  st.textContent =
    '#tbb{display:inline-flex;align-items:center;justify-content:center}#tbb svg{display:block}' +
    '.wnb{background:var(--ctl,rgba(118,118,128,.12));border-radius:12px;padding:10px 12px;font-size:13px;color:var(--mut);margin:12px 0 0}.wnb summary{cursor:pointer;font-weight:600;color:var(--ink)}.wnb pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;margin:8px 0 0;max-height:200px;overflow:auto;color:var(--ink)}';
  document.head.appendChild(st);
  var busy = 0;
  function tick() { busy = 0; try { ensure(); var b = document.getElementById('tbb'); if (b && !can()) b.remove(); } catch (e) {} }
  function sched() { if (!busy) busy = setTimeout(tick, 150); }
  var app = document.getElementById('app') || document.body;
  if (window.MutationObserver) new MutationObserver(sched).observe(app, { childList: true, subtree: true });
  sched();
})();
