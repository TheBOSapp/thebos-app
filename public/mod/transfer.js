/* Płatności: dane do przelewu, otwarcie strony banku i plik przelewów (Elixir) do importu w bankowości.
   Aplikacja NIE łączy się z bankiem i niczego nie wysyła (PSD2/API banku nie jest zaimplementowane). Pomaga przepisać dane:
   - „Dane do przelewu” przy fakturze: odbiorca, numer rachunku (z kontrolą cyfr), kwota, tytuł, dla podzielonej płatności (MPP) kwota VAT, NIP i numer faktury,
     każde pole z przyciskiem „Kopiuj” oraz „Kopiuj wszystko”;
   - numer faktury i numer KSeF: osobne pola z „Kopiuj”; numer KSeF to także początek tytułu przelewu i pliku; od 1.01.2027 także pole numeru faktury w MPP (logika: bosLogic.payTitle);
   - „Otwórz stronę banku” w nowej karcie (strona główna banku, bez logowania);
   - plik tekstowy w formacie Elixir (rekord 110, Windows-1250, tytuł 4×35 znaków, klasyfikacja 51 lub 53 dla MPP), układ pól wg opisu importu mBank CompanyNet v1.82.
   Plik nie był testowany z Twoim bankiem: przed autoryzacją sprawdź podgląd w bankowości. Nic nie oznacza faktury jako opłaconej. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;
  var BANKS = [['PKO Bank Polski', 'https://www.pkobp.pl/'], ['Bank Pekao', 'https://www.pekao.com.pl/'], ['mBank', 'https://www.mbank.pl/'], ['ING Bank Śląski', 'https://www.ing.pl/'], ['Santander Bank Polska', 'https://www.santander.pl/'], ['Bank Millennium', 'https://www.bankmillennium.pl/'], ['BNP Paribas', 'https://www.bnpparibas.pl/'], ['Alior Bank', 'https://www.aliorbank.pl/'], ['Credit Agricole', 'https://www.credit-agricole.pl/'], ['Bank Pocztowy', 'https://www.pocztowy.pl/'], ['VeloBank', 'https://www.velobank.pl/']];
  var WL = 'https://www.podatki.gov.pl/wykaz-podatnikow-vat-wyszukiwarka/';
  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var dg = function (s) { return String(s || '').replace(/\D/g, ''); };
  var r2 = function (n) { return Math.round((+n || 0) * 100) / 100; };
  var dec = function (n) { return r2(n).toFixed(2).replace('.', ','); };
  var zl = function (n) { return r2(n).toLocaleString('pl-PL', {useGrouping:'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł'; };
  var dmy = function (d) { return d ? d.split('-').reverse().join('.') : ''; };
  var ymd = function (d) { return String(d || TODAY).replace(/-/g, ''); };
  var audit = function (a, o) { K.audit(/plik|odmowa/i.test(a) ? 'Eksport' : 'Zmiana', 'Płatności: ' + a, o); };
  var accs = function () { return ((window.bosK && window.bosK.accList ? window.bosK.accList() : []).filter(function (a) { return a.kind === 'Rachunek bankowy' && a.iban && a.st !== 'Zamknięte'; })); };
  var ib = function (s) { return window.bosIban ? window.bosIban.check(s) : ''; };
  var fmtIb = function (c) { return window.bosIban ? window.bosIban.fmt(c) : c; };
  /* do przelewu idzie zawsze kwota pozostała po wpłatach częściowych; VAT przy MPP w tej samej proporcji */
  var due = function (v) { return window.bosLogic.remaining(v); };
  var dueVat = function (v) { var g = +v.gross || 0; return g ? r2((+v.vat || 0) * due(v) / g) : 0; };
  var cur = function (v) { return String(v.cur || 'PLN').toUpperCase(); };
  var isMpp = function (v) { return /^(tak|mpp|true|1)/i.test(String(v.mpp || '')); };
  var nrb26 = function (c) { return /^PL\d{26}$/.test(c || '') ? c.slice(2) : ''; };

  var css = document.createElement('style');
  css.textContent = '.tx-r{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)}.tx-r small{display:block;color:var(--mut);font-size:12px}.tx-r b{display:block;overflow-wrap:anywhere;font-weight:600}' +
    '.tx-r .btn{flex:none;min-height:40px}@media(pointer:coarse){.tx-r .btn{min-height:44px}}.tx-w{font-size:13px;margin:8px 0;padding:8px 10px;border-radius:10px;border:1px solid var(--line);line-height:1.45}.tx-w.bad{color:var(--bad);border-color:currentColor}.tx-w.warn{color:var(--warn);border-color:currentColor}' +
    '.tx-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 4px}.tx-bar select{max-width:210px}.tx-n{font-size:12.5px;color:var(--mut);line-height:1.45;margin:4px 0 10px}' +
    '.tx-l{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line)}.tx-l input[type=checkbox]{width:20px!important;height:20px!important;min-height:0!important;padding:0!important;margin:2px 0 0!important;flex:none}.tx-l span{min-width:0;flex:1}.tx-l small{display:block;color:var(--mut)}';
  document.head.appendChild(css);

  function openUrl(u) {
    if (!/^https:\/\//i.test(u || '')) { toast('Adres strony banku musi zaczynać się od https://'); return; }
    var a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.appendChild(a); a.click(); a.remove();
  }
  var bankOpts = function () { var sel = S.biz.bankSel || ''; return BANKS.map(function (b) { return '<option value="' + esc2(b[0]) + '"' + (sel === b[0] ? ' selected' : '') + '>' + esc2(b[0]) + '</option>'; }).join('') + '<option value="__o"' + (sel === '__o' ? ' selected' : '') + '>Inny bank (adres)</option>'; };
  function goBank(name) {
    S.biz.bankSel = name; save();
    if (name === '__o') {
      open('<h3>Adres strony banku</h3><div data-keep><label for="bkU">Adres (https://…)</label><input id="bkU" type="url" value="' + esc2(S.biz.bankUrl || '') + '" placeholder="https://"></div><div class="row" style="margin-top:14px"><button class="btn" id="bkK">Zapisz i otwórz</button><button class="btn g" id="bkX">Anuluj</button></div>');
      K.el('bkX').onclick = close; K.el('bkK').onclick = function () { var u = K.el('bkU').value.trim(); if (!/^https:\/\/[^\s]+\.[^\s]+$/i.test(u)) { toast('Wpisz poprawny adres zaczynający się od https://'); return; } S.biz.bankUrl = u; save(); close(); openUrl(u); };
      return;
    }
    var b = BANKS.filter(function (x) { return x[0] === name; })[0]; if (b) openUrl(b[1]);
  }

  /* ---- tytuł i dane jednej faktury ---- */
  var LG = function () { return window.bosLogic; };
  var effDay = function (d) { return d && d > TODAY ? d : TODAY; };
  var fromKsef = function (v) { return window.bosKsef ? window.bosKsef.isKs(v) : v.ksOn === 'tak' || !!v.ksef; };
  function titleOf(v, date) { return LG().payTitle(v, date || effDay(typeof payDate === 'function' ? payDate(v) : TODAY)); }
  function data(v, idx) {
    var c = ib(v.iban || ''), n = nrb26(c), warn = [];
    if (!v.iban) warn.push(['bad', 'Na fakturze nie ma numeru rachunku. Wpisz go poniżej (z faktury lub umowy), zanim zrobisz przelew.']);
    else if (!c) warn.push(['bad', 'Numer rachunku wygląda na błędny (cyfry kontrolne się nie zgadzają). Sprawdź go z fakturą, nie przelewaj na zgadnięcie.']);
    if (cur(v) !== 'PLN') warn.push(['warn', 'Faktura w walucie ' + cur(v) + '. To przelew walutowy: bank poprosi o SWIFT/BIC. Plik Elixir obejmuje tylko PLN.']);
    if (!isMpp(v) && r2(v.gross) > 15000 && cur(v) === 'PLN') warn.push(['warn', 'Kwota powyżej 15 000 zł. Przy płatności między firmami sprawdź, czy rachunek jest na białej liście VAT (' + WL.replace('https://', '') + '), albo zapłać z podzieloną płatnością.']);
    if (v.st === 'opłacona') warn.push(['warn', 'Ta faktura jest już oznaczona jako opłacona.']);
    var date = typeof payDate === 'function' ? payDate(v) : TODAY, kn = LG().ksefNo(v.ksef), need = effDay(date) >= LG().KSEF_PAY_FROM, kNote = '';
    if (kn && !LG().ksefOk(kn)) { kNote = 'sprawdź numer KSeF'; warn.push(['bad', 'Numer KSeF wygląda na błędny. Porównaj go z fakturą w KSeF i popraw poniżej.']); }
    else if (!kn && fromKsef(v)) { if (need) kNote = 'brak numeru KSeF'; warn.push([need ? 'bad' : 'warn', 'Brak numeru KSeF. Od 1 stycznia 2027 r. trzeba go podać przy przelewie za fakturę z KSeF. Wpisz go poniżej.']); }
    return { v: v, i: idx, iban: c, nrb: n, warn: warn, ksef: kn, kNote: kNote, title: titleOf(v, effDay(date)), date: date };
  }

  function copy(t, m) { if (window.bosCopy) window.bosCopy(t, m); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast(m || 'Skopiowano'); }); }
  var row = function (l, shown, val) { return '<div class="tx-r"><div><small>' + esc2(l) + '</small><b>' + (shown == null || shown === '' ? '<span style="color:var(--mut);font-weight:400">brak</span>' : esc2(shown)) + '</b></div>' + (val ? '<button class="btn g sm" data-cv="' + esc2(val) + '" aria-label="Kopiuj: ' + esc2(l) + '">Kopiuj</button>' : '') + '</div>'; };

  function dialog(idx) {
    var v = INV()[idx]; if (!v) return;
    var d = data(v, idx), A = accs(), mpp = isMpp(v), fromId = S.biz.payAcc && A.some(function (a) { return a.id === S.biz.payAcc; }) ? S.biz.payAcc : (A[0] && A[0].id) || '';
    var byK = !!d.ksef && effDay(d.date) >= LG().KSEF_PAY_FROM;
    var askK = (d.ksef && !LG().ksefOk(d.ksef)) || (!d.ksef && (fromKsef(v) || v.ksOn === undefined));
    var h = '<h3>Dane do przelewu</h3><p style="color:var(--mut);margin:0">Faktura ' + esc2(v.id) + (mpp ? ' · podzielona płatność (MPP)' : '') + '</p>' +
      d.warn.map(function (w) { return '<div class="tx-w ' + w[0] + '" role="alert">' + esc2(w[1]) + '</div>'; }).join('');
    h += row('Odbiorca', v.party, v.party) + (v.baddr ? row('Adres odbiorcy', v.baddr, v.baddr) : '') +
      row('Numer rachunku odbiorcy', d.iban ? (d.nrb ? fmtIb(d.iban).replace(/^PL /, '') : fmtIb(d.iban)) : (v.iban || ''), d.iban ? (d.nrb || d.iban) : '') +
      row('Kwota', dec(due(v)) + ' ' + cur(v), dec(due(v))) + (mpp ? row('Kwota VAT (podzielona płatność)', dec(dueVat(v)), dec(dueVat(v))) + row('NIP dostawcy', dg(v.nip) || '', dg(v.nip)) : '') +
      row('Numer faktury', v.id, v.id) + (d.ksef || fromKsef(v) ? row('Numer KSeF', d.ksef, d.ksef) : '') +
      (mpp && d.ksef ? '<div class="tx-n">' + (byK ? 'W przelewie MPP w polu „numer faktury” wklej numer KSeF.' : 'W przelewie MPP w polu „numer faktury” wklej numer faktury. Od 1 stycznia 2027 r. będzie to numer KSeF.') + '</div>' : '') +
      row(mpp ? 'Tytuł (jeśli bank nie ma formularza MPP)' : 'Tytuł przelewu', d.title, d.title) + row('Data realizacji', dmy(d.date), dmy(d.date));
    if (!d.iban && !v.iban) h += '<div data-keep style="margin-top:8px"><label for="txI">Numer rachunku odbiorcy</label><div class="row" style="gap:8px;flex-wrap:nowrap"><input id="txI" inputmode="text" autocomplete="off" placeholder="26 cyfr (NRB)"><button class="btn sm" id="txS" style="flex:none">Zapisz</button></div></div>';
    if (askK) h += '<div data-keep style="margin-top:8px"><label for="txK">' + (d.ksef || fromKsef(v) ? 'Numer KSeF faktury' : 'Numer KSeF (jeśli to faktura z KSeF)') + '</label><div class="row" style="gap:8px;flex-wrap:nowrap"><input id="txK" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="35 znaków z faktury" value="' + esc2(d.ksef) + '"><button class="btn sm" id="txKs" style="flex:none">Zapisz</button></div></div>';
    h += '<div data-keep style="margin-top:10px"><label for="txA">Obciąż rachunek</label><select id="txA">' + (A.length ? A.map(function (a) { return '<option value="' + a.id + '"' + (a.id === fromId ? ' selected' : '') + '>' + esc2(a.n) + (a.bank ? ' (' + esc2(a.bank) + ')' : '') + '</option>'; }).join('') : '<option value="">Dodaj rachunek w „Konta i gotówka”</option>') + '</select></div>' +
      '<div class="tx-bar" data-keep><select id="txB" aria-label="Bank">' + bankOpts() + '</select><button class="btn g" id="txO">Otwórz stronę banku</button></div>' +
      '<div class="tx-n">Strona banku otworzy się w nowej karcie, bez logowania. Aplikacja nie wypełnia formularza w banku, więc wklej skopiowane dane.</div>' +
      '<div class="row"><button class="btn" id="txAll">Kopiuj wszystko</button><button class="btn g" id="txX">Zamknij</button></div>';
    open(h);
    var all = function () {
      var L = ['Odbiorca: ' + v.party]; if (v.baddr) L.push('Adres odbiorcy: ' + v.baddr);
      L.push('Numer rachunku: ' + (d.iban ? (d.nrb || d.iban) : (v.iban || 'brak')), 'Kwota: ' + dec(due(v)) + ' ' + cur(v));
      if (mpp) L.push('Kwota VAT: ' + dec(dueVat(v)), 'NIP dostawcy: ' + (dg(v.nip) || 'brak'));
      L.push('Numer faktury: ' + v.id);
      if (d.ksef) L.push('Numer KSeF: ' + d.ksef);
      if (mpp && byK) L.push('W przelewie MPP w polu „numer faktury” wpisz numer KSeF.');
      L.push('Tytuł: ' + d.title, 'Data realizacji: ' + dmy(d.date)); var f = A.filter(function (a) { return a.id === K.el('txA').value; })[0]; if (f) L.push('Z rachunku: ' + f.n + ' ' + fmtIb(f.iban));
      return L.join('\n');
    };
    document.querySelectorAll('#sheetc [data-cv]').forEach(function (b) { b.onclick = function () { copy(b.getAttribute('data-cv')); }; });
    K.el('txAll').onclick = function () { copy(all(), 'Wszystkie dane skopiowane'); };
    K.el('txX').onclick = close; K.el('txO').onclick = function () { goBank(K.el('txB').value); };
    K.el('txA').onchange = function () { S.biz.payAcc = K.el('txA').value; save(); };
    if (K.el('txS')) K.el('txS').onclick = function () {
      var c = ib(K.el('txI').value); if (!c) { toast('Numer rachunku jest niepoprawny (sprawdź cyfry)'); K.el('txI').focus(); return; }
      v.iban = c; save(); audit('Rachunek kontrahenta wpisany ręcznie', v.party + ' ' + v.id); dialog(idx); toast('Zapisano numer rachunku');
    };
    if (K.el('txKs')) K.el('txKs').onclick = function () {
      var n = LG().ksefNo(K.el('txK').value); if (!LG().ksefOk(n)) { toast('Numer KSeF jest niepoprawny. Ma 35 znaków, np. 5265877635-20250826-0100001AF629-AF'); K.el('txK').focus(); return; }
      v.ksef = n; save(); audit('Numer KSeF wpisany ręcznie', v.party + ' ' + v.id); dialog(idx); toast('Zapisano numer KSeF');
    };
  }

  /* ---- plik Elixir ---- */
  function clip(s) { return String(s == null ? '' : s).replace(/["|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function wrap(text, w, n, hard) {
    var out = [], s = clip(text);
    if (hard) { for (var i = 0; i < s.length && out.length < n; i += w) out.push(s.slice(i, i + w)); return out; }
    var words = s.split(' '), cur2 = '';
    words.forEach(function (x) { while (x.length > w) { if (cur2) { out.push(cur2); cur2 = ''; } out.push(x.slice(0, w)); x = x.slice(w); } if (!cur2) cur2 = x; else if ((cur2 + ' ' + x).length <= w) cur2 += ' ' + x; else { out.push(cur2); cur2 = x; } });
    if (cur2) out.push(cur2); return out.slice(0, n);
  }
  function elixir(items, from, sender, date) {
    var fn = nrb26(from.iban), nm = wrap([sender.n, sender.a].filter(Boolean).join('|').replace(/\|/g, ' '), 35, 3, false);
    var snd = clip([sender.n].join('')).slice(0, 35); var sa = wrap(sender.a || '', 35, 2, false); nm = [snd].concat(sa).slice(0, 3);
    return items.map(function (d) {
      var v = d.v, when = date || (d.date < TODAY ? TODAY : d.date), mpp = isMpp(v);
      var rc = wrap(v.party, 35, 1, false).concat(wrap(v.baddr || '', 35, 3, false)).slice(0, 4);
      var tt = wrap(titleOf(v, when), 35, 4, mpp);
      return ['110', ymd(when), String(Math.round(due(v) * 100)), fn.slice(2, 10), '0', '"' + fn + '"', '"' + d.nrb + '"', '"' + nm.join('|') + '"', '"' + rc.join('|') + '"', '0', d.nrb.slice(2, 10), '"' + tt.join('|') + '"', '', '', '"' + (mpp ? '53' : '51') + '"'].join(',');
    }).join('\r\n') + '\r\n';
  }
  function bytes(text) { if (window.bosAccExport && window.bosAccExport.bytes1250) return window.bosAccExport.bytes1250(text); return new TextEncoder().encode(text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L')); }

  function fileDialog() {
    var L = INV().map(function (v, i) { return data(v, i); }).filter(function (d) { return !d.v.draft && d.v.type === 'zakupowa' && d.v.st !== 'opłacona'; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var A = accs().filter(function (a) { return nrb26(a.iban) && (!a.cur || a.cur === 'PLN'); }), co = (S.biz.ksefCfg || {}), wk = (function () { var x = new Date(TODAY + 'T12:00:00'); x.setDate(x.getDate() + 7); return x.toISOString().slice(0, 10); })();
    var ok = function (d) { return d.nrb && cur(d.v) === 'PLN' && due(d.v) > 0; };
    var reason = function (d) { return !d.v.iban ? 'brak numeru rachunku' : !d.iban ? 'błędny numer rachunku' : cur(d.v) !== 'PLN' ? 'waluta ' + cur(d.v) : !(due(d.v) > 0) ? 'kwota zero' : !d.nrb ? 'rachunek zagraniczny' : ''; };
    /* zaznaczenie z ekranu Płatności ma pierwszeństwo przed domyślnym (7 dni) */
    var chosen = [].map.call(document.querySelectorAll('#view [data-ps]:checked'), function (c) { return +c.dataset.ps; });
    open('<h3>Plik przelewów do banku</h3><p class="tx-n">Plik w formacie Elixir do wczytania w bankowości internetowej firmy. Aplikacja niczego nie wysyła. Po wczytaniu sprawdź przelewy w banku i dopiero wtedy je zatwierdź. Plik nie był testowany z Twoim bankiem.</p>' +
      '<div data-keep><label for="xfA">Obciąż rachunek</label><select id="xfA">' + (A.length ? A.map(function (a) { return '<option value="' + a.id + '">' + esc2(a.n) + (a.bank ? ' (' + esc2(a.bank) + ')' : '') + '</option>'; }).join('') : '<option value="">Brak rachunku PLN: dodaj go w „Konta i gotówka”</option>') + '</select>' +
      '<div class="fg"><div><label for="xfN">Nazwa nadawcy</label><input id="xfN" value="' + esc2(co.name || S.biz.name || '') + '"></div><div><label for="xfAd">Adres nadawcy</label><input id="xfAd" value="' + esc2(co.addr || '') + '" placeholder="ul. …, 00-000 Miasto"></div></div>' +
      '<label for="xfD">Data realizacji</label><select id="xfD"><option value="">Według terminu płatności (nie wcześniej niż dziś)</option><option value="t">Wszystkie na dziś</option></select></div>' +
      '<h4 style="margin:12px 0 4px">Faktury do zapłaty</h4>' + (L.length ? L.map(function (d, k) {
        var rs = reason(d), on = !rs && (chosen.length ? chosen.indexOf(d.i) >= 0 : !d.kNote && d.date <= wk);
        return '<label class="tx-l"><input type="checkbox" data-xk="' + d.i + '"' + (on ? ' checked' : '') + (rs ? ' disabled' : '') + '><span><b>' + esc2(d.v.party) + '</b> · ' + esc2(d.v.id) + '<small>' + zl(due(d.v)) + ' · zapłać ' + dmy(d.date) + (rs || d.kNote ? ' · <span style="color:var(--bad)">' + (rs || d.kNote) + '</span>' : '') + '</small></span></label>';
      }).join('') : '<p class="tx-n">Brak zatwierdzonych faktur zakupowych do zapłaty.</p>') +
      '<div id="xfW" class="tx-w" aria-live="polite" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn" id="xfK">Pobierz plik</button><button class="btn g" id="xfX">Anuluj</button></div>');
    var sel = function () { return [].map.call(document.querySelectorAll('#sheetc [data-xk]:checked'), function (c) { return L.filter(function (d) { return d.i === +c.dataset.xk; })[0]; }).filter(Boolean); };
    var sync = function () {
      var S2 = sel(), sum = S2.reduce(function (s, d) { return s + due(d.v); }, 0), big = S2.filter(function (d) { return !isMpp(d.v) && r2(d.v.gross) > 15000; }).length, noK = S2.filter(function (d) { return d.kNote; }).length, w = K.el('xfW');
      w.className = 'tx-w'; w.innerHTML = S2.length ? '<b>' + S2.length + '</b> ' + (S2.length === 1 ? 'przelew' : 'przelewów') + ', razem <b>' + zl(sum) + '</b>.' + (big ? '<br>Uwaga: ' + big + ' powyżej 15 000 zł. Sprawdź rachunki na białej liście VAT.' : '') + (noK ? '<br>Uwaga: ' + noK + ' bez poprawnego numeru KSeF. Uzupełnij go w „Dane do przelewu”.' : '') : 'Zaznacz faktury, które mają trafić do pliku.'; if (big || noK) w.className = 'tx-w warn';
    };
    document.querySelectorAll('#sheetc [data-xk]').forEach(function (c) { c.onchange = sync; }); sync(); K.el('xfX').onclick = close;
    K.el('xfK').onclick = function () {
      if (typeof window.bosCanExport === 'function' && !window.bosCanExport()) { toast('Brak uprawnienia do eksportu danych'); audit('Odmowa eksportu', 'Plik przelewów'); return; }
      var S2 = sel(), f = A.filter(function (a) { return a.id === K.el('xfA').value; })[0];
      if (!f) { toast('Wybierz rachunek do obciążenia (dodaj go w „Konta i gotówka”)'); return; }
      if (!S2.length) { toast('Zaznacz co najmniej jedną fakturę'); return; }
      var nm = K.el('xfN').value.trim(); if (!nm) { toast('Podaj nazwę nadawcy'); K.el('xfN').focus(); return; }
      var txt = elixir(S2, f, { n: nm, a: K.el('xfAd').value.trim() }, K.el('xfD').value === 't' ? TODAY : ''), u = URL.createObjectURL(new Blob([bytes(txt)], { type: 'text/plain;charset=windows-1250' })), a = document.createElement('a'), fn = 'przelewy-elixir-' + TODAY + '.txt';
      a.href = u; a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
      audit('Plik przelewów (Elixir)', S2.length + ' przelewów, ' + zl(S2.reduce(function (s, d) { return s + due(d.v); }, 0))); toast('Pobrano ' + fn + '. Wczytaj go w bankowości internetowej i sprawdź przelewy przed zatwierdzeniem.'); close();
    };
  }

  /* pasek z sumą zaznaczonych: widoczny też po przewinięciu listy */
  function sumBar(v, n, sum) {
    var b = v.querySelector('#txSum');
    if (!n) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'txSum'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:sticky;bottom:8px;z-index:5;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-top:12px;padding:10px 14px;border:1px solid var(--line);border-radius:14px;background:var(--sf);box-shadow:0 8px 24px rgba(0,0,0,.14)';
      b.innerHTML = '<b></b><span style="display:flex;gap:8px"><button type="button" class="btn g sm" data-x>Odznacz</button><button type="button" class="btn sm" data-f>Plik przelewów</button></span>';
      v.appendChild(b);
      b.querySelector('[data-f]').onclick = fileDialog;
      b.querySelector('[data-x]').onclick = function () { v.querySelectorAll('[data-ps]:checked').forEach(function (c) { c.checked = false; c.dispatchEvent(new Event('change')); }); };
    }
    b.firstChild.textContent = 'Zaznaczono ' + n + ' · ' + zl(sum);
  }

  /* ---- dokładamy przyciski do widoku Płatności ---- */
  function decorate() {
    var v = document.getElementById('view'); if (!v || S.panel !== 'pay' || v.querySelector('[data-txbar]')) return;
    var h = v.querySelector('h3.sec'); if (!h) return;
    var bar = document.createElement('div'); bar.setAttribute('data-txbar', '1'); bar.setAttribute('data-keep', '1');
    bar.innerHTML = '<div class="tx-bar"><button class="btn" id="txF">Plik przelewów do banku</button><select id="txBk" aria-label="Bank">' + bankOpts() + '</select><button class="btn g" id="txOb">Otwórz stronę banku</button></div><div class="tx-n">Aplikacja nie wypełnia formularza w banku i niczego nie wysyła. Użyj „Dane do przelewu” przy fakturze, żeby skopiować dane, albo pobierz plik i wczytaj go w bankowości.</div>';
    h.parentNode.insertBefore(bar, h.nextSibling);
    bar.querySelector('#txF').onclick = fileDialog; bar.querySelector('#txOb').onclick = function () { goBank(bar.querySelector('#txBk').value); };
    var fb = bar.querySelector('#txF');
    v.querySelectorAll('[data-ps]').forEach(function (c) {
      c.onchange = function () {
        var L = [].map.call(v.querySelectorAll('[data-ps]:checked'), function (x) { return INV()[x.dataset.ps]; });
        var sum = L.reduce(function (t, i) { return t + due(i); }, 0);
        fb.textContent = L.length ? 'Plik przelewów: ' + L.length + ' zaznaczone, ' + zl(sum) : 'Plik przelewów do banku';
        sumBar(v, L.length, sum);
      };
    });
    v.querySelectorAll('[data-pay]').forEach(function (b) {
      if (b.previousElementSibling && b.previousElementSibling.hasAttribute('data-tx')) return;
      var t = document.createElement('button'); t.className = 'btn sm'; t.setAttribute('data-tx', b.dataset.pay); t.textContent = 'Dane do przelewu'; t.style.marginRight = '6px';
      t.onclick = function () { dialog(+b.dataset.pay); }; b.parentNode.insertBefore(t, b);
    });
  }
  var op = payments;
  payments = function () { var r = op.apply(this, arguments); try { decorate(); } catch (e) { } return r; };
  window.bosTransfer = { elixir: elixir, data: data, title: titleOf };
})();
