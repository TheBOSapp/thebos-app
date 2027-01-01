/* Dopracowanie wyglądu: cyfry tabelaryczne, wyrównanie kolumn liczbowych, stany puste z następnym krokiem,
   szkielety ładowania (bez kółka) i sekcje „Więcej opcji” (stopniowe ujawnianie).
   - Cyfry: font-variant-numeric: tabular-nums w widoku, oknach, pasku górnym i dolnym, więc kolumny kwot, liczniki
     i czasy nie „tańczą”. Kolumny tabel, w których prawie wszystkie komórki to liczby lub kwoty, są wyrównane do prawej
     (nagłówek też; pomijane są kolumny typu telefon, NIP, numer, IBAN, VIN, kod).
   - Daty: na ekranie zawsze DD.MM.RRRR (w danych RRRR-MM-DD).
   - Stan pusty (.empty albo .dis zaczynające się od „Brak…”): tytuł = pierwsze zdanie, podpowiedź = reszta (albo
     „Gdy coś dodasz, zobaczysz to tutaj.”), a jeśli w widoku jest przycisk główny typu „Dodaj/Nowy/Wystaw/Utwórz”,
     pod spodem pojawia się jego odpowiednik jako jedyny następny krok.
   - Szkielet: K.skel(n, wysokość) i K.skelRows(n); kształt zgodny z docelowymi wierszami, bez skoku układu.
     Przy ograniczonym ruchu shimmer jest wyłączony (zostaje stały jasny blok).
   - K.more(etykieta, html, otwarte): zwijana sekcja zaawansowanych pól w formularzu. */
(function () {
  'use strict';
  var K = window.bosK || (window.bosK = {});
  var ICONS = {
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/><circle cx="12" cy="12" r="6.6"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>', arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    sort: '<path d="M8 19V5M4.5 8.5L8 5l3.5 3.5M16 5v14M12.5 15.5L16 19l3.5-3.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    starOn: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    play: '<path d="M7 5l12 7-12 7z"/>', pause: '<path d="M8.5 5v14M15.5 5v14"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'
  };
  var GLYPH = { '⚙': 'gear', '⚙️': 'gear', '▲': 'up', '▼': 'down', '↑': 'arrowUp', '↓': 'arrowDown', '↑↓': 'sort', '✕': 'x', '×': 'x', '☆': 'star', '★': 'starOn' };
  var NAMES = { gear: 'Ustawienia', up: 'Przenieś wyżej', down: 'Przenieś niżej', arrowUp: 'Przenieś wyżej', arrowDown: 'Przenieś niżej', sort: 'Odwróć kolejność', x: 'Usuń lub zamknij', star: 'Dodaj do ulubionych', starOn: 'Usuń z ulubionych' };
  function icons() {
    var all = document.getElementsByTagName('button');
    for (var i = 0; i < all.length; i++) {
      var b = all[i], t = b.firstElementChild ? '' : b.textContent.trim(), k = t && t.length < 3 ? GLYPH[t] : null;
      if (k) {
        if (b.getAttribute('data-ic') !== k) b.setAttribute('data-ic', k);
        if (!b.getAttribute('aria-label') && !b.title) b.setAttribute('aria-label', NAMES[k]);
      } else if (b.hasAttribute('data-ic') && !(b.firstElementChild && GLYPH[b.textContent.trim()])) b.removeAttribute('data-ic');
    }
  }
  var css = document.createElement('style');
  css.textContent = [
    '#view,#sheetc,#tbar,.bnav,#prcT,.sb-n,.sb-n2,.kpi,td,th{font-variant-numeric:tabular-nums}',
    /* jedna skala: karty 16 px, pola i przyciski 12 px, nagłówek sekcji 17 px z tym samym odstępem */
    'html body #view .kpi,html body #view .chart,html body #view .card,html body #view .dis,html body #view .empty,html body #view table.fit-c tr{border-radius:16px}',
    'html body #view .btn:not(.seg>.btn),html body #sheetc .btn:not(.seg>.btn),html body #view select,html body #sheetc select,html body #view input:not([type=checkbox]):not([type=radio]):not([type=range]),html body #sheetc input:not([type=checkbox]):not([type=radio]):not([type=range]),html body #view textarea,html body #sheetc textarea{border-radius:12px}',
    'html body #view h3.sec{font-size:17px;font-weight:600;margin:24px 0 10px;line-height:1.3}',
    'html body #view h3.sec:first-child{margin-top:0}',
    'table.tb th.num,table.tb td.num,.tb th.num,.tb td.num{text-align:right}',
    /* stan pusty z następnym krokiem */
    '.es-h{display:block;font-weight:700;font-size:16px;color:var(--ink);margin:0 0 4px}.es-p{display:block;color:var(--mut);max-width:42ch;margin:0 auto}',
    '.es-b{margin-top:14px;min-height:44px}',
    'html body #view .kpi b{white-space:nowrap}html body #view .kpi b.bos-sm{font-size:18px}',
    'html body #view .kpis.bos-zero{display:none!important}',
    'html body #view p.bos-long:not(.open){display:none}',
    'html body #view table.tb :is(th,td).xc{display:none!important}#view td[data-sub]::after{content:attr(data-sub);display:block;font-size:12px;color:var(--mut)}#view table.tb td:has(>.rw-more){white-space:nowrap}',
    '.bos-i{background:none;border:0;padding:4px 0;min-height:32px;margin:0 0 8px;color:var(--mut);font:inherit;font-size:13px;cursor:pointer;display:block}.bos-i:hover{color:var(--ink)}@media(pointer:coarse){.bos-i{min-height:44px}}',
    '.dis.es{display:block;text-align:center;padding:28px 20px;border-style:dashed}',
    /* szkielet */
    '.sk-b{display:block;border-radius:12px;min-height:14px;background:linear-gradient(90deg,color-mix(in srgb,var(--ink) 6%,transparent) 25%,color-mix(in srgb,var(--ink) 12%,transparent) 50%,color-mix(in srgb,var(--ink) 6%,transparent) 75%);background-size:200% 100%}',
    '@media(prefers-reduced-motion:no-preference){.sk-b{animation:sk 1.4s linear infinite}}',
    '.sk-r{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}.sk-r .sk-b:first-child{flex:none;width:40px;height:40px;border-radius:50%}.sk-r>div{flex:1;min-width:0;display:grid;gap:8px}',
    /* jeden zestaw cienkich ikon zamiast znaków ⚙ ▲ ▼ ↑ ↓ ✕ ★ (tekst zostaje w DOM, czytniki i kod go widzą) */
    'html body button[data-ic]{font-size:0!important}button[data-ic]::after,button[data-ico]::before{content:"";display:inline-block;width:18px;height:18px;flex:none;background:currentColor;vertical-align:-4px;-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat}button[data-ico]::before{margin-right:8px;width:16px;height:16px;vertical-align:-3px}',
    Object.keys(ICONS).map(function (k) { return '[data-ic="' + k + '"],[data-ico="' + k + '"]{--i:url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="' + (k === 'starOn' ? '#000' : 'none') + '" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + ICONS[k] + '</svg>') + '")}'; }).join(''),
    /* strzałka sekcji zamiast systemowego trójkąta */
    '#view details:not([class])>summary,#sheetc details:not([class])>summary{list-style:none;cursor:pointer}#view details:not([class])>summary::-webkit-details-marker,#sheetc details:not([class])>summary::-webkit-details-marker{display:none}',
    '#view details:not([class])>summary:not([style*="display:flex"])::before,#sheetc details:not([class])>summary:not([style*="display:flex"])::before{content:"";display:inline-block;width:6px;height:6px;margin:0 10px 1px 2px;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:rotate(-45deg);transition:transform .2s}',
    '#view details[open]:not([class])>summary::before,#sheetc details[open]:not([class])>summary::before{transform:rotate(45deg)}',
    /* lżejsze powierzchnie: cienkie ramki, miękki cień, więcej powietrza */
    'html body #view .kpi,html body #view .chart,html body #view .card,html body #view table.fit-c tr{border-color:color-mix(in srgb,var(--ink) 7%,transparent)!important;box-shadow:0 1px 2px rgba(0,0,0,.03),0 6px 20px rgba(0,0,0,.045)}',
    'html body #view .chart .kpi,html body #view .card .kpi,html body #view .chart table.fit-c tr{box-shadow:none}',
    'html body #view .kpis{gap:12px}',
    'html body table.tb td,html body table.tb th{border-color:color-mix(in srgb,var(--ink) 8%,transparent)}',
    '@media(min-width:821px){html body #view .chart{padding:18px 20px}html body #view .kpi{padding:16px 18px}}',
    '@media(min-width:821px) and (pointer:fine){html body #view .ap-bar .btn,html body #view .ap-bar select,html body #view .ap-bar input{min-height:34px;height:34px;font-size:13.5px}}',
    /* tablet: węższe menu boczne; bardzo szeroki monitor: treść nie rozlewa się na całą szerokość */
    '@media(min-width:821px) and (max-width:1100px){body:not(.sb-rail) .app{--sw:232px}html body #view .kpi b{font-size:22px;white-space:nowrap}html body #view .kpi>span:first-child{padding-right:18px}}',
    '@media(min-width:2000px){html body #view{max-width:1760px;margin-left:auto;margin-right:auto}}',
    /* telefon: szukanie w osobnym rzędzie */
    '@media(max-width:820px){html body #view .ap-bar input[type=search]{flex:1 1 100%}html body #view .ap-bar select{flex:1 1 0}}',
    /* telefon: filtry jako arkusz od dołu */
    '.af-bg,.af-head{display:none}',
    '@media(max-width:820px){details.ap-filters[open]>summary{margin-bottom:0!important}details.ap-filters[open]>.af-bg{display:block;position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.32)}' +
      'details.ap-filters>.af-body{position:fixed;left:0;right:0;bottom:0;z-index:41;max-height:78vh;overflow:auto;overscroll-behavior:contain;background:var(--sf);color:var(--ink);border-radius:22px 22px 0 0;box-shadow:0 -8px 40px rgba(0,0,0,.2);padding:0 16px calc(16px + env(safe-area-inset-bottom,0px))}' +
      'details.ap-filters>.af-body>.af-head{display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;background:var(--sf);padding:14px 0 10px;margin-bottom:8px;z-index:1}.af-head b{font-size:17px}}',
    '@media(max-width:820px) and (prefers-reduced-motion:no-preference){details.ap-filters[open]>.af-body{animation:af-up .28s cubic-bezier(.2,.9,.25,1)}details.ap-filters[open]>.af-bg{animation:af-fade .2s}}@keyframes af-up{from{transform:translateY(100%)}}@keyframes af-fade{from{opacity:0}}',
    /* stopniowe ujawnianie */
    'details.pd-more{margin:16px 0 0;border:1px solid var(--line);border-radius:14px;background:var(--sf)}',
    'details.pd-more>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:48px;padding:10px 14px;font-weight:600;color:var(--acp);border-radius:14px}',
    'details.pd-more>summary::-webkit-details-marker{display:none}details.pd-more>summary::after{content:"";width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .2s;flex:none}',
    'details.pd-more[open]>summary::after{transform:rotate(-135deg) translateY(-2px)}',
    'details.pd-more>summary small{display:block;color:var(--mut);font-weight:400;font-size:12px;margin-top:2px}',
    'details.pd-more>summary>.pd-t{flex:1;min-width:0}',
    'details.pd-more>.pd-b{padding:0 14px 14px}',
    '@media(prefers-reduced-motion:reduce){details.pd-more>summary::after{transition:none}}',
    /* szkielet startowy zamiast kółka */
    '#bosBoot .bb{display:grid;grid-template-columns:240px 1fr;gap:0;width:100%;height:100%}',
    '#bosBoot .bb>div:first-child{padding:20px;border-right:1px solid var(--line,rgba(0,0,0,.08));display:grid;gap:14px;align-content:start}',
    '#bosBoot .bb>div:last-child{padding:24px;display:grid;gap:16px;align-content:start}#bosBoot .bk{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}',
    '@media(max-width:820px){#bosBoot .bb{grid-template-columns:1fr}#bosBoot .bb>div:first-child{display:none}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---- szkielet ---- */
  K.skel = function (n, h) { return '<div aria-busy="true" aria-label="Ładowanie">' + Array.apply(null, Array(n || 3)).map(function () { return '<span class="sk-b" aria-hidden="true" style="height:' + (h || 64) + 'px;margin:10px 0"></span>'; }).join('') + '</div>'; };
  K.skelRows = function (n) { return '<div aria-busy="true" aria-label="Ładowanie">' + Array.apply(null, Array(n || 4)).map(function () { return '<div class="sk-r" aria-hidden="true"><span class="sk-b"></span><div><span class="sk-b" style="height:14px;width:60%"></span><span class="sk-b" style="height:12px;width:38%"></span></div></div>'; }).join('') + '</div>'; };
  var boot = document.getElementById('bosBoot');
  if (boot && boot.firstElementChild && boot.firstElementChild.tagName === 'I') {
    boot.innerHTML = '<div class="bb" aria-hidden="true"><div><span class="sk-b" style="height:40px"></span><span class="sk-b" style="height:36px"></span><span class="sk-b" style="height:28px;width:70%"></span><span class="sk-b" style="height:28px;width:80%"></span><span class="sk-b" style="height:28px;width:60%"></span></div><div><span class="sk-b" style="height:34px;width:40%"></span><div class="bk"><span class="sk-b" style="height:110px"></span><span class="sk-b" style="height:110px"></span><span class="sk-b" style="height:110px"></span></div><span class="sk-b" style="height:260px"></span></div></div>';
  }

  /* ---- stopniowe ujawnianie ---- */
  K.more = function (label, html, open, hint) {
    return '<details class="pd-more"' + (open ? ' open' : '') + ' data-keep><summary><span class="pd-t">' + label + (hint ? '<small>' + hint + '</small>' : '') + '</span></summary><div class="pd-b">' + html + '</div></details>';
  };

  /* ---- kolumny liczbowe ---- */
  var NUMRE = /^[−\-+]?\s*\d[\d\s .,]*\s*(zł|PLN|EUR|€|USD|%|szt\.?|m2|m²|m3|m³|mb|kg|t|h|godz\.?|km|l)?$/i;
  var DATERE = /^\d{1,2}[./]\d{1,2}[./]\d{2,4}$|^\d{4}-\d{2}-\d{2}/;
  var SKIPH = /telefon|nip|numer|nr\b|iban|konto|vin|rejestr|kod|pesel|imei|lp\.?$|^l\.p\./i;
  function numcols() {
    var v = document.getElementById('view'); if (!v) return;
    v.querySelectorAll('table.tb').forEach(function (t) {
      if (t.__num === t.rows.length) return; t.__num = t.rows.length;
      var rows = [].slice.call(t.rows); if (rows.length < 2) return;
      var heads = [].slice.call(rows[0].cells);
      heads.forEach(function (h, c) {
        var hd = (h.textContent || '').trim(); if (SKIPH.test(hd)) return;
        var n = 0, tot = 0;
        for (var r = 1; r < rows.length && r < 41; r++) {
          var cell = rows[r].cells[c]; if (!cell || cell.colSpan > 1) continue;
          var x = (cell.textContent || '').trim(); if (!x || x === '—' || x === '-') continue;
          tot++; if (!DATERE.test(x) && NUMRE.test(x)) n++;
        }
        var on = tot >= 2 && n / tot >= .85;
        h.classList.toggle('num', on);
        for (var r2 = 1; r2 < rows.length; r2++) { var cc = rows[r2].cells[c]; if (cc && cc.colSpan === 1) cc.classList.toggle('num', on); }
      });
    });
  }

  /* ---- stany puste ---- */
  var ACT = /^(\+\s*)?(Dodaj|Nowy|Nowa|Nowe|Wystaw|Utwórz|Zgłoś|Załóż)(?![a-ząćęłńóśźż])/i;
  function mainAction(scope) {
    var b = [].slice.call((document.getElementById('view') || document).querySelectorAll('.btn:not(.g):not(.del):not(:disabled)')).filter(function (x) { return !x.closest('.empty,.dis.es') && ACT.test((x.textContent || '').trim()) && x.offsetParent; })[0];
    return b || null;
  }
  var isEmpty = function (e) { var t = (e.textContent || '').trim(); return e.classList.contains('empty') || /^(Brak|Nie ma|Pusto|Jeszcze nie)(?![a-ząćęłńóśźż])/i.test(t) || (t.length < 120 && / nie ma jeszcze /i.test(t)); };
  function emptyUp() {
    var v = document.getElementById('view'); if (!v) return;
    var cands = [].slice.call(v.querySelectorAll('.empty,.dis,.card')).filter(function (e) { return isEmpty(e) && !e.querySelector('button,a,input,select,textarea') && e.children.length <= (e.classList.contains('card') ? 0 : 1); });
    var fresh = cands.filter(function (e) { return !e.hasAttribute('data-es'); }); if (!fresh.length) return;
    /* następny krok tylko wtedy, gdy cały moduł jest pusty (jedna pusta lista, brak tabel z danymi) */
    var lone = cands.length === 1 && v.querySelectorAll('table.tb tr').length < 2, act = lone && !v.querySelector('.pwhd') ? mainAction() : null;   /* w projekcie przycisk dodawania jest już u góry */
    fresh.forEach(function (e) {
      e.setAttribute('data-es', '1');
      var h3 = e.querySelector('h3'), tx = (e.textContent || '').trim(), m = h3 ? [tx, h3.textContent.trim(), tx.slice(h3.textContent.length).trim()] : tx.match(/^(.+?[.!?])\s+(.+)$/), title = (m ? m[1] : tx).replace(/[.!?]$/, ''), hint = (m && m[2]) || '';
      e.classList.add('es', 'empty');
      e.innerHTML = '<span class="es-h">' + esc(title) + '</span>' + (hint ? '<span class="es-p">' + esc(hint) + '</span>' : '') + (act ? '<button type="button" class="btn es-b" data-esb="1">' + esc(act.textContent.trim().replace(/^\+\s*/, '')) + '</button>' : '');
      var pb = e.querySelector('[data-esb]'); if (pb) pb.onclick = function () { act.click(); };
    });
  }

  /* ---- jeden format dat ---- */
  /* Dane trzymają daty jako RRRR-MM-DD; na ekranie wszędzie DD.MM.RRRR. Zmienia tylko tekst widoczny (nie pola,
     listy wyboru ani treści do edycji). Daty sklejone z nazwą (np. plik kopia-2026-12-28) zostają. */
  var ISO = /(^|[^\w\/.-])(20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?![\w\/-])/g;
  var NOFMT = 'script,style,textarea,select,option,input,[contenteditable],pre,code';
  var fmtText = function (t) { return t.replace(ISO, '$1$4.$3.$2'); };
  function dates() {
    ['view', 'sheetc'].forEach(function (id) {
      var root = document.getElementById(id); if (!root) return;
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
      while ((n = w.nextNode())) { ISO.lastIndex = 0; if (ISO.test(n.nodeValue) && !n.parentElement.closest(NOFMT)) list.push(n); }
      list.forEach(function (x) { x.nodeValue = fmtText(x.nodeValue); });
    });
  }

  /* ---- kwoty: nigdy nie łamią się przed walutą, w kafelkach bez „,00” ---- */
  function amounts() {
    ['view', 'sheetc'].forEach(function (id) {
      var root = document.getElementById(id); if (!root) return;
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        var t = n.nodeValue; if (!/[ \u00a0](zł|PLN)|,00/.test(t) || n.parentElement.closest(NOFMT)) continue;
        var x = t.replace(/(\d|tys\.|mln) (?=(zł|PLN|tys\.|mln)(?![a-ząćęłńóśźż]))/g, '$1\u00a0');
        if (n.parentElement.closest('.kpi')) x = x.replace(/,00(?=\s*(zł|PLN))/g, '').replace(/PLN/g, 'zł');
        if (n.parentElement.matches('.kpi b')) x = x.replace(/^(\s*[-−]?)(\d[\d\s\u00a0]*)[\s\u00a0]tys\.[\s\u00a0]zł\s*$/, function (m, z, d) { return z + (parseInt(d.replace(/\D/g, ''), 10) * 1000).toLocaleString('pl-PL', { useGrouping: 'always' }).replace(/ /g, '\u00a0') + '\u00a0zł'; });
        if (x !== t) n.nodeValue = x;
      }
      root.querySelectorAll('.kpi b').forEach(function (b) {
        if (!b.classList.contains('bos-sm') && b.scrollWidth > b.clientWidth + 1 && b.clientWidth) b.classList.add('bos-sm');
      });
    });
  }

  /* ---- same zera nad pustą listą nic nie mówią ---- */
  function zeros() {
    var v = document.getElementById('view'); if (!v) return;
    var empty = !!v.querySelector('.empty:not([hidden])') && v.querySelectorAll('table.tb tr').length < 2;
    v.querySelectorAll('.kpis:not(.dg-k)').forEach(function (k) {
      var b = k.querySelectorAll('.kpi b');
      var off = empty && b.length > 0 && [].every.call(b, function (x) { return /^0([,.]0+)?(\s*(zł|PLN|%))?$/.test(x.textContent.trim()); });
      if (k.classList.contains('bos-zero') !== off) k.classList.toggle('bos-zero', off);
    });
  }

  /* ---- długie objaśnienia pod przyciskiem „Jak to działa” ---- */
  function longText() {
    var v = document.getElementById('view'); if (!v) return;
    v.querySelectorAll('p:not([id]):not([data-lt])').forEach(function (p) {
      p.setAttribute('data-lt', '1');
      var t = (p.textContent || '').trim();
      if (t.length < 100 || p.closest('.empty,.es,table,form,label,[data-keep],.sheet') || p.querySelector('button,a,input,select') || /\d[\s\u00a0]?\d{3}|uwaga|nie wolno|niebezpie/i.test(t) || (t.match(/\d+/g) || []).length > 2) return;   /* zdania z liczbami to dane, nie instrukcja */
      var b = document.createElement('button'); b.type = 'button'; b.className = 'bos-i'; b.textContent = 'ⓘ Jak to działa'; b.setAttribute('aria-expanded', 'false');
      b.onclick = function () { var o = p.classList.toggle('open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); };
      p.classList.add('bos-long'); p.parentNode.insertBefore(b, p);
    });
  }

  var pend = 0;
  function run() { pend = 0; try { dates(); amounts(); numcols(); emptyUp(); zeros(); longText(); icons(); } catch (e) { if (window.console) console.warn('polish', e); } }
  function sched() { if (!pend) { pend = 1; (window.requestAnimationFrame || setTimeout)(run, 80); } }
  /* #view jest odtwarzany przy każdym renderze, więc obserwujemy body (z ograniczeniem do jednej klatki) */
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); sched();
  window.bosPolish = { numcols: numcols, emptyUp: emptyUp, dates: dates, fmtText: fmtText };
})();
