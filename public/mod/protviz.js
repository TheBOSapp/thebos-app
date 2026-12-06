/* Wizualizacja protokołów i odbiorów robót: podgląd dokumentu na ekranie przed wydrukiem (jak w fakturach). */
(function () {
  var K = window.bosK;
  if (!window.PDM || !PDM.prot || typeof pd_protPrint !== 'function') return;

  function preview(fn, title) {
        /* pd_print żyje w osobnym zakresie, więc nie można jej podmienić: odczytujemy ramkę druku i wyłączamy samo drukowanie */
    var html = '', st = window.setTimeout, tt = window.toast;
    window.setTimeout = function () { return 0; };
    window.toast = function () {};
    try {
      fn();
      var fr = document.getElementById('pdprint');
      if (fr && fr.contentDocument) html = '<!doctype html>' + fr.contentDocument.documentElement.outerHTML;
    } finally {
      window.setTimeout = st; window.toast = tt;
      var f2 = document.getElementById('pdprint'); if (f2) f2.remove();
    }
    if (!html) { toast('Nie udało się przygotować podglądu'); return; }
    var old = K.el('bosPv'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'bosPv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Podgląd dokumentu');
    ov.style.cssText = 'position:fixed;inset:0;z-index:85;background:var(--bg,#f5f5f7);display:flex;flex-direction:column';
    ov.innerHTML = '<div class="row" style="margin:0;padding:10px 14px;border-bottom:1px solid var(--line,#0002);align-items:center;flex-wrap:wrap"><button type="button" class="btn g sm" id="pvX">‹ Wróć</button><b style="flex:1;min-width:120px">Podgląd: ' + esc(title) + '</b><button type="button" class="btn sm" id="pvP">Drukuj / PDF</button></div><div style="flex:1;overflow:auto;padding:14px;display:flex;justify-content:center"><iframe id="pvF" title="Podgląd dokumentu" style="width:100%;max-width:860px;min-height:100%;border:0;background:#fff;box-shadow:0 2px 18px #0003;border-radius:6px"></iframe></div>';
    document.body.appendChild(ov);
    var f = K.el('pvF'); f.srcdoc = html;
    f.onload = function () { try { f.style.height = Math.max(600, f.contentWindow.document.documentElement.scrollHeight + 20) + 'px'; } catch (e) {} };
    var close2 = function () { ov.remove(); document.removeEventListener('keydown', esc2); };
    var esc2 = function (e) { if (e.key === 'Escape') close2(); };
    document.addEventListener('keydown', esc2);
    K.el('pvX').onclick = close2; K.el('pvX').focus();
    K.el('pvP').onclick = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Drukowanie nie jest dostępne w tej przeglądarce'); } };
  }

  var o = PDM.prot;
  PDM.prot = function (p, el) {
    o(p, el);
    el.querySelectorAll('[data-pdpp]').forEach(function (b) {
      b.insertAdjacentHTML('beforebegin', '<button type="button" class="btn g sm" data-pvp="' + b.dataset.pdpp + '">Podgląd</button> ');
    });
    el.querySelectorAll('[data-pdpd]').forEach(function (b) {
      b.insertAdjacentHTML('beforebegin', '<button type="button" class="btn g sm" data-pvd="' + b.dataset.pdpd + '">Podgląd</button> ');
    });
    el.querySelectorAll('[data-pvp]').forEach(function (b) { b.onclick = function () { var x = (p.prot || []).filter(function (y) { return y.id === b.dataset.pvp; })[0]; if (x) preview(function () { pd_protPrint(p, x); }, x.k + ' nr ' + x.nr); }; });
    el.querySelectorAll('[data-pvd]').forEach(function (b) { b.onclick = function () { var x = (p.defects || []).filter(function (y) { return y.id === b.dataset.pvd; })[0]; if (x) preview(function () { pd_odbPrint(p, x); }, 'Protokół odbioru robót: ' + x.n); }; });
  };
  window.bosPreview = preview;
})();
