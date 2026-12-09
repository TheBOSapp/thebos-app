/* Apple minimal – warstwa wyglądu (etap 1: szkielet).
   Tylko nadpisania stylów i opakowanie zakładek; żadna funkcja nie jest usuwana.
   Zasady: neutralne tła, JEDEN akcent (aktywny element, przycisk główny, linki), karty 18px, kontrolki 12px,
   szkło na paskach, ruch 150–250 ms, reduced-motion, focus 2px. */
(function () {
  'use strict';
  var css = document.createElement('style'); css.id = 'bosApple';
  css.textContent = [
    /* tokeny */
    ':root{--ctl:rgba(118,118,128,.12);--ctl-h:rgba(118,118,128,.2);--r-card:18px;--r-ctl:12px;--glass:color-mix(in srgb,var(--sf) 72%,transparent);--sh:0 1px 2px rgba(0,0,0,.04),0 6px 20px rgba(0,0,0,.04);--ease:cubic-bezier(.34,1.56,.64,1)}',
    '@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--ctl:rgba(118,118,128,.24);--ctl-h:rgba(118,118,128,.34);--sh:0 1px 2px rgba(0,0,0,.4)}}',
    ':root[data-theme="dark"]{--ctl:rgba(118,118,128,.24);--ctl-h:rgba(118,118,128,.34);--sh:0 1px 2px rgba(0,0,0,.4)}',
    'body{font-size:15px;line-height:1.45;-webkit-font-smoothing:antialiased}',
    'h1,h2,h3{letter-spacing:-.015em}',
    /* przyciski: akcent tylko dla głównego; reszta neutralna */
    'html .btn.g,html .btn.sm.g{background:var(--ctl);color:var(--ink);font-weight:500}html .btn.g:hover{background:var(--ctl-h)}',
    'html .btn{border-radius:var(--r-ctl);transition:transform .18s var(--ease),background-color .18s,opacity .18s}',
    'html .btn:active,#side .nav:active,.bnav button:active,.fab:active,#fab:active{transform:scale(.95)}',
    /* karty i KPI */
    'html .card,html .chart,html .tk{border-radius:var(--r-card);border:1px solid var(--hair,var(--line));box-shadow:var(--sh)}',
    'html .card,html .chart{padding:20px}',
    'html .kpis{gap:16px;grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr))}',
    'html .kpi{border-radius:var(--r-card);padding:18px 20px;border:1px solid var(--hair,var(--line));box-shadow:var(--sh)}',
    'html .kpi b,html .kpi strong{font-size:26px;font-weight:700;letter-spacing:-.02em;line-height:1.15}',
    'html .kpi span,html .kpi small{color:var(--mut)}',
    /* pola */
    'html input,html select,html textarea{border-radius:var(--r-ctl)}',
    ':focus-visible{outline:2px solid var(--ac);outline-offset:2px}input:focus-visible,select:focus-visible,textarea:focus-visible{outline:0}',
    /* szkło */
    '#side{background:var(--glass)!important;-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px)}',
    '#side .nav{border-radius:11px;padding:9px 12px}',
    /* segmented control (zakładki modułu) */
    '.seg{display:inline-flex;align-items:center;gap:3px;padding:3px;max-width:100%;min-width:0;background:var(--ctl);border-radius:12px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 14px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 14px),transparent 100%)}',
    '.seg::-webkit-scrollbar{display:none}',
    '.seg.noov{-webkit-mask-image:none;mask-image:none}',
    'html .seg .btn,html .seg .btn.sm,html .seg .btn.g{flex:none;white-space:nowrap;padding:6px 14px;min-height:32px;border-radius:9px;background:transparent;color:var(--mut);font-size:14px;font-weight:500;box-shadow:none}',
    'html .seg .btn:hover{background:transparent;color:var(--ink)}',
    'html .seg .btn:not(.g),html .seg .btn[aria-pressed="true"],html .seg .btn[aria-selected="true"]{background:var(--sf);color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.14),0 0 0 .5px rgba(0,0,0,.04)}',
    'html .seg .btn.g[aria-pressed="false"]{background:transparent;color:var(--mut);box-shadow:none;font-weight:500}',
    '@media(pointer:coarse){html .seg .btn,details.ap-scope>summary,details.ap-filters>summary,.ap-menu>summary,.ap-chip button{min-height:44px!important}.ap-chip button{min-width:32px}html .ap-pop .btn{min-height:44px}#tbar .avb{width:44px!important;height:44px!important}}',
    /* nagłówek modułu: tytuł jest w pasku górnym, w treści zostają tylko akcje */
    '.main>.top h2,.main>.top .sub{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '.main>.top{border:0!important;margin:0 0 6px!important;padding:0!important;min-height:0;justify-content:flex-end!important;gap:8px}',
    '@media(min-width:821px){#fab{display:none!important}#tbar .tbp{display:inline-flex!important;align-items:center;justify-content:center;min-width:40px}}',
    '@media(max-width:820px){html body.bos-tbp #fab{display:block!important;box-shadow:0 8px 24px rgba(0,113,227,.35)}body:has(#fab) #tbar .tbp{display:none!important}}',
    '#bosKs{cursor:pointer}#bosKs .ap-clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}#bosKs.ap-open .ap-clamp{display:block;overflow:visible}',
    '@media(max-width:560px){.ap-kpis{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}.ap-kpis .kpi{padding:14px!important}.ap-kpis .kpi b{font-size:18px}}',
    '@media(max-width:560px){.ap-tools #ia{flex:1 1 100%}.ap-tools #iks,.ap-tools .ap-menu{flex:1 1 calc(50% - 4px)}.ap-tools .ap-menu>summary{width:100%;justify-content:center}.ap-tools #iks{justify-content:center}.ap-bar input[type=search]{flex:1 1 100%}.ap-bar .btn{flex:1 1 auto}}',
    '.ap-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}.ap-head>.sp{flex:1}',
    '.ap-bar{display:flex!important;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px}.ap-bar input[type=search]{flex:1 1 200px;min-width:0}.ap-bar .sel,.ap-bar select{flex:0 1 190px;min-width:0}.ap-bar small{flex:1 1 100%;color:var(--mut)}',
    'details.ap-filters{margin:0 0 10px!important}details.ap-filters>summary{display:inline-flex!important;align-items:center;gap:6px;min-height:36px;padding:6px 14px!important;border-radius:999px;background:var(--ctl);font-weight:500!important;font-size:14px;color:var(--ink);cursor:pointer;list-style:none}details.ap-filters>summary::-webkit-details-marker{display:none}details.ap-filters[open]>summary{margin-bottom:12px}',
    '.ap-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.ap-chips:empty{display:none}.ap-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;min-height:30px;padding:3px 6px 3px 12px;border-radius:999px;background:var(--acs);color:var(--ac);font-size:13px;font-weight:500}.ap-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.ap-chip button{flex:none;width:22px;height:22px;border:0;border-radius:50%;background:transparent;color:inherit;font-size:16px;line-height:1;cursor:pointer}.ap-chip button:hover{background:rgba(0,113,227,.16)}',
    '.ap-kpis .kpi b{font-size:clamp(18px,1.9vw,26px);white-space:nowrap;font-variant-numeric:tabular-nums}.ap-kpis{margin:0 0 16px!important}.ap-kpis .kpi span{font-size:13px;color:var(--mut)}.ap-kpis .kpi em{font-style:normal;font-size:13px;color:var(--mut)}',
    '#view .bos-note{font-size:14px;color:var(--mut);border:1px solid var(--hair,var(--line));border-left-width:1px;border-radius:14px;padding:12px 16px;background:var(--sf);box-shadow:none}#view .bos-note b{color:var(--ink)}',
    /* zakres danych: jedna linia, szczegóły po rozwinięciu */
    'details.ap-scope{border:0}details.ap-scope>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;min-height:36px;padding:6px 12px;border-radius:12px;background:var(--ctl);width:max-content;max-width:100%;font-size:14px;color:var(--mut)}details.ap-scope>summary::-webkit-details-marker{display:none}details.ap-scope>summary b{color:var(--ink);font-weight:600}details.ap-scope[open]>summary{margin-bottom:12px}',
    '#cxbar.ap-done{padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;width:auto!important;flex:0 1 auto;min-width:0}',
    /* menu rozwijane (narzędzia) */
    '.ap-menu{position:relative;display:inline-block}.ap-menu>summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:6px}.ap-menu>summary::-webkit-details-marker{display:none}.ap-menu>summary::after{content:"";width:7px;height:7px;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:translateY(-2px) rotate(45deg);opacity:.7}',
    '.ap-pop{position:absolute;z-index:30;top:calc(100% + 6px);left:0;min-width:260px;max-width:min(92vw,340px);padding:6px;display:flex;flex-direction:column;gap:2px;background:var(--sf);border:1px solid var(--hair,var(--line));border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.16);animation:ap-pop .18s var(--ease)}',
    '.ap-menu.r .ap-pop{left:auto;right:0}html .ap-pop .btn{justify-content:flex-start;text-align:left;width:100%;background:transparent;color:var(--ink);border-radius:10px;font-weight:500;min-height:40px;padding:8px 12px;white-space:normal}html .ap-pop .btn:hover{background:var(--ctl)}',
    '.ap-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:4px 0 12px}.ap-tools .sp{flex:1}',
    /* wiersze zakładek: zakładki i sterowanie kontekstowe w jednym rzędzie */
    '.row{min-width:0}.row>*{min-width:0}',
    /* modal i szuflada */
    '@media(max-width:820px){.sheet>div{border-radius:22px 22px 0 0}.fab,#fab{bottom:calc(76px + env(safe-area-inset-bottom,0px))!important;right:16px!important;width:56px;height:56px}.main{padding-bottom:calc(150px + env(safe-area-inset-bottom,0px))}}',
    '@media(min-width:821px){.main{padding-bottom:110px}}',
    '@keyframes ap-pop{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:none}}',
    '.sheet.on>div,.sheet[style*="flex"]>div{animation:ap-pop .22s var(--ease)}',
    '@media(prefers-reduced-motion:reduce){*{transition-duration:.01ms!important;animation-duration:.01ms!important;scroll-behavior:auto!important}html .btn:active{transform:none}}'
  ].join('\n');
  document.head.appendChild(css);

  /* UI.tabs → segmented control z rolami ARIA */
  function wrap() {
    if (typeof UI === 'undefined' || !UI.tabs || UI.tabs.__ap) return;
    var o = UI.tabs;
    UI.tabs = function () {
      var h = o.apply(this, arguments);
      h = String(h).replace(/<button /g, '<button role="tab" ').replace(/aria-pressed="(true|false)"/g, 'aria-pressed="$1" aria-selected="$1"');
      return '<div class="seg" role="tablist">' + h + '</div>';
    };
    UI.tabs.__ap = 1;
  }
  wrap();

  /* aktywna zakładka na środku, wygaszenie krawędzi tylko gdy pasek faktycznie się przewija */
  var busy = 0;
  /* ręcznie rysowane rzędy zakładek (np. data-it, data-ft): kolejne przyciski z tym samym atrybutem data-*, dokładnie jeden aktywny */
  function dkey(b) { for (var i = 0; i < b.attributes.length; i++) { var n = b.attributes[i].name; if (n.indexOf('data-') === 0 && n !== 'data-ui-tab' && n !== 'data-keep' && n !== 'data-ds7' && n !== 'data-st' && n !== 'data-apc' && n !== 'data-ap') return n; } return ''; }
  function segs() {
    var v = document.getElementById('view'); if (!v) return;
    v.querySelectorAll('.row').forEach(function (r) {
      var kids = Array.prototype.slice.call(r.children), i = 0;
      while (i < kids.length) {
        var b = kids[i];
        if (!(b.tagName === 'BUTTON' && b.classList.contains('btn') && b.classList.contains('sm'))) { i++; continue; }
        var k = dkey(b); if (!k) { i++; continue; }
        var j = i; while (j + 1 < kids.length && kids[j + 1].tagName === 'BUTTON' && kids[j + 1].classList.contains('sm') && dkey(kids[j + 1]) === k) j++;
        var grp = kids.slice(i, j + 1), act = grp.filter(function (x) { return !x.classList.contains('g'); });
        if (grp.length >= 2 && grp.length <= 8 && act.length === 1 && grp.every(function (x) { return (x.textContent || '').length < 40 && !x.id; })) {
          var w = document.createElement('div'); w.className = 'seg'; w.setAttribute('role', 'tablist');
          r.insertBefore(w, grp[0]);
          grp.forEach(function (x) { x.setAttribute('role', 'tab'); x.setAttribute('aria-selected', x === act[0] ? 'true' : 'false'); if (!x.hasAttribute('aria-pressed')) x.setAttribute('aria-pressed', x === act[0] ? 'true' : 'false'); w.appendChild(x); });
        }
        i = j + 1;
      }
    });
  }
  function menu(label, btns, right) {
    var d = document.createElement('details'); d.className = 'ap-menu' + (right ? ' r' : '');
    var h = document.createElement('summary'); h.className = 'btn sm g'; h.textContent = label; d.appendChild(h);
    var p = document.createElement('div'); p.className = 'ap-pop'; d.appendChild(p);
    btns.forEach(function (b) { if (b) { b.classList.add('g'); p.appendChild(b); } });
    p.addEventListener('click', function (e) { if (e.target.closest('.btn')) d.open = false; });
    return d;
  }
  document.addEventListener('click', function (e) { document.querySelectorAll('.ap-menu[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; }); });
  function chrome() {
    var v = document.getElementById('view'); if (!v) return;
    /* zakładka bez atrybutu data-* dołączona obok segmentu (np. Należności) */
    v.querySelectorAll('.row').forEach(function (r) {
      if (r.children.length === 2 && r.children[0].classList.contains('seg') && r.children[1].tagName === 'BUTTON' && !r.children[1].id && !dkey(r.children[1]) && r.children[1].textContent.length < 25) {
        var b = r.children[1], g = r.children[0]; b.setAttribute('role', 'tab'); g.appendChild(b);
      }
    });
    /* zakładki modułu: zaraz pod paskiem górnym */
    var tr = null;
    v.querySelectorAll(':scope>.row').forEach(function (r) { if (!tr && r.children.length === 1 && r.children[0].classList.contains('seg')) tr = r; });
    if (tr && v.firstElementChild !== tr) v.insertBefore(tr, v.firstChild);
    var kn = document.getElementById('bosKs');
    if (kn && !kn.dataset.ap) { kn.dataset.ap = '1'; kn.setAttribute('role', 'button'); kn.setAttribute('tabindex', '0'); kn.setAttribute('aria-expanded', 'false'); kn.title = 'Dotknij, aby rozwinąć lub zwinąć';
      var tg = function (e) { if (e.target.closest('a,button')) return; kn.classList.toggle('ap-open'); kn.setAttribute('aria-expanded', String(kn.classList.contains('ap-open'))); };
      var w = document.createElement('div'); w.className = 'ap-clamp'; while (kn.firstChild) w.appendChild(kn.firstChild); kn.appendChild(w);
      kn.addEventListener('click', tg); kn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(e); } }); }
    /* wiersz nagłówka: zakres danych (lewo) + analizy działu (prawo) */
    var cx = document.getElementById('cxbar'), dxr = null;
    v.querySelectorAll(':scope>.row').forEach(function (r) {
      var t = r.textContent; if (r.children.length === 2 && /Symulacje działu/.test(t) && /Strategia działu/.test(t)) dxr = r;
    });
    if (cx && !cx.classList.contains('ap-done')) {
      cx.classList.add('ap-done');
      var act = cx.querySelector('.seg .btn:not(.g)');
      var d = document.createElement('details'); d.className = 'ap-scope';
      var sm = document.createElement('summary'); sm.innerHTML = 'Zakres <b></b>'; sm.querySelector('b').textContent = '· ' + (act ? act.textContent : 'Wszystkie');
      d.appendChild(sm); while (cx.firstChild) d.appendChild(cx.firstChild); cx.appendChild(d);
    }
    if ((cx || dxr) && !v.querySelector(':scope>.ap-head')) {
      var hd = document.createElement('div'); hd.className = 'ap-head';
      var first = cx || dxr; v.insertBefore(hd, first);
      if (cx) hd.appendChild(cx);
      var sp = document.createElement('span'); sp.className = 'sp'; hd.appendChild(sp);
      if (dxr) { var bs = [].slice.call(dxr.children); hd.appendChild(menu('Analizy działu', bs, true)); dxr.remove(); }
    }
    /* Faktury: jeden przycisk główny, reszta w menu */
    var ia = document.getElementById('ia');
    if (ia && !ia.closest('.ap-tools')) {
      var row = ia.parentElement, ids = ['kiB', 'ioff', 'iu', 'ip'].map(function (i) { return document.getElementById(i); });
      var iks = document.getElementById('iks'); if (iks) iks.classList.add('g');
      var t = document.createElement('div'); t.className = 'ap-tools';
      row.parentElement.insertBefore(t, row); t.appendChild(ia); if (iks) t.appendChild(iks); t.appendChild(menu('Inne sposoby', ids));
      var f = document.getElementById('ifile'); if (f) t.appendChild(f);
      if (!row.children.length) row.remove();
    }
    var ks = document.getElementById('ksF');
    if (ks && !ks.querySelector('.ap-menu')) {
      var cfg = ['ksCfg', 'ivSet', 'ivNum'].map(function (i) { return document.getElementById(i); }).filter(Boolean);
      if (cfg.length) { var m = menu('Ustawienia', cfg, true); m.style.marginLeft = 'auto'; ks.appendChild(m); }
    }
  }
  function chipsFor(det, box) {
    var out = [];
    det.querySelectorAll('[data-f]').forEach(function (f) {
      var val = f.value; if (!val) return;
      var lab = f.getAttribute('aria-label') || '';
      var txt = f.tagName === 'SELECT' ? (f.options[f.selectedIndex] || {}).text : val;
      out.push({ f: f, t: lab + ': ' + txt });
    });
    box.innerHTML = '';
    out.forEach(function (o) {
      var c = document.createElement('span'); c.className = 'ap-chip';
      var t = document.createElement('span'); t.textContent = o.t; t.title = o.t; c.appendChild(t);
      var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Usuń filtr: ' + o.t); x.textContent = '×';
      x.addEventListener('click', function () { o.f.value = ''; o.f.dispatchEvent(new Event('input', { bubbles: true })); o.f.dispatchEvent(new Event('change', { bubbles: true })); chipsFor(det, box); });
      c.appendChild(x); box.appendChild(c);
    });
  }
  function bars() {
    document.querySelectorAll('#view .tbx:not([data-ap])').forEach(function (tbx) {
      tbx.setAttribute('data-ap', '1'); tbx.classList.add('ap-bar');
      var p = tbx.previousElementSibling, ex = null, exw = null, det = null;
      for (var i = 0; i < 4 && p; i++, p = p.previousElementSibling) {
        if (!ex) { var x = p.querySelector && p.querySelector('[data-xp]'); if (x) { ex = x; exw = p; } }
        if (!det && p.tagName === 'DETAILS' && /filtr/i.test((p.querySelector('summary') || {}).textContent || '')) det = p;
      }
      if (ex) { var sm = tbx.querySelector('small'); tbx.insertBefore(ex, sm || null); if (exw && exw !== ex && !exw.children.length) exw.remove(); }
      if (det) {
        det.classList.add('ap-filters'); tbx.parentNode.insertBefore(det, tbx.nextSibling);
        var box = document.createElement('div'); box.className = 'ap-chips'; det.parentNode.insertBefore(box, det.nextSibling);
        var upd = function () { setTimeout(function () { chipsFor(det, box); }, 0); };
        det.addEventListener('input', upd); det.addEventListener('change', upd); chipsFor(det, box);
      }
    });
  }
  function pl(n, f) { var a = Math.abs(n), m10 = a % 10, m100 = a % 100; return n + ' ' + (a === 1 ? f[0] : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? f[1] : f[2])); }
  function zl(n) { return (Math.round(n) || 0).toLocaleString('pl-PL', { maximumFractionDigits: 0 }) + ' zł'; }
  function short() { document.querySelectorAll('details.ap-filters>summary').forEach(function (m) { var t = m.textContent; if (/^Wyszukiwanie i filtry/.test(t)) m.textContent = t.replace('Wyszukiwanie i filtry', 'Filtry'); }); }
  function kpis() {
    var iv = document.getElementById('iv'), t = iv && iv.querySelector('.ap-tools');
    if (!t || iv.querySelector('.ap-kpis') || typeof INV !== 'function') return;
    var all = INV(), L = all.filter(function (v) { return !v.draft; }), dr = all.length - L.length;
    var sum = function (a) { return a.reduce(function (z, v) { return z + (+v.gross || 0); }, 0); };
    var sa = L.filter(function (v) { return v.type === 'sprzedażowa'; }), za = L.filter(function (v) { return v.type === 'zakupowa'; });
    var un = L.filter(function (v) { return v.st !== 'opłacona'; });
    var F = ['faktura', 'faktury', 'faktur'];
    var tile = function (a, b, c) { return '<div class="kpi"><span>' + a + '</span><b>' + b + '</b><em>' + c + '</em></div>'; };
    var k = document.createElement('div'); k.className = 'kpis ap-kpis';
    k.innerHTML = tile('Sprzedaż brutto', zl(sum(sa)), pl(sa.length, F)) + tile('Zakupy brutto', zl(sum(za)), pl(za.length, F)) +
      tile('Do rozliczenia', zl(sum(un)), pl(un.length, ['niezapłacona', 'niezapłacone', 'niezapłaconych'])) +
      tile('Wszystkie faktury', String(all.length), dr ? 'w tym ' + pl(dr, ['robocza', 'robocze', 'roboczych']) : 'w widoku');
    iv.insertBefore(k, t);
  }
  function tune() {
    busy = 0; try { segs(); chrome(); bars(); short(); kpis(); } catch (e) { console.error('apple', e); }
    document.querySelectorAll('.seg').forEach(function (s) {
      var ov = s.scrollWidth > s.clientWidth + 2;
      s.classList.toggle('noov', !ov);
      if (ov && !s.dataset.apc) {
        s.dataset.apc = '1';
        var a = s.querySelector('[aria-pressed="true"]');
        if (a) s.scrollLeft = Math.max(0, a.offsetLeft - (s.clientWidth - a.offsetWidth) / 2);
      }
    });
  }
  new MutationObserver(function () { if (!busy) busy = setTimeout(tune, 120); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', function () { document.querySelectorAll('.seg').forEach(function (s) { delete s.dataset.apc; }); tune(); });
})();
