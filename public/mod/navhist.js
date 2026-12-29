/* Centralna historia nawigacji (pkt 11): jeden stos widoków od otwarcia firmy w tej sesji.
   - Systemowe „Cofnij” (Android, gest, przycisk przeglądarki) cofa po tym stosie; dopiero na jego początku aplikacja się zamyka.
   - Esc: najpierw zamyka okno lub menu, a gdy nic nie jest otwarte, cofa o jeden widok (poza polami tekstowymi).
   - Przyciski ‹ › w pasku górnym działają na tym samym stosie.
   Wpisy stosu to widoki (panel, zakładka, otwarta firma lub projekt). Okna i menu („warstwy”) nie są widokami: Cofnij przy
   otwartym oknie zamyka je i zostaje na tym samym widoku. Gdy nie ma wcześniejszego widoku, na czas otwarcia okna dokładamy
   jeden wpis ochronny, żeby Cofnij zamknęło okno, a nie całą aplikację.
   Zastępuje rozproszone obsługi Esc w bos.html, ux.js, sidebar.js, profile.js, apple.js i protviz.js. */
(function () {
  'use strict';
  var K = window.bosK;
  if (!K || typeof renderApp !== 'function' || typeof history.pushState !== 'function') return;

  var LIMIT = 100;
  var entries = [], idx = -1, nextId = 1;
  var guard = false;        // na wierzchu historii przeglądarki leży wpis ochronny (otwarta warstwa)
  var skip = 0;             // tyle następnych popstate pochodzi od nas (history.back / go) i jest pomijane
  var waitPop = false;      // czekamy na takie popstate, zanim zrobimy cokolwiek więcej
  var waitT = 0;
  var RUN = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); // odróżnia wpisy sprzed odświeżenia strony
  var applying = false;     // trwa przywracanie widoku
  var chain = 0;            // zabezpieczenie przed pętlą przy obcych wpisach
  var baseKey = '';
  var trackers = [];
  var timer = 0;

  var clone = function (v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); };
  var phone = function () { return window.matchMedia && window.matchMedia('(max-width:820px)').matches; };

  /* ---------- co jest „widokiem” ---------- */
  /* nav: krótki podpis tego, co użytkownik widzi jako osobny ekran (zmiana = nowy wpis);
     get/set: pełny stan do zapamiętania i przywrócenia (filtry, wyszukiwanie, wybrana zakładka). */
  function track(name, t) { trackers = trackers.filter(function (x) { return x.name !== name; }); t.name = name; trackers.push(t); }

  function plain(o, keys) { var r = {}; if (o) keys.forEach(function (k) { if (k in o) r[k] = clone(o[k]); }); return r; }
  function put(o, v) { if (!o || !v) return; Object.keys(v).forEach(function (k) { o[k] = clone(v[k]); }); }

  track('app', {
    sig: function () { var c = S.ctx; return [S.panel, c ? [c.mode, c.panel, (c.ids || []).join(',')].join(':') : '']; },
    get: function () { return { panel: S.panel, ctx: clone(S.ctx) || null, pfe: clone(S.pfe), pjf: clone(S.pjf), phv: S.phv, tlv: clone(S.tlv) }; },
    set: function (v) { S.panel = v.panel; S.ctx = v.ctx || null; S.pfe = v.pfe; S.pjf = v.pjf; S.phv = v.phv; S.tlv = v.tlv; }
  });
  /* strona sfery (lista jej modułów) jest osobnym ekranem */
  track('SV', {
    sig: function () { var s = window.bosSphere && window.bosSphere.get(); return s ? [s.id] : null; },
    get: function () { return window.bosSphere ? window.bosSphere.get() : undefined; },
    set: function (v) { if (window.bosSphere) window.bosSphere.set(v); }
  });
  function lex(name, obj, sig, keys) {
    /* obiekty stanu paneli to zmienne globalne bos.html (let/const); typeof nie rzuca, gdy ich nie ma.
       Bez eval: CSP aplikacji nie dopuszcza 'unsafe-eval'. */
    track(name, {
      sig: function () { var o = obj(); return o ? sig(o) : null; },
      get: function () { var o = obj(); return o ? plain(o, keys) : undefined; },
      set: function (v) { put(obj(), v); }
    });
  }
  lex('PV', function () { return typeof PV !== 'undefined' ? PV : null; }, function (o) { return [o.p, o.tab]; }, ['p', 'tab', 'cm']);
  lex('v6', function () { return typeof v6 !== 'undefined' ? v6 : null; }, function (o) { return [o.open]; }, ['open', 'q', 'pi']);
  lex('calS', function () { return typeof calS !== 'undefined' ? calS : null; }, function (o) { return [o.v]; }, ['v', 'm', 'day', 'pf']);
  lex('coS', function () { return typeof coS !== 'undefined' ? coS : null; }, function (o) { return [o.cur]; }, ['q', 'cat', 'mon', 'an', 'pr', 'tag', 'wl', 'so', 'cur', 'grp', 'tl', 'tlAll', 'cmp', 'cmpd']);
  lex('biS', function () { return typeof biS !== 'undefined' ? biS : null; }, function (o) { return [o.d]; }, ['d', 'fd', 'q']);
  lex('RS', function () { return typeof RS !== 'undefined' ? RS : null; }, function (o) { return [o.tab]; }, ['tab', 'q', 'st', 'dept', 'pid']);
  lex('PG', function () { return typeof PG !== 'undefined' ? PG : null; }, function (o) { return [o.ok]; }, ['ok']);
  /* przestrzeń robocza projektu: zakładka modułu (Pulpit, Zadania, Finanse…) i widok; obiekt jest w bloku bos.html, udostępniony jako __PW */
  function pwObj() { return window.__PW && window.__PW.PW ? window.__PW.PW : null; }
  track('PW', {
    sig: function () { var o = pwObj(); return o ? [o.mod, o.sv] : null; },
    get: function () { var o = pwObj(); return o ? plain(o, ['mod', 'sv', 'wo', 'cm', 'scope', 'key']) : undefined; },
    set: function (v) { put(pwObj(), v); }
  });
  track('WYV', {
    sig: function () { return typeof WYV !== 'undefined' ? [WYV] : null; },
    get: function () { return typeof WYV !== 'undefined' ? WYV : undefined; },
    set: function (v) { if (typeof WYV !== 'undefined' && v !== undefined) WYV = v; }
  });

  function sig() {
    return JSON.stringify(trackers.map(function (t) { try { return t.sig(); } catch (e) { return null; } }));
  }
  function mainEl() { return document.querySelector('.main'); }
  function snap() {
    var o = {};
    trackers.forEach(function (t) { try { var v = t.get(); if (v !== undefined) o[t.name] = v; } catch (e) { /* pomijamy */ } });
    var m = mainEl(); o.scroll = m ? m.scrollTop : 0;
    return o;
  }

  function appOpen() {
    var a = K.el('app'), st = K.el('start');       // ekran startowy przykrywa aplikację, choć #app nie jest ukryty
    return !!a && !a.hidden && (!st || st.classList.contains('off')) && typeof S !== 'undefined' && !!S && !!S.biz && !S.setup;
  }
  function key() { return [S.id, S.mode, S.role, S.uid, S.pv ? 1 : 0].join('|'); }

  /* ---------- warstwy: okna i menu zamykane przed cofnięciem widoku ---------- */
  var layers = [
    { open: function () { return !!document.querySelector('dialog.ask[open]'); },
      close: function () { var d = document.querySelector('dialog.ask[open]'); if (d) d.dispatchEvent(new Event('cancel', { cancelable: true })); } },
    { open: function () { return !!K.el('bosPv'); }, close: function () { var b = K.el('pvX'); if (b) b.click(); else { var p = K.el('bosPv'); if (p) p.remove(); } } },
    { open: function () { var s = K.el('sheet'); return !!s && s.classList.contains('on'); },
      close: function () { try { close(); } catch (e) { var s = K.el('sheet'); if (s) s.classList.remove('on'); } } },
    { open: function () { return !!K.el('qam'); },
      close: function () { if (window.bosQaClose) window.bosQaClose(); } },
    { open: function () { var m = K.el('avm'); return !!m && !m.hidden; },
      close: function () { var m = K.el('avm'), b = K.el('avb'); if (m) m.hidden = true; if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); } } },
    { open: function () { return !!K.el('lyTip'); },
      close: function () { if (window.bosLayout) window.bosLayout.closeHelp(true); var h = K.el('lyHelp'); if (h) h.focus(); } },
    { open: function () { return !!document.querySelector('.ap-menu[open],details.ap-scope[open]') || window.matchMedia('(max-width:820px)').matches && !!document.querySelector('details.ap-filters[open]'); },
      close: function () { var f = window.matchMedia('(max-width:820px)').matches && document.querySelector('details.ap-filters[open]'); if (f) { f.open = false; return; } var o = document.querySelector('.ap-menu[open],details.ap-scope[open]'); if (o) { if (window.bosMotion && window.bosMotion.closeMenu) window.bosMotion.closeMenu(o); else o.open = false; var m = o.querySelector('summary'); if (m) m.focus(); } } },
    { open: function () { var s = K.el('side'); return phone() && !!s && s.classList.contains('on'); },
      close: function () { var s = K.el('side'); if (s) s.classList.remove('on'); } }
  ];
  function shellLayers() { try { return window.parent !== window ? window.parent.__bosLayers : null; } catch (e) { return null; } }
  function layerOpen() {
    var p = shellLayers();
    if (p && p.open()) return true;
    return layers.some(function (l) { try { return l.open(); } catch (e) { return false; } });
  }
  /* zamyka warstwę z wierzchu (najpierw powłoka, bo przykrywa aplikację); zwraca, czy coś zamknięto */
  function closeTopLayer() {
    var p = shellLayers();
    if (p && p.open()) return p.closeTop();
    for (var i = 0; i < layers.length; i++) {
      var l = layers[i], o = false;
      try { o = l.open(); } catch (e) { /* brak */ }
      if (o) { l.close(); return true; }
    }
    return false;
  }

  /* ---------- historia przeglądarki ---------- */
  /* ruch po historii zlecony przez nas; gdy przeglądarka nie ma dokąd iść, zdarzenie nie przyjdzie i po chwili odpuszczamy */
  function traverse(n, own) {
    waitPop = true; if (own) skip++;
    clearTimeout(waitT);
    waitT = setTimeout(function () { waitPop = false; skip = 0; later(0); }, 1000);
    try { history.go(n); } catch (x) { clearTimeout(waitT); waitPop = false; skip = 0; }
  }
  function mark(extra) { extra.run = RUN; return extra; }
  function begin(sg, sn) {
    var e = { id: nextId++, sig: sg, snap: sn };
    entries = [e]; idx = 0; guard = false;
    try { history.replaceState(mark({ bosNav: e.id }), ''); } catch (x) { /* brak historii */ }
  }
  function push(sg, sn) {
    var e = { id: nextId++, sig: sg, snap: sn };
    entries.length = idx + 1;               // nowa droga ucina „Dalej”
    entries.push(e);
    if (entries.length > LIMIT) entries.shift();
    idx = entries.length - 1;
    try { history.pushState(mark({ bosNav: e.id }), ''); } catch (x) { /* brak historii */ }
  }
  /* wraca do pierwszego wpisu przeglądarki i zaczyna stos od nowa (zmiana firmy, roli, wyjście do ekranu startowego) */
  function reset() {
    var n = (idx < 0 ? 0 : idx) + (guard ? 1 : 0);   // wpis ochronny też zdejmujemy
    entries = []; idx = -1; guard = false;
    if (n > 0) traverse(-n, true);
  }

  function check() {
    clearTimeout(timer);
    if (applying || waitPop) return;
    if (!appOpen()) {
      if (idx >= 0) { reset(); return; }
      /* ekrany startowe: okna nad nimi (kreator firmy, instrukcja) też zamyka „Cofnij” */
      var w = layerOpen();
      if (w && !guard) { guard = true; try { history.pushState(mark({ bosGuard: 0 }), ''); } catch (x) { guard = false; } }
      else if (!w && guard) { guard = false; traverse(-1, true); }
      return;
    }
    var k = key();
    if (idx >= 0 && k !== baseKey) { reset(); if (waitPop) return; }
    var want = layerOpen();
    if (guard && !want) { guard = false; traverse(-1, true); return; }
    if (idx < 0) { baseKey = k; begin(sig(), snap()); buttons(); return; }
    if (want) {
      if (idx === 0 && !guard) {           // nie ma wcześniejszego widoku: wpis ochronny (ucina „Dalej”, jak każda nowa droga)
        guard = true; entries.length = 1;
        try { history.pushState(mark({ bosGuard: entries[0].id }), ''); } catch (x) { guard = false; }
        buttons();
      }
      return;
    }
    var sg = sig(), cur = entries[idx];
    if (sg === cur.sig) { cur.snap = snap(); buttons(); return; }   // ten sam widok: zapamiętujemy filtry i przewinięcie
    push(sg, snap());
    buttons();
  }
  function later(ms) { clearTimeout(timer); timer = setTimeout(check, ms == null ? 30 : ms); }

  function restore(e) {
    applying = true;
    try {
      var s = e.snap || {};
      trackers.forEach(function (t) { if (s[t.name] !== undefined) { try { t.set(s[t.name]); } catch (x) { /* pomijamy */ } } });
      try { save(); } catch (x) { /* brak */ }
      renderApp();
      var m = mainEl(); if (m && typeof s.scroll === 'number') m.scrollTop = s.scroll;
    } finally { applying = false; }
    e.sig = sig();
    buttons();
  }

  window.addEventListener('popstate', function (ev) {
    if (skip > 0) { skip--; if (!skip) { clearTimeout(waitT); waitPop = false; later(0); } return; }
    clearTimeout(waitT); waitPop = false;
    var st = ev.state || {}, ours = st.run === RUN, k = -1;
    if (guard && idx < 0) { guard = false; closeTopLayer(); later(0); return; }   // okno nad ekranem startowym
    if (ours && st.bosNav) { for (var i = 0; i < entries.length; i++) if (entries[i].id === st.bosNav) k = i; }
    if (ours && st.bosGuard && guard && entries[idx] && entries[idx].id === st.bosGuard) return;
    if (k < 0) {
      /* wpis nie z tego stosu (sprzed odświeżenia, stary ochronny, obcięty limitem): idziemy dalej wstecz */
      if ((st.bosNav || st.bosGuard) && chain++ < LIMIT) traverse(-1, false);
      return;
    }
    chain = 0;
    var hadGuard = guard;
    guard = false;
    if (idx >= 0 && layerOpen()) {          // Cofnij przy otwartym oknie: zamykamy je i wracamy na bieżący widok
      closeTopLayer();
      if (k !== idx) traverse(idx - k, true); else later(0);
      return;
    }
    if (k === idx) { if (hadGuard) later(0); return; }
    window.bosNavDir = k < idx ? -1 : 1;   /* kierunek dla przejścia ekranu (pagefx.js) */
    idx = k;
    restore(entries[k]);
    later(0);
  });

  /* ---------- polecenia ---------- */
  function canBack() { return idx > 0; }
  function canForward() { return idx >= 0 && idx < entries.length - 1; }
  function back() {
    if (closeTopLayer()) return;
    if (canBack()) history.back();
  }
  function forward() {
    if (closeTopLayer()) return;
    if (canForward()) history.forward();
  }

  /* Esc: okno albo menu, a gdy nic nie jest otwarte, jeden widok wstecz (nie w polu tekstowym) */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (closeTopLayer()) { e.preventDefault(); return; }
    var t = e.target || {};
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
    if (!appOpen()) { var b = K.el('v28b'), s = K.el('start'); if (b && s && !s.classList.contains('off')) b.click(); return; }  // ekrany wyboru osoby: przycisk „Wstecz”
    back();
  });

  /* ---------- przyciski w pasku górnym ---------- */
  var css = document.createElement('style');
  css.textContent = '.bosnav{display:inline-flex;gap:4px;align-items:center}' +
    '.bosnav button{width:38px;height:38px;border-radius:10px;border:1px solid var(--line,#0002);background:transparent;color:var(--ink,#111);display:grid;place-items:center;cursor:pointer;padding:0}' +
    '.bosnav button:hover:not(:disabled){background:color-mix(in srgb,var(--ac,#0071e3) 10%,transparent)}' +
    '.bosnav button:disabled{opacity:.35;cursor:default;color:var(--mut,#888)}' +
    '.bosnav svg{width:18px;height:18px}';
  document.head.appendChild(css);
  var CH = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
  function buttons() {
    var host = document.querySelector('.main .top > div'); if (!host) return;
    var box = K.el('bosNav');
    if (!box) {
      box = document.createElement('div'); box.id = 'bosNav'; box.className = 'bosnav'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Historia widoków');
      box.innerHTML = '<button type="button" id="bosNavB" aria-label="Wstecz" title="Wstecz (Esc)">' + CH('M15 5l-7 7 7 7') + '</button>' +
        '<button type="button" id="bosNavF" aria-label="Dalej" title="Dalej">' + CH('M9 5l7 7-7 7') + '</button>';
      var mn = K.el('mn'); if (mn && mn.parentNode === host) host.insertBefore(box, mn.nextSibling); else host.insertBefore(box, host.firstChild);
      K.el('bosNavB').onclick = back; K.el('bosNavF').onclick = forward;
    }
    K.el('bosNavB').disabled = !canBack(); K.el('bosNavF').disabled = !canForward();
  }

  /* ---------- kiedy sprawdzać, czy widok się zmienił ---------- */
  var oR = renderApp;
  renderApp = function () { oR.apply(this, arguments); try { buttons(); if (!applying) check(); } catch (e) { console.error('nav', e); } };
  document.addEventListener('click', function () { later(40); }, true);
  document.addEventListener('change', function () { later(120); }, true);
  document.addEventListener('input', function () { later(400); }, true);
  document.addEventListener('scroll', function (e) {
    var t = e.target; if (!t || !t.classList || !t.classList.contains('main') || idx < 0 || applying) return;
    clearTimeout(scrollT); scrollT = setTimeout(function () { if (entries[idx] && !guard) entries[idx].snap.scroll = t.scrollTop; }, 200);
  }, true);
  var scrollT = 0;
  try {
    var mo = new MutationObserver(function () { later(60); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  } catch (e) { /* brak obserwatora */ }

  window.bosNav = {
    back: back, forward: forward, canBack: canBack, canForward: canForward, sync: function () { later(0); },
    track: track, closeTopLayer: closeTopLayer, state: function () { return { size: entries.length, index: idx, guard: guard, sigs: entries.map(function (e) { return e.sig; }) }; }
  };
  later(0);
})();
