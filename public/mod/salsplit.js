/* Sprzedaż i CRM jako DWA osobne moduły (punkt 7 specyfikacji).
   Rdzeń (bos.html) ma już osobne `salp()` (lejek i szanse) i `crmp()` (klienci); tutaj tylko to, co dotyczy menu zapisanego
   przed rozdzieleniem: pozycja „Sprzedaż” jest dokładana tuż przed „CRM”, jeśli jej tam nie ma. Uprawnienia przenosi migracja
   `bosLogic.migrate` (krok 4: kto miał `crm`, dostaje `sal`; potem ustawia się je osobno). */
(function () {
  'use strict';
  if (typeof PANELS === 'undefined' || typeof mnDef !== 'function') return;
  var od = mnDef;
  mnDef = function () {
    var t = od.apply(this, arguments);
    try {
      var has = function (a, id) { return a.some(function (n) { return n.k === 'p' ? n.p === id : has(n.c || [], id); }); };
      var put = function (a) {
        for (var i = 0; i < a.length; i++) {
          var n = a[i];
          if (n.k === 'p' && n.p === 'crm') { a.splice(i, 0, { id: 'p_sal', k: 'p', p: 'sal', n: 'Sprzedaż' }); return true; }
          if (n.c && put(n.c)) return true;
        }
        return false;
      };
      if (!has(t, 'sal')) put(t);
    } catch (e) {}
    return t;
  };
})();
