/* Pasek boczny: ikony, rzadziej używane panele poza paskiem (skróty na Pulpicie, w Finansach i w Projektach). */
(function () {
  var K = window.bosK;
  var ST = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">';
  var P = {
    dash: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
    wyw: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    wtd: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    bb: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    fin: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    inv: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    pay: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    buy: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 7H6"/>',
    prj: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    org: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
    hr: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 20a7 7 0 0 0-4-6.3"/>',
    wh: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    sal: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
    crm: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
    leg: '<path d="M12 3v18M5 21h14M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
    lrn: '<path d="M22 9L12 4 2 9l10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
    mkt: '<path d="M3 11v3a1 1 0 0 0 1 1h2l8 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M18 8a5 5 0 0 1 0 7"/>',
    prc: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
    rnt: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    kgw: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    trm: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wnd: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>',
    grp: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    chk: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>',
    lst: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
    act: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    pin: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    def: '<circle cx="12" cy="12" r="3.5"/>',
    it: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    car: '<path d="M5 17H3v-5l2-5h14l2 5v5h-2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M3 12h18"/>',
    brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'
  };
  P.bkb = P.prj; P.eks = P.inv; P.rec = P.pay; P.onb = P.hr; P.edoc = P.inv; P.rpt = P.fin;
  P.ph_op1 = P.car; P.ph_fi1 = P.card; P.ph_le1 = P.leg; P.myeq = P.box; P.mylic = P.kgw; P.mtk = P.chk; P.tsk = P.chk; P.wnk = P.msg; P.wsz = P.lst; P.gen = P.act; P.tms = P.trm; P.lve = P.cal; P.ctr = P.inv; P.leg2 = P.leg;
  P.kpi = P.chart; P.ana = P.chart; P.bud = P.fin; P.cen = P.pay; P.por = P.org; P.res = P.hr; P.ofc = P.org; P.pfe = P.prj; P.war = P.kgw; P.qc = P.chk; P.tl = P.cal; P.rej = P.lst; P.gov = P.leg; P.scp = P.prj; P.ctxd = P.wyw;
  var icon = function (id) { var k = P[id] ? id : /^(ph_|pj_|gn_)/.test(id) ? 'prj' : 'def'; return ST + P[k] + '</svg>'; };
  window.bosIcons = { icon: icon, P: P };
  var AWAY = ['rnt', 'trm', 'kgw', 'wnd'];   /* poza paskiem bocznym */
  var NAMES = { bkb: 'Budowa: dokumenty', eks: 'Księgowość i kopie', rnt: 'Rentowność budów', trm: 'Terminy', kgw: 'Kaucje i gwarancje', wnd: 'Windykacja' };
  var TILES = { inv: ['wnd', 'kgw'], dash: ['rnt', 'trm', 'kgw', 'wnd'], fin: ['rnt', 'kgw', 'wnd', 'trm'], prj: ['rnt', 'trm', 'kgw', 'bkb'] };

  var css = document.createElement('style');
  css.textContent = '.nav .ic{width:18px;height:18px;margin-right:10px;vertical-align:-4px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;opacity:.85}.nav.on .ic{opacity:1}' +
    '#bosSc{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}#bosSc>span{color:var(--mut);font-size:13px;margin-right:2px}#bosSc .btn .ic{width:16px;height:16px;margin-right:6px;vertical-align:-3px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}';
  document.head.appendChild(css);

  K.watch(function () {
    if (!K.ready()) return;
    document.querySelectorAll('#side .nav[data-p]').forEach(function (b) {
      if (AWAY.indexOf(b.dataset.p) >= 0) { b.remove(); return; }
      if (!b.querySelector(':scope>.ic')) b.insertAdjacentHTML('afterbegin', icon(b.dataset.p));
    });
    document.querySelectorAll('#side .nav[data-mg]').forEach(function (b) {
      if (!b.querySelector(':scope>.ic')) b.insertAdjacentHTML('afterbegin', icon('grp'));
    });
    var v = K.el('view'), L = TILES[S.panel];
    if (!v || !L || K.el('bosSc')) return;
    var al = allowed(), items = L.filter(function (id) { return al.indexOf(id) >= 0 && id !== S.panel; });
    if (!items.length) return;
    var d = document.createElement('div'); d.id = 'bosSc'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Na skróty');
    d.innerHTML = '<span>Na skróty:</span>' + items.map(function (id) { return '<button type="button" class="btn g sm" data-sc="' + id + '">' + icon(id) + NAMES[id] + '</button>'; }).join('');
    v.insertBefore(d, v.firstChild);
    d.querySelectorAll('[data-sc]').forEach(function (b) { b.onclick = function () { K.go(b.dataset.sc); }; });
  });
  /* te same panele wchodzą też na listę „Chcę zrobić” */
  if (typeof WTD !== 'undefined') [['Finanse', 'Sprawdzić rentowność budów', 'rnt'], ['Projekty', 'Zobaczyć terminy', 'trm'], ['Projekty', 'Sprawdzić kaucje i gwarancje', 'kgw'], ['Finanse', 'Windykować przeterminowane faktury', 'wnd']].forEach(function (x) { WTD.push([x[0], x[1], x[2], 0, 0]); });
})();
