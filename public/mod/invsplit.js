/* Faktury, Towary i statystyki, Należności jako TRZY OSOBNE moduły (zgłoszenie IT-004).
   Widoki są te same co wcześniej (invoices() z IT2), tylko każdy ma własną pozycję w menu, własne uprawnienia i ścieżkę.
   Panele: inv = Faktury, ivt = Towary i statystyki, ivr = Należności. Wiersz z zakładkami (data-it) jest usuwany. */
(function () {
  'use strict';
  var K = window.bosK;
  if (!K || typeof invoices !== 'function' || typeof PANELS === 'undefined') return;
  var SPLIT = [['ivt', 'Towary i statystyki', 'Towary', 'towary statystyki pozycje faktur produkty usługi sprzedaż zakup ranking'],
               ['ivr', 'Należności', 'Należności', 'należności windykacja nieopłacone faktury sprzedażowe wpłaty klientów przeterminowane']];
  var roles = Object.keys(ROLES).filter(function (r) { return Array.isArray(ROLES[r]) && ROLES[r].indexOf('inv') >= 0; })
    .concat(['Administrator', 'Prezes', 'Dyrektor finansowy', 'Księgowy']);

  function tabsRow() {
    var v = document.getElementById('view'); if (!v) return;
    [].slice.call(v.querySelectorAll(':scope>.row')).forEach(function (r) { if (r.querySelector('[data-it]')) r.remove(); });
  }
  function make(id, mode) {
    return function (v) {
      IT2 = mode; invoices(); tabsRow();
    };
  }

  SPLIT.forEach(function (x) {
    K.panel(x[0], x[1], roles, make(x[0], x[2]));
    /* pozycja w liście modułów: zaraz po Fakturach */
    var i = PANELS.findIndex(function (p) { return p[0] === x[0]; }), j = PANELS.findIndex(function (p) { return p[0] === 'inv'; });
    if (i >= 0 && j >= 0 && i !== j + 1 + SPLIT.indexOf(x)) { var it = PANELS.splice(i, 1)[0]; PANELS.splice(j + 1 + SPLIT.indexOf(x), 0, it); }
    try { NVPATH[x[0]] = NVPATH.inv; } catch (e) {}
    try { mnMK[x[0]] = x[3]; } catch (e) {}
    try { v5tips[x[0]] = x[0] === 'ivt' ? 'Towary i statystyki: co i za ile kupujesz i sprzedajesz, na podstawie pozycji faktur.' : 'Należności: faktury sprzedażowe do opłacenia. Wpłaty zaznaczysz przyciskiem „Wpłata”, a ponaglenie przygotujesz z poziomu faktury.'; } catch (e) {}
  });

  /* Faktury: zawsze sama lista faktur (bez przełącznika zakładek) */
  var oi = invoices;
  invoices = function () {
    if (S.panel === 'inv') IT2 = 'Faktury';
    var r = oi.apply(this, arguments);
    if (S.panel === 'inv') tabsRow();
    return r;
  };

  /* menu: zaraz po „Faktury” w tej samej grupie */
  if (typeof mnDef === 'function') {
    var od = mnDef;
    mnDef = function () {
      var t = od.apply(this, arguments);
      try {
        var put = function (a) {
          for (var i = 0; i < a.length; i++) {
            var n = a[i];
            if (n.k === 'p' && n.p === 'inv') {
              var add = SPLIT.filter(function (x) { return !has(t, x[0]); }).map(function (x) { return { id: 'p_' + x[0], k: 'p', p: x[0], n: x[1] }; });
              if (add.length) a.splice.apply(a, [i + 1, 0].concat(add));
              return true;
            }
            if (n.c && put(n.c)) return true;
          }
          return false;
        };
        var has = function (a, id) { return a.some(function (n) { return n.k === 'p' ? n.p === id : has(n.c || [], id); }); };
        put(t);
      } catch (e) {}
      return t;
    };
  }
})();
