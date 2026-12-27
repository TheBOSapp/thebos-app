/* Wizualizacja faktury: wygląd (logo, kolory, stopka), widok wizualny z edycją, wymagane elementy (art. 106e ustawy o VAT),
   kod QR KSeF (KOD I) i dodatkowe pola na fakturze. */
(function () {
  var K = window.bosK;
  var tpl = function () { return S.biz.invTpl = Object.assign({ color: '#0b57d0', font: 'sans', title: 'Faktura VAT', footer: '', bank: '', meth: 'przelew', contact: '', qr: '1' }, S.biz.invTpl || {}); };
  var cfg = function () { return S.biz.ksefCfg = Object.assign({ env: 'test', provider: 'manual', nip: '', name: '', addr: '' }, S.biz.ksefCfg || {}); };
  var QRBASE = { test: 'https://qr-test.ksef.mf.gov.pl', demo: 'https://qr-demo.ksef.mf.gov.pl', prod: 'https://qr.ksef.mf.gov.pl' };
  var money = function (x) { var n = (Math.round((+x || 0) * 100) / 100).toFixed(2).split('.'); return n[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + ',' + n[1] + '\u00a0zł'; };
  var r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };
  var digits = function (n) { return String(n || '').replace(/\D/g, ''); };
  var isKs = function (v) { return window.bosKsef ? bosKsef.isKs(v) : !!v.ksef; };
  var RATES = ['23', '8', '5', '0', 'zw', 'np', 'oo'];

  /* ---- liczenie pozycji i podsumowanie wg stawek ---- */
  function lines(v) {
    var def = String(v.rate == null ? 23 : v.rate);
    var L = (v.items || []).filter(function (i) { return String(i.n || '').trim() || +i.qty || +i.price; }).map(function (it, i) {
      var vr = it.vr === undefined || it.vr === '' ? def : String(it.vr), pct = isNaN(+vr) ? 0 : +vr;
      var net = r2((+it.qty || 0) * (+it.price || 0));
      return { n: i + 1, name: it.n || '', u: it.u || 'szt.', q: +it.qty || 0, p: +it.price || 0, vr: vr, pct: pct, net: net, vat: r2(net * pct / 100), gross: r2(net + net * pct / 100) };
    });
    if (!L.length && (+v.gross || +v.net)) L = [{ n: 1, name: 'Zgodnie z danymi faktury', u: '', q: 1, p: +v.net, vr: def, pct: +def || 0, net: +v.net, vat: +v.vat, gross: +v.gross }];
    return L;
  }
  function sums(L) {
    var by = {}, t = { net: 0, vat: 0, gross: 0 };
    L.forEach(function (l) { var s = by[l.vr] = by[l.vr] || { vr: l.vr, net: 0, vat: 0, gross: 0 }; s.net += l.net; s.vat += l.vat; s.gross += l.gross; t.net += l.net; t.vat += l.vat; t.gross += l.gross; });
    return { by: Object.keys(by).map(function (k) { return by[k]; }), t: { net: r2(t.net), vat: r2(t.vat), gross: r2(t.gross) } };
  }

  /* ---- kod QR KSeF (KOD I): {adres}/invoice/{NIP sprzedawcy}/{DD-MM-RRRR}/{SHA-256 pliku, Base64URL} ---- */
  function qrUrl(v) {
    var c = cfg(), h = v.ks && v.ks.hash, d = String(v.issue || '').split('-'), sn = digits(v.type === 'sprzedażowa' ? c.nip : v.nip);
    if (!isKs(v) || !h || d.length !== 3 || sn.length !== 10) return '';
    return (QRBASE[c.env] || QRBASE.test) + '/invoice/' + sn + '/' + d[2] + '-' + d[1] + '-' + d[0] + '/' + h;
  }
  function sha256url(buf) {
    return crypto.subtle.digest('SHA-256', buf).then(function (h) {
      var b = ''; new Uint8Array(h).forEach(function (x) { b += String.fromCharCode(x); });
      return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    });
  }

  /* ---- wymagane elementy faktury (art. 106e ust. 1 ustawy o VAT), pomoc, nie porada prawna ---- */
  function legal(v) {
    var c = cfg(), L = lines(v), out = [], add = function (ok, t, warn) { out.push({ ok: ok, t: t, warn: !!warn }); };
    var nipOk = window.bosKsef ? bosKsef.nipOk : function (x) { return digits(x).length === 10; };
    var sale = v.type === 'sprzedażowa';
    add(!!v.issue, 'Data wystawienia');
    add(!!String(v.id || '').trim(), 'Kolejny numer faktury');
    var own = !!c.name && !!c.addr && nipOk(c.nip), their = !!String(v.party || '').trim() && !!String(v.baddr || '').trim();
    add(sale ? own : their, 'Sprzedawca: nazwa, adres i NIP' + (sale ? ' (w „Wygląd i dane firmy”)' : ''));
    add(sale ? their : own, 'Nabywca: nazwa i adres' + (sale ? '' : ' (w „Wygląd i dane firmy”)'));
    add(nipOk(v.nip), (sale ? 'NIP nabywcy (dla firm obowiązkowy)' : 'NIP sprzedawcy'), sale);
    add(!!v.sale, 'Data dostawy lub wykonania usługi (gdy inna niż data wystawienia)');
    add(L.length > 0 && L.every(function (l) { return l.name.trim(); }), 'Nazwa towaru lub usługi');
    add(L.length > 0 && L.every(function (l) { return (v.kor ? l.q !== 0 : l.q > 0) && l.u; }), 'Ilość i miara');
    add(L.length > 0 && (v.kor || L.every(function (l) { return l.p >= 0; })), 'Cena jednostkowa netto');
    if (v.kor) add(!!(v.kor.of && v.kor.reason), 'Korekta: numer i data faktury korygowanej oraz przyczyna');
    add(L.length > 0 && L.every(function (l) { return l.vr !== ''; }), 'Stawka podatku przy każdej pozycji');
    add(L.length > 0 && Math.abs(sums(L).t.gross - (+v.gross || sums(L).t.gross)) < 0.02, 'Suma netto, kwota VAT i kwota należności zgadzają się');
    var ex = L.some(function (l) { return l.vr === 'zw'; });
    if (ex) add(!!String(v.exm || '').trim(), 'Zwolnienie z VAT: podstawa prawna');
    if (sale && +v.gross >= 15000) add(/^(tak|true|1|mpp)/i.test(String(v.mpp || '')), 'Od 15 000 zł brutto w obrocie wymienionym w załączniku 15 do ustawy: adnotacja „mechanizm podzielonej płatności”', true);
    if (isKs(v)) add(!!(v.ksef || (v.ks && v.ks.hash)), 'KSeF: numer KSeF i kod QR (wgraj plik XML z KSeF)');
    return out;
  }

  /* ---- dokument ---- */
  var FONT = { sans: 'Arial,Helvetica,sans-serif', serif: 'Georgia,"Times New Roman",serif' };
  function css(t) {
    return '.iv{font:13px/1.45 ' + (FONT[t.font] || FONT.sans) + ';color:#111;background:#fff;padding:28px 32px;max-width:820px;margin:0 auto;box-sizing:border-box}.iv *{box-sizing:border-box}' +
      '.iv-h{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:3px solid ' + t.color + ';padding-bottom:14px}.iv-logo{max-height:70px;max-width:220px;display:block;margin-bottom:8px}' +
      '.iv-t{font-size:22px;font-weight:700;color:' + t.color + ';text-align:right}.iv-m{text-align:right;font-size:12.5px}' +
      '.iv-p{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:18px 0}.iv-p h4{margin:0 0 4px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#555}' +
      '.iv table{width:100%;border-collapse:collapse;margin:8px 0}.iv th{background:' + t.color + ';color:#fff;font-weight:600;font-size:11.5px;padding:6px;text-align:right}.iv th:nth-child(2),.iv th:first-child{text-align:left}' +
      '.iv td{padding:6px;border-bottom:1px solid #ddd;text-align:right;vertical-align:top}.iv td:nth-child(2),.iv td:first-child{text-align:left}.iv td:nth-child(2) .iv-i{text-align:left}' +
      '.iv-s{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:10px}.iv-tot{font-size:17px;font-weight:700;text-align:right;margin-top:8px;color:' + t.color + '}' +
      '.iv-a{font-size:12px;margin-top:10px}.iv-f{margin-top:18px;padding-top:10px;border-top:1px solid #ccc;font-size:11.5px;color:#444;white-space:pre-line}' +
      '.iv-q{text-align:center;font-size:10.5px;word-break:break-all;max-width:170px}.iv-q svg{display:block;margin:0 auto 4px;width:130px;height:130px}' +
      '.iv-i{font:inherit;color:inherit;background:#fff7d6;border:1px dashed #c9a400;border-radius:4px;padding:2px 4px;width:100%;min-width:40px}.iv td .iv-i{text-align:right}' +
      '@media print{.iv{padding:0}.iv-i{background:none;border:0;padding:0}}';
  }
  function korHtml(v) {
    if (!v.kor) return '';
    var k = v.kor, B = lines({ items: k.before || [], rate: v.rate }), A = lines({ items: k.after || [], rate: v.rate }), n = Math.max(B.length, A.length), rows = '';
    for (var i = 0; i < n; i++) {
      var b = B[i], a = A[i];
      rows += '<tr><td>' + (i + 1) + '</td><td>' + esc((a || b).name) + '</td><td>' + (b ? b.q + ' × ' + money(b.p) : '—') + '</td><td>' + (a ? a.q + ' × ' + money(a.p) : '—') + '</td><td>' + money((a ? a.net : 0) - (b ? b.net : 0)) + '</td></tr>';
    }
    return '<div class="iv-a"><b>Dotyczy faktury:</b> nr ' + esc(k.of) + (k.ofIssue ? ' z dnia ' + esc(k.ofIssue) : '') + (k.ofKsef ? ', numer KSeF ' + esc(k.ofKsef) : '') + '<br><b>Przyczyna korekty:</b> ' + esc(k.reason || '') + (k.note ? ', ' + esc(k.note) : '') + '</div>' +
      (rows ? '<table><tr><th>Lp.</th><th>Pozycja</th><th>Przed korektą</th><th>Po korekcie</th><th>Różnica netto</th></tr>' + rows + '</table><div class="iv-a"><b>Kwoty poniżej to różnice korekty (plus lub minus).</b></div>' : '');
  }
  function docHtml(v, o) {
    o = o || {}; var t = tpl(), c = cfg(), L = lines(v), S2 = sums(L), edit = !!o.edit;
    var E = function (k, val, type, w) { return edit ? '<input class="iv-i" data-vf="' + k + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '"' + (w ? ' style="width:' + w + '"' : '') + '>' : esc(val == null ? '' : val); };
    var date = function (k) { return edit ? E(k, v[k], 'date') : esc(v[k] ? K.date(v[k]) : '—'); };
    var sale = v.type === 'sprzedażowa';
    var ours = '<b>' + esc(c.name || S.biz.name || 'Nasza firma') + '</b><br>' + esc(c.addr || '') + (c.nip ? '<br>NIP: ' + esc(c.nip) : '') + (sale && t.contact ? '<br>' + esc(t.contact) : '');
    var theirs = (edit ? E('party', v.party) : '<b>' + esc(v.party || '') + '</b>') + '<br>' + (edit ? E('baddr', v.baddr, 'text') : esc(v.baddr || '')) + '<br>NIP: ' + E('nip', v.nip);
    var seller = sale ? ours : theirs, buyer = sale ? theirs : ours;
    var rows = (edit ? (v.items || []) : L).map(function (it, i) {
      if (edit) {
        var l = L[i] || { net: 0, vat: 0, gross: 0 };
        return '<tr><td>' + (i + 1) + '</td><td><input class="iv-i" data-vi="' + i + '" data-vk="n" value="' + esc(it.n || '') + '"></td><td><input class="iv-i" data-vi="' + i + '" data-vk="u" value="' + esc(it.u || 'szt.') + '" style="width:54px"></td>' +
          '<td><input class="iv-i" type="number" step="any" data-vi="' + i + '" data-vk="qty" value="' + esc(it.qty) + '" style="width:64px"></td><td><input class="iv-i" type="number" step="any" data-vi="' + i + '" data-vk="price" value="' + esc(it.price) + '" style="width:84px"></td>' +
          '<td data-calc="n' + i + '">' + money(l.net) + '</td><td><input class="iv-i" list="ivR" data-vi="' + i + '" data-vk="vr" value="' + esc(it.vr == null || it.vr === '' ? v.rate : it.vr) + '" style="width:48px"></td><td data-calc="v' + i + '">' + money(l.vat) + '</td><td data-calc="g' + i + '">' + money(l.gross) + '</td><td><button type="button" class="btn g sm" data-vdel="' + i + '" aria-label="Usuń pozycję">✕</button></td></tr>';
      }
      return '<tr><td>' + it.n + '</td><td>' + esc(it.name) + '</td><td>' + esc(it.u) + '</td><td>' + it.q + '</td><td>' + money(it.p) + '</td><td>' + money(it.net) + '</td><td>' + esc(it.vr) + (isNaN(+it.vr) ? '' : '%') + '</td><td>' + money(it.vat) + '</td><td>' + money(it.gross) + '</td></tr>';
    }).join('');
    var ann = [];
    if (/^(tak|true|1|mpp)/i.test(String(v.mpp || ''))) ann.push('Mechanizm podzielonej płatności'); if (v.cash) ann.push('Metoda kasowa'); if (v.rc) ann.push('Odwrotne obciążenie'); if (v.self) ann.push('Samofakturowanie'); if (v.adv === 'zaliczkowa') ann.push('Faktura zaliczkowa'); if (v.adv === 'końcowa' && v.advOf) ann.push('Faktura końcowa, rozliczone zaliczki: ' + esc(v.advOf));
    if (L.some(function (l) { return l.vr === 'zw'; })) ann.push('Zwolnienie z VAT' + (v.exm ? ': ' + esc(v.exm) : ''));
    var url = qrUrl(v), qr = '';
    if (isKs(v)) {
      qr = url && window.bosQrSvg ? '<div class="iv-q">' + bosQrSvg(url, 130) + '<b>' + esc(v.ksef || 'oczekuje na numer KSeF') + '</b></div>' : '<div class="iv-q" style="color:#a00">Kod QR KSeF pojawi się po wgraniu pliku XML z KSeF' + (digits(c.nip).length === 10 ? '' : ' i wpisaniu NIP sprzedawcy') + '.</div>';
    }
    var meth = { przelew: 'przelew', gotówka: 'gotówka', karta: 'karta', inna: 'inna' }[v.meth] || v.meth || t.meth || 'przelew', bank = (v.iban != null ? v.iban : v.bank) || t.bank;
    return '<div class="iv">' + (edit ? '<datalist id="ivR">' + RATES.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</datalist>' : '') +
      '<div class="iv-h"><div>' + (t.logo && sale ? '<img class="iv-logo" src="' + esc(t.logo) + '" alt="Logo firmy">' : '') + '<div style="font-size:15px"><b>' + esc(sale ? (c.name || S.biz.name || '') : (v.party || '')) + '</b></div></div><div><div class="iv-t">' + esc(v.kor ? 'Faktura korygująca' : (t.title || 'Faktura VAT')) + '</div>' +
      '<div class="iv-m">Nr: <b>' + E('id', v.id, 'text', '170px') + '</b><br>Data wystawienia: ' + date('issue') + '<br>Data sprzedaży: ' + date('sale') + '<br>Termin płatności: ' + date('due') + '</div></div></div>' +
      '<div class="iv-p"><div><h4>Sprzedawca</h4>' + seller + '</div><div><h4>Nabywca</h4>' + buyer + '</div></div>' +
      korHtml(v) + '<div><table><tr><th>Lp.</th><th>Nazwa towaru lub usługi</th><th>Jm</th><th>Ilość</th><th>Cena netto</th><th>Wartość netto</th><th>VAT</th><th>Kwota VAT</th><th>Brutto</th>' + (edit ? '<th></th>' : '') + '</tr>' + rows + '</table></div>' +
      (edit ? '<button type="button" class="btn g sm" id="ivAdd">Dodaj pozycję</button>' : '') +
      '<div data-calc="sum"><div class="iv-s"><div><table><tr><th>Stawka</th><th>Netto</th><th>VAT</th><th>Brutto</th></tr>' + S2.by.map(function (s) { return '<tr><td>' + esc(s.vr) + (isNaN(+s.vr) ? '' : '%') + '</td><td>' + money(s.net) + '</td><td>' + money(s.vat) + '</td><td>' + money(s.gross) + '</td></tr>'; }).join('') +
      '<tr><td><b>Razem</b></td><td><b>' + money(S2.t.net) + '</b></td><td><b>' + money(S2.t.vat) + '</b></td><td><b>' + money(S2.t.gross) + '</b></td></tr></table></div><div>' + qr + '</div></div>' +
      '<div class="iv-tot">Do zapłaty: ' + money(S2.t.gross) + '</div></div>' +
      '<div class="iv-a">Forma płatności: ' + (edit ? '<select class="iv-i" data-vf="meth" style="width:auto">' + ['przelew', 'gotówka', 'karta', 'inna'].map(function (m) { return '<option' + (m === meth ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' : esc(meth)) +
      (bank || edit ? '<br>Rachunek: ' + E('iban', bank, 'text', '320px') : '') +
      (sale && v.ksef && meth === 'przelew' ? '<br>W tytule przelewu podaj numer KSeF: <b>' + esc(v.ksef) + '</b>' : '') + '</div>' + '<div data-calc="ann">' + (ann.length ? '<div class="iv-a"><b>Adnotacje:</b> ' + ann.join('; ') + '</div>' : '') + '</div>' +
      (t.footer ? '<div class="iv-f">' + esc(t.footer) + '</div>' : '') + '</div>';
  }
  function fullHtml(v) { return '<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Faktura ' + esc(v.id || '') + '</title><style>@page{size:A4;margin:14mm}body{margin:0}' + css(tpl()) + '</style></head><body>' + docHtml(v) + '</body></html>'; }

  /* ---- współdzielone zmiany zapisanej faktury (żeby formularz ich nie nadpisał) ---- */
  var LAST = window.bosLast = window.bosLast || {};
  function patchSaved(idx, v, p) {
    Object.keys(p).forEach(function (k) { v[k] = p[k]; });
    var o = idx >= 0 ? INV()[idx] : null;
    if (o) { Object.keys(p).forEach(function (k) { o[k] = p[k]; }); LAST[o.id] = Object.assign(LAST[o.id] || {}, p); save(); }
  }

  /* ---- edytor wizualny ---- */
  function viz(v, idx, back) {
    var locked = idx >= 0 && !v.draft && INV()[idx] && !INV()[idx].draft;
    var ov = K.el('bosViz'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'bosViz'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Wizualizacja faktury');
    ov.style.cssText = 'position:fixed;inset:0;z-index:85;background:var(--bg,#f5f5f7);display:flex;flex-direction:column';
    document.body.appendChild(ov);
    function legalHtml(chk) { return chk.map(function (x) { return '<div class="' + (x.ok ? 'ok' : x.warn ? '' : 'bad') + '" style="font-size:13px;margin:3px 0">' + (x.ok ? '✓ ' : x.warn ? '! ' : '✗ ') + esc(x.t) + '</div>'; }).join(''); }
    /* zmiana pola: przelicza tylko wyliczone miejsca, żeby nie tracić fokusu na polu, które właśnie klikasz */
    function patch() {
      var tmp = document.createElement('div'); tmp.innerHTML = docHtml(v, { edit: true });
      tmp.querySelectorAll('[data-calc]').forEach(function (n) { var o = ov.querySelector('[data-calc="' + n.dataset.calc + '"]'); if (o) o.innerHTML = n.innerHTML; });
      var chk = legal(v), bad = chk.filter(function (x) { return !x.ok; }), l = K.el('ivLegal'), st = K.el('ivStat');
      if (l) l.innerHTML = legalHtml(chk);
      if (st) { st.className = bad.length ? 'bad' : 'ok'; st.textContent = bad.length ? 'Do uzupełnienia: ' + bad.length : '✓ Wymagane elementy są'; }
    }
    function render() {
      var y = ov.querySelector('#ivScroll'); y = y ? y.scrollTop : 0;
      var chk = legal(v), bad = chk.filter(function (x) { return !x.ok; });
      ov.innerHTML = '<style>' + css(tpl()) + '</style><div class="row" style="padding:10px 14px;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--line,#ddd);background:var(--sf,#fff)">' +
        '<button type="button" class="btn sm" id="ivBack">' + (back ? '‹ Wróć do formularza' : '✕ Zamknij') + '</button><button type="button" class="btn g sm" id="ivPrint">Drukuj / PDF</button><button type="button" class="btn g sm" id="ivTpl">Wygląd i dane firmy</button>' +
        (isKs(v) ? '<button type="button" class="btn g sm" id="ivXml">Wgraj plik XML z KSeF (kod QR)</button><input type="file" id="ivXf" accept=".xml,text/xml,application/xml" hidden>' : '') +
        '<span id="ivStat" style="margin-left:auto;font-size:13px" class="' + (bad.length ? 'bad' : 'ok') + '">' + (bad.length ? 'Do uzupełnienia: ' + bad.length : '✓ Wymagane elementy są') + '</span></div>' +
        (locked ? '<div class="dis" style="margin:8px 14px 0">Faktura jest zatwierdzona, więc widok jest tylko do odczytu. Cofnij zatwierdzenie w formularzu, aby ją zmienić.</div>' : '') +
        '<div id="ivScroll" style="flex:1;overflow:auto;padding:14px"><div class="chart" style="padding:0;overflow:hidden">' + docHtml(v, { edit: !locked }) + '</div>' +
        '<details style="max-width:820px;margin:12px auto" ' + (bad.length ? 'open' : '') + '><summary style="cursor:pointer;font-weight:600">Wymagane elementy faktury (art. 106e ustawy o VAT)</summary><div id="ivLegal">' + legalHtml(chk) + '</div>' +
        '<div style="font-size:12px;color:var(--mut);margin-top:6px">To pomoc w sprawdzeniu, nie porada prawna. W razie wątpliwości skonsultuj się z księgowością.</div></details></div>';
      ov.querySelector('#ivScroll').scrollTop = y;
      K.el('ivBack').onclick = function () { ov.remove(); if (back) back(v); };
      K.el('ivPrint').onclick = function () { pd_print(fullHtml(v)); };
      K.el('ivTpl').onclick = function () { template(render); };
      if (K.el('ivXml')) { K.el('ivXml').onclick = function () { K.el('ivXf').click(); }; K.el('ivXf').onchange = function (e) { attach(e.target.files[0], v, idx, render); }; }
      if (locked) return;
      ov.querySelectorAll('[data-vf]').forEach(function (e) { e.onchange = function () { v[e.dataset.vf] = e.value; patch(); }; });
      ov.querySelectorAll('[data-vi]').forEach(function (e) {
        e.onchange = function () { var it = v.items[+e.dataset.vi], k = e.dataset.vk; it[k] = e.type === 'number' ? +e.value || 0 : e.value; totals(v); patch(); };
      });
      ov.querySelectorAll('[data-vdel]').forEach(function (b) { b.onclick = function () { v.items.splice(+b.dataset.vdel, 1); totals(v); render(); }; });
      var add = K.el('ivAdd'); if (add) add.onclick = function () { (v.items = v.items || []).push({ n: '', u: 'szt.', code: '', qty: 1, price: 0, cat: v.cat || '', sub: '', wh: '' }); totals(v); render(); };
    }
    render();
  }
  function totals(v) { var S2 = sums(lines(v)); if ((v.items || []).length) { v.net = S2.t.net; v.vat = S2.t.vat; v.gross = S2.t.gross; } }
  function attach(f, v, idx, redo) {
    if (!f) return;
    f.arrayBuffer().then(function (buf) {
      return sha256url(buf).then(function (h) {
        var text = new TextDecoder().decode(buf), m = (f.name + ' ' + text.slice(0, 4000)).match(/\b(\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2})\b/i);
        var ks = Object.assign({}, v.ks || {}, { on: true, hash: h });
        if (text.length < 200000) ks.xml = text;
        var p = { ks: ks, ksOn: 'tak' }; if (m) p.ksef = m[1].toUpperCase();
        patchSaved(idx, v, p); redo(); toast(m ? 'Wczytano plik. Kod QR gotowy.' : 'Wczytano plik. Wpisz numer KSeF w formularzu faktury.');
      });
    }).catch(function () { toast('Nie udało się odczytać pliku'); });
  }

  /* ---- szablon: logo, kolory, dane firmy ---- */
  function template(done) {
    var t = tpl(), c = cfg();
    open('<h3>Wygląd faktury i dane firmy</h3><div class="bos-note" style="font-size:13px">Dane sprzedawcy (nazwa, NIP, adres) są wspólne z KSeF. Logo zapisuje się razem z danymi firmy.</div>' +
      '<label for="itN">Nazwa firmy</label><input id="itN" value="' + esc(c.name || S.biz.name || '') + '"><label for="itP">NIP</label><input id="itP" value="' + esc(c.nip) + '" inputmode="numeric"><label for="itA">Adres (ulica, kod, miasto)</label><input id="itA" value="' + esc(c.addr) + '">' +
      '<label for="itC">Kontakt na fakturze (telefon, e-mail, strona)</label><input id="itC" value="' + esc(t.contact) + '"><label for="itB">Domyślny rachunek bankowy</label><input id="itB" value="' + esc(t.bank) + '">' +
      '<label for="itNS">Dodatkowe serie numeracji (jedna w linii: KOD = wzór, np. FS = FS/{NNN}/{RRRR})</label><textarea id="itNS" style="width:100%;min-height:60px">' + esc(((S.biz.invNum || {}).series || []).map(function (x) { return x.k + ' = ' + x.pat; }).join('\n')) + '</textarea>' +
      '<div class="fg"><div><label for="itN1">Wzór numeru faktury</label><input id="itN1" value="' + esc((S.biz.invNum || {}).inv || 'FV/{NNN}/{RRRR}') + '"></div><div><label for="itN2">Wzór numeru korekty</label><input id="itN2" value="' + esc((S.biz.invNum || {}).kor || 'KOR/{NNN}/{RRRR}') + '"></div></div><div style="font-size:12px;color:var(--mut)">{NNN} numer kolejny (liczba N = liczba cyfr), {RRRR} rok, {RR} rok dwucyfrowo, {MM} miesiąc.</div>' +
      '<label for="itT">Tytuł dokumentu</label><input id="itT" value="' + esc(t.title) + '"><div class="fg"><div><label for="itK">Kolor</label><input id="itK" type="color" value="' + esc(t.color) + '"></div><div><label for="itF">Czcionka</label><select id="itF"><option value="sans"' + (t.font === 'sans' ? ' selected' : '') + '>Bezszeryfowa</option><option value="serif"' + (t.font === 'serif' ? ' selected' : '') + '>Szeryfowa</option></select></div></div>' +
      '<label for="itL">Logo</label><div class="row" style="gap:10px;align-items:center">' + (t.logo ? '<img id="itLp" src="' + esc(t.logo) + '" alt="Logo" style="max-height:50px;max-width:160px">' : '<span id="itLp" style="color:var(--mut)">brak</span>') + '<input type="file" id="itL" accept="image/png,image/jpeg,image/svg+xml,image/webp"><button type="button" class="btn g sm" id="itLx">Bez logo</button></div>' +
      '<label for="itR">Stopka (np. wpis do rejestru, kapitał, dane do przelewu)</label><textarea id="itR" style="width:100%;min-height:70px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">' + esc(t.footer) + '</textarea>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="itOk">Zapisz</button><button class="btn g" id="itX">Anuluj</button></div>');
    var logo = t.logo || '';
    K.el('itX').onclick = function () { close(); if (done) done(); };
    K.el('itLx').onclick = function () { logo = ''; K.el('itLp').outerHTML = '<span id="itLp" style="color:var(--mut)">brak</span>'; };
    K.el('itL').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      if (f.size > 3e6) { toast('Logo jest za duże (limit 3 MB)'); return; }
      var rd = new FileReader(); rd.onload = function () {
        var im = new Image(); im.onload = function () {
          var w = Math.min(420, im.width), h = Math.round(im.height * w / im.width), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(im, 0, 0, w, h); logo = cv.toDataURL(f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', .9);
          K.el('itLp').outerHTML = '<img id="itLp" src="' + logo + '" alt="Logo" style="max-height:50px;max-width:160px">';
        }; im.onerror = function () { toast('Nie można odczytać obrazu'); }; im.src = rd.result;
      }; rd.readAsDataURL(f);
    };
    K.el('itOk').onclick = function () {
      var nip = K.el('itP').value.trim();
      if (nip && window.bosKsef && !bosKsef.nipOk(nip)) { toast('NIP ma niepoprawną sumę kontrolną'); return; }
      Object.assign(cfg(), { name: K.el('itN').value.trim(), nip: nip, addr: K.el('itA').value.trim() });
      var n1 = K.el('itN1').value.trim(), n2 = K.el('itN2').value.trim();
      if (!/\{N+\}/.test(n1) || !/\{N+\}/.test(n2)) { toast('Wzór numeru musi zawierać {NNN}'); return; }
      var ser = K.el('itNS').value.split('\n').map(function (l) { var m = /^\s*([A-Za-z0-9_-]{1,12})\s*=\s*(.+?)\s*$/.exec(l); return m ? { k: m[1], pat: m[2] } : null; }).filter(Boolean);
      if (ser.some(function (x) { return !/\{N+\}/.test(x.pat); })) { toast('Każdy wzór serii musi zawierać {NNN}'); return; }
      S.biz.invNum = { inv: n1, kor: n2, series: ser };
      Object.assign(tpl(), { contact: K.el('itC').value.trim(), bank: K.el('itB').value.trim(), title: K.el('itT').value.trim() || 'Faktura VAT', color: K.el('itK').value, font: K.el('itF').value, footer: K.el('itR').value, logo: logo });
      save(); close(); toast('Zapisano wygląd faktury'); if (done) done();
    };
  }

  /* ---- formularz faktury: dodatkowe pola i przyciski ---- */
  function readForm(orig) {
    var sh = document.getElementById('sheetc'), v = Object.assign({ type: 'zakupowa', items: [], rate: 23 }, JSON.parse(JSON.stringify(orig || {})));
    sh.querySelectorAll('[data-h]').forEach(function (e) { v[e.dataset.h] = e.type === 'number' ? +e.value || 0 : (e.type === 'checkbox' ? (e.checked ? 'tak' : '') : e.value); });
    var items = [];
    sh.querySelectorAll('[data-i]').forEach(function (e) { var it = items[+e.dataset.i] = items[+e.dataset.i] || {}; it[e.dataset.k] = e.type === 'number' ? +e.value || 0 : e.value; });
    v.items = items.filter(Boolean); v.rate = +v.rate;
    ['mpp', 'cash', 'rc', 'self'].forEach(function (k) { if (/^nie$/i.test(v[k])) v[k] = ''; });
    totals(v); return v;
  }
  var prevForm = window.invForm;
  window.invForm = function (v, idx) {
    var orig = v;
    if (idx >= 0 && INV()[idx]) delete LAST[INV()[idx].id];
    prevForm(v, idx);
    var sh = document.getElementById('sheetc'), g = sh && sh.querySelector('.fg'); if (!g || sh.querySelector('[data-h="baddr"]')) return;
    var o = Object.assign({}, orig), sel = function (k, l) { return '<div><label>' + l + '</label><select data-h="' + k + '"><option value="">Nie</option><option value="tak"' + (/^(tak|true|1|mpp)/i.test(String(o[k] || '')) ? ' selected' : '') + '>Tak</option></select></div>'; };
    var det = document.createElement('details'); det.style.margin = '12px 0'; det.open = !!(o.baddr || o.bank || o.mpp || o.exm);
    det.innerHTML = '<summary style="cursor:pointer;font-weight:600;padding:6px 0">Dane wymagane na fakturze</summary><div class="fg"><div><label>Adres nabywcy</label><input data-h="baddr" value="' + esc(o.baddr || '') + '"></div><div><label>Forma płatności</label><select data-h="meth">' + ['przelew', 'gotówka', 'karta', 'inna'].map(function (m) { return '<option' + (m === (o.meth || tpl().meth) ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></div>' +
      sel('mpp', 'Mechanizm podzielonej płatności') + sel('cash', 'Metoda kasowa') + sel('rc', 'Odwrotne obciążenie') + sel('self', 'Samofakturowanie') +
      '<div><label>Podstawa zwolnienia z VAT (gdy stawka „zw”)</label><input data-h="exm" value="' + esc(o.exm || '') + '"></div></div>';
    g.insertAdjacentElement('afterend', det);
    /* dodatkowe kolumny pozycji: miara i stawka VAT */
    var tb = sh.querySelector('table.tb');
    if (tb) {
      var rows = tb.querySelectorAll('tr');
      var ths = rows[0].children; ths[1].insertAdjacentHTML('afterend', '<th>Miara</th>'); ths[ths.length - 1].insertAdjacentHTML('beforebegin', '<th>VAT %</th>');
      for (var i = 1; i < rows.length; i++) {
        var it = (o.items || [])[i - 1] || {}, tds = rows[i].children;
        tds[1].insertAdjacentHTML('afterend', '<td><input class="sel" style="width:60px" data-i="' + (i - 1) + '" data-k="u" value="' + esc(it.u || 'szt.') + '"></td>');
        tds[tds.length - 1].insertAdjacentHTML('beforebegin', '<td><input class="sel" list="ivR2" style="width:60px" data-i="' + (i - 1) + '" data-k="vr" value="' + esc(it.vr == null ? '' : it.vr) + '" placeholder="' + esc(o.rate == null ? 23 : o.rate) + '"></td>');
      }
      if (!document.getElementById('ivR2')) document.body.insertAdjacentHTML('beforeend', '<datalist id="ivR2">' + RATES.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</datalist>');
    }
    var bx = sh.querySelector('#he'), bar = bx && bx.parentElement;
    if (bar) {
      bx.insertAdjacentHTML('afterend', '<button type="button" class="btn g" id="ivOpen">Widok wizualny</button>');
      K.el('ivOpen').onclick = function () { viz(readForm(orig), idx, function (d) { invForm(d, idx); }); };
    }
  };

  /* ---- lista: przycisk wyglądu faktury ---- */
  K.watch(function () {
    if (!K.ready() || S.panel !== 'inv') return;
    var seg = K.el('ksF'); if (!seg || K.el('ivSet')) return;
    seg.insertAdjacentHTML('beforeend', '<button type="button" class="btn g sm" id="ivSet">Wygląd faktury</button>');
    K.el('ivSet').onclick = function () { template(); };
  });
  window.bosInvDoc = { readForm: readForm, docHtml: docHtml, fullHtml: fullHtml, viz: viz, legal: legal, qrUrl: qrUrl, sha256url: sha256url, template: template, lines: lines, sums: sums };
})();
