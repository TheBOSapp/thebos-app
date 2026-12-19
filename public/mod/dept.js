/* Analizy i strategia działu: osobno dla każdego działu (podsfery menu: HR, Finance, IT, Production…).
   - bosDeptOf(x): moduł lub stare „d” celu → klucz działu (d_<nazwa>), a gdy moduł nie leży w żadnym dziale, zostaje jak był,
   - bosDeptMods(klucz): moduły działu (do sprawdzenia uprawnień), bosDeptName(klucz): nazwa działu,
   - SMD[klucz]: symulacje działu (z istniejących symulacji modułów + nowe dla R&D, Production, After Sales, IT, Intelligence),
   - każdy moduł w dziale dostaje menu „Analizy działu” (także te, które nie miały go dotąd).
   Rdzeń (bos.html: dpx, stOk, stEd) korzysta z tych funkcji, a bez tego pliku działa po staremu. */
(function () {
  var slug = function (n) { return String(n || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); };
  var Z = function (n) { return Math.round(n).toLocaleString('pl-PL') + ' zł'; };
  var P = function (n) { return n.toFixed(1).replace('.', ',') + '%'; };
  var N = function (n, d) { return (+n).toFixed(d || 0).replace('.', ','); };

  /* z których symulacji modułów składa się dział */
  var FROM = { finance: ['fin', 'inv', 'ivt', 'ivr', 'pay'], purchasing: ['buy'], hr: ['hr', 'lrn'], legal: ['leg'], marketing: ['mkt'], sprzedaz: ['sal', 'crm'], fulfilment: ['wh'], operacje: ['prc'], admin_management: ['org'] };

  /* nowe symulacje dla działów, które ich nie miały: [tytuł, [[klucz, etykieta, min, max, krok, domyślna]], v => [[nazwa, wartość, uwaga?]]] */
  var NEW = {
    r_d: [['Projekt badawczo-rozwojowy', [['p', 'Koszt prototypu (tys. zł)', 5, 500, 5, 40], ['n', 'Liczba prototypów', 1, 20, 1, 3], ['s', 'Szansa wdrożenia (%)', 5, 100, 5, 40], ['r', 'Przychód po wdrożeniu (tys. zł)', 50, 5000, 50, 800]],
      function (v) { var c = v.p * v.n, e = v.s / 100 * v.r; return [['Koszt prac', Z(c * 1000)], ['Oczekiwany przychód', Z(e * 1000)], ['Oczekiwany zwrot', c ? P((e - c) / c * 100) : '—'], ['Szansa, od której się opłaca', v.r ? P(c / v.r * 100) : '—']]; }]],
    production: [['Wydajność produkcji', [['z', 'Zmiany na dobę', 1, 3, 1, 1], ['h', 'Godziny na zmianę', 4, 12, 1, 8], ['w', 'Wydajność (jednostek na godzinę)', 1, 200, 1, 20], ['d', 'Dni robocze w miesiącu', 15, 26, 1, 21], ['o', 'Odpady i braki (%)', 0, 30, 1, 5], ['c', 'Koszt jednostki (zł)', 1, 2000, 1, 120]],
      function (v) { var all = v.z * v.h * v.w * v.d, ok = all * (1 - v.o / 100); return [['Produkcja miesięcznie', N(ok) + ' szt.'], ['Produkcja rocznie', N(ok * 12) + ' szt.'], ['Braki miesięcznie', N(all - ok) + ' szt.'], ['Koszt braków miesięcznie', Z((all - ok) * v.c)]]; }]],
    after_sales: [['Reklamacje i gwarancje', [['n', 'Zgłoszeń miesięcznie', 1, 500, 1, 20], ['k', 'Średni koszt obsługi (zł)', 50, 20000, 50, 900], ['u', 'Uznane reklamacje (%)', 5, 100, 5, 60], ['r', 'Spadek zgłoszeń po poprawie jakości (%)', 0, 80, 5, 20]],
      function (v) { var m = v.n * v.k * v.u / 100, a = m * (1 - v.r / 100); return [['Koszt miesięcznie', Z(m)], ['Po poprawie jakości', Z(a)], ['Oszczędność rocznie', Z((m - a) * 12)]]; }]],
    it: [['Zgłoszenia IT i przestoje', [['n', 'Zgłoszeń miesięcznie', 5, 500, 5, 40], ['m', 'Średni czas rozwiązania (min)', 5, 480, 5, 45], ['k', 'Osób dotkniętych jednym zgłoszeniem', 1, 50, 1, 1], ['c', 'Koszt godziny pracownika (zł)', 30, 300, 5, 80], ['r', 'Skrócenie czasu naprawy (%)', 0, 80, 5, 25]],
      function (v) { var h = v.n * v.m / 60 * v.k, c = h * v.c, a = c * (1 - v.r / 100); return [['Godziny przestojów miesięcznie', N(h, 1)], ['Koszt przestojów miesięcznie', Z(c)], ['Po skróceniu czasu naprawy', Z(a)], ['Oszczędność rocznie', Z((c - a) * 12)]]; }]],
    intelligence: [['Automatyzacja raportów', [['r', 'Raportów miesięcznie', 1, 100, 1, 12], ['h', 'Godzin na raport', 1, 40, 1, 6], ['a', 'Zautomatyzowane (%)', 0, 100, 5, 50], ['c', 'Koszt godziny (zł)', 30, 300, 5, 90]],
      function (v) { var h = v.r * v.h * v.a / 100; return [['Godziny zaoszczędzone miesięcznie', N(h, 1)], ['Godziny rocznie', N(h * 12)], ['Wartość oszczędności rocznie', Z(h * 12 * v.c)]]; }]]
  };

  var cache = null, cacheAt = 0;
  function map() {
    var now = Date.now(); if (cache && now - cacheAt < 80) return cache;
    var M = { mod: {}, name: {}, mods: {} };
    try {
      mnMods().forEach(function (m) {
        if (!m.path || m.path.length !== 2) return;       /* sfera > dział; głębsze i płaskie ścieżki nie mają działu */
        var k = 'd_' + slug(m.path[1]); M.mod[m.p] = k; M.name[k] = m.path[1]; (M.mods[k] = M.mods[k] || []).push(m.p);
      });
    } catch (e) { }
    cache = M; cacheAt = now; return M;
  }
  function ensure(k, name) {
    if (typeof SMD === 'undefined' || SMD[k]) return;
    var sg = k.slice(2), L = [];
    (FROM[sg] || (NEW[sg] ? [] : ['prc'])).forEach(function (p) { if (SMD[p]) L = L.concat(SMD[p]); });
    if (NEW[sg]) L = L.concat(NEW[sg]);
    SMD[k] = L;
  }
  window.bosDeptOf = function (x) {
    var M = map();
    if (M.name[x]) { ensure(x); return x; }
    var k = M.mod[x]; if (!k) return x;
    ensure(k); return k;
  };
  window.bosDeptMods = function (k) { var M = map(); return M.mods[k] || null; };
  window.bosDeptName = function (k) { return map().name[k] || ''; };

  /* moduły bez własnego wywołania dpx (np. urlopy, rekrutacja, zgłoszenia IT, Produkcja) też dostają analizy działu */
  var tm = 0;
  function sweep() {
    try {
      if (S.setup || !S.biz || typeof dpx !== 'function') return;
      /* rozszerzenie na moduły bez własnych analiz: tylko dla ról zarządczych (finanse / administracja), nie w trybie prostym */
      if (document.body.classList.contains('bos-simple')) return;
      var al = typeof allowed === 'function' ? allowed() : []; if (al.indexOf('fin') < 0 && al.indexOf('org') < 0) return;
      var v = document.getElementById('view'); if (!v || v.querySelector('[data-dx]') || v.querySelector('.sfv')) return;
      var k = window.bosDeptOf(S.panel); if (!window.bosDeptMods(k)) return;
      if (document.querySelector('.ap-dxm[data-panel="' + S.panel + '"]')) return;
      dpx(S.panel);
    } catch (e) { if (window.console) console.warn('dept', e); }
  }
  var ob = new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; sweep(); }, 90); });
  /* zaraz po przerysowaniu panelu (bez mignięcia starej treści, gdy analiza działu jest otwarta) */
  var ra = window.renderApp;
  if (typeof ra === 'function') window.renderApp = renderApp = function () { var r = ra.apply(this, arguments); sweep(); return r; };
  var start = function () { ob.observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
