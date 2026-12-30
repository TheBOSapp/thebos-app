/* Dane firmy: jedno okno na nazwę, logo, kolor aplikacji i dane sprzedawcy na fakturach (NIP, adres, kontakt,
   rachunek). Otwierane z Ustawień, z „Wygląd i numeracja” faktur i z ustawień KSeF. Zapis dopiero po „Zapisz”.
   Kierownictwo zmienia też nazwę w aplikacji i kolor; osoba od faktur tylko dane na fakturze. */
(function () {
  var K = window.bosK;
  var COLORS = [['#0071e3', 'niebieski'], ['#1f8f4e', 'zielony'], ['#d33a2c', 'czerwony'], ['#8e5cf7', 'fioletowy'], ['#e08a00', 'pomarańczowy'], ['#0a7c86', 'morski'], ['#c2185b', 'malinowy'], ['#1d1d1f', 'grafitowy']];

  function scaled(img, w, h, type) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(img, 0, 0, w, h); return cv.toDataURL(type, .9);
  }
  function readLogo(file, done) {
    if (file.size > 3e6) { toast('Logo jest za duże (limit 3 MB)'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        var iw = im.width || 420, ih = im.height || 140, k = Math.min(1, 160 / Math.max(iw, ih)), w = Math.min(420, iw);
        done({ app: scaled(im, Math.round(iw * k) || 1, Math.round(ih * k) || 1, 'image/png'), inv: scaled(im, w, Math.round(ih * w / iw) || 1, file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png') });
      };
      im.onerror = function () { toast('Nie można odczytać obrazu'); };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  }

  window.bset = function (done) {
    var D = window.bosInvDoc, c = D.firm(), t = D.tpl(), B = S.biz.brand = S.biz.brand || {}, boss = !S.pv && K.boss();
    var logo = null, color = B.c || '';
    var field = function (id, label, val, extra) { return '<label for="' + id + '">' + label + '</label><input id="' + id + '" value="' + esc(val || '') + '"' + (extra || '') + '>'; };
    open('<h3>Dane firmy</h3>' +
      (boss ? field('fmName', 'Nazwa firmy', S.biz.name) : '') +
      field('fmFull', boss ? 'Pełna nazwa na fakturze (gdy inna)' : 'Nazwa sprzedawcy na fakturze', boss ? (c.name === S.biz.name ? '' : c.name) : (c.name || S.biz.name)) +
      field('fmNip', 'NIP', c.nip, ' inputmode="numeric"') + field('fmAddr', 'Adres (ulica, kod, miasto)', c.addr) +
      field('fmContact', 'Kontakt na fakturze (telefon, e-mail, strona)', t.contact) + field('fmBank', 'Domyślny rachunek bankowy', t.bank) +
      '<label for="fmLogo">Logo (w aplikacji i na fakturach)</label><div class="row" style="gap:10px;align-items:center;margin:0"><span id="fmLp"></span><input type="file" id="fmLogo" accept="image/png,image/jpeg,image/svg+xml,image/webp"><button type="button" class="btn g sm" id="fmLx">Usuń logo</button></div>' +
      (boss ? '<label>Kolor aplikacji</label><div class="row" style="margin:0" role="group" aria-label="Kolor aplikacji">' +
        COLORS.map(function (x) { return '<button type="button" class="btn sm" data-cc="' + x[0] + '" style="background:' + x[0] + ';min-width:34px;height:34px;padding:0;color:#fff" aria-label="Kolor ' + x[1] + '"></button>'; }).join('') +
        '<input type="color" id="fmCc" aria-label="Własny kolor" value="' + esc(color || '#0071e3') + '" style="width:48px;padding:2px"><button type="button" class="btn g sm" id="fmCd">Domyślny</button></div>' : '') +
      '<div class="row" style="margin-top:16px"><button type="button" class="btn" id="fmOk">Zapisz</button><button type="button" class="btn g" id="fmX">Anuluj</button></div>');
    var preview = function () {
      var src = logo ? logo.inv : (t.logo || B.logo || '');
      K.el('fmLp').innerHTML = src ? '<img src="' + esc(src) + '" alt="Logo firmy" style="max-height:50px;max-width:160px">' : '<span style="color:var(--mut)">brak</span>';
      K.el('fmLx').hidden = !src;
    };
    var marks = function () {
      K.el('sheetc').querySelectorAll('[data-cc]').forEach(function (b) { var on = b.dataset.cc === color; b.setAttribute('aria-pressed', on); b.textContent = on ? '✓' : ''; });
    };
    preview(); if (boss) marks();
    K.el('fmLogo').onchange = function (e) { var f = e.target.files[0]; if (f) readLogo(f, function (x) { logo = x; preview(); }); };
    K.el('fmLx').onclick = function () { logo = { app: '', inv: '' }; K.el('fmLogo').value = ''; t = Object.assign({}, t, { logo: '' }); B = Object.assign({}, B, { logo: '' }); preview(); };
    if (boss) {
      K.el('sheetc').querySelectorAll('[data-cc]').forEach(function (b) { b.onclick = function () { color = b.dataset.cc; K.el('fmCc').value = color; marks(); }; });
      K.el('fmCc').onchange = function (e) { color = e.target.value; marks(); };
      K.el('fmCd').onclick = function () { color = ''; marks(); };
    }
    K.el('fmX').onclick = function () { close(); if (done) done(); };
    K.el('fmOk').onclick = function () {
      var nip = K.el('fmNip').value.trim();
      if (nip && window.bosKsef && !bosKsef.nipOk(nip)) { toast('NIP ma niepoprawną sumę kontrolną'); return; }
      if (boss) {
        var name = K.el('fmName').value.trim();
        if (!name) { toast('Podaj nazwę firmy'); return; }
        S.biz.name = name;
        var brand = S.biz.brand = S.biz.brand || {};
        if (color) brand.c = color; else delete brand.c;
        if (logo) { if (logo.app) brand.logo = logo.app; else delete brand.logo; }
      }
      Object.assign(D.firm(), { name: K.el('fmFull').value.trim(), nip: nip, addr: K.el('fmAddr').value.trim() });
      Object.assign(D.tpl(), { contact: K.el('fmContact').value.trim(), bank: K.el('fmBank').value.trim() });
      if (logo) D.tpl().logo = logo.inv;
      save(); close(); applyBrand(); renderApp(); toast('Zapisano dane firmy'); if (done) done();
    };
  };
})();
