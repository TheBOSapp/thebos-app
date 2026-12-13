/* Panele w stylu Faktur: kafelki KPI (Projekty, HR, Magazyn), zwijany samouczek,
   wskazówka przewijania szerokich tabel i zapasowy układ tabel bez nagłówka na telefonie.
   Tylko wygląd i podsumowania z danych widocznych w aplikacji; nic nie jest zmieniane ani wysyłane. */
(function () {
  'use strict';
  var css = document.createElement('style'); css.id = 'bosPanels';
  css.textContent = [
    /* samouczek: jedna linia, reszta po dotknięciu tytułu */
    'html body #tut.ap-tut{padding:10px 14px!important;align-items:center}',
    'html body #tut.ap-tut>span>b{cursor:pointer;display:inline-flex;align-items:center;gap:6px;min-height:28px}',
    'html body #tut.ap-tut>span>b::after{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-left:4px;transition:transform .18s;opacity:.55}',
    'html body #tut.ap-tut.open>span>b::after{transform:rotate(-135deg)}',
    '#tut .ap-more{display:none;margin-top:6px}#tut.open .ap-more{display:block}',
    '@media(prefers-reduced-motion:reduce){#tut.ap-tut>span>b::after{transition:none}}',
    /* szerokie tabele: kompaktowe komórki, nagłówki mogą się łamać, delikatny cień krawędzi */
    'html body table.tb:not(.rc) th,html body table.tb:not(.rc) td{padding:8px 10px}',
    'html body table.tb th{white-space:normal;vertical-align:bottom}',
    'html body .chart:has(>table.tb){overflow-x:auto;-webkit-overflow-scrolling:touch}',
    'html body .chart.ap-scroll:has(>table.tb){-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 28px),transparent)}',
    'html body .chart.ap-scroll.ap-end:has(>table.tb){-webkit-mask-image:none;mask-image:none}',
    '@media(max-width:560px){html body #view .kpis{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}html body #view .kpis .kpi{padding:14px!important}}',
    /* tabele bez nagłówka (np. klucz–wartość) nie rozpychają strony na telefonie */
    '@media(max-width:820px){html body table.tb:not(.rc){display:block;max-width:100%;overflow-x:auto}html body table.tb:not(.rc) td{white-space:normal;word-break:break-word}}'
  ].join('\n');
  document.head.appendChild(css);

  function pl(n, f) { var a = Math.abs(n), m10 = a % 10, m100 = a % 100; return n + ' ' + (a === 1 ? f[0] : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? f[1] : f[2])); }
  function zl(n) { return (Math.round(n) || 0).toLocaleString('pl-PL', { maximumFractionDigits: 0 }) + ' zł'; }
  function tile(a, b, c, cls) { return '<div class="kpi"><span>' + a + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + b + '</b><em>' + (c || '') + '</em></div>'; }

  /* ---- dane do kafelków (ten sam widok danych co panel) ---- */
  var BUILD = {
    prj: function () {
      var P = typeof PR === 'function' ? PR() : [];
      var tasks = 0, open = 0, risks = 0, bud = 0;
      P.forEach(function (p) {
        (p.tasks || []).forEach(function (t) { tasks++; if (t.st !== 'Gotowe') open++; });
        risks += (p.risks || []).length; bud += +p.bud || 0;
      });
      return tile('Projekty', String(P.length), pl(tasks, ['zadanie', 'zadania', 'zadań']) + ' łącznie') +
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
    if (old) { if (old.getAttribute('data-p') === S.panel) return; old.remove(); }
    if (v.querySelector('.kpis:not(.ap-kpis2)')) return;
    var k = document.createElement('div'); k.className = 'kpis ap-kpis ap-kpis2'; k.setAttribute('data-p', S.panel); k.innerHTML = f();
    var tut = v.querySelector('#tut');
    if (tut) tut.insertAdjacentElement('afterend', k); else v.insertBefore(k, v.firstChild);
  }

  function tutorial() {
    var t = document.getElementById('tut'); if (!t || t.classList.contains('ap-tut')) return;
    var sp = t.querySelector(':scope>span'); if (!sp) return;
    var b = sp.querySelector('b'), br = sp.querySelector('br'); if (!b || !br) return;
    var more = document.createElement('div'); more.className = 'ap-more';
    var n = br.nextSibling; while (n) { var nx = n.nextSibling; more.appendChild(n); n = nx; }
    br.remove(); sp.appendChild(more);
    t.classList.add('ap-tut'); b.setAttribute('role', 'button'); b.tabIndex = 0; b.setAttribute('aria-expanded', 'false');
    var tg = function () { var o = t.classList.toggle('open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); };
    b.addEventListener('click', tg);
    b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } });
  }

  function scrollHints() {
    document.querySelectorAll('#view .chart').forEach(function (c) {
      if (!c.querySelector(':scope>table.tb')) return;
      var ov = c.scrollWidth > c.clientWidth + 2;
      c.classList.toggle('ap-scroll', ov);
      c.classList.toggle('ap-end', c.scrollLeft + c.clientWidth >= c.scrollWidth - 4);
      if (!c.__apS) { c.__apS = 1; c.addEventListener('scroll', function () { c.classList.toggle('ap-end', c.scrollLeft + c.clientWidth >= c.scrollWidth - 4); }, { passive: true }); }
    });
  }

  var busy = 0;
  function run() { busy = 0; try { kpis(); tutorial(); scrollHints(); } catch (e) { console.error('panels', e); } }
  var v0 = document.getElementById('view') || document.body;
  new MutationObserver(function (ms) {
    if (busy) return;
    for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.addedNodes.length) { busy = setTimeout(run, 140); return; } }
  }).observe(v0, { childList: true, subtree: true });
  window.addEventListener('resize', function () { clearTimeout(busy); busy = setTimeout(run, 140); });
})();
