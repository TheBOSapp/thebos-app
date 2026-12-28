/* Eksport faktur do programów księgowych.
   Po „Eksport tabeli” na liście Faktur pojawia się wybór: bieżący format (Word, PDF, Excel, CSV z kolumnami widoku),
   Comarch ERP Optima albo Symfonia. Dwa ostatnie to REJESTR VAT w CSV (średnik, przecinek dziesiętny) z podziałem na stawki.
   UWAGA: to nie jest oficjalny szablon importu producenta. Producenci nie publikują opisu kolumn, który dałoby się sprawdzić,
   więc plik trzeba zmapować w kreatorze importu programu albo sprawdzić na kopii bazy. Nic nie jest wysyłane automatycznie. */
(function () {
  'use strict';
  var STD = [23, 8, 5, 0];

  var css = document.createElement('style');
  css.textContent =
    '.xf-opts{display:grid;gap:8px;margin:10px 0}' +
    '.xf-o{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid var(--line);border-radius:14px;cursor:pointer;background:transparent;margin:0}' +
    '.xf-o:has(input:checked){border-color:var(--ac);box-shadow:0 0 0 3px color-mix(in srgb,var(--ac) 18%,transparent)}' +
    '.xf-o input[type=radio]{width:18px!important;height:18px!important;min-height:0!important;padding:0!important;margin:2px 0 0!important;flex:none;accent-color:var(--ac)}.xf-o>span{min-width:0;flex:1}.xf-o b{display:block}.xf-o small{display:block;color:var(--mut);margin-top:2px;line-height:1.35}' +
    '#xfEx{margin:6px 0 4px}#xfEx .fg{margin-bottom:8px}.xf-w{font-size:13px;color:var(--mut);margin:6px 0}.xf-w.bad{color:var(--warn)}' +
    '.xf-n{font-size:12.5px;color:var(--mut);line-height:1.45;margin:8px 0}';
  document.head.appendChild(css);

  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pl = function (n, f) { var a = Math.abs(n), m10 = a % 10, m100 = a % 100; return n + ' ' + (a === 1 ? f[0] : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? f[1] : f[2])); };
  var r2 = function (n) { return Math.round((+n || 0) * 100) / 100; };
  var fm = function (n) { return r2(n).toLocaleString('pl-PL', {useGrouping:'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var num = function (n) { return r2(n).toFixed(2).replace('.', ','); };
  var cell = function (v) { var s = String(v == null ? '' : v).replace(/[\r\n]+/g, ' '); return /[;"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

  /* stawka VAT z kwot faktury: VAT ÷ netto; zwraca {r: 23|8|5|0|null, v: wartość dokładna} */
  function rateOf(v) {
    var n = +v.net || 0, t = +v.vat || 0, p = n ? t / n * 100 : (+v.rate || 0), hit = null;
    STD.forEach(function (s) { if (Math.abs(p - s) <= 0.6) hit = s; });
    return { r: hit, v: Math.round(p * 10) / 10 };
  }

  /* Windows-1250: tylko polskie litery mają własne kody, reszta znaków spoza ASCII traci ogonki albo staje się „?” */
  var CP = { 'Ą': 0xA5, 'Ć': 0xC6, 'Ę': 0xCA, 'Ł': 0xA3, 'Ń': 0xD1, 'Ó': 0xD3, 'Ś': 0x8C, 'Ź': 0x8F, 'Ż': 0xAF, 'ą': 0xB9, 'ć': 0xE6, 'ę': 0xEA, 'ł': 0xB3, 'ń': 0xF1, 'ó': 0xF3, 'ś': 0x9C, 'ź': 0x9F, 'ż': 0xBF, '–': 0x96, '—': 0x97, '„': 0x84, '”': 0x94, '€': 0x80, '°': 0xB0, '§': 0xA7, '²': 0xB2, '³': 0xB3 };
  function bytes1250(text) {
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], c = text.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (CP[ch] !== undefined) out.push(CP[ch]);
      else { var b = ch.normalize('NFD').charCodeAt(0); out.push(b < 128 ? b : 63); }
    }
    return new Uint8Array(out);
  }
  function save(name, text, enc) {
    var data = enc === '1250' ? bytes1250(text) : '﻿' + text;
    var u = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=' + (enc === '1250' ? 'windows-1250' : 'utf-8') }));
    var a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
  }

  /* kolumny rejestru; różnią się tylko nazwą pierwszej kolumny (jak nazywa ją program) */
  function build(list, prof, reg) {
    var head = [prof === 'opt' ? 'Rejestr' : 'Ewidencja VAT', 'Numer dokumentu', 'Data wystawienia', 'Data sprzedaży lub zakupu', 'Termin płatności', 'Kontrahent', 'NIP',
      'Netto 23%', 'VAT 23%', 'Netto 8%', 'VAT 8%', 'Netto 5%', 'VAT 5%', 'Netto 0%', 'Netto inna stawka', 'VAT inna stawka', 'Stawka z faktury %', 'Netto razem', 'VAT razem', 'Brutto', 'Status płatności', 'Kategoria'];
    var rows = [], odd = 0, noNip = 0, sum = { n: 0, t: 0, g: 0 };
    list.forEach(function (v) {
      if (reg && v.type !== reg) return;
      var rt = rateOf(v), n = r2(v.net), t = r2(v.vat), c = { 23: ['', ''], 8: ['', ''], 5: ['', ''], 0: ['', ''] }, other = ['', ''];
      if (rt.r === null) { other = [num(n), num(t)]; odd++; } else c[rt.r] = [num(n), num(t)];
      if (!String(v.nip || '').replace(/\D/g, '')) noNip++;
      sum.n += n; sum.t += t; sum.g += r2(v.gross);
      rows.push([v.type === 'sprzedażowa' ? (prof === 'opt' ? 'Rejestr sprzedaży' : 'Sprzedaż') : (prof === 'opt' ? 'Rejestr zakupów' : 'Zakup'),
        v.id, v.issue, v.sale || v.issue, v.due, v.party, String(v.nip || '').replace(/[^0-9A-Za-z]/g, ''),
        c[23][0], c[23][1], c[8][0], c[8][1], c[5][0], c[5][1], c[0][0], other[0], other[1], String(rt.v).replace('.', ','), num(n), num(t), num(v.gross), v.st || '', v.cat || '']);
    });
    return { csv: [head].concat(rows).map(function (r) { return r.map(cell).join(';'); }).join('\r\n'), n: rows.length, odd: odd, noNip: noNip, sum: sum };
  }

  function visible(tb) {
    var L = INV(), out = [], seen = {};
    tb.querySelectorAll('tr').forEach(function (r) {
      if (r.hidden) return;
      var b = r.querySelector('[data-ie]'); if (!b || seen[b.dataset.ie]) return;
      seen[b.dataset.ie] = 1; var v = L[+b.dataset.ie]; if (v) out.push(v);
    });
    return out;
  }
  var isInv = function (tb) {
    if (!tb || !tb.closest('#iv') || !tb.querySelector('[data-ie]')) return false;
    var th = [].map.call(tb.querySelectorAll('th'), function (h) { return h.textContent.trim(); });
    return th.some(function (t) { return /^Numer/i.test(t); }) && th.some(function (t) { return /^Kontrahent/i.test(t); });
  };


  function dialog(btn, tb) {
    var all = visible(tb), L = all.filter(function (v) { return !v.draft; }), dr = all.length - L.length;
    var types = {}; L.forEach(function (v) { types[v.type] = 1; });
    open('<h3>Eksport faktur</h3><p style="color:var(--mut);margin:0">Faktury w widoku: ' + all.length + (dr ? ' (w tym ' + pl(dr, ['robocza', 'robocze', 'roboczych']) + ', ' + (dr === 1 ? 'która nie trafi' : 'które nie trafią') + ' do rejestrów VAT)' : '') + '.</p>' +
      '<div class="xf-opts" data-keep>' +
      '<label class="xf-o"><input type="radio" name="xfF" value="cur" checked><span><b>Tabela z widoku</b><small>Bieżący format: Word, PDF, Excel lub CSV, z kolumnami widocznymi na liście. Wybór pliku w następnym kroku.</small></span></label>' +
      '<label class="xf-o"><input type="radio" name="xfF" value="opt"><span><b>Comarch ERP Optima</b><small>Rejestr VAT w CSV, z podziałem na stawki 23, 8, 5 i 0%.</small></span></label>' +
      '<label class="xf-o"><input type="radio" name="xfF" value="sym"><span><b>Symfonia</b><small>Ewidencja VAT w CSV, z podziałem na stawki 23, 8, 5 i 0%.</small></span></label></div>' +
      '<div id="xfEx" hidden data-keep><div class="fg"><div><label for="xfR">Rejestr</label><select id="xfR"><option value="">Sprzedaży i zakupów</option>' +
      (types['sprzedażowa'] ? '<option value="sprzedażowa">Tylko sprzedaży</option>' : '') + (types['zakupowa'] ? '<option value="zakupowa">Tylko zakupów</option>' : '') + '</select></div>' +
      '<div><label for="xfE">Kodowanie znaków</label><select id="xfE"><option value="8">Standardowe (UTF-8)</option><option value="1250">Windows-1250 (starsze programy)</option></select></div></div>' +
      '<div class="xf-n">To rejestr VAT w układzie kolumn przygotowanym w The BOS, a nie oficjalny szablon importu producenta. Przy pierwszym imporcie przypisz kolumny w kreatorze importu swojego programu albo sprawdź plik na kopii bazy. ' +
      'Stawka VAT jest wyliczana z kwot faktury (VAT ÷ netto), dlatego 0% i „zw.” nie są rozróżniane. Jeśli polskie litery wyglądają źle, wybierz Windows-1250. Daty mają zapis RRRR-MM-DD.</div></div>' +
      '<div id="xfW" class="xf-w" aria-live="polite"></div>' +
      '<div class="row"><button class="btn" id="xfGo">Wybierz format pliku</button><button class="btn g" id="xfNo">Anuluj</button></div>');
    var q = function (s) { return document.querySelector('#sheetc ' + s) || document.querySelector(s); };
    var cur = function () { var r = document.querySelector('input[name=xfF]:checked'); return r ? r.value : 'cur'; };
    var sync = function () {
      var f = cur(), erp = f !== 'cur'; q('#xfEx').hidden = !erp; q('#xfGo').textContent = erp ? 'Pobierz plik' : 'Wybierz format pliku';
      var w = q('#xfW'); w.className = 'xf-w'; w.textContent = '';
      if (erp) {
        if (!L.length) { w.textContent = 'W widoku nie ma faktur zatwierdzonych (same robocze).'; w.className = 'xf-w bad'; return; }
        var p = build(L, f, q('#xfR').value), m = [];
        if (p.noNip) m.push(pl(p.noNip, ['faktura', 'faktury', 'faktur']) + ' bez NIP kontrahenta');
        if (p.odd) m.push(pl(p.odd, ['faktura', 'faktury', 'faktur']) + ' z niestandardową stawką VAT (trafi do kolumn „inna stawka”)');
        w.innerHTML = '<b>' + pl(p.n, ['dokument', 'dokumenty', 'dokumentów']) + '</b>, netto ' + fm(p.sum.n) + ' zł, VAT ' + fm(p.sum.t) + ' zł, brutto ' + fm(p.sum.g) + ' zł.' + (m.length ? '<br>Uwaga: ' + esc2(m.join('; ')) + '.' : '');
        if (m.length) w.className = 'xf-w bad';
      }
    };
    document.querySelectorAll('input[name=xfF]').forEach(function (r) { r.onchange = sync; });
    q('#xfR').onchange = sync;
    q('#xfNo').onclick = close;
    q('#xfGo').onclick = function () {
      var f = cur();
      if (f === 'cur') { close(); btn.dataset.xk = '1'; btn.click(); delete btn.dataset.xk; return; }
      if (typeof window.bosCanExport === 'function' && !window.bosCanExport()) { try { toast('Brak uprawnienia do eksportu danych'); window.bosK.audit('Eksport', 'Odmowa eksportu', 'Faktury (' + (f === 'opt' ? 'Optima' : 'Symfonia') + ')'); } catch (e) { } return; }
      var reg = q('#xfR').value, p = build(L, f, reg);
      if (!p.n) { toast('Brak faktur do eksportu'); return; }
      var d = new Date().toISOString().slice(0, 10), nm = (f === 'opt' ? 'faktury-optima-' : 'faktury-symfonia-') + d + '.csv';
      save(nm, p.csv, q('#xfE').value === '1250' ? '1250' : '8');
      try { window.bosK.audit('Eksport', 'Eksport faktur (' + (f === 'opt' ? 'Optima' : 'Symfonia') + ')', ile(p.n,'dok')); } catch (e) { }
      toast('Pobrano ' + nm + ' (' + p.n + ')'); close();
    };
    sync();
  }

  /* przechwytujemy „Eksport tabeli” tylko dla listy faktur; reszta tabel działa po staremu */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-xp]');
    if (!b || b.dataset.xk) return;
    var ch = b.parentElement && b.parentElement.nextElementSibling, tb = b._tbl || (ch && ch.querySelector('table.tb'));
    if (!isInv(tb)) return;
    e.stopPropagation(); e.preventDefault(); dialog(b, tb);
  }, true);

  window.bosAccExport = { build: build, rateOf: rateOf, bytes1250: bytes1250 };
})();
