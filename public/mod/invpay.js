/* UWAGA: przyciski w tym oknie nie mogą zaczynać się od „Usuń” (heurystyka rxsheet w bos.html zamieniłaby okno w podgląd tylko do odczytu).
   Wpłaty częściowe w Faktury (sprzedażowe i zakupowe): przycisk „Wpłata” (kwota, data, sposób),
   historia wpłat z możliwością usunięcia i cofnięcia oznaczenia „opłacona”.
   Dane: v.part = [{d, amt, note}] (to samo pole co w Windykacji), v.st === 'opłacona' po pełnej wpłacie.
   Nic nie jest wysyłane na zewnątrz. */
(function () {
  'use strict';
  var K = window.bosK;
  var r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };
  var zl = function (x) { return (+x || 0).toLocaleString('pl-PL', {useGrouping:'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł'; };
  var paid = function (v) { return r2((v.part || []).reduce(function (s, x) { return s + (+x.amt || 0); }, 0)); };
  var rem = function (v) { return Math.max(0, r2((+v.gross || 0) - paid(v))); };
  var METHODS = ['Przelew', 'Gotówka', 'Karta', 'Kompensata', 'Inny sposób'];

  function eligible(v) { return v && (v.type === 'sprzedażowa' || v.type === 'zakupowa') && !v.draft && !(+v.gross < 0); }
  function refresh() { try { if (S.panel === 'pay') payments(); else if (typeof invoices === 'function') invoices(); } catch (e) { console.error('wpłaty', e); } }

  function dialog(i) {
    var L = INV(), v = L[i];
    if (!eligible(v)) return;
    var P = v.part || [], full = v.st === 'opłacona', pd = paid(v), r = rem(v);
    var hist = P.length
      ? '<div style="margin:10px 0"><b>Dotychczasowe wpłaty</b>' + P.map(function (x, k) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:6px 0"><span>' + K.date(x.d) + ': <b>' + zl(x.amt) + '</b>' + (x.note ? ' · ' + esc(x.note) : '') + '</span><button type="button" class="btn g sm" data-rmp="' + k + '" aria-label="Cofnij wpłatę z ' + esc(K.date(x.d)) + '">Cofnij</button></div>';
      }).join('') + '</div>'
      : '';
    var info = '<div class="bos-note" style="font-size:13px">' + (v.type === 'zakupowa' ? 'Sprzedawca' : 'Nabywca') + ': <b>' + esc(v.party || '—') + '</b>. Brutto: <b>' + zl(v.gross) + '</b>' +
      (pd > 0 ? ', wpłacono: <b>' + zl(pd) + '</b>' : '') + (full ? '. Faktura jest oznaczona jako <b>opłacona</b>' + (v.pd ? ' (' + K.date(v.pd) + ')' : '') + '.' : ', do opłacenia: <b>' + zl(r) + '</b>.') + '</div>';
    var form = full
      ? (P.length ? '' : '<div class="row" style="margin-top:12px"><button class="btn g" id="pyUn" type="button">Cofnij oznaczenie jako opłacona</button></div>')
      : '<div class="fg"><div><label for="pyA">Kwota wpłaty (zł)</label><input id="pyA" type="number" step="0.01" min="0.01" inputmode="decimal" value="' + r + '"></div>' +
      '<div><label for="pyD">Data wpłaty</label><input id="pyD" type="date" value="' + TODAY + '"></div>' +
      '<div><label for="pyM">Sposób</label><select id="pyM">' + METHODS.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="pyN">Notatka (opcjonalnie)</label><input id="pyN" type="text" maxlength="80" placeholder="np. zaliczka, rata 1 z 2"></div></div>' +
      '<div id="pyH" class="bos-note" style="font-size:13px;margin-top:8px" aria-live="polite"></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn" id="pyOk" type="button">Zapisz wpłatę</button><button class="btn g" id="pyAll" type="button">Cała kwota (' + zl(r) + ')</button><button class="btn g" id="pyX" type="button">Zamknij</button></div>';
    open('<h3>Wpłata do faktury ' + esc(v.id) + '</h3>' + info + hist + form + (full ? '<div class="row" style="margin-top:12px"><button class="btn g" id="pyX" type="button">Zamknij</button></div>' : ''));

    var X = K.el('pyX'); if (X) X.onclick = close;
    var un = K.el('pyUn');
    if (un) un.onclick = function () {
      try { payPost(v, true); } catch (e) {}
      v.st = 'zatwierdzona'; delete v.pd; delete v.over;
      K.audit('Faktury', 'Cofnięto oznaczenie opłaty', v.id); save(); close(); toast('Faktura znów jest do opłacenia'); refresh();
    };
    [].forEach.call(document.querySelectorAll('#sheetc [data-rmp]'), function (b) {
      b.onclick = function () {
        var k = +b.dataset.rmp, x = (v.part || [])[k]; if (!x) return;
        var wasFull = v.st === 'opłacona';
        v.part.splice(k, 1);
        if (wasFull) { try { payPost(v, true); } catch (e) {} v.st = 'zatwierdzona'; delete v.pd; delete v.over; }
        K.audit('Faktury', 'Cofnięto wpłatę', v.id + ': ' + zl(x.amt)); save(); close(); toast('Cofnięto wpłatę'); refresh();
      };
    });
    var A = K.el('pyA');
    if (A) {
      var hint = function () {
        var a = r2(A.value), H = K.el('pyH'); if (!H) return;
        if (!(a > 0)) { H.textContent = 'Wpisz kwotę większą od zera.'; return; }
        if (a >= r - 0.004) H.textContent = a > r + 0.004 ? 'Kwota jest większa niż do opłacenia. Faktura zostanie zamknięta, a nadwyżka ' + zl(a - r) + ' zapisana jako nadpłata.' : 'Ta wpłata zamknie fakturę jako opłaconą.';
        else H.textContent = 'Po tej wpłacie zostanie do opłacenia ' + zl(r - a) + '. Faktura będzie miała status „Częściowo opłacona”.';
      };
      A.oninput = hint; hint();
      var save1 = function (a) {
        var d = K.el('pyD').value || TODAY, m = K.el('pyM').value, n = K.el('pyN').value.trim();
        if (!(a > 0)) { toast('Wpisz kwotę wpłaty'); return; }
        if (!window.bosCollect || !window.bosCollect.applyPay) { toast('Moduł wpłat jest niedostępny'); return; }
        window.bosCollect.applyPay(v, a, d, m + (n ? ': ' + n : ''));
        K.audit('Faktury', 'Wpłata do faktury', v.id + ': ' + zl(Math.min(a, r)));
        save(); close();
        toast(v.st === 'opłacona' ? 'Faktura opłacona' : 'Zapisano wpłatę częściową, zostało ' + zl(rem(v))); refresh();
      };
      K.el('pyOk').onclick = function () { save1(r2(A.value)); };
      K.el('pyAll').onclick = function () { save1(r); };
    }
  }

  /* przyciski w liście Faktur */
  if (typeof fak === 'function') {
    var o = fak;
    fak = function () {
      o();
      try {
        var L = INV();
        [].forEach.call(document.querySelectorAll('#iv [data-ie]'), function (b) {
          var i = +b.dataset.ie, v = L[i];
          if (!eligible(v) || b.parentElement.querySelector('[data-pyi]')) return;
          if (v.st === 'opłacona' && !(v.part || []).length) return;
          var anchor = b.parentElement.querySelector('[data-xr]') || b;
          anchor.insertAdjacentHTML('afterend', ' <button class="btn g sm" data-pyi="' + i + '">' + (v.st === 'opłacona' ? 'Wpłaty' : 'Wpłata') + '</button>');
        });
      } catch (e) { console.error('wpłaty', e); }
    };
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pyi]'); if (!b) return;
    e.preventDefault(); dialog(+b.dataset.pyi);
  });
  window.bosInvPay = { dialog: dialog, paid: paid, rem: rem };
})();
