/* Ekran „Chcę zrobić” (jedyne miejsce, które go rysuje): wyszukiwarka, ulubione i ostatnie, „Moja lista”,
   zadania i procedury firmy, kafelki kategorii. Dokłada też pozycje z listy do „Moich zadań” i kalendarza.
   Dane (w S.biz):
   - wl  = [{k, u, r, due}]  czynności z katalogu WTD (k = numer w katalogu; nowe dopisujemy tylko na końcu),
   - wlo = [{o, u, r, due, by}]  zadania i procedury firmy (by = kto przypisał),
   - own = zadania i procedury firmy, wtFav = { osoba: [id] }, procLog = postęp osób (pisze też mod/proc.js).
   u = osoba (S.uid), a bez logowania osobnego 'r:<rola>'. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;
  var list = function () { return S.biz.own = S.biz.own || []; };
  var wl = function () { return (S.biz.wl = S.biz.wl || []); };
  var wlo = function () { return (S.biz.wlo = S.biz.wlo || []); };
  var uid = function () { return 'o' + Date.now().toString(36) + Math.floor(Math.random() * 1e3); };
  var pn = function (id) { var p = PANELS.filter(function (x) { return x[0] === id; })[0]; return p ? p[1] : ''; };
  var panelOpts = function (cur) { var al = allowed(); return '<option value="">— bez przejścia —</option>' + PANELS.filter(function (p) { return al.indexOf(p[0]) >= 0; }).map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === cur ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join(''); };
  var key = function (id) { return 'bos_proc_' + (S.id || '') + '_' + id; };
  var done = function (id) { try { return JSON.parse(K.get(key(id)) || '[]'); } catch (e) { return []; } };
  var who = function () { return S.uid || 'r:' + S.role; };
  var myName = function () { var m = typeof me === 'function' ? me() : null; return m ? m.n : S.role; };
  var isMine = function (x) { return x.u ? x.u === who() : x.r === S.role; };
  var ownOf = function (id) { return list().filter(function (x) { return x.id === id; })[0]; };
  var mineWl = function () { return wl().filter(function (x) { return isMine(x) && WTD[x.k]; }); };
  var mineWo = function () { return wlo().filter(function (x) { return isMine(x) && ownOf(x.o); }); };
  /* zadania firmy układają osoby zarządzające; pozostali je wykonują i dodają do swojej listy */
  var canEdit = function () { return !S.pv && ['Administrator', 'Prezes', 'HR', 'Kierownik projektu'].indexOf(S.role) >= 0; };
  var now = function () { return TODAY + ' ' + new Date().toTimeString().slice(0, 5); };

  /* ---- czynności budowlane i własne sprawy ---- */
  var click = function (sel, miss) { return function () { var b = document.querySelector(sel); if (b) b.click(); else if (miss) toast(miss); }; };
  var NOSITE = 'Najpierw dodaj projekt budowlany i włącz w nim ten moduł';
  [['Na budowie', 'Zgłosić usterkę', 'dzis', 0, click('#dzU', NOSITE)],
    ['Na budowie', 'Dodać wpis do dziennika budowy', 'dzis', 0, click('#dzW', NOSITE)],
    ['Na budowie', 'Dodać zdjęcie z budowy', 'dzis', 0, click('#dzF', NOSITE)],
    ['Na budowie', 'Wpisać obecność i czas pracy', 'dzis', 0, click('#dzA', NOSITE)],
    ['Moje sprawy', 'Złożyć wniosek o urlop', 'wnk', 0, click('[data-wnt="urlop"]')],
    ['Moje sprawy', 'Zgłosić uszkodzony sprzęt', 'myeq', 0, 0]
  ].forEach(function (a) { WTD.push(a); });
  /* dodatkowe słowa, po których czynność ma się znaleźć */
  var WORDS = {
    'Dodać fakturę': 'faktura rachunek koszt ksef', 'Napisać umowę': 'umowa kontrakt', 'Dodać towar': 'magazyn materiał', 'Zgłosić usterkę': 'usterka wada naprawa', 'Dodać wpis do dziennika budowy': 'dziennik notatka', 'Dodać zdjęcie z budowy': 'foto aparat',
    'Wpisać obecność i czas pracy': 'obecność godziny brygada lista', 'Złożyć wniosek o urlop': 'urlop wolne', 'Zgłosić uszkodzony sprzęt': 'narzędzie ekwipunek wymiana zepsute', 'Dodać pracownika': 'zatrudnić osoba'
  };
  var CATS = ['Na budowie', 'Moje sprawy', 'Projekty', 'Finanse', 'Zakupy', 'Magazyn', 'Sprzedaż', 'HR', 'Prawo', 'Szkolenia', 'Marketing', 'Strategia', 'Procesy', 'Nowy biznes', 'Pomoc'];
  var CICO = { 'Na budowie': 'dzis', 'Moje sprawy': 'wnk', 'Projekty': 'prj', 'Finanse': 'fin', 'Zakupy': 'buy', 'Magazyn': 'wh', 'Sprzedaż': 'sal', 'HR': 'hr', 'Prawo': 'leg', 'Szkolenia': 'lrn', 'Marketing': 'mkt', 'Strategia': 'org', 'Procesy': 'prc', 'Nowy biznes': 'bb', 'Pomoc': 'it' };
  var avail = function () { var al = allowed(); return WTD.map(function (w, i) { return { i: i, cat: w[0], t: w[1], p: w[2] }; }).filter(function (a) { return al.indexOf(a.p) >= 0; }); };

  /* ---- szukanie: bez polskich znaków i końcówek ---- */
  var norm = function (s) { return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  function hit(q, hay) {
    var h = norm(hay);
    return norm(q).split(/\s+/).filter(Boolean).every(function (t) { return h.indexOf(t.length > 4 ? t.slice(0, -1) : t) >= 0; });
  }

  var pl = function (n, one, few, many) { return n + ' ' + (n === 1 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many); };
  var steps = function (n) { return pl(n, 'krok', 'kroki', 'kroków'); };

  /* ---- daty ---- */
  function nice(d) {
    if (!d) return 'Bez terminu';
    if (d === TODAY) return 'Dziś';
    if (d === K.add(TODAY, 1)) return 'Jutro';
    var x = new Date(d + 'T12:00:00'), o = { day: 'numeric', month: 'long' };
    if (d.slice(0, 4) !== TODAY.slice(0, 4)) o.year = 'numeric';
    return x.toLocaleDateString('pl-PL', o);
  }

  /* ---- okno „Do kiedy?” ---- */
  function ask(title, cur, okText, cb) {
    var h = '<h3>Do kiedy?</h3><p style="color:var(--mut);margin-top:0">' + esc(title) + '</p>' +
      '<div class="wd-ch" data-keep><button type="button" class="btn g sm" data-wd="' + TODAY + '">Dziś</button>' +
      '<button type="button" class="btn g sm" data-wd="' + K.add(TODAY, 1) + '">Jutro</button>' +
      '<button type="button" class="btn g sm" data-wd="' + K.add(TODAY, 7) + '">Za tydzień</button></div>' +
      '<label for="wdD">Własny termin</label><div data-keep><input type="date" id="wdD" value="' + esc(cur || '') + '" style="max-width:100%"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="wdOk">' + okText + '</button>' +
      '<button class="btn g" id="wdNo">Bez terminu</button><button class="btn g" id="wdX">Anuluj</button></div>';
    open(h);
    var inp = K.el('wdD');
    document.querySelectorAll('[data-wd]').forEach(function (b) { b.onclick = function () { inp.value = b.dataset.wd; document.querySelectorAll('[data-wd]').forEach(function (x) { x.classList.toggle('g', x !== b); }); }; });
    K.el('wdOk').onclick = function () { var d = inp.value; if (!d) { toast('Wybierz termin albo „Bez terminu”'); inp.focus(); return; } close(); cb(d); };
    K.el('wdNo').onclick = function () { close(); cb(''); };
    K.el('wdX').onclick = close;
  }

  /* ---- okno procedury: co robić krok po kroku ---- */
  function run(o) {
    var steps = o.steps || [], d = done(o.id);
    var h = '<h3>' + esc(o.t) + '</h3>' + (o.d ? '<p style="color:var(--mut);white-space:pre-wrap">' + esc(o.d) + '</p>' : '');
    if (steps.length) {
      h += '<ol style="padding-left:0;list-style:none;margin:12px 0">' + steps.map(function (s, i) {
        return '<li class="bos-chk" style="align-items:flex-start"><input type="checkbox" id="prc' + i + '" data-st="' + i + '"' + (d.indexOf(i) >= 0 ? ' checked' : '') + '><label for="prc' + i + '" style="flex:1;margin:0"><b>' + (i + 1) + '.</b> ' + esc(s.t) + '</label>' + (s.p && pn(s.p) ? '<button type="button" class="btn g sm" data-go="' + s.p + '">Otwórz: ' + esc(pn(s.p)) + '</button>' : '') + '</li>';
      }).join('') + '</ol><div id="prcS" role="status" style="font-size:13px;color:var(--mut)"></div>';
    }
    h += '<div class="row" style="margin-top:14px">' + (o.p && pn(o.p) ? '<button class="btn" id="prcGo">Otwórz: ' + esc(pn(o.p)) + '</button>' : '') + (steps.length ? '<button class="btn g" id="prcRs">Zacznij od nowa</button>' : '') + '<button class="btn g" id="prcX">Zamknij</button></div>';
    open(h);
    var upd = function () {
      var n = document.querySelectorAll('[data-st]:checked').length, t = K.el('prcS'); if (t) t.textContent = 'Zrobione: ' + n + ' z ' + steps.length + (n === steps.length ? '. Procedura zakończona.' : '');
    };
    document.querySelectorAll('[data-st]').forEach(function (c) { c.onchange = function () { var a = []; document.querySelectorAll('[data-st]:checked').forEach(function (x) { a.push(+x.dataset.st); }); K.set(key(o.id), JSON.stringify(a)); upd(); }; });
    document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { close(); K.go(b.dataset.go); }; });
    K.el('prcX').onclick = close;
    if (K.el('prcGo')) K.el('prcGo').onclick = function () { close(); K.go(o.p); };
    if (K.el('prcRs')) K.el('prcRs').onclick = function () { K.set(key(o.id), '[]'); run(o); };
    if (steps.length) upd();
  }

  window.bosOwnRun = run;

  /* ---- edycja ---- */
  function edit(id) {
    var o = list().filter(function (x) { return x.id === id; })[0] || { id: uid(), t: '', d: '', p: '', steps: [] }, isNew = !list().some(function (x) { return x.id === o.id; });
    var steps = (o.steps || []).map(function (s) { return { t: s.t || '', p: s.p || '', d: s.d || '', u: s.u || '', rep: s.rep > 1 ? s.rep : 2, mode: s.ra ? 'a' : (s.rep > 1 ? 'n' : '1'), rl: s.rl || '' }; });
    var sync = function () {
      document.querySelectorAll('[data-sr]').forEach(function (e) {
        var i = +e.dataset.sr, w = document.querySelector('[data-srw="' + i + '"]'); if (w) w.style.display = steps[i].mode === '1' ? 'none' : '';
        var n = document.querySelector('[data-snw="' + i + '"]'); if (n) n.style.display = steps[i].mode === 'n' ? '' : 'none';
      });
    };
    var draw = function () {
      K.el('owS').innerHTML = steps.map(function (s, i) {
        return '<div class="pc-es" data-keep style="border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:8px 0">' +
          '<div class="row" style="align-items:center;gap:6px;flex-wrap:nowrap"><b style="flex:none;width:24px">' + (i + 1) + '.</b><input style="flex:1;min-width:0" data-sx="' + i + '" value="' + esc(s.t) + '" placeholder="Tytuł kroku (co zrobić)" aria-label="Tytuł kroku ' + (i + 1) + '">' +
          '<button type="button" class="btn g sm" style="flex:none;width:44px;padding:0" data-su="' + i + '" aria-label="Przesuń krok ' + (i + 1) + ' wyżej"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="btn g sm" style="flex:none;width:44px;padding:0" data-sd="' + i + '" aria-label="Skasuj krok ' + (i + 1) + '">✕</button></div>' +
          '<label for="sdsc' + i + '">Opis: co dokładnie zrobić, na co uważać</label><textarea id="sdsc' + i + '" data-sds="' + i + '" style="width:100%;min-height:56px;font:inherit">' + esc(s.d) + '</textarea>' +
          '<div class="fg"><div><label for="spn' + i + '">Przejdź do zakładki aplikacji</label><select id="spn' + i + '" data-sp="' + i + '">' + panelOpts(s.p) + '</select></div>' +
          '<div><label for="sur' + i + '">Link zewnętrzny (https://)</label><input id="sur' + i + '" type="url" data-sl2="' + i + '" value="' + esc(s.u) + '" placeholder="https://"></div></div>' +
          '<div class="fg"><div><label for="srp' + i + '">Powtarzanie</label><select id="srp' + i + '" data-sr="' + i + '"><option value="1"' + (s.mode === '1' ? ' selected' : '') + '>Bez powtórzeń</option><option value="n"' + (s.mode === 'n' ? ' selected' : '') + '>Stała liczba razy</option><option value="a"' + (s.mode === 'a' ? ' selected' : '') + '>Pytaj po każdym razie (Powtórz / Następny krok)</option></select></div>' +
          '<div data-snw="' + i + '"><label for="snn' + i + '">Ile razy</label><input id="snn' + i + '" type="number" inputmode="numeric" min="2" max="99" data-sn="' + i + '" value="' + s.rep + '"></div>' +
          '<div data-srw="' + i + '"><label for="srl' + i + '">Nazwa powtórzenia</label><input id="srl' + i + '" data-srl="' + i + '" value="' + esc(s.rl) + '" placeholder="np. Piętro, Ściana, Pomieszczenie"></div></div></div>';
      }).join('');
      var q = function (sel, f) { document.querySelectorAll(sel).forEach(f); };
      q('[data-sx]', function (e) { e.oninput = function () { steps[+e.dataset.sx].t = e.value; }; });
      q('[data-sds]', function (e) { e.oninput = function () { steps[+e.dataset.sds].d = e.value; }; });
      q('[data-sp]', function (e) { e.onchange = function () { steps[+e.dataset.sp].p = e.value; }; });
      q('[data-sl2]', function (e) { e.oninput = function () { steps[+e.dataset.sl2].u = e.value.trim(); }; });
      q('[data-sr]', function (e) { e.onchange = function () { steps[+e.dataset.sr].mode = e.value; sync(); }; });
      q('[data-sn]', function (e) { e.oninput = function () { steps[+e.dataset.sn].rep = parseInt(e.value, 10) || 2; }; });
      q('[data-srl]', function (e) { e.oninput = function () { steps[+e.dataset.srl].rl = e.value; }; });
      q('[data-su]', function (e) { e.onclick = function () { var i = +e.dataset.su; if (i > 0) { var t = steps[i]; steps[i] = steps[i - 1]; steps[i - 1] = t; draw(); } }; });
      q('[data-sd]', function (e) { e.onclick = function () { steps.splice(+e.dataset.sd, 1); draw(); }; });
      sync();
    };
    open('<h3>' + (isNew ? 'Nowe zadanie lub procedura' : 'Edycja') + '</h3><div class="bos-note" style="font-size:13px">Wpisz, co pracownik ma zrobić. Dodaj kroki, jeśli to procedura. Każdy krok może mieć opis, przejście do zakładki aplikacji albo link zewnętrzny oraz powtórzenia (np. „Piętro 3 z 10”).</div>' +
      '<label for="owT">Nazwa (np. „Rozliczyć budowę po odbiorze”)</label><input id="owT" value="' + esc(o.t) + '">' +
      '<label for="owD">Opis, na co zwrócić uwagę</label><textarea id="owD" style="width:100%;min-height:70px;font:inherit">' + esc(o.d || '') + '</textarea>' +
      '<label for="owP">Po wybraniu „Zrób to” otwórz zakładkę (gdy nie ma kroków)</label><select id="owP">' + panelOpts(o.p) + '</select>' +
      '<h3 class="sec">Kroki procedury</h3><div id="owS"></div><div class="row"><button type="button" class="btn g sm" id="owA">Dodaj krok</button></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="owOk">Gotowe</button><button class="btn g" id="owX">Anuluj</button></div>');
    draw();
    K.el('owA').onclick = function () { steps.push({ t: '', p: '', d: '', u: '', rep: 2, mode: '1', rl: '' }); draw(); var i = document.querySelectorAll('[data-sx]'); if (i.length) i[i.length - 1].focus(); };
    K.el('owX').onclick = close;
    K.el('owOk').onclick = function () {
      var t = K.el('owT').value.trim(); if (!t) { toast('Wpisz nazwę'); K.el('owT').focus(); return; }
      o.t = t; o.d = K.el('owD').value.trim(); o.p = K.el('owP').value; var bad = null, out = [];
      steps.forEach(function (s, i) {
        if (!s.t.trim()) return;
        if (s.u && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(s.u)) { bad = bad || { i: i, m: 'Link w kroku ' + (i + 1) + ' musi zaczynać się od https://', f: 'sur' + i }; return; }
        if (s.mode === 'n' && !(s.rep >= 2 && s.rep <= 99)) { bad = bad || { i: i, m: 'Liczba powtórzeń w kroku ' + (i + 1) + ' to 2–99', f: 'snn' + i }; return; }
        var r = { t: s.t.trim(), p: s.p }; if (s.d.trim()) r.d = s.d.trim(); if (s.u) r.u = s.u;
        if (s.mode === 'n') r.rep = s.rep; else if (s.mode === 'a') r.ra = true;
        if (s.mode !== '1' && s.rl.trim()) r.rl = s.rl.trim().slice(0, 30);
        out.push(r);
      });
      if (bad) { toast(bad.m); var fe = K.el(bad.f); if (fe) fe.focus(); return; }
      o.steps = out;
      if (isNew) list().push(o);
      save(); close(); wtdp();
      toast(isNew ? 'Dodano do zadań firmy' : 'Zapisano');
    };
  }

  /* ---- gotowe procedury na start ---- */
  var TPL = [
    ['Odbiór łazienki', 'Sprawdzenie przed przekazaniem inwestorowi.', ['Spadki posadzki do odpływu (próba wodą)', 'Szczelność podejść i syfonów', 'Płytki: piony, poziomy, brak pustych miejsc', 'Fugi i silikon bez przerw', 'Armatura i biały montaż: mocowanie i działanie', 'Wentylacja działa', 'Zdjęcia i wpis usterek']],
    ['Przed betonowaniem', 'Lista kontrolna przed zamówieniem i wylaniem betonu.', ['Zbrojenie zgodne z projektem (średnice, rozstaw, zakłady)', 'Otulina i podkładki dystansowe', 'Deskowanie: wymiary, podparcie, szczelność', 'Przepusty i instalacje w stropie lub fundamencie', 'Odbiór zbrojenia i wpis do dziennika budowy', 'Zamówienie betonu: klasa, ilość, godzina', 'Pogoda i sposób pielęgnacji betonu']],
    ['BHP nowego pracownika', 'Zanim nowa osoba zacznie pracę na budowie.', ['Aktualne badania lekarskie', 'Szkolenie wstępne BHP: instruktaż ogólny', 'Instruktaż stanowiskowy', 'Informacja o ryzyku zawodowym (podpisana)', 'Wydane środki ochrony: kask, obuwie, kamizelka', 'Pokazane drogi ewakuacji, apteczka, gaśnice', 'Uprawnienia do maszyn i prac na wysokości']]
  ];
  function templates() {
    open('<h3>Gotowe procedury</h3><p style="color:var(--mut);margin-top:0">To punkt wyjścia. Po dodaniu dopasuj kroki do swojej firmy.</p>' +
      TPL.map(function (t, i) { var has = list().some(function (o) { return o.t === t[0]; }); return '<div class="wtc-row"><span class="wtc-main" style="cursor:default"><b>' + esc(t[0]) + '</b><small>' + steps(t[2].length) + ' · ' + esc(t[1]) + '</small></span><button type="button" class="btn g sm" data-tpl="' + i + '"' + (has ? ' disabled' : '') + '>' + (has ? 'Dodana' : 'Dodaj') + '</button></div>'; }).join('') +
      '<div class="row" style="margin-top:14px"><button class="btn g" id="tplX">Zamknij</button></div>');
    K.el('tplX').onclick = close;
    document.querySelectorAll('[data-tpl]').forEach(function (b) {
      b.onclick = function () { var t = TPL[+b.dataset.tpl]; list().push({ id: uid(), t: t[0], d: t[1], p: '', steps: t[2].map(function (s) { return { t: s, p: '' }; }) }); save(); b.disabled = true; b.textContent = 'Dodana'; wtdp(); };
    });
  }

  /* ---- przypisanie osobie i postęp zespołu ---- */
  function assign(o) {
    var P = PP();
    if (!P.length) { toast('Najpierw dodaj pracowników w HR'); return; }
    open('<h3>Przypisz osobie</h3><p style="color:var(--mut);margin-top:0">' + esc(o.t) + '</p>' +
      '<label for="asW">Osoba</label><select id="asW">' + P.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.n) + ' (' + esc(p.role || '') + ')</option>'; }).join('') + '</select>' +
      '<label for="asD">Termin (można zostawić pusty)</label><input type="date" id="asD" min="' + TODAY + '">' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="asOk">Przypisz</button><button class="btn g" id="asX">Anuluj</button></div>');
    K.el('asX').onclick = close;
    K.el('asOk').onclick = function () {
      var p = P.filter(function (x) { return x.id === K.el('asW').value; })[0]; if (!p) return;
      var d = K.el('asD').value, e = wlo().filter(function (x) { return x.o === o.id && x.u === p.id; })[0];
      if (e) { e.due = d; e.by = myName(); } else wlo().push({ o: o.id, u: p.id, due: d, by: myName() });
      var log = logOf(o.id); if (log[p.id]) delete log[p.id].done;
      (S.biz.nt = S.biz.nt || []).unshift({ to: p.n, msg: 'Nowe zadanie: ' + o.t + (d ? ', do ' + nice(d) : ''), d: TODAY, r: 0 });
      save(); close(); wtdp(); toast('Przypisano: ' + p.n);
    };
  }
  function logOf(id) { var L = S.biz.procLog = S.biz.procLog || {}; return L[id] = L[id] || {}; }
  function teamRows(o) {
    var log = (S.biz.procLog || {})[o.id] || {}, seen = {}, names = {};
    PP().forEach(function (p) { names[p.id] = p.n; });
    var rows = wlo().filter(function (x) { return x.o === o.id && x.by && x.u; }).map(function (x) { seen[x.u] = 1; return { u: x.u, n: names[x.u] || x.u, due: x.due, as: 1, l: log[x.u] }; });
    Object.keys(log).forEach(function (u) { if (!seen[u]) rows.push({ u: u, n: names[u] || log[u].n || u, l: log[u] }); });
    return rows;
  }
  function team(o) {
    var rows = teamRows(o);
    open('<h3>Postęp zespołu</h3><p style="color:var(--mut);margin-top:0">' + esc(o.t) + '</p>' + (rows.length ? rows.map(function (r) {
      var l = r.l || {}, st = l.done ? 'zrobione ' + nice(l.done) : l.of ? 'krok ' + Math.min(l.i + 1, l.of) + ' z ' + l.of + ' · ' + l.p + '%' + (l.at ? ' · ostatnio ' + l.at.split('-').reverse().join('.') : '') : 'jeszcze nie zaczęte';
      if (!l.done && l.of && l.p >= 100) st = 'procedura ukończona';
      return '<div class="wtc-row"><span class="wtc-main" style="cursor:default"><b>' + esc(r.n) + '</b><small>' + esc(st) + (r.as && r.due && !l.done ? ' · termin: ' + esc(nice(r.due)) : '') + '</small></span></div>';
    }).join('') : '<p class="wtc-empty">Nikt jeszcze nie ma tego zadania.</p>') + '<p style="color:var(--mut);font-size:13px">Postęp z innego urządzenia pojawia się po synchronizacji danych firmy.</p><div class="row" style="margin-top:10px"><button class="btn g" id="tmX">Zamknij</button></div>');
    K.el('tmX').onclick = close;
  }

  /* ---- uruchamianie, lista, ulubione ---- */
  var recKey = function () { return 'bos_wtdr_' + (S.id || '') + '_' + who(); };
  var recent = function () { try { return JSON.parse(K.get(recKey()) || '[]'); } catch (e) { return []; } };
  var favs = function () { var f = S.biz.wtFav = S.biz.wtFav || {}; return f[who()] = f[who()] || []; };
  var used = function (id) { K.set(recKey(), JSON.stringify([id].concat(recent().filter(function (x) { return x !== id; })).slice(0, 4))); };
  var idOf = function (i) { return 'c:' + WTD[i][1]; };
  var byId = function (id) {
    if (id.indexOf('c:') === 0) { var a = avail().filter(function (x) { return 'c:' + x.t === id; })[0]; return a ? { id: id, t: a.t, i: a.i } : null; }
    var o = ownOf(id.slice(2)); return o ? { id: id, t: o.t, o: o.id } : null;
  };
  function runAct(i) { used(idOf(i)); runW(i); }
  function runOwn(id) {
    var o = ownOf(id); if (!o) return; used('o:' + id);
    if (!(o.steps || []).length && o.p && !o.d) { K.go(o.p); return; }
    (window.bosOwnRun || run)(o);
  }
  function addAct(i) {
    if (mineWl().some(function (x) { return x.k === i; })) { toast('Już jest na Twojej liście'); return; }
    ask(WTD[i][1], '', 'Dodaj do listy', function (d) { var e = { k: i, r: S.role, u: who(), due: d }; wl().push(e); save(); fresh = e; wtdp(); toast(d ? 'Dodano do listy, termin: ' + nice(d) : 'Dodano do listy'); });
  }
  function addOwn(id) {
    var o = ownOf(id); if (!o) return;
    if (mineWo().some(function (x) { return x.o === id; })) { toast('Już jest na Twojej liście'); return; }
    ask(o.t, '', 'Dodaj do listy', function (d) { var e = { o: id, r: S.role, u: who(), due: d }; wlo().push(e); save(); fresh = e; wtdp(); toast(d ? 'Dodano do listy, termin: ' + nice(d) : 'Dodano do listy'); });
  }
  function finish(kind, e, redraw) {
    var arr = kind === 'c' ? wl() : wlo(), i = arr.indexOf(e); if (i < 0) return;
    arr.splice(i, 1);
    var undoLog = null;
    if (kind === 'o') {
      var log = logOf(e.o), before = log[who()] ? JSON.parse(JSON.stringify(log[who()])) : null;
      log[who()] = Object.assign({ n: myName() }, log[who()] || {}, { done: TODAY });
      var note = null;
      if (e.by && e.by !== myName()) { note = { to: e.by, msg: myName() + ' – zrobione: ' + (ownOf(e.o) || {}).t, d: TODAY, r: 0 }; (S.biz.nt = S.biz.nt || []).unshift(note); }
      undoLog = function () { if (before) log[who()] = before; else delete log[who()]; if (note) { var j = S.biz.nt.indexOf(note); if (j >= 0) S.biz.nt.splice(j, 1); } };
    }
    save(); redraw();
    toast('Zrobione, zdjęte z listy', { action: { label: 'Cofnij', run: function () { arr.splice(Math.min(i, arr.length), 0, e); if (undoLog) undoLog(); save(); fresh = e; redraw(); } } });
  }
  function due(e, title, redraw) { ask(title, e.due, 'Zapisz termin', function (d) { e.due = d; save(); fresh = e; redraw(); toast(d ? 'Termin: ' + nice(d) : 'Usunięto termin'); }); }

  /* ---- styl ---- */
  var css = document.createElement('style');
  css.textContent =
    '#wtc{display:block}#wtc .wtc-s{display:block;width:100%;max-width:560px;margin:0 0 14px}' +
    '#wtc h3.sec{margin:20px 0 8px}#wtc h3.sec:first-of-type{margin-top:8px}' +
    '.wtc-g{margin:10px 0 4px;font-size:13px;font-weight:600;color:var(--mut)}.wtc-g.bad{color:var(--bad)}' +
    '.wtc-row{display:flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--sf);border-radius:14px;padding:4px 8px 4px 4px;margin:0 0 8px;transition:border-color .15s,opacity .2s,transform .2s}' +
    '.wtc-row:hover{border-color:color-mix(in srgb,var(--ac) 55%,var(--line))}' +
    '.wtc-main{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:48px;justify-content:center;padding:6px 10px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;border-radius:10px;overflow-wrap:anywhere}' +
    '.wtc-main small{color:var(--mut);font-size:12px}' +
    '.wtc-i{flex:none;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:12px;background:none;color:var(--mut);cursor:pointer}' +
    '.wtc-i:hover{background:color-mix(in srgb,var(--mut) 14%,transparent)}.wtc-i[aria-pressed=true]{color:#e0a100}.wtc-i[aria-pressed=true] path{fill:currentColor}' +
    '.wtc-i svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
    '.wtc-ok{border:2px solid var(--line);border-radius:50%;width:28px;height:28px;margin:8px}.wtc-ok svg{width:16px;height:16px;opacity:0;transition:opacity .15s}.wtc-ok:hover,.wtc-ok:focus-visible{border-color:var(--ok);color:var(--ok)}.wtc-ok:hover svg,.wtc-ok:focus-visible svg{opacity:1}' +
    '.wtc-due{flex:none;min-height:36px;padding:0 12px;border-radius:99px;border:1px solid var(--line);background:none;color:var(--mut);font:inherit;font-size:13px;cursor:pointer}.wtc-due.bad{color:var(--bad);border-color:var(--bad)}' +
    '.wtc-acts{display:flex;flex:none}' +
    '.wtc-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}.wtc-chip{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:99px;border:1px solid var(--line);background:var(--sf);color:inherit;font:inherit;font-size:14px;cursor:pointer}.wtc-chip i{font-style:normal;color:#e0a100}' +
    '.wtc-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
    '.wtc-tile{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-height:96px;padding:14px;border-radius:18px;border:1px solid var(--line);background:var(--sf);color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer;transition:transform .15s,border-color .15s}' +
    '.wtc-tile:hover{transform:translateY(-2px)}.wtc-tile:active{transform:scale(.98)}.wtc-tile[aria-expanded=true]{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac) inset}' +
    '.wtc-tile svg{width:24px;height:24px;fill:none;stroke:var(--ac);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.wtc-tile small{color:var(--mut);font-weight:400;font-size:12px}' +
    '.wtc-open{grid-column:1/-1;animation:wtc-in .22s var(--ease,ease) both}' +
    '.wtc-empty{color:var(--mut);margin:0 0 8px}' +
    '.wtc-new{animation:wtc-in .32s var(--ease,ease) both;border-color:var(--ac)}.wtc-out{opacity:0;transform:translateX(24px)}' +
    '@keyframes wtc-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}' +
    '.wd-ch{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.wd-ch .btn{min-height:44px}' +
    '@media(max-width:520px){.wtc-tiles{grid-template-columns:1fr 1fr}}' +
    '@media(prefers-reduced-motion:reduce){.wtc-row,.wtc-tile{transition:none}.wtc-open,.wtc-new{animation:none}}';
  document.head.appendChild(css);

  var svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var I_STAR = svg('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'), I_PLUS = svg('<path d="M12 5v14M5 12h14"/>'), I_MORE = svg('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'), I_OK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
  var tileIco = function (c) { var s = window.bosIcons ? window.bosIcons.icon(CICO[c]) : ''; return s || svg('<circle cx="12" cy="12" r="8"/>'); };

  /* ---- widok ---- */
  var openCat = null, query = '', fresh = null, lastKey = '';
  var isNew = function (e) { return e === fresh ? ' wtc-new' : ''; };

  function actRow(a) {
    var on = favs().indexOf('c:' + a.t) >= 0;
    return '<div class="wtc-row"><button type="button" class="wtc-main clk-skip" data-run="' + a.i + '">' + esc(a.t) + '</button>' +
      '<button type="button" class="wtc-i" data-fav="c:' + esc(a.t) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Usuń z ulubionych: ' : 'Do ulubionych: ') + esc(a.t) + '">' + I_STAR + '</button>' +
      '<button type="button" class="wtc-i" data-add="' + a.i + '" aria-label="Dodaj do mojej listy: ' + esc(a.t) + '">' + I_PLUS + '</button></div>';
  }
  function ownRow(o) {
    var on = favs().indexOf('o:' + o.id) >= 0, n = (o.steps || []).length, lab = n && window.bosProc ? window.bosProc.label(o) : '';
    return '<div class="wtc-row wtc-own"><button type="button" class="wtc-main" data-own="' + o.id + '"><b>' + esc(o.t) + '</b><small>' + (n ? 'procedura, ' + steps(n) : 'zadanie') + (lab ? ' · ' + esc(lab) : '') + '</small></button><span class="wtc-acts">' +
      '<button type="button" class="wtc-i" data-fav="o:' + o.id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Usuń z ulubionych: ' : 'Do ulubionych: ') + esc(o.t) + '">' + I_STAR + '</button>' +
      '<button type="button" class="wtc-i" data-addo="' + o.id + '" aria-label="Dodaj do mojej listy: ' + esc(o.t) + '">' + I_PLUS + '</button>' +
      (canEdit() ? '<button type="button" class="wtc-i" data-mn="' + o.id + '" aria-haspopup="dialog" aria-label="Zarządzaj: ' + esc(o.t) + '">' + I_MORE + '</button>' : '') +
      '</span></div>';
  }
  function manage(o) {
    if (!o) return;
    var t = teamRows(o).length, item = function (id, txt) { return '<button type="button" class="btn g" data-keep id="' + id + '" style="width:100%;min-height:48px;margin:0 0 8px">' + txt + '</button>'; };
    open('<h3>' + esc(o.t) + '</h3><div data-keep>' + item('mgA', 'Przypisz osobie') + item('mgT', 'Postęp zespołu' + (t ? ' (' + t + ')' : '')) + item('mgE', 'Edytuj') + item('mgD', 'Usuń z zadań firmy') + item('mgX', 'Zamknij') + '</div>');
    K.el('mgX').onclick = close;
    K.el('mgA').onclick = function () { close(); assign(o); };
    K.el('mgT').onclick = function () { close(); team(o); };
    K.el('mgE').onclick = function () { close(); edit(o.id); };
    K.el('mgD').setAttribute('data-dlg', '1');
    K.el('mgD').onclick = function () { close(); remove(o); };
  }
  function remove(o) {
    window.bosAsk('Usunąć „' + o.t + '” z zadań firmy?', { ok: 'Usuń' }).then(function (yes) {
      if (!yes) return;
      S.biz.own = list().filter(function (y) { return y.id !== o.id; });
      S.biz.wlo = wlo().filter(function (y) { return y.o !== o.id; });
      if (S.biz.procLog) delete S.biz.procLog[o.id];
      save(); wtdp(); toast('Usunięto');
    });
  }
  function myList() {
    var all = mineWl().map(function (e) { return { e: e, k: 'c', t: WTD[e.k][1], sub: '' }; })
      .concat(mineWo().map(function (e) { var o = ownOf(e.o), n = (o.steps || []).length; return { e: e, k: 'o', t: o.t, sub: (n ? 'procedura, ' + steps(n) : 'zadanie firmy') + (e.by ? ' · od: ' + e.by : '') }; }));
    if (!all.length) return '<p class="wtc-empty">Nic tu nie czeka. Dodaj czynność przyciskiem „+”, aby wrócić do niej później.</p>';
    var groups = [['Po terminie', function (d) { return d && d < TODAY; }, ' bad'], ['Dziś', function (d) { return d === TODAY; }, ''], ['Później', function (d) { return d > TODAY; }, ''], ['Bez terminu', function (d) { return !d; }, '']];
    return groups.map(function (g) {
      var L = all.filter(function (x) { return g[1](x.e.due || ''); }).sort(function (a, b) { return (a.e.due || '').localeCompare(b.e.due || ''); });
      if (!L.length) return '';
      return '<div class="wtc-g' + g[2] + '">' + g[0] + '</div>' + L.map(function (x) {
        var ref = x.k + ':' + (x.k === 'c' ? wl().indexOf(x.e) : wlo().indexOf(x.e));
        return '<div class="wtc-row' + isNew(x.e) + '"><button type="button" class="wtc-i wtc-ok" data-ok="' + ref + '" aria-label="Zrobione: ' + esc(x.t) + '">' + I_OK + '</button>' +
          '<button type="button" class="wtc-main clk-skip" data-go="' + ref + '">' + esc(x.t) + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</button>' +
          '<button type="button" class="wtc-due' + g[2] + '" data-due="' + ref + '" aria-label="Zmień termin: ' + esc(x.t) + '">' + esc(x.e.due ? nice(x.e.due) : 'Termin') + '</button></div>';
      }).join('');
    }).join('');
  }
  function chips() {
    var f = favs().slice(), r = recent().filter(function (id) { return f.indexOf(id) < 0; });
    var L = f.map(function (id) { var x = byId(id); return x && (x.star = 1, x); }).concat(r.map(byId)).filter(Boolean).slice(0, 8);
    if (!L.length) return '';
    return '<div class="wtc-chips" aria-label="Ulubione i ostatnio używane">' + L.map(function (x) { return '<button type="button" class="wtc-chip clk-skip" ' + (x.o ? 'data-own="' + x.o + '"' : 'data-run="' + x.i + '"') + '>' + (x.star ? '<i aria-hidden="true">★</i>' : '') + esc(x.t) + '</button>'; }).join('') + '</div>';
  }
  function company() {
    var L = list();
    return '<h3 class="sec">Zadania i procedury firmy</h3>' + (L.length ? L.map(ownRow).join('') : '<p class="wtc-empty">' + (canEdit() ? 'Nie ma jeszcze zadań firmy. Dodaj własne albo weź gotową procedurę.' : 'Firma nie ma jeszcze zadań ani procedur.') + '</p>') +
      (canEdit() ? '<div class="row" style="margin:4px 0 0"><button type="button" class="btn g sm" id="owNew">Dodaj własne zadanie lub procedurę</button><button type="button" class="btn g sm" id="owTpl">Gotowe procedury</button></div>' : '');
  }
  function tiles() {
    var A = avail(), cats = CATS.concat(A.map(function (a) { return a.cat; })).filter(function (c, i, x) { return x.indexOf(c) === i && A.some(function (a) { return a.cat === c; }); });
    return '<h3 class="sec">Co chcesz zrobić</h3><div class="wtc-tiles">' + cats.map(function (c) {
      var L = A.filter(function (a) { return a.cat === c; });
      return '<button type="button" class="wtc-tile" data-cat="' + esc(c) + '" aria-expanded="' + (openCat === c) + '">' + tileIco(c) + '<span>' + esc(c) + '<br><small>' + pl(L.length, 'czynność', 'czynności', 'czynności') + '</small></span></button>' +
        (openCat === c ? '<div class="wtc-open">' + L.map(actRow).join('') + '</div>' : '');
    }).join('') + '</div>';
  }
  function found() {
    var A = avail().filter(function (a) { return hit(query, a.t + ' ' + a.cat + ' ' + (WORDS[a.t] || '')); });
    var O = list().filter(function (o) { return hit(query, o.t + ' ' + (o.d || '') + ' ' + (o.steps || []).map(function (s) { return s.t; }).join(' ')); });
    if (!A.length && !O.length) return '<p class="wtc-empty" role="status">Nie znaleziono „' + esc(query) + '”. Spróbuj innego słowa' + (canEdit() ? ' albo dodaj własne zadanie.</p><div class="row"><button type="button" class="btn g sm" id="owNew">Dodaj własne zadanie lub procedurę</button></div>' : '.</p>');
    return '<p class="wtc-g" role="status">Znalezione: ' + (A.length + O.length) + ' · Enter otwiera pierwsze</p>' + A.map(actRow).join('') + O.map(ownRow).join('');
  }
  function body() { return query.trim() ? found() : chips() + '<h3 class="sec">Moja lista</h3>' + myList() + company() + tiles(); }
  function paint() { var b = K.el('wtcB'); if (b) b.innerHTML = body(); fresh = null; }

  function claim() {
    /* stare pozycje zapisane tylko z rolą trafiają do pierwszej zalogowanej osoby z tą rolą, która otworzy ekran */
    if (!S.uid) return;
    var n = 0; wl().concat(wlo()).forEach(function (x) { if (!x.u && x.r === S.role) { x.u = S.uid; n++; } });
    if (n) save();
  }

  window.wtdp = function () {
    var v = K.el('view'); if (!v) return;
    var k = (S.id || '') + '|' + who(); if (k !== lastKey) { lastKey = k; openCat = null; query = ''; }
    claim();
    var y = K.el('wtc') ? window.scrollY : null;
    v.onclick = null;
    v.innerHTML = '<div id="wtc" data-keep><input type="search" class="wtc-s" id="wtcQ" placeholder="Szukaj, np. faktura, usterka, urlop" aria-label="Szukaj czynności i procedur" autocomplete="off" enterkeyhint="go" value="' + esc(query) + '"><div id="wtcB"></div></div>';
    paint();
    if (y !== null) window.scrollTo(0, y);
    var q = K.el('wtcQ'), root = K.el('wtc');
    q.oninput = function () { query = q.value; paint(); };
    q.onkeydown = function (e) { if (e.key !== 'Enter') return; e.preventDefault(); var b = root.querySelector('#wtcB [data-run],#wtcB [data-own]'); if (query.trim() && b) b.click(); };
    root.onclick = onClick;
  };

  function entry(ref) { var p = ref.split(':'); return { k: p[0], e: (p[0] === 'c' ? wl() : wlo())[+p[1]] }; }
  function onClick(ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var D = b.dataset, x;
    if (D.run !== undefined) runAct(+D.run);
    else if (D.own !== undefined) runOwn(D.own);
    else if (D.add !== undefined) addAct(+D.add);
    else if (D.addo !== undefined) addOwn(D.addo);
    else if (D.fav !== undefined) { var f = favs(), i = f.indexOf(D.fav); if (i >= 0) f.splice(i, 1); else f.push(D.fav); save(); paint(); toast(i >= 0 ? 'Usunięto z ulubionych' : 'Dodano do ulubionych, znajdziesz na górze'); }
    else if (D.cat !== undefined) { openCat = openCat === D.cat ? null : D.cat; paint(); var t = document.querySelector('.wtc-open'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); var nb = document.querySelector('[data-cat="' + D.cat + '"]'); if (nb) nb.focus({ preventScroll: true }); }
    else if (D.go !== undefined) { x = entry(D.go); if (x.e) { if (x.k === 'c') runAct(x.e.k); else runOwn(x.e.o); } }
    else if (D.due !== undefined) { x = entry(D.due); if (x.e) due(x.e, x.k === 'c' ? WTD[x.e.k][1] : ownOf(x.e.o).t, wtdp); }
    else if (D.ok !== undefined) {
      x = entry(D.ok); if (!x.e) return;
      var row = b.closest('.wtc-row'); if (row.classList.contains('wtc-out')) return; row.classList.add('wtc-out');
      setTimeout(function () { finish(x.k, x.e, function () { if (S.panel === 'wtd') wtdp(); }); }, 200);
    }
    else if (D.mn !== undefined) manage(ownOf(D.mn));
    else if (b.id === 'owNew') edit('');
    else if (b.id === 'owTpl') templates();
  }

  /* ---- Moje zadania ---- */
  var cmp = function (x, y) { return (x.st === 'Gotowe') - (y.st === 'Gotowe') || (x.due || '9999').localeCompare(y.due || '9999'); };
  function wtdRows() {
    return mineWl().map(function (x) { return { k: 'wl', t: WTD[x.k][1], due: x.due || '', st: 'Do zrobienia', src: 'Chcę zrobić', kind: 'wtd', rec: x }; })
      .concat(mineWo().map(function (x) { return { k: 'wo', t: ownOf(x.o).t, due: x.due || '', st: 'Do zrobienia', src: 'Chcę zrobić · zadanie firmy', kind: 'wtd', rec: x }; }));
  }
  var omr = window.mtkRows;
  if (typeof omr === 'function') {
    window.mtkRows = mtkRows = function () {
      var R = omr.apply(this, arguments), m = typeof me === 'function' ? me() : null;
      var mine = (m || !MTK.who) ? wtdRows() : [];
      if (!mine.length) return R;
      return { n: R.n || S.role, rows: R.rows.concat(mine).sort(cmp) };
    };
  }
  var omp = window.mtkp;
  if (typeof omp === 'function') {
    window.mtkp = mtkp = function () {
      omp.apply(this, arguments);
      var v = K.el('view'); if (!v) return;
      var all = mtkRows().rows, nW = all.filter(function (r) { return r.kind === 'wtd'; }).length;
      if (nW) {
        var anchor = v.querySelector('[data-mtk="src:prj"]');
        if (anchor && !v.querySelector('[data-mtk="src:wtd"]')) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm' + (MTK.src === 'wtd' ? '' : ' g'); b.style.minHeight = '40px';
          b.setAttribute('data-mtk', 'src:wtd'); b.setAttribute('aria-pressed', MTK.src === 'wtd' ? 'true' : 'false'); b.textContent = 'Chcę zrobić (' + nW + ')';
          b.onclick = function () { MTK.src = 'wtd'; mtkp(); }; anchor.parentNode.appendChild(b);
        }
      }
      v.querySelectorAll('[data-mtko]').forEach(function (b) {
        var r = all[+b.dataset.mtko]; if (!r || (r.k !== 'wl' && r.k !== 'wo')) return;
        var row = b.closest('.dis'); if (!row || row.querySelector('.wtc-due')) return;
        b.textContent = 'Zrób teraz';
        /* termin pokazuje przycisk obok; mod/sub.js grupuje po data-due */
        row.dataset.due = r.due;
        var sm = row.querySelector('small'); if (sm) sm.textContent = sm.textContent.replace(/\s*·\s*termin\s*[\d.\-]+/, '');
        b.onclick = function () { if (r.k === 'wl') runAct(r.rec.k); else runOwn(r.rec.o); };
        var d = document.createElement('button'); d.type = 'button'; d.className = 'wtc-due' + (r.due && r.due < TODAY ? ' bad' : ''); d.textContent = r.due ? nice(r.due) : 'Termin';
        d.setAttribute('aria-label', 'Zmień termin: ' + r.t); d.onclick = function () { due(r.rec, r.t, mtkp); };
        b.parentNode.insertBefore(d, b);
        var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn g sm'; ok.style.minHeight = '40px'; ok.textContent = 'Zrobione';
        ok.onclick = function () { finish(r.k === 'wl' ? 'c' : 'o', r.rec, mtkp); };
        b.parentNode.insertBefore(ok, b.nextSibling);
      });
    };
  }

  /* ---- kalendarz ---- */
  var oci = window.calItems;
  if (typeof oci === 'function') {
    window.calItems = calItems = function () {
      var L = oci.apply(this, arguments);
      wtdRows().forEach(function (r) { L.push({ d: r.due, t: r.t, src: 'Chcę zrobić', go: 'wtd' }); });
      return L;
    };
  }
})();
