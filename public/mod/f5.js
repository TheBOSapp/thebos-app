/* F5: po odświeżeniu strony wracasz tam, gdzie skończyłeś (ta sama karta przeglądarki).
   Stan leży w sessionStorage, więc znika z zamknięciem karty i po wylogowaniu: bez cichego "Kontynuuj". */
(function () {
  'use strict';
  var KEY = 'bos_f5', first = true;
  function rd() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return null; } }
  function wr(o) { try { if (o) sessionStorage.setItem(KEY, JSON.stringify(o)); else sessionStorage.removeItem(KEY); } catch (e) {} }
  function snap() {
    var o = { mode: S.mode, acct: S.acct || null, bid: S.id || null, uid: S.uid || null, role: S.role, panel: S.panel, ctx: S.ctx || null };
    try { o.pv = { p: PV.p, tab: PV.tab }; o.v6 = !!v6.open; } catch (e) {}
    try { o.wh = { f: WV.f, v: WV.v, open: !!wvOpen }; } catch (e) {}
    return o;
  }
  function apply(o) {
    try { if (o.pv) { PV.p = o.pv.p; PV.tab = o.pv.tab; } if (typeof o.v6 === 'boolean') v6.open = o.v6; } catch (e) {}
    try { if (o.wh) { WV.f = o.wh.f; WV.v = o.wh.v; wvOpen = o.wh.open; WV.sel = o.wh.f || null; } } catch (e) {}
    if (o.ctx) S.ctx = o.ctx;
  }
  function restore(o) {
    try {
      if (o.mode === 'own' && o.acct) {
        var a = ACC.get().list.find(function (x) { return x.id === o.acct; });
        var m = a && (a.memb || []).find(function (x) { return x.bid === o.bid; });
        if (!a || !m) return false;
        v8open(a, m);
        if (o.role) S.role = o.role;
        if (o.uid) S.uid = o.uid;
      } else if (o.mode === 'demo') {
        var st = store.get();
        if (!st || !st.biz) return false;
        S = Object.assign(S, st);
      } else return false;
      if (o.panel && allowed().indexOf(o.panel) >= 0) S.panel = o.panel;
      apply(o);
      save();
      openApp();
      return true;
    } catch (e) { console.error('f5', e); return false; }
  }
  var r0 = renderApp;
  renderApp = function () {
    r0.apply(this, arguments);
    try { var app = document.getElementById('app'); if (S && !S.setup && S.biz && S.role && app && !app.hidden) wr(snap()); } catch (e) {}
  };
  var s0 = startScreen;
  startScreen = function () {
    if (first) { first = false; var o = rd(); if (o && restore(o)) return; }
    wr(null);
    return s0.apply(this, arguments);
  };
  ['homeScr', 'firmsScr'].forEach(function (n) {
    var f = window[n]; if (typeof f !== 'function') return;
    window[n] = function () { wr(null); return f.apply(this, arguments); };
  });
  function flush() { try { var app = document.getElementById('app'); if (S && !S.setup && S.biz && S.role && app && !app.hidden) wr(snap()); } catch (e) {} }
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  window.bosF5 = { clear: function () { wr(null); }, peek: rd };
  /* przywracamy tylko stan zastany przy wczytaniu; bez niego pierwsze przejście na ekran startowy ma pokazać ten ekran */
  if (rd()) { var sp = document.getElementById('splash'); if (sp) sp.click(); } else first = false;
})();
