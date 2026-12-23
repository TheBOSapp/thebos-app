/* Przyjmowanie faktur z KSeF: pliki XML faktur (FA) i zestawienia z KSeF w Excelu lub CSV.
   Wszystko dzieje się w przeglądarce. Faktury trafiają jako robocze, do sprawdzenia i zatwierdzenia. */
(function () {
  var K = window.bosK;
  var cfg = function () { return S.biz.ksefCfg || {}; };
  var digits = function (n) { return String(n || '').replace(/\D/g, ''); };
  var KSEF_NO = /\b(\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2})\b/i;

  /* ---- pomocnicze: liczby i daty ---- */
  function num(x) {
    if (typeof x === 'number') return x;
    var s = String(x == null ? '' : x).replace(/[\s ]/g, '').replace(/zł|pln/ig, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    var n = parseFloat(s); return isNaN(n) ? 0 : n;
  }
  function day(x) {
    if (x == null || x === '') return '';
    if (typeof x === 'number' || /^\d{5}(\.\d+)?$/.test(String(x))) { var n = +x; if (n > 20000 && n < 80000) return new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 10); }
    var s = String(x).trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = s.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return '';
  }
  function sha(buf) { return window.bosInvDoc.sha256url(buf); }

  /* ---- XML faktury (FA(2), FA(3)): nazwy lokalne, bez względu na przestrzeń nazw ---- */
  function kids(n, name) { return Array.prototype.filter.call(n ? n.children : [], function (c) { return c.localName === name; }); }
  function sub(n, path) { var cur = [n]; path.split('/').forEach(function (p) { cur = [].concat.apply([], cur.map(function (x) { return x ? kids(x, p) : []; })); }); return cur[0] || null; }
  function txt(n, path) { var e = path ? sub(n, path) : n; return e ? (e.textContent || '').trim() : ''; }
  function addr(p) { return [txt(p, 'Adres/AdresL1'), txt(p, 'Adres/AdresL2')].filter(Boolean).join(', '); }
  function rateLabel(r) { r = String(r || '').trim(); if (/^np/i.test(r)) return 'np'; if (/^\d+(\.\d+)?/.test(r)) return String(parseFloat(r)); return r || '23'; }
  var METH = { 1: 'gotówka', 2: 'karta', 6: 'przelew' };

  function parseXml(text, name, bytes) {
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror') || !doc.documentElement || doc.documentElement.localName !== 'Faktura') throw new Error('To nie jest faktura KSeF (FA)');
    var f = doc.documentElement, fa = sub(f, 'Fa'), p1 = sub(f, 'Podmiot1'), p2 = sub(f, 'Podmiot2');
    var nip1 = digits(txt(p1, 'DaneIdentyfikacyjne/NIP')), mine = digits(cfg().nip), sales = !!mine && nip1 === mine;
    var them = sales ? p2 : p1;
    var theirNip = txt(them, 'DaneIdentyfikacyjne/NIP') || txt(them, 'DaneIdentyfikacyjne/NrVatUE') || txt(them, 'DaneIdentyfikacyjne/NrID');
    var items = kids(fa, 'FaWiersz').map(function (r) {
      var q = num(txt(r, 'P_8B')) || 1, net = num(txt(r, 'P_11')), pr = txt(r, 'P_9A') !== '' ? num(txt(r, 'P_9A')) : (q ? net / q : 0);
      return { n: txt(r, 'P_7'), u: txt(r, 'P_8A') || 'szt.', code: txt(r, 'Indeks') || txt(r, 'GTIN'), qty: q, price: Math.round(pr * 1e4) / 1e4, vr: rateLabel(txt(r, 'P_12')), cat: '', sub: '', wh: '' };
    });
    var net = 0, vat = 0, nets = {};
    Array.prototype.forEach.call(fa.children, function (c) {
      if (/^P_13_\d+$/.test(c.localName)) { net += num(c.textContent); }
      if (/^P_14_\d+$/.test(c.localName)) { vat += num(c.textContent); }
    });
    var gross = num(txt(fa, 'P_15')) || Math.round((net + vat) * 100) / 100;
    var rates = {}; items.forEach(function (i) { rates[i.vr] = (rates[i.vr] || 0) + i.qty * i.price; });
    var main = Object.keys(rates).sort(function (a, b) { return rates[b] - rates[a]; }).filter(function (r) { return !isNaN(+r); })[0];
    var kind = txt(fa, 'RodzajFaktury'), cur = txt(fa, 'KodWaluty') || 'PLN';
    var due = txt(fa, 'Platnosc/TerminPlatnosci/Termin'), pm = txt(fa, 'Platnosc/FormaPlatnosci');
    var m = (name + ' ' + text.slice(0, 3000)).match(KSEF_NO);
    var issue = txt(fa, 'P_1');
    return sha(bytes).then(function (h) {
      var v = {
        type: sales ? 'sprzedażowa' : 'zakupowa', id: txt(fa, 'P_2'), party: txt(them, 'DaneIdentyfikacyjne/Nazwa') || txt(them, 'DaneIdentyfikacyjne/PelnaNazwa') || [txt(them, 'DaneIdentyfikacyjne/ImiePierwsze'), txt(them, 'DaneIdentyfikacyjne/Nazwisko')].join(' ').trim(),
        nip: theirNip, baddr: addr(them), issue: issue, sale: txt(fa, 'P_6') || issue, due: due || issue, items: items, net: Math.round(net * 100) / 100, vat: Math.round(vat * 100) / 100, gross: gross,
        rate: main ? +main : 23, cat: '', note: 'Import z KSeF' + (kind && kind !== 'VAT' ? ' (' + kind + ')' : '') + (cur !== 'PLN' ? ', waluta ' + cur + ': kwoty sprawdź ręcznie' : ''),
        ksef: m ? m[1].toUpperCase() : '', ksOn: 'tak', ks: { on: true, st: 'Przyjęta', hash: h, xml: text.length < 200000 ? text : '' },
        meth: METH[pm] || '', bank: txt(fa, 'Platnosc/RachunekBankowy/NrRB'), mpp: txt(fa, 'Adnotacje/P_18A') === '1' ? 'tak' : '', cash: txt(fa, 'Adnotacje/P_16') === '1' ? 'tak' : '', rc: txt(fa, 'Adnotacje/P_18') === '1' ? 'tak' : '', self: txt(fa, 'Adnotacje/P_17') === '1' ? 'tak' : '',
        exm: [txt(fa, 'Adnotacje/Zwolnienie/P_19A'), txt(fa, 'Adnotacje/Zwolnienie/P_19B'), txt(fa, 'Adnotacje/Zwolnienie/P_19C')].filter(Boolean).join('; '),
        draft: true, st: 'do zapłaty', _src: name
      };
      if (!items.length) v.items = [];
      return v;
    });
  }

  /* ---- zestawienia: CSV i XLSX ---- */
  function parseCsv(text) {
    var first = text.split(/\r?\n/)[0] || '', d = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === d) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }
  function unzip(buf) {
    var u = new Uint8Array(buf), dv = new DataView(buf), e = u.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('To nie jest plik .xlsx');
    var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), out = {}, jobs = [];
    for (var i = 0; i < n; i++) {
      var meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      var name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml|workbook\.xml)$/.test(name)) continue;
      var ls = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u.subarray(ls, ls + csz);
      jobs.push((meth === 0 ? Promise.resolve(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)) : new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()).then(function (nm) { return function (b) { out[nm] = new TextDecoder().decode(b); }; }(name)));
    }
    return Promise.all(jobs).then(function () { return out; });
  }
  function parseXlsx(buf) {
    return unzip(buf).then(function (z) {
      var sheetName = Object.keys(z).filter(function (k) { return /worksheets\/sheet\d+/.test(k); }).sort()[0];
      if (!sheetName) throw new Error('Nie znaleziono arkusza');
      var dom = function (s) { return new DOMParser().parseFromString(s, 'application/xml'); };
      var ss = [];
      if (z['xl/sharedStrings.xml']) Array.prototype.forEach.call(dom(z['xl/sharedStrings.xml']).getElementsByTagName('si'), function (si) { ss.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); });
      var rows = [];
      Array.prototype.forEach.call(dom(z[sheetName]).getElementsByTagName('row'), function (r) {
        var row = [];
        Array.prototype.forEach.call(r.getElementsByTagName('c'), function (c) {
          var ref = c.getAttribute('r') || '', col = 0; ref.replace(/[A-Z]/g, function (ch) { col = col * 26 + ch.charCodeAt(0) - 64; });
          var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
          if (t === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join('');
          else if (v) val = t === 's' ? ss[+v.textContent] : (t === 'str' || t === 'b' || t === 'e' ? v.textContent : +v.textContent);
          row[(col || row.length + 1) - 1] = val;
        });
        for (var i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
        rows.push(row);
      });
      return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
    });
  }

  var FIELDS = [
    ['ksef', 'Numer KSeF', /numer\s*ksef|nr\s*ksef|ksef/i], ['id', 'Numer faktury', /numer\s*faktury|nr\s*faktury|numer\s*dokumentu|^numer$|^nr$/i],
    ['issue', 'Data wystawienia', /data\s*wystawienia|wystawieni/i], ['sale', 'Data sprzedaży', /data\s*(sprzeda[żz]y|dostawy|wykonania)|data\s*sprzeda/i], ['due', 'Termin płatności', /termin/i],
    ['sNip', 'NIP sprzedawcy', /nip\s*sprzedawcy|sprzedawc.*nip|nip.*sprzedawc/i], ['sName', 'Nazwa sprzedawcy', /nazwa\s*sprzedawcy|sprzedawca|sprzedawcy/i],
    ['bNip', 'NIP nabywcy', /nip\s*nabywcy|nabywc.*nip|nip.*nabywc/i], ['bName', 'Nazwa nabywcy', /nazwa\s*nabywcy|nabywca|nabywcy/i],
    ['net', 'Netto', /netto/i], ['vat', 'VAT', /kwota\s*vat|^vat$|podatek/i], ['gross', 'Brutto', /brutto|razem|do zapłaty/i]
  ];
  function guess(head) {
    var map = {}, used = {};
    FIELDS.forEach(function (f) { var i = head.findIndex(function (h, j) { return !used[j] && f[2].test(String(h)); }); if (i >= 0) { map[f[0]] = i; used[i] = 1; } });
    return map;
  }
  function fromTable(rows, map, name) {
    var mine = digits(cfg().nip), out = [];
    rows.forEach(function (r) {
      var g = function (k) { return map[k] == null || map[k] < 0 ? '' : r[map[k]]; };
      var sN = digits(g('sNip')), sales = !!mine && sN === mine, issue = day(g('issue'));
      var net = num(g('net')), vat = num(g('vat')), gross = num(g('gross')) || Math.round((net + vat) * 100) / 100;
      if (!g('id') && !g('ksef')) return;
      var v = {
        type: sales ? 'sprzedażowa' : 'zakupowa', id: String(g('id') || g('ksef')), party: String(sales ? g('bName') : g('sName') || g('bName')), nip: String(sales ? g('bNip') : g('sNip') || g('bNip')).replace(/\s/g, ''),
        issue: issue, sale: day(g('sale')) || issue, due: day(g('due')) || issue, items: [], net: net, vat: vat, gross: gross, rate: net ? Math.round(vat / net * 100) : 23, cat: '', note: 'Import zestawienia z KSeF: pozycje uzupełnij z faktury',
        ksef: String(g('ksef') || '').trim(), ksOn: 'tak', ks: { on: true, st: 'Przyjęta' }, draft: true, st: 'do zapłaty', _src: name
      };
      if ([23, 8, 5, 0].indexOf(v.rate) < 0) v.rate = 23;
      out.push(v);
    });
    return out;
  }

  /* ---- okno importu ---- */
  var staged = [];
  function dialog() {
    staged = [];
    open('<h3>Przyjmij faktury z KSeF</h3><div class="bos-note" style="font-size:13px">Wgraj <b>pliki XML faktur</b> pobrane z KSeF (kilka naraz) albo <b>zestawienie z KSeF w Excelu lub CSV</b>. Faktury z XML mają pozycje i kod QR, zestawienie daje tylko kwoty. Wszystko trafia jako faktury robocze, do sprawdzenia.' + (cfg().nip ? '' : '<br><b>Wpisz NIP swojej firmy</b> w „Ustawieniach KSeF”, żeby aplikacja rozróżniała faktury sprzedażowe od zakupowych (bez tego wszystkie są zakupowe).') + '</div>' +
      '<input type="file" id="kiF" multiple accept=".xml,.csv,.xlsx,text/xml,application/xml,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"><div id="kiO" style="margin-top:12px"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="kiOk" disabled>Dodaj zaznaczone</button><button class="btn g" id="kiX">Zamknij</button></div>');
    K.el('kiX').onclick = close;
    K.el('kiF').onchange = function (e) { handle(Array.prototype.slice.call(e.target.files)); };
    K.el('kiOk').onclick = commit;
  }
  function dupe(v) {
    return INV().some(function (o) { return (v.ksef && o.ksef === v.ksef) || (o.id === v.id && digits(o.nip) === digits(v.nip) && o.issue === v.issue); });
  }
  function handle(files) {
    var out = K.el('kiO'), errs = [], tables = [];
    out.textContent = 'Wczytywanie plików…';
    var jobs = files.map(function (f) {
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      return f.arrayBuffer().then(function (buf) {
        if (ext === 'xml') return parseXml(new TextDecoder().decode(buf), f.name, buf).then(function (v) { staged.push(v); });
        if (ext === 'xlsx') return parseXlsx(buf).then(function (rows) { tables.push({ name: f.name, rows: rows }); });
        if (ext === 'csv') { var t = new TextDecoder(/�/.test(new TextDecoder().decode(buf).slice(0, 2000)) ? 'windows-1250' : 'utf-8').decode(buf); tables.push({ name: f.name, rows: parseCsv(t.replace(/^﻿/, '')) }); return; }
        throw new Error(ext === 'xls' ? 'Stary format .xls nie jest obsługiwany: zapisz plik jako .xlsx lub .csv' : 'Nieobsługiwany typ pliku');
      }).catch(function (e) { errs.push(f.name + ': ' + (e && e.message || e)); });
    });
    Promise.all(jobs).then(function () {
      tables.forEach(function (t) { mapping(t, errs, function () { show(errs); }); });
      show(errs, tables.length);
    });
  }
  function mapping(t, errs, done) {
    /* wiersz nagłówków: pierwszy z co najmniej 3 niepustymi komórkami */
    var hi = Math.max(0, t.rows.findIndex(function (r) { return r.filter(function (x) { return String(x).trim(); }).length >= 3; })), head = (t.rows[hi] || []).map(String);
    var data = t.rows.slice(hi + 1), map = guess(head), box = document.createElement('div');
    box.className = 'chart'; box.style.margin = '12px 0';
    var draw = function () {
      box.innerHTML = '<b>' + esc(t.name) + '</b> (' + data.length + ' wierszy). Sprawdź, które kolumny są które:<div class="fg" style="margin-top:8px">' + FIELDS.map(function (f) {
        return '<div><label>' + f[1] + '</label><select data-km="' + f[0] + '"><option value="-1">(brak)</option>' + head.map(function (h, i) { return '<option value="' + i + '"' + (map[f[0]] === i ? ' selected' : '') + '>' + esc(h || 'kolumna ' + (i + 1)) + '</option>'; }).join('') + '</select></div>';
      }).join('') + '</div><button type="button" class="btn sm" data-kgo="1" style="margin-top:8px">Wczytaj z tych kolumn</button>';
      box.querySelectorAll('[data-km]').forEach(function (s) { s.onchange = function () { map[s.dataset.km] = +s.value; }; });
      box.querySelector('[data-kgo]').onclick = function () {
        var L = fromTable(data, map, t.name); staged = staged.filter(function (x) { return x._src !== t.name; }).concat(L); box.remove(); show([]);
      };
    };
    draw(); box.dataset.kt = t.name; (K.el('kiO') || document.body).appendChild(box);
  }
  function show(errs, tablesN) {
    var out = K.el('kiO'); if (!out) return;
    var maps = Array.prototype.slice.call(out.querySelectorAll('[data-kt]'));
    var html = (errs || []).map(function (e) { return '<div class="bad">' + esc(e) + '</div>'; }).join('');
    if (staged.length) {
      html += '<div class="chart"><table class="tb"><tr><th></th><th>Numer</th><th>Typ</th><th>Kontrahent</th><th>Data</th><th>Brutto</th><th>Pozycje</th><th>KSeF</th></tr>' + staged.map(function (v, i) {
        var d = dupe(v); return '<tr><td><input type="checkbox" data-ks="' + i + '"' + (d ? '' : ' checked') + ' aria-label="Dodaj"></td><td>' + esc(v.id) + '</td><td>' + v.type + '</td><td>' + esc(v.party) + '</td><td>' + esc(v.issue) + '</td><td>' + K.zl(v.gross) + '</td><td>' + v.items.length + '</td><td>' + (d ? '<span class="bad">już jest</span>' : esc(v.ksef || 'brak numeru')) + '</td></tr>';
      }).join('') + '</table></div>';
    } else if (!maps.length && !(errs || []).length) html += '<div class="empty">Nic nie wczytano.</div>';
    var keep = maps.map(function (m) { return m; });
    var prevTables = out.querySelectorAll('[data-kt]').length;
    out.innerHTML = html; keep.forEach(function (m) { out.appendChild(m); });
    K.el('kiOk').disabled = !staged.length;
  }
  function commit() {
    var pick = Array.prototype.slice.call(document.querySelectorAll('[data-ks]')).filter(function (c) { return c.checked; }).map(function (c) { return staged[+c.dataset.ks]; });
    if (!pick.length) { toast('Nic nie zaznaczono'); return; }
    pick.forEach(function (v) { delete v._src; INV().unshift(v); });
    save(); close(); invoices(); toast('Dodano faktur: ' + pick.length + '. Są robocze: sprawdź i zatwierdź.');
  }

  K.watch(function () {
    if (!K.ready() || S.panel !== 'inv' || K.el('iks') === null || K.el('kiB')) return;
    K.el('iks').insertAdjacentHTML('afterend', '<button type="button" class="btn g sm" id="kiB">Przyjmij z KSeF (XML / Excel)</button>');
    K.el('kiB').onclick = dialog;
  });
  window.bosKsefImport = { parseXml: parseXml, parseCsv: parseCsv, parseXlsx: parseXlsx, guess: guess, fromTable: fromTable, num: num, day: day };
})();
