/* Budowa: podwykonawcy (art. 647¹ KC), przedmiar i obmiar, etapy → faktura, import kosztorysu, książka obiektu.
   Dane projektu w p.bk. Nic nie jest wysyłane na zewnątrz: pisma są do wydruku lub skopiowania. */
(function () {
  var K = window.bosK, Lg = window.bosLogic;
  var TABS = [['sub', 'Podwykonawcy'], ['mea', 'Przedmiar i obmiar'], ['stg', 'Etapy i faktury'], ['bok', 'Książka obiektu']];
  var tab = 'sub', cur = null;
  var sites = function () { return PR().filter(function (p) { return p.type === 'Budowlany'; }); };
  var data = function (p) { var b = p.bk = p.bk || {}; b.sub = b.sub || {}; b.mea = b.mea || []; b.stg = b.stg || []; b.bok = b.bok || []; return b; };
  var DAYS = 30;
  var diff = function (d) { return Math.round((new Date(d + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5); };

  /* status zgody inwestora na podwykonawcę: brak zastrzeżeń w 30 dni od zgłoszenia = zgoda (art. 647¹ § 2 KC) */
  function consent(r) {
    r = r || {};
    if (r.obj) return { st: 'obj', t: 'Inwestor zgłosił sprzeciw (' + K.date(r.obj) + ')', c: 'bad' };
    if (!r.rep) return { st: 'none', t: 'Umowa nie zgłoszona inwestorowi', c: 'bad' };
    if (r.ok) return { st: 'ok', t: 'Zgoda inwestora z ' + K.date(r.ok), c: 'ok' };
    var end = K.add(r.rep, DAYS), d = diff(end);
    return d < 0 ? { st: 'tacit', t: 'Brak zastrzeżeń w ' + DAYS + ' dni: zgoda uznana od ' + K.date(end), c: 'ok' } : { st: 'wait', t: 'Inwestor ma czas na zastrzeżenia do ' + K.date(end) + ' (za ' + d + ' dni)', c: '' };
  }

  function letter(p, u, kind) {
    var firm = S.biz.name || '', d = K.date(TODAY);
    if (kind === 'rep') return 'Miejscowość, ' + d + '\n\nInwestor: ' + (p.client || '………') + '\n\nZgłoszenie umowy z podwykonawcą (art. 647¹ § 2 Kodeksu cywilnego)\n\nDotyczy: ' + p.name + '\n\nZgłaszamy zamiar zawarcia umowy o roboty budowlane z podwykonawcą: ' + u.f + (u.v ? ', o wartości ' + K.zl(u.v) : '') + '. W załączeniu projekt umowy wraz z częścią dokumentacji dotyczącą wskazanych robót.\n\nZgodnie z art. 647¹ § 2 KC, jeżeli w terminie ' + DAYS + ' dni od przedstawienia umowy lub jej projektu Inwestor nie zgłosi na piśmie zastrzeżeń, uważa się, że wyraził zgodę na zawarcie umowy.\n\nZ poważaniem\n' + firm;
    return 'Miejscowość, ' + d + '\n\nPodwykonawca: ' + u.f + '\n\nWezwanie do złożenia oświadczenia o zapłacie\n\nDotyczy: ' + p.name + '\n\nPrzed wypłatą wynagrodzenia prosimy o złożenie pisemnego oświadczenia, że zapłacono wszystkim dalszym podwykonawcom i dostawcom za roboty objęte rozliczeniem, wraz z wykazem tych podmiotów i kwot.\n\nBrak oświadczenia może wstrzymać płatność.\n\nZ poważaniem\n' + firm;
  }
  function showLetter(text) {
    open('<h3>Pismo do wydruku lub skopiowania</h3><textarea id="bkT" rows="14" style="width:100%">' + esc(text) + '</textarea><div class="row" style="margin-top:10px"><button type="button" class="btn g" id="bkX">Zamknij</button><button type="button" class="btn g" id="bkC">Kopiuj</button><button type="button" class="btn" id="bkP">Drukuj</button></div><div style="font-size:12px;color:var(--mut);margin-top:8px">Pismo nie jest nigdzie wysyłane. Ogólny wzór, nie porada prawna: przed użyciem sprawdź z prawnikiem.</div>');
    K.el('bkX').onclick = close;
    K.el('bkC').onclick = function () { var t = K.el('bkT'); t.select(); try { document.execCommand('copy'); toast('Skopiowano'); } catch (e) { toast('Zaznacz tekst i skopiuj ręcznie'); } };
    K.el('bkP').onclick = function () { var w = window.open('', '_blank'); if (!w) { toast('Przeglądarka zablokowała okno wydruku'); return; } w.document.write('<pre style="font:14px/1.5 Arial;white-space:pre-wrap;padding:24px">' + esc(K.el('bkT').value) + '</pre>'); w.document.close(); w.print(); };
  }

  /* ---- zakładki ---- */
  function tSub(p, b, h) {
    var L = ((p.pwB || {}).sub || []);
    if (!L.length) return '<div class="bos-note">Brak podwykonawców w tym projekcie. Dodaj ich w zakładce umów budowy projektu.</div>';
    return '<div class="bos-list">' + L.map(function (u, i) {
      var r = b.sub[u.f] || {}, c = consent(r), os = r.os || [];
      return '<div class="chart"><div class="bos-line"><b>' + esc(u.f) + '</b><span>' + (u.v ? K.zl(u.v) : '') + '</span></div>' +
        '<div class="' + c.c + '" style="margin:4px 0">' + c.t + '</div>' +
        '<div style="font-size:13px;color:var(--mut)">Oświadczenia o zapłacie dalszym podwykonawcom: ' + (os.length ? os.map(function (x) { return K.date(x.d) + (x.amt ? ' (' + K.zl(x.amt) + ')' : ''); }).join(', ') : 'brak') + '</div>' +
        '<div class="row" style="margin-top:8px;flex-wrap:wrap"><button type="button" class="btn g sm" data-sr="' + i + '">Zgłoszono inwestorowi</button><button type="button" class="btn g sm" data-sk="' + i + '">Zgoda</button><button type="button" class="btn g sm" data-sx="' + i + '">Sprzeciw</button><button type="button" class="btn g sm" data-so="' + i + '">Oświadczenie o zapłacie</button><button type="button" class="btn g sm" data-sl="' + i + ':rep">Pismo: zgłoszenie</button><button type="button" class="btn g sm" data-sl="' + i + ':os">Pismo: wezwanie o oświadczenie</button></div></div>';
    }).join('') + '</div>';
  }
  function wireSub(p, b, h) {
    var L = ((p.pwB || {}).sub || []), rec = function (i) { var f = L[+i].f; return b.sub[f] = b.sub[f] || {}; };
    var ask = function (t, f) { open('<h3>' + t + '</h3><div class="fg"><div><label for="bkD">Data</label><input id="bkD" type="date" value="' + TODAY + '"></div>' + (f ? '<div><label for="bkA">Kwota (opcjonalnie)</label><input id="bkA" type="number" step="0.01"></div>' : '') + '</div><div class="row" style="margin-top:10px"><button type="button" class="btn g" id="bkX">Anuluj</button><button type="button" class="btn" id="bkOk">Zapisz</button></div>'); K.el('bkX').onclick = close; return new Promise(function (ok) { K.el('bkOk').onclick = function () { var d = K.el('bkD').value || TODAY, a = f ? +K.el('bkA').value || 0 : 0; close(); ok([d, a]); }; }); };
    h.querySelectorAll('[data-sr]').forEach(function (e) { e.onclick = function () { ask('Umowa zgłoszona inwestorowi').then(function (x) { rec(e.dataset.sr).rep = x[0]; save(); view(); }); }; });
    h.querySelectorAll('[data-sk]').forEach(function (e) { e.onclick = function () { ask('Zgoda inwestora').then(function (x) { var r = rec(e.dataset.sk); r.ok = x[0]; r.obj = ''; save(); view(); }); }; });
    h.querySelectorAll('[data-sx]').forEach(function (e) { e.onclick = function () { ask('Sprzeciw inwestora').then(function (x) { var r = rec(e.dataset.sx); r.obj = x[0]; r.ok = ''; save(); view(); }); }; });
    h.querySelectorAll('[data-so]').forEach(function (e) { e.onclick = function () { ask('Oświadczenie o zapłacie', 1).then(function (x) { var r = rec(e.dataset.so); (r.os = r.os || []).push({ d: x[0], amt: x[1] }); save(); view(); }); }; });
    h.querySelectorAll('[data-sl]').forEach(function (e) { e.onclick = function () { var a = e.dataset.sl.split(':'); showLetter(letter(p, L[+a[0]], a[1])); }; });
  }

  function tMea(p, b) {
    var m = Lg.measure(b.mea);
    return '<div class="bos-line"><b>Wykonano ' + m.pct + '% (' + K.zl(m.done) + ' z ' + K.zl(m.plan) + ')</b><span><button type="button" class="btn g sm" id="bkAdd">Dodaj pozycję</button> <button type="button" class="btn g sm" id="bkImp">Importuj kosztorys (CSV)</button><input id="bkF" type="file" accept=".csv,.txt" hidden></span></div>' +
      (b.mea.length ? '<div style="overflow-x:auto"><table class="tb"><tr><th>Pozycja</th><th>Jm</th><th>Przedmiar</th><th>Cena netto</th><th>Obmiar (wykonano)</th><th>%</th><th></th></tr>' + b.mea.map(function (l, i) {
        return '<tr><td><input class="sel" style="width:200px" data-mf="n" data-i="' + i + '" value="' + esc(l.n || '') + '" aria-label="Nazwa pozycji"></td><td><input class="sel" style="width:50px" data-mf="u" data-i="' + i + '" value="' + esc(l.u || '') + '" aria-label="Jednostka"></td>' + ['qty', 'price', 'done'].map(function (k) { return '<td><input class="sel" style="width:90px" type="number" step="any" data-mf="' + k + '" data-i="' + i + '" value="' + (l[k] == null ? '' : l[k]) + '" aria-label="' + k + '"></td>'; }).join('') + '<td>' + (+l.qty > 0 ? Math.round(Math.min(+l.done || 0, l.qty) / l.qty * 100) : 0) + '%</td><td><button type="button" class="btn g sm" data-md="' + i + '" aria-label="Usuń pozycję">×</button></td></tr>';
      }).join('') + '</table></div>' : '<div class="bos-note">Brak pozycji. Dodaj ręcznie albo zaimportuj kosztorys z pliku CSV (kolumny: nazwa, jednostka, ilość, cena).</div>');
  }
  function wireMea(p, b, h) {
    K.el('bkAdd').onclick = function () { b.mea.push({ n: '', u: 'm2', qty: 0, price: 0, done: 0 }); save(); view(); };
    h.querySelectorAll('[data-mf]').forEach(function (e) { e.onchange = function () { var l = b.mea[+e.dataset.i], k = e.dataset.mf; l[k] = e.type === 'number' ? K.num(e.value) || 0 : e.value; save(); if (e.type === 'number') view(); }; });
    h.querySelectorAll('[data-md]').forEach(function (e) { e.onclick = function () { b.mea.splice(+e.dataset.md, 1); save(); view(); }; });
    var f = K.el('bkF'); K.el('bkImp').onclick = function () { f.click(); };
    f.onchange = function () {
      var file = f.files[0]; if (!file) return;
      file.arrayBuffer().then(function (buf) {
        var txt = new TextDecoder('utf-8').decode(buf); if (txt.indexOf('�') >= 0) txt = new TextDecoder('windows-1250').decode(buf);
        var rows = window.bosKsefImport.parseCsv(txt), n = 0, hd = (rows[0] || []).map(function (x) { return String(x).toLowerCase(); });
        var ix = function (re, d) { var i = hd.findIndex(function (x) { return re.test(x); }); return i < 0 ? d : i; };
        var c = { n: ix(/nazw|opis|pozycj/, 0), u: ix(/jm|jedn/, 1), q: ix(/ilo|przedmiar|obmiar/, 2), p: ix(/cen/, 3) };
        rows.slice(1).forEach(function (r) { if (!r[c.n]) return; b.mea.push({ n: String(r[c.n]), u: String(r[c.u] || ''), qty: K.num(r[c.q]) || 0, price: K.num(r[c.p]) || 0, done: 0 }); n++; });
        save(); toast(n ? 'Zaimportowano pozycji: ' + n : 'Nic nie zaimportowano. Sprawdź kolumny.'); view();
      }).catch(function () { toast('Nie udało się wczytać pliku'); });
    };
  }

  /* wartość wykonana, której jeszcze nie zafakturowano etapami */
  function billed(b) { return b.stg.reduce(function (a, s) { return a + (+s.net || 0); }, 0); }
  function tStg(p, b) {
    var m = Lg.measure(b.mea), free = Math.max(0, Lg.r2(m.done - billed(b)));
    return '<div class="bos-note">Wykonano wg obmiaru: <b>' + K.zl(m.done) + '</b> netto. Już w protokołach etapowych: <b>' + K.zl(billed(b)) + '</b>. Do zafakturowania: <b>' + K.zl(free) + '</b>.</div>' +
      '<div class="row"><button type="button" class="btn" id="bkSt"' + (free > 0 ? '' : ' disabled') + '>Utwórz protokół częściowy i szkic faktury</button></div>' +
      (b.stg.length ? '<div class="bos-list">' + b.stg.map(function (s, i) { return '<div class="chart"><div class="bos-line"><b>Etap ' + (i + 1) + ', ' + K.date(s.d) + '</b><span>' + K.zl(s.net) + ' netto</span></div><div style="font-size:13px;color:var(--mut)">' + esc(s.note || '') + (s.inv ? ' · faktura ' + esc(s.inv) : ' · faktura nie wystawiona') + '</div></div>'; }).join('') + '</div>' : '');
  }
  function wireStg(p, b) {
    var bt = K.el('bkSt'); if (!bt) return;
    bt.onclick = function () {
      var m = Lg.measure(b.mea), net = Lg.r2(m.done - billed(b));
      if (!(net > 0)) return;
      var s = { d: TODAY, net: net, note: 'Roboty wg obmiaru, narastająco ' + m.pct + '% wartości przedmiaru', inv: '' };
      b.stg.push(s); save();
      (b.bok = b.bok || []).unshift({ d: TODAY, w: S.role, t: 'Protokół', x: 'Protokół częściowy nr ' + b.stg.length + ' na ' + K.zl(net) });
      save();
      try { invForm({ type: 'sprzedażowa', party: p.client || '', note: 'Etap ' + b.stg.length + ' – ' + p.name, items: [{ n: 'Roboty budowlane – etap ' + b.stg.length + ' (' + p.name + ')', qty: 1, price: net, u: 'kpl.' }] }, -1); toast('Szkic faktury gotowy do sprawdzenia'); } catch (e) { toast('Protokół zapisany. Fakturę dodaj ręcznie.'); }
      view();
    };
  }

  var TYPES = ['Wpis', 'Polecenie', 'Zdarzenie', 'Odbiór', 'Przegląd', 'Protokół'];
  function tBok(p, b) {
    return '<div class="fg"><div><label for="bkTy">Rodzaj wpisu</label><select id="bkTy">' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></div><div style="grid-column:1/-1"><label for="bkTx">Treść wpisu</label><textarea id="bkTx" rows="3" style="width:100%"></textarea></div></div><div class="row" style="margin:8px 0"><button type="button" class="btn" id="bkAddB">Dodaj wpis</button> <button type="button" class="btn g" id="bkPrB">Drukuj książkę</button></div>' +
      (b.bok.length ? '<div class="bos-list">' + b.bok.map(function (x) { return '<div class="chart"><div class="bos-line"><b>' + esc(x.t) + '</b><span>' + K.date(x.d) + ', ' + esc(x.w || '') + '</span></div><div>' + esc(x.x) + '</div></div>'; }).join('') + '</div>' : '<div class="bos-note">Książka jest pusta. Dodanych tu wpisów nie można usunąć. Można je uzupełnić nowym wpisem.</div>');
  }
  function wireBok(p, b) {
    K.el('bkAddB').onclick = function () { var x = K.el('bkTx').value.trim(); if (!x) { toast('Wpisz treść'); return; } b.bok.unshift({ d: TODAY, w: S.role, t: K.el('bkTy').value, x: x }); save(); view(); };
    K.el('bkPrB').onclick = function () { var w = window.open('', '_blank'); if (!w) { toast('Przeglądarka zablokowała okno wydruku'); return; } w.document.write('<h2 style="font-family:Arial">Książka obiektu: ' + esc(p.name) + '</h2><table style="font:13px Arial;border-collapse:collapse;width:100%">' + b.bok.slice().reverse().map(function (x, i) { return '<tr><td style="border:1px solid #999;padding:6px">' + (i + 1) + '</td><td style="border:1px solid #999;padding:6px">' + K.date(x.d) + '</td><td style="border:1px solid #999;padding:6px">' + esc(x.t) + '</td><td style="border:1px solid #999;padding:6px">' + esc(x.x) + '</td><td style="border:1px solid #999;padding:6px">' + esc(x.w || '') + '</td></tr>'; }).join('') + '</table>'); w.document.close(); w.print(); };
  }

  function view(h) {
    h = h || K.el('view');
    var L = sites();
    if (!L.length) { h.innerHTML = '<h1>Budowa: dokumenty</h1><div class="bos-note">Nie ma jeszcze projektu typu Budowlany.</div>'; return; }
    if (!cur || L.indexOf(cur) < 0) cur = L[0];
    var p = cur, b = data(p);
    h.innerHTML = '<h1>Budowa: dokumenty</h1><div data-keep><div class="fg"><div><label for="bkP">Budowa</label><select id="bkP">' + L.map(function (x, i) { return '<option value="' + i + '"' + (x === p ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="row" role="tablist" style="margin:12px 0;flex-wrap:wrap">' + TABS.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (t[0] === tab) + '" class="btn ' + (t[0] === tab ? '' : 'g ') + 'sm" data-bt="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="bkBody">' +
      (tab === 'sub' ? tSub(p, b) : tab === 'mea' ? tMea(p, b) : tab === 'stg' ? tStg(p, b) : tBok(p, b)) + '</div></div>';
    K.el('bkP').onchange = function () { cur = L[+this.value]; view(); };
    h.querySelectorAll('[data-bt]').forEach(function (e) { e.onclick = function () { tab = e.dataset.bt; view(); }; });
    var body = K.el('bkBody');
    if (tab === 'sub') wireSub(p, b, body); else if (tab === 'mea') wireMea(p, b, body); else if (tab === 'stg') wireStg(p, b); else wireBok(p, b);
  }

  /* przypomnienia wewnętrzne: koniec terminu na zastrzeżenia inwestora */
  (window.bosDeadlineHooks = window.bosDeadlineHooks || []).push(function (put) {
    if (!K.can('bkb')) return;
    sites().forEach(function (p) {
      var b = data(p);
      ((p.pwB || {}).sub || []).forEach(function (u) {
        var r = b.sub[u.f]; if (!r || !r.rep || r.ok || r.obj) return;
        put(K.add(r.rep, DAYS), 'Podwykonawcy', 'Koniec terminu na zastrzeżenia inwestora do umowy z ' + u.f + ' (' + p.name + ')', 'bkb');
      });
    });
  });

  window.bosBudowa = { consent: consent, letter: letter };
  K.panel('bkb', 'Budowa: dokumenty', ['Kierownik projektu', 'Prezes', 'Administrator', 'Prawnik'], function (h) { view(h); });
})();
