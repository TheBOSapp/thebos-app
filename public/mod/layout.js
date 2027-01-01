/* Wspólny szkielet ekranu: te same elementy w tym samym miejscu na każdym panelu.
   - pasek strony: ‹ › ☆ po lewej, ⓘ po prawej;
   - pierwszy rząd treści: zakładki modułu (bez przewijania w bok, nadmiar w „Więcej”);
   - drugi rząd: główny przycisk i pozostałe działania, po prawej „Zakres”;
   - samouczek: okienko pod ⓘ, nie przesuwa treści;
   - menu boczne: nie przeskakuje po przełączeniu.
   To jedyne miejsce, które układa te elementy. Moduły (sub, work, panels, apple) dopracowują treść i są
   wywoływane stąd w jednej klatce, więc nie ma osobnych obserwatorów ani przeskoków.
   Przyciski działań zostają na miejscu w kodzie panelu (ukryte), a w drugim rzędzie powstają ich
   odpowiedniki, które klikają oryginał. Why: fragmenty ekranu (#iv, #fv, #lv) przerysowują się same,
   więc przeniesiony przycisk zostałby bez obsługi. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;

  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var mk = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var txt = function (e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); };

  /* zakładki: rysowane przez UI.tabs (data-ui-tab) oraz kilka rysowanych ręcznie */
  var TAB = '[data-ui-tab]:not([data-ui-tab="pwsg"]),[data-mt],[data-bt],[data-flv],[data-kv],[data-wy],[data-tab],[data-lt5]';
  var PRI = /^(\+\s*)?(Dodaj|Nowy|Nowa|Nowe|Wystaw|Utwórz|Zgłoś|Złóż|Zaproś|Wgraj|Rozpocznij|Importuj|Import)(\s|$)/i;
  /* przyciski wewnątrz tych elementów należą do treści i nie trafiają do rzędu działań */
  var INSIDE = '.ly-act,.ly-tabs,.card,.chart,table,.tk,.cg,.empty,.kpi,.stg,.pwnav,.pwhd,.pwsg,.sheet,.bos-note,.mn-g,.sb-qa,#cxbar,.dis,.an-goal,details:not(.ap-menu),.v8na';
  /* działanie poniżej nagłówka sekcji albo tabeli dotyczy tej sekcji i zostaje przy niej */
  var BLOCK = 'h2,h3,.sec,table,.chart,.tk,.cg,.stg';
  var BOXED = /(^|\s)(card|chart|dis|tk|empty|kpis|stg|cg|sheet|mn-g|pwsg)(\s|$)/;

  var HELP = {
    wtd: 'Wybierz akcję z listy. „Zrób teraz” otwiera właściwy edytor, „Dodaj do mojej listy” zapamiętuje ją na później.',
    cal: 'Dodaj własny wpis albo przejrzyj terminy: zaległe, dziś i później. „Otwórz” przenosi do źródła terminu.',
    mtk: 'Zadania przypisane do Ciebie z projektów i działalności bieżącej. Status zmienisz bezpośrednio na liście.',
    wnk: 'Wybierz rodzaj wniosku. Decyzję zobaczysz tu i w powiadomieniach.',
    wsz: 'Jedna tablica: wszystkie dostępne dla Ciebie projekty i działalność bieżąca z różnych sfer. Zawęź ją filtrami albo wyszukiwarką.',
    gen: 'Wpisy ogólne firmy, niezwiązane z żadnym projektem (np. faktura za oprogramowanie biurowe, koszty stałe, sprawy administracyjne). Grupy z alertami są rozwinięte.',
    prj: 'Projekty: zadania, godziny i budżet. Otwórz projekt, aby zobaczyć szczegóły.'
  };

  var css = document.createElement('style'); css.id = 'bosLayout';
  css.textContent = [
    'html body [data-ly-src],html body [data-ly-empty],html body [data-ly-off]{display:none!important}',
    /* jeden górny pasek: historia i ulubione obok ścieżki, pomoc przy powiadomieniach */
    'html .main>.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end!important;column-gap:8px;row-gap:6px}',
    'html .main>.top.ly-void{display:none!important}',
    'html body #tbar>.bc{flex:0 1 auto!important;min-width:0}',
    '#tbar>.ly-sp{flex:1 1 0;min-width:0}',
    '#tbar>#bosNav{flex:none}',
    'html body #tbar>.bos-star{flex:none;margin:0;min-width:36px;min-height:40px}',
    '#tbar>.pill{flex:none}@media(max-width:1100px){#tbar>.pill{display:none}}',
    '#lyHelp{flex:none}#lyHelp[aria-expanded="true"]{background:var(--ac);border-color:var(--ac);color:#fff}',
    '@media(max-width:820px){html body #tbar>.bc{flex:1 1 0!important}#tbar>.ly-sp,#tbar #bosNavF{display:none}html body:has(.bnav) #tbar>#tbm{display:none}',
    'html body #tbar{gap:2px}html body #tbar .btn,html body #tbar #bosNav button{min-width:40px;width:40px;padding:0;justify-content:center}html body #tbar>.bos-star{min-width:32px;width:32px;padding:0}}',
    '@media(max-width:430px){html body:not(:has(#fab)) #tbar>.bos-star{display:none}html body #tbar>.bc b{font-size:15px}}',
    '@media(max-width:359px){html body:not(:has(#fab)) #tbar>#lyHelp{display:none}}',
    '@media(max-width:359px){html body #tbar>.bos-star{display:none}html body #tbar{gap:1px}html body #tbar .btn,html body #tbar #bosNav button,html body #tbar .avb{min-width:36px;width:36px}}',
    '#lyTip{position:fixed;z-index:60;box-sizing:border-box;width:360px;max-width:calc(100vw - 24px);max-height:60vh;overflow:auto;padding:14px 16px;background:var(--sf);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.2);font-size:14px;line-height:1.5}',
    '#lyTip p{margin:6px 0 12px}#lyTip .row{margin:0;gap:8px}',
    /* rząd zakładek */
    'html body #view>.ly-tabs{margin:0 0 12px!important;display:block;overflow:visible;border:0;padding:0}',
    'html .seg.ly-seg,html .pwsg .seg{display:flex;align-items:stretch}',
    'html .seg.ly-seg{width:fit-content}',
    'html .seg.ly-seg>.btn,html .pwsg .seg>.btn{min-height:36px}',
    '.ly-more>summary{box-sizing:border-box;height:100%;justify-content:center;min-height:36px;white-space:nowrap}',
    /* ciemny motyw: wybrana zakładka musi być wyraźnie jaśniejsza od tła przełącznika */
    '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .seg .btn:not(.g),:root:not([data-theme="light"]) .seg .btn[aria-selected="true"]{background:#48484a}}',
    ':root[data-theme="dark"] .seg .btn:not(.g),:root[data-theme="dark"] .seg .btn[aria-selected="true"]{background:#48484a}',
    'html body .seg .ly-more>summary.btn.g{background:transparent!important;color:var(--mut)!important;border-color:transparent!important;box-shadow:none!important}',
    'html .seg .ly-more>summary.btn:not(.g){background:var(--sf);color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.14)}',
    'html .seg .ly-more .ap-pop .btn{color:var(--ink);text-align:left;justify-content:flex-start}',
    '.pwnav .ly-more>summary{font-size:14px;padding:9px 14px}',
    '.ly-more .ap-pop{max-height:min(55vh,420px);overflow:auto;flex-wrap:nowrap}',
    '@media(max-width:560px){html .seg.ly-seg,html .pwsg .seg,html .tabbar .seg,html .pwnav{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));width:100%}html .seg.ly-seg>.btn,html .pwsg .seg>.btn,html .tabbar .seg>.btn,html .pwnav>button{white-space:normal;min-height:44px;padding:4px 2px;font-size:13px;line-height:1.2;overflow-wrap:break-word;min-width:0}.ly-more>summary{width:100%;min-height:44px}html .ly-more>summary.btn{white-space:normal;padding:4px 2px;font-size:13px;line-height:1.2;overflow-wrap:break-word;text-align:center}}',
    '@media(pointer:coarse){html .seg.ly-seg>.btn,.ly-more>summary,html .pwsg .seg>.btn{min-height:44px}}',
    /* rząd działań */
    'html body #view>.ly-act,html body #pwv>.ly-act{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 14px!important;border:0;padding:0;overflow:visible}',
    '.ly-act>#cxbar{order:9;margin:0 0 0 auto!important;flex:0 0 auto!important}',
    'html .ly-act>.btn,html .ly-act>.ap-menu>summary{min-height:40px;margin:0}',
    '@media(min-width:561px){html body .ly-act>.btn.ly-main{order:10;margin-left:auto!important}html body .ly-act>#cxbar{order:0;margin:0!important}}',
    '@media(pointer:coarse){html .ly-act>.btn,html .ly-act>.ap-menu>summary,.ly-act details.ap-scope>summary{min-height:44px}}',
    /* telefon: przycisk główny, „Więcej” i „Zakres” w jednym rzędzie */
    '@media(max-width:560px){html .ly-act>.btn,html .ly-act>.ap-menu{flex:0 0 auto;min-width:0;max-width:100%}html .ly-act>.btn.ly-main{flex:1 1 130px}.ly-act>.ap-menu>summary{justify-content:center}.ly-act>#cxbar{flex:0 0 auto!important;margin:0 0 0 auto!important}.ly-act .ap-scope>summary{width:auto}.ly-act .ap-scope>summary b.all{display:none}}',
    /* telefon: rozwinięte „Więcej” i „Zakres” zajmują szerokość rzędu, więc nie wychodzą poza ekran */
    '@media(max-width:560px){html body .ly-act{position:relative}html body .ly-act>.ap-menu,html body .ly-act>#cxbar,html body .ly-act details.ap-scope{position:static}html body .ly-act>.ap-menu>.ap-pop,html body .ly-act .ly-pop{left:0;right:0;top:100%;width:auto;min-width:0;max-width:none;margin-top:6px}}',
    /* telefon: niskie kafelki i uwagi, żeby lista zaczynała się na pierwszym ekranie (Pulpit bez zmian) */
    '@media(max-width:560px){#view .kpis:not(.dg-k){gap:8px!important;margin:0 0 10px!important}#view .kpis:not(.dg-k) .kpi{padding:8px 12px!important;min-width:0}#view .kpis:not(.dg-k) .kpi span,#view .kpis:not(.dg-k) .kpi em{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:0;line-height:1.25}#view .kpis:not(.dg-k) .kpi span{font-size:12px}#view .kpis:not(.dg-k) .kpi em{font-size:11px}#view .kpis:not(.dg-k) .kpi b{font-size:clamp(14px,4.4vw,17px)!important;line-height:1.3;white-space:normal;margin:0}#view .bos-note{padding:8px 12px!important;font-size:13px!important;margin-bottom:10px!important}}',
    /* „Zakres”: szczegóły w okienku, żeby nie przesuwały treści */
    'details.ap-scope{position:relative}details.ap-scope[open]>summary{margin:0}',
    '.ly-pop{position:absolute;z-index:30;top:calc(100% + 6px);right:0;box-sizing:border-box;width:max-content;min-width:250px;max-width:min(92vw,360px);max-height:60vh;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:12px;background:var(--sf);border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.18);color:var(--ink)}',
    '.ly-pop .row{margin:0;flex-wrap:wrap}',
    /* menu boczne: „Ostatnio” na końcu listy */
    '#bosRec{margin:8px 0 0;padding:8px 0 0;border-top:1px solid var(--line)}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- zakładki ---------- */
  function topLevel(r, v) {
    for (var x = r.parentElement; x && x !== v; x = x.parentElement) {
      if (x.id || x.tagName === 'DETAILS' || x.tagName === 'TABLE' || (typeof x.className === 'string' && BOXED.test(x.className))) return false;
    }
    return !!x;
  }
  function visible(e) { return e.getClientRects().length > 0; }
  function after(a, b) { return !a.contains(b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }
  function blockers(v) { return $$(BLOCK, v).filter(function (h) { return visible(h) && !h.closest('.ly-act,.ly-tabs,.kpis'); }); }

  function tabRow(v) {
    var bl = null, seen = [], found = null;
    $$('button', v).some(function (b) {
      if (!b.matches(TAB) || b.closest('.ly-tabs,.ly-act,.pwnav,.pwsg,details,.sheet,#cxbar')) return false;
      var row = b.closest('.row') || (b.parentElement.classList.contains('seg') ? b.parentElement : null);
      if (!row || !v.contains(row) || seen.indexOf(row) >= 0) return false;
      seen.push(row);
      /* rząd ukryty przez panel (np. stare zakładki w widoku projektu) zostaje ukryty */
      if (!topLevel(row, v) || hiddenByApp(row, v)) return false;
      bl = bl || blockers(v);
      if (bl.some(function (h) { return after(h, row); })) return false;
      if (tabButtons(row).length < 2) return false;
      found = row; return true;
    });
    return found;
  }
  function tabButtons(row) {
    return $$('button', row).filter(function (b) {
      if (b.matches(TAB)) return true;
      var p = b.parentElement; return p.classList.contains('seg') && !p.classList.contains('ui-vw') && !!p.querySelector(TAB);
    });
  }
  function tabKey(b) { return b.getAttribute('data-ui-tab') || [].map.call(b.attributes, function (a) { return a.name; }).filter(function (n) { return /^data-(mt|bt|flv|kv|wy|tab|lt5)$/.test(n); })[0] || ''; }
  /* uprawnienia do podzakładek (v8tabs) czytają przyciski z pierwszego rzędu; zapamiętaj je przed przeniesieniem */
  function keepRights(v) {
    var first = v.querySelector(':scope>.row'); if (!first || typeof V8VERB === 'undefined') return;
    var C = $$(':scope>button.btn.sm', first).filter(function (b) { return !V8VERB.test(txt(b)); });
    if (C.length > 1) C.forEach(function (b) { b.setAttribute('data-v8r', '1'); });
  }
  function tabs(v) {
    var box = v.querySelector(':scope>.ly-tabs'), row = tabRow(v);
    if (row) {
      var list = tabButtons(row), key = tabKey(list[0]);
      if (box && box.lyHome !== row) {
        /* inny zestaw zakładek niżej w panelu zostaje na miejscu; ten sam po przerysowaniu zastępuje poprzedni */
        if (box.dataset.key !== key || box.lyHome.isConnected) list = [];
        else { box.remove(); box = null; }
      }
      if (list.length) {
        keepRights(v);
        if (!box) {
          box = mk('div', 'row ly-tabs'); box.dataset.key = key; box.lyHome = row;
          var seg = mk('div', 'seg ly-seg'); seg.setAttribute('role', 'tablist'); box.appendChild(seg);
          v.insertBefore(box, v.firstChild);
        }
        var strip = box.firstChild, more = strip.querySelector(':scope>.ly-more');
        list.forEach(function (b) {
          b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', b.classList.contains('g') ? 'false' : 'true');
          strip.insertBefore(b, more);
        });
      }
    }
    if (box && v.firstElementChild !== box) v.insertBefore(box, v.firstChild);
    return box;
  }

  /* ---------- działania ---------- */
  function hiddenByApp(e, v) {
    for (var x = e; x && x !== v; x = x.parentElement) if (x.hidden || x.style.display === 'none') return true;
    if (e.closest('[data-ly-src],[data-ly-empty],details:not([open])')) return false;
    return !visible(e);
  }
  function plainRow(row) {
    return !$$('input:not([type=search]):not([type=hidden]):not([type=file]):not([type=checkbox]),textarea', row).some(function (i) { return !i.closest('.ap-menu'); });
  }
  function isAction(b) { return b.classList.contains('btn') && !b.matches(TAB) && !b.hasAttribute('aria-pressed') && !b.matches('[data-xp],[data-xt]') && !b.closest('.seg,.ui-vw'); }
  function collect(v) {
    var out = { list: [], menus: [], rows: [] };
    if (v.querySelector('.v8na,.pwnav,.pwhd')) return out;   /* w projekcie działania należą do modułu */
    var bl = null;
    $$('button.btn', v).forEach(function (b) {
      if (!PRI.test(txt(b)) || !isAction(b)) return;
      var menu = b.closest('details.ap-menu'), row = (menu || b).parentElement;
      row = row && row.closest('.row,.ap-tools');
      if (!row || !v.contains(row) || out.rows.indexOf(row) >= 0) return;
      var box = row.closest(INSIDE); if (box && v.contains(box)) return;
      if (!plainRow(row) || hiddenByApp(b, v)) return;
      bl = bl || blockers(v);
      if (bl.some(function (h) { return after(h, b); })) return;
      out.rows.push(row);
    });
    out.rows.forEach(function (row) {
      $$('button.btn', row).forEach(function (b) {
        if (!isAction(b) || hiddenByApp(b, v)) return;
        var menu = b.closest('details.ap-menu');
        if (!menu || !row.contains(menu)) { out.list.push(b); return; }
        var g = out.menus.filter(function (m) { return m.el === menu; })[0];
        if (!g) { g = { el: menu, label: txt(menu.querySelector('summary')), items: [] }; out.menus.push(g); }
        g.items.push(b);
      });
    });
    return out;
  }
  function proxy(src, cls) {
    var p = mk('button', 'btn sm ly-px' + cls, txt(src)); p.type = 'button';
    if (src.title) p.title = src.title;
    if (src.getAttribute('aria-label')) p.setAttribute('aria-label', src.getAttribute('aria-label'));
    p.disabled = src.disabled;
    p.addEventListener('click', function () {
      var o = p.lySrc; if ((!o || !o.isConnected) && p.dataset.lyId) o = K.el(p.dataset.lyId);
      var d = p.closest('details'); if (d) d.open = false;
      if (o) o.click();
    });
    return p;
  }
  function menuOf(label, btns) {
    var d = mk('details', 'ap-menu'), s = mk('summary', 'btn sm g', label), p = mk('div', 'ap-pop'); d.appendChild(s); d.appendChild(p);
    btns.forEach(function (b) { p.appendChild(proxy(b, ' g')); });
    return d;
  }
  function mark(set, attr, root) {
    $$('[' + attr + ']', root).forEach(function (e) { if (set.indexOf(e) < 0) e.removeAttribute(attr); });
    set.forEach(function (e) { if (!e.hasAttribute(attr)) e.setAttribute(attr, ''); });
  }
  function emptied(row) {
    return [].every.call(row.children, function (c) {
      return c.hasAttribute('data-ly-src') || c.hidden || c.style.display === 'none' || (c.tagName === 'INPUT' && /^(hidden|file)$/.test(c.type)) || /(^|\s)(sp|sb-sp)(\s|$)/.test(c.className) || (c.classList.contains('seg') && !c.children.length);
    });
  }
  function actions(v, tabsBox) {
    var c = collect(v), act = v.querySelector(':scope>.ly-act'), cx = v.querySelector('#cxbar');
    var main = c.list.filter(function (b) { return PRI.test(txt(b)) && !b.classList.contains('g'); })[0] || c.list.filter(function (b) { return PRI.test(txt(b)); })[0];
    var rest = c.list.filter(function (b) { return b !== main; });
    var list = (main ? [main] : []).concat(rest), extra = [];
    var menus = c.menus;
    if (window.matchMedia('(max-width:560px)').matches) {
      /* telefon: obok głównego najwyżej jeden przycisk; gdy jest ich więcej, wszystkie trafiają do „Więcej” */
      var other = menus.reduce(function (a, m) { return a.concat(m.items); }, rest.slice());
      if (other.length > 1) { list = main ? [main] : []; menus = []; extra = other; }
    } else {
      var isX = function (b) { return /^Eksport/.test(txt(b)); };
      extra = list.filter(isX); list = list.filter(function (b) { return !isX(b); });
      if (list.length > 3) { extra = list.slice(2).concat(extra); list = list.slice(0, 2); }
    }

    var src = c.list.slice();
    c.menus.forEach(function (m) { src = src.concat(m.items, [m.el]); });
    mark(src, 'data-ly-src', v);
    var gone = c.rows.concat($$('.ly-tabs', v).map(function (t) { return t.lyHome; }).filter(function (h) { return h && v.contains(h); })).filter(emptied);
    mark(gone, 'data-ly-empty', v);

    if (!list.length && !c.menus.length && !cx) { if (act) act.remove(); return; }
    var state = function (b) { return (b.id || '') + '~' + txt(b) + '~' + (b.disabled ? 1 : 0); };
    var sig = list.map(state).join('|') + '#' + (main && !main.classList.contains('g') ? 1 : 0) + '#' + menus.map(function (m) { return m.label + ':' + m.items.map(state).join(','); }).join('|') + '#' + extra.map(state).join('|');
    if (!act) { act = mk('div', 'row ly-act'); v.insertBefore(act, tabsBox ? tabsBox.nextSibling : v.firstChild); }
    if (act.dataset.sig !== sig) {
      [].slice.call(act.children).forEach(function (e) { if (e.id !== 'cxbar') e.remove(); });
      var bar = act.querySelector(':scope>#cxbar');
      list.forEach(function (b) { act.insertBefore(proxy(b, b === main ? ' ly-main' : ' g'), bar); });
      menus.forEach(function (m) { act.insertBefore(menuOf(m.label, m.items), bar); });
      if (extra.length) act.insertBefore(menuOf('Więcej', extra), bar);
      act.dataset.sig = sig;
    }
    /* po przerysowaniu części panelu odpowiedniki wskazują nowe oryginały */
    var all = list.slice(); menus.forEach(function (m) { all = all.concat(m.items); }); all = all.concat(extra);
    $$('.ly-px', act).forEach(function (p, i) { p.lySrc = all[i]; if (all[i] && all[i].id) p.dataset.lyId = all[i].id; });
    if (cx && cx.parentElement !== act) act.appendChild(cx);
    var want = tabsBox ? tabsBox.nextElementSibling : v.firstElementChild;
    if (want !== act) v.insertBefore(act, tabsBox ? tabsBox.nextSibling : v.firstChild);
  }

  /* rząd zakładek modułu otwartego projektu (#pwv): działania stają tuż pod nim */
  function modTabs(m) {
    var f = m.firstElementChild;
    if (f && f.classList.contains('ly-act')) f = f.nextElementSibling;
    return f && (f.matches('.pwsg,.tabbar,.seg') || f.querySelector(':scope>[data-ui-tab],:scope>.seg')) ? f : null;
  }

  /* ---------- nadmiar zakładek: bez przewijania w bok ---------- */
  function rowsOf(els) {
    var tops = els.map(function (e) { return e.offsetTop; }).sort(function (a, b) { return a - b; }), n = 0, last = -99;
    tops.forEach(function (t) { if (t - last > 10) { n++; last = t; } });
    return n;
  }
  function fit(box) {
    if (!box.clientWidth) return;
    var nav = box.classList.contains('pwnav');
    var btns = $$(':scope>button', box), more = box.querySelector(':scope>.ly-more');
    var on = function (b) { return nav ? b.classList.contains('on') : !b.classList.contains('g'); };
    var sig = box.parentElement.clientWidth + '|' + btns.map(function (b) { return txt(b) + (on(b) ? '*' : '') + (b.style.display === 'none' ? '-' : ''); }).join('|');
    if (box.dataset.lyFit === sig && !!more === !!box.querySelector(':scope>[data-ly-off]')) return;
    box.dataset.lyFit = sig;
    btns.forEach(function (b) { b.removeAttribute('data-ly-off'); });
    if (more) more.remove();
    var max = innerWidth <= 560 ? 3 : 2, shown = btns.filter(function (b) { return b.style.display !== 'none'; });
    var most = 6;   /* najwyżej sześć zakładek (z „Więcej”), reszta w menu */
    if (rowsOf(shown) <= max && shown.length <= most) return;
    more = mk('details', 'ap-menu r ly-more');
    var sum = mk('summary', 'btn sm g', 'Więcej'), pop = mk('div', 'ap-pop'); more.appendChild(sum); more.appendChild(pop); box.appendChild(more);
    var can = shown.filter(function (b) { return b.id !== 'pwset'; });
    var left = function () { return shown.filter(function (b) { return !b.hasAttribute('data-ly-off'); }).concat(more); };
    for (var i = can.length - 1; i > 0 && (rowsOf(left()) > max || left().length > most); i--) can[i].setAttribute('data-ly-off', '');
    can.forEach(function (b) {
      if (!b.hasAttribute('data-ly-off')) return;
      var p = mk('button', 'btn g sm', txt(b)); p.type = 'button'; p.onclick = function () { more.open = false; b.click(); }; pop.appendChild(p);
      if (on(b)) { sum.textContent = txt(b); sum.classList.remove('g'); }
    });
  }

  /* ---------- pasek strony i samouczek ---------- */
  var tipFor = null;
  function helpText() { return HELP[S.panel] || (typeof v5tips !== 'undefined' && v5tips[S.panel]) || 'Korzystaj z zakładek i przycisków u góry panelu.'; }
  function duties() {
    if (S.panel !== 'dash') return '';
    var m = typeof me === 'function' ? me() : null; if (!m) return '';
    return 'Twoje stanowisko: ' + m.role + '. ' + (m.duty.length ? 'Obowiązki: ' + m.duty.slice(0, 4).join('; ') + '.' : 'Przełożony nie dodał jeszcze obowiązków.');
  }
  function who() { return S.uid || S.role; }
  function closeHelp(seen) {
    var t = K.el('lyTip'); if (!t) return;
    t.remove();
    var h = K.el('lyHelp'); if (h) h.setAttribute('aria-expanded', 'false');
    if (seen && tipFor && S.biz) { var T = v5tut(), k = who() + '|' + tipFor; if (!T.seen[k]) { T.seen[k] = 1; save(); } }
    tipFor = null;
  }
  function place() {
    var t = K.el('lyTip'), h = K.el('lyHelp'); if (!t || !h) return;
    var r = h.getBoundingClientRect();
    t.style.top = Math.max(8, r.bottom + 8) + 'px';
    if (innerWidth <= 560) { t.style.left = '12px'; t.style.right = '12px'; t.style.width = 'auto'; }
    else { t.style.left = 'auto'; t.style.width = ''; t.style.right = Math.max(12, innerWidth - r.right) + 'px'; }
  }
  function openHelp() {
    closeHelp(false);
    var h = K.el('lyHelp'); if (!h || !S.biz) return;
    var T = v5tut(), off = !!T.off[who()], p = PANELS.filter(function (x) { return x[0] === S.panel; })[0];
    var t = mk('div'); t.id = 'lyTip'; t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', 'Jak działa ten panel');
    t.appendChild(mk('b', '', 'Jak działa ten panel' + (p ? ': ' + p[1] : '')));
    [helpText(), duties()].forEach(function (s) { if (s) t.appendChild(mk('p', '', s)); });
    var row = mk('div', 'row'), ok = mk('button', 'btn sm', 'Rozumiem'); ok.type = 'button'; ok.onclick = function () { closeHelp(true); }; row.appendChild(ok);
    if (!off) {
      var no = mk('button', 'btn g sm', 'Pomiń samouczki'); no.type = 'button';
      no.onclick = function () { closeHelp(true); T.off[who()] = true; save(); renderApp(); toast('Włączysz je w menu bocznym'); };
      row.appendChild(no);
    }
    t.appendChild(row); document.body.appendChild(t);
    tipFor = S.panel; h.setAttribute('aria-expanded', 'true'); place();
  }
  function pageBar() {
    var top = document.querySelector('.main>.top'), bar = K.el('tbar'); if (!top || !bar) return;
    var bc = bar.querySelector(':scope>.bc'); if (!bc) return;
    var h = K.el('lyHelp');
    if (!h) {
      h = mk('button', 'btn g tbi'); h.innerHTML = tic('info'); h.id = 'lyHelp'; h.type = 'button'; h.title = 'Jak działa ten panel';
      h.setAttribute('aria-label', 'Jak działa ten panel'); h.setAttribute('aria-expanded', K.el('lyTip') ? 'true' : 'false');
      h.onclick = function () { if (K.el('lyTip')) closeHelp(true); else openHelp(); };
    }
    /* kolejność: ☰ ‹ › ścieżka ☆ … Asystent ⓘ powiadomienia */
    var nav = K.el('bosNav'); if (nav && nav.nextElementSibling !== bc) bar.insertBefore(nav, bc);
    var star = document.querySelector('.main .bos-star'); if (star && bc.nextElementSibling !== star) bar.insertBefore(star, bc.nextSibling);
    var sp = bar.querySelector(':scope>.ly-sp'); if (!sp) sp = mk('span', 'ly-sp');
    var last = star || bc; if (last.nextElementSibling !== sp) bar.insertBefore(sp, last.nextSibling);
    var pill = top.querySelector(':scope .pill'); if (pill && !bar.querySelector(':scope>.pill')) bar.insertBefore(pill, sp.nextSibling);
    var ref = K.el('tbs') || K.el('tbp'); if (ref && h.previousElementSibling !== ref) bar.insertBefore(h, ref.nextSibling);
    var used = $$('button,select,a,input', top).some(function (e) { return e.id !== 'mn' && e.offsetParent !== null; });
    if (!used && !top.classList.contains('ly-void')) { top.classList.add('ly-void'); }
    else if (top.classList.contains('ly-void') && $$('button,select,a,input', top).some(function (e) { return e.id !== 'mn' && getComputedStyle(e).display !== 'none'; })) top.classList.remove('ly-void');
  }
  function firstVisit() {
    if (tipFor && tipFor !== S.panel) closeHelp(false);
    if (K.el('lyTip') || S.pv || !S.biz || document.body.classList.contains('bos-simple')) return;
    var T = v5tut(), w = who(), sh = K.el('sheet');
    if (T.off[w] || T.seen[w + '|' + S.panel] || (sh && sh.classList.contains('on'))) return;
    if (!HELP[S.panel] && !(typeof v5tips !== 'undefined' && v5tips[S.panel])) return;
    openHelp();
  }
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !K.el('lyTip') || e.target.closest('#lyTip,#lyHelp')) return;
    closeHelp(true);
  });

  /* nazwa ekranu jest już w górnym pasku: nagłówek o tej samej treści w panelu to powtórzenie */
  function oneTitle(v) {
    var t = document.querySelector('#tbar>.bc b'), h = v.querySelector('h1,h2');
    if (t && h && !h.closest('.sheet,.card,.empty') && txt(h) === txt(t) && !h.hasAttribute('data-ly-off')) h.setAttribute('data-ly-off', '');
  }

  /* ---------- jedna kolejka ---------- */
  var queued = 0, watched = null;
  var sizes = window.ResizeObserver ? new ResizeObserver(function () { schedule(); }) : null;
  function arrange() {
    if (S.setup || !S.biz) { closeHelp(false); return; }
    var v = K.el('view'); if (!v) return;
    if (sizes && watched !== v) { sizes.disconnect(); sizes.observe(v); watched = v; }
    pageBar();
    oneTitle(v);
    if (S.panel !== 'dash' && !document.body.classList.contains('bos-simple')) {
      var mod = v.querySelector('#pwv');
      if (mod) actions(mod, modTabs(mod)); else actions(v, tabs(v));
    }
    $$('.ly-seg,.pwnav,.pwsg .seg', v).forEach(fit);
    firstVisit();
  }
  function run() {
    queued = 0;
    [window.bosSub && window.bosSub.organize, window.bosWork && window.bosWork.organize, window.bosPanels && window.bosPanels.run, window.bosApple && window.bosApple.tune, arrange].forEach(function (f) {
      if (f) { try { f(); } catch (e) { console.error('układ', e); } }
    });
  }
  function schedule() { if (!queued) queued = requestAnimationFrame(run); }
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  /* po zmianie zakładki zakładki i pasek strony zostają w tym samym miejscu (przy przewiniętej stronie wracamy na górę) */
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#view .ly-tabs .btn') || e.target.closest('summary')) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      var box = document.querySelector('#view .ly-tabs'), main = document.querySelector('.main'); if (!box || !main) return;
      if (box.getBoundingClientRect().top < Math.max(0, main.getBoundingClientRect().top)) { main.scrollTop = 0; window.scrollTo(0, 0); }
    }); });
  }, true);
  window.addEventListener('resize', function () { place(); schedule(); });

  /* ---------- menu boczne nie przeskakuje ---------- */
  var pick = null, shown = null;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#side button'); if (!b) return;
    var k = ['p', 'mg', 'fp'].filter(function (n) { return b.dataset[n]; })[0]; if (!k) return;
    var sel = '[data-' + k + '="' + b.dataset[k] + '"]', side = K.el('side');
    pick = { sel: sel, i: $$(sel, side).indexOf(b), top: b.getBoundingClientRect().top, t: Date.now() };
  }, true);
  function keepSide(y, p) {
    if (window.bosFavs) window.bosFavs();   /* przypięte i ostatnie przed pomiarem */
    var sd = K.el('side'), tree = K.el('mntree'); if (!sd || !tree || S.setup) return;
    sd.style.scrollBehavior = 'auto';
    sd.scrollTop = y;
    var head = K.el('sbHead'), h = head ? head.offsetHeight : 0, el = p && Date.now() - p.t < 1500 && $$(p.sel, sd)[p.i];
    if (el) {
      /* kliknięta pozycja zostaje pod palcem; po rozwinięciu grupy widać jej pierwsze pozycje */
      sd.scrollTop += el.getBoundingClientRect().top - p.top;
      if (el.getAttribute('aria-expanded') === 'true') {
        var last = el, n = 0; while (last.nextElementSibling && n < 3) { last = last.nextElementSibling; n++; }
        var over = last.getBoundingClientRect().bottom - sd.getBoundingClientRect().bottom;
        if (over > 0) sd.scrollTop += Math.min(over, el.getBoundingClientRect().top - sd.getBoundingClientRect().top - h);
      }
    }
    /* przejście spoza menu: pokaż aktywną pozycję (także gdy sfera rozwinęła się chwilę później) */
    var on = tree.querySelector('.nav.on[data-p]');
    if (!el && on && shown !== S.panel) {
      var r = on.getBoundingClientRect(), s = sd.getBoundingClientRect();
      if (r.height && r.top < s.top + h) sd.scrollTop -= s.top + h - r.top;
      else if (r.height && r.bottom > s.bottom) sd.scrollTop += r.bottom - s.bottom;
    }
    if (el || on) shown = S.panel;
    sd.style.scrollBehavior = '';
  }
  var render = renderApp;
  renderApp = function () {
    var sd = K.el('side'), y = sd ? sd.scrollTop : 0, p = pick; pick = null;
    var out = render.apply(this, arguments);
    try { keepSide(y, p); } catch (e) { console.error('układ', e); }
    return out;
  };

  window.bosLayout = { schedule: schedule, run: run, closeHelp: closeHelp };
  schedule();
})();
