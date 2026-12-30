/* Windykacja: przeterminowane należności, pisma do klientów, import wyciągu bankowego z dopasowaniem do faktur. */
(function () {
  var K = window.bosK;
  var zl = function (x) { return (+x || 0).toLocaleString('pl-PL', {useGrouping:'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł'; };
  var r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };
  var cfg = function () { var d = S.biz.dun = Object.assign({ rate: 14, eur: 4.3, days: 7 }, S.biz.dun || {}); d.fx = d.fx || {}; d.cases = d.cases || {}; d.plans = d.plans || {}; d.bankMap = d.bankMap || {}; return d; };
  var paidSum = function (v) { return r2((v.part || []).reduce(function (s, x) { return s + (+x.amt || 0); }, 0)); };
  var rem = function (v) { return Math.max(0, r2((+v.gross || 0) - paidSum(v))); };
  /* kurs z ostatniego dnia roboczego miesiąca poprzedzającego miesiąc wymagalności: klucz = miesiąc terminu */
  var fxKey = function (v) { return String(v.due || '').slice(0, 7); };
  var fxFor = function (v) { var c = cfg(), x = c.fx[fxKey(v)]; return x ? x.r : c.eur; };
  var late = function (v) { return Math.round((new Date(TODAY + 'T12:00:00') - new Date(v.due + 'T12:00:00')) / 864e5); };
  var opn = function (type) { return INV().map(function (v, i) { return { v: v, i: i }; }).filter(function (o) { return o.v.type === type && !o.v.draft && o.v.st !== 'opłacona' && !(+o.v.gross < 0) && rem(o.v) > 0.004; }); };
  var STAGES = ['Przypomnienie o płatności', 'Wezwanie do zapłaty', 'Ostateczne wezwanie przedsądowe', 'Nota odsetkowa', 'Propozycja ugody ratalnej'];
  var CASES = ['', 'Przypomnienie wysłane', 'Wezwanie wysłane', 'Rozmowy z dłużnikiem', 'Ugoda', 'Sprawa sądowa', 'Nieściągalna'];
  var stageFor = function (days, done) { var s = days >= 30 ? 2 : days >= 14 ? 1 : 0; return Math.max(s, Math.min(2, done)); };
  /* rekompensata (art. 10 ustawy o przeciwdziałaniu nadmiernym opóźnieniom): 40, 70 lub 100 euro zależnie od kwoty faktury */
  var eurFor = function (g) { return g >= 50000 ? 100 : g > 5000 ? 70 : 40; };
  var interest = function (v) { return r2(rem(v) * cfg().rate / 100 * Math.max(0, late(v)) / 365); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, ''); };
  var grp = function (rows) { var g = {}; rows.forEach(function (o) { (g[o.v.party || '(bez nazwy)'] = g[o.v.party || '(bez nazwy)'] || []).push(o); }); return g; };

  /* ---- pismo ---- */
  function letter(party, rows, st) {
    var c = cfg(), seller = (S.biz.ksefCfg && S.biz.ksefCfg.name) || S.biz.name || '', bank = (S.biz.invTpl || {}).bank || '';
    var sum = 0, intr = 0, comp = 0, ln = rows.map(function (o) {
      var v = o.v, r = rem(v), i = interest(v), e = r2(eurFor(+v.gross) * fxFor(v)); sum += r; intr += i; comp += e;
      return { v: v, r: r, i: i, e: e };
    });
    var anyPart = ln.some(function (x) { return paidSum(x.v) > 0.004; }), paidAll = r2(ln.reduce(function (z, x) { return z + paidSum(x.v); }, 0)), grossAll = r2(ln.reduce(function (z, x) { return z + (+x.v.gross || 0); }, 0));
    var lastPay = function (v) { var p = (v.part || []).slice().sort(function (a, b) { return String(a.d) < String(b.d) ? 1 : -1; })[0]; return p ? ', ostatnia wpłata ' + K.date(p.d) : ''; };
    var tab = ln.map(function (x) {
      var v = x.v, pd = paidSum(v);
      return '  • faktura ' + v.id + (v.ksef ? ' (numer KSeF ' + v.ksef + ')' : '') + ', termin ' + v.due + (pd > 0.004 ? ', wartość brutto ' + zl(v.gross) + ', wpłacono ' + zl(pd) + lastPay(v) + ', pozostało do zapłaty ' + zl(x.r) : ', do zapłaty ' + zl(x.r)) + (st > 0 ? ', odsetki ' + zl(x.i) : '') + ' (' + ile(late(v),'d')+' po terminie)';
    }).join('\n');
    var partNote = anyPart ? '\nUwzględniliśmy dotychczasowe wpłaty (razem ' + zl(paidAll) + ' z ' + zl(grossAll) + '); dochodzimy wyłącznie pozostałej części należności.' : '';
    var dl = K.date(K.add(TODAY, c.days)), pay = (bank ? '\nRachunek do wpłaty: ' + bank : '') + (rows.some(function (o) { return o.v.ksef; }) ? '\nW tytule przelewu prosimy podać numer KSeF faktury.' : '');
    var head = 'Szanowni Państwo,\n\n', body, subj;
    if (st === 0) body = (anyPart ? 'dziękujemy za dotychczasowe wpłaty. Uprzejmie przypominamy jednak, że poniższe faktury nie zostały opłacone w całości:' : 'uprzejmie przypominamy, że poniższe faktury nie zostały jeszcze opłacone:') + '\n\n' + tab + '\n\nŁącznie pozostało do zapłaty: ' + zl(sum) + '. Prosimy o wpłatę ' + (anyPart ? 'pozostałej kwoty ' : '') + 'w najbliższym terminie.' + partNote + pay + '\nJeśli płatność została już zrealizowana, prosimy o zignorowanie tej wiadomości.';
    else if (st === 1) body = (anyPart ? 'wzywamy do zapłaty pozostałej części następujących należności (po uwzględnieniu wpłat):' : 'wzywamy do zapłaty następujących należności:') + '\n\n' + tab + '\n\nNależność główna' + (anyPart ? ' (pozostała do zapłaty)' : '') + ': ' + zl(sum) + '\nOdsetki ustawowe za opóźnienie w transakcjach handlowych (stan na ' + K.date(TODAY) + '): ' + zl(intr) + partNote + '\n\nProsimy o zapłatę do dnia ' + dl + '.' + pay + '\nDalsze odsetki naliczamy do dnia zapłaty.';
    else if (st === 2) body = (anyPart ? 'wzywamy do natychmiastowej zapłaty pozostałej części należności (po uwzględnieniu wpłat):' : 'wzywamy do natychmiastowej zapłaty należności:') + '\n\n' + tab + '\n\nNależność główna' + (anyPart ? ' (pozostała do zapłaty)' : '') + ': ' + zl(sum) + '\nOdsetki ustawowe za opóźnienie w transakcjach handlowych (stan na ' + K.date(TODAY) + '): ' + zl(intr) + '\nRekompensata za koszty odzyskiwania należności (art. 10 ustawy o przeciwdziałaniu nadmiernym opóźnieniom w transakcjach handlowych): ' + ln.map(function (x) { return eurFor(+x.v.gross) + ' euro'; }).join(' + ') + ', czyli ' + zl(comp) + ' (kurs ' + ln.map(function (x) { return String(fxFor(x.v)).replace('.', ','); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' / ') + ' zł/euro)\n\nRazem: ' + zl(sum + intr + comp) + partNote + '\n\nProsimy o zapłatę najpóźniej do dnia ' + dl + '.' + pay + '\nPo bezskutecznym upływie terminu skierujemy sprawę na drogę sądową, co zwiększy Państwa koszty o opłaty sądowe i zastępstwa procesowego.';
    else if (st === 3) {
      head = '';
      body = 'NOTA ODSETKOWA z dnia ' + K.date(TODAY) + '\nNabywca: ' + party + '\n\nOdsetki ustawowe za opóźnienie w transakcjach handlowych, stawka ' + String(c.rate).replace('.', ',') + '% w skali roku:\n\n' +
        ln.map(function (x) { var v = x.v; return '  • faktura ' + v.id + (v.ksef ? ' (numer KSeF ' + v.ksef + ')' : '') + ': kwota zaległa ' + zl(x.r) + ', od ' + K.date(K.add(v.due, 1)) + ' do ' + K.date(TODAY) + ' (' + ile(late(v),'d')+'): ' + zl(x.i); }).join('\n') +
        '\n\nOdsetki razem: ' + zl(intr) + '\nNależność główna: ' + zl(sum) + '\nRazem do zapłaty: ' + zl(sum + intr) + '\nOdsetki naliczamy do dnia zapłaty.' + pay;
    } else {
      var pl = (c.plans[party] || []).filter(function (x) { return !x.paid; });
      body = 'w nawiązaniu do zaległych należności:\n\n' + tab + '\n\nrazem ' + zl(sum) + ', proponujemy spłatę w ratach:\n\n' + (pl.length ? pl.map(function (x, i) { return '  ' + (i + 1) + '. ' + K.date(x.d) + ': ' + zl(x.amt); }).join('\n') : '  (najpierw zaplanuj raty w panelu windykacji)') +
        '\n\nW razie braku zapłaty którejkolwiek raty w terminie cała pozostała kwota staje się natychmiast wymagalna. Prosimy o potwierdzenie zgody na powyższe warunki.' + pay;
    }
    subj = (st === 0 ? 'Przypomnienie o płatności' : st === 1 ? 'Wezwanie do zapłaty' : st === 2 ? 'Ostateczne wezwanie do zapłaty' : st === 3 ? 'Nota odsetkowa' : 'Propozycja ugody ratalnej') + ' – ' + rows.map(function (o) { return o.v.id; }).join(', ');
    return { subj: subj, text: head + body + '\n\nZ poważaniem\n' + seller, sum: sum };
  }
  function letterDialog(party, rows) {
    var done = Math.max.apply(null, rows.map(function (o) { return (o.v.dun || []).length ? (o.v.dun[o.v.dun.length - 1].st + 1) : 0; }));
    var maxLate = Math.max.apply(null, rows.map(function (o) { return late(o.v); })), st = stageFor(maxLate, done), L;
    L = letter(party, rows, st);
    show('<h3>' + esc(party) + '</h3><div class="bos-note" style="font-size:13px">Wzór ogólny. Przy większych kwotach pismo warto skonsultować z prawnikiem. Odsetki liczone wg stawki z ustawień (' + String(cfg().rate).replace('.', ',') + '% rocznie).</div>' +
      '<label for="dnS">Rodzaj pisma</label><select id="dnS">' + STAGES.map(function (x, i) { return '<option value="' + i + '"' + (i === st ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
      '<label for="dnSub">Temat</label><input id="dnSub" value="' + esc(L.subj) + '"><label for="dnT">Treść</label><textarea id="dnT" style="width:100%;min-height:280px">' + esc(L.text) + '</textarea>' +
      '<div class="row" style="margin-top:12px"><button class="btn" id="dnC">Kopiuj</button><button class="btn g" id="dnM">Otwórz w poczcie</button><button class="btn g" id="dnP">Drukuj / PDF</button><button class="btn g" id="dnD">Zapisz jako wysłane</button><button class="btn g" id="dnX">Zamknij</button></div>');
    function show(h) {
      open(h);
      K.el('dnS').onchange = function () { st = +K.el('dnS').value; var x = letter(party, rows, st); K.el('dnSub').value = x.subj; K.el('dnT').value = x.text; };
      K.el('dnX').onclick = close;
      K.el('dnC').onclick = function () { try { navigator.clipboard.writeText(K.el('dnT').value).then(function () { toast('Skopiowano'); }, function () { toast('Zaznacz tekst i skopiuj ręcznie'); }); } catch (e) { toast('Zaznacz tekst i skopiuj ręcznie'); } };
      K.el('dnM').onclick = function () { location.href = 'mailto:?subject=' + encodeURIComponent(K.el('dnSub').value) + '&body=' + encodeURIComponent(K.el('dnT').value); };
      K.el('dnP').onclick = function () { pd_print('<div style="font:14px/1.5 sans-serif;max-width:720px;margin:30px auto"><h2>' + esc(K.el('dnSub').value) + '</h2><div style="white-space:pre-wrap">' + esc(K.el('dnT').value) + '</div></div>'); };
      K.el('dnD').onclick = function () { rows.forEach(function (o) { (INV()[o.i].dun = INV()[o.i].dun || []).push({ d: TODAY, st: +K.el('dnS').value }); }); save(); close(); toast('Zapisano w historii faktur'); view(K.el('view')); };
    }
  }

  /* ---- panel ---- */
  var sortKeys = function (g) { return Object.keys(g).sort(function (a, b) { var f = function (k) { return g[k].reduce(function (s, o) { return s + rem(o.v); }, 0); }; return f(b) - f(a); }); };
  function view(h) {
    var c = cfg(), L = opn('sprzedażowa').filter(function (o) { return late(o.v) > 0; }).sort(function (a, b) { return late(b.v) - late(a.v); }), g = grp(L), tot = 0, intr = 0, comp = 0;
    L.forEach(function (o) { tot += rem(o.v); intr += interest(o.v); comp += r2(eurFor(+o.v.gross) * fxFor(o.v)); });
    var keys = sortKeys(g), soon = opn('sprzedażowa').filter(function (o) { return late(o.v) <= 0 && late(o.v) >= -7; });
    h.innerHTML = '<div class="kpis"><div class="kpi"><span>Przeterminowane</span><b style="color:' + (L.length ? 'var(--bad)' : 'var(--ok)') + '">' + K.zl(tot) + '</b><em>' + ile(L.length, 'fk') + ', ' + ile(keys.length, 'kl') + '</em></div><div class="kpi"><span>Odsetki do tej pory</span><b>' + K.zl(intr) + '</b><em>stawka ' + String(c.rate).replace('.', ',') + '%</em></div><div class="kpi"><span>Rekompensaty (art. 10)</span><b>' + K.zl(comp) + '</b><em>40/70/100 EUR za fakturę</em></div></div>' +
      (soon.length ? '<div class="bos-note">Termin płatności w ciągu 7 dni: ' + ile(soon.length,'fk')+' na ' + K.zl(soon.reduce(function (s, o) { return s + rem(o.v); }, 0)) + '.</div>' : '') +
      '<div class="row"><button class="btn sm" id="dnB">Import wyciągu bankowego</button><button class="btn g sm" id="dnSet">Ustawienia</button></div>' +
      (L.length ? keys.map(function (p, k) {
        var rows = g[p], mx = Math.max.apply(null, rows.map(function (o) { return late(o.v); })), cs = c.cases[p] || '', pl = (c.plans[p] || []);
        return '<div class="chart" style="margin:12px 0"><div class="bos-line"><b>' + esc(p) + '</b><span>' + K.zl(rows.reduce(function (s, o) { return s + rem(o.v); }, 0)) + ' · do ' + ile(mx,'d')+' po terminie</span></div>' +
          '<div class="row" style="margin:6px 0;align-items:center"><label for="dnC' + k + '" style="margin:0">Status sprawy</label><select id="dnC' + k + '" data-cs="' + k + '">' + CASES.map(function (x) { return '<option value="' + x + '"' + (x === cs ? ' selected' : '') + '>' + (x || '— brak —') + '</option>'; }).join('') + '</select></div>' +
          (pl.length ? '<div style="font-size:13px;margin:4px 0">Ugoda: ' + pl.map(function (x, i) { return '<label style="margin-right:10px"><input type="checkbox" data-pp="' + k + ':' + i + '"' + (x.paid ? ' checked' : '') + '> ' + K.date(x.d) + ' ' + K.zl(x.amt) + '</label>'; }).join('') + '</div>' : '') +
          '<div><table class="tb"><tr><th>Faktura</th><th>Termin</th><th>Dni</th><th>Brutto</th><th>Zapłacono</th><th>Do zapłaty</th><th>Odsetki</th><th>Pisma</th><th></th></tr>' + rows.map(function (o) { var d = o.v.dun || []; return '<tr><td>' + esc(o.v.id) + '</td><td>' + K.date(o.v.due) + '</td><td class="bad">' + late(o.v) + '</td><td>' + K.zl(o.v.gross) + '</td><td>' + (paidSum(o.v) ? K.zl(paidSum(o.v)) : '—') + '</td><td><b>' + K.zl(rem(o.v)) + '</b></td><td>' + K.zl(interest(o.v)) + '</td><td>' + (d.length ? d.map(function (x) { return esc(STAGES[x.st].split(' ')[0]) + ' ' + K.date(x.d); }).join(', ') : '<span style="color:var(--mut)">brak</span>') + '</td><td><button class="btn g sm" data-pay="' + o.i + '">Wpłata</button></td></tr>'; }).join('') + '</table></div>' +
          '<div class="row" style="margin-top:8px"><button class="btn sm" data-dn="' + k + '">Przygotuj pismo</button><button class="btn g sm" data-pl="' + k + '">Zaplanuj ugodę ratalną</button></div></div>';
      }).join('') : '<div class="bos-note">Brak przeterminowanych faktur sprzedażowych.</div>');
    h.querySelectorAll('[data-dn]').forEach(function (b) { b.onclick = function () { letterDialog(keys[+b.dataset.dn], g[keys[+b.dataset.dn]]); }; });
    h.querySelectorAll('[data-pl]').forEach(function (b) { b.onclick = function () { planDialog(keys[+b.dataset.pl], g[keys[+b.dataset.pl]]); }; });
    h.querySelectorAll('[data-pay]').forEach(function (b) { b.onclick = function () { payDialog(+b.dataset.pay); }; });
    h.querySelectorAll('[data-cs]').forEach(function (e) { e.onchange = function () { cfg().cases[keys[+e.dataset.cs]] = e.value; save(); toast('Zapisano status sprawy'); }; });
    h.querySelectorAll('[data-pp]').forEach(function (e) { e.onchange = function () { var a = e.dataset.pp.split(':'); cfg().plans[keys[+a[0]]][+a[1]].paid = e.checked; save(); }; });
    K.el('dnB').onclick = bankDialog; K.el('dnSet').onclick = settings;
  }

  /* wpłata częściowa lub całkowita ręcznie */
  function payDialog(i) {
    var v = INV()[i]; if (!v) return;
    open('<h3>Wpłata do faktury ' + esc(v.id) + '</h3><div class="bos-note" style="font-size:13px">Do zapłaty: <b>' + K.zl(rem(v)) + '</b>. Wpłata równa lub większa zamyka fakturę.</div>' +
      '<div class="fg"><div><label for="pyA">Kwota wpłaty</label><input id="pyA" type="number" step="0.01" value="' + rem(v) + '"></div><div><label for="pyD">Data wpłaty</label><input id="pyD" type="date" value="' + TODAY + '"></div></div><div class="row" style="margin-top:12px"><button class="btn" id="pyOk">Dodaj wpłatę</button><button class="btn g" id="pyX">Anuluj</button></div>');
    K.el('pyX').onclick = close;
    K.el('pyOk').onclick = function () {
      var a = r2(K.el('pyA').value), d = K.el('pyD').value || TODAY; if (!(a > 0)) { toast('Wpisz kwotę wpłaty'); return; }
      applyPay(v, a, d, 'Wpłata ręczna'); save(); close(); toast('Zapisano wpłatę'); view(K.el('view'));
    };
  }
  function applyPay(v, a, d, note) {
    var left = rem(v);
    (v.part = v.part || []).push({ d: d, amt: Math.min(a, left), note: note || '' });
    if (a >= left - 0.004) { v.st = 'opłacona'; v.pd = d; if (a > left + 0.004) v.over = r2(a - left); payPost(v); }
  }

  /* plan ugody */
  function planDialog(party, rows) {
    var sum = r2(rows.reduce(function (s, o) { return s + rem(o.v); }, 0));
    open('<h3>Ugoda ratalna: ' + esc(party) + '</h3><div class="bos-note" style="font-size:13px">Zaległość: <b>' + K.zl(sum) + '</b>. Raty będą równe, ostatnia wyrówna kwotę.</div>' +
      '<div class="fg"><div><label for="plN">Liczba rat</label><input id="plN" type="number" min="2" max="36" value="3"></div><div><label for="plD">Termin pierwszej raty</label><input id="plD" type="date" value="' + K.add(TODAY, 14) + '"></div><div><label for="plI">Odstęp między ratami (dni)</label><input id="plI" type="number" min="7" value="30"></div></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn" id="plOk">Utwórz plan</button><button class="btn g" id="plX">Anuluj</button></div>');
    K.el('plX').onclick = close;
    K.el('plOk').onclick = function () {
      var n = Math.max(2, Math.min(36, +K.el('plN').value || 3)), d0 = K.el('plD').value || TODAY, gap = Math.max(7, +K.el('plI').value || 30), each = Math.floor(sum / n * 100) / 100, pl = [];
      for (var k = 0; k < n; k++) pl.push({ d: K.add(d0, k * gap), amt: k === n - 1 ? r2(sum - each * (n - 1)) : each, paid: false });
      cfg().plans[party] = pl; cfg().cases[party] = 'Ugoda'; save(); close(); toast('Plan ugody zapisany. Pismo „Propozycja ugody” przygotujesz w oknie pisma.'); view(K.el('view'));
    };
  }

  function settings() {
    var c = cfg(), months = {}; INV().forEach(function (v) { if (v.type === 'sprzedażowa' && !v.draft && v.st !== 'opłacona') months[fxKey(v)] = 1; });
    open('<h3>Ustawienia windykacji</h3><label for="dsR">Odsetki za opóźnienie w transakcjach handlowych (% rocznie)</label><input id="dsR" type="number" step="0.01" value="' + c.rate + '"><div style="font-size:12px;color:var(--mut)">Stawka = stopa referencyjna NBP + 10 punktów procentowych (w transakcjach handlowych). Sprawdź aktualną stopę na stronie NBP i wpisz tu wynik.</div>' +
      '<label for="dsE">Kurs euro domyślny (zł)</label><input id="dsE" type="number" step="0.0001" value="' + c.eur + '"><div style="font-size:12px;color:var(--mut)">Używany, gdy nie ma pobranego kursu dla miesiąca terminu płatności.</div>' +
      '<div class="row" style="margin:8px 0"><button type="button" class="btn g sm" id="dsN">Pobierz kursy NBP dla otwartych faktur</button></div><div id="dsNs" role="status" style="font-size:13px">' + (Object.keys(c.fx).length ? 'Zapisane kursy: ' + Object.keys(c.fx).sort().map(function (k) { return k + ' = ' + String(c.fx[k].r).replace('.', ','); }).join(', ') : 'Brak pobranych kursów.') + '</div>' +
      '<label for="dsD">Termin zapłaty w piśmie (dni)</label><input id="dsD" type="number" value="' + c.days + '"><div class="row" style="margin-top:12px"><button class="btn" id="dsOk">Zapisz</button><button class="btn g" id="dsX">Anuluj</button></div>');
    K.el('dsX').onclick = close;
    K.el('dsN').onclick = function () { fetchFx(Object.keys(months), K.el('dsNs')); };
    K.el('dsOk').onclick = function () { var d = cfg(); d.rate = +K.el('dsR').value || 0; d.eur = +K.el('dsE').value || 4.3; d.days = Math.max(1, +K.el('dsD').value || 7); save(); close(); toast('Zapisano ustawienia windykacji'); if (S.panel === 'wnd') view(K.el('view')); };
  }
  /* kurs średni NBP z ostatniego dnia roboczego miesiąca poprzedzającego miesiąc terminu (tylko odczyt, bez wysyłania danych firmy) */
  function fetchFx(list, out) {
    var c = cfg(), todo = list.filter(function (k) { return !c.fx[k]; });
    if (!todo.length) { out.textContent = 'Kursy dla wszystkich miesięcy są już zapisane.'; return; }
    out.textContent = 'Pobieranie z NBP…';
    var one = function (mk) {
      var y = +mk.slice(0, 4), m = +mk.slice(5, 7), last = new Date(Date.UTC(y, m - 1, 0)), first = new Date(Date.UTC(y, m - 1, 0)); first.setUTCDate(first.getUTCDate() - 12);
      var f = function (d) { return d.toISOString().slice(0, 10); };
      return fetch('https://api.nbp.pl/api/exchangerates/rates/a/eur/' + f(first) + '/' + f(last) + '/?format=json').then(function (r) { if (!r.ok) throw new Error('NBP ' + r.status); return r.json(); }).then(function (j) { var x = j.rates[j.rates.length - 1]; c.fx[mk] = { r: x.mid, d: x.effectiveDate }; });
    };
    Promise.all(todo.map(function (k) { return one(k).catch(function () { return null; }); })).then(function () {
      save(); var got = todo.filter(function (k) { return c.fx[k]; }).length;
      out.textContent = got === todo.length ? 'Pobrano kursy: ' + got + '.' : 'Pobrano ' + got + ' z ' + todo.length + '. Przy braku internetu lub blokadzie NBP wpisz kurs ręcznie.';
    });
  }

  /* ---- wyciąg bankowy ---- */
  var HDR = { date: /data.*(ksi|oper|trans|waluty)|^data$|date/i, amt: /kwota|amount|wartość|wartosc/i, cred: /uznan|wpływ|wplyw|credit|ma$/i, deb: /obci|wypł|wypl|debit|wn$/i, title: /tytu|opis|title|descr|szczeg/i, party: /kontrahent|nadawca|odbiorca|nazwa|zleceniodawca|beneficjent|counterpart|payer/i };
  function guess(head) {
    var m = {}; head.forEach(function (h, i) { Object.keys(HDR).forEach(function (k) { if (m[k] == null && HDR[k].test(String(h).trim())) m[k] = i; }); });
    return m;
  }
  function parseBank(rows, m) {
    var I = window.bosKsefImport, out = [];
    rows.forEach(function (r) {
      var amt = m.amt != null && m.amt !== '' ? I.num(r[m.amt]) : 0;
      if (m.cred != null && m.cred !== '' && I.num(r[m.cred])) amt = Math.abs(I.num(r[m.cred]));
      if (m.deb != null && m.deb !== '' && I.num(r[m.deb])) amt = -Math.abs(I.num(r[m.deb]));
      var d = I.day(r[m.date]); if (!d || !amt) return;
      out.push({ d: d, amt: r2(amt), title: String(r[m.title] || ''), party: String(m.party != null && m.party !== '' ? r[m.party] || '' : '') });
    });
    return out;
  }
  var parseMt940 = function (t) { return window.bosLogic.parseMt940(t); };
  function subset(list, target) {
    var best = null; (function go(i, sum, pick) {
      if (best || pick.length > 8) return;
      if (Math.abs(sum - target) < 0.005 && pick.length > 1) { best = pick.slice(); return; }
      for (var j = i; j < list.length && !best; j++) if (sum + list[j].g <= target + 0.005) { pick.push(list[j]); go(j + 1, sum + list[j].g, pick); pick.pop(); }
    })(0, 0, []); return best;
  }
  function match(txs) {
    var used = {}, res = [];
    txs.forEach(function (t) {
      var type = t.amt > 0 ? 'sprzedażowa' : 'zakupowa', amt = Math.abs(t.amt), txt = norm(t.title + ' ' + t.party), cand = opn(type).filter(function (o) { return !used[o.i]; });
      /* od 2027 r. w tytule jest numer KSeF; wycinamy numery KSeF przed szukaniem numerów faktur, bo zawierają NIP i datę */
      var byK = cand.filter(function (o) { var k = norm(o.v.ksef); return k.length >= 32 && txt.indexOf(k) >= 0; }), bare = txt;
      INV().forEach(function (v) { var k = norm(v.ksef); if (k.length >= 32) bare = bare.split(k).join(' '); });
      bare = bare.replace(/\d{10}20\d{6}[0-9a-f]{14}/g, ' ');
      var hit = cand.filter(function (o) { var id = norm(o.v.id); return byK.indexOf(o) >= 0 || (id.length >= 4 && bare.indexOf(id) >= 0); });
      var out = { t: t, inv: [], q: 'none', note: '' };
      if (hit.length) {
        var s = r2(hit.reduce(function (a, o) { return a + rem(o.v); }, 0));
        out.inv = hit; out.q = Math.abs(s - amt) < 0.01 ? 'sure' : (hit.length === 1 ? 'part' : 'diff');
        var what = byK.length === hit.length ? 'numer KSeF' : 'numer faktury';
        out.note = out.q === 'sure' ? (hit.length > 1 ? 'Wpłata zbiorcza: numery faktur w tytule, suma zgodna' : what.charAt(0).toUpperCase() + what.slice(1) + ' w tytule, kwota zgodna') : (amt < s ? 'Wpłata częściowa' : 'Nadpłata') + ': ' + what + ' w tytule, ale kwota inna (do zapłaty: ' + K.zl(s) + ', wpłata: ' + K.zl(amt) + '). Sprawdź: częściowa wpłata lub błąd';
      } else {
        var ex = cand.filter(function (o) { return Math.abs(rem(o.v) - amt) < 0.01; });
        var nm = function (o) { var w = norm(o.v.party).slice(0, 8); return w.length >= 4 && txt.indexOf(w) >= 0; };
        var nip = function (o) { var n = String(o.v.nip || '').replace(/\D/g, ''); return n.length === 10 && txt.indexOf(n) >= 0; };
        var byN = ex.filter(function (o) { return nm(o) || nip(o); });
        if (byN.length === 1) { out.inv = byN; out.q = 'likely'; out.note = 'Kwota zgodna i nazwa lub NIP kontrahenta w opisie'; }
        else if (ex.length === 1) { out.inv = ex; out.q = 'likely'; out.note = 'Kwota zgodna z jedną otwartą fakturą (brak numeru w tytule)'; }
        else if (ex.length > 1) { out.q = 'amb'; out.note = 'Kwota pasuje do kilku faktur: ' + ex.slice(0, 4).map(function (o) { return o.v.id; }).join(', '); out.inv = []; }
        else {
          var pc = cand.filter(function (o) { return nm(o) || nip(o); }).map(function (o) { return { o: o, g: rem(o.v) }; }), sb = pc.length > 1 ? subset(pc, amt) : null;
          if (sb) { out.inv = sb.map(function (x) { return x.o; }); out.q = 'likely'; out.note = 'Wpłata zbiorcza: suma faktur kontrahenta zgodna z kwotą'; }
          else out.note = 'Nie znaleziono faktury o tej kwocie';
        }
      }
      if (out.q === 'sure' || out.q === 'likely' || out.q === 'part') out.inv.forEach(function (o) { used[o.i] = 1; });
      res.push(out);
    });
    return res;
  }
  var QL = { sure: 'pewne', likely: 'prawdopodobne', part: 'kwota inna (wpłata częściowa lub nadpłata)', diff: 'kwota inna', amb: 'niejednoznaczne', none: 'brak' };
  function bankDialog() {
    open('<h3>Import wyciągu bankowego</h3><div class="bos-note" style="font-size:13px">Wgraj plik CSV lub Excel z historią rachunku (z banku: „Eksport historii”). Aplikacja dopasuje wpłaty do faktur sprzedażowych, a wypłaty do zakupowych. Nic nie zmieni, dopóki nie zatwierdzisz.</div><input type="file" id="bkF" accept=".csv,.xlsx,.sta,.mt940,.940,.txt"><div id="bkO" role="status" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn g" id="bkX">Zamknij</button></div>');
    K.el('bkX').onclick = close;
    K.el('bkF').onchange = function () {
      var f = this.files[0]; if (!f) return; var I = window.bosKsefImport, ext = f.name.split('.').pop().toLowerCase();
      f.arrayBuffer().then(function (buf) {
        if (ext === 'xlsx') return I.parseXlsx(buf);
        var head = new TextDecoder('windows-1250').decode(buf).slice(0, 4000);
        if (/^:(20|25|28C|60F):/m.test(head) || /\.(sta|mt940|940)$/.test(f.name.toLowerCase())) return { mt940: new TextDecoder('windows-1250').decode(buf) };
        var bad = /�/.test(new TextDecoder().decode(buf).slice(0, 3000));
        return I.parseCsv(new TextDecoder(bad ? 'windows-1250' : 'utf-8').decode(buf).replace(/^﻿/, ''));
      }).then(function (rows) { if (rows && rows.mt940) { var t = parseMt940(rows.mt940); if (!t.length) { K.el('bkO').innerHTML = '<div class="bad">Nie znaleziono operacji w pliku MT940.</div>'; return; } K.el('bkO').innerHTML = '<div id="bkR"></div>'; results(match(t)); } else stage(rows); }, function (e) { K.el('bkO').textContent = 'Nie udało się wczytać pliku: ' + (e && e.message || e); });
    };
  }
  function stage(rows) {
    var hi = 0; for (var i = 0; i < Math.min(rows.length, 15); i++) { var g = guess(rows[i]); if (g.date != null && (g.amt != null || g.cred != null)) { hi = i; break; } }
    var head = rows[hi] || [], body = rows.slice(hi + 1), key = head.map(String).join('|'), m = cfg().bankMap[key] || guess(head), box = K.el('bkO');
    var sel = function (k, l, opt) { return '<div><label for="bk_' + k + '">' + l + '</label><select id="bk_' + k + '"><option value="">' + (opt ? 'brak' : '—') + '</option>' + head.map(function (h, i) { return '<option value="' + i + '"' + (m[k] === i ? ' selected' : '') + '>' + esc(String(h).slice(0, 40) || 'kolumna ' + (i + 1)) + '</option>'; }).join('') + '</select></div>'; };
    box.innerHTML = '<div class="fg">' + sel('date', 'Data operacji') + sel('amt', 'Kwota (ze znakiem)', 1) + sel('cred', 'Uznania (jeśli osobna kolumna)', 1) + sel('deb', 'Obciążenia (jeśli osobna kolumna)', 1) + sel('title', 'Tytuł / opis') + sel('party', 'Kontrahent', 1) + '</div><div class="row" style="margin-top:8px"><button class="btn" id="bkGo">Dopasuj do faktur</button></div><div id="bkR"></div>';
    K.el('bkGo').onclick = function () {
      var mm = {}; ['date', 'amt', 'cred', 'deb', 'title', 'party'].forEach(function (k) { var v = K.el('bk_' + k).value; mm[k] = v === '' ? null : +v; });
      if (mm.date == null || (mm.amt == null && mm.cred == null && mm.deb == null)) { toast('Wskaż kolumny daty i kwoty'); return; }
      cfg().bankMap[key] = mm; save();
      var txs = parseBank(body, mm); if (!txs.length) { K.el('bkR').innerHTML = '<div class="bad">Nie znaleziono żadnych operacji. Sprawdź wskazane kolumny.</div>'; return; }
      results(match(txs));
    };
  }
  function results(R) {
    var box = K.el('bkR'), c = { sure: 0, likely: 0, part: 0, diff: 0, amb: 0, none: 0 }; R.forEach(function (r) { c[r.q]++; });
    box.innerHTML = '<div style="margin:10px 0"><b>' + R.length + ' operacji:</b> pewne ' + c.sure + ', prawdopodobne ' + c.likely + ', do sprawdzenia ' + (c.part + c.diff + c.amb) + ', bez dopasowania ' + c.none + '</div>' +
      '<div><table class="tb"><tr><th>Zaznacz</th><th>Data</th><th>Kwota</th><th>Opis z banku</th><th>Faktura</th><th>Ocena</th></tr>' + R.map(function (r, i) {
        var ok = r.inv.length && (r.q === 'sure' || r.q === 'likely' || r.q === 'part');
        return '<tr><td>' + (ok ? '<input type="checkbox" data-bk="' + i + '" aria-label="Zatwierdź dopasowanie"' + (r.q === 'sure' ? ' checked' : '') + '>' : '') + '</td><td>' + K.date(r.t.d) + '</td><td class="' + (r.t.amt < 0 ? 'bad' : '') + '">' + K.zl(r.t.amt) + '</td><td style="max-width:260px">' + esc(r.t.party) + '<br><small>' + esc(r.t.title.slice(0, 120)) + '</small></td><td>' + (r.inv.length ? r.inv.map(function (o) { return esc(o.v.id) + ' (' + esc(o.v.party) + ')'; }).join('<br>') : '—') + '</td><td><b>' + QL[r.q] + '</b><br><small>' + esc(r.note) + '</small></td></tr>';
      }).join('') + '</table></div><div class="row" style="margin-top:10px"><button class="btn" id="bkOk">Zaksięguj zaznaczone wpłaty</button></div>';
    K.el('bkOk').onclick = function () {
      var n = 0; box.querySelectorAll('[data-bk]:checked').forEach(function (cb) {
        var r = R[+cb.dataset.bk], a = Math.abs(r.t.amt);
        r.inv.forEach(function (o) {
          var v = INV()[o.i]; if (!v || v.st === 'opłacona') return;
          var pay = r.inv.length === 1 ? a : rem(v);
          if ((v.part || []).some(function (x) { return x.d === r.t.d && Math.abs(x.amt - pay) < 0.005 && x.note === 'Wyciąg bankowy'; })) return;
          applyPay(v, pay, r.t.d, 'Wyciąg bankowy'); v.bankNote = 'Wyciąg bankowy ' + r.t.d; n++;
        });
      });
      if (!n) { toast('Nic nie zaznaczono'); return; }
      save(); close(); toast('Zaksięgowano wpłaty: ' + ile(n,'fk')); view(K.el('view'));
    };
  }
  window.bosCollect = { settings: settings, parseMt940: parseMt940, rem: rem, applyPay: applyPay, match: match, parseBank: parseBank, guess: guess, letter: letter, interest: interest, eurFor: eurFor };
  /* przypomnienia wewnątrz aplikacji (zakładka Terminy i dzwonek): nic nie jest wysyłane na zewnątrz */
  (window.bosDeadlineHooks = window.bosDeadlineHooks || []).push(function (put) {
    if (!K.can('wnd')) return;
    var c = cfg();
    opn('sprzedażowa').forEach(function (o) {
      var v = o.v, d = v.dun || [], last = d.length ? d[d.length - 1] : null;
      if (!last) put(K.add(v.due, 1), 'Windykacja', 'Przypomnij klientowi o fakturze ' + v.id + ' (' + v.party + ', ' + K.zl(rem(v)) + ')', 'wnd');
      else if (last.st < 2) put(K.add(last.d, 14), 'Windykacja', 'Kolejne pismo do ' + v.party + ' w sprawie ' + v.id + ' (po ' + STAGES[last.st].toLowerCase() + ')', 'wnd');
    });
    Object.keys(c.plans).forEach(function (p) { c.plans[p].forEach(function (x, i) { if (!x.paid) put(x.d, 'Windykacja', 'Rata ugody ' + (i + 1) + ': ' + p + ', ' + K.zl(x.amt), 'wnd'); }); });
  });
  K.panel('wnd', 'Windykacja', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Księgowy', 'Prawnik'], view);
})();
