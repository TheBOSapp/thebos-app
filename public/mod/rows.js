/* Wiersze list: dotknięcie otwiera pozycję, dodatkowe przyciski są pod „⋯”, szczegóły w panelu z boku,
   na telefonie przesunięcie wiersza i chowanie „+” przy przewijaniu w dół. Nic nie zmienia danych:
   tylko wywołuje przyciski, które już są w wierszu. */
(function () {
  'use strict';
  var st = document.createElement('style');
  st.textContent = '#view tr.rw{cursor:pointer}@media(hover:hover){#view tr.rw:hover>td{background:color-mix(in srgb,var(--ac,#0071e3) 5%,transparent)}}' +
    '.rw-more{display:inline-block;position:relative;vertical-align:middle}.rw-more>summary{list-style:none;cursor:pointer;display:grid;place-items:center;min-width:36px;min-height:34px;border:1px solid var(--line);border-radius:10px;font-weight:700}.rw-more>summary::-webkit-details-marker{display:none}' +
    '.rw-more>div{position:fixed;z-index:30;display:flex;flex-direction:column;gap:4px;min-width:180px;padding:8px;background:var(--sf);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.2)}.rw-more>div>.btn{width:100%;margin:0}' +
    '.rw-more>summary::after{content:none!important}' +
    '@media(pointer:coarse){.rw-more>summary{min-width:44px;min-height:44px}}' +
    '@media(min-width:821px){#sheet.on.side{justify-content:flex-end!important;align-items:stretch!important;padding:0!important}#sheet.on.side>#sheetc{width:min(560px,100%)!important;max-width:560px!important;height:100%!important;max-height:100%!important;margin:0!important;border-radius:16px 0 0 16px!important}}' +
    '@media(max-width:820px){#fab{transition:transform .2s ease,opacity .2s ease}body.fab-away #fab{transform:translateY(90px);opacity:0;pointer-events:none}#view tr.rw{touch-action:pan-y}}';
  document.head.appendChild(st);

  var FIRST = /^(Otwórz|Edytuj|Podgląd|Zobacz)/i, DETAIL = /^Szczegóły/i, DO = /^(Wpłata|Zapłać|Zatwierdź|Odbierz|Zrobione|Zakończ)/i;
  var text = function (b) { return (b.textContent || '').trim(); };
  function buttons(tr) { return [].slice.call(tr.querySelectorAll('button')).filter(function (b) { return !b.closest('.rw-head') && !b.classList.contains('pinb') && !b.classList.contains('clk-skip'); }); }
  function main(tr) {
    var B = buttons(tr);
    return B.filter(function (b) { return DETAIL.test(text(b)); })[0] || B.filter(function (b) { return FIRST.test(text(b)); })[0];
  }
  function organize() {
    var v = document.getElementById('view'); if (!v) return;
    [].forEach.call(v.querySelectorAll('table.tb tr'), function (tr) {
      if (tr.querySelector('th') || tr.querySelector('textarea,select,input:not([type=checkbox])')) return;
      var B = buttons(tr); if (!B.length) return;
      if (main(tr) && !tr.classList.contains('rw')) tr.classList.add('rw');
      var cell = B[0].closest('td'); if (!cell || cell.querySelector('.rw-more')) return;
      var mine = B.filter(function (b) { return b.parentNode === cell; });
      if (mine.length < 2) return;
      var d = document.createElement('details'); d.className = 'ap-menu rw-more';
      d.innerHTML = '<summary aria-label="Więcej działań" title="Więcej działań">⋯</summary><div></div>';
      mine.slice(1).forEach(function (b) { d.lastChild.appendChild(b); });
      mine[0].insertAdjacentElement('afterend', d);
    });
  }
  function place(d) {
    var box = d.lastChild, r = d.firstChild.getBoundingClientRect();
    box.style.top = '0px'; box.style.left = '0px';
    var w = box.offsetWidth, h = box.offsetHeight;
    var o = box.getBoundingClientRect();   /* przodek z transformacją przesuwa punkt odniesienia */
    box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) - o.left + 'px';
    box.style.top = (r.bottom + h + 8 > innerHeight - (innerWidth <= 820 ? 72 : 0) ? r.top - h - 4 : r.bottom + 4) - o.top + 'px';
  }
  document.addEventListener('toggle', function (e) { var d = e.target; if (d.classList && d.classList.contains('rw-more') && d.open) place(d); }, true);
  var swiped = 0;
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    [].forEach.call(document.querySelectorAll('.rw-more[open]'), function (d) { if (!d.contains(t) || t.closest('.rw-more>div button')) d.open = false; });
    var tr = t.closest('#view tr.rw'); if (!tr || t.closest('button,a,input,label,select,summary,details,img') || Date.now() - swiped < 400 || String(getSelection()).length) return;
    var m = main(tr); if (m) m.click();
  });
  /* przesunięcie wiersza: w prawo otwiera, w lewo wywołuje działanie (np. „Wpłata”), które i tak pyta przed zapisem */
  var sx = 0, sy = 0, row = null;
  document.addEventListener('touchstart', function (e) { row = e.target.closest && e.target.closest('#view tr.rw'); if (row) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!row) return; var tr = row; row = null;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) < 80 || Math.abs(dy) > 40) return;
    var b = dx < 0 ? buttons(tr).filter(function (x) { return DO.test(text(x)) && !/^Zatwierdź/i.test(text(x)); })[0] || buttons(tr).filter(function (x) { return FIRST.test(text(x)); })[0] : main(tr);
    if (b) { swiped = Date.now(); b.click(); }
  }, { passive: true });
  /* „+” nie zasłania treści podczas przewijania w dół */
  var last = 0;
  document.addEventListener('scroll', function (e) {
    var t = e.target, y = t === document ? scrollY : t.classList && t.classList.contains('main') ? t.scrollTop : null;
    if (y === null) return;
    if (Math.abs(y - last) < 12) return;
    document.body.classList.toggle('fab-away', y > last && y > 80); last = y;
  }, true);
  var sheet = document.getElementById('sheet');
  if (sheet) new MutationObserver(function () { if (!sheet.classList.contains('on') && sheet.classList.contains('side')) sheet.classList.remove('side'); }).observe(sheet, { attributes: true, attributeFilter: ['class'] });
  var queued = 0;
  new MutationObserver(function () { if (!queued) queued = requestAnimationFrame(function () { queued = 0; try { organize(); } catch (e) { console.error('rows', e); } }); }).observe(document.body, { childList: true, subtree: true });
  var oR = renderApp;
  renderApp = function () { document.body.classList.remove('fab-away'); oR.apply(this, arguments); organize(); };
})();
