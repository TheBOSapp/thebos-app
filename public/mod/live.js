/* Zmiany od innych osób pojawiają się na żywo, bez przeładowania. Aplikacja nadrzędna (src/lib/useCloudSession.ts)
   pyta idle(), a po zapisaniu nowych danych wywołuje apply(). */
(function () {
  var K = window.bosK, last = Date.now();
  ['pointerdown', 'keydown', 'input', 'change', 'touchstart', 'wheel'].forEach(function (t) {
    document.addEventListener(t, function () { last = Date.now(); }, true);
  });
  function busy() {
    var a = document.activeElement, sheet = document.getElementById('sheet');
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a && a.isContentEditable) return true;
    if (sheet && sheet.classList.contains('on')) return true;
    return !!document.querySelector('.modal.on,.dlg.on,#bosDlg');
  }
  var css = document.createElement('style');
  css.textContent = '@keyframes bosIn{from{opacity:.0;transform:translateY(6px)}to{opacity:1;transform:none}}' +
    '@keyframes bosGlow{0%{box-shadow:0 0 0 0 rgba(0,113,227,.55);background-color:rgba(0,113,227,.14)}100%{box-shadow:0 0 0 14px rgba(0,113,227,0);background-color:transparent}}' +
    '.bos-new{animation:bosIn .35s ease-out,bosGlow 1.6s ease-out}' +
    'tr.bos-new{animation:bosGlow 1.6s ease-out}' +
    '#bosLiveT{position:fixed;left:50%;top:14px;transform:translate(-50%,-20px);opacity:0;z-index:90;padding:8px 16px;border-radius:999px;background:var(--sf,#fff);color:var(--ink,#111);border:1px solid var(--line,#ccc);box-shadow:0 6px 24px #0003;font-size:13px;transition:all .35s;pointer-events:none}' +
    '#bosLiveT.on{opacity:1;transform:translate(-50%,0)}' +
    '@media (prefers-reduced-motion:reduce){.bos-new,tr.bos-new{animation:none;outline:2px solid rgba(0,113,227,.6)}#bosLiveT{transition:none}}';
  document.head.appendChild(css);
  var SEL = '#view tr, #view .tk, #view .card, #view .bos-line, #view .chart, #view .kpi, #view .dis, #view li';
  function texts() {
    var m = Object.create(null);
    document.querySelectorAll(SEL).forEach(function (e) { var t = (e.innerText || '').trim(); if (t) m[t] = (m[t] || 0) + 1; });
    return m;
  }
  function tip(text) {
    var t = document.getElementById('bosLiveT');
    if (!t) { t = document.createElement('div'); t.id = 'bosLiveT'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text; t.classList.add('on');
    clearTimeout(tip.h); tip.h = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  /* ---- konflikty: to samo pole zmienione naraz przez dwie osoby ---- */
  var LAB = { due: 'Termin płatności', gross: 'Brutto', net: 'Netto', vat: 'VAT', party: 'Kontrahent', nip: 'NIP', id: 'Numer', issue: 'Data wystawienia', sale: 'Data sprzedaży', st: 'Status', name: 'Nazwa', note: 'Notatka', cat: 'Kategoria', rate: 'Stawka VAT', baddr: 'Adres', bank: 'Rachunek', ksef: 'Numer KSeF', pct: 'Procent', until: 'Do dnia', acc: 'Odbiór', draft: 'Robocza' };
  var COLL = { inv: 'Faktura', pr: 'Projekt', wr: 'Gwarancja', eq: 'Sprzęt', crew: 'Pracownik' };
  function confList() {
    try { return JSON.parse(localStorage.getItem('bosconf') || '[]').map(function (c) { return c.path && c.path[0] === 'biz' ? Object.assign({}, c, { path: c.path.slice(1), full: c.path }) : c; }).filter(function (c) { return Date.now() - Date.parse(c.at) < 864e5 && String(c.doc || '').indexOf(String(S.id)) >= 0 && c.path && c.path.length; }); } catch (e) { return []; }
  }
  function drop(list) {
    try { var all = JSON.parse(localStorage.getItem('bosconf') || '[]'); localStorage.setItem('bosconf', JSON.stringify(all.filter(function (a) { return !list.some(function (c) { return c.doc === a.doc && (c.full || c.path).join('\u0001') === a.path.join('\u0001'); }); }))); } catch (e) {}
  }
  function walk(path, make) {
    var cur = S.biz;
    for (var i = 0; i < path.length - 1; i++) {
      var seg = path[i];
      if (seg.charAt(0) === '#') { var id = seg.slice(1); cur = Array.isArray(cur) ? cur.filter(function (x) { return x && String(x.id) === id; })[0] : null; }
      else cur = cur && cur[seg];
      if (!cur) return null;
    }
    return cur;
  }
  function entity(path) {
    var id = path.filter(function (x) { return x.charAt(0) === '#'; })[0];
    return (COLL[path[0]] || 'Dane') + (id ? ' ' + id.slice(1) : '');
  }
  var fmt = function (v) { return v === '' || v == null ? '(puste)' : typeof v === 'boolean' ? (v ? 'tak' : 'nie') : String(v); };
  function conflicts() {
    if (!K.ready() || !S.biz) return;
    var L = confList().filter(function (c) { var o = walk(c.path); return o && String(o[c.path[c.path.length - 1]]) !== String(c.remote); }), box = document.getElementById('bosCf');
    if (!L.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.id = 'bosCf'; box.className = 'bos-note'; box.setAttribute('role', 'alert'); box.style.cssText = 'position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:88;width:min(560px,94vw);max-height:60vh;overflow:auto;box-shadow:0 8px 30px #0004'; document.body.appendChild(box); }
    box.innerHTML = '<b>Ktoś zmienił to samo w tym samym momencie</b><div style="font-size:13px;margin:4px 0 8px">Zostały Twoje wartości. Wybierz, co zostaje.</div>' + L.slice(0, 6).map(function (c, i) {
      var f = c.path[c.path.length - 1];
      return '<div class="bos-line" style="align-items:flex-start;gap:10px;border-top:1px solid var(--line);padding:8px 0"><span style="font-size:13px"><b>' + esc(entity(c.path)) + '</b>, ' + esc(LAB[f] || f) + '<br>Twoje: <b>' + esc(fmt(c.local)) + '</b><br>Drugiej osoby: <b>' + esc(fmt(c.remote)) + '</b></span><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button type="button" class="btn g sm" data-cf="keep:' + i + '">Zostaw moje</button><button type="button" class="btn sm" data-cf="take:' + i + '">Użyj ich</button></span></div>';
    }).join('') + (L.length > 6 ? '<div style="font-size:12px;color:var(--mut)">i ' + (L.length - 6) + ' więcej</div>' : '') + '<div class="row" style="margin-top:8px"><button type="button" class="btn g sm" data-cf="all">Zostaw wszystkie moje</button></div>';
    box.querySelectorAll('[data-cf]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.cf;
        if (k === 'all') { drop(L); conflicts(); return; }
        var p = k.split(':'), c = L[+p[1]];
        if (p[0] === 'take') { var o = walk(c.path); if (o) { var key = c.path[c.path.length - 1], old = o[key]; o[key] = typeof old === 'number' ? +c.remote : c.remote; save(); renderApp(); } }
        drop([c]); conflicts();
      };
    });
  }
  K.watch(function () { if (K.ready() && !document.getElementById('bosCf') && confList().length) conflicts(); });

  window.bosLive = {
    idle: function () { return Date.now() - last > 2500 && !busy(); },
    apply: function () {
      if (!K.ready() || !S.biz) return false;
      var n; try { n = JSON.parse(localStorage.getItem('awbos1')); } catch (e) { return false; }
      if (!n || !n.biz || String(n.id) !== String(S.id)) return false;
      var before = texts(), y = (document.getElementById('view') || {}).scrollTop;
      S.biz = n.biz;
      try { if (typeof pnorm === 'function' && typeof PR === 'function') PR().forEach(pnorm); } catch (e) {}
      renderApp();
      var v = document.getElementById('view'); if (v && y) v.scrollTop = y;
      var seen = Object.create(null), added = 0;
      document.querySelectorAll(SEL).forEach(function (e) {
        var t = (e.innerText || '').trim(); if (!t) return;
        seen[t] = (seen[t] || 0) + 1;
        if (seen[t] > (before[t] || 0)) { e.classList.add('bos-new'); added++; setTimeout(function () { e.classList.remove('bos-new'); }, 1800); }
      });
      conflicts();
      tip(added ? 'Nowe dane od innych osób: ' + added : 'Dane zaktualizowane przez inną osobę');
      return true;
    }
  };
})();
