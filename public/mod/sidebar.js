/* Pasek boczny: stały nagłówek (logo + jedna wyszukiwarka + zegar pracy), „Dostosuj menu” na dole,
   zablokowane moduły domyślnie ukryte, lżejsze sfery z ikonami i licznikami, jedna otwarta sfera,
   aktywny moduł rozwinięty i widoczny, zwijanie do paska ikon (komputer), szuflada na telefonie, klawiatura. */
(function () {
  var K = window.bosK, I = window.bosIcons;
  var RAIL = 'bos_rail', OPEN = 'bos_mnO';
  var SPH = { s_prod: 'box', s_cli: 'hr', s_biz: 'brief', a_op: 'prc', a_ad: 'org', a_fi: 'fin', a_le: 'leg', a_hr: 'hr', a_pu: 'buy', a_it: 'it', a_in: 'chart' };
  var phone = function () { return innerWidth <= 820; };
  var ico = function (id) { return I ? I.icon(id) : ''; };
  var chev = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 6l-6 6 6 6"/></svg>';

  /* stan rozwinięcia sfer pamiętany między sesjami */
  try { var sv = JSON.parse(K.get(OPEN) || 'null'); if (sv && typeof sv === 'object') S.mnO = Object.assign(sv, S.mnO || {}); } catch (e) {}
  var persist = function () { try { K.set(OPEN, JSON.stringify(S.mnO || {})); } catch (e) {} };

  /* jedna sfera naraz (najwyższy poziom) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#mntree [data-mg^="s_"]'); if (!b || b.getAttribute('aria-expanded') === 'true') return;
    var m = S.mnO = S.mnO || {}; document.querySelectorAll('#mntree [data-mg^="s_"]').forEach(function (o) { if (o !== b) m[o.dataset.mg] = false; });
  }, true);

  function label(t) { var d = document.createElement('div'); d.className = 'sb-h'; d.textContent = t; return d; }

  function build() {
    var side = K.el('side'); if (!side || S.setup || K.el('sbHead') || !K.el('mntree')) return;
    side.setAttribute('role', 'navigation'); side.setAttribute('aria-label', 'Menu główne');
    var brand = side.firstElementChild, tree = K.el('mntree'), foot = side.querySelector('.sidefoot');

    /* nagłówek */
    var head = document.createElement('div'); head.id = 'sbHead';
    if (brand && !brand.id) {
      brand.className = 'sb-brand'; brand.setAttribute('role', 'link'); brand.tabIndex = 0; brand.setAttribute('aria-label', 'Przejdź do pulpitu');
      brand.onclick = function () { S.panel = 'dash'; save(); renderApp(); }; brand.onkeydown = function (e) { if (e.key === 'Enter') brand.onclick(); };
      head.appendChild(brand);
    }
    var q = document.createElement('button'); q.type = 'button'; q.id = 'sbq'; q.className = 'sb-q'; q.setAttribute('aria-label', 'Szukaj w aplikacji');
    q.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg><span class="sb-l">Szukaj</span><kbd>Ctrl K</kbd>';
    q.onclick = function () { openSearch(); };
    var col = document.createElement('button'); col.type = 'button'; col.id = 'sbCol'; col.className = 'sb-col'; col.innerHTML = chev; col.setAttribute('aria-label', 'Zwiń menu'); col.title = 'Zwiń menu';
    col.onclick = function () { var on = !document.body.classList.contains('sb-rail'); document.body.classList.toggle('sb-rail', on); try { K.set(RAIL, on ? '1' : ''); } catch (e) {} col.setAttribute('aria-label', on ? 'Rozwiń menu' : 'Zwiń menu'); col.title = col.getAttribute('aria-label'); };
    var cl = document.createElement('button'); cl.type = 'button'; cl.id = 'sbX'; cl.className = 'sb-x'; cl.textContent = '×'; cl.setAttribute('aria-label', 'Zamknij menu'); cl.onclick = closeDrawer;
    var row = document.createElement('div'); row.className = 'sb-row'; row.appendChild(q); row.appendChild(col); row.appendChild(cl); head.appendChild(row);
    var tm = K.el('v29w'); if (tm) { tm.classList.add('sb-timer'); head.appendChild(tm); }
    side.insertBefore(head, side.firstChild);

    /* zbędne dubletów: powiadomienia (dzwonek), wyszukiwarka w stopce i filtr modułów */
    ['v15b', 'srch2', 'mnq'].forEach(function (id) { var e = K.el(id); if (e) e.setAttribute('hidden', ''); });

    /* Dostosuj menu: sterowanie ułożeniem pod jednym przyciskiem na dole */
    var cfg = document.createElement('details'); cfg.id = 'sbCfg'; cfg.innerHTML = '<summary><svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span class="sb-l">Dostosuj menu</span></summary><div class="sb-cfgb"></div>';
    var body = cfg.querySelector('.sb-cfgb'); ['mnbar', 'mnyr'].forEach(function (id) { var e = K.el(id); if (e) body.appendChild(e); });
    var bar = K.el('mnbar'); if (bar) { var mq = bar.querySelector('#mnq'); if (mq) mq.remove(); }
    var cm = K.el('bosCm');
    if (foot) { foot.insertBefore(cfg, foot.firstChild); if (cm) foot.appendChild(cm); } else side.appendChild(cfg);

    organize(tree);
  }

  function organize(tree) {
    /* nagłówki grup w liście głównej */
    var first = tree.querySelector('.nav[data-p]:not([data-lk])'); 
    var txt = function (b) { return (b.textContent || '').replace(/\s+/g, ' ').trim(); };
    var items = [].slice.call(tree.children);
    var pulpit = items.filter(function (b) { return b.dataset && b.dataset.p === 'dash'; })[0];
    if (pulpit) tree.insertBefore(label('Główne'), pulpit);
    var work = items.filter(function (b) { return b.dataset && /^(Wszystkie prace|Cała działalność bieżąca|Wszystkie projekty)$/.test(txt(b)); })[0];
    if (work) tree.insertBefore(label('Praca'), work);
    var sl = tree.querySelector('.sphlab'); if (sl) sl.textContent = 'Sfery';
    var fav = K.el('bosFav'); if (fav) tree.insertBefore(fav, tree.firstChild);

    /* ikony sfer i obszarów, liczniki alertów */
    var M = []; try { M = mnMods(); } catch (e) {}
    var al = []; try { al = v15alerts(false); } catch (e) {}
    var by = {}; al.forEach(function (a) { by[a.p] = (by[a.p] || 0) + 1; });
    tree.querySelectorAll('.nav[data-mg]').forEach(function (b) {
      var id = b.dataset.mg, ic = b.querySelector(':scope>.ic'), g = SPH[id];
      if (g && ic) ic.outerHTML = ico(g);
      var name = (b.querySelector('.spn') || b).textContent.replace(/^[▸▾]\s*/, '').trim(), top = /^s_/.test(id), n = 0;
      M.forEach(function (m) { if (by[m.p] && ((top && m.path[0] === name) || (!top && m.path[1] === name))) n += by[m.p]; });
      if (n) { var sp = document.createElement('span'); sp.className = 'sb-n'; sp.textContent = n > 99 ? '99+' : n; sp.setAttribute('aria-label', 'Alerty: ' + n); (b.querySelector('.spx') ? b.insertBefore(sp, b.querySelector('.spx')) : b.appendChild(sp)); }
      if (b.dataset.sfd) { b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') || 'false'); }
    });
    var on = tree.querySelector('.nav.on[data-p]'); if (on) on.setAttribute('aria-current', 'page');

    /* zablokowane: domyślnie ukryte, wiersz z liczbą na dole listy */
    var key = (typeof mnKey === 'function' ? mnKey() : S.role), lk = S.biz.mnlk = S.biz.mnlk || {};
    var lc = PANELS.filter(function (p) { return allowed().indexOf(p[0]) < 0; }).length;
    if (lk[key] === undefined && lc) { lk[key] = true; save(); setTimeout(renderApp, 0); return; }
    if (lc) {
      var hidden = !!lk[key], r = document.createElement('button'); r.type = 'button'; r.className = 'nav sb-lock';
      r.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><span class="sb-l">' + (hidden ? 'Ukryte moduły bez uprawnień: ' + lc + '. Pokaż' : 'Ukryj moduły bez uprawnień (' + lc + ')') + '</span>';
      r.onclick = function () { lk[key] = !hidden; save(); renderApp(); };
      tree.appendChild(r);
    }
  }

  /* aktywny moduł: rozwiń jego sfery i przewiń do niego */
  var lastReveal = '';
  function reveal() {
    var tree = K.el('mntree'); if (!tree || S.setup || lastReveal === S.panel + '|' + (S.mnO ? 1 : 0)) return;
    var on = tree.querySelector('.nav.on[data-p]');
    if (!on) {
      var m = null; try { m = mnMods().filter(function (x) { return x.p === S.panel; })[0]; } catch (e) {}
      if (m && m.path.length && !tree.querySelector('.nav[data-p="' + S.panel + '"]')) {
        var o = S.mnO = S.mnO || {}, ch = false;
        m.path.forEach(function (nm, i) { tree.querySelectorAll('.nav[data-mg]').forEach(function (b) { var t = (b.querySelector('.spn') || b).textContent.replace(/^[▸▾]\s*/, '').trim(); if (t === nm && o[b.dataset.mg] !== true) { if (i === 0) document.querySelectorAll('#mntree [data-mg^="s_"]').forEach(function (z) { if (z !== b) o[z.dataset.mg] = false; }); o[b.dataset.mg] = true; ch = true; } }); });
        lastReveal = S.panel + '|1'; if (ch) { persist(); renderApp(); } return;
      }
    }
    lastReveal = S.panel + '|' + (S.mnO ? 1 : 0);
    if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }

  /* telefon: szuflada */
  function closeDrawer() { var s = K.el('side'); if (s) s.classList.remove('on'); }
  function drawer() {
    var s = K.el('side'); if (!s || s.dataset.sbd) return; s.dataset.sbd = '1';
    var bd = K.el('sbBd'); if (!bd) { bd = document.createElement('div'); bd.id = 'sbBd'; bd.onclick = closeDrawer; document.body.appendChild(bd); }
    new MutationObserver(function () {
      var on = s.classList.contains('on') && phone(); bd.style.display = on ? 'block' : 'none';
      if (on) { var q = K.el('sbq'); if (q) setTimeout(function () { q.focus(); }, 50); } else if (document.activeElement && s.contains(document.activeElement)) { var h = K.el('tbm'); if (h) h.focus(); }
    }).observe(s, { attributes: true, attributeFilter: ['class'] });
    var x0 = 0, y0 = 0;
    s.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    s.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; if (phone() && x0 - t.clientX > 70 && Math.abs(t.clientY - y0) < 60) closeDrawer(); }, { passive: true });
    s.addEventListener('click', function (e) { if (phone() && e.target.closest('.nav[data-p]')) closeDrawer(); });
    /* klawiatura w drzewie */
    s.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && phone()) { closeDrawer(); return; }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) < 0 || e.target.closest('input,select,textarea')) return;
      var L = [].slice.call(s.querySelectorAll('button:not([hidden]),summary,[role=link]')).filter(function (x) { return x.offsetParent !== null && !x.closest('[hidden]'); }), i = L.indexOf(document.activeElement);
      if (!L.length) return; e.preventDefault();
      i = e.key === 'Home' ? 0 : e.key === 'End' ? L.length - 1 : Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); L[i].focus();
    });
  }

  /* przejdź do treści */
  function skip() {
    if (K.el('sbSkip')) return; var a = document.createElement('a'); a.id = 'sbSkip'; a.href = '#view'; a.textContent = 'Przejdź do treści'; a.className = 'sb-skip';
    a.onclick = function (e) { e.preventDefault(); var v = K.el('view'); if (v) { v.tabIndex = -1; v.focus(); } };
    document.body.insertBefore(a, document.body.firstChild);
  }

  var css = document.createElement('style');
  css.textContent =
    '#sbHead{position:sticky;top:-18px;z-index:3;margin:-18px -10px 6px;padding:14px 10px 8px;background:var(--sf);border-bottom:1px solid var(--line)}' +
    '#sbHead .sb-brand{padding:0 2px 10px!important;cursor:pointer;border-radius:10px}#sbHead .sb-brand small{display:none}' +
    '.sb-row{display:flex;gap:6px;align-items:center}.sb-q{flex:1;min-width:0;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--mut);font:inherit;font-size:14px;cursor:pointer;text-align:left}.sb-q .ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}.sb-q .sb-l{flex:1}.sb-q kbd{font:11px system-ui;border:1px solid var(--line);border-radius:6px;padding:1px 6px}' +
    '.sb-col,.sb-x{flex:none;width:44px;height:44px;border:1px solid var(--line);border-radius:12px;background:transparent;color:inherit;cursor:pointer;display:grid;place-items:center;font-size:22px;line-height:1}.sb-col .ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.sb-x{display:none}' +
    '#sbHead .sb-timer{display:flex;width:100%;margin-top:8px;min-height:44px;justify-content:center}' +
    '.sb-h{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);padding:10px 12px 2px}' +
    '#side #mntree .nav.sp.sh{background:transparent!important;box-shadow:none!important;border-left:3px solid var(--c);border-radius:4px 10px 10px 4px;font-weight:600;margin-top:4px}#side #mntree .nav.sp.sh .ic{color:var(--c);opacity:1}#side #mntree .nav.sp.sh.sfon,#side #mntree .nav.sp.sh:hover{background:color-mix(in srgb,var(--c) 10%,transparent)!important}' +
    '#side #mntree .nav.sp.z0,#side #mntree .nav.sp.z1{background:transparent}#side #mntree .nav.sp.z0:hover,#side #mntree .nav.sp.z1:hover{background:color-mix(in srgb,var(--c) 10%,transparent)}#side #mntree .nav.sp.on{background:color-mix(in srgb,var(--c) 18%,transparent)!important;font-weight:600}' +
    '.sb-n{flex:none;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#dc2626;color:#fff;font:700 11px/20px system-ui;text-align:center;margin-left:auto}' +
    '.sb-lock{color:var(--mut);font-size:13px;margin-top:8px;border-top:1px solid var(--line);border-radius:0 0 10px 10px}' +
    '#sbCfg{border-top:1px solid var(--line);margin-top:4px}#sbCfg summary{list-style:none;cursor:pointer;display:flex;align-items:center;min-height:44px;padding:0 12px;border-radius:10px;font-size:14px}#sbCfg summary::-webkit-details-marker{display:none}#sbCfg summary:hover{background:var(--acs,rgba(0,0,0,.05))}#sbCfg summary .ic{width:18px;height:18px;margin-right:10px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.sb-cfgb{padding:4px 0 8px}' +
    '#side .nav{min-height:44px}#side .nav.sb-lock .ic{margin-right:10px}' +
    '.sb-skip{position:fixed;left:8px;top:-60px;z-index:200;background:var(--ink,#111);color:#fff;padding:10px 14px;border-radius:10px;text-decoration:none}.sb-skip:focus{top:8px}' +
    '#sbBd{display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:14}' +
    '@media(max-width:820px){.sb-x{display:grid}.sb-col{display:none}#side{inset:0 12% 0 0!important}}' +
    '@media(min-width:821px){.sb-rail .app{--sw:68px}.sb-rail #side{padding-left:8px;padding-right:8px}.sb-rail #side .sb-l,.sb-rail #side .sb-h,.sb-rail #side .sphlab,.sb-rail #side .spn,.sb-rail #side .spx,.sb-rail #side kbd,.sb-rail #sbHead .sb-brand span,.sb-rail #side .sb-n,.sb-rail #bosFav,.sb-rail .sb-cfgb,.sb-rail #sbHead .sb-timer{display:none!important}' +
    '.sb-rail #side .nav,.sb-rail #side .sb-q,.sb-rail #sbCfg summary{font-size:0;justify-content:center;padding-left:0;padding-right:0}.sb-rail #side .nav .ic,.sb-rail .sb-q .ic,.sb-rail #sbCfg summary .ic{margin:0}.sb-rail .sb-col .ic{transform:rotate(180deg)}.sb-rail .sb-row{flex-direction:column}.sb-rail #side .nav[data-p]{padding-left:0!important}}' +
    '@media(prefers-reduced-motion:reduce){#side{transition:none!important}}';
  document.head.appendChild(css);
  try { if (K.get(RAIL)) document.body.classList.add('sb-rail'); } catch (e) {}

  var oR = renderApp;
  renderApp = function () { oR.apply(this, arguments); try { if (!S.setup) { build(); drawer(); skip(); reveal(); persist(); var c = K.el('sbCol'); if (c) { var on = document.body.classList.contains('sb-rail'); c.setAttribute('aria-label', on ? 'Rozwiń menu' : 'Zwiń menu'); c.title = c.getAttribute('aria-label'); } } } catch (e) { console.error('pasek', e); } };
  window.bosSidebar = { reveal: reveal };
})();
