/* Panele w stylu Faktur: kafelki KPI (Projekty, HR, Magazyn). Układ tabel: mod/fit.js, miejsce na ekranie: mod/layout.js.
   Tylko wygląd i podsumowania z danych widocznych w aplikacji; nic nie jest zmieniane ani wysyłane. */
(function () {
  'use strict';
  var css = document.createElement('style'); css.id = 'bosPanels';
  css.textContent = [
    '@media(max-width:560px){html body #view .kpis{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}html body #view .kpis .kpi{padding:14px!important}}'
  ].join('\n');
  document.head.appendChild(css);

  function pl(n, f) { var a = Math.abs(n), m10 = a % 10, m100 = a % 100; return n + ' ' + (a === 1 ? f[0] : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? f[1] : f[2])); }
  function zl(n) { return (Math.round(n) || 0).toLocaleString('pl-PL', {useGrouping:'always', maximumFractionDigits: 0 }) + ' zł'; }
  function tile(a, b, c, cls) { return '<div class="kpi"><span>' + a + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + b + '</b><em>' + (c || '') + '</em></div>'; }

  /* ---- dane do kafelków (ten sam widok danych co panel) ---- */
  var BUILD = {
    prj: function () {
      var P = typeof PR === 'function' ? PR() : [];
      var tasks = 0, open = 0, risks = 0, bud = 0;
      P.forEach(function (p) {
        (p.tasks || []).forEach(function (t) { tasks++; if (t.st !== 'Gotowe') open++; });
        risks += (p.risks || []).length; bud += typeof pBud === 'function' ? pBud(p) : +p.bud || 0;
      });
      var subp = P.filter(function (p) { return p.par && P.some(function (x) { return x.id === p.par; }); }).length;
      return tile('Projekty', String(P.length - subp), (subp ? '+ ' + pl(subp, ['podprojekt', 'podprojekty', 'podprojektów']) + ' · ' : '') + pl(tasks, ['zadanie', 'zadania', 'zadań'])) +
        tile('Otwarte zadania', String(open), tasks ? Math.round(100 * (tasks - open) / tasks) + '% ukończone' : '') +
        tile('Budżet łączny', zl(bud), 'koszty planowane') +
        tile('Ryzyka', String(risks), risks ? 'do monitorowania' : 'brak zgłoszonych', risks ? 'warn' : '');
    },
    hr: function () {
      var P = typeof PP === 'function' ? PP() : [];
      var dep = {}, ex = 0, eq = 0;
      P.forEach(function (p) { dep[p.dept || '—'] = 1; ex += +p.exp || 0; eq += (p.eq || []).length; });
      var lv = Array.isArray(S.biz.lv) ? S.biz.lv.length : 0;
      return tile('Pracownicy', String(P.length), 'w aplikacji') +
        tile('Działy', String(Object.keys(dep).length), '') +
        tile('Średnie doświadczenie', P.length ? (ex / P.length).toFixed(1).replace('.', ',') + ' lat' : '—', '') +
        tile('Wnioski urlopowe', String(lv), 'w rejestrze');
    },
    wh: function () {
      var I = typeof IT === 'function' ? IT() : [];
      var low = I.filter(function (x) { return x.qty < x.min; }).length;
      var val = I.reduce(function (z, x) { return z + (+x.qty || 0) * (+x.price || 0); }, 0);
      var W = Array.isArray(S.biz.wh) ? S.biz.wh.length : 0;
      return tile('Pozycje w magazynie', String(I.length), pl(W, ['magazyn', 'magazyny', 'magazynów'])) +
        tile('Wartość zapasów', zl(val), 'ceny jednostkowe × ilość') +
        tile('Poniżej minimum', String(low), low ? 'do uzupełnienia' : 'stany w normie', low ? 'bad' : '') +
        tile('Ruchy magazynowe', String(Array.isArray(S.biz.wlog) ? S.biz.wlog.length : 0), 'w dzienniku');
    }
  };

  function kpis() {
    var v = document.getElementById('view'), f = typeof S !== 'undefined' && BUILD[S.panel];
    if (!v || !f || !S.biz || S.setup) return;
    var old = v.querySelector('.ap-kpis2');
    /* podsumowanie listy projektów nie należy do widoku jednego projektu */
    if (v.querySelector('.pwhd,.pwnav,.pwbk,.pjhead')) { if (old) old.remove(); return; }
    if (old) { if (old.getAttribute('data-p') === S.panel) return; old.remove(); }
    if (v.querySelector('.kpis:not(.ap-kpis2)')) return;
    var k = document.createElement('div'); k.className = 'kpis ap-kpis ap-kpis2'; k.setAttribute('data-p', S.panel); k.innerHTML = f();
    var top = v.querySelector(':scope>.ly-act') || v.querySelector(':scope>.ly-tabs');
    if (top) top.insertAdjacentElement('afterend', k); else v.insertBefore(k, v.firstChild);
  }

  /* uruchamiane przez mod/layout.js w tej samej klatce co układ ekranu */
  window.bosPanels = { run: kpis };
})();
