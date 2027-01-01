/* Pulpit: ważne na górze (powitanie → „Wymaga uwagi” → liczby → zespół → skróty → „Dziś na budowie”),
   jeden rząd skrótów bez powtórzeń i emoji, klikalne karty, odkładanie spraw do jutra, kwoty skrócone,
   „Dziś na budowie” zwinięte dla ról biurowych. Nie rusza trybu prostego. */
(function () {
  var K = window.bosK, I = window.bosIcons;
  if (!K || typeof renderApp !== 'function') return;
  var SN = 'bos_dsn', TIP = 'bos_dtip';
  var FIELD = ['Kierownik projektu', 'Magazynier', 'Brygadzista', 'Kierownik budowy'];
  var DAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  var MON = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  /* karta → panel */
  var KP = [[/gotówk|wynik operac/i, 'fin'], [/lejek|sprzeda/i, 'sal'], [/przeterminowane należ/i, 'wnd'], [/ponad budżet/i, 'rnt'],
    [/poniżej minimum|zapas/i, 'wh'], [/dostaw|zamówienia w drodze/i, 'buy'], [/zadania/i, 'mtk']];
  /* skrót → ikona */
  var SI = [[/brygady/i, 'hr'], [/urlop|wniosek/i, 'cal'], [/termin/i, 'trm'], [/rentown/i, 'rnt'], [/kaucj|gwaranc/i, 'kgw'], [/windyk/i, 'wnd'],
    [/godziny za/i, 'chk'], [/zadania/i, 'wtd']];
  var SUN = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var PHONE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg>';
  var BACK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>';
  var ico = function (id) { return I ? I.icon(id) : ''; };
  var plain = function (s) { return String(s || '').replace(/[←-⯿\uD800-\uDFFF️‍]+/g, '').replace(/\s+/g, ' ').trim(); };
  var load = function () { try { return JSON.parse(K.get(SN) || '{}') || {}; } catch (e) { return {}; } };
  var tomorrow = function () { var d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
  var todayIso = function () { return new Date().toISOString().slice(0, 10); };

  var css = document.createElement('style');
  css.textContent = [
    '#view .dgr{display:flex;flex-wrap:wrap;align-items:flex-end;gap:4px 12px;margin:4px 0 14px}',
    '#view .dgr .dg-t{flex:1 1 260px;min-width:0;display:flex;flex-direction:column;gap:2px}',
    '#view .dgr .dg-d{color:var(--mut);font-size:13px}',
    '.dg-cfg{display:inline-flex;align-items:center;gap:6px}',
    '#dgl .dg-r{display:flex;align-items:stretch;gap:6px;margin:0 0 6px}',
    '#dgl .dg-r>.att{flex:1 1 auto;min-width:0;margin:0}',
    '#dgl .dg-b{flex:none;display:flex;gap:6px;align-items:center}',
    '#dgl .dg-b .btn{min-height:40px;white-space:nowrap}',
    '.dg-z{margin:8px 0 0;font-size:13px}.dg-z button{background:none;border:0;color:var(--ac);cursor:pointer;padding:8px 0;font:inherit}',
    '#view .kpis.dg-k{margin-top:18px;grid-template-columns:repeat(var(--dn,4),minmax(0,1fr))}',
    '.kpi.dg-l{cursor:pointer}.kpi.dg-l:hover,.kpi.dg-l:focus-visible{border-color:var(--ac)}',
    '.kpi.dg-l:focus-visible{outline:2px solid var(--ac);outline-offset:2px}',
    'body:not(.bos-simple) #view>#bosSc,body:not(.bos-simple) #view>#bosXs{display:none!important}',
    '#dsc{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}',
    '#dsc .btn{display:inline-flex;align-items:center;gap:7px;min-height:40px;width:auto;margin:0}',
    '#dsc .ic,.dg-cfg .ic{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    'details.dtd{margin:16px 0}details.dtd>summary{cursor:pointer;padding:12px 4px;font-weight:600;list-style:none}',
    'details.dtd>summary::before{content:"▸ ";color:var(--mut)}details.dtd[open]>summary::before{content:"▾ "}',
    'details.dtd>#bosToday>h3{display:none}',
    '.dg-on{border:1px solid var(--line);background:var(--sf);border-radius:16px;padding:16px;margin:0 0 14px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}',
    '.dg-on b{flex:1 1 220px}',
    '.dg-tip{color:var(--mut);font-size:13px;display:flex;gap:8px;align-items:center;margin:14px 0 0}',
    '.dg-tip button{background:none;border:0;color:var(--mut);cursor:pointer;min-width:32px;min-height:32px;font:inherit}',
    '@media(max-width:820px){#view .kpis.dg-k{grid-template-columns:repeat(2,minmax(0,1fr))}#view .kpis.dg-k .kpi:last-child:nth-child(odd){grid-column:1/-1}',
    '#dgl .dg-b [data-go]{display:none}#dgl .dg-b .btn{min-width:44px;padding:0 10px}',
    '}'
  ].join('');
  document.head.appendChild(css);

  function greeting(v) {
    var g = v.querySelector('#dgr'); if (!g || g.dataset.dgd) return;
    var d = new Date(), t = g.querySelector('small'), b = g.querySelector('b');
    g.dataset.dgd = '1';
    var wrap = document.createElement('div'); wrap.className = 'dg-t';
    while (g.firstChild) wrap.appendChild(g.firstChild);
    var dt = document.createElement('span'); dt.className = 'dg-d'; dt.textContent = DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
    wrap.insertBefore(dt, wrap.firstChild);
    g.appendChild(wrap);
    v.querySelectorAll('.row').forEach(function (r) { if (!r.children.length && !r.textContent.trim()) r.remove(); });
  }

  function attention(v) {
    var l = v.querySelector('#dgl'); if (!l || l.dataset.dgs) return; l.dataset.dgs = '1';
    var sn = load(), today = todayIso(), hidden = 0;
    l.querySelectorAll('.att[data-dg]').forEach(function (a) {
      var tx = (a.querySelector('.t') || a).textContent.trim();
      var w = document.createElement('div'); w.className = 'dg-r'; a.parentNode.insertBefore(w, a); w.appendChild(a);
      var bx = document.createElement('div'); bx.className = 'dg-b';
      bx.innerHTML = '<button type="button" class="btn g sm" data-go>Otwórz</button><button type="button" class="btn g sm" data-sn aria-label="Odłóż do jutra: ' + tx.replace(/"/g, '') + '">Odłóż</button>';
      w.appendChild(bx);
      bx.querySelector('[data-go]').onclick = function () { a.click(); };
      bx.querySelector('[data-sn]').onclick = function (e) {
        e.stopPropagation(); var m = load(); m[tx] = tomorrow(); try { K.set(SN, JSON.stringify(m)); } catch (x) {}
        w.hidden = true; w.dataset.sn = '1'; if (typeof toast === 'function') toast('Odłożone do jutra'); tally(v);
      };
      w.dataset.k = tx;
      if (sn[tx] && sn[tx] > today) { w.hidden = true; w.dataset.sn = '1'; hidden++; }
    });
    tally(v);
  }
  function tally(v) {
    var l = v.querySelector('#dgl'); if (!l) return;
    var rows = [].slice.call(l.querySelectorAll('.dg-r')), vis = rows.filter(function (r) { return !r.hidden; }), snz = rows.filter(function (r) { return r.dataset.sn; });
    var ok = l.querySelector('.dis.ok'), z = l.querySelector('.dg-z');
    if (!ok && !vis.length && rows.length) { ok = document.createElement('div'); ok.className = 'dis ok'; ok.textContent = 'Wszystko w porządku. Nic więcej nie czeka na dziś.'; l.insertBefore(ok, l.firstChild); }
    if (ok && vis.length && ok.dataset.x) { ok.remove(); }
    if (ok && !rows.length && !ok.dataset.x) { /* oryginalny komunikat */ }
    if (z) z.remove();
    if (snz.length) {
      z = document.createElement('div'); z.className = 'dg-z';
      z.innerHTML = '<button type="button">Pokaż odłożone (' + snz.length + ')</button>';
      z.firstChild.onclick = function () { var m = load(); snz.forEach(function (r) { r.hidden = false; delete r.dataset.sn; delete m[r.dataset.k]; }); try { K.set(SN, JSON.stringify(m)); } catch (x) {} tally(v); };
      l.appendChild(z);
    }
    var sm = v.querySelector('#dgr small');
    if (sm && rows.length) { var u = vis.filter(function (r) { return r.querySelector('.att.u'); }).length; sm.textContent = vis.length ? (u ? u + (u === 1 ? ' pilna sprawa' : u < 5 ? ' pilne sprawy' : ' pilnych spraw') : 'Brak pilnych spraw') + ' · ' + vis.length + ' do przejrzenia' + (snz.length ? ' · odłożone: ' + snz.length : '') : 'Nic nie czeka na Twoją uwagę'; }
  }

  function cards(v) {
    var k = v.querySelector('.kpis'); if (!k || k.dataset.dgk) return; k.dataset.dgk = '1';
    [].slice.call(k.querySelectorAll('.kpi')).forEach(function (c) {
      var lb = (c.querySelector('span') || c).textContent, b = c.querySelector('b'), val = b ? b.textContent.trim() : '';
      if (/ponad budżet/i.test(lb) && /^0$/.test(val)) { c.remove(); return; }
      var m = /^(-?\d[\d\s\u00a0]*),00(\s*zł)$/.exec(val);   /* jeden format kwot: pełne złote, bez „,00” */
      if (b && m) { b.title = val; b.textContent = m[1] + m[2]; }
      var p = ''; KP.some(function (r) { if (r[0].test(lb)) { p = r[1]; return true; } });
      if (p && K.can(p)) {
        c.classList.add('dg-l'); c.tabIndex = 0; c.setAttribute('role', 'link'); c.setAttribute('aria-label', plain(lb) + ': ' + val + '. Otwórz');
        var go = function () { K.go(p); }; c.onclick = go; c.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      }
    });
    var n = k.querySelectorAll('.kpi').length; if (!n) { k.remove(); return; }
    k.classList.add('dg-k'); k.style.setProperty('--dn', n <= 5 ? n : 3);
  }

  function shortcuts(v) {
    var a = v.querySelector('#bosSc'), b = v.querySelector('#bosXs'), d = v.querySelector('#dsc');
    if (!a && !b) return d;
    /* źródła zostają w DOM (inne warstwy je odtwarzają), ukrywa je CSS; tu tylko pośredniczące przyciski */
    var seen = {}, items = [];
    [a, b].forEach(function (src) {
      if (!src) return;
      [].slice.call(src.querySelectorAll('button')).forEach(function (x) {
        var t = plain(x.textContent); if (!t || seen[t.toLowerCase()]) return; seen[t.toLowerCase()] = 1; items.push([t, x]);
      });
    });
    var sig = items.map(function (i) { return i[0]; }).join('|');
    if (d && d.dataset.sig === sig) return d;
    if (!d) { d = document.createElement('div'); d.id = 'dsc'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Skróty'); }
    d.dataset.sig = sig; d.innerHTML = '';
    items.forEach(function (i) {
      var t = i[0], ic = '';
      if (/słońce|kontrast/i.test(t)) ic = SUN; else if (/prosty/i.test(t)) ic = PHONE; else if (/pełna/i.test(t)) ic = BACK;
      else SI.some(function (r) { if (r[0].test(t)) { ic = ico(r[1]); return true; } });
      var n = document.createElement('button'); n.type = 'button'; n.className = 'btn g sm'; n.innerHTML = ic + '<span></span>'; n.lastChild.textContent = t;
      n.onclick = function () { i[1].click(); }; d.appendChild(n);
    });
    return d;
  }

  function empty() {
    try { return S.mode === 'own' && S.role === 'Administrator' && !S.pv && typeof INV === 'function' && !INV().length && K.can('inv'); } catch (e) { return false; }
  }
  function tipText() {
    var t = { 'Administrator': 'Wskazówka: przypnij ulubione moduły gwiazdką ★ obok tytułu. Pojawią się na górze menu.', 'Magazynier': 'Wskazówka: towary poniżej minimum zobaczysz w Magazynie, a zamówienia w Zakupach.', 'Kierownik projektu': 'Wskazówka: „Dziś na budowie” pozwala dodać wpis ze zdjęciem w kilka sekund.' };
    return t[S.role] || 'Wskazówka: Ctrl+K szuka w całej aplikacji.';
  }

  function organize() {
    var v = K.el('view'); if (!v || S.setup || !S.biz || S.panel !== 'dash' || document.body.classList.contains('bos-simple')) return;
    var g = v.querySelector('#dgr'); if (!g) return;
    greeting(v); attention(v); cards(v);
    var sc = shortcuts(v), today = v.querySelector('#bosToday'), team = v.querySelector('#bosTeam'), k = v.querySelector('.kpis');
    var h = [].slice.call(v.querySelectorAll('h3.sec')).filter(function (x) { return /Wymaga uwagi/.test(x.textContent); })[0];
    var grp = [];
    if (h) { var n = h; while (n && !(n !== h && (n.tagName === 'P' || n.id === 'bosTeam' || n.id === 'dsc' || n.id === 'bosToday' || n.classList.contains('kpis') || n.classList.contains('dtd')))) { grp.push(n); n = n.nextElementSibling; } }
    var field = FIELD.indexOf(S.role) >= 0 || (S.uid && FIELD.indexOf(S.role) >= 0);
    if (today && !field && !(today.parentElement && today.parentElement.classList.contains('dtd'))) {
      var det = document.createElement('details'); det.className = 'dtd'; det.innerHTML = '<summary>Dziś na budowie</summary>'; det.appendChild(today); today = det;
    } else if (today && today.parentElement && today.parentElement.classList.contains('dtd')) today = today.parentElement;
    var old = v.querySelector('.dg-on'); if (old) old.remove();
    var order = [g];
    if (field && today) order.push(today);
    if (empty()) { var c = document.createElement('div'); c.className = 'dg-on'; c.innerHTML = '<b>Zacznij od pierwszej faktury. Pulpit wypełni się liczbami.</b><button type="button" class="btn sm">Wystaw fakturę</button>'; c.querySelector('button').onclick = function () { K.go('inv'); }; order.push(c); }
    order = order.concat(grp);
    var charts = window.bosCharts && window.bosCharts.dash(v);
    if (k) order.push(k); if (charts) order.push(charts); if (team) order.push(team); if (sc) order.push(sc);
    if (!field && today) order.push(today);
    var seen = [].slice.call(v.children).filter(function (x) { return order.indexOf(x) < 0 && !x.classList.contains('dg-tip') && !(x.tagName === 'P' && /Wskazówka/.test(x.textContent)); });
    order = order.concat(seen);
    var tip = v.querySelector('.dg-tip');
    [].slice.call(v.children).forEach(function (x) { if (x.tagName === 'P' && /Wskazówka: naciśnij/.test(x.textContent)) x.remove(); });
    order = arrange(v, order, { attention: grp, kpi: [k], charts: [charts], team: [team], shortcuts: [sc], today: [today] });
    var want = order.filter(Boolean), cur = [].slice.call(v.children).filter(function (x) { return x !== tip; });
    if (want.length === cur.length && want.every(function (x, i) { return x === cur[i]; })) return;
    want.forEach(function (x) { v.appendChild(x); });
    if (!tip && K.get(TIP) !== '1') {
      tip = document.createElement('div'); tip.className = 'dg-tip';
      tip.innerHTML = '<span></span><button type="button" aria-label="Ukryj wskazówkę">✕</button>'; tip.firstChild.textContent = tipText();
      tip.lastChild.onclick = function () { try { K.set(TIP, '1'); } catch (e) {} tip.remove(); };
    }
    if (tip) v.appendChild(tip);
  }

  var SECT = [['attention', 'Wymaga uwagi'], ['kpi', 'Kafelki z liczbami'], ['charts', 'Wykresy'], ['team', 'Zespół'], ['shortcuts', 'Skróty'], ['today', 'Dziś na budowie']];
  function dkey() { return S.uid || 'r:' + S.role; }
  function dcfg() { var c = (S.biz.dashCfg || {})[dkey()] || {}; return { order: (c.order || []).slice(), hide: c.hide || {} }; }
  /* własna kolejność i ukrywanie bloków; bez ustawień układ zostaje taki jak dotąd */
  function arrange(v, order, by) {
    var c = dcfg(), btn = v.querySelector('.dg-cfg');
    SECT.forEach(function (s) { (by[s[0]] || []).forEach(function (e) { if (e) e.classList.toggle('dg-off', !!c.hide[s[0]]); }); });
    if (c.order.length) {
      var slots = [], blocks = [];
      c.order.forEach(function (id) { (by[id] || []).forEach(function (e) { if (e && order.indexOf(e) >= 0) blocks.push(e); }); });
      order.forEach(function (e, i) { if (blocks.indexOf(e) >= 0) slots.push(i); });
      order = order.slice(); slots.forEach(function (at, i) { order[at] = blocks[i]; });
    }
    if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn g sm dg-cfg'; btn.textContent = 'Dostosuj pulpit'; btn.onclick = cfgSheet; }
    return order.concat(btn);
  }
  function cfgSheet() {
    var c = dcfg(), L = (c.order.length ? c.order : SECT.map(function (s) { return s[0]; })).filter(function (id) { return SECT.some(function (s) { return s[0] === id; }); });
    var name = function (id) { return SECT.filter(function (s) { return s[0] === id; })[0][1]; };
    var put = function () { (S.biz.dashCfg = S.biz.dashCfg || {})[dkey()] = { order: L, hide: c.hide }; save(); renderApp(); cfgDraw(); };
    var cfgDraw = function () {
      open('<h3>Dostosuj pulpit</h3>' + L.map(function (id, i) {
        return '<div class="bos-line" data-keep style="padding:4px 0"><label style="display:flex;gap:10px;align-items:center;min-height:44px;margin:0;color:inherit"><input type="checkbox" data-dv="' + id + '" style="width:18px;height:18px;margin:0"' + (c.hide[id] ? '' : ' checked') + '> ' + name(id) + '</label><span style="display:flex;gap:6px"><button type="button" class="btn g sm" data-du="' + i + '" aria-label="Wyżej: ' + name(id) + '"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="btn g sm" data-dd="' + i + '" aria-label="Niżej: ' + name(id) + '"' + (i < L.length - 1 ? '' : ' disabled') + '>↓</button></span></div>';
      }).join('') + '<div class="row" style="margin-top:12px"><button type="button" class="btn" id="dcOk">Gotowe</button><button type="button" class="btn g" id="dcR">Przywróć domyślny</button></div>');
      var box = K.el('sheetc');
      box.querySelectorAll('[data-dv]').forEach(function (x) { x.onchange = function () { c.hide[x.dataset.dv] = !x.checked; put(); }; });
      box.querySelectorAll('[data-du],[data-dd]').forEach(function (x) { x.onclick = function () { var i = +(x.dataset.du || x.dataset.dd), j = x.dataset.du ? i - 1 : i + 1, t = L[i]; L[i] = L[j]; L[j] = t; put(); }; });
      K.el('dcOk').onclick = close;
      K.el('dcR').onclick = function () { if (S.biz.dashCfg) delete S.biz.dashCfg[dkey()]; save(); close(); renderApp(); };
    };
    cfgDraw();
  }

  /* Pulpit składają kolejne warstwy (skróty, „Dziś na budowie”, zespół), które dochodzą po kilkudziesięciu ms.
     Do czasu ułożenia widok jest ukryty (visibility), żeby po F5 i wejściu na Pulpit nie mignął surowy, „stary” układ.
     Odkrywamy po 100 ms ciszy w #view, najpóźniej po 900 ms. */
  var cvT = null, cvQ = null, cvMo = null, cvRaf = 0;
  var cvCss = document.createElement('style'); cvCss.textContent = 'html body #view .dg-off{display:none!important}html body #view .dg-cfg{align-self:flex-start;margin-top:16px}html body.dg-cv #view{visibility:hidden}'; document.head.appendChild(cvCss);
  function uncover() {
    document.body.classList.remove('dg-cv');
    if (cvMo) { cvMo.disconnect(); cvMo = null; }
    clearTimeout(cvT); clearTimeout(cvQ); cancelAnimationFrame(cvRaf);
  }
  function settle() { clearTimeout(cvQ); cvQ = setTimeout(uncover, 100); }
  function cover() {
    var v = K.el('view');
    if (!v || S.setup || !S.biz || S.panel !== 'dash' || document.body.classList.contains('bos-simple')) { uncover(); return; }
    if (cvMo) cvMo.disconnect();
    clearTimeout(cvT); cancelAnimationFrame(cvRaf);
    document.body.classList.add('dg-cv');
    cvMo = new MutationObserver(function () {
      cancelAnimationFrame(cvRaf);
      cvRaf = requestAnimationFrame(function () { try { organize(); } catch (e) {} settle(); });
    });
    cvMo.observe(v, { childList: true });
    settle(); cvT = setTimeout(uncover, 900);
  }

  var o = renderApp;
  renderApp = function () {
    var r = o.apply(this, arguments);
    try { organize(); } catch (e) { if (window.console) console.warn('dash', e); }
    try { cover(); } catch (e) { uncover(); }
    [350, 1200].forEach(function (t) { setTimeout(function () { try { organize(); } catch (e) {} }, t); });
    return r;
  };
  window.bosDash = { organize: organize };
})();
