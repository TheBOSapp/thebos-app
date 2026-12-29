/* Tabele dopasowane do dostępnego miejsca, bez przewijania w bok (jedyne miejsce, które za to odpowiada).
   Kolejno: zwykła tabela → zwarta → karty „etykieta: wartość” (na szerokim ekranie w kilku kolumnach).
   Liczy się szerokość miejsca, nie ekranu: po schowaniu paska bocznego albo powiększeniu okna wraca pełna tabela.
   Na telefonie tabele list (klasa rc z bos.html) są zawsze kartami. Nie zmienia danych. */
(function () {
  'use strict';
  var T = 'html body table.tb', C = 'html body table.fit-c', S = 'html body table.fit-s';
  var css = document.createElement('style'); css.id = 'bosFit';
  css.textContent = [
    'html body :has(>table){min-width:0}',
    T + ' th,' + T + ' td{padding:8px 10px;white-space:normal}',
    T + ' th{vertical-align:bottom}',
    T + ' td.nw{white-space:nowrap}',
    'html body table td.lw{overflow-wrap:anywhere}',
    /* zwarta */
    S + '{font-size:12px}',
    S + ' th,' + S + ' td{padding:6px 4px!important}',
    S + ' th{font-size:10.5px;letter-spacing:0}',
    S + ' select,' + S + ' input:not([type=checkbox]):not([type=radio]){width:100%!important;max-width:100%!important;min-width:4.5em;padding-left:4px;padding-right:4px}',
    S + ' td:first-child>input[type=text],' + S + ' td:first-child>input:not([type]){min-width:12em}',
    S + ' .btn{padding-left:8px;padding-right:8px;font-size:12px;white-space:normal}',
    S + ':not(.fit-c) td:has(>.btn+.btn)>.btn{display:block;width:100%;margin:2px 0}',
    '@media(hover:hover) and (pointer:fine){' + S + ':not(.fit-c) .btn{min-height:30px;padding-top:3px;padding-bottom:3px}}',
    /* karty */
    C + ',' + C + '>thead,' + C + '>tfoot{display:block;width:100%!important;box-sizing:border-box}',
    C + '>tbody{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:10px;align-items:start;width:100%}',
    C + ' tr{display:block;min-width:0;box-sizing:border-box;background:var(--sf);border:1px solid var(--line);border-radius:14px;padding:6px 14px}',
    C + ' tr.rch{display:none}',
    C + ' tr[hidden]{display:none!important}',
    C + ' tr.fit-full{grid-column:1/-1}',
    C + ' th,' + C + ' td{display:flow-root;width:auto!important;min-width:0;box-sizing:border-box;border:0!important;background:none!important;padding:7px 0!important;white-space:normal!important;overflow-wrap:anywhere;text-align:left}',
    C + ' td[data-l]:not([data-l=""]){text-align:right}',
    C + ' td[data-l]:not([data-l=""])::before{content:attr(data-l);float:left;max-width:55%;margin-right:12px;color:var(--mut);font-size:12px;font-weight:400;text-align:left}',
    C + ' td.fit-t.fit-t{text-align:left;font-weight:600;font-size:15px;padding-bottom:9px!important;border-bottom:1px solid var(--line)!important}',
    C + ' td.fit-t.fit-t::before{display:none}',
    C + ' td.fit-chk{float:left;margin-right:12px}',
    C + ' td.fit-t~td{clear:left}',
    C + ' td:empty{display:none}',
    C + ' td[data-l]:not([data-l=""]) input:not([type=checkbox]):not([type=radio]),' + C + ' td[data-l]:not([data-l=""]) select{width:58%!important;max-width:58%!important}',
    'html body .chart:has(>table.fit-c){background:none;border:0;padding:0;box-shadow:none}',
    /* telefon: zwarte karty, po dwa pola w rzędzie, mała etykieta nad wartością; puste „—” ukryte */
    '@media(max-width:820px){' +
      C + ' tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:12px;position:relative;padding:8px 12px;align-content:start}' +
      C + ' tr.rch,' + C + ' tr[hidden]{display:none!important}' +
      C + ' th,' + C + ' td{padding:2px 0!important;align-self:start;line-height:1.3}' +
      C + ' td[data-l]:not([data-l=""]){text-align:left;font-size:14px}' +
      C + ' td[data-l]:not([data-l=""])::before{float:none;display:block;max-width:none;margin:0;font-size:11px;line-height:1.3}' +
      C + ' td[data-l]:not([data-l=""]) input:not([type=checkbox]):not([type=radio]),' + C + ' td[data-l]:not([data-l=""]) select{width:100%!important;max-width:100%!important}' +
      C + ' td.fit-t.fit-t,' + C + ' td.fit-wide,' + T + '.fit-c tr.fit-full>*{grid-column:1/-1}' +
      C + ' td.fit-t.fit-t{padding-bottom:6px!important;margin-bottom:2px}' +
      C + ' td.fit-t.fit-t::before{display:none}' +
      C + ' td[data-l=""]:has(button){order:9;padding-top:6px!important}' +
      C + ' td[data-l=""] .btn{min-height:40px}' +
      C + ' td.fit-nil{display:none}' +
      C + ' td.fit-chk{float:none;position:absolute;left:12px;top:8px;margin:0}' +
      C + ' td.fit-chk::before{display:none!important}' +
      C + ' tr:has(>.fit-chk)>.fit-t{padding-left:30px!important;min-height:26px}' +
    '}',
    /* okna z tabelą korzystają z szerszego miejsca na komputerze */
    '@media(min-width:821px){html body .sheet>div:has(table.tb),html body .sheet>div:has(.iv){width:min(960px,94vw)}}'
  ].join('\n');
  document.head.appendChild(css);

  var PHONE = window.matchMedia('(max-width:820px)');
  var NUM = /^[-+−]?\s*\d[\d\s .,:\/-]*\s*(zł|PLN|%|EUR|€|USD|dni|szt\.?|h|km|tys\. ?zł)?$/i, LONG = /\S{24,}/;

  function headerRow(t) {
    for (var i = 0; i < Math.min(2, t.rows.length); i++) {
      var c = t.rows[i].cells;
      if (c.length > 1 && [].every.call(c, function (x) { return x.tagName === 'TH'; })) return t.rows[i];
    }
    return null;
  }
  /* etykiety dla kart i oznaczenia komórek, których nie wolno łamać */
  function mark(t) {
    var hr = headerRow(t), H = [];
    if (hr) { [].forEach.call(hr.cells, function (c) { for (var k = 0; k < (c.colSpan || 1); k++) H.push(c.textContent.trim()); }); hr.classList.add('rch'); }
    [].forEach.call(t.rows, function (r) {
      if (r === hr) return;
      var col = 0, title = null;
      if (r.cells.length === 1 && r.cells[0].colSpan > 1) r.classList.add('fit-full');
      [].forEach.call(r.cells, function (c) {
        var txt = c.textContent.trim(), ctl = !!c.querySelector('input,select,textarea');
        if (hr && !c.hasAttribute('data-l')) c.setAttribute('data-l', H[col] || '');
        col += c.colSpan || 1;
        if (!title && txt && !ctl && c.cellIndex < 2) title = c;
        if (!title && c.cellIndex === 0 && c.querySelector('input[type=checkbox]')) c.classList.add('fit-chk');
        if (c.tagName === 'TD' && !ctl) { c.classList.toggle('nw', txt.length <= 24 && NUM.test(txt)); c.classList.toggle('lw', LONG.test(txt)); }
        if (c.tagName === 'TD') {
          c.classList.toggle('fit-nil', /^[—–-]?$/.test(txt) && !c.querySelector('button,a,input,select,textarea,img,svg'));
          c.classList.toggle('fit-wide', !c.classList.contains('fit-chk') && (!c.getAttribute('data-l') || txt.length > 26 && !ctl || c.querySelectorAll('button').length > 1));
        }
      });
      if (title && !r.querySelector(':scope>.fit-t')) title.classList.add('fit-t');
    });
  }
  function over(t) {
    var p = t.parentElement, s = getComputedStyle(p);
    if (t.offsetWidth > p.clientWidth - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0) + 1) return true;
    var root = t.closest('#sheetc') || t.closest('#view');
    return !!root && t.getBoundingClientRect().right > root.getBoundingClientRect().right + 1;
  }
  /* mieści się, ale wiele kolumn jest tak ściśniętych, że wiersze robią się bardzo wysokie */
  function squeezed(t) {
    if (!t.rows.length || t.rows[0].cells.length < 6) return false;
    var n = 0, h = 0;
    for (var i = 1; i < t.rows.length && n < 12; i++) { if (t.rows[i].hidden) continue; h += t.rows[i].offsetHeight; n++; }
    return n > 0 && h / n > 128;
  }
  var key = function (t) { return [t.parentElement.clientWidth, PHONE.matches ? 1 : 0, t.rows.length, t.textContent.length].join('|'); };

  function fit(t) {
    if (!t.rows.length || !t.parentElement || !t.getClientRects().length || t.closest('svg,.leaflet-container')) return;
    if (t._fit === key(t)) return;
    mark(t);
    t.classList.remove('fit-s', 'fit-c');
    if (PHONE.matches && t.classList.contains('rc')) t.classList.add('fit-c');
    else if (over(t) || squeezed(t)) {
      t.classList.add('fit-s');
      if (over(t) || squeezed(t)) t.classList.add('fit-c');
    }
    t._fit = key(t);
  }
  function all() { [].forEach.call(document.querySelectorAll('table'), function (t) { try { fit(t); } catch (e) { console.error('fit', e); } }); }

  var timer = 0;
  function queue() { if (timer) return; timer = setTimeout(function () { timer = 0; all(); }, 40); }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(queue);
    ['view', 'sheetc'].forEach(function (id) { var e = document.getElementById(id); if (e) ro.observe(e); });
  }
  window.addEventListener('resize', queue);
  document.addEventListener('transitionend', function (e) { if (e.propertyName === 'grid-template-columns') queue(); });
  queue();
  window.bosFit = { all: all };
})();
