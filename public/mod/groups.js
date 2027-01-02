/* Porządek w menu: powiązane ekrany mają jedną pozycję i wspólne zakładki, puste i „w przygotowaniu” nie zajmują miejsca.
   Same panele i uprawnienia się nie zmieniają: wyszukiwarka, Asystent i linki nadal otwierają każdy z nich. */
(function () {
  var K = window.bosK;
  if (!K || typeof PANELS === 'undefined') return;
  var GROUPS = [
    ['Projekty', [['prj', 'Projekty'], ['cen', 'Centrum'], ['qc', 'Szybkie tworzenie']]],
    ['Portfel', [['por', 'Przegląd'], ['ana', 'Analiza'], ['rej', 'Rejestry'], ['kpi', 'Wskaźniki'], ['bud', 'Obszar budowy']]],
    ['Harmonogram', [['tl', 'Terminy'], ['pfe', 'Oś zdarzeń']]],
    ['BHP i uprawnienia', [['ph_pr4', 'Na budowie'], ['mylic', 'Moje uprawnienia']]],
    ['Należności', [['ivr', 'Należności'], ['wnd', 'Windykacja']]],
    ['Klienci i kontrahenci', [['crm', 'CRM'], ['ctr', 'Kontrahenci']]],
    ['Gwarancje i kaucje', [['war', 'Gwarancje'], ['kgw', 'Kaucje']]],
    ['Finanse', [['fin', 'Finanse'], ['rpt', 'Raporty']]]
  ];
  var KEEP = { mylic: 1 };                              /* rzeczy osobiste zostają w menu na swoim miejscu */
  var PREP = { ph_rd1: 1, ph_rd2: 1, ph_rd3: 1, ph_fu1: 1, ph_as1: 1, ph_it1: 1,   /* moduły bez treści */
    sim_a_rd: 1, sim_a_pr: 1, sim_a_mk: 1, sim_a_as: 1, sim_a_it: 1, sim_a_in: 1 };   /* symulacje bez danych firmy: tylko z wyszukiwarki */
  var ADMIN = { ctxd: 1, scp: 1 };                       /* otwierane z Ustawień */

  function can(p) { try { return allowed().indexOf(p) >= 0; } catch (e) { return false; } }
  function groupOf(p) {
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i][1].some(function (x) { return x[0] === p; })) return GROUPS[i];
    return null;
  }
  function primary(p) {
    var g = groupOf(p); if (!g) return p;
    var f = g[1].filter(function (x) { return can(x[0]); })[0];
    return f ? f[0] : p;
  }
  function emptyDept(p) {
    var B = S.biz || {};
    if (p.indexOf('pj_') === 0) {
      var a = p.slice(3);
      return !(B.prj || []).some(function (x) { try { return pjInArea(x, a); } catch (e) { return true; } });
    }
    if (p.indexOf('an_') === 0) {
      var d = p.slice(3);
      return !(B.okr || []).some(function (o) { try { return window.bosDeptOf(o.d) === d; } catch (e) { return true; } });
    }
    return false;
  }
  window.bosPrep = function (p) { return !!PREP[p]; };
  window.bosPrimary = primary;
  window.bosHide = function (p) {
    if (PREP[p] || ADMIN[p]) return true;
    if (!KEEP[p] && primary(p) !== p) return true;
    return p !== S.panel && emptyDept(p);
  };

  /* zakładki grupy: nad treścią panelu, poza #view, żeby panele mogły się przerysowywać po swojemu */
  var last = '';
  function tabs() {
    var v = K.el('view'); if (!v || !v.parentNode) return;
    var box = K.el('bosGroup'), g = S.setup || (S.ctx && S.ctx.mode === 'project') ? null : groupOf(S.panel);
    var L = g ? g[1].filter(function (x) { return can(x[0]); }) : [];
    var sig = L.length > 1 && can(S.panel) ? g[0] + '|' + S.panel + '|' + L.map(function (x) { return x[0]; }).join() : '';
    if (box && sig === last && box.nextElementSibling === v) return;
    if (box) box.remove();
    last = sig; if (!sig) return;
    box = document.createElement('nav'); box.id = 'bosGroup'; box.setAttribute('aria-label', g[0]);
    L.forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = x[1];
      if (x[0] === S.panel) b.setAttribute('aria-current', 'page');
      b.onclick = function () { S.ctx = null; S.cxLast = undefined; S.panel = x[0]; save(); renderApp(); };
      box.appendChild(b);
    });
    v.parentNode.insertBefore(box, v);
    var on = box.querySelector('[aria-current]'); if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - 12;
  }
  function mark() {
    var t = K.el('mntree'); if (!t || t.querySelector('.nav.on[data-p]')) return;
    var b = t.querySelector('.nav[data-p="' + primary(S.panel) + '"]'); if (b) { b.classList.add('on'); b.setAttribute('aria-current', 'page'); }
  }
  var o = renderApp;
  renderApp = function () { o.apply(this, arguments); try { tabs(); if (!S.setup) mark(); } catch (e) { if (window.console) console.warn('groups', e); } };

  var css = document.createElement('style');
  css.textContent =
    '#bosGroup{display:flex;gap:4px;overflow-x:auto;margin:0 0 12px;border-bottom:1px solid var(--line);scrollbar-width:none}' +
    '#bosGroup::-webkit-scrollbar{display:none}' +
    'html body #bosGroup button{flex:none;background:none;border:0;border-bottom:2px solid transparent;border-radius:0;padding:0 12px;min-height:44px;margin:0;color:var(--mut);font:inherit;font-weight:600;cursor:pointer}' +
    'html body #bosGroup button:hover{color:var(--ink)}html body #bosGroup button[aria-current]{color:var(--ink);border-bottom-color:var(--ac)}' +
    '@media print{#bosGroup{display:none}}';
  document.head.appendChild(css);
})();
