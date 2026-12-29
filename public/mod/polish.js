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
    '.dis.es{display:block;text-align:center;padding:28px 20px;border-style:dashed}',
    /* szkielet */
    '.sk-b{display:block;border-radius:12px;min-height:14px;background:linear-gradient(90deg,color-mix(in srgb,var(--ink) 6%,transparent) 25%,color-mix(in srgb,var(--ink) 12%,transparent) 50%,color-mix(in srgb,var(--ink) 6%,transparent) 75%);background-size:200% 100%}',
    '@media(prefers-reduced-motion:no-preference){.sk-b{animation:sk 1.4s linear infinite}}',
    '.sk-r{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}.sk-r .sk-b:first-child{flex:none;width:40px;height:40px;border-radius:50%}.sk-r>div{flex:1;min-width:0;display:grid;gap:8px}',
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
  var isEmpty = function (e) { return e.classList.contains('empty') || /^(Brak|Nie ma|Pusto|Jeszcze nie)\b/i.test((e.textContent || '').trim()); };
  function emptyUp() {
    var v = document.getElementById('view'); if (!v) return;
    var cands = [].slice.call(v.querySelectorAll('.empty,.dis')).filter(function (e) { return isEmpty(e) && !e.querySelector('button,a,input,select,textarea') && e.children.length <= 1; });
    var fresh = cands.filter(function (e) { return !e.hasAttribute('data-es'); }); if (!fresh.length) return;
    /* następny krok tylko wtedy, gdy cały moduł jest pusty (jedna pusta lista, brak tabel z danymi) */
    var lone = cands.length === 1 && v.querySelectorAll('table.tb tr').length < 2, act = lone ? mainAction() : null;
    fresh.forEach(function (e) {
      e.setAttribute('data-es', '1');
      var tx = (e.textContent || '').trim(), m = tx.match(/^(.+?[.!?])\s+(.+)$/), title = (m ? m[1] : tx).replace(/[.!?]$/, ''), hint = m ? m[2] : 'Gdy coś dodasz, zobaczysz to tutaj.';
      e.classList.add('es');
      e.innerHTML = '<span class="es-h">' + esc(title) + '</span><span class="es-p">' + esc(hint) + '</span>' + (act ? '<button type="button" class="btn es-b" data-esb="1">' + esc(act.textContent.trim().replace(/^\+\s*/, '')) + '</button>' : '');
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

  var pend = 0;
  function run() { pend = 0; try { dates(); numcols(); emptyUp(); } catch (e) { if (window.console) console.warn('polish', e); } }
  function sched() { if (!pend) { pend = 1; (window.requestAnimationFrame || setTimeout)(run, 80); } }
  /* #view jest odtwarzany przy każdym renderze, więc obserwujemy body (z ograniczeniem do jednej klatki) */
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); sched();
  window.bosPolish = { numcols: numcols, emptyUp: emptyUp, dates: dates, fmtText: fmtText };
})();
