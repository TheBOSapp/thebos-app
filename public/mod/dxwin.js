/* Analizy działu (Symulacje i Strategia) w OSOBNYM OKNIE (zgłoszenie IT-002).
   Przycisk „Analizy działu” w każdym module otwiera okno zamiast przebudowywać panel. Treść i logika z rdzenia (smHtml, stHtml, dxBind). */
(function () {
  'use strict';
  var K = window.bosK;
  if (!K || typeof smHtml !== 'function' || typeof stHtml !== 'function' || typeof dxBind !== 'function' || typeof open !== 'function') return;
  var cur = null;
  function name(pid) { try { return (window.bosDeptName && window.bosDeptName(pid)) || ''; } catch (e) { return ''; } }
  function body() {
    var pid = cur.pid, sm = cur.k === 'sm', n = name(pid);
    return '<h3>Analizy działu' + (n ? ': ' + esc(n) : '') + '</h3>' +
      '<div class="row" style="margin:2px 0 12px" role="group" aria-label="Rodzaj analizy"><button type="button" class="btn sm ' + (sm ? '' : 'g') + '" data-dxw="sm" aria-pressed="' + sm + '">Symulacje działu</button>' +
      '<button type="button" class="btn sm ' + (sm ? 'g' : '') + '" data-dxw="st" aria-pressed="' + !sm + '">Strategia działu</button></div>' +
      '<div id="dxw" data-keep>' + (sm ? smHtml(pid) : stHtml(pid)) + '</div>' +
      '<div class="row" style="margin-top:16px"><button type="button" class="btn g" id="dxwx">Zamknij</button></div>';
  }
  function show() {
    open(body());
    var c = document.getElementById('sheetc'); if (!c) return;
    try { dxBind(cur.pid); } catch (e) { if (window.console) console.warn('dxwin', e); }
    [].forEach.call(c.querySelectorAll('[data-dxw]'), function (b) { b.onclick = function () { cur.k = b.dataset.dxw; show(); }; });
    var x = document.getElementById('dxwx'); if (x) x.onclick = function () { cur = null; close(); };
  }
  /* zmiany w oknie (nowy cel, wynik kluczowy, +/−) odświeżają okno, nie panel pod spodem */
  window.bosDxRe = function () { if (cur) show(); else renderApp(); };

  /* przechwytujemy kliknięcie przed rdzeniem (faza przechwytywania na window) */
  window.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-dx]');
    if (!t || t.dataset.dxb !== undefined || !t.dataset.dxp) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var m = t.closest('details'); if (m) m.open = false;
    cur = { pid: t.dataset.dxp, k: t.dataset.dx === 'st' ? 'st' : 'sm' };
    show();
  }, true);

  var o = renderApp;
  var last = null;
  renderApp = function () { if (S.panel !== last) { last = S.panel; cur = null; } return o.apply(this, arguments); };
})();
