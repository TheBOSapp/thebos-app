/* Faktury: podpowiedzi VAT dla budowlanki (odwrotne obciążenie, MPP, biała lista), rabat, zaliczki i faktura końcowa, rodzaj faktury. */
(function () {
  var K = window.bosK, D = window.bosInvDoc;
  if (!D || typeof invForm !== 'function') return;
  var r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };
  var prev = window.invForm;
  var RATE_KEYS = function (L) { var g = {}; L.forEach(function (l) { var k = String(l.vr); g[k] = (g[k] || 0) + l.net; }); return g; };

  window.invForm = function (v, idx) {
    var orig = v; prev(v, idx);
    var sh = document.getElementById('sheetc'), det = sh && sh.querySelector('details'); if (!det || sh.querySelector('#ivVat')) return;
    var o = Object.assign({}, orig), grid = det.querySelector('.fg'), ap = idx >= 0 && !o.draft;
    grid.insertAdjacentHTML('beforeend',
      '<div><label>Rodzaj faktury</label><select data-h="adv">' + [['', 'Zwykła'], ['zaliczkowa', 'Zaliczkowa'], ['końcowa', 'Końcowa (rozlicza zaliczki)']].map(function (x) { return '<option value="' + x[0] + '"' + ((o.adv || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Zaliczki rozliczone tą fakturą</label><input data-h="advOf" value="' + esc(o.advOf || '') + '"></div>' +
      '<div><label>Rachunek sprawdzony na białej liście VAT (data)</label><input type="date" data-h="wl" value="' + esc(o.wl || '') + '"></div>');
    det.open = true;
    var box = document.createElement('div'); box.id = 'ivVat'; box.setAttribute('role', 'status'); box.style.cssText = 'margin:8px 0;font-size:13px';
    det.insertAdjacentElement('afterend', box);
    var tools = document.createElement('div'); tools.className = 'row'; tools.style.cssText = 'margin:6px 0;align-items:center;flex-wrap:wrap';
    tools.innerHTML = '<label for="ivDp" style="margin:0">Rabat</label><input id="ivDp" type="number" min="0" max="100" step="0.01" style="width:80px" placeholder="%"><button type="button" class="btn g sm" id="ivDb">Dodaj linię rabatu</button>' +
      '<span id="ivAdvW" style="display:none"><select id="ivAs" aria-label="Faktura zaliczkowa"></select> <button type="button" class="btn g sm" id="ivAb">Odlicz zaliczkę</button></span>';
    box.insertAdjacentElement('afterend', tools);
    if (ap) tools.querySelectorAll('input,button,select').forEach(function (e) { e.disabled = true; });

    var now = function () { return D.readForm(orig); };
    var hint = function () {
      var d = now(), L = D.lines(d), sale = d.type === 'sprzedażowa', gross = +d.gross || 0, h = [];
      if (d.rc) h.push('<span class="ok">Odwrotne obciążenie: VAT rozlicza nabywca. Na pozycjach ustawiona jest stawka „oo”. Faktura musi zawierać adnotację „odwrotne obciążenie”.</span>');
      else if (L.some(function (l) { return l.vr === 'oo'; })) h.push('<span class="bad">Są pozycje ze stawką „oo”, ale nie wybrano „Odwrotne obciążenie: Tak”.</span>');
      if (sale && !d.rc && !d.mpp && gross >= 15000 && L.some(function (l) { return +l.vr > 0; })) h.push('<span class="bad">Brutto od 15 000 zł. Roboty budowlane z załącznika 15 do ustawy o VAT wymagają adnotacji „mechanizm podzielonej płatności”. Włącz ją, jeśli to Twój przypadek.</span>');
      if (!sale && gross > 15000 && !d.wl && d.meth !== 'gotówka') h.push('<span class="bad">Zakup powyżej 15 000 zł: sprawdź rachunek dostawcy na białej liście VAT i wpisz datę sprawdzenia (inaczej ryzyko utraty kosztu i odpowiedzialności solidarnej).</span>');
      if (!sale && d.mpp && !d.rc) h.push('<span>Zapłać z rachunku VAT (podzielona płatność).</span>');
      if (d.adv === 'końcowa' && !d.advOf) h.push('<span class="bad">Faktura końcowa: odlicz wcześniejsze zaliczki przyciskiem poniżej.</span>');
      box.innerHTML = h.map(function (x) { return '<div style="margin:3px 0">' + x + '</div>'; }).join('');
      var w = K.el('ivAdvW'), s = K.el('ivAs'); if (!w || !s) return;
      var adv = d.adv === 'końcowa' ? INV().filter(function (x) { return x.adv === 'zaliczkowa' && !x.draft && x.type === d.type && x.party === d.party && (',' + String(d.advOf || '') + ',').indexOf(',' + x.id + ',') < 0; }) : [];
      w.style.display = adv.length ? '' : 'none';
      s.innerHTML = adv.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.id) + ' (' + K.zl(x.gross) + ')</option>'; }).join('');
    };
    sh.addEventListener('change', function (e) {
      if (e.target.dataset && e.target.dataset.h === 'rc') {
        sh.querySelectorAll('[data-k="vr"]').forEach(function (i) { if (e.target.value === 'tak') i.value = 'oo'; else if (i.value === 'oo') i.value = ''; });
      }
      hint();
    });
    sh.addEventListener('input', function (e) { if (e.target.dataset && (e.target.dataset.h || e.target.dataset.i !== undefined)) hint(); });
    hint();

    K.el('ivDb').onclick = function () {
      var p = +K.el('ivDp').value; if (!(p > 0 && p <= 100)) { toast('Wpisz rabat w procentach (0–100)'); return; }
      var d = now(), L = D.lines(d), g = RATE_KEYS(L), multi = Object.keys(g).length > 1;
      d.items = d.items.slice();
      Object.keys(g).forEach(function (k) {
        if (!g[k]) return;
        d.items.push({ n: 'Rabat ' + String(p).replace('.', ',') + '%' + (multi ? ' (stawka ' + k + ')' : ''), u: 'szt.', qty: -1, price: r2(g[k] * p / 100), vr: multi || isNaN(+k) ? k : '', cat: d.cat || '', sub: '', wh: '' });
      });
      invForm(d, idx);
    };
    K.el('ivAb').onclick = function () {
      var id = K.el('ivAs').value, a = INV().filter(function (x) { return x.id === id; })[0]; if (!a) return;
      var d = now(), g = RATE_KEYS(D.lines(a)), rate = a.rate;
      d.items = d.items.slice();
      Object.keys(g).forEach(function (k) { d.items.push({ n: 'Zaliczka wg faktury ' + a.id, u: 'szt.', qty: -1, price: r2(g[k]), vr: k, cat: d.cat || '', sub: '', wh: '' }); });
      d.advOf = d.advOf ? d.advOf + ',' + a.id : a.id;
      invForm(d, idx);
    };
  };

})();
