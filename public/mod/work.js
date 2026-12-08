/* Sekcja Praca: Wszystkie prace (wsz), Cała działalność bieżąca (gen), Wszystkie projekty (prj, lista).
   Dopracowanie przez DOM po renderze (MutationObserver, idempotentne, znacznik #wrkM). Logika modułów bez zmian. */
(function () {
  var K = window.bosK; if (!K) return;
  var mk = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var esc_ = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var PL = { 'Finance': 'Finanse', 'Purchasing': 'Zakupy', 'Legal': 'Prawo', 'HR': 'Kadry', 'Admin / Management': 'Administracja', 'Fulfilment': 'Realizacja', 'After Sales': 'Obsługa posprzedażowa' };
  var money = function (n) { try { return K.zl ? K.zl(n) : n; } catch (e) { return n; } };

  var css = document.createElement('style');
  css.textContent = [
    '.wk-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}',
    '.wk-bar #v35q{flex:1 1 240px;max-width:340px;margin:0}',
    '.wk-bar select{min-height:40px}',
    '.wk-bar .wk-n{color:var(--mut);font-size:13px}',
    '.wk-t{width:100%;border-collapse:collapse;background:var(--sf,transparent);border:1px solid var(--line);border-radius:14px;overflow:hidden}',
    '.wk-t th{text-align:left;font-size:12px;color:var(--mut);font-weight:600;padding:10px 14px;border-bottom:1px solid var(--line)}',
    '.wk-t td{padding:12px 14px;border-bottom:1px solid var(--line);vertical-align:middle}',
    '.wk-t tr:last-child td{border-bottom:0}.wk-t tbody tr{cursor:pointer}.wk-t tbody tr:hover,.wk-t tbody tr:focus-visible{background:var(--bg2,rgba(0,0,0,.04));outline:0}',
    '.wk-t small{color:var(--mut);display:block}.wk-p{display:flex;align-items:center;gap:8px;min-width:120px}',
    '.wk-p i{flex:1;height:6px;border-radius:3px;background:var(--line);overflow:hidden;display:block}.wk-p i b{display:block;height:100%;background:var(--ac)}.wk-p span{font-size:13px;min-width:34px;text-align:right}',
    '.wk-tabs{display:none;gap:8px;margin:8px 0}',
    '.wk-more{margin:8px 0}',
    'details.wk-g{margin:0 0 10px;border:1px solid var(--line);border-radius:14px;background:var(--sf,transparent)}',
    'details.wk-g>summary{cursor:pointer;list-style:none;padding:14px 16px;font-weight:600;display:flex;align-items:center;gap:10px;min-height:44px}',
    'details.wk-g>summary::before{content:"▸";color:var(--mut)}details.wk-g[open]>summary::before{content:"▾"}',
    'details.wk-g>summary .wk-a{margin-left:auto;background:var(--bad);color:#fff;border-radius:10px;padding:1px 8px;font-size:12px}',
    'details.wk-g>summary .wk-c{color:var(--mut);font-weight:400;font-size:13px}',
    'details.wk-g>.fg{padding:0 16px 14px}',
    '.gcard .btn:not(.g){background:var(--bg2,rgba(0,0,0,.06));color:var(--ac)}',
    '@media(max-width:820px){.wk-tabs{display:flex;overflow-x:auto}.wk-bd{display:block!important}.wk-bd>div:not(.wk-on){display:none}',
    '.wk-t thead,.wk-t .wk-hs{display:none}.wk-t td.wk-hs{display:none}.wk-t,.wk-t tbody,.wk-t tr,.wk-t td{display:block;width:100%}.wk-t tr{padding:10px 14px;border-bottom:1px solid var(--line)}.wk-t td{border:0;padding:2px 0}}'
  ].join('');
  document.head.appendChild(css);

  /* ---------- wsz ---------- */
  function wsz(v) {
    var rows = [].slice.call(v.querySelectorAll(':scope>.row')), r1 = rows.filter(function (r) { return r.querySelector('[data-v35a]'); })[0], r2 = rows.filter(function (r) { return r.querySelector('#v35q'); })[0];
    var intro = [].slice.call(v.querySelectorAll(':scope>p'))[0]; if (intro) intro.hidden = true;
    if (r1 && r2) {
      var bar = mk('div', 'wk-bar'); bar.setAttribute('role', 'search');
      var q = r2.querySelector('#v35q'); bar.appendChild(q);
      var sel = function (label, btns, attr) {
        var s = mk('select', 'sel'); s.setAttribute('aria-label', label);
        btns.forEach(function (b) { var o = mk('option'); o.value = b.getAttribute(attr); o.textContent = b.textContent.trim(); if (/\(0\)/.test(o.textContent)) o.style.color = 'gray'; if (b.getAttribute('aria-pressed') === 'true') o.selected = true; s.appendChild(o); });
        s.onchange = function () { var t = btns.filter(function (b) { return b.getAttribute(attr) === s.value; })[0]; if (t) t.click(); };
        return s;
      };
      var typ = [].slice.call(r2.querySelectorAll('[data-v35s]')), sph = [].slice.call(r1.querySelectorAll('[data-v35a]'));
      bar.appendChild(sel('Typ', typ, 'data-v35s')); bar.appendChild(sel('Sfera', sph, 'data-v35a'));
      var mine = r2.querySelector('[data-v35m]'); if (mine) bar.appendChild(mine);
      var act = (typ.filter(function (b) { return b.getAttribute('aria-pressed') === 'true' && b.dataset.v35s !== 'all'; }).length) + (sph.filter(function (b) { return b.getAttribute('aria-pressed') === 'true' && b.dataset.v35a; }).length) + (mine && mine.getAttribute('aria-pressed') === 'true' ? 1 : 0) + (q.value ? 1 : 0);
      if (act) {
        var cl = mk('button', 'btn g sm', 'Wyczyść filtry (' + act + ')'); cl.type = 'button';
        cl.onclick = function () { var a = typ.filter(function (b) { return b.dataset.v35s === 'all'; })[0], s = sph.filter(function (b) { return !b.dataset.v35a; })[0]; if (mine && mine.getAttribute('aria-pressed') === 'true') mine.click(); if (q.value) { q.value = ''; q.dispatchEvent(new Event('input')); } if (a) a.click(); if (s) s.click(); };
        bar.appendChild(cl);
      }
      r1.hidden = true; r2.hidden = true; v.insertBefore(bar, r1);
    }
    /* projekty jako tabela */
    var pr = [].slice.call(v.querySelectorAll(':scope>.dis')).filter(function (d) { return d.querySelector('[data-v35p]'); });
    if (pr.length) {
      var A = []; try { A = typeof pjAll === 'function' ? pjAll() : PR(); } catch (e) { }
      var t = mk('table', 'wk-t'); t.innerHTML = '<thead><tr><th>Projekt</th><th>Postęp</th></tr></thead>'; var tb = mk('tbody'); t.appendChild(tb);
      pr.forEach(function (d) {
        var btn = d.querySelector('[data-v35p]'), id = btn.dataset.v35p, name = d.querySelector('b').textContent, sm = d.querySelector('small'), area = sm ? sm.textContent : '', pc = parseInt((d.querySelector('.pill') || {}).textContent, 10) || 0;
        var p = A.filter(function (x) { return x.id === id; })[0] || {};
        var tr = mk('tr'); tr.tabIndex = 0; tr.setAttribute('role', 'link'); tr.setAttribute('aria-label', name + ', postęp ' + pc + '%. Otwórz');
        tr.innerHTML = '<td><b></b>' + (area && area !== 'Cała firma' ? '<small></small>' : '') + '</td><td><div class="wk-p"><i><b style="width:' + pc + '%"></b></i><span>' + pc + '%</span></div></td><td class="wk-hs">' + esc_(p.s || '—') + '</td><td class="wk-hs">' + (p.b ? esc_(money(p.b)) : '—') + '</td>';
        tr.querySelector('b').textContent = name; var s2 = tr.querySelector('small'); if (s2) s2.textContent = area;
        var go = function () { btn.click(); }; tr.onclick = go; tr.onkeydown = function (e) { if (e.key === 'Enter') go(); };
        tb.appendChild(tr);
      });
      pr[0].parentNode.insertBefore(t, pr[0]); pr.forEach(function (d) { d.hidden = true; });
    }
    /* tablica: limit kart, na telefonie zakładki kolumn */
    var h = [].slice.call(v.querySelectorAll(':scope>h3.sec')).filter(function (x) { return /Tablica zadań/.test(x.textContent); })[0], grid = h && h.nextElementSibling;
    if (grid && grid.tagName === 'DIV') {
      grid.classList.add('wk-bd'); var cols = [].slice.call(grid.children), tabs = mk('div', 'wk-tabs'); tabs.setAttribute('role', 'tablist');
      cols.forEach(function (c, i) {
        var cards = [].slice.call(c.querySelectorAll(':scope>.dis')), nm = c.querySelector('b').textContent;
        if (cards.length > 12) { cards.slice(12).forEach(function (x) { x.hidden = true; }); var mb = mk('button', 'btn g sm wk-more', 'Pokaż wszystkie (' + cards.length + ')'); mb.type = 'button'; mb.onclick = function () { cards.forEach(function (x) { x.hidden = false; }); mb.remove(); }; c.appendChild(mb); }
        var tb2 = mk('button', 'btn sm ' + (i ? 'g' : ''), nm + ' (' + cards.length + ')'); tb2.type = 'button'; tb2.setAttribute('role', 'tab');
        tb2.onclick = function () { cols.forEach(function (x, j) { x.classList.toggle('wk-on', j === i); }); [].forEach.call(tabs.children, function (b, j) { b.classList.toggle('g', j !== i); b.setAttribute('aria-selected', j === i); }); };
        tabs.appendChild(tb2); if (!i) c.classList.add('wk-on');
      });
      h.parentNode.insertBefore(tabs, grid);
    }
  }

  /* ---------- gen ---------- */
  function gen(v) {
    var intro = [].slice.call(v.querySelectorAll(':scope>p'))[0]; if (intro) intro.hidden = true;
    var hs = [].slice.call(v.querySelectorAll(':scope>h3.gsec')), dets = [];
    hs.forEach(function (h) {
      var fg = h.nextElementSibling; if (!fg || !fg.classList.contains('fg')) return;
      var tx = h.textContent.replace(/→\s*(.+)$/, function (m, a) { return '→ ' + (PL[a.trim()] || a.trim()); });
      var bad = fg.querySelectorAll('.bad').length, n = fg.querySelectorAll('.gcard').length;
      var d = mk('details', 'wk-g'); d.open = bad > 0;
      var s = mk('summary'); s.innerHTML = '<span></span><span class="wk-c">' + n + ' ' + (n === 1 ? 'moduł' : n < 5 ? 'moduły' : 'modułów') + '</span>' + (bad ? '<span class="wk-a" aria-label="Alertów: ' + bad + '">' + bad + '</span>' : ''); s.firstChild.textContent = tx; d.appendChild(s);
      fg.querySelectorAll('[data-gen]').forEach(function (b) { b.classList.add('g'); });
      h.parentNode.insertBefore(d, h); d.appendChild(fg); h.remove(); dets.push(d);
    });
    var q = v.querySelector('#gsq');
    if (q && !q.dataset.wk) {
      q.dataset.wk = '1'; q.addEventListener('input', function () {
        setTimeout(function () {
          var s = q.value.trim();
          dets.forEach(function (d) { var vis = [].some.call(d.querySelectorAll('.gcard'), function (c) { return !c.hidden && c.offsetParent !== null || (c.style.display !== 'none' && !c.hidden && getComputedStyle(c).display !== 'none'); }); if (s) { d.hidden = !vis; if (vis) d.open = true; } else d.hidden = false; });
        }, 30);
      });
    }
  }

  /* ---------- prj (lista) ---------- */
  var applied = false;
  function prj(v) {
    if (!v.querySelector('#v6r')) return;
    var f = v.querySelector('#v6q'), row = f && f.closest('.row'), np = v.querySelector('#np');
    var dx = [].slice.call(v.querySelectorAll(':scope>.row')).filter(function (r) { return r.querySelector('[data-dx]'); })[0];
    if (row) {
      var add = mk('button', 'btn sm', '+ Nowy projekt'); add.type = 'button'; add.onclick = function () { var n = v.querySelector('#np'); if (n) n.click(); }; row.insertBefore(add, row.firstChild);
      if (dx) { [].slice.call(dx.querySelectorAll('button')).forEach(function (b) { b.classList.add('g'); row.appendChild(b); }); dx.hidden = true; }
      if (np) np.hidden = true;
      row.style.flexWrap = 'wrap';
      var fix = function () { var g = v.querySelector('#v6r'), tt = v.querySelector('#tut'); if (!g || !row.isConnected) return; if (row.compareDocumentPosition(g) & 2) v.insertBefore(row, g); if (tt && v.firstChild !== tt) v.insertBefore(tt, v.firstChild); };
      fix(); [200, 600, 1500].forEach(function (ms) { setTimeout(fix, ms); });
      /* zapamiętany widok */
      var views = [].slice.call(row.querySelectorAll('button')).filter(function (b) { return /^(Kafelki|Lista|Portfel)$/.test(b.textContent.trim()); });
      views.forEach(function (b) { b.addEventListener('click', function () { try { K.set('bos_pjv', b.textContent.trim()); } catch (e) { } }); });
      var sv = ''; try { sv = K.get('bos_pjv') || ''; } catch (e) { }
      if (sv && !applied) { applied = true; var t = views.filter(function (b) { return b.textContent.trim() === sv; })[0]; if (t && t.getAttribute('aria-pressed') !== 'true') { t.click(); return; } }
      applied = true;
    }
    var tut = v.querySelector('#tut'); if (tut && tut.parentNode === v && v.firstChild !== tut) v.insertBefore(tut, v.firstChild);
    try { if (!PR().length && !v.querySelector('.wk-empty')) { var e = mk('div', 'dis wk-empty', '<b style="flex:1">Zacznij od pierwszego projektu. Wybierz szablon i dodaj zadania.</b>'); var b = mk('button', 'btn sm', 'Dodaj projekt'); b.type = 'button'; b.onclick = function () { var n = v.querySelector('#np'); if (n) n.click(); }; e.appendChild(b); if (row) row.parentNode.insertBefore(e, row.nextSibling); } } catch (e) { }
  }

  function organize() {
    var p = typeof S !== 'undefined' && S.panel;
    if (p !== 'wsz' && p !== 'gen' && p !== 'prj') return;
    if (S.setup || !S.biz) return;
    var v = K.el('view'); if (!v || v.querySelector('#wrkM')) return;
    try { if (p === 'wsz') wsz(v); else if (p === 'gen') gen(v); else prj(v); } catch (e) { if (window.console) console.warn('work', e); }
    if (!v.querySelector('#wrkM')) { var m = mk('i'); m.id = 'wrkM'; m.hidden = true; v.appendChild(m); }
  }
  var tm = 0, ob = new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; organize(); }, 150); });
  var start = function () { ob.observe(document.body, { childList: true, subtree: true }); organize(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.bosWork = { organize: organize };
})();
