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
      tip(added ? 'Nowe dane od innych osób: ' + added : 'Dane zaktualizowane przez inną osobę');
      return true;
    }
  };
})();
