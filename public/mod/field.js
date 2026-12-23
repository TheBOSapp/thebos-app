/* Praca w terenie: tryb prosty, godziny brygady, pogoda do dziennika. */
(function () {
  var K = window.bosK;
  var lead = function () {
    var m = me();
    return K.role('Administrator', 'Prezes', 'Kierownik projektu', 'HR') || !!(m && /kierownik|brygadz|majster/i.test(m.role || ''));
  };
  var sites = function () { return PR().filter(function (p) { return p.type === 'Budowlany'; }); };
  /* Tryb prosty jest dla telefonu. Na laptopie i dużym ekranie nie działa, żeby nie psuć widoku. */
  var narrow = function () { return window.matchMedia('(max-width: 899px)').matches; };
  var simple = function () { var v = K.get('awsimple'); return narrow() && (v === '1' || (v === null && !!S && S.role === 'Pracownik')); };
  var wasNarrow = narrow();
  window.addEventListener('resize', function () { var n = narrow(); if (n !== wasNarrow) { wasNarrow = n; if (K.ready()) renderApp(); } });

  /* ---- godziny brygady ---- */
  function crew(day, pid) {
    var L = sites().length ? sites() : PR();
    if (!L.length) { toast('Najpierw dodaj budowę (projekt)'); return; }
    var p = L.filter(function (x) { return x.id === pid; })[0] || L[0];
    L.forEach(function (x) { x.id = x.id || K.id('p'); });
    day = day || TODAY;
    var own = [];
    (p.team || []).forEach(function (t) { own.push(t.n); });
    (p.tasks || []).forEach(function (t) { own = own.concat(t.who || []); });
    var all = PE().map(function (x) { return x.n; });
    var names = own.concat(all).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
    var done = {};
    (p.time || []).forEach(function (x) { if (x.d === day) done[x.n] = (done[x.n] || 0) + (+x.h || 0); });
    open('<h3>Godziny brygady</h3><label for="bcP">Budowa</label><select id="bcP">' + L.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x === p ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') +
      '</select><label for="bcD">Dzień</label><input id="bcD" type="date" value="' + day + '" max="' + TODAY + '"><label for="bcH">Godzin dla każdego</label><input id="bcH" type="number" step="0.25" min="0.25" max="24" value="8">' +
      '<div style="max-height:34vh;overflow:auto;margin-top:8px">' + (names.length ? names.map(function (n, i) {
        return '<label class="bos-chk"><input type="checkbox" data-bc="' + i + '"><span>' + esc(n) + (done[n] ? '<br><small style="color:var(--mut)">już wpisane: ' + String(done[n]).replace('.', ',') + ' h</small>' : '') + '</span><input type="number" step="0.25" min="0.25" max="24" data-bch="' + i + '" placeholder="8" aria-label="Godziny: ' + esc(n) + '"></label>';
      }).join('') : '<div class="empty">Brak pracowników. Dodaj ich w HR.</div>') +
      '</div><div class="row" style="margin-top:14px"><button class="btn" id="bcOk">Zapisz</button><button class="btn g" id="bcAll">Zaznacz ekipę budowy</button><button class="btn g" id="bcX">Anuluj</button></div>');
    K.el('bcP').onchange = function (e) { crew(K.el('bcD').value, e.target.value); };
    K.el('bcD').onchange = function (e) { crew(e.target.value, p.id); };
    K.el('bcX').onclick = close;
    K.el('bcAll').onclick = function () {
      names.forEach(function (n, i) { if ((!own.length || own.indexOf(n) >= 0) && !done[n]) document.querySelector('[data-bc="' + i + '"]').checked = true; });
    };
    K.el('bcOk').onclick = function () {
      var d = K.el('bcD').value, std = K.num(K.el('bcH').value), rows = [], bad = false;
      names.forEach(function (n, i) {
        if (!document.querySelector('[data-bc="' + i + '"]').checked) return;
        var v = document.querySelector('[data-bch="' + i + '"]').value, h = v ? K.num(v) : std;
        if (!(h > 0 && h + (done[n] || 0) <= 24)) bad = n;
        rows.push({ id: K.id('h'), d: d, n: n, h: h, t: '', ph: '' });
      });
      if (!d || d > TODAY) { toast('Wybierz dzień, nie z przyszłości'); return; }
      if (bad) { toast('Sprawdź godziny: ' + bad + ' (razem najwyżej 24 h na dzień)'); return; }
      if (!rows.length) { toast('Zaznacz pracowników'); return; }
      var twice = rows.filter(function (r) { return done[r.n]; });
      if (twice.length && !confirm('Te osoby mają już godziny w tym dniu: ' + twice.map(function (r) { return r.n; }).join(', ') + '. Dopisać kolejne?')) return;
      p.time = (p.time || []).concat(rows);
      save(); close(); renderApp(); toast('Zapisano godziny: ' + rows.length + ' os.');
    };
  }

  /* ---- zestawienie miesięczne dla księgowości ---- */
  function monthRows(m) {
    var by = {};
    var of = function (n) { return by[n] || (by[n] = { n: n, site: 0, reg: 0, days: {}, leave: 0 }); };
    var put = function (n, d, h, f) { if (!n || !d || d.slice(0, 7) !== m || !(+h)) return; var r = of(n); r[f] += +h; r.days[d] = 1; };
    PR().forEach(function (p) {
      (p.time || []).forEach(function (x) { put(x.n, x.d, x.h, 'site'); });
      (p.tasks || []).forEach(function (t) { (t.lg || []).forEach(function (l) { if (!l.pwh) put(l.w, l.d, l.h, 'site'); }); });
    });
    (S.biz.tm || []).forEach(function (x) { put(x.who, x.d, x.h, 'reg'); });
    (S.biz.lv || []).forEach(function (l) {
      if (l.st !== 'Zaakceptowany') return;
      for (var d = l.from; d && d <= l.to; d = K.add(d, 1)) { var w = new Date(d + 'T12:00:00').getDay(); if (d.slice(0, 7) === m && w && w < 6) of(l.who).leave++; }
    });
    return Object.keys(by).sort().map(function (n) { return by[n]; });
  }
  var h2 = function (n) { return String(Math.round(n * 100) / 100).replace('.', ','); };
  function month(m) {
    m = m || TODAY.slice(0, 7);
    var R = monthRows(m), head = ['Pracownik', 'Godziny na budowach', 'Rejestr czasu pracy', 'Dni z wpisem', 'Dni urlopu / nieobecności'];
    var rows = R.map(function (r) { return [r.n, h2(r.site), h2(r.reg), Object.keys(r.days).length, r.leave]; });
    open('<h3>Godziny za miesiąc</h3><label for="bmM">Miesiąc</label><input id="bmM" type="month" value="' + m + '">' +
      (R.length ? '<div style="overflow:auto;max-height:42vh"><table class="tb"><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(String(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>' : '<div class="empty">Brak godzin w tym miesiącu.</div>') +
      '<p style="font-size:13px;color:var(--mut)">„Na budowach” i „Rejestr czasu pracy” to dwa osobne źródła. Jeśli ktoś wpisał te same godziny w obu, nie sumuj ich.</p><div class="row"><button class="btn" id="bmC">Pobierz CSV (Excel)</button><button class="btn g" id="bmX">Zamknij</button></div>');
    K.el('bmM').onchange = function (e) { if (e.target.value) month(e.target.value); };
    K.el('bmC').onclick = function () { saveFile('godziny_' + m + '.csv', csvOf([head].concat(rows))); };
    K.el('bmX').onclick = close;
  }
  window.bosCrew = crew;
  window.bosMonth = month;

  /* ---- pulpit i tryb prosty ---- */
  function setSimple(on) { K.set('awsimple', on ? '1' : '0'); S.panel = 'dash'; save(); renderApp(); }
  K.watch(function () {
    if (!K.ready()) { document.body.classList.remove('bos-simple', 'bos-dash'); return; }
    var on = simple(), dash = S.panel === 'dash', v = K.el('view');
    document.body.classList.toggle('bos-simple', on);
    document.body.classList.toggle('bos-dash', dash);
    document.body.classList.toggle('bos-sun', K.get('awsun') === '1');
    var out = K.el('bosOut');
    if (on && !out && v) {
      if (v) v.insertAdjacentHTML('afterbegin', '<button class="btn g" id="bosOut" type="button" aria-label="Wyłącz tryb prosty">↩ Pełna aplikacja</button>');
      K.el('bosOut').onclick = function () { setSimple(false); };
    } else if (out && !on) out.remove();
    var back = K.el('bosBack');
    if (on && !dash && !back) {
      document.body.insertAdjacentHTML('beforeend', '<button class="btn" id="bosBack">‹ Start</button>');
      K.el('bosBack').onclick = function () { K.go('dash'); };
    } else if (back && (!on || dash)) back.remove();
    if (!dash || K.el('bosXs') || (!v.querySelector('.kpis') && !on)) return;
    var b = [];
    var add = function (t, f) { b.push([t, f]); };
    var budowa = sites().length > 0;
    if (budowa && lead() && !S.pv) add('👷 Godziny brygady', function () { crew(); });
    if (K.can('lve')) add('🌴 Urlop / wniosek', function () { K.go('lve'); });
    if (on && K.can('mtk')) add('✅ Moje zadania', function () { K.go('mtk'); });
    if (K.can('trm')) add('📅 Terminy', function () { K.go('trm'); });
    if (!on && K.can('rnt')) add('📊 Rentowność budów', function () { K.go('rnt'); });
    if (!on && K.role('Administrator', 'Prezes', 'HR', 'Księgowy', 'Kierownik projektu')) add('🧾 Godziny za miesiąc', function () { month(); });
    if (on || narrow()) add(on ? '↩ Pełna aplikacja' : '📱 Tryb prosty', function () { setSimple(!on); });
    add(K.get('awsun') === '1' ? '🌙 Zwykły kontrast' : '☀️ Wysoki kontrast', function () { K.set('awsun', K.get('awsun') === '1' ? '0' : '1'); renderApp(); });
    var html = '<section class="bos-x" id="bosXs">' + b.map(function (x, i) { return '<button type="button" class="btn g" data-bx="' + i + '">' + x[0] + '</button>'; }).join('') + '</section>';
    var today = K.el('bosToday');
    if (today) today.insertAdjacentHTML('afterend', html);
    else if (!budowa || on) v.insertAdjacentHTML('afterbegin', html);
    else return; /* czekamy, aż pojawi się „Dziś na budowie” */
    v.querySelectorAll('[data-bx]').forEach(function (x) { x.onclick = b[+x.dataset.bx][1]; });
  });

  /* ---- pogoda (MET Norway, CC BY 4.0) i uwaga o dzienniku ---- */
  function describe(code) {
    if (/thunder/.test(code)) return /burz/i;
    if (/snow|sleet/.test(code)) return /śnieg/i;
    if (/rain/.test(code)) return /deszcz|opad/i;
    if (/fog/.test(code)) return /mgł/i;
    if (/clearsky|fair/.test(code)) return /słon|pogodn/i;
    return /pochmur|chmur/i;
  }
  function weather(button) {
    if (!navigator.geolocation || !navigator.onLine) { toast('Pogoda wymaga internetu i dostępu do lokalizacji'); return; }
    button.disabled = true; button.textContent = 'Pobieranie…';
    var end = function (msg) { button.disabled = false; button.textContent = 'Pobierz pogodę'; if (msg) toast(msg); };
    navigator.geolocation.getCurrentPosition(function (pos) {
      fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + pos.coords.latitude.toFixed(2) + '&lon=' + pos.coords.longitude.toFixed(2))
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (j) {
          var d = j.properties.timeseries[0].data, t = K.el('pwdt'), w = K.el('pwdw');
          if (!t || !w) return;
          t.value = Math.round(d.instant.details.air_temperature);
          var next = d.next_1_hours || d.next_6_hours, re = describe(next ? next.summary.symbol_code : '');
          var opt = [].slice.call(w.options).filter(function (o) { return re.test(o.text); })[0];
          if (opt) w.value = opt.value;
          var wind = d.instant.details.wind_speed;
          end('Wstawiono: ' + w.value + ', ' + t.value + '°C' + (wind != null ? ', wiatr ' + Math.round(wind) + ' m/s' : '') + '. Sprawdź przed zapisem.');
        })
        .catch(function () { end('Nie udało się pobrać pogody'); });
    }, function () { end('Brak zgody na lokalizację'); }, { timeout: 10000, maximumAge: 600000 });
  }
  K.watch(function () {
    var ok = K.el('pwdk2');
    if (ok && K.el('pwdt') && !K.el('bosW')) {
      ok.parentElement.insertAdjacentHTML('beforebegin', '<div style="margin-top:12px"><button type="button" class="btn g sm" id="bosW">Pobierz pogodę</button><small style="display:block;color:var(--mut)">Bieżąca, dla Twojej lokalizacji. Dane: <a href="https://api.met.no/doc/License" target="_blank" rel="noreferrer">MET Norway, CC BY 4.0</a></small></div>');
      K.el('bosW').onclick = function () {
        var d = K.el('pwdd');
        if (d && d.value !== TODAY) { toast('Pogodę można pobrać tylko dla dzisiejszego wpisu'); return; }
        weather(this);
      };
    }
    var n = K.el('pwdn');
    if (n && !K.el('bosDz')) n.parentElement.insertAdjacentHTML('beforebegin', '<div class="bos-note" id="bosDz"><b>Dziennik wewnętrzny.</b> Nie zastępuje urzędowego dziennika budowy (papierowego ani w systemie EDB). Papierowy urzędowy dziennik można uzyskać do 31.12.2029.</div>');
  });
})();
