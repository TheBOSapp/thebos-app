/* Projekt: dawne „Narzędzia” rozdzielone na zakładki nowego paska modułów projektu.
   Zamiast osobnego widoku „Narzędzia” każdy moduł dostaje przełącznik widoków (segment) nad treścią:
   Pulpit (Moduły i fazy, Aktywność, Portfel, Automatyzacje), Zadania (Kanban, Eisenhower, RACI),
   Harmonogram (Fazy, Gantt, Kalendarz pracy, Kamienie milowe, Linia czasu), Ludzie (Obciążenie, Podwykonawcy),
   Finanse (Budżet, Rozliczenie, Inwestor), nowy moduł Rejestry (Ryzyka, Decyzje, Akceptacje, Problemy).
   Treść dawnych zakładek jest rysowana przez dotychczasowy kod (nic nie jest przepisywane), a tutaj tylko osadzana. */
(function () {
  'use strict';
  if (!window.__PW || !window.PDM || typeof pw_ws !== 'function') return;
  var PW = window.__PW.PW, PWM = window.__PW.PWM;

  var SEGS = {
    dash: { base: 'Pulpit', ex: [['Moduły i fazy', 'M'], ['Aktywność', 'L:Aktywność'], ['Portfel', 'L:Portfel'], ['Automatyzacje', 'L:Automatyzacje']] },
    tsk: { base: 'Zadania', ex: [['Kanban', 'L:Kanban'], ['Eisenhower', 'L:Eisenhower'], ['RACI', 'L:RACI']] },
    cal: { base: 'Kalendarz', ex: [['Gantt', 'L:Gantt'], ['Kalendarz pracy', 'L:Kal. pracy'], ['Kamienie milowe', 'L:Kamienie milowe'], ['Linia czasu', 'L:Linia czasu']] },
    ppl: { base: 'Ludzie', ex: [['Obciążenie', 'L:Obciążenie'], ['Podwykonawcy', 'L:Podwykonawcy']] },
    fin: { base: 'Finanse', ex: [['Budżet', 'L:Budżet'], ['Rozliczenie', 'L:Rozliczenie'], ['Inwestor', 'L:Inwestor']] },
    rej: { base: null, ex: [['Ryzyka', 'L:Ryzyka'], ['Decyzje', 'L:Decyzje'], ['Akceptacje', 'L:Akceptacje'], ['Problemy', 'L:Problemy']] }
  };
  /* skróty do osobnych paneli firmy, które wcześniej były na górze widoku „Narzędzia” */
  var LINKS = { fin: [['rnt', 'Rentowność budów'], ['kgw', 'Kaucje i gwarancje']], cal: [['trm', 'Terminy']], dok: [['bkb', 'Budowa: dokumenty']] };
  var CORE = { dash: pw_dash, tsk: pw_tsk, cal: pw_cal, ppl: pw_ppl, fin: pw_fin };
  var SEG = {}, KEY = null;

  /* „Kalendarz” w pasku staje się „Harmonogram”; dochodzi moduł „Rejestry” */
  PWM.forEach(function (m) { if (m[0] === 'cal') m[1] = 'Harmonogram'; });
  if (!PWM.some(function (m) { return m[0] === 'rej'; })) { var i = PWM.findIndex(function (m) { return m[0] === 'ust'; }); PWM.splice(i < 0 ? PWM.length : i + 1, 0, ['rej', 'Rejestry']); }

  /* osadza widok dawnej zakładki w kontenerze: stary kod rysuje do tymczasowego #view, potem przenosimy gotowy #pv */
  function embed(p, el, tab) {
    var real = document.getElementById('view'), host = document.createElement('div'), keep = { adv: PW.adv, tab: PV.tab };
    var pgOk = typeof PG !== 'undefined' ? PG.ok : null; if (typeof PG !== 'undefined') PG.ok = p.id; /* stary wybór fazy jest tu zbędny: faza jest wybrana w nagłówku projektu */
    PV.p = PR().indexOf(p); PV.tab = tab; PW.adv = true;
    real.id = 'view__r'; host.id = 'view'; host.style.display = 'none'; document.body.appendChild(host);
    var pv = null, err = null;
    try { projects(); pv = host.querySelector('#pv'); } catch (e) { err = e; }
    if (pv) { el.innerHTML = ''; el.appendChild(pv); }
    host.remove(); real.id = 'view'; if (typeof PG !== 'undefined' && pgOk !== null) PG.ok = pgOk; PW.adv = keep.adv; PV.tab = keep.tab; document.body.classList.add('pwon');
    if (!pv) { el.innerHTML = '<div class="empty"><h3>Nie udało się pokazać tego widoku</h3>Odśwież aplikację. Jeśli problem się powtarza, użyj przycisku „Zgłoś błąd” na pasku górnym.</div>'; if (err) console.error('widok projektu: ' + tab, err); }
  }

  function modules(p, el) {
    el.innerHTML = '<div id="pwmods"></div>';
    var box = el.firstChild; box.innerHTML = pjModHtml(p); try { pjBind(p); } catch (e) { console.error('moduły i fazy', e); }
    var d = box.querySelector('#pjm'); if (d) d.open = true;
    var pin = document.createElement('div'); pin.className = 'row'; pin.style.marginTop = '12px'; pin.innerHTML = '<button class="btn g sm" id="pwpin" type="button"></button>'; box.appendChild(pin);
    var key = S.uid || ('role:' + S.role), L = function () { var a = S.biz.pins = S.biz.pins || {}; return a[key] = a[key] || []; };
    var on = function () { return L().some(function (x) { return x.k === 'prj' && x.id === p.id; }); };
    var b = pin.firstChild, paint = function () { b.textContent = on() ? 'Odepnij z paska bocznego' : 'Przypnij do paska bocznego'; };
    paint(); b.onclick = function () { var l = L(), j = l.findIndex(function (x) { return x.k === 'prj' && x.id === p.id; }); if (j >= 0) l.splice(j, 1); else l.push({ k: 'prj', id: p.id }); save(); toast(j >= 0 ? 'Odpięto z paska bocznego' : 'Przypięto do paska bocznego'); paint(); try { renderApp(); } catch (e) {} };
  }

  function links(m, el) {
    var L = (LINKS[m] || []).filter(function (x) { try { return allowed().indexOf(x[0]) >= 0; } catch (e) { return false; } });
    if (!L.length) return;
    var d = document.createElement('div'); d.className = 'row'; d.style.marginTop = '14px';
    d.innerHTML = '<span style="color:var(--mut);font-size:13px;align-self:center">Powiązane:</span>' + L.map(function (x) { return '<button class="btn g sm" type="button" data-pwgo="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    el.appendChild(d);
    d.querySelectorAll('[data-pwgo]').forEach(function (b) { b.onclick = function () { S.panel = b.dataset.pwgo; save(); renderApp(); }; });
  }

  /* Widoki modułu siedzą w aktywnym przycisku drugiego rzędu: są dwa poziomy zakładek, nie trzy. */
  function picker(p, el, m, cfg, names, cur) {
    var label = PWM.filter(function (x) { return x[0] === m; })[0][1], chip = document.querySelector('#view .pwsub [data-pwm="' + m + '"]');
    var sv = document.createElement('select'); sv.id = 'pwvw'; sv.setAttribute('aria-label', 'Widok: ' + label);
    sv.innerHTML = names.map(function (n) { return '<option value="' + n + '"' + (n === cur ? ' selected' : '') + '>' + (n === cfg.base ? label : label + ': ' + n) + '</option>'; }).join('');
    sv.onchange = function () { SEG[m] = sv.value; projects(); };
    if (chip) { sv.className = 'pwchip on'; chip.replaceWith(sv); } else { sv.className = 'pwchip'; el.insertBefore(sv, el.firstChild); }
  }

  function wrap(m) {
    var cfg = SEGS[m], core = CORE[m];
    return function (p, el) {
      if (KEY !== p.id) { KEY = p.id; SEG = {}; }
      var names = (cfg.base ? [cfg.base] : []).concat(cfg.ex.map(function (x) { return x[0]; }));
      var cur = names.indexOf(SEG[m]) >= 0 ? SEG[m] : (m === 'cal' && matchMedia('(min-width:821px)').matches ? 'Gantt' : names[0]);
      el.innerHTML = '<div id="pwsgc"></div>';
      if (names.length > 1) picker(p, el, m, cfg, names, cur);
      var c = el.querySelector('#pwsgc');
      if (cfg.base && cur === cfg.base) { if (core) core(p, c); links(m, c); return; }
      var x = cfg.ex.filter(function (y) { return y[0] === cur; })[0];
      if (x[1] === 'M') modules(p, c); else embed(p, c, x[1].slice(2));
    };
  }

  /* okruszki: ostatni element to bieżący moduł i widok (np. „Harmonogram: Gantt”), odświeżany po każdym rysowaniu projektu */
  var op = projects;
  projects = function () {
    op();
    try {
      if (!document.body.classList.contains('pwon') || PW.adv) return;
      var pr = PR()[PV.p]; if (pr && typeof PG !== 'undefined') PG.ok = pr.id; /* faza jest wybrana w nagłówku, więc okruszki pokazują moduł */
      var m = PWM.filter(function (x) { return x[0] === PW.mod; })[0], cfg = SEGS[PW.mod], sg = cfg && SEG[PW.mod];
      if (!m) return;
      PV.tab = m[1] + (cfg && sg && sg !== cfg.base ? ': ' + sg : '');
      if (typeof uxCrumbs === 'function') uxCrumbs();
    } catch (e) { console.error('okruszki projektu', e); }
  };
  Object.keys(SEGS).forEach(function (m) { if (m !== 'rej') window.PDM[m] = wrap(m); });
  window.PDM.rej = wrap('rej');
  /* skróty pod Dokumentami */
  var od = window.PDM.dok; if (od) window.PDM.dok = function (p, el) { od(p, el); links('dok', el); };

})();
