/* Budowa w telefonie i rzeczy dla nowej firmy:
   - ekran „Dziś na budowie” (panel dzis): obecność, zdjęcie, wpis, usterka,
   - rysowanie po zdjęciu usterki przed zapisem,
   - tygodniowy raport dla inwestora i oferta z kosztorysu (druk / PDF, bez wysyłania),
   - import pracowników, kontrahentów i towarów z Excela lub CSV. */
(function () {
  'use strict';
  var K = window.bosK;
  if (!K) return;
  var h = function (s) { return esc(s == null ? '' : s); };
  var money = function (n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('pl-PL', { useGrouping: 'always', minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0zł'; };
  var readOnly = function () { return !!S.pv || (typeof v8lv === 'function' && v8lv('prj') === 'view'); };
  var sites = function () { return PR().filter(function (p) { return p.type === 'Budowlany'; }); };
  function pick() {
    var L = sites(), id = K.get('__bosPrj');
    return L.filter(function (p) { return p.id === id; })[0] || L[0];
  }

  var css = document.createElement('style');
  css.textContent =
    '.dz-g{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.dz-g .btn{min-height:96px;border-radius:18px;font-size:17px;white-space:normal;width:auto;margin:0}' +
    '.dz-ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px}.dz-ph img{width:100%;height:90px;object-fit:cover;border-radius:10px}' +
    '#bosDraw{position:fixed;inset:0;z-index:10000;background:#000d;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px}' +
    '#bosDraw canvas{max-width:100%;max-height:75vh;touch-action:none;border-radius:10px;background:#fff}#bosDraw .row{justify-content:center;margin:0}#bosDraw p{color:#fff;margin:0}';
  document.head.appendChild(css);

  /* ---- Dziś na budowie ---- */
  function entry(p) {
    p.diary = p.diary || [];
    var x = p.diary.filter(function (e) { return e.d === TODAY; })[0];
    if (!x) { x = { id: bosPw.uid('d'), d: TODAY, w: '', tp: '', c: '', wk: '', pr: '', ph2: [], by: bosPw.me(), ph: '' }; p.diary.push(x); }
    x.ph2 = x.ph2 || [];
    return x;
  }
  function addPhotos(p, files, done) {
    bosPw.imgs(files, function (im) {
      var x = entry(p), before = x.ph2.slice();
      x.ph2 = x.ph2.concat(im).slice(-12);
      try { save(); } catch (e) { x.ph2 = before; toast('Za mało miejsca na zdjęcia'); return; }
      toast('Zdjęcie dodane do dzisiejszego wpisu'); done();
    });
  }
  function view(v) {
    if (!v) return;
    var p = pick();
    if (!p) { v.innerHTML = '<div class="empty"><h3>Brak budów</h3>Dodaj projekt budowlany, aby zbierać obecność, zdjęcia i wpisy.</div>'; return; }
    var ro = readOnly(), mods = window.bosMods ? window.bosMods(p) : [];
    var people = (p.time || []).filter(function (x) { return x.d === TODAY; }).map(function (x) { return x.n; }).filter(function (n, i, a) { return a.indexOf(n) === i; });
    var day = (p.diary || []).filter(function (x) { return x.d === TODAY; });
    var photos = [].concat.apply([], day.map(function (x) { return x.ph2 || []; }));
    var bugs = (p.defects || []).filter(function (x) { return x.d === TODAY && x.k !== 'Odbiór'; });
    var big = function (id, t) { return '<button type="button" class="btn g clk-skip" id="' + id + '">' + t + '</button>'; };
    v.innerHTML = '<div data-keep><select class="sel" id="dzP" aria-label="Budowa" style="width:100%">' + sites().map(function (x) { return '<option value="' + h(x.id) + '"' + (x === p ? ' selected' : '') + '>' + h(x.name) + '</option>'; }).join('') + '</select>' +
      (ro ? '' : '<div class="dz-g">' + big('dzA', '👷<br>Obecność') + (mods.indexOf('bud') >= 0 ? big('dzF', '📷<br>Zdjęcie') + big('dzW', '📝<br>Wpis') : '') + (mods.indexOf('ust') >= 0 ? big('dzU', '⚠️<br>Usterka') : '') + '</div><input type="file" id="dzFile" accept="image/*" capture="environment" hidden>') +
      '<div class="chart"><b>Obecni dziś: ' + people.length + '</b><p style="margin:6px 0 0;color:var(--mut)">' + (people.length ? h(people.join(', ')) : 'Nikt nie ma jeszcze wpisanych godzin.') + '</p></div>' +
      '<div class="chart"><b>Wpis do dziennika</b>' + (day.length ? day.map(function (x) { return '<p style="margin:6px 0 0;white-space:pre-wrap">' + h(x.wk || '(same zdjęcia)') + '</p>'; }).join('') : '<p style="margin:6px 0 0;color:var(--mut)">Brak dzisiejszego wpisu.</p>') +
      (photos.length ? '<div class="dz-ph" style="margin-top:10px">' + photos.map(function (u) { return '<img src="' + u + '" alt="Zdjęcie z dzisiaj">'; }).join('') + '</div>' : '') + '</div>' +
      (bugs.length ? '<div class="chart"><b>Usterki zgłoszone dziś: ' + bugs.length + '</b>' + bugs.map(function (x) { return '<p style="margin:6px 0 0">' + h(x.n) + (x.loc ? ' · ' + h(x.loc) : '') + '</p>'; }).join('') + '</div>' : '') +
      '<div class="row"><button type="button" class="btn g" id="dzD">Raport dzienny</button><button type="button" class="btn g" id="dzT">Raport tygodniowy dla inwestora</button></div></div>';
    var on = function (id, f) { var e = K.el(id); if (e) e.onclick = f; };
    var open_ = function (mod, btn) { window.bosOpen(p, mod); var e = document.getElementById(btn); if (e) e.click(); };
    K.el('dzP').onchange = function () { K.set('__bosPrj', this.value); view(v); };
    on('dzA', function () { window.bosCrew(TODAY, p.id); });
    on('dzF', function () { K.el('dzFile').click(); });
    on('dzW', function () { open_('bud', 'pwdn'); });
    on('dzU', function () { open_('ust', 'pwun'); });
    on('dzD', function () { window.bosReport(p); });
    on('dzT', function () { weekly(p); });
    var f = K.el('dzFile'); if (f) f.onchange = function () { if (f.files.length) addPhotos(p, f.files, function () { view(v); }); };
  }
  K.panel('dzis', 'Dziś na budowie', ['Administrator', 'Prezes', 'Kierownik projektu', 'Pracownik'], view);
  try { mnMK.dzis = 'dziś na budowie obecność zdjęcie wpis usterka telefon'; } catch (e) { }
  /* w menu obok rzeczy codziennych: za „Moje zadania” */
  if (typeof mnDef === 'function') {
    var menu = mnDef;
    mnDef = function () {
      var t = menu(), i = t.map(function (n) { return n.p; }).indexOf('mtk');
      if (i >= 0 && !t.some(function (n) { return n.p === 'dzis'; })) t.splice(i + 1, 0, { id: 'p_dzis', k: 'p', p: 'dzis', n: 'Dziś na budowie' });
      return t;
    };
  }

  /* ---- rysowanie po zdjęciu usterki ---- */
  var passing = false;
  function draw(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); done(file); };
    img.onload = function () {
      URL.revokeObjectURL(url);
      var k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      var g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      var box = document.createElement('div'); box.id = 'bosDraw'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Zaznacz usterkę na zdjęciu');
      box.innerHTML = '<p>Zaznacz usterkę palcem lub myszą</p><div class="row"><button type="button" class="btn" data-a="ok">Zapisz rysunek</button><button type="button" class="btn g" data-a="clr">Wyczyść</button><button type="button" class="btn g" data-a="no">Bez rysunku</button></div>';
      box.insertBefore(c, box.lastChild);
      document.body.appendChild(box);
      var down = false, used = false;
      var at = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
      c.onpointerdown = function (e) { down = true; c.setPointerCapture(e.pointerId); g.lineWidth = Math.max(4, c.width / 130); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#e11d1d'; g.beginPath(); g.moveTo.apply(g, at(e)); };
      c.onpointermove = function (e) { if (!down) return; g.lineTo.apply(g, at(e)); g.stroke(); used = true; };
      c.onpointerup = c.onpointercancel = function () { down = false; };
      box.onclick = function (e) {
        var a = e.target.dataset && e.target.dataset.a; if (!a) return;
        if (a === 'clr') { g.drawImage(img, 0, 0, c.width, c.height); used = false; return; }
        box.remove();
        if (a === 'no' || !used) { done(file); return; }
        c.toBlob(function (b) { done(b ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file); }, 'image/jpeg', .85);
      };
    };
    img.src = url;
  }
  document.addEventListener('change', function (e) {
    var i = e.target;
    if (passing || !i || i.type !== 'file' || !i.files || !i.files.length || typeof DataTransfer !== 'function') return;
    var sh = i.closest && i.closest('#sheetc'), t = sh && sh.querySelector('h3');
    if (!t || !/usterk/i.test(t.textContent)) return;
    var files = [].slice.call(i.files);
    if (!files.every(function (f) { return /^image\//.test(f.type); })) return;
    e.stopImmediatePropagation();
    var out = [];
    (function next(n) {
      if (n < files.length) { draw(files[n], function (f) { out.push(f); next(n + 1); }); return; }
      var dt = new DataTransfer(); out.forEach(function (f) { dt.items.add(f); });
      i.files = dt.files;
      passing = true; try { i.dispatchEvent(new Event('change', { bubbles: true })); } finally { passing = false; }
    })(0);
  }, true);

  /* ---- tygodniowy raport dla inwestora (bez kwot) ---- */
  function weekly(p) {
    var from = K.add(TODAY, -6), to = K.add(TODAY, 7);
    var inWeek = function (d) { return d >= from && d <= TODAY; };
    var diary = (p.diary || []).filter(function (x) { return inWeek(x.d); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var time = (p.time || []).filter(function (x) { return inWeek(x.d); });
    var dt = bosPw.dates(p), ts = p.tasks || [];
    var running = ts.filter(function (t) { return t.st !== 'Gotowe' && dt[t.id] && dt[t.id][0] <= TODAY; });
    var next = ts.filter(function (t) { return t.st !== 'Gotowe' && dt[t.id] && dt[t.id][0] > TODAY && dt[t.id][0] <= to; });
    var bugs = (p.defects || []).filter(function (x) { return x.k !== 'Odbiór' && x.st !== 'Usunięta'; });
    var photos = [].concat.apply([], diary.map(function (x) { return x.ph2 || []; })).slice(-12);
    var days = time.map(function (x) { return x.n + '|' + x.d; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length;
    var body = '<h2>Przebieg prac</h2>' + (diary.length ? bosPw.tbl(['Data', 'Pogoda', 'Wykonane prace', 'Uwagi'], diary.map(function (x) { return [bosPw.fy(x.d), x.w || '', x.wk || '', x.pr || '']; })) : '<p>Brak wpisów w dzienniku w tym okresie.</p>') +
      (running.length ? '<h2>Prace w toku</h2>' + bosPw.tbl(['Zadanie', 'Planowany koniec'], running.map(function (t) { return [t.name, bosPw.fy(dt[t.id][1])]; })) : '') +
      (next.length ? '<h2>Plan na następny tydzień</h2>' + bosPw.tbl(['Zadanie', 'Start'], next.map(function (t) { return [t.name, bosPw.fy(dt[t.id][0])]; })) : '') +
      (bugs.length ? '<h2>Usterki w trakcie usuwania</h2>' + bosPw.tbl(['Usterka', 'Miejsce', 'Termin'], bugs.map(function (x) { return [x.n, x.loc || '', x.due ? bosPw.fy(x.due) : '']; })) : '') +
      (photos.length ? '<h2>Zdjęcia</h2><div>' + photos.map(function (u) { return '<img src="' + u + '" alt="">'; }).join('') + '</div>' : '');
    pd_print(pd_page(p, 'Tygodniowy raport z budowy', bosPw.fy(from) + ' – ' + bosPw.fy(TODAY), [['Postęp całości', Math.round(pprog(p)) + '%'], ['Osobodni w tygodniu', String(days)], ['Wpisy w dzienniku', String(diary.length)], ['Otwarte usterki', String(bugs.length)]], body, ['Kierownik budowy', 'Inwestor / inspektor nadzoru']));
  }
  window.bosWeekly = weekly;

  /* ---- oferta z kosztorysu (ceny z kosztorysu są netto) ---- */
  window.bosOffer = function (p, rows) {
    var E = (rows || (p.pwB || {}).kos || []).filter(function (x) { return +x.q && +x.c; }).map(function (x) { return { n: x.n, u: x.u, q: +x.q, pr: +x.c }; });
    if (!E.length) { toast('Kosztorys jest pusty: dodaj pozycje z ilością i ceną'); return; }
    var net = E.reduce(function (s, x) { return s + Math.round(x.q * x.pr * 100) / 100; }, 0);
    open('<h3>Oferta z kosztorysu</h3><p style="color:var(--mut);font-size:13px">Ceny z kosztorysu są traktowane jako netto. Pozycji: ' + E.length + ', razem ' + money(net) + ' netto.</p>' +
      '<label for="ofK">Dla kogo (nazwa klienta)</label><input id="ofK" value="' + h(p.client || '') + '"><div class="fg"><div><label for="ofV">VAT</label><select id="ofV"><option value="23">23%</option><option value="8">8%</option><option value="0">0% / zwolnione</option></select></div><div><label for="ofD">Ważna (dni)</label><input id="ofD" type="number" min="1" value="30"></div></div>' +
      '<label for="ofU">Uwagi (zakres, terminy, płatności)</label><textarea id="ofU" rows="3"></textarea><div class="row" style="margin:18px 0 0"><button class="btn" id="ofOk">Drukuj / PDF</button><button class="btn g" id="ofX">Anuluj</button></div>');
    K.el('ofX').onclick = close;
    K.el('ofOk').onclick = function () {
      var who = K.el('ofK').value.trim(), rate = +K.el('ofV').value, days = Math.max(1, +K.el('ofD').value || 30), note = K.el('ofU').value.trim(), vat = Math.round(net * rate) / 100;
      if (!who) { toast('Wpisz, dla kogo jest oferta'); return; }
      close();
      var body = bosPw.tbl(['Lp.', 'Pozycja', 'J.m.', 'Ilość', 'Cena netto', 'Wartość netto'], E.map(function (x, i) { return [i + 1, x.n, x.u || '', String(x.q).replace('.', ','), money(x.pr), money(x.q * x.pr)]; })) +
        '<table class="kv"><tr><th>Razem netto</th><td>' + money(net) + '</td></tr><tr><th>VAT ' + rate + '%</th><td>' + money(vat) + '</td></tr><tr><th>Razem brutto</th><td><b>' + money(net + vat) + '</b></td></tr></table>' + bosPw.sec('Uwagi', note);
      pd_print(pd_page(p, 'Oferta', 'z dnia ' + bosPw.fy(TODAY), [['Dla', who], ['Dotyczy', p.name], ['Ważna do', bosPw.fy(K.add(TODAY, days))]], body, ['Wykonawca', 'Zamawiający']));
    };
  };

  /* ---- import z Excela lub CSV ---- */
  window.bosReadRows = function (file) {
    var I = window.bosKsefImport, ext = String(file.name.split('.').pop()).toLowerCase();
    var read = ext === 'xlsx' ? file.arrayBuffer().then(I.parseXlsx) : ext === 'csv' ? file.text().then(function (t) { return v11csv(t); }) : Promise.reject(new Error('Wybierz plik .xlsx albo .csv'));
    return read.then(function (R) { return R.map(function (r) { return r.map(function (c) { return String(c == null ? '' : c).trim(); }); }); });
  };
  window.bosImportRows = function (key, R) {
    var T = V11T[key], ok = 0, all = R.slice(1);
    all.forEach(function (r) { try { ok += T.add(r) || 0; } catch (e) { } });
    save();
    return { ok: ok, skipped: all.length - ok };
  };
  window.bosImport = function (key) {
    var T = V11T[key];
    open('<h3>Wczytaj z Excela: ' + h(T.l) + '</h3><p style="color:var(--mut);font-size:13px">Pierwszy wiersz to nagłówki. Kolumny po kolei: ' + h(T.h.join(', ')) + '. Wczytane wiersze są dopisywane do istniejących.</p>' +
      '<div class="row"><button type="button" class="btn g" id="imW">Pobierz wzór (CSV)</button></div><label for="imF">Plik .xlsx lub .csv</label><input type="file" id="imF" accept=".xlsx,.csv"><div class="row" style="margin:18px 0 0"><button class="btn g" id="imX">Zamknij</button></div>');
    K.el('imX').onclick = close;
    K.el('imW').onclick = function () { saveFile(key + '_wzor.csv', csvOf([T.h])); };
    K.el('imF').onchange = function () {
      var f = this.files[0]; if (!f) return;
      window.bosReadRows(f).then(function (R) {
        var n = window.bosImportRows(key, R);
        close(); renderApp(); toast('Wczytano: ' + n.ok + (n.skipped ? ', pominięto: ' + n.skipped : ''));
      }).catch(function (e) { toast(e && e.message || 'Nie udało się odczytać pliku'); });
    };
  };
  var IMP = { hr: ['people', ['Administrator', 'Prezes', 'HR']], ctr: ['ctr', ['Administrator', 'Prezes', 'Księgowy', 'Handlowiec', 'Dyrektor finansowy']], wh: ['items', ['Administrator', 'Prezes', 'Magazynier']] };
  K.watch(function () {
    if (!K.ready() || S.pv) return;
    var d = IMP[S.panel], v = K.el('view');
    if (!d || !v || d[1].indexOf(S.role) < 0 || K.el('bosImp') || !v.firstElementChild) return;
    v.insertAdjacentHTML('beforeend', '<div class="row" id="bosImp" style="justify-content:flex-end"><button type="button" class="btn g sm">Wczytaj z Excela</button></div>');
    K.el('bosImp').firstElementChild.onclick = function () { window.bosImport(d[0]); };
  });

  /* ---- dane firmy i logo na wydrukach ---- */
  window.bosLetterhead = function (html) {
    if (html.indexOf('iv-logo') >= 0 || html.indexOf('class="bos-lh"') >= 0) return html;
    var c = S.biz.ksefCfg || {}, t = S.biz.invTpl || {}, logo = t.logo || (S.biz.brand || {}).logo || '';
    var line = [c.nip ? 'NIP ' + c.nip : '', c.addr || '', t.contact || ''].filter(Boolean).join(' · ');
    if (!logo && !line) return html;
    var head = '<div class="bos-lh" style="display:flex;align-items:center;gap:14px;margin:0 0 12px">' + (logo ? '<img src="' + h(logo) + '" alt="Logo firmy" style="width:auto!important;height:auto!important;max-height:56px;max-width:180px;border:0;margin:0">' : '') +
      '<div style="font-size:12px"><b>' + h(c.name || S.biz.name || '') + '</b>' + (line ? '<br>' + h(line) : '') + '</div></div>';
    return html.replace(/<body[^>]*>/, function (m) { return m + head; });
  };
})();
