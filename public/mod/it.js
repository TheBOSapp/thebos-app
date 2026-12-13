/* Zgłoszenia IT: pracownicy zgłaszają błędy i pomysły do aplikacji oraz zwykłe sprawy IT (sprzęt, konta, sieć).
   Informatyk (Administrator, Prezes) prowadzi je, a zgłoszenia do aplikacji eksportuje (PDF, Excel, Word, CSV) dla twórcy.
   Nic nie jest wysyłane automatycznie: eksport pobiera się lub drukuje ręcznie. Dane: S.biz.itk. */
(function () {
  var K = window.bosK, Lg = window.bosLogic;
  var ID = 'ph_it2';
  var CAT = { app: 'Aplikacja The BOS', wew: 'Wewnętrzne IT' };
  var SUB = { app: ['Błąd, coś nie działa', 'Pomysł, usprawnienie', 'Pytanie, nie wiem jak'], wew: ['Sprzęt', 'Konto i dostęp', 'Oprogramowanie', 'Sieć i internet', 'Drukarka i telefon', 'Inne'] };
  var PRI = ['Niski', 'Normalny', 'Wysoki', 'Krytyczny'], SLA = { Niski: 14, Normalny: 7, Wysoki: 3, Krytyczny: 1 };
  var ST = ['Nowe', 'W toku', 'Czeka na twórcę', 'Rozwiązane', 'Zamknięte'];
  var list = function () { return S.biz.itk = S.biz.itk || []; };
  var mine = function () { return K.boss(); };
  var who = function () { try { return (typeof me === 'function' && me() && me().n) || S.role; } catch (e) { return S.role; } };
  var isOpen = function (t) { return t.st !== 'Rozwiązane' && t.st !== 'Zamknięte'; };
  var late = function (t) { return isOpen(t) && t.due && t.due < TODAY; };
  var next = function () { var n = list().reduce(function (a, t) { return Math.max(a, +String(t.n).replace(/\D/g, '') || 0); }, 0) + 1; return 'IT-' + String(n).padStart(3, '0'); };
  var tech = function () {
    var errs = []; try { errs = JSON.parse(K.get('bos_errlog') || '[]').slice(0, 3).map(function (e) { return e.t + ' ' + e.m; }); } catch (e) {}
    return 'Przeglądarka: ' + navigator.userAgent + '\nEkran: ' + innerWidth + 'x' + innerHeight + '\nPanel: ' + (S.panel || '') + '\nRola: ' + S.role + (errs.length ? '\nOstatnie błędy: ' + errs.join(' | ') : '');
  };

  /* kopiowanie zgłoszenia jako zwykły tekst (do wklejenia w wiadomość do informatyka lub twórcy) */
  function ticketText(t) {
    return ['ZGŁOSZENIE ' + t.n + ': ' + t.t, 'Rodzaj: ' + CAT[t.cat] + ' / ' + t.sub, 'Pilność: ' + t.pr + ' | status: ' + t.st,
      'Zgłosił(a): ' + t.who + ' (' + t.role + '), ' + t.cr, t.scr && !t.env ? 'Ekran: ' + t.scr : '', 'Opis: ' + (t.d || '-'), t.shot ? 'Zrzut ekranu: dołączony do zgłoszenia w aplikacji (nie jest kopiowany jako tekst)' : '', t.env ? '--- dane techniczne ---\n' + t.env : ''].filter(Boolean).join('\n');
  }
  function copyText(txt) {
    var ok = function () { toast('Skopiowano do schowka'); };
    var fb = function () { var a = document.createElement('textarea'); a.value = txt; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Nie udało się skopiować'); } a.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fb); else fb();
  }

  /* ctx (opcjonalnie): dane zebrane przez przycisk „Zgłoś błąd” w pasku górnym (mod/report.js) */
  function form(prefCat, ctx) {
    var viaBtn = !!ctx;
    if (!ctx && window.bosBug) { try { ctx = window.bosBug.collect('z formularza Zgłoszeń IT'); } catch (e) { ctx = null; } }
    var snap = function () { return ctx ? window.bosBug.lines(ctx).join('\n') : tech(); };
    open('<h3>Nowe zgłoszenie</h3><div class="fg"><div><label for="itC">Czego dotyczy</label><select id="itC"><option value="app">' + CAT.app + ' (błąd, pomysł)</option><option value="wew">' + CAT.wew + ' (sprzęt, konta, sieć)</option></select></div><div><label for="itS">Rodzaj</label><select id="itS"></select></div><div style="grid-column:1/-1"><label for="itT">Krótki tytuł</label><input id="itT" maxlength="120"></div><div style="grid-column:1/-1"><label for="itD">Co się stało i co miało się stać</label><textarea id="itD" rows="4" style="width:100%"></textarea></div><div><label for="itP">Pilność</label><select id="itP">' + PRI.map(function (p) { return '<option' + (p === 'Normalny' ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div></div>' +
      '<label class="bos-chk" id="itTechL"><input type="checkbox" id="itTech" checked> <span>Dołącz dane techniczne (ekran, rola, urządzenie, ostatnie kroki i błędy). Pomaga znaleźć błąd.</span></label>' +
      '<div id="itShotB" data-keep style="margin-top:8px"><label class="bos-chk"><input type="checkbox" id="itShotOn"> <span id="itShotT">Dołącz zrzut ekranu (widać na nim dane z ekranu)</span></label><div id="itShotP" style="margin:6px 0"></div><label class="btn g sm" for="itShotF" style="display:inline-flex;cursor:pointer">Dodaj własny obraz</label><input type="file" id="itShotF" accept="image/*" hidden></div>' +
      '<details class="wnb" id="itCtx" data-keep><summary>Zapisane automatycznie (dla informatyka)</summary><pre id="itCtxP"></pre></details>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="btn g" id="itX">Anuluj</button><button type="button" class="btn" id="itOk">Wyślij zgłoszenie</button></div>');
    var c = K.el('itC'), s = K.el('itS');
    var showCtx = function () { var on = c.value === 'app' && K.el('itTech').checked; K.el('itCtx').style.display = on ? '' : 'none'; if (on) K.el('itCtxP').textContent = snap(); };
    var fill = function () { s.innerHTML = SUB[c.value].map(function (x) { return '<option>' + x + '</option>'; }).join(''); K.el('itTechL').style.display = c.value === 'app' ? '' : 'none'; showCtx(); };
    c.value = prefCat || 'app'; c.onchange = fill; K.el('itTech').onchange = showCtx; fill();
    var shot = (ctx && ctx.shot) || '', shotOn = K.el('itShotOn'), shotP = K.el('itShotP');
    var paintShot = function () { shotP.innerHTML = shot ? '<img alt="Podgląd zrzutu ekranu" src="' + shot + '" style="max-width:100%;max-height:180px;border:1px solid var(--line);border-radius:10px;display:block">' : '<small style="color:var(--mut)">Brak zrzutu. Możesz dodać własny obraz (np. zrzut z telefonu).</small>'; shotOn.disabled = !shot; shotOn.checked = !!shot && shotOn.checked; };
    shotOn.checked = !!shot; paintShot();
    K.el('itShotF').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      if (!window.bosShot) { toast('Zrzuty są niedostępne'); return; }
      window.bosShot.fromFile(f).then(function (d) { shot = d; shotOn.disabled = false; shotOn.checked = true; paintShot(); }, function (e) { toast(e.message || 'Nie udało się wczytać obrazu'); });
    };
    if (viaBtn) { K.el('itT').value = 'Problem na ekranie: ' + (ctx.screenName || ''); setTimeout(function () { var d = K.el('itD'); if (d) d.focus(); }, 60); }
    K.el('itX').onclick = close;
    K.el('itOk').onclick = function () {
      var t = K.el('itT').value.trim(); if (!t) { toast('Wpisz krótki tytuł'); K.el('itT').focus(); return; }
      var isApp = c.value === 'app', p = K.el('itP').value, tk = { id: K.id('it'), n: next(), t: t, d: K.el('itD').value.trim(), cat: c.value, sub: s.value, pr: p, st: 'Nowe', who: who(), role: S.role, asg: '', cr: TODAY, due: K.add(TODAY, SLA[p]), env: isApp && K.el('itTech').checked ? snap() : '', shot: shotOn.checked ? shot : '', scr: isApp && K.el('itTech').checked && ctx ? ctx.screenName || '' : '', dev: '', log: [{ d: TODAY, w: who(), x: 'Zgłoszenie utworzone' }] };
      list().unshift(tk); save(); close(); toast('Zgłoszenie ' + tk.n + ' zapisane'); view(K.el('view'));
    };
  }

  function detail(id) {
    var t = list().filter(function (x) { return x.id === id; })[0]; if (!t) return;
    var boss = mine();
    open('<h3>' + esc(t.n) + ': ' + esc(t.t) + '</h3><div style="font-size:13px;color:var(--mut)">' + CAT[t.cat] + ' · ' + esc(t.sub) + ' · zgłosił(a): ' + esc(t.who) + ', ' + K.date(t.cr) + (t.scr ? ' · ekran: ' + esc(t.scr) : '') + '</div>' +
      (t.d ? '<p style="white-space:pre-wrap">' + esc(t.d) + '</p>' : '') + (t.shot ? '<div data-keep style="margin:8px 0"><img alt="Zrzut ekranu ze zgłoszenia" src="' + t.shot + '" style="max-width:100%;border:1px solid var(--line);border-radius:10px"><div><a class="btn g sm" download="zgloszenie-' + esc(t.n) + '.jpg" href="' + t.shot + '">Pobierz zrzut</a></div></div>' : '') + (t.env ? '<details><summary>Dane techniczne</summary><pre style="white-space:pre-wrap;font-size:12px">' + esc(t.env) + '</pre></details>' : '') +
      (boss ? '<div class="fg" data-keep><div><label for="itSt">Status</label><select id="itSt">' + ST.map(function (s) { return '<option' + (s === t.st ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div><label for="itPr">Pilność</label><select id="itPr">' + PRI.map(function (s) { return '<option' + (s === t.pr ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div><label for="itA">Prowadzi</label><input id="itA" value="' + esc(t.asg) + '" placeholder="np. Jan, informatyk"></div><div><label for="itDu">Termin</label><input id="itDu" type="date" value="' + esc(t.due) + '"></div></div>' : '<div>Status: <b>' + t.st + '</b>, termin ' + K.date(t.due) + '</div>') +
      '<h4>Historia</h4><div id="itH" style="max-height:160px;overflow:auto;font-size:13px">' + t.log.map(function (l) { return '<div>' + K.date(l.d) + ' <b>' + esc(l.w) + '</b>: ' + esc(l.x) + '</div>'; }).join('') + '</div>' +
      '<div data-keep><label for="itN">Dodaj wpis (np. co naprawiono)</label><input id="itN"></div>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="btn g" id="itX">Zamknij</button><button type="button" class="btn g" id="itCp">Kopiuj zgłoszenie</button><button type="button" class="btn" id="itSv">Zapisz</button></div>');
    K.el('itX').onclick = close;
    K.el('itCp').onclick = function () { copyText(ticketText(t)); };
    K.el('itSv').onclick = function () {
      var n = K.el('itN').value.trim(), ch = [];
      if (boss) {
        var st = K.el('itSt').value, pr = K.el('itPr').value, a = K.el('itA').value.trim(), du = K.el('itDu').value;
        if (st !== t.st) ch.push('Status: ' + t.st + ' → ' + st); if (pr !== t.pr) ch.push('Pilność: ' + t.pr + ' → ' + pr); if (a !== t.asg) ch.push('Prowadzi: ' + (a || 'nikt')); if (du !== t.due) ch.push('Termin: ' + K.date(du));
        t.st = st; t.pr = pr; t.asg = a; t.due = du || t.due;
      }
      if (n) ch.push(n);
      ch.forEach(function (x) { t.log.push({ d: TODAY, w: who(), x: x }); });
      save(); close(); view(K.el('view'));
    };
  }

  var fCat = '', fSt = 'otwarte';
  function row(t, boss) {
    return '<tr data-it="' + t.id + '" tabindex="0" style="cursor:pointer"><td>' + esc(t.n) + '</td><td>' + esc(t.t) + '<br><small style="color:var(--mut)">' + CAT[t.cat] + ' · ' + esc(t.sub) + (t.scr ? ' · ekran: ' + esc(t.scr) : '') + (boss ? ' · ' + esc(t.who) : '') + '</small></td><td>' + t.pr + '</td><td>' + t.st + (t.dev ? '<br><small>u twórcy od ' + K.date(t.dev) + '</small>' : '') + '</td><td class="' + (late(t) ? 'bad' : '') + '">' + K.date(t.due) + (late(t) ? '<br><small>po terminie</small>' : '') + '</td></tr>';
  }
  function view(h) {
    var boss = mine(), all = list(), L = all.filter(function (t) { return boss || t.who === who(); });
    var shown = L.filter(function (t) { return (!fCat || t.cat === fCat) && (fSt === 'wszystkie' || (fSt === 'otwarte' ? isOpen(t) : fSt === 'twórca' ? t.cat === 'app' && isOpen(t) && !t.dev : t.st === fSt)); });
    var open_ = L.filter(isOpen).length, lt = L.filter(late).length, toDev = L.filter(function (t) { return t.cat === 'app' && isOpen(t) && !t.dev; }).length;
    h.innerHTML = '<h1>Zgłoszenia IT</h1><div data-keep>' +
      '<div class="bos-note">Zgłoś błąd w aplikacji, pomysł albo sprawę IT w firmie (sprzęt, konto, sieć). ' + (boss ? 'Zgłoszenia dotyczące aplikacji możesz wyeksportować dla twórcy.' : 'Informatyk zobaczy zgłoszenie i będzie je prowadził.') + '</div>' +
      '<div class="row" style="flex-wrap:wrap"><button type="button" class="btn" id="itNew">Zgłoś problem</button>' + (boss ? '<button type="button" class="btn g" id="itExp"' + (toDev ? '' : ' disabled') + '>Eksport dla twórcy (' + toDev + ')</button><button type="button" class="btn g" id="itAll">Eksport wszystkich</button>' : '') + '</div>' +
      '<div class="bos-line" style="margin:12px 0"><span>Otwarte: <b>' + open_ + '</b>' + (lt ? ' · <b class="bad">po terminie: ' + lt + '</b>' : '') + '</span></div>' +
      '<div class="fg"><div><label for="itFc">Dotyczy</label><select id="itFc"><option value="">Wszystko</option><option value="app"' + (fCat === 'app' ? ' selected' : '') + '>' + CAT.app + '</option><option value="wew"' + (fCat === 'wew' ? ' selected' : '') + '>' + CAT.wew + '</option></select></div><div><label for="itFs">Status</label><select id="itFs">' + [['otwarte', 'Otwarte'], ['wszystkie', 'Wszystkie'], ['twórca', 'Do przekazania twórcy']].concat(ST.map(function (s) { return [s, s]; })).map(function (o) { return '<option value="' + o[0] + '"' + (fSt === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
      (shown.length ? '<div style="overflow-x:auto"><table class="tb"><tr><th>Nr</th><th>Zgłoszenie</th><th>Pilność</th><th>Status</th><th>Termin</th></tr>' + shown.map(function (t) { return row(t, boss); }).join('') + '</table></div>' : '<div class="bos-note">' + (L.length ? 'Brak zgłoszeń dla tego filtra.' : 'Nie ma jeszcze zgłoszeń. Kliknij „Zgłoś problem”.') + '</div>') +
      '<div style="font-size:12px;color:var(--mut);margin-top:10px">Terminy wg pilności: krytyczna 1 dzień, wysoka 3 dni, normalna 7 dni, niska 14 dni. Zgłoszenia niczego nie wysyłają na zewnątrz.</div></div>';
    K.el('itNew').onclick = function () { form(fCat === 'wew' ? 'wew' : 'app'); };
    K.el('itFc').onchange = function () { fCat = this.value; view(h); }; K.el('itFs').onchange = function () { fSt = this.value; view(h); };
    h.querySelectorAll('[data-it]').forEach(function (r) { r.onclick = function () { detail(r.dataset.it); }; r.onkeydown = function (e) { if (e.key === 'Enter') detail(r.dataset.it); }; });
    if (boss) {
      K.el('itExp').onclick = function () { exportFor(L.filter(function (t) { return t.cat === 'app' && isOpen(t) && !t.dev; }), true); };
      K.el('itAll').onclick = function () { exportFor(L, false); };
    }
  }

  /* eksport: PDF, Word, Excel, CSV wybiera okno eksportu aplikacji */
  function exportFor(L, forDev) {
    var ver = ''; try { ver = (window.parent && window.parent.__bosVersion) || ''; } catch (e) {}
    var rows = [['Nr', 'Tytuł', 'Rodzaj', 'Ekran', 'Pilność', 'Status', 'Zgłosił(a)', 'Data', 'Opis', 'Dane techniczne', 'Zrzut ekranu']].concat(L.map(function (t) { return [t.n, t.t, CAT[t.cat] + ': ' + t.sub, t.scr || '', t.pr, t.st, t.who, t.cr, t.d, t.env, t.shot ? 'tak' : '']; }));
    exportDoc({ title: (forDev ? 'Zgłoszenia do twórcy aplikacji The BOS - ' : 'Zgłoszenia IT - ') + TODAY, blocks: [{ h: forDev ? 'Zgłoszenia do wdrożenia' : 'Rejestr zgłoszeń' }, { p: (S.biz.name || '') + ', ' + TODAY + (ver ? ', wersja ' + ver : '') + '. Liczba zgłoszeń: ' + L.length + '.' }, { t: rows }] });
    if (forDev) {
      var mark = K.el('xcl'); var done = function () { L.forEach(function (t) { t.dev = TODAY; t.st = t.st === 'Nowe' ? 'Czeka na twórcę' : t.st; t.log.push({ d: TODAY, w: who(), x: 'Przekazano twórcy aplikacji (eksport)' }); }); save(); };
      var box = K.el('xmsg'); if (box) { box.insertAdjacentHTML('beforebegin', '<button type="button" class="btn g sm" id="itMark" style="margin-top:8px">Oznacz zgłoszenia jako przekazane twórcy</button>'); K.el('itMark').onclick = function () { done(); close(); toast('Oznaczono jako przekazane'); view(K.el('view')); }; }
    }
  }

  /* terminy zgłoszeń trafiają do zakładki Terminy */
  (window.bosDeadlineHooks = window.bosDeadlineHooks || []).push(function (put) {
    if (!K.boss()) return;
    list().filter(isOpen).forEach(function (t) { put(t.due, 'Zgłoszenia IT', t.n + ': ' + t.t + ' (' + t.pr + ')', ID); });
  });

  window.bosIt = { next: next, SLA: SLA, form: form, ID: ID };
  /* dostęp dla wszystkich ról: każdy może zgłosić problem */
  K.panel(ID, 'Zgłoszenia IT', Object.keys(ROLES), view);
  if (typeof WTD !== 'undefined') WTD.push(['Pomoc', 'Zgłosić problem lub błąd w aplikacji', ID, 0, function () { var b = K.el('itNew'); if (b) b.click(); }]);
  Object.keys(ROLES).forEach(function (r) { var A = ROLES[r]; if (Array.isArray(A) && A.indexOf(ID) < 0) A.push(ID); });
})();
