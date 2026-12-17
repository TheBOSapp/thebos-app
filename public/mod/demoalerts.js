/* Demo: bez powiadomień na starcie. Licznik na dzwonku, liczniki w menu, kropki przy sferach, plakietka ikony i powiadomienia
   systemowe biorą dane z v15alerts(), więc wystarczy jedno miejsce. W prawdziwej firmie nic się nie zmienia.
   W demo dzwonek pokazuje wyjaśnienie i przycisk „Pokaż przykładowe powiadomienia”: wtedy przykładowe alerty działają
   do wyjścia z demo (powrót na ekran startowy, odświeżenie strony), tylko do wypróbowania. Nic nie jest zapisywane. */
(function () {
  var K = window.bosK, shown = false;
  var demo = function () { try { return typeof S !== 'undefined' && S.mode === 'demo'; } catch (e) { return false; } };
  if (typeof v15alerts !== 'function' || typeof v15open !== 'function') return;

  var oa = v15alerts;
  v15alerts = function () { return demo() && !shown ? [] : oa.apply(this, arguments); };

  var oo = v15open;
  v15open = function () {
    var r = oo.apply(this, arguments);
    if (!demo()) return r;
    var sh = document.getElementById('sheet'); if (!sh) return r;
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
    }
    return r;
  };

  /* licznik „do rozpatrzenia” przy Moich wnioskach (dane demo mają jeden wniosek) też czeka na przycisk */
  var css = document.createElement('style');
  css.textContent = 'body.bos-dq .sb-n2{display:none!important}';
  document.head.appendChild(css);
  var orn = renderApp;
  renderApp = function () { var r = orn.apply(this, arguments); try { document.body.classList.toggle('bos-dq', demo() && !shown); } catch (e) {} return r; };

  /* wyjście z demo = koniec przykładowych powiadomień */
  ['startScreen', 'homeScr'].forEach(function (n) {
    var f = window[n]; if (typeof f !== 'function') return;
    window[n] = function () { shown = false; return f.apply(this, arguments); };
  });
  window.bosDemoNtf = { shown: function () { return shown; } };
})();
