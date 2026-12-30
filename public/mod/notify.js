/* Powiadomienia systemowe (telefon i komputer), partia 5.
   Źródłem jest istniejący dzwonek (v15alerts): zadania z terminem, zaległe faktury, płatności, magazyn, zakupy, umowy, wiadomości.
   Działają lokalnie, gdy aplikacja jest otwarta (także w tle w zainstalowanej aplikacji lub w innej karcie).
   Gdy aplikacja jest zamknięta, powiadomienia NIE przyjdą: to wymaga serwera push, którego aplikacja nie ma.
   Ustawienia są zapisane na tym urządzeniu (zgoda przeglądarki też jest per urządzenie).
   Dodatkowo: licznik na ikonie zainstalowanej aplikacji (Badging API), jeśli przeglądarka go obsługuje. */
(function () {
  'use strict';
  var K = window.bosK; if (!K || window.bosNotify) return;
  var CFG = 'bos_ntf_cfg', SENT = 'bos_ntf_sent';
  var timer = 0, started = false;

  function cfg() {
    try { var c = JSON.parse(K.get(CFG) || 'null'); if (c && typeof c === 'object') return { on: !!c.on, urgent: !!c.urgent, quiet: c.quiet !== false }; } catch (e) { }
    return { on: false, urgent: false, quiet: true };
  }
  function saveCfg(c) { K.set(CFG, JSON.stringify(c)); }
  function sent() { try { var m = JSON.parse(K.get(SENT) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }
  function saveSent(m) {
    var ks = Object.keys(m); if (ks.length > 400) ks.sort(function (a, b) { return String(m[a]).localeCompare(String(m[b])); }).slice(0, ks.length - 300).forEach(function (k) { delete m[k]; });
    K.set(SENT, JSON.stringify(m));
  }
  function supported() { return typeof Notification !== 'undefined'; }
  function perm() { return supported() ? Notification.permission : 'unsupported'; }
  function quietNow() { var h = new Date().getHours(); return h >= 22 || h < 7; }
  function who() { return (S.uid || S.role || 'x') + '|' + (S.id || ''); }
  function today() { return typeof TODAY !== 'undefined' ? TODAY : new Date().toISOString().slice(0, 10); }
  function icon() { try { return new URL('icons/icon-192.png', location.href).href; } catch (e) { return ''; } }

  /* pokaż jedno powiadomienie: przez Service Worker (działa na Androidzie), a gdy go nie ma, przez Notification */
  function show(title, body, tag, panel) {
    var opt = { body: body, tag: tag, icon: icon(), badge: icon(), data: { p: panel || '' }, renotify: false };
    var go = function () {
      try {
        var n = new Notification(title, opt);
        n.onclick = function () {
          try { window.focus(); if (panel && typeof S !== 'undefined') { S.panel = panel; save(); close(); renderApp(); } n.close(); } catch (e) { }
        };
      } catch (e) { }
    };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then(function (reg) {
          if (reg && reg.showNotification) reg.showNotification(title, opt).catch(go); else go();
        }).catch(go);
        return;
      }
    } catch (e) { }
    go();
  }

  function alerts() {
    try { return v15alerts(false); } catch (e) { return []; }
  }
  /* Liczba przy ikonie zainstalowanej aplikacji. Tylko dla prawdziwej firmy: demo jej nie dotyka (przykładowe alerty nie mogą
     trafić na ikonę), a ekran startowy bez wczytanej firmy zostawia ostatnią wartość zamiast zerować. */
  var lastBadge = -1;
  function badge() {
    try {
      if (!navigator.setAppBadge || typeof S === 'undefined' || !S.biz || S.mode === 'demo' || S.setup) return;
      var n = alerts().length;
      if (n === lastBadge) return;
      lastBadge = n;
      if (n) navigator.setAppBadge(n).catch(function () { lastBadge = -1; }); else navigator.clearAppBadge().catch(function () { lastBadge = -1; });
    } catch (e) { }
  }
  /* co faktycznie zobaczy użytkownik przy ikonie (iPhone: liczba po zgodzie na powiadomienia; Android: tylko kropka) */
  function iconNote() {
    var ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), droid = /Android/.test(ua);
    var inst = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    if (droid) return 'Android nie pokazuje liczby przy ikonie aplikacji internetowej, tylko kropkę, gdy przyjdzie powiadomienie. Liczba jest widoczna w dzwonku.';
    if (!navigator.setAppBadge) return 'Ta przeglądarka nie pokazuje liczby przy ikonie aplikacji. Liczba jest widoczna w dzwonku.';
    if (!inst) return 'Liczba przy ikonie pojawi się po zainstalowaniu aplikacji na ekranie głównym.';
    if (ios && perm() !== 'granted') return 'Na iPhonie liczba przy ikonie pojawi się dopiero po zgodzie na powiadomienia (przycisk powyżej).';
    return 'Liczba przy ikonie aplikacji: ' + (lastBadge > 0 ? lastBadge : 'brak nowych') + '. Odświeża się, gdy aplikacja jest otwarta lub działa w tle.';
  }

  function tick(force) {
    badge();
    var c = cfg();
    if (!c.on || perm() !== 'granted' || typeof S === 'undefined' || S.setup || !S.biz) return 0;
    if (!force && c.quiet && quietNow()) return 0;
    var A = alerts().filter(function (a) { return !c.urgent || a.lv > 1; });
    var m = sent(), key = who() + '|' + today(), fresh = A.filter(function (a) { return !m[key + '|' + a.k]; });
    if (!fresh.length) return 0;
    fresh.forEach(function (a) { m[key + '|' + a.k] = today(); });
    saveSent(m);
    var top = fresh.slice(0, 3);
    top.forEach(function (a) { show(a.l, a.t, 'bos-' + a.k, a.p); });
    if (fresh.length > 3) show('The BOS', 'Jeszcze ' + (fresh.length - 3) + ' powiadomień w dzwonku.', 'bos-more', '');
    return fresh.length;
  }

  function start() {
    if (started) return; started = true;
    clearInterval(timer); timer = setInterval(function () { tick(false); }, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(false); });
    addEventListener('online', function () { tick(false); });
    setTimeout(function () { tick(false); }, 8000);
  }

  /* włączenie: prośba o zgodę, oznacz obecne alerty jako już pokazane i wyślij jedno powitalne powiadomienie */
  function enable(cb) {
    if (!supported()) { cb('unsupported'); return; }
    var fired = false;
    var done = function (p) {
      if (fired) return; fired = true;
      if (p !== 'granted') { cb(p); return; }
      var c = cfg(); c.on = true; saveCfg(c);
      var A = alerts(), m = sent(), key = who() + '|' + today(); A.forEach(function (a) { m[key + '|' + a.k] = today(); }); saveSent(m);
      show('Powiadomienia włączone', A.length ? 'Masz ' + A.length + ' aktywnych powiadomień. Nowe pojawią się tutaj.' : 'Nowe terminy i alerty pojawią się tutaj.', 'bos-on', '');
      try { K.audit('Zmiana', 'Włączono powiadomienia systemowe', 'to urządzenie'); } catch (e) { }
      lastBadge = -1; badge();
      cb('granted');
    };
    try {
      var r = Notification.requestPermission(function (p) { done(p); });
      if (r && r.then) r.then(done);
    } catch (e) { cb('error'); }
  }
  function disable() { var c = cfg(); c.on = false; saveCfg(c); try { K.audit('Zmiana', 'Wyłączono powiadomienia systemowe', 'to urządzenie'); } catch (e) { } }

  /* ustawienia powiadomień, pokazywane w Ustawieniach (mod/settings.js) */
  function row() {
    var c = cfg(), p = perm(), h;
    if (p === 'unsupported') h = '<div class="dis" data-keep style="color:var(--mut)">Ta przeglądarka nie obsługuje powiadomień systemowych.</div>';
    else if (p === 'denied') h = '<div class="dis" data-keep style="color:var(--mut)">Powiadomienia są zablokowane w przeglądarce. Zmienisz to w ustawieniach witryny (ikona kłódki przy adresie).</div>';
    else if (!c.on || p !== 'granted') h = '<div class="dis" data-keep style="flex-wrap:wrap;gap:8px;align-items:center;color:var(--ink)"><span style="flex:1;min-width:200px">Powiadomienia systemowe na tym urządzeniu: terminy, zaległe faktury, magazyn i inne alerty z dzwonka.</span><button class="btn" id="ntOn" type="button">Włącz</button></div><p style="color:var(--mut);font-size:12px;margin:6px 2px 0">Działają, gdy aplikacja jest otwarta (także w tle). Po zamknięciu aplikacji powiadomienia nie przychodzą.</p>';
    else h = '<div class="dis" data-keep style="flex-direction:column;align-items:stretch;gap:8px;color:var(--ink)"><b>Powiadomienia systemowe: włączone</b>' +
      '<label class="chk" data-keep><input type="checkbox" id="ntUr"' + (c.urgent ? ' checked' : '') + '> Tylko pilne (czerwone)</label>' +
      '<label class="chk" data-keep><input type="checkbox" id="ntQ"' + (c.quiet ? ' checked' : '') + '> Nie w nocy (22:00 do 7:00)</label>' +
      '<div class="row" style="margin:0"><button class="btn g sm" id="ntTest" type="button">Wyślij próbne</button><button class="btn g sm" id="ntOff" type="button">Wyłącz</button></div>' +
      '<span style="color:var(--mut);font-size:12px">Każdy alert przychodzi raz dziennie. Po zamknięciu aplikacji powiadomienia nie przychodzą.</span></div>';
    var note = p === 'unsupported' ? '' : '<div data-keep style="color:var(--mut);font-size:12px;margin:6px 2px 0">' + iconNote() + '</div>';
    return '<div id="ntRow" data-keep style="margin:14px 0 0">' + h + note + '</div>';
  }
  function wire() {
    var q = function (s) { return document.querySelector(s); };
    var rerender = function () { var r = q('#ntRow'); if (r) { r.outerHTML = row(); wire(); } };
    var b;
    if ((b = q('#ntOn'))) b.onclick = function () { enable(function (p) { if (p !== 'granted') toast(p === 'denied' ? 'Zgoda nie została udzielona.' : 'Nie udało się włączyć powiadomień.'); rerender(); }); };
    if ((b = q('#ntOff'))) b.onclick = function () { disable(); rerender(); };
    if ((b = q('#ntUr'))) b.onchange = function () { var c = cfg(); c.urgent = b.checked; saveCfg(c); };
    if ((b = q('#ntQ'))) b.onchange = function () { var c = cfg(); c.quiet = b.checked; saveCfg(c); };
    if ((b = q('#ntTest'))) b.onclick = function () { show('Próbne powiadomienie', 'Tak będą wyglądały alerty z The BOS.', 'bos-test', ''); };
  }
  (function hook() {
    if (typeof v15open !== 'function') { setTimeout(hook, 400); return; }
    var o = v15open;
    v15open = function (all) {
      o(all);
      try {
        var sc = document.getElementById('sheetc'), x = sc && sc.querySelector('#v15x'), last = x && x.parentNode;
        if (sc && window.bosSettings && !sc.querySelector('#ntGo')) { var tmp = document.createElement('div'); tmp.innerHTML = '<div class="row" style="margin-top:14px"><button type="button" class="btn g sm" id="ntGo">Ustawienia powiadomień</button></div>'; if (last) sc.insertBefore(tmp.firstChild, last); else sc.appendChild(tmp.firstChild); document.getElementById('ntGo').onclick = function () { window.bosSettings.open('ntf'); }; }
      } catch (e) { }
    };
  })();
  (function hookBadge() {
    if (typeof v15badge !== 'function') { setTimeout(hookBadge, 400); return; }
    var o = v15badge; v15badge = function () { o(); badge(); };
  })();

  window.bosNotify = { cfg: cfg, tick: tick, enable: enable, disable: disable, perm: perm, row: row, wire: wire };
  start();
})();
