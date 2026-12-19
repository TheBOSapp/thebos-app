/* Powiadomienia: jedno miejsce z zasadami (zastępuje dawny demoalerts.js).
   1) Demo i firma są rozdzielone. W demo v15alerts() zwraca [] aż do kliknięcia „Pokaż przykładowe powiadomienia”; wtedy przykładowe
      alerty działają tylko do wyjścia z demo (ekran startowy, odświeżenie). Nic z tego nie jest zapisywane ani nie trafia do prawdziwej
      firmy. Dzwonek, liczniki w menu (.sb-n, .sb-n2), kropki śladu, dolny pasek, powiadomienia systemowe i liczba przy ikonie
      aplikacji biorą dane z v15alerts(), więc wystarczy to jedno miejsce.
   2) Prawdziwa firma: licznik nieprzeczytanych jak w Messengerze: czerwona liczba przy dzwonku („99+” od stu), ta sama liczba przed
      tytułem karty przeglądarki, a w oknie dzwonka „Oznacz wszystkie jako przeczytane”. Nieprzeczytane to wiadomości bez znacznika
      `r` i alerty, których osoba jeszcze nie ukryła. Alert wraca sam, gdy zmieni się jego treść (liczba zaległych faktur itp.). */
(function () {
  var K = window.bosK, shown = false;
  var demo = function () { try { return typeof S !== 'undefined' && S.mode === 'demo'; } catch (e) { return false; } };
  if (typeof v15alerts !== 'function' || typeof v15open !== 'function') return;

  /* ---- 1. demo ---- */
  var oa = v15alerts;
  v15alerts = function () { return demo() && !shown ? [] : oa.apply(this, arguments); };

  var oo = v15open;
  v15open = function () {
    var r = oo.apply(this, arguments);
    var sh = document.getElementById('sheet'); if (!sh) return r;
    if (!demo()) { markAll(sh, arguments[0]); return r; }
    if (!shown) {
      var em = sh.querySelector('.empty');
      if (em) {
        em.innerHTML = '<h3>Demo: bez powiadomień</h3>W prawdziwej firmie pojawiają się tu zadania z terminem, zaległe faktury, braki w magazynie, opóźnione dostawy i wiadomości. W demo możesz je tylko wypróbować.' +
          '<div class="row" style="margin:12px 0 0;justify-content:center"><button type="button" class="btn" id="dnShow">Pokaż przykładowe powiadomienia</button></div>';
        var b = document.getElementById('dnShow');
        if (b) b.onclick = function () {
          shown = true;
          try { close(); } catch (e) {}
          try { renderApp(); } catch (e) {}
          setTimeout(function () { try { v15open(false); } catch (e) {} }, 60);
        };
      }
    } else {
      var h = sh.querySelector('h3');
      if (h && !sh.querySelector('.dn-note')) h.insertAdjacentHTML('afterend', '<p class="dn-note" style="margin:2px 0 10px;color:var(--mut);font-size:13px">Demo: to przykładowe powiadomienia, widoczne do wyjścia z demo.</p>');
      markAll(sh, arguments[0]);
    }
    return r;
  };

  /* licznik „do rozpatrzenia” przy Moich wnioskach (dane demo mają jeden wniosek) też czeka na przycisk */
  var css = document.createElement('style');
  css.textContent = 'body.bos-dq .sb-n2{display:none!important}' +
    /* czerwona liczba jak w Messengerze: okrągła, z jasnym obrysem, rośnie przy dwóch i trzech cyfrach */
    'html body #tbar .tbn{min-width:20px;height:20px;box-sizing:border-box;border-radius:10px;padding:0 5px;font-size:11px;font-weight:700;line-height:20px;letter-spacing:0;box-shadow:0 0 0 2px var(--sf,#fff);font-variant-numeric:tabular-nums}' +
    '#ntAll{margin-right:8px}';
  document.head.appendChild(css);
  var orn = renderApp;
  renderApp = function () { var r = orn.apply(this, arguments); try { document.body.classList.toggle('bos-dq', demo() && !shown); } catch (e) {} return r; };

  /* wyjście z demo = koniec przykładowych powiadomień */
  ['startScreen', 'homeScr'].forEach(function (n) {
    var f = window[n]; if (typeof f !== 'function') return;
    window[n] = function () { shown = false; titleCount(0); return f.apply(this, arguments); };
  });

  /* ---- 2. prawdziwa firma: licznik nieprzeczytanych ---- */
  function count() { try { return v15alerts(false).length; } catch (e) { return 0; } }

  /* „Oznacz wszystkie jako przeczytane”: wiadomości dostają `r`, a alerty są ukryte na 7 dni (tak jak „Ukryj na 7 dni”) */
  function markAll(sh, all) {
    if (all || sh.querySelector('#ntAll')) return;
    var x = sh.querySelector('#v15x'); if (!x || !sh.querySelector('[data-v15o]')) return;
    x.insertAdjacentHTML('beforebegin', '<button type="button" class="btn g" id="ntAll">Oznacz wszystkie jako przeczytane</button>');
    sh.querySelector('#ntAll').onclick = function () {
      try {
        var A = v15alerts(false), m = typeof v15sn === 'function' ? v15sn() : {}, d = new Date(TODAY + 'T00:00:00'); d.setDate(d.getDate() + 7);
        var until = d.toISOString().slice(0, 10);
        A.forEach(function (a) { if (a.nt) a.nt.r = 1; else if (a.k) m[a.k] = until; });
        if (typeof v15ss === 'function') v15ss(m);
        save();
      } catch (e) {}
      try { v15open(false); } catch (e) {}
      try { v15badge(); } catch (e) {}
      try { if (typeof toast === 'function') toast('Wszystkie powiadomienia oznaczone jako przeczytane'); } catch (e) {}
    };
  }

  /* liczba przed tytułem karty przeglądarki (karta należy do powłoki, więc piszemy do strony nadrzędnej) */
  var baseTitle = null;
  function titleCount(n) {
    try {
      var d = (window.parent !== window ? window.parent : window).document;
      if (baseTitle === null) baseTitle = d.title.replace(/^\(\d+\+?\)\s*/, '');
      var t = (n > 0 ? '(' + (n > 99 ? '99+' : n) + ') ' : '') + baseTitle;
      if (d.title !== t) d.title = t;
    } catch (e) {}
  }
  var ob = v15badge;
  v15badge = function () {
    ob.apply(this, arguments);
    try {
      var n = demo() && !shown ? 0 : count();
      titleCount(demo() ? 0 : n);
      var s = document.querySelector('#tbn .tbn');
      if (s) { var t = n > 99 ? '99+' : String(n); if (s.textContent !== t) s.textContent = t; }
      var b = document.getElementById('tbn');
      if (b) { var l = 'Powiadomienia' + (n ? ': ' + (n > 99 ? 'ponad 99' : n) + ' nieprzeczytanych' : ''); if (b.getAttribute('aria-label') !== l) b.setAttribute('aria-label', l); }
    } catch (e) {}
  };
  window.bosNotifs = { unread: function () { return demo() && !shown ? 0 : count(); }, demoShown: function () { return shown; } };
  window.bosDemoNtf = { shown: function () { return shown; } };
})();
