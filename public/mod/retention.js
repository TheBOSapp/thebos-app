/* Kaucje i gwarancje z budów: terminy zwrotu, przypomnienia, lista dokumentów, pismo wzywające. */
(function () {
  var K = window.bosK;
  var FORMS = ['Kaucja gotówkowa / potrącenia z faktur', 'Gwarancja bankowa', 'Gwarancja ubezpieczeniowa'];
  var DEF = { gm: 36, s1: 70, d1: 30, d2: 15 };
  var months = function (d, n) { var x = new Date(d + 'T12:00:00'), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n + 1, 0); x.setDate(Math.min(day, x.getDate())); return K.local(x); };
  var diff = function (d) { return Math.round((new Date(d + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5); };
  var sites = function () { return PR().filter(function (p) { return p.type === 'Budowlany'; }); };
  var inst = function (kg) { return kg && kg.form && kg.form !== FORMS[0]; };

  /* ---- harmonogram jednej kaucji ---- */
  function plan(kg, base, pct) {
    kg = kg || {};
    var g = { gm: kg.gm == null || kg.gm === '' ? DEF.gm : +kg.gm, s1: kg.s1 == null || kg.s1 === '' ? DEF.s1 : +kg.s1, d1: kg.d1 == null || kg.d1 === '' ? DEF.d1 : +kg.d1, d2: kg.d2 == null || kg.d2 === '' ? DEF.d2 : +kg.d2 };
    var own = kg.p1 != null && kg.p1 !== '' || kg.p2 != null && kg.p2 !== '';
    var q1 = own ? +kg.p1 || 0 : (+pct || 0) * g.s1 / 100, q2 = own ? +kg.p2 || 0 : (+pct || 0) - q1;
    var a1 = Math.round((+base || 0) * q1) / 100, a2 = Math.round((+base || 0) * q2) / 100;
    var total = Math.round((a1 + a2) * 100) / 100;
    var r = { total: total, q1: q1, q2: q2, g: g, acc: kg.acc || '', parts: [] };
    r.end = kg.acc ? months(kg.acc, g.gm) : '';
    var mk = function (n, amt, from, due, rec) {
      var st, note;
      if (!(amt > 0)) return null;
      if (rec && rec.paid) { st = 'done'; note = 'Zwrócono ' + K.date(rec.paid); }
      else if (!from) { st = 'wait'; note = n === 1 ? 'Wpisz datę odbioru końcowego' : 'Wpisz datę odbioru końcowego, żeby policzyć termin'; }
      else if (from > TODAY) { st = 'wait'; note = 'Wniosek można złożyć od ' + K.date(from) + ' (za ' + ile(diff(from),'d')+')'; }
      else if (!(rec && rec.req)) { st = 'claim'; note = 'Można składać wniosek o zwrot (od ' + K.date(from) + '). Termin zwrotu wg umowy: ' + K.date(due); }
      else if (due < TODAY) { st = 'late'; note = 'Wniosek z ' + K.date(rec.req) + ', termin zwrotu minął ' + K.date(due) + ' (' + ile(-diff(due),'d')+' temu)'; }
      else { st = 'sent'; note = 'Wniosek z ' + K.date(rec.req) + ', zwrot do ' + K.date(due); }
      return { n: n, amt: amt, from: from, due: due, st: st, note: note, rec: rec || {} };
    };
    r.parts = [
      mk(1, a1, kg.acc, kg.acc ? K.add(kg.acc, r.g.d1) : '', kg.r1),
      mk(2, a2, r.end, r.end ? K.add(r.end, r.g.d2) : '', kg.r2)
    ].filter(Boolean);
    r.open = r.parts.filter(function (x) { return x.st !== 'done'; }).reduce(function (s, x) { return s + x.amt; }, 0);
    return r;
  }
  var LABEL = { wait: 'czeka', claim: 'można wnioskować', sent: 'wniosek złożony', late: 'po terminie', done: 'zwrócona' };
  var CLASS = { wait: '', claim: 'ok', sent: '', late: 'bad', done: 'ok' };

  /* ---- źródła danych ---- */
  function projects() {
    return sites().map(function (p) {
      var ret = p.ret || {};
      return { kind: 'inv', obj: p, key: p, name: p.name, who: 'Inwestor', base: +p.rev || 0, pct: +ret.pct || 0, kg: p.kg || (p.kg = {}), plan: null };
    }).map(function (x) { x.plan = plan(x.kg, x.base, x.pct); return x; });
  }
  function subs() {
    var out = [];
    sites().forEach(function (p) {
      ((p.pwB || {}).sub || []).forEach(function (u) {
        if (!(+u.k > 0)) return;
        var kg = u.kg || (u.kg = {});
        out.push({ kind: 'sub', obj: u, p: p, name: u.f + ' (' + p.name + ')', who: u.f, base: +u.v || 0, pct: +u.k || 0, kg: kg, plan: plan(kg, +u.v || 0, +u.k || 0) });
      });
    });
    return out;
  }

  /* ---- ustawienia kaucji ---- */
  function settings(x, redo) {
    var kg = x.kg, p = x.plan, isInv = x.kind === 'inv';
    open('<h3>' + (isInv ? 'Kaucja: ' : 'Kaucja podwykonawcy: ') + esc(x.name) + '</h3><div class="bos-note" style="font-size:13px">Wysokość kaucji i terminy zwrotu wynikają z <b>umowy</b>. Wpisane wartości domyślne (70% / 30 dni po odbiorze, reszta 15 dni po końcu gwarancji) to zasady z Prawa zamówień publicznych, stosowane też w wielu umowach prywatnych. Sprawdź swoją umowę.</div>' +
      (isInv ? '<label for="rkV">Wartość kontraktu (zł)</label><input id="rkV" type="number" min="0" value="' + (x.base || '') + '">' : '<p>Wartość umowy: <b>' + K.zl(x.base) + '</b> (zmienisz ją w „Kosztorys i płatności → Podwykonawcy”).</p>') +
      '<label for="rkP1">Część 1: % wartości kontraktu zwracany po odbiorze</label><input id="rkP1" type="number" min="0" max="100" step="0.1" value="' + (Math.round(p.q1 * 100) / 100 || '') + '">' +
      '<label for="rkP2">Część 2: % wartości kontraktu zwracany po okresie gwarancji</label><input id="rkP2" type="number" min="0" max="100" step="0.1" value="' + (Math.round(p.q2 * 100) / 100 || '') + '">' +
      '<div class="bos-note" style="font-size:13px">Np. kaucja 7%: część 1 = 4% po odbiorze, część 2 = 3% po 3 latach (okres gwarancji niżej: 36 miesięcy).</div>' +
      '<label for="rkF">Forma zabezpieczenia</label><select id="rkF">' + FORMS.map(function (f) { return '<option' + (f === (kg.form || FORMS[0]) ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select>' +
      '<label for="rkX">Gwarancja/zabezpieczenie ważne do (dla gwarancji bankowej lub ubezpieczeniowej)</label><input id="rkX" type="date" value="' + esc(kg.gexp || '') + '">' +
      '<label for="rkA">Data odbioru końcowego</label><input id="rkA" type="date" value="' + esc(kg.acc || '') + '">' +
      '<label for="rkM">Okres gwarancji / rękojmi (miesiące od odbioru)</label><input id="rkM" type="number" min="0" max="240" value="' + p.g.gm + '">' +
            '<label for="rkD1">Termin zwrotu pierwszej części (dni od odbioru)</label><input id="rkD1" type="number" min="0" value="' + p.g.d1 + '">' +
      '<label for="rkD2">Termin zwrotu reszty (dni po końcu gwarancji)</label><input id="rkD2" type="number" min="0" value="' + p.g.d2 + '">' +
      '<label for="rkN">Notatka (nr umowy, paragraf o kaucji)</label><input id="rkN" value="' + esc(kg.note || '') + '">' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="rkOk">Zapisz</button><button class="btn g" id="rkX2">Anuluj</button></div>');
    K.el('rkX2').onclick = close;
    K.el('rkOk').onclick = function () {
      var v = function (id) { return K.el(id).value; };
      if (isInv) {
        x.obj.rev = K.num(v('rkV')) || 0;
      }
      var p1 = K.num(v('rkP1')) || 0, p2 = K.num(v('rkP2')) || 0;
      if (p1 < 0 || p2 < 0 || p1 + p2 > 100) { toast('Procenty kaucji muszą się mieścić w 0–100%'); return; }
      if (isInv) x.obj.ret = Object.assign({}, x.obj.ret, { pct: Math.round((p1 + p2) * 100) / 100 });
      else x.obj.k = Math.round((p1 + p2) * 100) / 100;
      Object.assign(kg, { form: v('rkF'), gexp: v('rkX'), acc: v('rkA'), gm: K.num(v('rkM')) || 0, p1: p1, p2: p2, d1: K.num(v('rkD1')) || 0, d2: K.num(v('rkD2')) || 0, note: v('rkN').trim() });
      if (kg.acc) { var pl = plan(kg, +x.obj.rev || x.base, 0); if (pl.end) x.obj.ret = Object.assign({}, x.obj.ret, { until: pl.end }); }
      save(); close(); redo();
    };
  }

  /* ---- lista dokumentów i pismo ---- */
  var LIST = {
    inv: {
      1: ['Podpisany protokół odbioru końcowego', 'Usterki z protokołu odbioru usunięte', 'Dokumentacja powykonawcza i geodezyjna przekazana', 'Oświadczenia / zaświadczenia podwykonawców o zapłacie i braku roszczeń', 'Dowód wniesienia kaucji (faktury z potrąceniem, potwierdzenie przelewu albo oryginał gwarancji)', 'Numer rachunku do zwrotu', 'Pismo wzywające do zwrotu (przycisk poniżej)'],
      2: ['Protokół przeglądu gwarancyjnego lub zakończenia okresu gwarancji', 'Wszystkie zgłoszone wady usunięte i potwierdzone', 'Brak otwartych roszczeń z gwarancji i rękojmi', 'Potwierdzenie daty końca gwarancji (umowa i protokół odbioru)', 'Pismo wzywające do zwrotu (przycisk poniżej)']
    },
    sub: {
      1: ['Protokół odbioru robót podwykonawcy', 'Usterki podwykonawcy usunięte', 'Dokumenty podwykonawcy kompletne (ZUS, US, OC)', 'Rozliczenie końcowe i faktura', 'Potwierdzenie odbioru robót przez inwestora (jeśli umowa tego wymaga)'],
      2: ['Koniec okresu gwarancji podwykonawcy potwierdzony', 'Brak zgłoszeń usterek lub wszystkie usunięte', 'Zgoda kierownika budowy na zwrot']
    }
  };
  function autoChecks(x, n) {
    var out = [];
    var p = x.kind === 'inv' ? x.obj : x.p;
    var defects = (p.b_def || []).filter(function (d) { return d.st !== 'Usunięta'; }).length;
    out.push(defects ? ['bad', 'Otwarte usterki na budowie: ' + defects + '. Zwrot kaucji będzie trudny, dopóki ich nie usuniesz.'] : ['ok', 'Brak otwartych usterek w zakładce „Usterki”.']);
    if (x.kind === 'inv') {
      var miss = 0;
      ((p.pwB || {}).sub || []).forEach(function (u) { if (window.bosMissing && window.bosMissing(u).length) miss++; });
      out.push(miss ? ['bad', 'Podwykonawcy z brakami w dokumentach: ' + miss + '. Inwestor może o nie zapytać.'] : ['ok', 'Dokumenty podwykonawców kompletne.']);
      if (x.kg.form && x.kg.form !== FORMS[0] && x.kg.gexp) out.push(x.kg.gexp < TODAY ? ['bad', 'Gwarancja zabezpieczająca wygasła ' + K.date(x.kg.gexp) + '.'] : ['ok', 'Gwarancja zabezpieczająca ważna do ' + K.date(x.kg.gexp) + '.']);
    }
    return out;
  }
  function letter(x, part) {
    var org = esc(S.biz.name || '…'), inv = x.kind === 'inv', pl = x.plan;
    var what = part.n === 1 ? 'pierwszej części kaucji gwarancyjnej (zabezpieczenia należytego wykonania umowy)' : 'pozostałej części kaucji gwarancyjnej (zabezpieczenia roszczeń z gwarancji i rękojmi)';
    var basis = part.n === 1 ? 'W dniu ' + K.date(pl.acc) + ' dokonano odbioru końcowego robót. Zgodnie z umową termin zwrotu wynosi ' + pl.g.d1 + ' dni od odbioru, tj. do ' + K.date(part.due) + '.' : 'Okres gwarancji i rękojmi upłynął z dniem ' + K.date(pl.end) + '. Zgodnie z umową termin zwrotu wynosi ' + pl.g.d2 + ' dni od końca tego okresu, tj. do ' + K.date(part.due) + '.';
    var form = x.kg.form && x.kg.form !== FORMS[0] ? 'Prosimy o zwrot oryginału ' + esc(x.kg.form.toLowerCase()) + ' lub pisemne zwolnienie zabezpieczenia.' : 'Prosimy o przelew na rachunek: …………………………………………………';
    pd_print('<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Wezwanie do zwrotu kaucji</title><style>@page{size:A4;margin:22mm}body{font:13.5px/1.6 Arial,sans-serif}p{margin:0 0 12px}.r{text-align:right}h1{font-size:16px;margin:26px 0 14px}</style></head><body>' +
      '<p class="r">…………………, dnia ' + K.date(TODAY) + '</p><p>' + (inv ? org : esc(x.who)) + '<br>…………………<br>…………………</p><p style="margin-top:20px">' + (inv ? esc(x.who) : org) + '<br>…………………<br>…………………</p>' +
      '<h1>Wezwanie do zwrotu ' + what + '</h1><p>Dotyczy: ' + esc(x.name) + (x.kg.note ? ', ' + esc(x.kg.note) : '') + '.</p><p>' + basis + '</p><p>Wartość części kaucji podlegającej zwrotowi: <b>' + K.zl(part.amt) + '</b>.</p><p>' + form + '</p><p>W razie braku zwrotu w terminie zastrzegamy sobie prawo dochodzenia kwoty wraz z odsetkami ustawowymi za opóźnienie.</p><p>Załączniki: protokół odbioru końcowego' + (part.n === 2 ? ', protokół przeglądu gwarancyjnego' : '') + ', dokumenty potwierdzające wniesienie kaucji.</p><p style="margin-top:60px" class="r">……………………………………<br>podpis i pieczęć</p></body></html>');
  }
  function prepare(x, n, redo) {
    var part = x.plan.parts.filter(function (q) { return q.n === n; })[0];
    if (!part) return;
    var kg = x.kg, key = 'ck' + n, done = kg[key] = kg[key] || {}, rec = kg['r' + n] = kg['r' + n] || {};
    var items = LIST[x.kind][n];
    open('<h3>' + (x.kind === 'inv' ? 'Zwrot kaucji od inwestora' : 'Zwrot kaucji podwykonawcy') + ', część ' + n + '</h3><p><b>' + esc(x.name) + '</b><br>' + K.zl(part.amt) + ' · ' + part.note + '</p>' +
      autoChecks(x, n).map(function (c) { return '<div class="' + c[0] + '" style="margin:4px 0">' + (c[0] === 'ok' ? '✓ ' : '⚠ ') + esc(c[1]) + '</div>'; }).join('') +
      '<h3 class="sec">Co przygotować</h3>' + items.map(function (t, i) { return '<label class="bos-chk"><input type="checkbox" data-kc="' + i + '"' + (done[i] ? ' checked' : '') + '><span>' + esc(t) + '</span></label>'; }).join('') +
      '<label for="rcR">Data złożenia wniosku</label><input id="rcR" type="date" value="' + esc(rec.req || '') + '" max="' + TODAY + '"><label for="rcP">Data zwrotu (otrzymania / wypłaty)</label><input id="rcP" type="date" value="' + esc(rec.paid || '') + '" max="' + TODAY + '">' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="rcOk">Zapisz</button>' + (x.kind === 'inv' ? '<button class="btn g" id="rcL">Pismo wzywające (PDF/druk)</button>' : '') + '<button class="btn g" id="rcX">Zamknij</button></div>');
    var ticks = function () { document.querySelectorAll('[data-kc]').forEach(function (c) { if (c.checked) done[c.dataset.kc] = 1; else delete done[c.dataset.kc]; }); };
    K.el('rcX').onclick = close;
    if (K.el('rcL')) K.el('rcL').onclick = function () { letter(x, part); };
    K.el('rcOk').onclick = async function () {
      var req = K.el('rcR').value, paid = K.el('rcP').value;
      if (paid && req && paid < req) { toast('Data zwrotu nie może być wcześniejsza niż data wniosku'); return; }
      if (req && part.from && req < part.from && !await window.bosAsk('Wniosek jest wcześniejszy niż termin, od którego można go złożyć (' + K.date(part.from) + '). Zapisać mimo to?')) return;
      ticks(); rec.req = req; rec.paid = paid;
      save(); close(); redo();
    };
  }

  /* ---- widok ---- */
  function card(x, redo, idx) {
    var p = x.plan, sub = x.kind === 'sub';
    var head = '<div class="bos-line"><b>' + esc(x.name) + '</b><b>' + (p.total ? K.zl(p.total) : 'brak kaucji') + '</b></div>';
    var info = '<small style="color:var(--mut)">' + (p.total ? (Math.round((p.q1 + p.q2) * 100) / 100) + '% z ' + K.zl(x.base) + ' (' + p.q1 + '% po odbiorze + ' + p.q2 + '% po gwarancji)' + ' · ' + esc(x.kg.form || FORMS[0]) : (sub ? '' : 'Ustaw wysokość kaucji z umowy')) + (p.acc ? ' · odbiór ' + K.date(p.acc) + ', koniec gwarancji ' + K.date(p.end) : '') + '</small>';
    var warn = '';
    if (inst(x.kg) && x.kg.gexp) { var dl = diff(x.kg.gexp); if (dl < 0) warn = '<div class="bad" role="alert">⚠ Gwarancja zabezpieczająca wygasła ' + K.date(x.kg.gexp) + '</div>'; else if (dl <= 60) warn = '<div class="bad" role="status">⚠ Gwarancja zabezpieczająca wygasa za ' + ile(dl,'d')+' (' + K.date(x.kg.gexp) + ')</div>'; }
    var parts = p.parts.map(function (q) {
      return '<div class="bos-line" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><span>Część ' + q.n + ': <b>' + K.zl(q.amt) + '</b><br><small>' + esc(q.note) + '</small></span><span><span class="pill ' + CLASS[q.st] + '">' + LABEL[q.st] + '</span><br>' + (q.st !== 'wait' ? '<button class="btn sm' + (q.st === 'claim' || q.st === 'late' ? '' : ' g') + '" data-kp="' + idx + ':' + q.n + '" style="margin-top:6px">' + (q.st === 'done' ? 'Podgląd' : q.st === 'sent' || q.st === 'late' ? 'Aktualizuj' : 'Przygotuj zwrot') + '</button>' : '') + '</span></div>';
    }).join('');
    return '<div class="chart">' + head + info + warn + parts + '<div class="row" style="margin-top:8px"><button class="btn g sm" data-ks="' + idx + '">Ustawienia kaucji</button></div></div>';
  }
  /* pozycje bez kaucji w jednej zwartej liście zamiast powtarzanych kart */
  function none(L, k) {
    var rows = L.map(function (x, i) { return x.plan.total ? '' : '<div class="kn-r" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0"><span style="flex:1;min-width:0">' + esc(x.name) + '</span><button type="button" class="btn g sm" data-ks="' + k + i + '" style="flex:0 0 auto;width:auto;margin:0">Ustaw kaucję</button></div>'; }).join('');
    return rows ? '<div class="chart"><small style="color:var(--mut)">Bez ustawionej kaucji</small>' + rows + '</div>' : '';
  }
  function view(el) {
    var A = projects(), B = subs(), all = A.concat(B);
    var sum = function (L, f) { return L.reduce(function (s, x) { return s + f(x); }, 0); };
    var held = sum(A, function (x) { return x.plan.open; }), owed = sum(B, function (x) { return x.plan.open; });
    var parts = function (L, st) { return L.reduce(function (s, x) { return s + x.plan.parts.filter(function (q) { return st.indexOf(q.st) >= 0; }).reduce(function (t, q) { return t + q.amt; }, 0); }, 0); };
    var kpi = function (t, v, c, e) { return '<div class="kpi"><span>' + t + '</span><b class="' + (c || '') + '">' + v + '</b>' + (e ? '<small>' + e + '</small>' : '') + '</div>'; };
    var late = parts(A, ['late']);
    var wr = (S.biz.wr || []).filter(function (w) { return w.s && w.m; });
    var wrEnd = function (w) { return months(w.s, +w.m); };
    var soon = wr.filter(function (w) { var e = wrEnd(w); return e >= TODAY && e <= K.add(TODAY, 90); });
    var redo = function () { view(el); };
    el.innerHTML = '<h2>Kaucje i gwarancje</h2><div class="kpis">' + kpi('Kaucje zatrzymane przez inwestorów', K.zl(held)) + kpi('Można już wnioskować o zwrot', K.zl(parts(A, ['claim'])), 'ok') + kpi('Po terminie zwrotu', K.zl(late), late ? 'bad' : '') + kpi('Zatrzymane podwykonawcom', K.zl(owed)) + '</div>' +
      '<h3 class="sec">Od inwestorów (nasze kaucje)</h3><div class="bos-list">' + (A.length ? A.map(function (x, i) { return x.plan.total ? card(x, redo, 'a' + i) : ''; }).join('') + none(A, 'a') : '<div class="empty">Brak projektów budowlanych.</div>') + '</div>' +
      '<h3 class="sec">Dla podwykonawców (zatrzymujemy my)</h3><div class="bos-list">' + (B.length ? B.map(function (x, i) { return x.plan.total ? card(x, redo, 'b' + i) : ''; }).join('') + none(B, 'b') : '<div class="empty">Brak podwykonawców z kaucją. Dodasz je w „Kosztorys i płatności → Podwykonawcy”.</div>') + '</div>' +
      '<h3 class="sec">Gwarancje</h3><div class="bos-list"><div class="chart">' + sites().filter(function (p) { return p.kg && p.kg.acc; }).map(function (p) { var e = plan(p.kg, 0, 0).end; return '<div class="bos-line"><span>' + esc(p.name) + '<br><small style="color:var(--mut)">nasza gwarancja dla inwestora</small></span><span class="' + (e < TODAY ? '' : diff(e) <= 90 ? 'bad' : '') + '">do ' + K.date(e) + '<br><small>' + (e < TODAY ? 'zakończona' : 'za ' + ile(diff(e),'d')) + '</small></span></div>'; }).join('') +
      (soon.length ? '<h3 class="sec">Gwarancje na wyroby kończące się w 90 dni</h3>' + soon.map(function (w) { return '<div class="bos-line"><span>' + esc(w.t) + '<br><small style="color:var(--mut)">' + esc(w.pr || '') + '</small></span><span>' + K.date(wrEnd(w)) + '</span></div>'; }).join('') : '') +
      '<div class="row" style="margin-top:10px"><button class="btn g sm" id="kgW">Wszystkie gwarancje na wyroby</button></div></div></div>' +
      '<div class="bos-note" style="font-size:13px;margin-top:14px"><b>Jak liczone są terminy.</b> Procenty obu części możesz ustawić samodzielnie (np. 4% po odbiorze i 3% po 3 latach). Bez własnych procentów: pierwsza część (70% kaucji) wraca do 30 dni po odbiorze końcowym, reszta do 15 dni po końcu gwarancji. Tak ustawia to Pzp (art. 453) w zamówieniach publicznych. W umowach prywatnych kaucja wynika wyłącznie z umowy, więc terminy popraw w „Ustawieniach kaucji”. To narzędzie pomocnicze, nie porada prawna.</div>';
    var find = function (id) { return (id[0] === 'a' ? A : B)[+id.slice(1)]; };
    el.querySelectorAll('[data-ks]').forEach(function (b) { b.onclick = function () { settings(find(b.dataset.ks), redo); }; });
    el.querySelectorAll('[data-kp]').forEach(function (b) { var s = b.dataset.kp.split(':'); b.onclick = function () { prepare(find(s[0]), +s[1], redo); }; });
    K.el('kgW').onclick = function () { K.go('war'); };
    if (all.length && !all.some(function (x) { return x.plan.total; })) el.insertAdjacentHTML('afterbegin', '<div class="bos-note">Zacznij od „Ustaw kaucję” przy projekcie: wpisz kaucję z umowy i datę odbioru końcowego.</div>');
  }
  K.panel('kgw', 'Kaucje i gwarancje', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Księgowy', 'Kierownik projektu', 'Prawnik'], view);

  /* ---- przypomnienia (Terminy, kalendarz .ics) ---- */
  function emit(put) {
    if (!K.can('kgw')) return;
    var one = function (x) {
      var p = x.plan, who = x.kind === 'inv' ? 'od inwestora' : 'dla podwykonawcy';
      p.parts.forEach(function (q) {
        if (q.st === 'done') return;
        var label = 'kaucja ' + who + ' (' + x.name + '), część ' + q.n + ', ' + K.zl(q.amt);
        if (x.kind === 'inv') {
          if (q.st === 'wait' && q.from) { put(K.add(q.from, -30), 'Kaucje', 'Za 30 dni można wnioskować o zwrot: ' + label, 'kgw'); put(q.from, 'Kaucje', 'Złóż wniosek o zwrot: ' + label, 'kgw'); }
          else if (q.st === 'claim') put(TODAY, 'Kaucje', 'Złóż wniosek o zwrot: ' + label, 'kgw');
          else if (q.st === 'sent' || q.st === 'late') put(q.due, 'Kaucje', 'Termin zwrotu przez inwestora: ' + label, 'kgw');
        } else if (q.from) put(q.due, 'Kaucje', 'Termin zwrotu ' + label, 'kgw');
      });
      if (inst(x.kg) && x.kg.gexp) put(x.kg.gexp, 'Kaucje', 'Wygasa gwarancja zabezpieczająca: ' + x.name, 'kgw');
    };
    projects().forEach(one); subs().forEach(one);
  }
  (window.bosDeadlineHooks = window.bosDeadlineHooks || []).push(emit);

  /* ---- informacja na pulpicie ---- */
  K.watch(function () {
    if (!K.ready() || S.panel !== 'dash' || K.el('bosKg') || !K.can('kgw') || document.body.classList.contains('bos-simple')) return;
    var n = 0, sumA = 0, late = 0;
    projects().forEach(function (x) { x.plan.parts.forEach(function (q) { if (q.st === 'claim') { n++; sumA += q.amt; } if (q.st === 'late') late++; }); });
    var v = K.el('view'); if (!v || !(n || late)) return;
    v.insertAdjacentHTML('afterbegin', '<div class="bos-note" id="bosKg"><b>Kaucje:</b> ' + (n ? 'można wnioskować o zwrot ' + K.zl(sumA) + ' (' + n + ')' : '') + (n && late ? ', ' : '') + (late ? 'po terminie zwrotu: ' + late : '') + '<div class="row" style="margin-top:8px"><button class="btn sm" id="bosKg1">Otwórz</button></div></div>');
    K.el('bosKg1').onclick = function () { K.go('kgw'); };
  });
  window.bosRetention = { plan: plan };
})();
