/* Wspólne pomocniki modułów z katalogu mod/. Korzystają z funkcji globalnych bos.html. */
window.bosK = (function () {
  var runs = [], queued = false;
  function run() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      runs.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    });
  }
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
  var el = function (id) { return document.getElementById(id); };
  var K = {
    el: el,
    watch: function (f) { runs.push(f); run(); },
    ready: function () { return !!(S && S.biz && !S.setup && el('view')); },
    boss: function () { return ['Administrator', 'Prezes'].indexOf(S.role) >= 0; },
    role: function () { return [].slice.call(arguments).indexOf(S.role) >= 0; },
    can: function (id) { try { return allowed().indexOf(id) >= 0; } catch (e) { return false; } },
    zl: function (n) { return Math.round(+n || 0).toLocaleString('pl-PL',{useGrouping:'always'}) + ' zł'; },
    num: function (v) { return Number(String(v).replace(/\s/g, '').replace(',', '.')); },
    date: function (d) { return d ? d.split('-').reverse().join('.') : '—'; },
    id: function (x) { return x + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    local: function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    add: function (d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return K.local(x); },
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    go: function (panel) { S.panel = panel; save(); renderApp(); },
    /* wpis do dziennika audytu (alog z bos.html nie jest globalny, więc moduły nie mogą go wołać) */
    audit: function (k, a, o) {
      try {
        var L = S.biz.audit = S.biz.audit || [], m = typeof me === 'function' ? me() : null;
        L.unshift({ d: TODAY, t: new Date().toTimeString().slice(0, 5), w: m ? m.n + ' (' + S.role + ')' : S.role, k: k, a: a, o: o || '' });
        if (L.length > 800) L.length = 800; save();
      } catch (e) { }
    },
    /* Rachunki, karty i kasy („Konta i gotówka”) mają własny klucz S.biz.bacc. Klucz S.biz.acc należy do rozliczeń
       międzyokresowych (Prepayment) z bos.html. Rekordy z polem „kind”, które wcześniej trafiły do S.biz.acc, są przenoszone. */
    accList: function () {
      var b = S.biz; if (!b) return [];
      if (!Array.isArray(b.bacc)) b.bacc = [];
      if (Array.isArray(b.acc)) {
        var mine = b.acc.filter(function (x) { return x && x.kind; });
        if (mine.length) { b.bacc = b.bacc.concat(mine); b.acc = b.acc.filter(function (x) { return !(x && x.kind); }); try { save(); } catch (e) { } }
      }
      return b.bacc;
    },
    /* nowy panel w menu */
    panel: function (id, title, roles, view) {
      if (!PANELS.some(function (p) { return p[0] === id; })) PANELS.push([id, title, 1]);
      Object.keys(ROLES).forEach(function (r) {
        if (Array.isArray(ROLES[r]) && roles.indexOf(r) >= 0 && ROLES[r].indexOf(id) < 0) ROLES[r].push(id);
      });
      var o = soon;
      soon = function () { if (S.panel === id) { view(el('view')); return; } return o.apply(this, arguments); };
    }
  };
  var css = document.createElement('style');
  css.textContent = [
    '.bos-list{display:grid;gap:10px;margin:12px 0}.bos-list .chart{margin:0}',
    '.bos-line{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}',
    '.bos-note{border-left:4px solid var(--acc,#0071e3);padding:10px 14px;margin:0 0 14px;background:var(--sf,transparent);border-radius:10px}',
    '.bos-chk{display:flex;gap:10px;align-items:center;margin:6px 0}.bos-chk input[type=checkbox]{width:22px;height:22px;flex:none;margin:0}',
    '.bos-chk input[type=number]{width:90px;margin:0 0 0 auto}',
    '.bos-x{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.bos-x .btn{min-height:52px;white-space:normal}',
    'body.bos-simple #side{display:none!important}',
    'body.bos-simple .app{grid-template-columns:minmax(0,1fr)!important}',
    'body.bos-simple.bos-dash #view>*:not(#bosToday):not(#bosXs):not(#bosOut):not(#bosBig){display:none!important}',
    'body.bos-simple .bos-today .bos-big,body.bos-simple .bos-x .btn{min-height:92px;font-size:18px}',
    '#bosOut{position:static;display:inline-flex;align-items:center;margin:0 0 12px;min-height:40px;padding:0 14px}',
    '#bosBack{position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:30;min-height:52px;padding:0 22px;box-shadow:0 4px 16px #0005}',
    'body.bos-sun{--bg:#fff!important;--sf:#fff!important;--ink:#000!important;--mut:#222!important;--line:#555!important}',
    'body.bos-sun .btn{border:2px solid currentColor!important;font-weight:700!important;min-height:46px}',
    'body.bos-sun,body.bos-sun input,body.bos-sun select,body.bos-sun textarea{font-size:17px!important}'
  ].join('');
  document.head.appendChild(css);
  return K;
})();
