/* Płynne przejście między ekranami (zgłoszenie użytkownika: „jak F5”).
   Przyczyna: renderApp() składa cały ekran od nowa, a moduły przez ok. 150–250 ms przebudowują układ na oczach użytkownika.
   Rozwiązanie bez zmiany logiki modułów: przy zmianie ekranu (panel lub kontekst) robimy migawkę starej treści (#view), renderujemy
   nowy ekran synchronicznie (kod wywołujący renderApp widzi gotowy DOM, jak dotąd), trzymamy nową treść ukrytą do ustabilizowania się
   układu (cisza w DOM 70 ms, limit 350 ms), po czym płynnie przenikamy: stara treść znika, nowa wjeżdża (opacity + 8 px).
   Przy „ogranicz ruch” zostaje samo szybkie przenikanie. Przy zmianie danych na tym samym ekranie nic się nie zmienia.
   Wyłączone w testach automatycznych (navigator.webdriver), chyba że window.__pfxForce = true. Wyłącznik: window.bosPageFx = false. */
(function () {
  'use strict';
  if (typeof renderApp !== 'function' || !document.body || !document.body.animate) return;
  var RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var last = null, cur = null;
  var EASE = 'cubic-bezier(.2,.7,.2,1)', MAXN = 3500;

  function key() { try { return String(S.panel) + '|' + (S.ctx ? JSON.stringify(S.ctx) : ''); } catch (e) { return String(S.panel); } }
  function on() { return window.bosPageFx !== false && !document.hidden && (!navigator.webdriver || window.__pfxForce === true); }
  var view = function () { return document.getElementById('view'); };

  function finish(t, quick) {
    if (!t || t.dead) return;
    t.dead = true; if (cur === t) cur = null;
    clearTimeout(t.q); clearTimeout(t.cap); try { t.mo && t.mo.disconnect(); } catch (e) { }
    var nv = t.nv, ov = t.ov;
    var done = function () { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); if (nv) { nv.style.opacity = ''; nv.style.transform = ''; nv.style.willChange = ''; } };
    if (quick || !nv || !nv.isConnected) { done(); return; }
    var d = RM.matches ? 140 : 240;
    try {
      var a = nv.animate(RM.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: d, easing: EASE });
      nv.style.opacity = ''; nv.style.transform = '';     /* animacja przejmuje; stan końcowy to zwykły stan elementu */
      a.onfinish = a.oncancel = done;
      if (ov) ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(d * .75), easing: 'ease-out', fill: 'forwards' });
    } catch (e) { done(); }
  }

  /* migawka starej treści (tylko widoczna część, bez ciężkich drzew) */
  function snap(v) {
    try {
      if (v.querySelectorAll('*').length > MAXN) return null;
      var r = v.getBoundingClientRect(); if (r.width < 40 || r.height < 20) return null;
      var c = v.cloneNode(true);
      /* id zostają (część stylów jest po id); kopia leży za oryginałem w DOM, więc getElementById dalej trafia w oryginał */
      c.querySelectorAll('canvas,video,iframe').forEach(function (n) { n.style.visibility = 'hidden'; });
      c.querySelectorAll('input,textarea,select,button,a').forEach(function (n) { n.tabIndex = -1; });
      var ov = document.createElement('div');
      ov.className = 'pfx-ov main'; ov.setAttribute('aria-hidden', 'true');   /* bez inert: nakładka ma połykać dotknięcia na czas przejścia (do ok. 0,4 s) */
      ov.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + Math.min(r.height, window.innerHeight * 1.5) + 'px';
      ov.appendChild(c);
      return ov;
    } catch (e) { return null; }
  }

  function hold(t) {   /* nowa treść ukryta do ustabilizowania się układu */
    var nv = view(); if (!nv) return;
    t.nv = nv;
    nv.style.opacity = '0'; if (!RM.matches) nv.style.transform = 'translateY(8px)'; nv.style.willChange = 'opacity,transform';
    try { t.mo && t.mo.disconnect(); } catch (e) { }
    var go = function () { finish(t); };
    var bump = function () { clearTimeout(t.q); t.q = setTimeout(go, 70); };
    t.mo = new MutationObserver(bump); t.mo.observe(nv, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    bump();
    if (!t.cap) t.cap = setTimeout(go, 350);
  }

  /* Lewe menu (#side) składa się z nowa przy każdym renderApp i startuje od góry, a .side ma scroll-behavior:smooth, więc widać było
     „odjazd” menu do aktywnej pozycji. Zapamiętujemy przewinięcie i przywracamy je od razu (bez animacji), gdy drzewo menu jest zbudowane. */
  function keepSide(saved) {
    var sd = document.getElementById('side'); if (!sd || !(saved > 1)) return;
    var stop = false, mo = null, tm = 0;
    var end = function () { if (stop) return; stop = true; clearTimeout(tm); try { mo && mo.disconnect(); } catch (e) { } sd.style.scrollBehavior = ''; ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (n) { sd.removeEventListener(n, end); }); };
    var tryRestore = function () {
      if (stop) return;
      if (document.getElementById('mntree') && sd.scrollHeight - sd.clientHeight >= saved - 1) { sd.scrollTop = saved; end(); }
    };
    sd.style.scrollBehavior = 'auto';
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (n) { sd.addEventListener(n, end, { passive: true }); });
    mo = new MutationObserver(tryRestore); mo.observe(sd, { childList: true, subtree: true });
    tm = setTimeout(end, 700);
    tryRestore();
  }

  var orn = renderApp;
  renderApp = function () {
    var sv = (document.getElementById('side') || {}).scrollTop || 0;
    var r = run.apply(this, arguments);
    keepSide(sv);
    return r;
  };
  function run() {
    var k = key(), first = last === null, nav = !first && k !== last;
    last = k;
    var v = view();
    if (cur && !cur.dead && !nav) {     /* kolejne renderowanie w trakcie przejścia: ukryj nowy #view i czekaj dalej */
      var r0 = orn.apply(this, arguments); hold(cur); return r0;
    }
    if (!nav || !v || S.setup || !on() || !document.getElementById('side')) { if (cur) finish(cur, true); return orn.apply(this, arguments); }
    if (cur) finish(cur, true);
    var ov = snap(v), t = cur = { ov: ov, dead: false };
    var ret;
    try { ret = orn.apply(this, arguments); }
    catch (e) { finish(t, true); throw e; }
    try { window.scrollTo(0, 0); } catch (e) { }
    var m = document.querySelector('.main') || document.body;
    if (ov) m.appendChild(ov);
    hold(t);
    return ret;
  }

  var css = document.createElement('style');
  css.textContent = '.pfx-ov{position:fixed;z-index:6;overflow:hidden;pointer-events:auto;background:var(--bg);contain:paint;will-change:opacity}' +
    '.pfx-ov.main{padding:0!important;margin:0!important;max-width:none!important;border:0!important;box-shadow:none!important;transform:none!important}' +
    '.pfx-ov>#view{margin:0;pointer-events:none}';
  document.head.appendChild(css);
})();
