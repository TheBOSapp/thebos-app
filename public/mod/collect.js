/* Windykacja: przeterminowane należności, pisma do klientów, import wyciągu bankowego z dopasowaniem do faktur. */
(function () {
  var K = window.bosK;
  var zl = function (x) { return (+x || 0).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł'; };
  var r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };
  var cfg = function () { return S.biz.dun = Object.assign({ rate: 14, eur: 4.3, days: 7 }, S.biz.dun || {}); };
  var late = function (v) { return Math.round((new Date(TODAY + 'T12:00:00') - new Date(v.due + 'T12:00:00')) / 864e5); };
  var opn = function (type) { return INV().map(function (v, i) { return { v: v, i: i }; }).filter(function (o) { return o.v.type === type && !o.v.draft && o.v.st !== 'opłacona' && !(+o.v.gross < 0); }); };
  var STAGES = ['Przypomnienie o płatności', 'Wezwanie do zapłaty', 'Ostateczne wezwanie przedsądowe'];
  var stageFor = function (days, done) { var s = days >= 30 ? 2 : days >= 14 ? 1 : 0; return Math.max(s, Math.min(2, done)); };
  /* rekompensata (art. 10 ustawy o przeciwdziałaniu nadmiernym opóźnieniom): 40, 70 lub 100 euro zależnie od kwoty faktury */
  var eurFor = function (g) { return g >= 50000 ? 100 : g > 5000 ? 70 : 40; };
  var interest = function (v) { return r2((+v.gross || 0) * cfg().rate / 100 * Math.max(0, late(v)) / 365); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, ''); };
  var grp = function (rows) { var g = {}; rows.forEach(function (o) { (g[o.v.party || '(bez nazwy)'] = g[o.v.party || '(bez nazwy)'] || []).push(o); }); return g; };

  /* ---- pismo ---- */
  function letter(party, rows, st) {
    var c = cfg(), seller = (S.biz.ksefCfg && S.biz.ksefCfg.name) || S.biz.name || '', bank = (S.biz.invTpl || {}).bank || '';
    var sum = 0, intr = 0, comp = 0, tab = rows.map(function (o) {
      var v = o.v, i = interest(v), e = r2(eurFor(+v.gross) * c.eur); sum += +v.gross; intr += i; comp += e;
      return '  • faktura ' + v.id + ', termin ' + v.due + ', kwota ' + zl(v.gross) + (st > 0 ? ', odsetki ' + zl(i) : '') + ' (' + late(v) + ' dni po terminie)';
    }).join('\n');
    var dl = K.date(K.add(TODAY, c.days)), pay = bank ? '\nRachunek do wpłaty: ' + bank : '';
    var head = 'Szanowni Państwo,\n\n';
    var body = st === 0 ? 'uprzejmie przypominamy, że poniższe faktury nie zostały jeszcze opłacone:\n\n' + tab + '\n\nŁącznie do zapłaty: ' + zl(sum) + '. Prosimy o wpłatę w najbliższym terminie.' + pay + '\nJeśli płatność została już zrealizowana, prosimy o zignorowanie tej wiadomości.'
      : st === 1 ? 'wzywamy do zapłaty następujących należności:\n\n' + tab + '\n\nNależność główna: ' + zl(sum) + '\nOdsetki ustawowe za opóźnienie w transakcjach handlowych (stan na ' + K.date(TODAY) + '): ' + zl(intr) + '\n\nZapłaty prosimy dokonać do dnia ' + dl + '.' + pay + '\nDalsze odsetki naliczamy do dnia zapłaty.'
      : 'wzywamy do natychmiastowej zapłaty należności:\n\n' + tab + '\n\nNależność główna: ' + zl(sum) + '\nOdsetki ustawowe za opóźnienie w transakcjach handlowych (stan na ' + K.date(TODAY) + '): ' + zl(intr) + '\nRekompensata za koszty odzyskiwania należności (art. 10 ustawy o przeciwdziałaniu nadmiernym opóźnieniom w transakcjach handlowych), równowartość ' + rows.map(function (o) { return eurFor(+o.v.gross); }).join(' + ') + ' euro, ' + zl(comp) + ' wg kursu ' + String(c.eur).replace('.', ',') + ' zł/euro\n\nRazem: ' + zl(sum + intr + comp) + '\n\nZapłaty prosimy dokonać w nieprzekraczalnym terminie do dnia ' + dl + '.' + pay + '\nPo bezskutecznym upływie terminu skierujemy sprawę na drogę sądową, co zwiększy Państwa koszty o opłaty sądowe i zastępstwa procesowego.';
    var subj = (st === 0 ? 'Przypomnienie o płatności' : st === 1 ? 'Wezwanie do zapłaty' : 'Ostateczne wezwanie do zapłaty') + ' – ' + rows.map(function (o) { return o.v.id; }).join(', ');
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
  function view(h) {
    var c = cfg(), L = opn('sprzedażowa').filter(function (o) { return late(o.v) > 0; }).sort(function (a, b) { return late(b.v) - late(a.v); }), g = grp(L), tot = 0, intr = 0;
    L.forEach(function (o) { tot += +o.v.gross; intr += interest(o.v); });
    h.innerHTML = '<div class="kpis"><div class="kpi"><span>Przeterminowane</span><b style="color:' + (L.length ? 'var(--bad)' : 'var(--ok)') + '">' + K.zl(tot) + '</b><em>' + L.length + ' faktur, ' + Object.keys(g).length + ' klientów</em></div><div class="kpi"><span>Odsetki do tej pory</span><b>' + K.zl(intr) + '</b><em>stawka ' + String(c.rate).replace('.', ',') + '%</em></div></div>' +
      '<div class="row"><button class="btn sm" id="dnB">Import wyciągu bankowego</button><button class="btn g sm" id="dnSet">Ustawienia</button></div>' +
      (L.length ? Object.keys(g).sort(function (a, b) { return g[b].reduce(function (s, o) { return s + +o.v.gross; }, 0) - g[a].reduce(function (s, o) { return s + +o.v.gross; }, 0); }).map(function (p, k) {
        var rows = g[p], mx = Math.max.apply(null, rows.map(function (o) { return late(o.v); }));
        return '<div class="chart" style="margin:12px 0"><div class="bos-line"><b>' + esc(p) + '</b><span>' + K.zl(rows.reduce(function (s, o) { return s + +o.v.gross; }, 0)) + ' · do ' + mx + ' dni po terminie</span></div>' +
          '<div style="overflow-x:auto"><table class="tb"><tr><th>Faktura</th><th>Termin</th><th>Dni</th><th>Brutto</th><th>Odsetki</th><th>Pisma</th></tr>' + rows.map(function (o) { var d = o.v.dun || []; return '<tr><td>' + esc(o.v.id) + '</td><td>' + K.date(o.v.due) + '</td><td class="bad">' + late(o.v) + '</td><td>' + K.zl(o.v.gross) + '</td><td>' + K.zl(interest(o.v)) + '</td><td>' + (d.length ? d.map(function (x) { return esc(STAGES[x.st].split(' ')[0]) + ' ' + K.date(x.d); }).join(', ') : '<span style="color:var(--mut)">brak</span>') + '</td></tr>'; }).join('') + '</table></div>' +
          '<div class="row" style="margin-top:8px"><button class="btn sm" data-dn="' + k + '">Przygotuj pismo</button></div></div>';
      }).join('') : '<div class="bos-note">Brak przeterminowanych faktur sprzedażowych.</div>');
    var keys = Object.keys(g).sort(function (a, b) { return g[b].reduce(function (s, o) { return s + +o.v.gross; }, 0) - g[a].reduce(function (s, o) { return s + +o.v.gross; }, 0); });
    h.querySelectorAll('[data-dn]').forEach(function (b) { b.onclick = function () { letterDialog(keys[+b.dataset.dn], g[keys[+b.dataset.dn]]); }; });
    K.el('dnB').onclick = bankDialog; K.el('dnSet').onclick = settings;
  }
  function settings() {
    var c = cfg();
    open('<h3>Ustawienia windykacji</h3><label for="dsR">Odsetki za opóźnienie w transakcjach handlowych (% rocznie)</label><input id="dsR" type="number" step="0.01" value="' + c.rate + '"><div style="font-size:12px;color:var(--mut)">Stawka = stopa referencyjna NBP + 10 punktów procentowych (w transakcjach handlowych). Sprawdź aktualną stopę na stronie NBP i wpisz tu wynik.</div>' +
      '<label for="dsE">Kurs euro do rekompensaty (zł)</label><input id="dsE" type="number" step="0.0001" value="' + c.eur + '"><div style="font-size:12px;color:var(--mut)">Ustawa przewiduje średni kurs NBP z ostatniego dnia roboczego miesiąca poprzedzającego miesiąc, w którym świadczenie stało się wymagalne. Dla pewności wpisz ten kurs.</div>' +
      '<label for="dsD">Termin zapłaty w piśmie (dni)</label><input id="dsD" type="number" value="' + c.days + '"><div class="row" style="margin-top:12px"><button class="btn" id="dsOk">Zapisz</button><button class="btn g" id="dsX">Anuluj</button></div>');
    K.el('dsX').onclick = close;
    K.el('dsOk').onclick = function () { S.biz.dun = { rate: +K.el('dsR').value || 0, eur: +K.el('dsE').value || 4.3, days: Math.max(1, +K.el('dsD').value || 7) }; save(); close(); view(K.el('view')); };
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
      var hit = cand.filter(function (o) { var id = norm(o.v.id); return id.length >= 4 && txt.indexOf(id) >= 0; });
      var out = { t: t, inv: [], q: 'none', note: '' };
      if (hit.length) {
        var s = r2(hit.reduce(function (a, o) { return a + +o.v.gross; }, 0));
        out.inv = hit; out.q = Math.abs(s - amt) < 0.01 ? 'sure' : 'diff';
        out.note = out.q === 'sure' ? (hit.length > 1 ? 'Wpłata zbiorcza: numery faktur w tytule, suma zgodna' : 'Numer faktury w tytule, kwota zgodna') : 'Numer faktury w tytule, ale kwota inna (faktury: ' + K.zl(s) + ', wpłata: ' + K.zl(amt) + '). Sprawdź: częściowa wpłata lub błąd';
      } else {
        var ex = cand.filter(function (o) { return Math.abs(+o.v.gross - amt) < 0.01; });
        var nm = function (o) { var w = norm(o.v.party).slice(0, 8); return w.length >= 4 && txt.indexOf(w) >= 0; };
        var nip = function (o) { var n = String(o.v.nip || '').replace(/\D/g, ''); return n.length === 10 && txt.indexOf(n) >= 0; };
        var byN = ex.filter(function (o) { return nm(o) || nip(o); });
        if (byN.length === 1) { out.inv = byN; out.q = 'likely'; out.note = 'Kwota zgodna i nazwa lub NIP kontrahenta w opisie'; }
        else if (ex.length === 1) { out.inv = ex; out.q = 'likely'; out.note = 'Kwota zgodna z jedną otwartą fakturą (brak numeru w tytule)'; }
        else if (ex.length > 1) { out.q = 'amb'; out.note = 'Kwota pasuje do kilku faktur: ' + ex.slice(0, 4).map(function (o) { return o.v.id; }).join(', '); out.inv = []; }
        else {
          var pc = cand.filter(function (o) { return nm(o) || nip(o); }).map(function (o) { return { o: o, g: +o.v.gross }; }), sb = pc.length > 1 ? subset(pc, amt) : null;
          if (sb) { out.inv = sb.map(function (x) { return x.o; }); out.q = 'likely'; out.note = 'Wpłata zbiorcza: suma faktur kontrahenta zgodna z kwotą'; }
          else out.note = 'Nie znaleziono faktury o tej kwocie';
        }
      }
      if (out.q === 'sure' || out.q === 'likely') out.inv.forEach(function (o) { used[o.i] = 1; });
      res.push(out);
    });
    return res;
  }
  var QL = { sure: 'pewne', likely: 'prawdopodobne', diff: 'kwota inna', amb: 'niejednoznaczne', none: 'brak' };
  function bankDialog() {
    open('<h3>Import wyciągu bankowego</h3><div class="bos-note" style="font-size:13px">Wgraj plik CSV lub Excel z historią rachunku (z banku: „Eksport historii”). Aplikacja dopasuje wpłaty do faktur sprzedażowych, a wypłaty do zakupowych. Nic nie zmieni, dopóki nie zatwierdzisz.</div><input type="file" id="bkF" accept=".csv,.xlsx"><div id="bkO" role="status" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn g" id="bkX">Zamknij</button></div>');
    K.el('bkX').onclick = close;
    K.el('bkF').onchange = function () {
      var f = this.files[0]; if (!f) return; var I = window.bosKsefImport, ext = f.name.split('.').pop().toLowerCase();
      f.arrayBuffer().then(function (buf) {
        if (ext === 'xlsx') return I.parseXlsx(buf);
        var bad = /�/.test(new TextDecoder().decode(buf).slice(0, 3000));
        return I.parseCsv(new TextDecoder(bad ? 'windows-1250' : 'utf-8').decode(buf).replace(/^﻿/, ''));
      }).then(function (rows) { stage(rows); }, function (e) { K.el('bkO').textContent = 'Nie udało się wczytać pliku: ' + (e && e.message || e); });
    };
  }
  function stage(rows) {
    var hi = 0; for (var i = 0; i < Math.min(rows.length, 15); i++) { var g = guess(rows[i]); if (g.date != null && (g.amt != null || g.cred != null)) { hi = i; break; } }
    var head = rows[hi] || [], body = rows.slice(hi + 1), m = guess(head), box = K.el('bkO');
    var sel = function (k, l, opt) { return '<div><label for="bk_' + k + '">' + l + '</label><select id="bk_' + k + '"><option value="">' + (opt ? 'brak' : '—') + '</option>' + head.map(function (h, i) { return '<option value="' + i + '"' + (m[k] === i ? ' selected' : '') + '>' + esc(String(h).slice(0, 40) || 'kolumna ' + (i + 1)) + '</option>'; }).join('') + '</select></div>'; };
    box.innerHTML = '<div class="fg">' + sel('date', 'Data operacji') + sel('amt', 'Kwota (ze znakiem)', 1) + sel('cred', 'Uznania (jeśli osobna kolumna)', 1) + sel('deb', 'Obciążenia (jeśli osobna kolumna)', 1) + sel('title', 'Tytuł / opis') + sel('party', 'Kontrahent', 1) + '</div><div class="row" style="margin-top:8px"><button class="btn" id="bkGo">Dopasuj do faktur</button></div><div id="bkR"></div>';
    K.el('bkGo').onclick = function () {
      var mm = {}; ['date', 'amt', 'cred', 'deb', 'title', 'party'].forEach(function (k) { var v = K.el('bk_' + k).value; mm[k] = v === '' ? null : +v; });
      if (mm.date == null || (mm.amt == null && mm.cred == null && mm.deb == null)) { toast('Wskaż kolumny daty i kwoty'); return; }
      var txs = parseBank(body, mm); if (!txs.length) { K.el('bkR').innerHTML = '<div class="bad">Nie znaleziono żadnych operacji. Sprawdź wskazane kolumny.</div>'; return; }
      results(match(txs));
    };
  }
  function results(R) {
    var box = K.el('bkR'), c = { sure: 0, likely: 0, diff: 0, amb: 0, none: 0 }; R.forEach(function (r) { c[r.q]++; });
    box.innerHTML = '<div style="margin:10px 0"><b>' + R.length + ' operacji:</b> pewne ' + c.sure + ', prawdopodobne ' + c.likely + ', do sprawdzenia ' + (c.diff + c.amb) + ', bez dopasowania ' + c.none + '</div>' +
      '<div style="overflow-x:auto"><table class="tb"><tr><th>Zaznacz</th><th>Data</th><th>Kwota</th><th>Opis z banku</th><th>Faktura</th><th>Ocena</th></tr>' + R.map(function (r, i) {
        var ok = r.inv.length && (r.q === 'sure' || r.q === 'likely');
        return '<tr><td>' + (ok ? '<input type="checkbox" data-bk="' + i + '" aria-label="Zatwierdź dopasowanie"' + (r.q === 'sure' ? ' checked' : '') + '>' : '') + '</td><td>' + K.date(r.t.d) + '</td><td class="' + (r.t.amt < 0 ? 'bad' : '') + '">' + K.zl(r.t.amt) + '</td><td style="max-width:260px">' + esc(r.t.party) + '<br><small>' + esc(r.t.title.slice(0, 120)) + '</small></td><td>' + (r.inv.length ? r.inv.map(function (o) { return esc(o.v.id) + ' (' + esc(o.v.party) + ')'; }).join('<br>') : '—') + '</td><td><b>' + QL[r.q] + '</b><br><small>' + esc(r.note) + '</small></td></tr>';
      }).join('') + '</table></div><div class="row" style="margin-top:10px"><button class="btn" id="bkOk">Oznacz zaznaczone jako opłacone</button></div>';
    K.el('bkOk').onclick = function () {
      var n = 0; box.querySelectorAll('[data-bk]:checked').forEach(function (cb) {
        var r = R[+cb.dataset.bk]; r.inv.forEach(function (o) { var v = INV()[o.i]; if (!v || v.st === 'opłacona') return; v.st = 'opłacona'; v.pd = r.t.d; v.bankNote = 'Wyciąg bankowy ' + r.t.d; payPost(v); n++; });
      });
      if (!n) { toast('Nic nie zaznaczono'); return; }
      save(); close(); toast('Oznaczono jako opłacone: ' + n + ' faktur'); view(K.el('view'));
    };
  }
  window.bosCollect = { match: match, parseBank: parseBank, guess: guess, letter: letter, interest: interest, eurFor: eurFor };
  K.panel('wnd', 'Windykacja', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Księgowy', 'Prawnik'], view);
})();
