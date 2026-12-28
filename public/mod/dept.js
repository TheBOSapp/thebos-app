/* Analizy i symulacje działu jako osobne pozycje menu, obok „Pulpitu” i „Projektów”.
   - panele: an_<id działu> („Analizy”: cele działu i wyniki kluczowe) oraz sim_<id działu> („Symulacje”),
   - działy i ich moduły: window.bosDepts (mod/deptdash.js); treść i obsługa: smHtml, stHtml, dxBind z bos.html,
   - na ekranach modułów nie ma przycisków analiz ani symulacji: to jedyne miejsce,
   - bosDeptOf(x): klucz celu (id działu, stare „d_<nazwa>” lub moduł) → id działu; bosDeptMods(id): moduły do sprawdzenia uprawnień,
   - bosSimScope(f): przy ograniczonym „Zakresie dostępu” symulacje liczą tylko z rekordów widocznych dla użytkownika.
   Nic nie zapisuje w danych firmy poza flagą migracji menu (S.biz.anM). */
(function () {
  'use strict';
  var K = window.bosK, DEPTS = window.bosDepts;
  if (!K || !DEPTS || typeof SMD === 'undefined' || typeof smHtml !== 'function' || typeof stHtml !== 'function' || typeof dxBind !== 'function' || typeof mnDef !== 'function') return;

  var slug = function (n) { return String(n || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); };
  var Z = function (n) { return Math.round(n).toLocaleString('pl-PL',{useGrouping:'always'}) + ' zł'; };
  var P = function (n) { return n.toFixed(1).replace('.', ',') + '%'; };
  var N = function (n, d) { return (+n).toFixed(d || 0).replace('.', ','); };

  /* z których symulacji modułów składa się strona „Symulacje” działu */
  var FROM = { a_fu: ['wh'], a_mk: ['mkt'], a_sa: ['sal', 'crm'], a_op: ['prc', 'prj'], a_ad: ['org'], a_fi: ['fin', 'inv', 'pay'], a_le: ['leg'], a_hr: ['hr', 'lrn'], a_pu: ['buy'] };

  /* symulacje działów bez modułów z własnymi symulacjami: [tytuł, [[klucz, etykieta, min, max, krok, domyślna]], v => [[nazwa, wartość, uwaga?]]] */
  var NEW = {
    a_rd: [['Projekt badawczo-rozwojowy', [['p', 'Koszt prototypu (tys. zł)', 5, 500, 5, 40], ['n', 'Liczba prototypów', 1, 20, 1, 3], ['s', 'Szansa wdrożenia (%)', 5, 100, 5, 40], ['r', 'Przychód po wdrożeniu (tys. zł)', 50, 5000, 50, 800]],
      function (v) { var c = v.p * v.n, e = v.s / 100 * v.r; return [['Koszt prac', Z(c * 1000)], ['Oczekiwany przychód', Z(e * 1000)], ['Oczekiwany zwrot', c ? P((e - c) / c * 100) : '—'], ['Szansa, od której się opłaca', v.r ? P(c / v.r * 100) : '—']]; }]],
    a_pr: [['Wydajność produkcji', [['z', 'Zmiany na dobę', 1, 3, 1, 1], ['h', 'Godziny na zmianę', 4, 12, 1, 8], ['w', 'Wydajność (jednostek na godzinę)', 1, 200, 1, 20], ['d', 'Dni robocze w miesiącu', 15, 26, 1, 21], ['o', 'Odpady i braki (%)', 0, 30, 1, 5], ['c', 'Koszt jednostki (zł)', 1, 2000, 1, 120]],
      function (v) { var all = v.z * v.h * v.w * v.d, ok = all * (1 - v.o / 100); return [['Produkcja miesięcznie', N(ok) + ' szt.'], ['Produkcja rocznie', N(ok * 12) + ' szt.'], ['Braki miesięcznie', N(all - ok) + ' szt.'], ['Koszt braków miesięcznie', Z((all - ok) * v.c)]]; }]],
    a_as: [['Reklamacje i gwarancje', [['n', 'Zgłoszeń miesięcznie', 1, 500, 1, 20], ['k', 'Średni koszt obsługi (zł)', 50, 20000, 50, 900], ['u', 'Uznane reklamacje (%)', 5, 100, 5, 60], ['r', 'Spadek zgłoszeń po poprawie jakości (%)', 0, 80, 5, 20]],
      function (v) { var m = v.n * v.k * v.u / 100, a = m * (1 - v.r / 100); return [['Koszt miesięcznie', Z(m)], ['Po poprawie jakości', Z(a)], ['Oszczędność rocznie', Z((m - a) * 12)]]; }]],
    a_it: [['Zgłoszenia IT i przestoje', [['n', 'Zgłoszeń miesięcznie', 5, 500, 5, 40], ['m', 'Średni czas rozwiązania (min)', 5, 480, 5, 45], ['k', 'Osób dotkniętych jednym zgłoszeniem', 1, 50, 1, 1], ['c', 'Koszt godziny pracownika (zł)', 30, 300, 5, 80], ['r', 'Skrócenie czasu naprawy (%)', 0, 80, 5, 25]],
      function (v) { var h = v.n * v.m / 60 * v.k, c = h * v.c, a = c * (1 - v.r / 100); return [['Godziny przestojów miesięcznie', N(h, 1)], ['Koszt przestojów miesięcznie', Z(c)], ['Po skróceniu czasu naprawy', Z(a)], ['Oszczędność rocznie', Z((c - a) * 12)]]; }]],
    a_in: [['Automatyzacja raportów', [['r', 'Raportów miesięcznie', 1, 100, 1, 12], ['h', 'Godzin na raport', 1, 40, 1, 6], ['a', 'Zautomatyzowane (%)', 0, 100, 5, 50], ['c', 'Koszt godziny (zł)', 30, 300, 5, 90]],
      function (v) { var h = v.r * v.h * v.a / 100; return [['Godziny zaoszczędzone miesięcznie', N(h, 1)], ['Godziny rocznie', N(h * 12)], ['Wartość oszczędności rocznie', Z(h * 12 * v.c)]]; }]]
  };

  var byId = {}; DEPTS.forEach(function (d) { byId[d[0]] = d; });
  /* moduły działu liczone przy uprawnieniach: „Szkolenia” ma każdy, więc same nie dają wglądu w cele i symulacje HR */
  function modsOf(d) { return (d[0] === 'a_op' ? d[3].concat('prj') : d[3]).filter(function (m) { return m !== 'lrn'; }); }

  /* ---- do którego działu należy cel ---- */
  function menus() {
    var B = (S && S.biz) || {}, L = [];
    [B.menu].concat(Object.keys(B.mnu || {}).map(function (k) { return B.mnu[k]; })).forEach(function (m) { if (m && Array.isArray(m.t)) L.push(m.t); });
    return L;
  }
  function modDept(m) { if (m === 'prj') return 'a_op'; var d = DEPTS.filter(function (x) { return x[3].indexOf(m) >= 0; })[0]; return d && d[0]; }
  /* grupa menu o nazwie ze starego klucza (dział przemianowany albo dodany przez użytkownika) */
  function groupNamed(s) {
    var hit = null;
    function walk(a) { return a.some(function (n) { if (n.k !== 'g') return false; if (slug(n.n) === s) { hit = n; return true; } return walk(n.c || []); }); }
    menus().some(walk); return hit;
  }
  function groupDept(g) {
    if (byId[g.id]) return g.id;
    var hit = null;
    (function walk(a) { a.forEach(function (n) { if (hit) return; if (n.k === 'p') hit = modDept(n.p) || null; else walk(n.c || []); }); })(g.c || []);
    return hit;
  }
  function deptOf(x) {
    var k = x || 'org';
    if (byId[k]) return k;
    if (k.slice(0, 2) === 'd_') {
      var s = k.slice(2), was = { finance: 'a_fi', legal: 'a_le', purchasing: 'a_pu', admin_management: 'a_ad', fulfilment: 'a_fu', after_sales: 'a_as', production: 'a_pr', intelligence: 'a_in' };   /* dawne angielskie nazwy */
      var d = DEPTS.filter(function (y) { return slug(y[1]) === s || y[0] === was[s]; })[0];
      if (d) return d[0];
      var g = groupNamed(s);
      return (g && groupDept(g)) || 'a_ad';
    }
    return modDept(k) || 'a_ad';   /* cel bez działu nie może zniknąć */
  }
  window.bosDeptOf = deptOf;
  window.bosDeptMods = function (id) { return byId[id] ? modsOf(byId[id]) : []; };

  /* ---- uprawnienia: osoby z modułem działu, który ma własne analizy, oraz zarządzający finansami lub administracją ---- */
  /* bez „Projektów” i „Szkoleń”: mają je wszyscy pracownicy, a to narzędzia dla prowadzących dział */
  var OWN = ['fin', 'inv', 'ivt', 'ivr', 'pay', 'buy', 'org', 'hr', 'wh', 'crm', 'sal', 'leg', 'mkt', 'prc'];
  function sees(l, d) {
    var mine = modsOf(d).filter(function (m) { return l.indexOf(m) >= 0; });
    if (!mine.length) return false;
    return l.indexOf('fin') >= 0 || l.indexOf('org') >= 0 || mine.some(function (m) { return OWN.indexOf(m) >= 0; });
  }
  var prevMir = window.bosDdMir;
  window.bosDdMir = function (l) {
    if (prevMir) l = prevMir(l);
    if (!Array.isArray(l)) return l;
    var add = [];
    DEPTS.forEach(function (d) { if (sees(l, d)) add.push('an_' + d[0], 'sim_' + d[0]); });
    return l.filter(function (id) { return !/^(an|sim)_a_/.test(id); }).concat(add);
  };

  /* ---- zakres danych w symulacjach ---- */
  window.bosSimScope = function (f) {
    var B = S.biz, keep = {};
    ['items', 'deals', 'contracts'].forEach(function (k) {
      if (!B || !Array.isArray(B[k]) || spFull(spMine(k))) return;
      keep[k] = B[k]; B[k] = B[k].filter(function (r) { return CTXP.read(k, r); });
    });
    try { return f(); } finally { Object.keys(keep).forEach(function (k) { B[k] = keep[k]; }); }
  };

  /* ---- symulacja „Opóźnienie projektu”: projekt wybiera się na stronie symulacji ---- */
  var simPrj = '';
  var pkey = function (p) { return String(p.id || p.name); };
  function projects() { try { return pjAll().filter(function (p) { return p && Array.isArray(p.tasks) && p.tasks.length; }); } catch (e) { return []; } }
  window.bosSimPrj = function () { var L = projects(); return L.filter(function (p) { return pkey(p) === simPrj; })[0] || L[0]; };
  function projectPicker(v, d) {
    var i = SMD[d[0]].indexOf(SMD.prj && SMD.prj[0]); if (i < 0) return;
    var inp = v.querySelector('[data-smp="' + d[0] + '|' + i + '"]'), L = projects(); if (!inp || !L.length) return;
    var cur = pkey(window.bosSimPrj());
    inp.parentElement.querySelector('b').insertAdjacentHTML('afterend', '<label for="smPrj">Projekt</label><select id="smPrj">' +
      L.map(function (p) { return '<option value="' + esc(pkey(p)) + '"' + (pkey(p) === cur ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>');
    v.querySelector('#smPrj').onchange = function () { simPrj = this.value; renderApp(); };
  }

  /* ---- widoki ---- */
  function lead(d, text) { return '<p class="an-lead">' + text + ' Dział <b>' + esc(d[1]) + '</b> (' + esc(d[2]) + ').</p>'; }
  function anView(v, d) {
    v.innerHTML = '<div class="an" data-keep>' + lead(d, 'Cele i wyniki kluczowe.') + stHtml(d[0]) + '</div>';
    dxBind(d[0]);
  }
  function simView(v, d) {
    v.innerHTML = '<div class="an an-sm" data-keep>' + lead(d, 'Przesuń suwaki i sprawdź wynik. Symulacja nie zmienia danych firmy.') + smHtml(d[0]) + '</div>';
    projectPicker(v, d);
    dxBind(d[0]);
  }

  /* ---- rejestracja paneli ---- */
  function reg(pre, label, d, view, words, tip) {
    var pid = pre + d[0];
    K.panel(pid, label + ' · ' + d[1], [], function (v) { view(v, d); });
    try { NVPATH[pid] = d[2] + ' → ' + d[1]; } catch (e) { }
    try { mnMK[pid] = (label + ' ' + d[1]).toLowerCase() + ' ' + words; } catch (e) { }
    try { v5tips[pid] = tip; } catch (e) { }
  }
  DEPTS.forEach(function (d) {
    SMD[d[0]] = (FROM[d[0]] || []).reduce(function (L, p) { return L.concat(SMD[p] || []); }, []).concat(NEW[d[0]] || []);
    reg('an_', 'Analizy', d, anView, 'dział cele strategia wyniki okr', 'Analizy działu ' + d[1] + ': cele i wyniki kluczowe z ich realizacją.');
    reg('sim_', 'Symulacje', d, simView, 'dział co jeśli prognoza scenariusz suwaki', 'Symulacje działu ' + d[1] + ': zmień założenia suwakami i sprawdź wynik.');
  });

  /* ---- menu: „Analizy” i „Symulacje” w grupie działu, po „Pulpicie” i „Projektach” ---- */
  function has(a, id) { return a.some(function (n) { return n.k === 'p' ? n.p === id : has(n.c || [], id); }); }
  function ins(t) {
    (function walk(a) {
      a.forEach(function (n) {
        if (n.k !== 'g') return;
        var d = byId[n.id];
        if (d && Array.isArray(n.c)) {
          var at = 0;
          n.c.forEach(function (x, i) { if (x.k === 'p' && /^(dd|pj|gn)_/.test(x.p) && x.p.slice(x.p.indexOf('_') + 1) === d[0]) at = i + 1; });
          [['an_', 'Analizy'], ['sim_', 'Symulacje']].forEach(function (e) {
            var pid = e[0] + d[0];
            if (!has(t, pid)) n.c.splice(at++, 0, { id: 'p_' + pid, k: 'p', p: pid, n: e[1] });
          });
        }
        if (n.c) walk(n.c);
      });
    })(t);
    return t;
  }
  var od = mnDef;
  mnDef = function () { return ins(od.apply(this, arguments)); };
  var orn = renderApp;
  renderApp = function () {
    var B = S && S.biz;
    if (B && !S.setup && B.anM !== 1) {
      try { menus().forEach(ins); } catch (e) { if (window.console) console.warn('dept', e); }
      B.anM = 1;
    }
    return orn.apply(this, arguments);
  };

  /* ---- style ---- */
  var css = document.createElement('style');
  css.textContent = [
    'html body .an-lead{margin:0 0 14px;color:var(--mut)}',
    'html body .an-sm>div,html body .an-goal{margin:0 0 12px!important;padding:14px 16px;border:1px solid var(--line);border-radius:16px;background:var(--sf)}',
    'html body .an-sm>div>b{display:block;margin-bottom:6px}',
    'html body .an-sm select{display:block;max-width:100%;margin:2px 0 8px}',
    'html body .an-sm input[type=range]{width:100%}',
    'html body .an-sm .kpi b{font-size:clamp(16px,4.8vw,24px)}'
  ].join('\n');
  document.head.appendChild(css);
})();
