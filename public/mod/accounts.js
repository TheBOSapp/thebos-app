/* Konta i gotówka (Biznes › Finance, moduł ph_fi1): rachunki bankowe, karty firmowe i kasy gotówkowe.
   Dane: S.biz.bacc = [{id, kind, n, bank, iban, cur, bal, balD, open, mv:[{id,d,a,n,w}], who|whoN, last4, exp, lim, link, pan:{s,iv,c}, st, note, log[]}].
   KARTY: pełny numer NIE leży w danych jawnie. Jeśli ktoś go zapisze, jest szyfrowany w przeglądarce hasłem (PBKDF2 SHA-256 250 000 iteracji → AES-GCM 256).
   Hasła aplikacja nie zapisuje, więc nie da się go obejść zmianą kodu ani danych; zgubionego hasła nie da się odzyskać. CVV/CVC i PIN nie są przechowywane.
   Jawne zostają: ostatnie 4 cyfry, termin ważności, właściciel i limit. Nic nie jest wysyłane automatycznie. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;
  var ID = 'ph_fi1';
  var KIND = ['Rachunek bankowy', 'Karta firmowa', 'Kasa gotówkowa'];
  var ST = ['Aktywne', 'Zablokowane', 'Zamknięte'];
  var CUR = ['PLN', 'EUR', 'USD', 'GBP', 'CHF', 'CZK'];
  var BANKS = ['PKO Bank Polski', 'Bank Pekao', 'mBank', 'ING Bank Śląski', 'Santander Bank Polska', 'Bank Millennium', 'BNP Paribas', 'Alior Bank', 'Credit Agricole', 'Bank Pocztowy', 'VeloBank', 'Inny bank'];
  var list = function () { return K.accList(); };
  var find = function (id) { return list().filter(function (x) { return x.id === id; })[0]; };
  var people = function () { try { return PP() || []; } catch (e) { return []; } };
  var pName = function (id) { var p = people().filter(function (x) { return x.id === id; })[0]; return p ? p.n : ''; };
  var holder = function (a) { return a.who ? (pName(a.who) || a.whoN || '') : (a.whoN || ''); };
  var canEdit = function () { return !S.pv && ['Administrator', 'Prezes', 'Dyrektor finansowy'].indexOf(S.role) >= 0; };
  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fd = function (d) { return d ? d.split('-').reverse().join('.') : ''; };
  var money = function (n, c) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('pl-PL', {useGrouping:'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (c || 'PLN'); };
  var audit = function (a, o) { K.audit(/odsłonięto|błędne hasło/i.test(a) ? 'Dostęp' : 'Zmiana', 'Konta i gotówka: ' + a, o); };
  var me = function () { try { return (typeof window.me === 'function' && window.me() && window.me().n) || S.role; } catch (e) { return S.role; } };
  var log = function (a, x) { a.log = a.log || []; a.log.unshift({ d: TODAY, w: me(), x: x }); if (a.log.length > 60) a.log.length = 60; };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var F = { q: '', k: '' };

  /* ---- numery: IBAN/NRB i karta ---- */
  var clean = function (s) { return String(s || '').replace(/[\s-]/g, '').toUpperCase(); };
  function mod97(s) { var r = '', i; s = s.slice(4) + s.slice(0, 4); for (i = 0; i < s.length; i++) { var c = s.charCodeAt(i); r += c >= 65 ? String(c - 55) : s[i]; } var m = 0; for (i = 0; i < r.length; i++) m = (m * 10 + (+r[i])) % 97; return m; }
  /* zwraca znormalizowany numer albo '' gdy zły (polski NRB 26 cyfr z lub bez PL, albo zagraniczny IBAN) */
  function iban(s) {
    var c = clean(s); if (!c) return '';
    if (/^\d{26}$/.test(c)) c = 'PL' + c;
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(c)) return '';
    if (c.slice(0, 2) === 'PL' && c.length !== 28) return '';
    return mod97(c) === 1 ? c : '';
  }
  function fmtIban(c) { c = clean(c); if (/^PL\d{26}$/.test(c)) return 'PL ' + c.slice(2, 4) + ' ' + c.slice(4).replace(/(\d{4})(?=\d)/g, '$1 '); return c.replace(/(.{4})(?=.)/g, '$1 '); }
  function luhn(d) { var s = 0, alt = false, i; for (i = d.length - 1; i >= 0; i--) { var n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return s % 10 === 0; }
  var grp = function (d) { return d.replace(/(.{4})(?=.)/g, '$1 '); };
  window.bosIban = { check: iban, fmt: fmtIban };

  /* ---- szyfrowanie numeru karty (WebCrypto) ---- */
  var te = new TextEncoder(), td = new TextDecoder();
  var b64 = function (u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  var unb64 = function (s) { var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
  var hasCrypto = function () { return !!(window.crypto && crypto.subtle && crypto.getRandomValues); };
  function kdf(pass, salt) {
    return crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (m) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 250000, hash: 'SHA-256' }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function encrypt(pass, text) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return kdf(pass, salt).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, te.encode(text)); }).then(function (c) { return { s: b64(salt), iv: b64(iv), c: b64(new Uint8Array(c)) }; });
  }
  function decrypt(pass, o) {
    return kdf(pass, unb64(o.s)).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, k, unb64(o.c)); }).then(function (b) { return td.decode(b); }, function () { return null; });
  }
  window.bosCardCrypto = { encrypt: encrypt, decrypt: decrypt };

  var css = document.createElement('style');
  css.textContent = '.ac-h{font:700 15px/1.3 system-ui;margin:16px 0 4px;color:var(--mut)}.ac-g{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));margin:6px 0 14px}' +
    '.ac-c{padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--card,var(--sf,#fff));min-width:0}' +
    '.ac-n{font-weight:700;font-size:16px;overflow-wrap:anywhere}.ac-m{font-size:13px;color:var(--mut);margin-top:4px;line-height:1.45;overflow-wrap:anywhere}' +
    '.ac-v{font:600 17px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.5px;margin-top:6px;overflow-wrap:anywhere}.ac-b{font-weight:700;font-size:20px;margin-top:6px}' +
    '.ac-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.ac-ac .btn{min-height:40px}@media(pointer:coarse){.ac-ac .btn{min-height:44px}}' +
    '.ac-s{display:inline-block;font-size:12px;font-weight:600;padding:2px 9px;border-radius:99px;border:1px solid var(--line);margin-left:6px}.ac-s.bad{color:var(--bad);border-color:currentColor}' +
    '.kpis.ac-k{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.ac-k .kpi{min-width:0}.ac-pan{font:700 22px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:1px;text-align:center;margin:14px 0;overflow-wrap:anywhere}';
  document.head.appendChild(css);

  var balance = function (a) { return a.kind === 'Kasa gotówkowa' ? (+a.open || 0) + (a.mv || []).reduce(function (s, m) { return s + (+m.a || 0); }, 0) : (a.bal === '' || a.bal == null ? null : +a.bal); };
  function rows() {
    var q = norm(F.q);
    return list().filter(function (a) { return (!F.k || a.kind === F.k) && (!q || norm([a.n, a.bank, a.iban, a.last4, holder(a), a.note].join(' ')).indexOf(q) >= 0 || (clean(F.q) && clean(a.iban).indexOf(clean(F.q)) >= 0)); });
  }
  function exportIt() {
    var L = rows(), t = [['Rodzaj', 'Nazwa', 'Bank', 'Numer rachunku', 'Karta (ostatnie 4)', 'Właściciel', 'Waluta', 'Saldo', 'Limit', 'Status']].concat(L.map(function (a) {
      var b = balance(a); return [a.kind, a.n, a.bank || '', a.iban ? fmtIban(a.iban) : '', a.last4 ? '•••• ' + a.last4 : '', holder(a), a.cur || 'PLN', b === null ? '' : b, a.lim || '', a.st];
    }));
    exportDoc({ title: 'Konta i gotówka - ' + TODAY, blocks: [{ h: 'Konta, karty i gotówka' }, { p: (S.biz.name || '') + ', ' + TODAY + '. Pełne numery kart nie są eksportowane.' }, { t: t }] });
  }
  function copy(text, ok) {
    var done = function () { toast(ok || 'Skopiowano'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fb(); }); else fb();
    function fb() { var t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Nie udało się skopiować'); } t.remove(); }
  }
  window.bosCopy = copy;

  function card(a) {
    var ed = canEdit(), b = balance(a), cl = a.st !== 'Aktywne' ? '<span class="ac-s bad">' + esc2(a.st) + '</span>' : '';
    var h = '<div class="ac-c"><div class="ac-n">' + esc2(a.n) + cl + '</div>';
    if (a.kind === 'Rachunek bankowy') {
      h += '<div class="ac-m">' + esc2([a.bank, a.cur || 'PLN'].filter(Boolean).join(' · ')) + '</div><div class="ac-v">' + (a.iban ? esc2(fmtIban(a.iban)) : '<span style="color:var(--mut);font-weight:400">brak numeru rachunku</span>') + '</div>' +
        (b !== null ? '<div class="ac-b">' + money(b, a.cur) + '</div><div class="ac-m">Saldo wpisane ręcznie' + (a.balD ? ', stan z ' + fd(a.balD) : '') + '. Aplikacja nie łączy się z bankiem.</div>' : '');
    } else if (a.kind === 'Karta firmowa') {
      h += '<div class="ac-m">' + esc2([a.bank, holder(a) ? 'właściciel: ' + holder(a) : ''].filter(Boolean).join(' · ')) + '</div><div class="ac-v">•••• •••• •••• ' + esc2(a.last4 || '••••') + '</div>' +
        '<div class="ac-m">' + (a.exp ? 'Ważna do ' + esc2(a.exp) : '') + (a.lim ? (a.exp ? ' · ' : '') + 'limit ' + money(a.lim, a.cur) : '') + (a.link && find(a.link) ? '<br>Powiązana z: ' + esc2(find(a.link).n) : '') + '<br>' + (a.pan ? 'Pełny numer: zapisany, zaszyfrowany hasłem.' : 'Pełny numer nie jest zapisany.') + '</div>';
    } else {
      h += '<div class="ac-b">' + money(b, a.cur) + '</div><div class="ac-m">' + (a.mv && a.mv.length ? 'Ostatni ruch: ' + fd(a.mv[0].d) + ', ' + esc2(a.mv[0].n || (a.mv[0].a >= 0 ? 'wpłata' : 'wypłata')) : 'Brak ruchów') + '</div>';
    }
    if (a.note) h += '<div class="ac-m">' + esc2(a.note) + '</div>';
    h += '<div class="ac-ac">';
    if (a.kind === 'Rachunek bankowy' && a.iban) h += '<button class="btn g sm" data-ay="' + a.id + '">Kopiuj numer</button>';
    if (a.kind === 'Karta firmowa' && a.pan && ed) h += '<button class="btn g sm" data-as="' + a.id + '">Pokaż numer karty</button>';
    if (a.kind === 'Karta firmowa' && ed && hasCrypto()) h += '<button class="btn g sm" data-ap="' + a.id + '">' + (a.pan ? 'Zmień numer' : 'Zapisz pełny numer') + '</button>';
    if (a.kind === 'Kasa gotówkowa' && ed) h += '<button class="btn g sm" data-am="' + a.id + '">Wpłata lub wypłata</button>';
    if (a.kind === 'Rachunek bankowy' && ed) h += '<button class="btn g sm" data-ab="' + a.id + '">Zaktualizuj saldo</button>';
    if (ed) h += '<button class="btn g sm" data-ae="' + a.id + '">Edytuj</button>';
    return h + '<button class="btn g sm" data-ah="' + a.id + '">Historia</button></div></div>';
  }
  function view(v) {
    var all = list(), L = rows(), ed = canEdit();
    var sum = {}; all.forEach(function (a) { if (a.st === 'Zamknięte') return; var b = balance(a); if (b !== null && a.kind !== 'Karta firmowa') { var c = a.cur || 'PLN', k2 = a.kind === 'Kasa gotówkowa' ? 'cash' : 'bank'; sum[k2 + c] = (sum[k2 + c] || 0) + b; } });
    var bankPLN = sum.bankPLN || 0, cashPLN = sum.cashPLN || 0, cards = all.filter(function (a) { return a.kind === 'Karta firmowa' && a.st === 'Aktywne'; }), lim = cards.reduce(function (s, a) { return s + (+a.lim || 0); }, 0);
    var other = Object.keys(sum).filter(function (k2) { return !/PLN$/.test(k2) && sum[k2]; }).length;
    v.innerHTML = '<div class="kpis ac-k"><div class="kpi"><span>Rachunki (PLN)</span><b>' + money(bankPLN) + '</b></div><div class="kpi"><span>Gotówka (PLN)</span><b>' + money(cashPLN) + '</b></div><div class="kpi"><span>Karty aktywne</span><b>' + cards.length + '</b></div><div class="kpi"><span>Limity kart</span><b>' + money(lim) + '</b></div></div>' +
      (other ? '<div class="ac-m" style="margin:6px 0">Salda w innych walutach są na kartach rachunków i nie są sumowane.</div>' : '') +
      '<div class="row" style="margin:12px 0;gap:8px;flex-wrap:wrap" data-keep><input id="acQ" type="search" placeholder="Szukaj: nazwa, bank, numer, osoba…" aria-label="Szukaj konta" value="' + esc2(F.q) + '" style="flex:1;min-width:200px"><select id="acK" aria-label="Rodzaj" style="max-width:190px"><option value="">Wszystkie</option>' + KIND.map(function (k2) { return '<option' + (F.k === k2 ? ' selected' : '') + '>' + k2 + '</option>'; }).join('') + '</select>' +
      (ed ? '<button class="btn" id="acA">Dodaj</button>' : '') + '<button class="btn g" id="acX">Eksport</button></div>';
    if (!L.length) v.innerHTML += '<div class="empty"><h3>' + (all.length ? 'Brak wyników' : 'Brak kont, kart i kas') + '</h3>' + (all.length ? 'Zmień szukaną frazę lub rodzaj.' : (ed ? 'Dodaj rachunek bankowy, kartę firmową albo kasę gotówkową. Numery rachunków trafią też do przelewów w Płatnościach.' : 'Konta dodaje Administrator, Prezes lub Dyrektor finansowy.')) + '</div>';
    else KIND.forEach(function (k2, i) {
      var G = L.filter(function (a) { return a.kind === k2; }); if (!G.length) return;
      v.innerHTML += '<div class="ac-h">' + ['Rachunki bankowe', 'Karty firmowe', 'Kasy gotówkowe'][i] + ' (' + G.length + ')</div><div class="ac-g">' + G.map(card).join('') + '</div>';
    });
    var q = K.el('acQ'); q.oninput = function () { F.q = q.value; var pos = q.selectionStart; view(v); var n = K.el('acQ'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } };
    K.el('acK').onchange = function () { F.k = K.el('acK').value; view(v); };
    K.el('acX').onclick = exportIt; if (K.el('acA')) K.el('acA').onclick = function () { edit('', ''); };
    var on = function (sel, fn) { v.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { fn(b.getAttribute(sel.slice(1, -1))); }; }); };
    on('[data-ae]', function (id) { edit(id, ''); }); on('[data-ah]', hist); on('[data-ab]', bal); on('[data-am]', move); on('[data-ap]', setPan); on('[data-as]', showPan);
    on('[data-ay]', function (id) { var a = find(id); copy(clean(a.iban), 'Numer rachunku skopiowany'); });
  }

  function whoOpts(a) { return '<option value="">— brak —</option>' + people().map(function (p) { return '<option value="' + esc2(p.id) + '"' + (a && a.who === p.id ? ' selected' : '') + '>' + esc2(p.n) + '</option>'; }).join('') + '<option value="__o"' + (a && !a.who && a.whoN ? ' selected' : '') + '>Inna osoba (wpisz)</option>'; }
  function edit(id, kind0) {
    var a = id ? find(id) : null; if (id && !a) return; var kind = a ? a.kind : (kind0 || KIND[0]);
    var acc = list().filter(function (x) { return x.kind === 'Rachunek bankowy'; });
    open('<h3>' + (a ? 'Edytuj' : 'Nowe konto, karta lub kasa') + '</h3><div data-keep>' +
      '<div class="fg"><div><label for="aeK">Rodzaj</label><select id="aeK"' + (a ? ' disabled' : '') + '>' + KIND.map(function (k2) { return '<option' + (k2 === kind ? ' selected' : '') + '>' + k2 + '</option>'; }).join('') + '</select></div><div><label for="aeS">Status</label><select id="aeS">' + ST.map(function (s) { return '<option' + (a && a.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<label for="aeN">Nazwa</label><input id="aeN" value="' + esc2(a ? a.n : '') + '" placeholder="np. Rachunek główny, Karta Visa Kowalski, Kasa biuro">' +
      '<div class="fg"><div><label for="aeB">Bank</label><input id="aeB" list="aeBL" value="' + esc2(a ? a.bank : '') + '" autocomplete="off"><datalist id="aeBL">' + BANKS.map(function (b) { return '<option value="' + esc2(b) + '">'; }).join('') + '</datalist></div><div><label for="aeC">Waluta</label><select id="aeC">' + CUR.map(function (c) { return '<option' + ((a && a.cur || 'PLN') === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div></div>' +
      '<div id="aeR"><label for="aeI">Numer rachunku (NRB lub IBAN)</label><input id="aeI" value="' + esc2(a && a.iban ? fmtIban(a.iban) : '') + '" inputmode="text" autocomplete="off"></div>' +
      '<div id="aeCd"><div class="fg"><div><label for="aeL4">Ostatnie 4 cyfry karty</label><input id="aeL4" inputmode="numeric" maxlength="4" value="' + esc2(a ? a.last4 : '') + '"></div><div><label for="aeE">Ważna do (MM/RR)</label><input id="aeE" placeholder="np. 08/28" maxlength="5" value="' + esc2(a ? a.exp : '') + '"></div></div>' +
      '<div class="fg"><div><label for="aeW">Właściciel karty</label><select id="aeW">' + whoOpts(a) + '</select></div><div><label for="aeLm">Limit (miesięczny)</label><input id="aeLm" type="number" inputmode="decimal" min="0" step="0.01" value="' + esc2(a && a.lim ? a.lim : '') + '"></div></div>' +
      '<div id="aeWn" style="display:none"><label for="aeWN">Nazwa osoby</label><input id="aeWN" value="' + esc2(a ? a.whoN : '') + '"></div>' +
      '<label for="aeLk">Powiązany rachunek</label><select id="aeLk"><option value="">— brak —</option>' + acc.map(function (x) { return '<option value="' + x.id + '"' + (a && a.link === x.id ? ' selected' : '') + '>' + esc2(x.n) + '</option>'; }).join('') + '</select>' +
      '<p class="ac-m">Nie wpisuj tu CVV/CVC ani PIN. Pełny numer karty zapiszesz osobno, szyfrowany hasłem.</p></div>' +
      '<div id="aeKs"><label for="aeO">Saldo początkowe kasy</label><input id="aeO" type="number" inputmode="decimal" step="0.01" value="' + esc2(a && a.open ? a.open : '') + '"></div>' +
      '<label for="aeT">Uwagi</label><input id="aeT" value="' + esc2(a ? a.note : '') + '"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="aeOk">Zapisz</button><button class="btn g" id="aeNo">Anuluj</button>' + (a ? '<button class="btn g" id="aeDel" style="margin-left:auto">Usuń</button>' : '') + '</div>');
    var kS = K.el('aeK'), wS = K.el('aeW'), sh = function () { var k2 = kS.value; K.el('aeR').style.display = k2 === 'Rachunek bankowy' ? '' : 'none'; K.el('aeCd').style.display = k2 === 'Karta firmowa' ? '' : 'none'; K.el('aeKs').style.display = k2 === 'Kasa gotówkowa' ? '' : 'none'; K.el('aeWn').style.display = k2 === 'Karta firmowa' && wS.value === '__o' ? '' : 'none'; };
    kS.onchange = sh; wS.onchange = sh; sh(); K.el('aeNo').onclick = close;
    if (a) K.el('aeDel').onclick = function () { if (!confirm('Usunąć „' + a.n + '” z listy? Zapisany zaszyfrowany numer karty też zniknie.')) return; S.biz.bacc = list().filter(function (x) { return x !== a; }); audit('Usunięto', a.kind + ': ' + a.n); save(); close(); view(K.el('view')); toast('Usunięto'); };
    K.el('aeOk').onclick = function () {
      var k2 = kS.value, n = K.el('aeN').value.trim(); if (!n) { toast('Podaj nazwę'); K.el('aeN').focus(); return; }
      var rec = { kind: k2, n: n, bank: K.el('aeB').value.trim(), cur: K.el('aeC').value, st: K.el('aeS').value, note: K.el('aeT').value.trim() };
      if (k2 === 'Rachunek bankowy') {
        var raw = K.el('aeI').value.trim(), ib = iban(raw);
        if (raw && !ib) { toast('Numer rachunku jest niepoprawny (sprawdź cyfry kontrolne)'); K.el('aeI').focus(); return; }
        if (ib && list().some(function (x) { return x !== a && x.iban === ib; })) { toast('Taki rachunek już jest na liście'); K.el('aeI').focus(); return; }
        rec.iban = ib;
      } else if (k2 === 'Karta firmowa') {
        var l4 = K.el('aeL4').value.trim(); if (l4 && !/^\d{4}$/.test(l4)) { toast('Ostatnie 4 cyfry: dokładnie cztery cyfry'); K.el('aeL4').focus(); return; }
        var ex = K.el('aeE').value.trim(); if (ex && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(ex)) { toast('Ważność w formacie MM/RR, np. 08/28'); K.el('aeE').focus(); return; }
        var w = wS.value; rec.last4 = l4; rec.exp = ex; rec.who = w && w !== '__o' ? w : ''; rec.whoN = w === '__o' ? K.el('aeWN').value.trim() : ''; rec.lim = K.el('aeLm').value === '' ? '' : Math.max(0, +K.el('aeLm').value); rec.link = K.el('aeLk').value;
        if (w === '__o' && !rec.whoN) { toast('Wpisz nazwę osoby'); K.el('aeWN').focus(); return; }
      } else rec.open = K.el('aeO').value === '' ? 0 : +K.el('aeO').value;
      if (a) { var ch = []; if (rec.st !== a.st) ch.push('status: ' + a.st + ' → ' + rec.st); if (rec.iban !== undefined && rec.iban !== a.iban) ch.push('numer rachunku'); if (rec.lim !== undefined && rec.lim !== a.lim) ch.push('limit'); Object.keys(rec).forEach(function (k3) { a[k3] = rec[k3]; }); if (ch.length) log(a, 'Zmiana: ' + ch.join('; ')); audit('Zmiana', k2 + ': ' + n); }
      else { rec.id = K.id('ac'); rec.log = []; rec.mv = []; list().push(rec); log(rec, 'Dodano'); audit('Dodano', k2 + ': ' + n); }
      save(); close(); view(K.el('view')); toast('Zapisano');
    };
  }
  function bal(id) {
    var a = find(id); if (!a) return; var b = balance(a);
    open('<h3>Saldo: ' + esc2(a.n) + '</h3><p class="ac-m">Wpisz stan z wyciągu lub bankowości. Aplikacja nie łączy się z bankiem.</p><div data-keep><div class="fg"><div><label for="bsA">Saldo (' + esc2(a.cur || 'PLN') + ')</label><input id="bsA" type="number" inputmode="decimal" step="0.01" value="' + (b === null ? '' : b) + '"></div><div><label for="bsD">Stan na dzień</label><input id="bsD" type="date" value="' + TODAY + '"></div></div></div><div class="row" style="margin-top:14px"><button class="btn" id="bsK">Zapisz</button><button class="btn g" id="bsN">Anuluj</button></div>');
    K.el('bsN').onclick = close; K.el('bsK').onclick = function () { var x = K.el('bsA').value; if (x === '') { toast('Wpisz saldo'); return; } a.bal = +x; a.balD = K.el('bsD').value || TODAY; log(a, 'Saldo: ' + money(a.bal, a.cur) + ' na ' + fd(a.balD)); audit('Saldo', a.n); save(); close(); view(K.el('view')); toast('Zapisano'); };
  }
  function move(id) {
    var a = find(id); if (!a) return;
    open('<h3>Kasa: ' + esc2(a.n) + '</h3><p class="ac-m">Saldo teraz: <b>' + money(balance(a), a.cur) + '</b></p><div data-keep><div class="fg"><div><label for="mvT">Rodzaj</label><select id="mvT"><option value="1">Wpłata do kasy</option><option value="-1">Wypłata z kasy</option></select></div><div><label for="mvA">Kwota (' + esc2(a.cur || 'PLN') + ')</label><input id="mvA" type="number" inputmode="decimal" min="0" step="0.01"></div></div><div class="fg"><div><label for="mvD">Data</label><input id="mvD" type="date" value="' + TODAY + '"></div><div><label for="mvN">Opis</label><input id="mvN" placeholder="np. zakup materiałów"></div></div></div><div class="row" style="margin-top:14px"><button class="btn" id="mvK">Zapisz</button><button class="btn g" id="mvX">Anuluj</button></div>');
    K.el('mvX').onclick = close;
    K.el('mvK').onclick = async function () {
      var x = K.num(K.el('mvA').value); if (!(x > 0)) { toast('Wpisz kwotę większą od zera'); return; }
      var s = +K.el('mvT').value; if (s < 0 && x > balance(a) + 0.001 && !await window.bosAsk('Wypłata (' + money(x, a.cur) + ') jest większa niż saldo kasy (' + money(balance(a), a.cur) + '). Zapisać mimo to?')) return;
      a.mv = a.mv || []; a.mv.unshift({ id: K.id('mv'), d: K.el('mvD').value || TODAY, a: Math.round(s * x * 100) / 100, n: K.el('mvN').value.trim(), w: me() });
      log(a, (s > 0 ? 'Wpłata ' : 'Wypłata ') + money(x, a.cur) + (K.el('mvN').value.trim() ? ', ' + K.el('mvN').value.trim() : '')); audit('Ruch w kasie', a.n); save(); close(); view(K.el('view')); toast('Zapisano');
    };
  }
  function hist(id) {
    var a = find(id); if (!a) return;
    open('<h3>Historia: ' + esc2(a.n) + '</h3>' + (a.kind === 'Kasa gotówkowa' ? '<h4 style="margin:8px 0 4px">Ruchy w kasie</h4>' + ((a.mv || []).length ? a.mv.slice(0, 50).map(function (m) { return '<div class="dis"><span style="flex:1">' + fd(m.d) + ' · ' + esc2(m.n || (m.a >= 0 ? 'wpłata' : 'wypłata')) + '</span><b style="color:' + (m.a >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (m.a >= 0 ? '+' : '') + money(m.a, a.cur) + '</b></div>'; }).join('') : '<p class="ac-m">Brak ruchów.</p>') : '') +
      '<h4 style="margin:12px 0 4px">Zmiany</h4>' + ((a.log || []).length ? a.log.slice(0, 40).map(function (l) { return '<div class="dis"><span style="flex:1">' + fd(l.d) + ' · ' + esc2(l.x) + '</span><small style="color:var(--mut)">' + esc2(l.w) + '</small></div>'; }).join('') : '<p class="ac-m">Brak wpisów.</p>') + '<div class="row" style="margin-top:12px"><button class="btn g" id="ahX">Zamknij</button></div>');
    K.el('ahX').onclick = close;
  }

  /* ---- pełny numer karty: zapis i odsłonięcie hasłem ---- */
  function setPan(id) {
    var a = find(id); if (!a) return; if (!hasCrypto()) { toast('Ta przeglądarka nie obsługuje szyfrowania. Zapisz tylko ostatnie 4 cyfry.'); return; }
    open('<h3>Pełny numer karty</h3><p class="ac-m">' + esc2(a.n) + '. Numer zostanie zaszyfrowany hasłem, którego aplikacja <b>nie zapisuje</b>. Jeśli je zgubisz, numeru nie da się odzyskać. CVV/CVC i PIN nie wpisuj nigdzie.</p><div data-keep>' +
      '<label for="pnN">Numer karty</label><input id="pnN" inputmode="numeric" autocomplete="off" placeholder="16 cyfr"><label for="pnP">Hasło (min. 10 znaków)</label><input id="pnP" type="password" autocomplete="new-password"><label for="pnP2">Powtórz hasło</label><input id="pnP2" type="password" autocomplete="new-password"></div>' +
      '<div id="pnW" class="ac-m" aria-live="polite"></div><div class="row" style="margin-top:14px"><button class="btn" id="pnK">Zaszyfruj i zapisz</button><button class="btn g" id="pnX">Anuluj</button>' + (a.pan ? '<button class="btn g" id="pnD" style="margin-left:auto">Usuń zapisany numer</button>' : '') + '</div>');
    K.el('pnX').onclick = close;
    if (a.pan) K.el('pnD').onclick = function () { if (!confirm('Usunąć zapisany, zaszyfrowany numer karty?')) return; delete a.pan; log(a, 'Usunięto zapisany pełny numer'); audit('Karta: usunięto pełny numer', a.n); save(); close(); view(K.el('view')); };
    K.el('pnK').onclick = function () {
      var d = K.el('pnN').value.replace(/\D/g, ''), p = K.el('pnP').value, w = K.el('pnW');
      if (d.length < 13 || d.length > 19 || !luhn(d)) { w.textContent = 'Numer karty jest niepoprawny (sprawdź cyfry).'; return; }
      if (p.length < 10) { w.textContent = 'Hasło musi mieć co najmniej 10 znaków.'; return; }
      if (p !== K.el('pnP2').value) { w.textContent = 'Hasła nie są takie same.'; return; }
      K.el('pnK').disabled = true; w.textContent = 'Szyfrowanie…';
      encrypt(p, d).then(function (o) { a.pan = o; a.last4 = d.slice(-4); log(a, 'Zapisano pełny numer (zaszyfrowany)'); audit('Karta: zapisano zaszyfrowany numer', a.n + ' •••• ' + a.last4); save(); close(); view(K.el('view')); toast('Numer zapisany i zaszyfrowany'); }, function () { K.el('pnK').disabled = false; w.textContent = 'Nie udało się zaszyfrować.'; });
    };
  }
  var tries = 0, lockUntil = 0;
  function showPan(id) {
    var a = find(id); if (!a || !a.pan) return;
    open('<h3>Pokaż numer karty</h3><p class="ac-m">' + esc2(a.n) + ' (•••• ' + esc2(a.last4 || '') + '). Podaj hasło ustawione przy zapisie numeru. Numer pokaże się na 30 sekund.</p><div data-keep><label for="spP">Hasło</label><input id="spP" type="password" autocomplete="current-password"></div><div id="spW" class="ac-m" aria-live="polite"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="spK">Pokaż</button><button class="btn g" id="spX">Anuluj</button></div>');
    K.el('spX').onclick = close; K.el('spP').focus();
    var go = function () {
      var w = K.el('spW'), now = Date.now(); if (now < lockUntil) { w.textContent = 'Za dużo prób. Spróbuj za ' + Math.ceil((lockUntil - now) / 1000) + ' s.'; return; }
      var p = K.el('spP').value; if (!p) { w.textContent = 'Wpisz hasło.'; return; }
      K.el('spK').disabled = true; w.textContent = 'Sprawdzanie…';
      decrypt(p, a.pan).then(function (d) {
        if (d === null) { tries++; if (tries >= 5) { lockUntil = Date.now() + 60000; tries = 0; } K.el('spK').disabled = false; w.textContent = 'Błędne hasło.'; audit('Karta: błędne hasło', a.n); return; }
        tries = 0; audit('Karta: odsłonięto numer', a.n + ' •••• ' + (a.last4 || ''));
        open('<h3>Numer karty</h3><p class="ac-m">' + esc2(a.n) + (a.exp ? ', ważna do ' + esc2(a.exp) : '') + '</p><div class="ac-pan" id="pnV">' + esc2(grp(d)) + '</div><p class="ac-m" id="pnT" aria-live="off">Zniknie za 30 s.</p><div class="row"><button class="btn" id="pvC">Kopiuj</button><button class="btn g" id="pvX">Zamknij</button></div>');
        var left = 30, tm = setInterval(function () { left--; var t = K.el('pnT'); if (!t || left <= 0) { clearInterval(tm); close(); return; } t.textContent = 'Zniknie za ' + left + ' s.'; }, 1000), end = function () { clearInterval(tm); d = ''; close(); };
        K.el('pvX').onclick = end; K.el('pvC').onclick = function () { copy(d, 'Numer skopiowany. Wklej go i wyczyść schowek.'); };
      });
    };
    K.el('spK').onclick = go; K.el('spP').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  /* migracja przy każdym odświeżeniu: stare rekordy modułu nie mogą zostać w rozliczeniach międzyokresowych (S.biz.acc) */
  (function () { var o = renderApp; renderApp = function () { try { K.accList(); } catch (e) { } return o.apply(this, arguments); }; })();
  K.panel(ID, 'Konta i gotówka', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Księgowy'], view);
  window.bosAccounts = { list: list, iban: iban, fmtIban: fmtIban };
})();
