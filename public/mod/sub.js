/* Podmoduły Pulpitu: Chcę zrobić (wtd), Mój kalendarz (cal), Moje zadania (mtk), Moje wnioski (wnk).
   Dopracowanie przez DOM po renderze (MutationObserver, idempotentne). Logika paneli zostaje bez zmian. */
(function () {
  var K = window.bosK, I = window.bosIcons;
  if (!K) return;
  var PANELS_ = { wtd: 1, cal: 1, mtk: 1, wnk: 1, wsz: 1, gen: 1, prj: 1 };
  var ico = function (id) { return I ? I.icon(id) : ''; };
  var strip = function (s) { return String(s || '').replace(/[←-⯿\uD800-\uDFFF️‍]+/g, '').replace(/\s+/g, ' ').trim(); };
  var HELP = {
    wtd: 'Wybierz akcję z listy. „Zrób teraz” otwiera właściwy edytor, „Dodaj do mojej listy” zapamiętuje ją na później.',
    cal: 'Dodaj własny wpis albo przejrzyj terminy: zaległe, dziś i później. „Otwórz” przenosi do źródła terminu.',
    mtk: 'Zadania przypisane do Ciebie z projektów i działalności bieżącej. Status zmienisz bezpośrednio na liście.',
    wnk: 'Wybierz rodzaj wniosku. Decyzję zobaczysz tu i w powiadomieniach.',
    wsz: 'Jedna tablica: wszystkie dostępne dla Ciebie projekty i działalność bieżąca z różnych sfer. Zawęź ją filtrami albo wyszukiwarką.',
    gen: 'Wpisy ogólne firmy, niezwiązane z żadnym projektem (np. faktura za oprogramowanie biurowe, koszty stałe, sprawy administracyjne). Grupy z alertami są rozwinięte.',
    prj: 'Projekty: zadania, godziny i budżet. Otwórz projekt, aby zobaczyć szczegóły.'
  };
  var ROLE_CAT = { 'Magazynier': 'Magazyn', 'Księgowy': 'Finanse', 'Dyrektor finansowy': 'Finanse', 'Kierownik projektu': 'Projekty', 'Handlowiec': 'Sprzedaż', 'HR': 'HR', 'Prawnik': 'Prawo' };
  var WNI = [[/urlop/i, 'cal'], [/awans/i, 'rnt'], [/podwy/i, 'pay'], [/szkol/i, 'lrn'], [/zdaln/i, 'org'], [/sprzęt|sprzet/i, 'box'], [/zaliczk/i, 'pay'], [/inny/i, 'wtd']];
  var TOD = function () { return typeof TODAY !== 'undefined' ? TODAY : new Date().toISOString().slice(0, 10); };
  var addDays = function (d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

  var css = document.createElement('style');
  css.textContent = [
    '#view #tut.sb-tut{display:block;background:none;border:0;padding:0;margin:0 0 10px;font-size:13px;color:var(--mut)}',
    '#view #tut.sb-tut summary{cursor:pointer;display:inline-flex;align-items:center;gap:6px;min-height:32px;color:var(--mut)}',
    '#view #tut.sb-tut .sb-th{padding:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '#view #tut.sb-tut .sb-th span{flex:1 1 240px}',
    '.sb-s{display:block;width:100%;max-width:420px;margin:0 0 14px}',
    '.sb-sg{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}',
    '.sb-hit{outline:2px solid var(--ac);outline-offset:1px;border-radius:12px}',
    '#view details>summary .sb-c{color:var(--mut);font-weight:400;margin-left:6px}',
    '.sb-kf{cursor:pointer}.sb-kf:hover,.sb-kf:focus-visible{border-color:var(--ac)}.sb-kf.on{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac) inset}',
    '.sb-qa:not(:focus-within) #kd,.sb-qa:not(:focus-within) #kt{display:none}',
    '.sb-qa #ka{min-width:44px}',
    '.sb-tr{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}.sb-tr .sb-sp{flex:1}',
    '.sb-ppl{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}',
    '.sb-gh{margin:18px 0 6px;font-size:14px;color:var(--mut);font-weight:600}.sb-gh.bad{color:var(--bad)}',
    '#view .wng .ic svg,#view .wnr .pill svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}',
    '#view .wnr .pill svg{width:14px;height:14px;vertical-align:-2px;margin-right:4px}',
    '#view .wnr .mt .sb-w{color:var(--bad)}',
    '#side .nav .sb-n2{float:right;margin-left:8px}',
    '@media(max-width:820px){#view .kpis.sb-k3{grid-template-columns:repeat(3,minmax(0,1fr))!important}#view .kpis.sb-k3 .kpi{padding:10px}#view .kpis.sb-k3 .kpi b{font-size:18px}#view .btn.sm,#view .btn.g.sm{min-height:44px}#view .dis .sel{min-height:44px}}'
  ].join('');
  document.head.appendChild(css);

  var mk = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var esc_ = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---- wspólne: samouczek jako zwinięta pomoc ---- */
  function tutor(v, p) {
    var t = v.querySelector('#tut'); if (!t || t.classList.contains('sb-tut')) return;
    t.classList.add('sb-tut'); t.removeAttribute('style');
    var btns = [].slice.call(t.querySelectorAll('button'));
    var d = mk('details'); d.className = 'sb-tut-d';
    var s = mk('summary', '', '<span aria-hidden="true">ⓘ</span> Jak działa ten panel'); d.appendChild(s);
    var b = mk('div', 'sb-th'); var tx = mk('span'); tx.textContent = HELP[p] || ''; b.appendChild(tx);
    btns.forEach(function (x, i) { x.className = 'btn g sm'; if (i === 0) x.textContent = 'Ukryj wskazówkę'; else x.style.display = 'none'; b.appendChild(x); });
    d.appendChild(b); t.innerHTML = ''; t.appendChild(d);
    var top = v.firstElementChild; if (top !== t) v.insertBefore(t, v.firstChild);
  }

  /* ---- Chcę zrobić ---- */
  function wtd(v) {
    var own = v.querySelector('#owBox'), hs = [].slice.call(v.querySelectorAll(':scope>h3.sec'));
    var hl = hs.filter(function (h) { return /Moja lista/.test(h.textContent); })[0], hc = hs.filter(function (h) { return /Co chcesz zrobić/.test(h.textContent); })[0];
    if (!hl || !hc) return;
    /* wyszukiwarka akcji */
    var inp = mk('input'); inp.type = 'search'; inp.className = 'sb-s'; inp.placeholder = 'Co chcesz zrobić? np. faktura, towar, umowa'; inp.setAttribute('aria-label', 'Szukaj akcji');
    var cats = [].slice.call(v.querySelectorAll(':scope>details'));
    cats.forEach(function (d) { var n = d.querySelectorAll('[data-rw]').length, sm = d.querySelector('summary'); if (sm && !sm.querySelector('.sb-c')) sm.insertAdjacentHTML('beforeend', '<span class="sb-c">· ' + n + '</span>'); if (!d.dataset.o) { d.dataset.o = '1'; var nm = strip(sm.textContent).replace(/·.*$/, '').trim(); if (ROLE_CAT[S.role] === nm) d.open = true; } });
    var firstP = v.firstElementChild;
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      cats.forEach(function (d) {
        var any = false;
        d.querySelectorAll('.dis').forEach(function (r) { var m = !q || r.textContent.toLowerCase().indexOf(q) >= 0; r.hidden = !m; if (m) any = true; });
        d.hidden = !any; if (q && any) d.open = true;
      });
    });
    /* stan pusty listy: trzy sugestie z własnej listy akcji */
    var empty = hl.nextElementSibling;
    if (empty && /Lista jest pusta/.test(empty.textContent)) {
      var rw = [].slice.call(v.querySelectorAll('details [data-rw]')).slice(0, 3);
      empty.innerHTML = '<span>Lista jest pusta. Zacznij od jednej z najczęstszych akcji:</span>';
      var g = mk('div', 'sb-sg'); g.style.marginTop = '8px';
      rw.forEach(function (b) { var row = b.closest('.dis'), t = row ? row.querySelector('span').textContent : 'Akcja'; var n = mk('button', 'btn g sm'); n.type = 'button'; n.textContent = t; n.onclick = function () { b.click(); }; g.appendChild(n); });
      if (rw.length) { empty.style.flexWrap = 'wrap'; empty.appendChild(g); }
    }
    /* kolejność: wyszukiwarka, Moja lista, Co chcesz zrobić, firmowe na końcu */
    var intro = v.querySelector(':scope>p'); if (intro) intro.remove();
    var tut = v.querySelector('#tut');
    var order = [], n = hl;
    var list = []; while (n && n !== hc) { list.push(n); n = n.nextElementSibling; }
    var rest = []; n = hc; while (n && n !== own) { if (n.id !== 'subM') rest.push(n); n = n.nextElementSibling; }
    var anchor = tut || null;
    var frag = [inp].concat(list, rest);
    frag.forEach(function (x) { v.appendChild(x); });
    if (own) { v.appendChild(own); var nb = v.querySelector('#owNew'); if (nb) nb.className = 'btn g sm'; }
    if (tut) v.insertBefore(tut, v.firstChild);
    v.insertBefore(inp, tut ? tut.nextSibling : v.firstChild);
  }

  /* ---- Mój kalendarz ---- */
  function cal(v) {
    var kp = v.querySelector('.kpis'), tabs = v.querySelector('[data-kv]'), row = tabs && tabs.parentElement;
    var q = v.querySelector('#kq'), qrow = q && q.closest('.row');
    if (qrow) { qrow.classList.add('sb-qa'); var ka = v.querySelector('#ka'); if (ka) { ka.textContent = '+ Dodaj'; ka.setAttribute('aria-label', 'Dodaj wpis'); } }
    var ev = v.querySelector('#v26e'), evRow = ev && ev.parentElement;
    if (row) {
      row.classList.add('sb-tr');
      if (ev) { var sp = mk('span', 'sb-sp'); row.appendChild(sp); ev.title = 'Wspólne terminy widoczne w kalendarzach wybranych osób'; ev.className = 'btn g sm'; row.appendChild(ev); if (evRow && evRow !== row) evRow.remove(); }
      if (kp) v.insertBefore(row, kp);
    }
    /* karty jako filtry sekcji */
    var hs = [].slice.call(v.querySelectorAll(':scope>h3.sec')), group = function (h) { var a = [h], n = h.nextElementSibling; while (n && !(n.tagName === 'H3' || n.tagName === 'DETAILS' || n.tagName === 'P' || n.id === 'subM')) { a.push(n); n = n.nextElementSibling; } return a; };
    var MAP = { 'Zaległe': /^Zaległe/, 'Dziś': /^Dziś/, 'W tym tygodniu': /^Później/ };
    if (kp) kp.classList.add('sb-k3');
    var cards = kp ? [].slice.call(kp.querySelectorAll('.kpi')) : [];
    cards.forEach(function (c) {
      var lb = (c.querySelector('span') || c).textContent.trim(), re = MAP[lb]; if (!re) return;
      c.classList.add('sb-kf'); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-pressed', 'false');
      var go = function () {
        var on = !c.classList.contains('on'); cards.forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        if (on) { c.classList.add('on'); c.setAttribute('aria-pressed', 'true'); }
        hs.forEach(function (h) { var show = !on || re.test(h.textContent); group(h).forEach(function (e) { e.hidden = !show; }); });
      };
      c.onclick = go; c.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
    /* zaległe: zwinięte, gdy jest ich dużo; „Przełóż na dziś” dla własnych wpisów */
    var late = hs.filter(function (h) { return /^Zaległe/.test(h.textContent); })[0];
    if (late) {
      var g = group(late), mine = g.filter(function (e) { return e.querySelector && e.querySelector('[data-kcd]'); });
      if (mine.length && typeof calMy === 'function') {
        var bt = mk('button', 'btn g sm', 'Przełóż własne na dziś (' + mine.length + ')'); bt.type = 'button'; bt.style.marginLeft = '10px'; bt.onclick = function () {
          var ids = mine.map(function (e) { return e.querySelector('[data-kcd]').dataset.kcd; }); calMy().forEach(function (x) { if (ids.indexOf(x.id) >= 0) x.d = TOD(); }); save(); if (typeof calp === 'function') calp(); if (typeof toast === 'function') toast('Przełożone na dziś');
        }; late.appendChild(bt);
      }
      if (g.length > 4) { var det = mk('details'); det.open = false; var sm = mk('summary'); sm.textContent = late.firstChild.textContent.trim(); sm.style.cssText = 'cursor:pointer;color:var(--bad);font-weight:600;padding:8px 0'; det.appendChild(sm); late.parentNode.insertBefore(det, late); g.slice(1).forEach(function (e) { det.appendChild(e); }); late.hidden = true; if (mine.length) { var b2 = late.querySelector('button'); if (b2) { b2.style.margin = '8px 0'; det.appendChild(b2); } } }
    }
    /* „Jutro” przy własnych wpisach */
    v.querySelectorAll('[data-kcd]').forEach(function (c) {
      var r = c.closest('.dis'); if (!r || r.querySelector('.sb-j') || typeof calMy !== 'function') return;
      var j = mk('button', 'btn g sm sb-j', 'Jutro'); j.type = 'button'; j.setAttribute('aria-label', 'Przełóż na jutro');
      j.onclick = function () { var e = calMy().filter(function (x) { return x.id === c.dataset.kcd; })[0]; if (!e) return; e.d = addDays(TOD(), 1); save(); if (typeof calp === 'function') calp(); };
      var ed = r.querySelector('[data-ked]'); r.insertBefore(j, ed || null);
    });
  }

  /* ---- Moje zadania ---- */
  function mtk(v) {
    var sel = v.querySelector('#mtkw');
    if (sel && !v.querySelector('.kpis')) {
      var saved = ''; try { saved = K.get('bos_mtkw') || ''; } catch (e) { }
      if (saved && !sel.value && [].some.call(sel.options, function (o) { return o.value === saved; }) && typeof MTK !== 'undefined' && !MTK.who) { MTK.who = saved; if (typeof mtkp === 'function') mtkp(); return; }
      var pr = [].slice.call(v.querySelectorAll(':scope>p')).filter(function (p) { return /nie jest przypisane/.test(p.textContent); })[0];
      if (pr) pr.innerHTML = 'To konto nie jest przypisane do osoby w zespole. Wybierz, czyje zadania chcesz zobaczyć. Wybór zostanie zapamiętany na tym urządzeniu.';
      var box = mk('div', 'sb-ppl'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Osoby z zespołu');
      [].slice.call(sel.options).forEach(function (o) { if (!o.value) return; var b = mk('button', 'btn g sm'); b.type = 'button'; b.textContent = o.value; b.style.minHeight = '44px'; b.onclick = function () { try { K.set('bos_mtkw', o.value); } catch (e) { } sel.value = o.value; sel.dispatchEvent(new Event('change')); }; box.appendChild(b); });
      var row = sel.closest('.row'); if (row) { row.parentNode.insertBefore(box, row); row.hidden = true; }
      return;
    }
    /* grupy czasowe + szybkie „Zrobione” */
    var rows = [].slice.call(v.querySelectorAll(':scope>.dis')), t = TOD(), wk = addDays(t, 7), seen = {};
    rows.forEach(function (r) {
      var sm = r.querySelector('small'), m = sm && /termin\s*(\d{4}-\d{2}-\d{2})/.exec(sm.textContent), d = m ? m[1] : '';
      var s = r.querySelector('select[data-mtks]'), done = s ? s.value === 'Gotowe' : /Gotowe/.test(r.textContent);
      var g = done ? 'Gotowe' : !d ? 'Bez terminu' : d < t ? 'Po terminie' : d === t ? 'Dziś' : d <= wk ? 'W tym tygodniu' : 'Później';
      if (!seen[g]) { seen[g] = 1; var h = mk('h3', 'sb-gh' + (g === 'Po terminie' ? ' bad' : '')); h.textContent = g; r.parentNode.insertBefore(h, r); }
      r.style.marginTop = '6px';
      if (s && !done && !r.querySelector('.sb-ok')) { var b = mk('button', 'btn g sm sb-ok', 'Zrobione'); b.type = 'button'; b.onclick = function () { s.value = 'Gotowe'; s.dispatchEvent(new Event('change')); }; r.insertBefore(b, r.querySelector('[data-mtko]')); }
    });
    var lead = [].slice.call(v.querySelectorAll(':scope>.row')); /* filtry w jednym wierszu bez zmian */
  }

  /* ---- Moje wnioski ---- */
  function wnk(v) {
    v.querySelectorAll('.wng .ic').forEach(function (e) {
      var nm = (e.parentElement.querySelector('b') || {}).textContent || '', k = 'wtd';
      WNI.some(function (r) { if (r[0].test(nm)) { k = r[1]; return true; } });
      e.innerHTML = ico(k); e.style.fontSize = '0';
    });
    v.querySelectorAll('.wnr .pill').forEach(function (p) {
      if (p.dataset.si) return; p.dataset.si = '1';
      var nm = strip(p.textContent), k = 'wtd'; WNI.some(function (r) { if (r[0].test(nm)) { k = r[1]; return true; } });
      p.innerHTML = ico(k) + esc_(nm);
    });
    /* czas oczekiwania */
    v.querySelectorAll('.wnr').forEach(function (r) {
      var mt = r.querySelector('.mt'); if (!mt || mt.dataset.w) return; mt.dataset.w = '1';
      var m = /złożono (\d{4}-\d{2}-\d{2})/.exec(mt.textContent), pend = /Oczekuje/i.test(r.querySelector('.ac') ? r.querySelector('.ac').textContent : '');
      if (m && pend) { var n = Math.round((new Date(TOD() + 'T12:00:00') - new Date(m[1] + 'T12:00:00')) / 864e5); mt.insertAdjacentHTML('beforeend', ' · <span' + (n >= 7 ? ' class="sb-w"' : '') + '>czeka ' + (n <= 0 ? 'od dziś' : n === 1 ? '1 dzień' : n + ' dni') + '</span>'); }
    });
    /* jeden punkt wejścia: „Złóż nowy wniosek” nad listą, bez dublującego przycisku */
    var h = [].slice.call(v.querySelectorAll(':scope>h3.sec')).filter(function (x) { return /Złóż nowy wniosek/.test(x.textContent); })[0], grid = h && h.nextElementSibling;
    var nn = v.querySelector('#wnn'), nrow = nn && nn.parentElement;
    if (h && grid && grid.classList.contains('wng') && nrow) {
      var tabs = v.querySelector('[data-wf]'), trow = tabs && tabs.parentElement, ref = trow ? trow : nrow.nextElementSibling;
      var after = trow ? trow.nextSibling : ref; v.insertBefore(h, after); v.insertBefore(grid, after); nrow.hidden = true;
      if (trow) v.insertBefore(trow, v.querySelector('#tut') ? v.querySelector('#tut').nextSibling : v.firstChild);
      h.style.marginTop = '4px';
      if (innerWidth <= 820 && v.querySelector('.wnr')) { var dt = mk('details'); var sm = mk('summary'); sm.style.cssText = 'cursor:pointer;font-weight:600;padding:10px 0'; sm.textContent = 'Złóż nowy wniosek'; dt.appendChild(sm); h.parentNode.insertBefore(dt, h); dt.appendChild(grid); h.remove(); }
    }
  }

  /* licznik wniosków do rozpatrzenia przy ikonie w menu */
  function badge() {
    try {
      var b = document.querySelector('#side .nav[data-p="wnk"]'); if (!b) return;
      var ok = ['Administrator', 'Prezes', 'HR'].indexOf(S.role) >= 0 && S.biz; var n = 0;
      if (ok) { n = (S.biz.wnk || []).filter(function (w) { return w.st === 'Oczekuje' ; }).length + (Array.isArray(S.biz.lv) ? S.biz.lv.filter(function (l) { return l.st === 'Oczekuje'; }).length : 0); }
      var c = b.querySelector('.sb-n2'); if (!n) { if (c) c.remove(); return; }
      if (!c) { c = mk('span', 'sb-n'); c.classList.add('sb-n2'); b.appendChild(c); }
      if (c.textContent !== String(n)) c.textContent = n;
      var al = 'Do rozpatrzenia: ' + n; if (c.getAttribute('aria-label') !== al) c.setAttribute('aria-label', al);
    } catch (e) { }
  }

  function organize() {
    badge();
    var p = S && S.panel; if (!PANELS_[p] || S.setup || !S.biz) return;
    var v = K.el('view'); if (!v) return;
    if (v.querySelector('#subM')) { if (v.querySelector('#tut:not(.sb-tut)')) { try { tutor(v, p); } catch (e) { } } return; }
    try { tutor(v, p); if (p === 'wtd') wtd(v); else if (p === 'cal') cal(v); else if (p === 'mtk') mtk(v); else if (p === 'wnk') wnk(v); } catch (e) { if (window.console) console.warn('sub', e); }
    if (!v.querySelector('#subM')) { var m = mk('i'); m.id = 'subM'; m.hidden = true; v.appendChild(m); }
  }

  var tm = 0;
  var ob = new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; organize(); }, 140); });
  var start = function () { var m = document.body; ob.observe(m, { childList: true, subtree: true }); organize(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.bosSub = { organize: organize };
})();
