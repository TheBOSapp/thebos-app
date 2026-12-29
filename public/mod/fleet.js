/* Samochody (Biznes › Operacje, moduł ph_op1): pojazdy firmowe, kierowca, przebieg, terminy (OC, AC, przegląd, serwis) i koszty.
   Dane: S.biz.veh = [{id, plate, make, model, year, vin, fuel, own, who (id osoby) | whoN, odo, odoD, oc, ac, insr, insp, svcD, svcK,
   st, note, log:[{d,w,x}], cost:[{id,d,t,a,km,n}]}]. Nic nie jest wysyłane automatycznie. Alert na czerwonym znaczku: terminy w 30 dni lub po terminie. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;
  var ID = 'ph_op1';
  var ST = ['W użyciu', 'Serwis', 'Zapas', 'Sprzedany'];
  var FUEL = ['Diesel', 'Benzyna', 'LPG', 'Hybryda', 'Elektryczny'];
  var OWN = ['Własny', 'Leasing', 'Wynajem długoterminowy'];
  var CT = ['Paliwo', 'Serwis i naprawy', 'Opony', 'Ubezpieczenie', 'Opłaty i autostrady', 'Mandaty', 'Inne'];
  var F = { q: '', st: '' };
  var list = function () { return S.biz.veh = S.biz.veh || []; };
  var people = function () { try { return PP() || []; } catch (e) { return []; } };
  var pName = function (id) { var p = people().filter(function (x) { return x.id === id; })[0]; return p ? p.n : ''; };
  var driver = function (v) { return v.who ? (pName(v.who) || v.whoN || 'Osoba usunięta z zespołu') : (v.whoN || ''); };
  var canEdit = function () { return !S.pv && ['Administrator', 'Prezes', 'Kierownik projektu'].indexOf(S.role) >= 0; };
  var me = function () { try { return (typeof window.me === 'function' && window.me() && window.me().n) || S.role; } catch (e) { return S.role; } };
  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var plateKey = function (p) { return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var plateFmt = function (p) { return String(p || '').toUpperCase().replace(/\s+/g, ' ').trim(); };
  var days = function (d) { return d ? Math.round((new Date(d + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5) : null; };
  var fd = function (d) { return d ? d.split('-').reverse().join('.') : ''; };
  var km = function (n) { return (+n || 0).toLocaleString('pl-PL',{useGrouping:'always'}) + ' km'; };
  var zl = function (n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('pl-PL', {useGrouping:'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł'; };
  var find = function (id) { return list().filter(function (x) { return x.id === id; })[0]; };
  var audit = function (a, o) { K.audit('Zmiana', 'Samochody: ' + a, o); };
  var log = function (v, x) { v.log = v.log || []; v.log.unshift({ d: TODAY, w: me(), x: x }); if (v.log.length > 80) v.log.length = 80; };

  /* terminy pojazdu: [etykieta, data, klasa] */
  function dl(v) {
    var out = [];
    [['OC', v.oc], ['AC', v.ac], ['Przegląd', v.insp], ['Serwis', v.svcD]].forEach(function (p) {
      if (!p[1]) return; var d = days(p[1]);
      out.push([p[0], p[1], d < 0 ? 'bad' : d <= 30 ? 'warn' : 'ok', d]);
    });
    if (v.svcK && v.odo && +v.svcK - +v.odo <= 1000) out.push(['Serwis (przebieg)', '', +v.svcK - +v.odo < 0 ? 'bad' : 'warn', +v.svcK - +v.odo]);
    return out;
  }
  var active = function (v) { return v.st !== 'Sprzedany'; };
  var urgent = function (v) { return active(v) ? dl(v).filter(function (x) { return x[2] !== 'ok'; }) : []; };
  var costIn = function (v, p) { return (v.cost || []).filter(function (c) { return String(c.d || '').indexOf(p) === 0; }).reduce(function (s, c) { return s + (+c.a || 0); }, 0); };

  var css = document.createElement('style');
  css.textContent = '.fl-g{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));margin:10px 0}' +
    '.fl-c{padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--card,var(--sf,#fff));min-width:0}' +
    '.fl-p{display:inline-block;font:700 17px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:1px;border:2px solid var(--ink);border-radius:8px;padding:6px 10px}' +
    '.fl-t{font-weight:600;margin-top:8px;overflow-wrap:anywhere}.fl-m{font-size:13px;color:var(--mut);margin-top:3px;line-height:1.4}' +
    '.fl-d{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.fl-d span{font-size:12px;font-weight:600;padding:2px 9px;border-radius:99px;border:1px solid var(--line)}' +
    '.fl-d .ok{color:var(--ok);border-color:currentColor}.fl-d .warn{color:var(--warn);border-color:currentColor}.fl-d .bad{color:var(--bad);border-color:currentColor}' +
    '.fl-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.fl-ac .btn{min-height:40px}@media(pointer:coarse){.fl-ac .btn{min-height:44px}}' +
    '.kpis.fl-k{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.fl-k .kpi{min-width:0}';
  document.head.appendChild(css);

  function rows() {
    var q = norm(F.q);
    return list().filter(function (v) {
      if (F.st && v.st !== F.st) return false;
      if (!q) return true;
      return norm([v.plate, v.make, v.model, driver(v), v.vin, v.note].join(' ')).indexOf(q) >= 0 || (plateKey(F.q) && plateKey(v.plate).indexOf(plateKey(F.q)) >= 0);
    }).sort(function (a, b) { return (active(b) ? 1 : 0) - (active(a) ? 1 : 0) || norm(a.plate).localeCompare(norm(b.plate)); });
  }
  function exportIt() {
    var L = rows();
    var t = [['Numer rejestracyjny', 'Pojazd', 'Rok', 'Kierowca', 'Status', 'Przebieg (km)', 'OC do', 'AC do', 'Przegląd do', 'Serwis do', 'Własność', 'Koszty w roku (zł)']].concat(L.map(function (v) {
      return [v.plate, [v.make, v.model].filter(Boolean).join(' '), v.year || '', driver(v) || '—', v.st, v.odo || '', v.oc || '', v.ac || '', v.insp || '', v.svcD || '', v.own || '', Math.round(costIn(v, TODAY.slice(0, 4)) * 100) / 100];
    }));
    exportDoc({ title: 'Samochody - ' + TODAY, blocks: [{ h: 'Pojazdy firmowe' }, { p: (S.biz.name || '') + ', ' + TODAY + '. Pojazdów: ' + L.length + '.' }, { t: t }] });
  }

  /* ---- Koszty wszystkich pojazdów: filtr wg rodzaju / pojazdu / okresu, podsumowanie i eksport (zgłoszenie IT-003) ---- */
  var VM = 'veh';
  var C = { t: '', v: '', p: 'all', d1: '', d2: '' };
  function segHtml() {
    return '<div class="row" data-keep style="margin:0 0 12px" role="group" aria-label="Widok">' +
      '<button type="button" class="btn sm ' + (VM === 'veh' ? '' : 'g') + '" data-flv="veh" aria-pressed="' + (VM === 'veh') + '">Pojazdy</button>' +
      '<button type="button" class="btn sm ' + (VM === 'cost' ? '' : 'g') + '" data-flv="cost" aria-pressed="' + (VM === 'cost') + '">Koszty</button></div>';
  }
  function bindSeg(v) {
    v.querySelectorAll('[data-flv]').forEach(function (b) { b.onclick = function () { VM = b.dataset.flv; view(v); }; });
  }
  function period() {
    var y = TODAY.slice(0, 4), m = TODAY.slice(0, 7);
    if (C.p === 'month') return [m + '-01', m + '-31'];
    if (C.p === 'prev') { var d = new Date(TODAY + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() - 1); var pm = d.toISOString().slice(0, 7); return [pm + '-01', pm + '-31']; }
    if (C.p === 'year') return [y + '-01-01', y + '-12-31'];
    if (C.p === 'custom') return [C.d1, C.d2];
    return ['', ''];
  }
  function costRows() {
    var pr = period(), out = [];
    list().forEach(function (v) { (v.cost || []).forEach(function (c) { out.push({ v: v, c: c }); }); });
    return out.filter(function (o) {
      return (!C.t || o.c.t === C.t) && (!C.v || o.v.id === C.v) && (!pr[0] || String(o.c.d) >= pr[0]) && (!pr[1] || String(o.c.d) <= pr[1]);
    }).sort(function (a, b) { return a.c.d < b.c.d ? 1 : a.c.d > b.c.d ? -1 : 0; });
  }
  function byType(R) {
    var m = {}; R.forEach(function (o) { var k = o.c.t || 'Inne'; m[k] = m[k] || { n: 0, s: 0 }; m[k].n++; m[k].s += +o.c.a || 0; });
    return Object.keys(m).map(function (k) { return { t: k, n: m[k].n, s: m[k].s }; }).sort(function (a, b) { return b.s - a.s; });
  }
  function filterText() {
    var pr = period(), pl = { all: 'cały okres', month: 'bieżący miesiąc', prev: 'poprzedni miesiąc', year: 'bieżący rok', custom: (pr[0] ? 'od ' + fd(pr[0]) : '') + (pr[1] ? ' do ' + fd(pr[1]) : '') || 'własny okres' }[C.p];
    var vv = C.v ? (find(C.v) || {}).plate : '';
    return 'Rodzaj: ' + (C.t || 'wszystkie') + '. Pojazd: ' + (vv || 'wszystkie') + '. Okres: ' + pl + '.';
  }
  function exportCosts() {
    var R = costRows(), sum = R.reduce(function (s, o) { return s + (+o.c.a || 0); }, 0), T = byType(R);
    var t = [['Data', 'Pojazd', 'Rodzaj', 'Kwota brutto (zł)', 'Przebieg (km)', 'Opis']].concat(R.map(function (o) { return [fd(o.c.d), o.v.plate, o.c.t || '', Math.round((+o.c.a || 0) * 100) / 100, o.c.km === '' || o.c.km == null ? '' : o.c.km, o.c.n || '']; }));
    t.push(['', '', 'Razem', Math.round(sum * 100) / 100, '', '']);
    var blocks = [{ h: 'Koszty pojazdów' }, { p: (S.biz.name || '') + ', ' + TODAY + '. ' + filterText() + ' Wpisów: ' + R.length + ', razem: ' + zl(sum) + '.' }, { t: t }];
    if (T.length > 1) blocks.push({ h: 'Podsumowanie według rodzaju' }, { t: [['Rodzaj', 'Liczba wpisów', 'Kwota (zł)']].concat(T.map(function (x) { return [x.t, x.n, Math.round(x.s * 100) / 100]; })) });
    try { K.audit('Eksport', 'Samochody: koszty (' + ile(R.length,'wp')+')', 'koszty pojazdów'); } catch (e) { }
    exportDoc({ title: 'Samochody - koszty - ' + TODAY, blocks: blocks });
  }
  function pickVeh() {
    var L = rows().filter(active);
    if (!L.length) { toast('Najpierw dodaj pojazd'); return; }
    if (L.length === 1) { cost(L[0].id); return; }
    open('<h3>Dodaj koszt</h3><div data-keep><label for="ckV">Pojazd</label><select id="ckV">' + L.map(function (x) { return '<option value="' + x.id + '"' + (C.v === x.id ? ' selected' : '') + '>' + esc2(x.plate + ' ' + [x.make, x.model].filter(Boolean).join(' ')) + '</option>'; }).join('') + '</select></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="ckVo">Dalej</button><button class="btn g" id="ckVx">Anuluj</button></div>');
    K.el('ckVx').onclick = close; K.el('ckVo').onclick = function () { var id = K.el('ckV').value; close(); cost(id); };
  }
  function costs(v) {
    var R = costRows(), sum = R.reduce(function (s, o) { return s + (+o.c.a || 0); }, 0), T = byType(R), ed = canEdit();
    var fuel = R.filter(function (o) { return o.c.t === 'Paliwo'; }).reduce(function (s, o) { return s + (+o.c.a || 0); }, 0);
    var opt = function (arr, cur, all) { return '<option value="">' + all + '</option>' + arr.map(function (x) { return '<option value="' + esc2(x[0]) + '"' + (cur === x[0] ? ' selected' : '') + '>' + esc2(x[1]) + '</option>'; }).join(''); };
    v.innerHTML = segHtml() +
      '<div class="kpis fl-k"><div class="kpi"><span>Koszty (wybrane)</span><b>' + zl(sum) + '</b><em>' + ile(R.length,'wp')+'</em></div>' +
      '<div class="kpi"><span>Średnio na wpis</span><b>' + zl(R.length ? sum / R.length : 0) + '</b></div>' +
      (C.t ? '' : '<div class="kpi"><span>w tym paliwo</span><b>' + zl(fuel) + '</b></div>') +
      '<div class="kpi"><span>Pojazdów w zestawieniu</span><b>' + new Set(R.map(function (o) { return o.v.id; })).size + '</b></div></div>' +
      '<div class="fg" data-keep style="margin:12px 0"><div><label for="fcT">Rodzaj kosztu</label><select id="fcT">' + opt(CT.map(function (c) { return [c, c]; }), C.t, 'Wszystkie rodzaje') + '</select></div>' +
      '<div><label for="fcV">Pojazd</label><select id="fcV">' + opt(list().map(function (x) { return [x.id, x.plate + ' ' + [x.make, x.model].filter(Boolean).join(' ')]; }), C.v, 'Wszystkie pojazdy') + '</select></div>' +
      '<div><label for="fcP">Okres</label><select id="fcP">' + [['all', 'Cały okres'], ['month', 'Bieżący miesiąc'], ['prev', 'Poprzedni miesiąc'], ['year', 'Bieżący rok'], ['custom', 'Własny zakres dat']].map(function (x) { return '<option value="' + x[0] + '"' + (C.p === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      (C.p === 'custom' ? '<div><label for="fcD1">Od</label><input id="fcD1" type="date" value="' + esc2(C.d1) + '"></div><div><label for="fcD2">Do</label><input id="fcD2" type="date" value="' + esc2(C.d2) + '"></div>' : '') + '</div>' +
      '<div class="row" style="margin:0 0 12px" data-keep>' + (ed ? '<button class="btn" id="fcA" type="button">Dodaj koszt</button>' : '') + '<button class="btn g" id="fcE" type="button"' + (R.length ? '' : ' disabled') + '>Eksport kosztów</button>' + ((C.t || C.v || C.p !== 'all') ? '<button class="btn g" id="fcR" type="button">Wyczyść filtry</button>' : '') + '</div>' +
      (!C.t && T.length > 1 ? '<h3 class="sec">Według rodzaju</h3><div class="chart"><table class="tb"><tr><th>Rodzaj</th><th>Wpisów</th><th>Kwota</th><th>Udział</th></tr>' +
        T.map(function (x) { return '<tr><td><button type="button" class="btn g sm" data-fct="' + esc2(x.t) + '" title="Pokaż tylko ten rodzaj">' + esc2(x.t) + '</button></td><td>' + x.n + '</td><td>' + zl(x.s) + '</td><td>' + (sum ? Math.round(x.s / sum * 100) : 0) + '%</td></tr>'; }).join('') + '</table></div>' : '') +
      '<h3 class="sec">Lista kosztów</h3>' +
      (R.length ? '<div class="chart"><table class="tb"><tr><th>Data</th><th>Pojazd</th><th>Rodzaj</th><th>Kwota brutto</th><th>Przebieg</th><th>Opis</th></tr>' +
        R.slice(0, 300).map(function (o) { return '<tr><td>' + fd(o.c.d) + '</td><td>' + esc2(o.v.plate) + '</td><td>' + esc2(o.c.t || '') + '</td><td>' + zl(o.c.a) + '</td><td>' + (o.c.km === '' || o.c.km == null ? '—' : km(o.c.km)) + '</td><td>' + esc2(o.c.n || '') + '</td></tr>'; }).join('') + '</table></div>' + (R.length > 300 ? '<p style="color:var(--mut);font-size:13px">Pokazano 300 najnowszych z ' + R.length + '. Eksport zawiera wszystkie.</p>' : '')
        : '<div class="empty"><h3>Brak kosztów</h3>' + (list().some(function (x) { return (x.cost || []).length; }) ? 'Zmień filtry (rodzaj, pojazd lub okres).' : 'Dodaj pierwszy koszt pojazdu: paliwo, serwis, opony, ubezpieczenie.') + '</div>');
    bindSeg(v);
    K.el('fcT').onchange = function () { C.t = K.el('fcT').value; costs(v); };
    K.el('fcV').onchange = function () { C.v = K.el('fcV').value; costs(v); };
    K.el('fcP').onchange = function () { C.p = K.el('fcP').value; costs(v); };
    if (K.el('fcD1')) K.el('fcD1').onchange = function () { C.d1 = K.el('fcD1').value; costs(v); };
    if (K.el('fcD2')) K.el('fcD2').onchange = function () { C.d2 = K.el('fcD2').value; costs(v); };
    if (K.el('fcA')) K.el('fcA').onclick = pickVeh;
    if (K.el('fcE')) K.el('fcE').onclick = exportCosts;
    if (K.el('fcR')) K.el('fcR').onclick = function () { C = { t: '', v: '', p: 'all', d1: '', d2: '' }; costs(v); };
    v.querySelectorAll('[data-fct]').forEach(function (b) { b.onclick = function () { C.t = b.dataset.fct; costs(v); }; });
  }

  function view(v) {
    if (VM === 'cost') { costs(v); return; }
    var all = list(), L = rows(), ed = canEdit();
    var act = all.filter(active), soon = 0, over = 0;
    act.forEach(function (x) { dl(x).forEach(function (d) { if (d[2] === 'bad') over++; else if (d[2] === 'warn') soon++; }); });
    var mon = costIn({ cost: act.reduce(function (a, x) { return a.concat(x.cost || []); }, []) }, TODAY.slice(0, 7));
    v.innerHTML = segHtml() + '<div class="kpis fl-k"><div class="kpi"><span>Pojazdy</span><b>' + act.length + '</b></div><div class="kpi"><span>Terminy w 30 dni</span><b' + (soon ? ' style="color:var(--warn)"' : '') + '>' + soon + '</b></div><div class="kpi"><span>Po terminie</span><b' + (over ? ' style="color:var(--bad)"' : '') + '>' + over + '</b></div><div class="kpi"><span>Koszty w tym miesiącu</span><b>' + zl(mon) + '</b></div></div>' +
      '<div class="row" style="margin:12px 0;gap:8px;flex-wrap:wrap" data-keep><input id="flQ" type="search" placeholder="Szukaj: numer, model, kierowca…" aria-label="Szukaj pojazdu" value="' + esc2(F.q) + '" style="flex:1;min-width:200px">' +
      '<select id="flS" aria-label="Status" style="max-width:170px"><option value="">Wszystkie</option>' + ST.map(function (s) { return '<option' + (F.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      (ed ? '<button class="btn" id="flA">Dodaj pojazd</button>' : '') + '<button class="btn g" id="flE">Eksport</button></div>' +
      (L.length ? '<div class="fl-g">' + L.map(card).join('') + '</div>' : '<div class="empty"><h3>' + (all.length ? 'Brak wyników' : 'Brak pojazdów') + '</h3>' + (all.length ? 'Zmień szukaną frazę lub status.' : (ed ? 'Dodaj pierwszy samochód firmowy: numer rejestracyjny, kierowca i terminy OC oraz przeglądu.' : 'Pojazdy dodaje Administrator, Prezes lub Kierownik projektu.')) + '</div>');
    bindSeg(v);
    var q = K.el('flQ'); if (q) q.oninput = function () { F.q = q.value; var pos = q.selectionStart; view(v); var n = K.el('flQ'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } };
    K.el('flS').onchange = function () { F.st = K.el('flS').value; view(v); };
    if (K.el('flA')) K.el('flA').onclick = function () { edit(''); };
    K.el('flE').onclick = exportIt;
    v.querySelectorAll('[data-fe]').forEach(function (b) { b.onclick = function () { edit(b.dataset.fe); }; });
    v.querySelectorAll('[data-fg]').forEach(function (b) { b.onclick = function () { give(b.dataset.fg); }; });
    v.querySelectorAll('[data-fo]').forEach(function (b) { b.onclick = function () { odo(b.dataset.fo); }; });
    v.querySelectorAll('[data-fc]').forEach(function (b) { b.onclick = function () { cost(b.dataset.fc); }; });
    v.querySelectorAll('[data-fh]').forEach(function (b) { b.onclick = function () { hist(b.dataset.fh); }; });
  }
  function card(x) {
    var ed = canEdit(), d = dl(x), yr = costIn(x, TODAY.slice(0, 4));
    return '<div class="fl-c"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap"><span class="fl-p">' + esc2(x.plate) + '</span><span class="pill">' + esc2(x.st) + '</span></div>' +
      '<div class="fl-t">' + esc2([x.make, x.model].filter(Boolean).join(' ') || 'Pojazd') + (x.year ? ' (' + esc2(x.year) + ')' : '') + '</div>' +
      '<div class="fl-m">Kierowca: <b>' + (esc2(driver(x)) || 'brak') + '</b>' + (x.odo ? '<br>Przebieg: ' + km(x.odo) + (x.odoD ? ' (stan z ' + fd(x.odoD) + ')' : '') : '') + (x.fuel || x.own ? '<br>' + [x.fuel, x.own].filter(Boolean).map(esc2).join(' · ') : '') + (yr ? '<br>Koszty w roku: ' + zl(yr) : '') + (x.note ? '<br>' + esc2(x.note) : '') + '</div>' +
      '<div class="fl-d">' + (d.length ? d.map(function (t) { return '<span class="' + (active(x) ? t[2] : 'ok') + '">' + esc2(t[0]) + (t[1] ? ': ' + fd(t[1]) : '') + (t[2] === 'bad' && t[1] ? ' (po terminie)' : t[2] === 'warn' && t[1] ? ' (' + ile(t[3],'d')+')' : '') + '</span>'; }).join('') : '<span style="color:var(--mut)">Brak terminów</span>') + '</div>' +
      '<div class="fl-ac">' + (ed ? '<button class="btn g sm" data-fe="' + x.id + '">Edytuj</button><button class="btn g sm" data-fg="' + x.id + '">Przekaż kierowcy</button><button class="btn g sm" data-fo="' + x.id + '">Przebieg</button><button class="btn g sm" data-fc="' + x.id + '">Dodaj koszt</button>' : '') + '<button class="btn g sm" data-fh="' + x.id + '">Historia</button></div></div>';
  }

  function whoOpts(t) {
    return '<option value="">— brak —</option>' + people().map(function (p) { return '<option value="' + esc2(p.id) + '"' + (t && t.who === p.id ? ' selected' : '') + '>' + esc2(p.n) + (p.role ? ', ' + esc2(p.role) : '') + '</option>'; }).join('') + '<option value="__other"' + (t && !t.who && t.whoN ? ' selected' : '') + '>Inna osoba (wpisz)</option>';
  }
  function reveal(id) { var e = K.el(id), d = e && e.closest('details'); if (d) d.open = true; if (e) e.focus(); }
  function edit(id) {
    var t = id ? find(id) : null; if (id && !t) return;
    open('<h3>' + (t ? 'Edytuj pojazd' : 'Nowy pojazd') + '</h3><div data-keep>' +
      '<div class="fg"><div><label for="flP">Numer rejestracyjny</label><input id="flP" value="' + esc2(t ? t.plate : '') + '" autocapitalize="characters" autocomplete="off" placeholder="np. GD 12345"></div><div><label for="flT">Status</label><select id="flT">' + ST.map(function (s) { return '<option' + (t && t.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="fg"><div><label for="flM">Marka</label><input id="flM" value="' + esc2(t ? t.make : '') + '" placeholder="np. Ford"></div><div><label for="flO">Model</label><input id="flO" value="' + esc2(t ? t.model : '') + '" placeholder="np. Transit"></div></div>' +
      '<label for="flK">Kierowca</label><select id="flK">' + whoOpts(t) + '</select><div id="flKNw" style="display:none"><label for="flKN">Nazwa osoby</label><input id="flKN" value="' + esc2(t ? t.whoN : '') + '"></div>' +
      K.more('Terminy: OC, AC, przegląd, serwis', '<div class="fg"><div><label for="flOC">OC ważne do</label><input id="flOC" type="date" value="' + esc2(t ? t.oc : '') + '"></div><div><label for="flAC">AC ważne do</label><input id="flAC" type="date" value="' + esc2(t ? t.ac : '') + '"></div></div>' +
      '<div class="fg"><div><label for="flI">Przegląd techniczny do</label><input id="flI" type="date" value="' + esc2(t ? t.insp : '') + '"></div><div><label for="flSD">Następny serwis (data)</label><input id="flSD" type="date" value="' + esc2(t ? t.svcD : '') + '"></div></div>' +
      '<label for="flSK">Następny serwis (przebieg, km)</label><input id="flSK" type="number" inputmode="numeric" min="0" value="' + esc2(t && t.svcK ? t.svcK : '') + '">',
        !!(t && (t.oc || t.ac || t.insp || t.svcD || t.svcK)), 'ubezpieczenie i przegląd') +
      K.more('Dane techniczne i uwagi', '<div class="fg"><div><label for="flY">Rok produkcji</label><input id="flY" type="number" inputmode="numeric" min="1980" max="2100" value="' + esc2(t ? t.year : '') + '"></div><div><label for="flV">VIN (17 znaków)</label><input id="flV" maxlength="17" autocapitalize="characters" value="' + esc2(t ? t.vin : '') + '"></div></div>' +
      '<div class="fg"><div><label for="flF">Paliwo</label><select id="flF"><option value="">—</option>' + FUEL.map(function (s) { return '<option' + (t && t.fuel === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div><label for="flW">Własność</label><select id="flW"><option value="">—</option>' + OWN.map(function (s) { return '<option' + (t && t.own === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="fg"><div><label for="flD">Przebieg (km)</label><input id="flD" type="number" inputmode="numeric" min="0" value="' + esc2(t && t.odo ? t.odo : '') + '"></div><div><label for="flR">Ubezpieczyciel</label><input id="flR" value="' + esc2(t ? t.insr : '') + '"></div></div>' +
      '<label for="flN">Uwagi</label><textarea id="flN" rows="2">' + esc2(t ? t.note : '') + '</textarea>',
        !!(t && (t.year || t.vin || t.fuel || t.own || t.odo || t.insr || t.note)), 'rok, VIN, paliwo, przebieg, uwagi') +
      '</div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="flOk">Zapisz</button><button class="btn g" id="flX">Anuluj</button>' + (t ? '<button class="btn g" id="flDel" style="margin-left:auto">Usuń z rejestru</button>' : '') + '</div>');
    var sel = K.el('flK'), shw = function () { K.el('flKNw').style.display = sel.value === '__other' ? '' : 'none'; }; sel.onchange = shw; shw();
    K.el('flX').onclick = close;
    if (t) K.el('flDel').onclick = function () { if (!confirm('Usunąć pojazd ' + t.plate + ' z rejestru? Historia i koszty też zniknął.'.replace('zniknął', 'znikną'))) return; S.biz.veh = list().filter(function (x) { return x !== t; }); audit('Usunięto pojazd', t.plate); save(); close(); view(K.el('view')); toast('Usunięto'); };
    K.el('flOk').onclick = function () {
      var plate = plateFmt(K.el('flP').value); if (plateKey(plate).length < 4) { toast('Wpisz numer rejestracyjny'); K.el('flP').focus(); return; }
      if (list().some(function (x) { return x !== t && plateKey(x.plate) === plateKey(plate); })) { toast('Pojazd z takim numerem już jest w rejestrze'); K.el('flP').focus(); return; }
      var vin = K.el('flV').value.toUpperCase().replace(/\s/g, ''); if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) { toast('VIN ma 17 znaków (bez liter I, O, Q) albo zostaw puste'); reveal('flV'); return; }
      var yr = K.el('flY').value; if (yr && (+yr < 1980 || +yr > new Date().getFullYear() + 1)) { toast('Sprawdź rok produkcji'); reveal('flY'); return; }
      var w = sel.value, who = w && w !== '__other' ? w : '', whoN = w === '__other' ? K.el('flKN').value.trim() : '';
      if (w === '__other' && !whoN) { toast('Wpisz nazwę osoby'); K.el('flKN').focus(); return; }
      var odoN = K.el('flD').value === '' ? '' : Math.max(0, +K.el('flD').value);
      var rec = { plate: plate, make: K.el('flM').value.trim(), model: K.el('flO').value.trim(), year: yr, vin: vin, fuel: K.el('flF').value, own: K.el('flW').value, who: who, whoN: whoN, odo: odoN, insr: K.el('flR').value.trim(), oc: K.el('flOC').value, ac: K.el('flAC').value, insp: K.el('flI').value, svcD: K.el('flSD').value, svcK: K.el('flSK').value === '' ? '' : +K.el('flSK').value, st: K.el('flT').value, note: K.el('flN').value.trim() };
      if (t) {
        var ch = []; if (rec.who !== t.who || rec.whoN !== t.whoN) ch.push('kierowca: ' + (driver(t) || 'brak') + ' → ' + (rec.who ? pName(rec.who) : rec.whoN || 'brak')); if (rec.st !== t.st) ch.push('status: ' + t.st + ' → ' + rec.st);
        if (rec.odo !== t.odo && rec.odo !== '') { rec.odoD = TODAY; ch.push('przebieg: ' + km(rec.odo)); } else rec.odoD = t.odoD;
        ['oc', 'ac', 'insp', 'svcD'].forEach(function (k) { if (rec[k] !== t[k]) ch.push({ oc: 'OC', ac: 'AC', insp: 'przegląd', svcD: 'serwis' }[k] + ': ' + (rec[k] ? fd(rec[k]) : 'brak')); });
        Object.keys(rec).forEach(function (k) { t[k] = rec[k]; }); if (ch.length) log(t, 'Zmiana: ' + ch.join('; ')); audit('Zmiana pojazdu', plate);
      } else {
        rec.id = K.id('fl'); rec.log = []; rec.cost = []; if (rec.odo !== '') rec.odoD = TODAY; list().unshift(rec); log(rec, 'Dodano do rejestru' + (driver(rec) ? ', kierowca: ' + driver(rec) : '')); audit('Dodano pojazd', plate);
      }
      save(); close(); view(K.el('view')); toast('Zapisano');
    };
  }
  function give(id) {
    var t = find(id); if (!t) return;
    open('<h3>Przekaż pojazd ' + esc2(t.plate) + '</h3><p style="color:var(--mut)">Teraz: ' + (esc2(driver(t)) || 'brak kierowcy') + '</p><div data-keep><label for="gvK">Nowy kierowca</label><select id="gvK">' + whoOpts(null) + '</select><div id="gvNw" style="display:none"><label for="gvN">Nazwa osoby</label><input id="gvN"></div>' +
      '<div class="fg"><div><label for="gvO">Przebieg przy przekazaniu (km)</label><input id="gvO" type="number" inputmode="numeric" min="0" value="' + esc2(t.odo || '') + '"></div><div><label for="gvD">Data</label><input id="gvD" type="date" value="' + TODAY + '"></div></div></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="gvOk">Zapisz przekazanie</button><button class="btn g" id="gvX">Anuluj</button></div>');
    var sel = K.el('gvK'), shw = function () { K.el('gvNw').style.display = sel.value === '__other' ? '' : 'none'; }; sel.onchange = shw; K.el('gvX').onclick = close;
    K.el('gvOk').onclick = async function () {
      var w = sel.value, who = w && w !== '__other' ? w : '', whoN = w === '__other' ? K.el('gvN').value.trim() : '';
      if (w === '__other' && !whoN) { toast('Wpisz nazwę osoby'); return; }
      var o = K.el('gvO').value === '' ? t.odo : +K.el('gvO').value, was = driver(t) || 'brak';
      if (o !== '' && t.odo !== '' && +o < +t.odo && !await window.bosAsk('Podany przebieg (' + km(o) + ') jest mniejszy niż zapisany (' + km(t.odo) + '). Zapisać mimo to?')) return;
      t.who = who; t.whoN = whoN; if (o !== '') { t.odo = o; t.odoD = K.el('gvD').value || TODAY; }
      log(t, 'Przekazanie: ' + was + ' → ' + (who ? pName(who) : whoN || 'brak') + (o !== '' ? ', przebieg ' + km(o) : '') + ', ' + fd(K.el('gvD').value || TODAY)); audit('Przekazanie pojazdu', t.plate);
      save(); close(); view(K.el('view')); toast('Zapisano przekazanie');
    };
  }
  function odo(id) {
    var t = find(id); if (!t) return;
    open('<h3>Przebieg ' + esc2(t.plate) + '</h3><p style="color:var(--mut)">Ostatni zapis: ' + (t.odo ? km(t.odo) + (t.odoD ? ', ' + fd(t.odoD) : '') : 'brak') + '</p><div data-keep><label for="odK">Aktualny przebieg (km)</label><input id="odK" type="number" inputmode="numeric" min="0" value="' + esc2(t.odo || '') + '"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="odOk">Zapisz</button><button class="btn g" id="odX">Anuluj</button></div>');
    K.el('odX').onclick = close;
    K.el('odOk').onclick = async function () {
      var n = K.el('odK').value; if (n === '' || +n < 0) { toast('Wpisz przebieg'); return; }
      if (t.odo !== '' && +n < +t.odo && !await window.bosAsk('Podany przebieg (' + km(n) + ') jest mniejszy niż zapisany (' + km(t.odo) + '). Zapisać mimo to?')) return;
      t.odo = +n; t.odoD = TODAY; log(t, 'Przebieg: ' + km(n)); save(); close(); view(K.el('view')); toast('Zapisano');
    };
  }
  function cost(id) {
    var t = find(id); if (!t) return;
    open('<h3>Koszt: ' + esc2(t.plate) + '</h3><div data-keep><div class="fg"><div><label for="ckT">Rodzaj</label><select id="ckT">' + CT.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div><div><label for="ckA">Kwota brutto (zł)</label><input id="ckA" type="number" inputmode="decimal" min="0" step="0.01"></div></div>' +
      '<div class="fg"><div><label for="ckD">Data</label><input id="ckD" type="date" value="' + TODAY + '"></div><div><label for="ckK">Przebieg (km, opcjonalnie)</label><input id="ckK" type="number" inputmode="numeric" min="0"></div></div><label for="ckN">Opis (np. stacja, warsztat)</label><input id="ckN"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="ckOk">Zapisz koszt</button><button class="btn g" id="ckX">Anuluj</button></div>');
    K.el('ckX').onclick = close;
    K.el('ckOk').onclick = function () {
      var a = K.num(K.el('ckA').value); if (!(a > 0)) { toast('Wpisz kwotę większą od zera'); K.el('ckA').focus(); return; }
      var c = { id: K.id('ck'), d: K.el('ckD').value || TODAY, t: K.el('ckT').value, a: Math.round(a * 100) / 100, km: K.el('ckK').value === '' ? '' : +K.el('ckK').value, n: K.el('ckN').value.trim() };
      (t.cost = t.cost || []).unshift(c); if (c.km !== '' && (t.odo === '' || !t.odo || c.km > +t.odo)) { t.odo = c.km; t.odoD = c.d; }
      log(t, 'Koszt: ' + c.t + ' ' + zl(c.a)); audit('Koszt pojazdu', t.plate + ': ' + c.t + ' ' + zl(c.a)); save(); close(); view(K.el('view')); toast('Zapisano koszt');
    };
  }
  function hist(id) {
    var t = find(id); if (!t) return;
    var cs = (t.cost || []).slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    open('<h3>Historia ' + esc2(t.plate) + '</h3><h4 style="margin:10px 0 4px">Koszty (' + cs.length + ')</h4>' + (cs.length ? cs.slice(0, 40).map(function (c) { return '<div class="dis"><span style="flex:1">' + fd(c.d) + ' · ' + esc2(c.t) + (c.n ? ', ' + esc2(c.n) : '') + (c.km ? ' · ' + km(c.km) : '') + '</span><b>' + zl(c.a) + '</b></div>'; }).join('') + '<p style="color:var(--mut);font-size:13px">Razem: <b>' + zl(cs.reduce(function (s, c) { return s + c.a; }, 0)) + '</b></p>' : '<p style="color:var(--mut)">Brak kosztów.</p>') +
      '<h4 style="margin:12px 0 4px">Zmiany</h4>' + ((t.log || []).length ? t.log.slice(0, 40).map(function (l) { return '<div class="dis"><span style="flex:1">' + fd(l.d) + ' · ' + esc2(l.x) + '</span><small style="color:var(--mut)">' + esc2(l.w) + '</small></div>'; }).join('') : '<p style="color:var(--mut)">Brak wpisów.</p>') +
      '<div class="row" style="margin-top:12px"><button class="btn g" id="hsX">Zamknij</button></div>');
    K.el('hsX').onclick = close;
  }

  K.panel(ID, 'Samochody', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Kierownik projektu', 'Księgowy'], view);

  /* alerty: terminy pojazdów w 30 dni lub po terminie (tylko dla ról z dostępem do modułu) */
  (function () {
    var o = v15alerts;
    v15alerts = function (all) {
      var A = o(all);
      try {
        if (allowed().indexOf(ID) < 0) return A;
        var n = 0, bad = 0; list().forEach(function (v) { urgent(v).forEach(function (x) { n++; if (x[2] === 'bad') bad++; }); });
        var k = 'veh:' + TODAY.slice(0, 7) + ':' + n + ':' + bad, sn = typeof v15sn === 'function' ? v15sn() : {};
        if (n && (all || (sn[k] || '') < TODAY)) A.push({ p: ID, k: k, l: 'Samochody', t: (bad ? 'Po terminie: ' + bad + '. ' : '') + 'Terminy OC, przeglądu lub serwisu do sprawdzenia: ' + n + '.' });
      } catch (e) { }
      return A;
    };
  })();
  window.bosFleet = { list: list, dl: dl };
})();
