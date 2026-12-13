/* Hamulec prób logowania (partia 5): po 5 błędnych hasłach z rzędu logowanie do konta aplikacji lub do organizacji
   (kodem pracodawcy) blokuje się na 30 s, a każda kolejna pomyłka podwaja czas (do 15 min).
   Licznik jest zapisany na tym urządzeniu (localStorage, klucz bos_lk) i znika po udanym logowaniu lub po 24 h.
   UWAGA: to hamulec w interfejsie. Nie chroni przed kimś, kto ma dostęp do pamięci przeglądarki (może ją odczytać wprost),
   dlatego dane w chmurze chroni konto Microsoft z MFA, a urządzenie blokada ekranu. */
(function () {
  'use strict';
  var K = window.bosK; if (!K || window.bosLockout) return;
  var KEY = 'bos_lk', FREE = 5;
  function load() { try { var m = JSON.parse(K.get(KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }
  function store(m) {
    var now = Date.now(), k; for (k in m) if (!m[k] || now - (m[k].t || 0) > 86400000) delete m[k];
    K.set(KEY, JSON.stringify(m));
  }
  function key(kind, login) { return kind + ':' + String(login || '').trim().toLowerCase(); }
  function left(k) { var e = load()[k]; return e && e.until > Date.now() ? Math.ceil((e.until - Date.now()) / 1000) : 0; }
  function fail(k) {
    var m = load(), e = m[k] || { n: 0, until: 0, t: 0 };
    e.n++; e.t = Date.now();
    if (e.n >= FREE) e.until = Date.now() + Math.min(900, 30 * Math.pow(2, e.n - FREE)) * 1000;
    m[k] = e; store(m);
  }
  function ok(k) { var m = load(); if (m[k]) { delete m[k]; store(m); } }
  function msg(s) { return 'Zbyt wiele błędnych prób. Spróbuj za ' + (s >= 60 ? Math.ceil(s / 60) + ' min' : s + ' s') + '.'; }

  var curKey = '';                                  /* klucz ostatnio próbowanego logowania do konta */
  /* logowanie do konta aplikacji: blokada przed próbą (faza przechwytywania), liczenie porażek po komunikacie o błędzie */
  function guard(e) {
    var t = e.target, isBtn = t && t.closest && t.closest('#lo'), isEnter = e.type === 'keydown' && e.key === 'Enter' && t && t.id === 'lp';
    if (!(isBtn || isEnter) || !document.getElementById('ll')) return;
    curKey = key('acc', document.getElementById('ll').value);
    var s = left(curKey);
    if (s) { e.stopImmediatePropagation(); e.preventDefault(); toast(msg(s)); }
  }
  document.addEventListener('click', guard, true);
  document.addEventListener('keydown', guard, true);
  /* komunikat błędu pojawia się w #toast (toast to const, więc nie da się go opakować): licz porażki z jego treści */
  (function watchToast() {
    var t = document.getElementById('toast'); if (!t) { setTimeout(watchToast, 300); return; }
    new MutationObserver(function () {
      if (t.textContent === 'Nieprawidłowy login lub hasło' && curKey) {
        fail(curKey); var s = left(curKey); if (s) t.textContent = msg(s);
      }
    }).observe(t, { childList: true, characterData: true, subtree: true });
  })();
  (function hookAfter() {
    if (typeof afterLogin !== 'function') { setTimeout(hookAfter, 300); return; }
    var o = afterLogin;
    afterLogin = function (a) { try { ok(key('acc', a && (a.login || a.name))); } catch (e) { } return o.apply(this, arguments); };
  })();
  /* logowanie do organizacji kodem pracodawcy */
  (function hookOrg() {
    if (typeof chkOrgLogin !== 'function') { setTimeout(hookOrg, 300); return; }
    var o = chkOrgLogin;
    chkOrgLogin = async function (x, login, pass) {
      var k = key('org', login), s = left(k);
      if (s) return { e: msg(s) };
      var r = await o.apply(this, arguments);
      if (r && r.p) ok(k); else if (r && r.e && /hasło|login/i.test(r.e) && !/nie ustawił/i.test(r.e)) { fail(k); var s2 = left(k); if (s2) return { e: msg(s2) }; }
      return r;
    };
  })();
  window.bosLockout = { left: left, key: key };
})();
