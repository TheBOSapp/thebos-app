/* Wykresy na Pulpicie (gotówka na 90 dni, budżet i koszty budów) i karta budowy w widoku projektu.
   Jedyne miejsce, które je rysuje. Pulpit ustawia je przez dash.js (window.bosCharts.dash),
   widok projektu przez nakładkę na pw_dash. Tylko odczyt danych, nic nie jest zapisywane. */
(function () {
  'use strict';
  var K = window.bosK;
  if (!K) return;
  var DAYS = 90, WEEKS = 13;
  var zl = function (x) { return Math.round(x).toLocaleString('pl-PL',{useGrouping:'always'}) + ' zł'; };
  var short = function (x) {
    var a = Math.abs(x), s = x < 0 ? '−' : '';
    if (a >= 1e6) return s + (a / 1e6).toFixed(2).replace('.', ',') + ' mln zł';
    if (a >= 1e4) return s + Math.round(a / 1e3).toLocaleString('pl-PL',{useGrouping:'always'}) + ' tys. zł';
    return s + zl(a);
  };

  var css = document.createElement('style');
  css.textContent = [
    '.ch-wrap{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:14px;margin:16px 0}',
    '.ch-card{background:var(--sf,#fff);border-radius:16px;padding:16px;min-width:0;box-shadow:0 1px 3px rgba(0,0,0,.06)}',
    '.ch-card h3{margin:0 0 2px;font-size:16px}.ch-sub{color:var(--mut);font-size:12.5px;margin:0 0 10px}',
    '.ch-nums{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 8px;font-size:12.5px;color:var(--mut)}',
    '.ch-nums b{display:block;font-size:16px;color:var(--ink)}.ch-nums b.bad,.ch-bad{color:#d0342c!important}',
    '.ch-card svg{display:block;width:100%;height:auto}',
    '.ch-x{display:flex;justify-content:space-between;font-size:12px;color:var(--mut)}',
    '.ch-row{display:block;width:100%;text-align:left;background:none;border:0;padding:7px 0;color:var(--ink);font:inherit;cursor:pointer}',
    '.ch-row .t{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;margin-bottom:4px}',
    '.ch-row .t span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.ch-row .t span:last-child{white-space:nowrap;color:var(--mut);font-size:12.5px}',
    '.ch-bar{position:relative;height:8px;border-radius:5px;background:rgba(128,128,128,.2);overflow:hidden}',
    '.ch-bar i,.ch-bar s{position:absolute;left:0;top:0;bottom:0;border-radius:5px}',
    '.ch-bar i{background:var(--ac)}.ch-bar s{background:var(--ac);opacity:.35}.ch-bar.over i,.ch-bar.over s{background:#d0342c}',
    '.ch-leg{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;font-size:12px;color:var(--mut)}',
    '.ch-leg em{font-style:normal;display:inline-flex;align-items:center;gap:6px}',
    '.ch-leg em:before{content:"";width:12px;height:8px;border-radius:3px;background:var(--ac)}.ch-leg em.f:before{opacity:.35}'
  ].join('');
  document.head.appendChild(css);

  var plusDays = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  var paid = function (v) { return (v.part || []).reduce(function (s, x) { return s + (+x.amt || 0); }, 0); };

  /* saldo tydzień po tygodniu z niezapłaconych faktur według terminu płatności */
  function forecast() {
    var W = [], end = plusDays(TODAY, DAYS), late = 0, i;
    for (i = 0; i < WEEKS; i++) W.push({ in: 0, out: 0 });
    INV().forEach(function (v) {
      if (v.draft || v.st === 'opłacona' || /odrzuc|anulow/i.test(v.st || '')) return;
      var a = (+v.gross || 0) - paid(v), d = v.due || v.issue || TODAY, sale = v.type === 'sprzedażowa';
      if (!a || d > end) return;
      /* zaległość od klienta nie jest pewnym wpływem; własne zaległe płatności liczymy od razu */
      if (d < TODAY) { if (sale) { late += a; return; } d = TODAY; }
      var w = Math.min(WEEKS - 1, Math.floor((Date.parse(d) - Date.parse(TODAY)) / 6048e5));
      W[w][sale ? 'in' : 'out'] += a;
    });
    /* stan gotówki firmy jest w tys. zł, faktury w zł */
    var start = (+S.biz.cash || 0) * 1000, s = start, pts = [start], inn = 0, out = 0;
    W.forEach(function (w) { s += w.in - w.out; inn += w.in; out += w.out; pts.push(s); });
    return { start: start, pts: pts, in: inn, out: out, late: late, end: s, min: Math.min.apply(null, pts), W: W };
  }

  function line(f) {
    var w = 560, h = 150, top = 12, bot = 6, hi = Math.max.apply(null, f.pts.concat(0)), lo = Math.min(f.min, 0), span = hi - lo || 1;
    var x = function (i) { return 6 + i * (w - 12) / (f.pts.length - 1); }, y = function (v) { return top + (hi - v) * (h - top - bot) / span; };
    var d = f.pts.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join('');
    var col = f.min < 0 ? '#d0342c' : 'var(--ac)', m = f.pts.indexOf(f.min);
    var dots = f.pts.map(function (v, i) {
      var t = i ? 'do ' + K.date(plusDays(TODAY, i === WEEKS ? DAYS : i * 7)) : 'dziś';
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="9" fill="transparent"><title>' + t + ': ' + zl(v) + '</title></circle>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Saldo gotówki przez 90 dni: od ' + zl(f.start) + ' do ' + zl(f.end) + ', najniżej ' + zl(f.min) + '">' +
      '<line x1="6" x2="' + (w - 6) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" stroke="var(--mut)" stroke-opacity=".35" stroke-dasharray="3 4"/>' +
      '<path d="' + d + 'L' + x(WEEKS) + ' ' + y(0) + 'L' + x(0) + ' ' + y(0) + 'Z" fill="' + col + '" fill-opacity=".08"/>' +
      '<path pathLength="1" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<circle cx="' + x(m).toFixed(1) + '" cy="' + y(f.min).toFixed(1) + '" r="4" fill="' + col + '"/>' + dots + '</svg>' +
      '<div class="ch-x" aria-hidden="true"><span>dziś</span><span>za 45 dni</span><span>za 90 dni</span></div>';
  }

  function cashCard() {
    var f = forecast();
    var num = function (l, v, bad) { return '<span>' + l + '<b' + (bad ? ' class="bad"' : '') + '>' + v + '</b></span>'; };
    return '<section class="ch-card" aria-label="Gotówka na 90 dni"><h3>Gotówka: najbliższe 90 dni</h3>' +
      '<p class="ch-sub">Stan gotówki z danych firmy i niezapłacone faktury według terminów. Bez płac, podatków i kosztów bez faktury.</p>' +
      '<div class="ch-nums">' + num('Dziś', short(f.start)) + num('Wpływy', short(f.in)) + num('Płatności', short(f.out)) +
      num('Najniżej', short(f.min), f.min < 0) + num('Za 90 dni', short(f.end), f.end < 0) + '</div>' + line(f) +
      (f.late > 0 ? '<p class="ch-sub" style="margin:8px 0 0">Zaległości klientów ' + short(f.late) + ' nie są wliczone.</p>' : '') + '</section>';
  }

  function money(p) { try { return KPIX._bm(p); } catch (e) { return null; } }
  function bar(m) {
    var top = Math.max(m.appr, m.eac, m.act) || 1, pc = function (v) { return Math.max(0, Math.min(100, v / top * 100)).toFixed(1) + '%'; };
    return '<div class="ch-bar' + (m.eac > m.appr ? ' over' : '') + '" aria-hidden="true"><s style="width:' + pc(m.eac) + '"></s><i style="width:' + pc(m.act) + '"></i></div>';
  }
  var LEG = '<div class="ch-leg"><em>Poniesiony koszt</em><em class="f">Prognoza na koniec</em></div>';

  function budgetCard() {
    var R = [];
    PR().forEach(function (p, i) {
      if (p.type !== 'Budowlany' || !(+p.bud > 0)) return;
      var m = money(p); if (m && m.appr > 0) R.push({ i: i, p: p, m: m });
    });
    if (!R.length) return '';
    R.sort(function (a, b) { return b.m.eac / b.m.appr - a.m.eac / a.m.appr; });
    return '<section class="ch-card" aria-label="Budżet i koszty budów"><h3>Budżet i koszty budów</h3>' +
      '<p class="ch-sub">' + (R.length > 5 ? 'Pięć budów najbliżej przekroczenia budżetu.' : 'Od najbliższej przekroczenia budżetu.') + '</p>' +
      R.slice(0, 5).map(function (r) {
        var over = r.m.eac - r.m.appr;
        return '<button type="button" class="ch-row" data-chp="' + r.i + '"><span class="t"><span>' + esc(r.p.name) + '</span><span>' +
          (over > 0 ? '<span class="ch-bad">ponad o ' + short(over) + '</span>' : short(r.m.act) + ' z ' + short(r.m.appr)) + '</span></span>' + bar(r.m) + '</button>';
      }).join('') + LEG + '</section>';
  }

  function openProject(i) {
    /* rola bez dostępu do podglądu projektu trafia do Rentowności budów zamiast na „Brak dostępu” */
    var ok = K.can('prj');
    try { if (ok && v8lv('prj', 'Pulpit') === 'none') ok = false; } catch (e) {}
    if (!ok) { K.go('rnt'); return; }
    K.go('prj');
    PV.p = i; PV.tab = 'Pulpit'; v6.open = true; projects();
  }

  function dash(v) {
    var html = '';
    try { if (!S.pv && K.can('fin')) html += cashCard(); if (!S.pv && K.can('rnt')) html += budgetCard(); } catch (e) { console.error('wykresy', e); }
    var d = v.querySelector('#dwk');
    if (!html) { if (d) d.remove(); return null; }
    if (!d) { d = document.createElement('div'); d.id = 'dwk'; d.className = 'ch-wrap'; }
    if (d.__html !== html) {
      d.__html = html; d.innerHTML = html;
      [].forEach.call(d.querySelectorAll('[data-chp]'), function (b) { b.onclick = function () { openProject(+b.dataset.chp); }; });
    }
    return d;
  }

  /* karta budowy: pieniądze, usterki i faktury projektu w jednym miejscu, z przejściem do szczegółów */
  function siteCard(p, el) {
    if (p.type !== 'Budowlany' || (window.__PW && window.__PW.PW.scope !== 'all') || el.querySelector('.ch-wrap')) return;
    var kpis = el.querySelector('.kpis'); if (!kpis) return;
    var mayMoney = K.can('rnt') || K.can('fin') || S.role === 'Kierownik projektu';
    var html = '';
    var m = mayMoney && +p.bud > 0 ? money(p) : null;
    if (m) {
      var num = function (l, v, bad) { return '<span>' + l + '<b' + (bad ? ' class="bad"' : '') + '>' + v + '</b></span>'; };
      html += '<section class="ch-card" aria-label="Budżet i koszty"><h3>Budżet i koszty</h3><div class="ch-nums">' + num(m.chB ? 'Budżet ze zmianami' : 'Budżet', short(m.appr)) + num('Poniesiony', short(m.act)) +
        num('Zamówione', short(m.com)) + num('Prognoza', short(m.eac), m.eac > m.appr) + '</div>' + bar(m) + LEG +
        '<div class="row" style="margin:10px 0 0"><button type="button" class="btn g sm" data-chm="fin">Finanse budowy</button></div></section>';
    }
    var open = (p.defects || []).filter(function (x) { return x.st !== 'Usunięta'; });
    var late = open.filter(function (x) { return x.due && x.due < TODAY; }).length;
    var inv = K.can('inv') ? INV().filter(function (v) { return !v.draft && p.id && v.projectId === p.id && v.type === 'zakupowa'; }) : null;
    var due = inv ? inv.filter(function (v) { return v.st !== 'opłacona'; }).reduce(function (s, v) { return s + (+v.gross || 0) - paid(v); }, 0) : 0;
    html += '<section class="ch-card" aria-label="Usterki i dokumenty"><h3>Na budowie</h3><div class="ch-nums"><span>Otwarte usterki<b>' + open.length + '</b></span>' +
      '<span>Po terminie<b' + (late ? ' class="bad"' : '') + '>' + late + '</b></span>' +
      (inv ? '<span>Faktury zakupu<b>' + inv.length + '</b></span><span>Do zapłaty<b>' + short(due) + '</b></span>' : '') + '</div>' +
      '<div class="row" style="margin:10px 0 0;flex-wrap:wrap">' + [['ust', 'Usterki i odbiory'], ['bud', 'Dziennik budowy'], ['dok', 'Dokumenty i pliki']].filter(function (t) { return !(p.pwOff || []).includes(t[0]); })
        .map(function (t) { return '<button type="button" class="btn g sm" data-chm="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div></section>';
    var d = document.createElement('div'); d.className = 'ch-wrap'; d.innerHTML = html;
    var after = el.querySelectorAll('.kpis'); after[after.length - 1].insertAdjacentElement('afterend', d);
    [].forEach.call(d.querySelectorAll('[data-chm]'), function (b) { b.onclick = function () { window.__PW.PW.mod = b.dataset.chm; projects(); }; });
  }

  if (typeof pw_dash === 'function') {
    var base = pw_dash;
    pw_dash = function (p, el) { base(p, el); try { siteCard(p, el); } catch (e) { console.error('karta budowy', e); } };
  }

  window.bosCharts = { dash: dash, forecast: forecast };
})();
