/* Pulpit działu (zgłoszenie IT-007): w każdym dziale (podsferze menu) pierwsza pozycja „Pulpit”.
   Pokazuje najważniejsze liczby z modułów działu (np. w IT liczbę numerów telefonów i otwartych zgłoszeń, w HR zespół i urlopy do akceptacji,
   w Finance faktury do opłacenia), listę „Wymaga uwagi” i skróty do modułów. Każda liczba jest przyciskiem prowadzącym do modułu.
   Panele: dd_<id działu>, np. dd_a_it. Nic nie zapisuje w danych firmy poza flagą migracji menu (S.biz.ddM). Moduły bez własnych danych
   (R&D, Production) pokazują tylko projekty działu, a nie zmyślone liczby. */
(function () {
  'use strict';
  var K = window.bosK;
  if (!K || typeof PANELS === 'undefined' || typeof mnDef !== 'function') return;

  /* [id działu (jak w PJA), nazwa, sfera, moduły działu w domyślnym menu] */
  var DEPTS = [
    ['a_rd', 'R&D', 'Produkt', ['ph_rd1', 'ph_rd2', 'ph_rd3']],
    ['a_pr', 'Produkcja', 'Produkt', ['ph_pr1', 'ph_pr2', 'ph_pr3', 'ph_pr4']],
    ['a_fu', 'Realizacja', 'Produkt', ['wh', 'res', 'ofc', 'ph_fu1']],
    ['a_mk', 'Marketing', 'Klient', ['mkt']],
    ['a_sa', 'Sprzedaż', 'Klient', ['sal', 'crm', 'ctr']],
    ['a_as', 'Obsługa posprzedażowa', 'Klient', ['war', 'ph_as1']],
    ['a_op', 'Operacje', 'Biznes', ['tsk', 'prc', 'por', 'rej', 'tl', 'cen', 'qc', 'bud', 'pfe', 'ph_op1']],
    ['a_ad', 'Administracja', 'Biznes', ['org', 'bb', 'gov', 'scp', 'ctxd']],
    ['a_fi', 'Finanse', 'Biznes', ['fin', 'inv', 'ivt', 'ivr', 'pay', 'ph_fi1', 'rpt', 'eks']],
    ['a_le', 'Prawo', 'Biznes', ['leg', 'ph_le1']],
    ['a_hr', 'HR', 'Biznes', ['hr', 'tms', 'lve', 'rec', 'onb', 'edoc', 'lrn']],
    ['a_pu', 'Zakupy', 'Biznes', ['buy']],
    ['a_it', 'IT', 'Biznes', ['ph_it1', 'ph_it2', 'ph_it3']],
    ['a_in', 'Wywiad gospodarczy', 'Biznes', ['wyw', 'ana', 'kpi']]
  ];
  window.bosDepts = DEPTS;   /* ta sama lista działów dla „Analiz” i „Symulacji” (mod/dept.js) */
  var pid = function (d) { return 'dd_' + d[0]; };
  var byPanel = {}; DEPTS.forEach(function (d) { byPanel[pid(d)] = d; });

  /* ---- pomocnicze ---- */
  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var arr = function (k) { var v = S.biz && S.biz[k]; return Array.isArray(v) ? v.filter(function (x) { return x && typeof x === 'object'; }) : []; };
  var num = function (x) { return +x || 0; };
  var zl = function (n) { return (Math.round(num(n))).toLocaleString('pl-PL',{useGrouping:'always'}) + ' zł'; };
  var pl = function (n, a, b, c) { n = Math.abs(n); var m = n % 10, m100 = n % 100; return n === 1 ? a : (m >= 2 && m <= 4 && !(m100 >= 12 && m100 <= 14)) ? b : c; };
  var diff = function (d) { return d ? Math.round((new Date(String(d).slice(0, 10) + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5) : null; };
  var fd = function (d) { return d ? String(d).slice(0, 10).split('-').reverse().join('.') : ''; };
  var addMonths = function (d, m) { var x = new Date(String(d).slice(0, 10) + 'T12:00:00'); if (isNaN(x)) return ''; x.setMonth(x.getMonth() + num(m)); return x.toISOString().slice(0, 10); };
  var allowedNow = function () { try { return allowed(); } catch (e) { return []; } };
  var name = function (p) { var m = PANELS.filter(function (x) { return x[0] === p; })[0]; return m ? m[1] : p; };
  var safe = function (f, def) { try { return f(); } catch (e) { return def; } };

  function areaProjects(id) {
    return safe(function () { return arr('prj').filter(function (p) { return typeof pjInArea === 'function' ? pjInArea(p, id) : p.area === id; }); }, []);
  }
  function unpaid(type) {
    return arr('inv').filter(function (v) { return v.type === type && !v.draft && v.st !== 'opłacona'; }).map(function (v) {
      var paid = safe(function () { return typeof v12pd === 'function' ? v12pd(v) : 0; }, 0);
      return { v: v, left: Math.max(0, num(v.gross) - num(paid)) };
    });
  }

  /* ---- liczby specyficzne dla działów: zwracają { k: [[etykieta, wartość, podpis, panel, ton]], a: [[tekst, panel, ton]] } ---- */
  var BUILD = {};

  BUILD.a_it = function () {
    var boss = K.boss(), ph = arr('phn'), tk = boss ? arr('itk') : [], open = tk.filter(function (t) { return t.st !== 'Rozwiązane' && t.st !== 'Zamknięte'; });
    var late = open.filter(function (t) { return t.due && diff(t.due) < 0; }), crit = open.filter(function (t) { return t.pr === 'Krytyczny' || t.pr === 'Wysoki'; });
    var used = ph.filter(function (p) { return p.st === 'W użyciu'; }), lost = ph.filter(function (p) { return p.st === 'Zgubiony'; });
    var cost = used.reduce(function (s, p) { return s + num(p.cost); }, 0);
    var app = open.filter(function (t) { return t.cat === 'app'; });
    return {
      k: [['Numery telefonów', String(ph.length), used.length + ' w użyciu', 'ph_it3', ''],
        ['Koszt numerów miesięcznie', zl(cost), 'tylko numery w użyciu', 'ph_it3', ''],
        boss ? ['Otwarte zgłoszenia IT', String(open.length), app.length + ' do aplikacji, ' + (open.length - app.length) + ' wewnętrzne', 'ph_it2', late.length ? 'warn' : ''] : null,
        boss ? ['Po terminie', String(late.length), late.length ? 'wymaga reakcji' : 'wszystko w terminie', 'ph_it2', late.length ? 'bad' : ''] : null].filter(Boolean),
      a: late.slice(0, 4).map(function (t) { return ['Zgłoszenie po terminie: ' + (t.t || t.n || ''), 'ph_it2', 'bad']; })
        .concat(crit.filter(function (t) { return late.indexOf(t) < 0; }).slice(0, 3).map(function (t) { return ['Pilne zgłoszenie (' + t.pr + '): ' + (t.t || ''), 'ph_it2', 'warn']; }))
        .concat(lost.slice(0, 3).map(function (p) { return ['Zgubiony numer lub telefon: ' + (p.num || ''), 'ph_it3', 'warn']; }))
    };
  };

  BUILD.a_fi = function () {
    var sale = unpaid('sprzedażowa'), buy = unpaid('zakupowa'), mo = TODAY.slice(0, 7);
    var sSum = sale.reduce(function (s, x) { return s + x.left; }, 0), bSum = buy.reduce(function (s, x) { return s + x.left; }, 0);
    var sLate = sale.filter(function (x) { return x.v.due && diff(x.v.due) < 0; }), sLateSum = sLate.reduce(function (s, x) { return s + x.left; }, 0);
    var bSoon = buy.filter(function (x) { return x.v.due && diff(x.v.due) <= 7; });
    var issued = arr('inv').filter(function (v) { return v.type === 'sprzedażowa' && !v.draft && String(v.issue || '').slice(0, 7) === mo; }).reduce(function (s, v) { return s + num(v.gross); }, 0);
    return {
      k: [['Sprzedaż w tym miesiącu', zl(issued), 'brutto, wystawione faktury', 'inv', ''],
        ['Do opłacenia przez klientów', zl(sSum), sale.length + ' ' + pl(sale.length, 'faktura', 'faktury', 'faktur'), 'ivr', ''],
        ['Po terminie (klienci)', zl(sLateSum), sLate.length + ' ' + pl(sLate.length, 'faktura', 'faktury', 'faktur'), 'ivr', sLate.length ? 'bad' : ''],
        ['Do zapłaty dostawcom', zl(bSum), bSoon.length + ' w ciągu 7 dni', 'pay', bSoon.length ? 'warn' : '']],
      a: sLate.sort(function (a, b) { return b.left - a.left; }).slice(0, 4).map(function (x) { return ['Nieopłacona po terminie: ' + (x.v.party || x.v.id) + ', ' + zl(x.left) + ' (termin ' + fd(x.v.due) + ')', 'ivr', 'bad']; })
        .concat(bSoon.slice(0, 3).map(function (x) { return ['Do zapłaty do ' + fd(x.v.due) + ': ' + (x.v.party || x.v.id) + ', ' + zl(x.left), 'pay', 'warn']; }))
    };
  };

  BUILD.a_hr = function () {
    var mgr = typeof APP === 'function' ? APP() : K.boss();   /* urlopy i godziny innych osób widzą tylko osoby zatwierdzające (jak w modułach) */
    var ppl = arr('people'), lv = mgr ? arr('lv').filter(function (l) { return l.st === 'Oczekuje'; }) : [], rc = arr('rc'), ed = arr('ed');
    var soon = ed.filter(function (e) { return e.exp && diff(e.exp) <= 30; }), mo = TODAY.slice(0, 7);
    var hrs = arr('tm').filter(function (t) { return String(t.d || '').slice(0, 7) === mo; }).reduce(function (s, t) { return s + num(t.h); }, 0);
    return {
      k: [['Zespół', String(ppl.length), 'osób w firmie', 'hr', ''],
        mgr ? ['Urlopy do akceptacji', String(lv.length), lv.length ? 'czeka na decyzję' : 'brak oczekujących', 'lve', lv.length ? 'warn' : ''] : null,
        ['Kandydaci w rekrutacji', String(rc.length), 'wszystkie etapy', 'rec', ''],
        mgr ? ['Godziny w tym miesiącu', String(Math.round(hrs * 10) / 10).replace('.', ','), 'zapisane w czasie pracy', 'tms', ''] : null].filter(Boolean),
      a: lv.slice(0, 4).map(function (l) { return ['Wniosek urlopowy do akceptacji: ' + (l.who || '') + ' (' + fd(l.from) + '–' + fd(l.to) + ')', 'lve', 'warn']; })
        .concat(soon.sort(function (a, b) { return String(a.exp).localeCompare(String(b.exp)); }).slice(0, 4).map(function (e) { var d = diff(e.exp); return [(e.title || e.type || 'Dokument') + ': ' + (e.who || '') + ' ' + (d < 0 ? 'wygasł ' + fd(e.exp) : 'wygasa ' + fd(e.exp)), 'edoc', d < 0 ? 'bad' : 'warn']; }))
    };
  };

  BUILD.a_fu = function () {
    var it = arr('items'), low = it.filter(function (x) { return num(x.min) > 0 && num(x.qty) < num(x.min); });
    var val = it.reduce(function (s, x) { return s + num(x.qty) * num(x.price); }, 0), res = arr('res');
    var inUse = res.filter(function (r) { return r.st === 'W użyciu'; });
    return {
      k: [['Pozycje w magazynie', String(it.length), 'asortyment', 'wh', ''],
        ['Poniżej minimum', String(low.length), low.length ? 'do uzupełnienia' : 'stany w normie', 'wh', low.length ? 'bad' : ''],
        ['Wartość magazynu', zl(val), 'ilość razy cena', 'wh', ''],
        ['Zasoby i wyposażenie', String(res.length), inUse.length + ' w użyciu', 'res', '']],
      a: low.slice(0, 6).map(function (x) { return ['Poniżej minimum: ' + (x.name || x.sku) + ' (' + num(x.qty) + ' z ' + num(x.min) + ')', 'wh', 'bad']; })
    };
  };

  BUILD.a_pu = function () {
    var po = arr('po'), open = po.filter(function (p) { return p.st !== 'Dostarczone' && p.st !== 'Anulowane'; });
    var late = open.filter(function (p) { return p.eta && diff(p.eta) < 0; }), val = open.reduce(function (s, p) { return s + num(p.amt); }, 0);
    var buy = unpaid('zakupowa'), bSum = buy.reduce(function (s, x) { return s + x.left; }, 0);
    return {
      k: [['Otwarte zamówienia', String(open.length), 'z ' + po.length + ' wszystkich', 'buy', ''],
        ['Wartość otwartych', zl(val), 'netto zamówień', 'buy', ''],
        ['Dostawy po terminie', String(late.length), late.length ? 'sprawdź u dostawców' : 'wszystko w terminie', 'buy', late.length ? 'bad' : ''],
        ['Faktury zakupowe do zapłaty', zl(bSum), buy.length + ' ' + pl(buy.length, 'faktura', 'faktury', 'faktur'), 'pay', '']],
      a: late.slice(0, 5).map(function (p) { return ['Dostawa po terminie: ' + (p.sup || p.id) + ' (' + fd(p.eta) + ')', 'buy', 'bad']; })
    };
  };

  BUILD.a_sa = function () {
    var d = arr('deals').filter(function (x) { return x.s < 5; }), val = d.reduce(function (s, x) { return s + num(x.val); }, 0), w = d.reduce(function (s, x) { return s + num(x.val) * num(x.prob) / 100; }, 0);
    var ct = arr('contracts'), act = ct.filter(function (c) { return c.st === 'Aktywna'; });
    return {
      k: [['Szanse sprzedaży', String(d.length), 'w lejku', 'sal', ''],
        ['Wartość lejka', zl(val), 'bez ważenia', 'sal', ''],
        ['Wartość ważona', zl(w), 'wg prawdopodobieństwa', 'sal', ''],
        ['Kontrahenci', String(arr('cli').length), act.length + ' ' + pl(act.length, 'aktywna umowa', 'aktywne umowy', 'aktywnych umów'), 'ctr', '']],
      a: ct.filter(function (c) { return c.end && diff(c.end) <= 30 && diff(c.end) >= 0; }).slice(0, 4).map(function (c) { return ['Umowa kończy się ' + fd(c.end) + ': ' + (c.t || c.party), 'ctr', 'warn']; })
    };
  };

  BUILD.a_mk = function () {
    var c = arr('camps'), act = c.filter(function (x) { return x.st === 'Aktywna'; });
    var bud = c.reduce(function (s, x) { return s + num(x.bud); }, 0), sp = c.reduce(function (s, x) { return s + num(x.sp); }, 0), ld = c.reduce(function (s, x) { return s + num(x.ld); }, 0);
    var posts = safe(function () { return (S.biz.mk && S.biz.mk.posts || []).length; }, 0), over = c.filter(function (x) { return num(x.bud) > 0 && num(x.sp) / num(x.bud) >= 0.9; });
    return {
      k: [['Aktywne kampanie', String(act.length), 'z ' + c.length, 'mkt', ''],
        ['Wydano z budżetu', bud ? Math.round(sp / bud * 100) + '%' : '—', zl(sp) + ' z ' + zl(bud), 'mkt', bud && sp / bud >= 0.9 ? 'warn' : ''],
        ['Pozyskane kontakty', String(ld), 'suma z kampanii', 'mkt', ''],
        ['Posty w planie', String(posts), 'kalendarz treści', 'mkt', '']],
      a: over.slice(0, 4).map(function (x) { return ['Budżet prawie wykorzystany: ' + (x.n || ''), 'mkt', 'warn']; })
    };
  };

  BUILD.a_as = function () {
    var w = arr('wr').map(function (x) { return { x: x, end: addMonths(x.s || x.ho, x.m) }; });
    var soon = w.filter(function (e) { return e.end && diff(e.end) <= 60; }).sort(function (a, b) { return a.end.localeCompare(b.end); });
    var ended = soon.filter(function (e) { return diff(e.end) < 0; });
    return {
      k: [['Gwarancje', String(w.length), 'zarejestrowane', 'war', ''],
        ['Kończą się w 60 dni', String(soon.length - ended.length), 'jeszcze obowiązują', 'war', soon.length - ended.length ? 'warn' : ''],
        ['Wygasłe', String(ended.length), 'po okresie gwarancji', 'war', '']],
      a: soon.slice(0, 5).map(function (e) { var d = diff(e.end); return ['Gwarancja ' + (d < 0 ? 'wygasła ' : 'kończy się ') + fd(e.end) + ': ' + (e.x.t || ''), 'war', d < 0 ? 'bad' : 'warn']; })
    };
  };

  BUILD.a_op = function () {
    var veh = arr('veh').filter(function (v) { return v.st !== 'Sprzedany'; });
    var due = [];
    veh.forEach(function (v) { [['OC', v.oc], ['AC', v.ac], ['Przegląd', v.insp], ['Serwis', v.svcD]].forEach(function (p) { if (p[1] && diff(p[1]) <= 30) due.push([v, p[0], p[1]]); }); });
    var gt = arr('gt'), open = gt.filter(function (t) { return t.st !== 'Gotowe'; }), late = open.filter(function (t) { return t.due && diff(t.due) < 0; });
    return {
      k: [['Zadania otwarte', String(open.length), 'z ' + gt.length + ' wszystkich', 'tsk', ''],
        ['Zadania po terminie', String(late.length), late.length ? 'wymagają decyzji' : 'brak zaległości', 'tsk', late.length ? 'bad' : ''],
        ['Samochody', String(veh.length), due.length + ' ' + pl(due.length, 'termin', 'terminy', 'terminów') + ' w 30 dni', 'ph_op1', due.length ? 'warn' : ''],
        ['Procesy', String(arr('procs').length), 'opisane procedury', 'prc', '']],
      a: late.slice(0, 4).map(function (t) { return ['Zadanie po terminie (' + fd(t.due) + '): ' + (t.t || ''), 'tsk', 'bad']; })
        .concat(due.slice(0, 4).map(function (x) { return [x[0].plate + ': ' + x[1] + ' ' + (diff(x[2]) < 0 ? 'po terminie ' : 'do ') + fd(x[2]), 'ph_op1', diff(x[2]) < 0 ? 'bad' : 'warn']; }))
    };
  };

  BUILD.a_ad = function () {
    var req = safe(function () { return (S.biz.accReq || []).filter(function (r) { return r.st === 'oczekuje'; }); }, []);
    var au = arr('audit'), wk = au.filter(function (a) { return a.d && diff(a.d) >= -7; });
    return {
      k: [['Osoby w zespole', String(arr('people').length), 'w strukturze firmy', 'org', ''],
        ['Prośby o dostęp', String(req.length), req.length ? 'czekają na decyzję' : 'brak oczekujących', 'gov', req.length ? 'warn' : ''],
        ['Zdarzenia w dzienniku (7 dni)', String(wk.length), 'zmiany i eksporty', 'gov', '']],
      a: req.slice(0, 5).map(function (r) { return ['Prośba o dostęp: ' + (r.label || r.who || ''), 'gov', 'warn']; })
    };
  };

  BUILD.a_le = function () {
    var ct = arr('contracts'), act = ct.filter(function (c) { return c.st === 'Aktywna'; });
    var soon = ct.filter(function (c) { return c.end && diff(c.end) <= 30; });
    var lg = safe(function () { return S.biz.lgc && S.biz.lgc.it || {}; }, {}), vals = Object.keys(lg).map(function (k) { return lg[k]; });
    var ok = vals.filter(function (v) { return v && (v.st === 'ok' || v === 'ok'); }).length;
    return {
      k: [['Umowy', String(ct.length), act.length + ' aktywne', 'leg', ''],
        ['Kończą się w 30 dni', String(soon.length), soon.length ? 'sprawdź przedłużenie' : 'brak zbliżających się terminów', 'leg', soon.length ? 'warn' : ''],
        ['Zgodność z prawem', vals.length ? ok + ' z ' + vals.length : '—', 'punkty listy kontrolnej oznaczone „Zgodne”', 'ph_le1', ''],
        ['Ryzyka', String(arr('risks').length), 'w rejestrze', 'leg', '']],
      a: soon.slice(0, 5).map(function (c) { var d = diff(c.end); return ['Umowa ' + (d < 0 ? 'wygasła ' : 'kończy się ') + fd(c.end) + ': ' + (c.t || c.party), 'leg', d < 0 ? 'bad' : 'warn']; })
    };
  };

  BUILD.a_in = function () {
    var ok = arr('okr'), kr = [], hit = 0;
    ok.forEach(function (o) { (o.krs || []).forEach(function (k) { kr.push(k); if (k.inv ? num(k.cur) <= num(k.target) : num(k.cur) >= num(k.target)) hit++; }); });
    var risks = arr('risks'), hi = risks.filter(function (r) { return num(r.p) * num(r.i) >= 12; }), bd = arr('bd'), over = bd.filter(function (b) { return num(b.act) > num(b.bud); });
    return {
      k: [['Cele (OKR)', String(ok.length), hit + ' z ' + kr.length + ' wyników osiągniętych', 'kpi', ''],
        ['Ryzyka wysokie', String(hi.length), 'z ' + risks.length + ' w rejestrze', 'ana', hi.length ? 'warn' : ''],
        ['Pozycje budżetu', String(bd.length), over.length + ' ' + pl(over.length, 'przekroczona', 'przekroczone', 'przekroczonych'), 'kpi', over.length ? 'warn' : '']],
      a: hi.slice(0, 4).map(function (r) { return ['Wysokie ryzyko: ' + (r.n || ''), 'ana', 'warn']; })
        .concat(over.slice(0, 3).map(function (b) { return ['Budżet przekroczony: ' + (b.n || ''), 'kpi', 'warn']; }))
    };
  };

  /* ---- widok pulpitu ---- */
  function view(v, d) {
    var projs = areaProjects(d[0]), tasks = 0, done = 0;
    projs.forEach(function (p) { (p.tasks || []).forEach(function (t) { tasks++; if (t.st === 'Gotowe') done++; }); });
    var spec = BUILD[d[0]] ? safe(BUILD[d[0]], { k: [], a: [] }) : { k: [], a: [] };
    var al = allowedNow();
    /* liczby i zaległości tylko z modułów, do których użytkownik ma dostęp (pulpit nie ujawnia więcej niż moduły) */
    var okP = function (p) { return !p || al.indexOf(p) >= 0; };
    spec.k = (spec.k || []).filter(function (k) { return okP(k[3]); }); spec.a = (spec.a || []).filter(function (a) { return okP(a[1]); });
    var seeP = okP('pj_' + d[0]);
    var kpis = (seeP ? [['Projekty działu', String(projs.length), projs.length ? (tasks - done) + ' otwartych zadań w projektach' : 'żaden projekt nie jest przypisany do obszaru „' + d[1] + '”', 'pj_' + d[0], '']] : []).concat(spec.k);
    var tone = { bad: 'var(--bad)', warn: 'var(--warn,#b26b00)' };
    var kHtml = kpis.map(function (k) {
      var go = k[3] && al.indexOf(k[3]) >= 0, st = k[4] && tone[k[4]] ? ' style="border-color:' + tone[k[4]] + '"' : '';
      var inner = '<span>' + esc2(k[0]) + '</span><b' + (k[4] && tone[k[4]] ? ' style="color:' + tone[k[4]] + '"' : '') + '>' + esc2(k[1]) + '</b><em>' + esc2(k[2] || '') + '</em>';
      return go ? '<button type="button" class="kpi dd-k"' + st + ' data-ddp="' + esc2(k[3]) + '" title="Otwórz: ' + esc2(name(k[3])) + '">' + inner + '</button>' : '<div class="kpi dd-k"' + st + '>' + inner + '</div>';
    }).join('');
    var aHtml = (spec.a || []).slice(0, 8).map(function (a) {
      var go = a[1] && al.indexOf(a[1]) >= 0;
      return (go ? '<button type="button" class="dd-a" data-ddp="' + esc2(a[1]) + '"' : '<div class="dd-a"') + ' data-t="' + esc2(a[2] || '') + '"><span class="dd-dot" aria-hidden="true"></span><span>' + esc2(a[0]) + '</span>' + (go ? '<i aria-hidden="true">›</i></button>' : '</div>');
    }).join('');
    var pHtml = !seeP ? '' : projs.slice(0, 6).map(function (p) {
      var t = (p.tasks || []).length, dn = (p.tasks || []).filter(function (x) { return x.st === 'Gotowe'; }).length, pc = t ? Math.round(dn / t * 100) : 0;
      var go = al.indexOf('pj_' + d[0]) >= 0;
      return '<' + (go ? 'button type="button" data-ddp="pj_' + d[0] + '"' : 'div') + ' class="dd-p"><span class="dd-pn">' + esc2(p.name) + '</span><span class="dd-pb" role="img" aria-label="Postęp ' + pc + '%"><i style="width:' + pc + '%"></i></span><span class="dd-pc">' + pc + '%</span></' + (go ? 'button' : 'div') + '>';
    }).join('');
    var mods = d[3].filter(function (m) { return al.indexOf(m) >= 0; });
    if (al.indexOf('an_' + d[0]) >= 0) mods = mods.concat('an_' + d[0]);
    var mHtml = mods.filter(function (m) { return !(window.bosPrep && window.bosPrep(m)); }).map(function (m) { return '<button type="button" class="btn g dd-m" data-ddp="' + esc2(m) + '">' + esc2(name(m)) + '</button>'; }).join('');
    var noData = !BUILD[d[0]];
    v.innerHTML = '<div class="dd" data-keep>' +
      '<p class="dd-lead">Najważniejsze liczby działu <b>' + esc2(d[1]) + '</b> (' + esc2(d[2]) + '). Wybierz liczbę, aby przejść do modułu.</p>' +
      (kHtml ? '<div class="kpis">' + kHtml + '</div>' : '') +
      (!kHtml && BUILD[d[0]] ? '<p class="dd-note">Liczby z modułów tego działu widzą osoby, które nimi zarządzają. Skorzystaj ze skrótów do modułów poniżej.</p>' : '') +
      '<h3 class="sec">Wymaga uwagi</h3>' +
      (aHtml ? '<div class="dd-list">' + aHtml + '</div>' : '<div class="empty"><h3>Nic nie wymaga uwagi</h3>Gdy pojawi się zaległość lub termin, zobaczysz to tutaj.</div>') +
      (pHtml ? '<h3 class="sec">Projekty działu</h3><div class="dd-list">' + pHtml + '</div>' : '') +
      (noData ? '<p class="dd-note">Moduły tego działu jeszcze nie zbierają własnych danych, więc pulpit pokazuje tylko projekty. Gdy moduły dostaną dane, pojawią się tu ich liczby.</p>' : '') +
      (mHtml ? '<h3 class="sec">Moduły działu</h3><div class="row dd-mods">' + mHtml + '</div>' : '') + '</div>';
    v.querySelectorAll('[data-ddp]').forEach(function (b) { b.onclick = function () { S.ctx = null; S.cxLast = undefined; S.panel = b.dataset.ddp; save(); renderApp(); }; });
  }

  /* ---- uprawnienia: panel widzi każdy, kto ma dostęp do któregokolwiek modułu działu (także przez ACL i granty) ---- */
  window.bosDdMir = function (l) {
    if (!Array.isArray(l)) return l;
    var add = [];
    DEPTS.forEach(function (d) { if (l.indexOf(pid(d)) < 0 && d[3].some(function (m) { return l.indexOf(m) >= 0; })) add.push(pid(d)); });
    return add.length ? l.concat(add) : l;
  };

  /* ---- rejestracja paneli ---- */
  var roleList = Object.keys(ROLES).filter(function (r) { return Array.isArray(ROLES[r]); });
  DEPTS.forEach(function (d) {
    var roles = roleList.filter(function (r) { return d[3].some(function (m) { return ROLES[r].indexOf(m) >= 0; }); }).concat(['Administrator']);
    K.panel(pid(d), 'Pulpit · ' + d[1], roles, function (v) { view(v, d); });
    try { NVPATH[pid(d)] = d[2] + ' → ' + d[1]; } catch (e) { }
    try { mnMK[pid(d)] = 'pulpit ' + d[1].toLowerCase() + ' dział podsumowanie liczby wskaźniki'; } catch (e) { }
    try { v5tips[pid(d)] = 'Pulpit działu ' + d[1] + ': najważniejsze liczby z modułów działu, zaległości i skróty.'; } catch (e) { }
  });

  /* ---- menu: „Pulpit” jako pierwsza pozycja grupy działu (domyślne menu i zapisane menu użytkowników) ---- */
  function has(a, id) { return a.some(function (n) { return n.k === 'p' ? n.p === id : has(n.c || [], id); }); }
  function ins(t) {
    (function walk(a) {
      a.forEach(function (n) {
        if (n.k !== 'g') return;
        var d = DEPTS.filter(function (x) { return x[0] === n.id; })[0];
        if (d && Array.isArray(n.c) && !has(n.c, pid(d))) n.c.unshift({ id: 'p_' + pid(d), k: 'p', p: pid(d), n: 'Pulpit ' + d[1] });
        if (n.c) walk(n.c);
      });
    })(t);
    return t;
  }
  var od = mnDef;
  mnDef = function () { return ins(od.apply(this, arguments)); };
  var orn = renderApp;
  renderApp = function () {
    var B = S && S.biz;
    if (B && !S.setup && B.ddM !== 1) {
      try { [B.menu].concat(Object.keys(B.mnu || {}).map(function (k) { return B.mnu[k]; })).forEach(function (m) { if (m && Array.isArray(m.t)) ins(m.t); }); } catch (e) { }
      B.ddM = 1;
    }
    return orn.apply(this, arguments);
  };

  /* ---- style ---- */
  var css = document.createElement('style');
  css.textContent = [
    'html body .dd-lead{margin:0 0 14px;color:var(--mut)}',
    'html body .dd-k{cursor:default}',
    'html body button.dd-k{cursor:pointer;font:inherit;color:inherit;width:100%}',
    'html body button.dd-k:hover{border-color:var(--ac)}',
    'html body button.dd-k:focus-visible,html body .dd-a:focus-visible,html body .dd-p:focus-visible{outline:2px solid var(--ac);outline-offset:2px}',
    'html body .dd-k em{display:block;font-style:normal;font-size:12px;color:var(--mut);margin-top:4px}',
    'html body .dd-list{display:grid;gap:8px;margin:0 0 6px}',
    'html body .dd-a,html body .dd-p{display:flex;align-items:center;gap:10px;min-height:44px;padding:10px 14px;border:1px solid var(--line);border-radius:14px;background:var(--sf);font:inherit;color:inherit;text-align:left;width:100%}',
    'html body button.dd-a,html body button.dd-p{cursor:pointer}',
    'html body button.dd-a:hover,html body button.dd-p:hover{border-color:var(--ac)}',
    'html body .dd-a>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}',
    'html body .dd-a i{font-style:normal;color:var(--mut);font-size:20px;line-height:1}',
    'html body .dd-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--mut)}',
    'html body .dd-a[data-t=bad] .dd-dot{background:var(--bad)}html body .dd-a[data-t=warn] .dd-dot{background:var(--warn,#b26b00)}',
    'html body .dd-pn{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:600}',
    'html body .dd-pb{flex:0 0 90px;height:8px;border-radius:99px;background:var(--line);overflow:hidden}html body .dd-pb i{display:block;height:100%;background:var(--ac)}',
    'html body .dd-pc{flex:none;min-width:38px;text-align:right;font-variant-numeric:tabular-nums;color:var(--mut)}',
    'html body .dd-note{color:var(--mut);font-size:13px;margin:12px 0}',
    'html body .dd-mods{flex-wrap:wrap;gap:8px}',
    '@media(max-width:520px){html body .dd-pb{flex-basis:56px}}'
  ].join('\n');
  document.head.appendChild(css);
})();
