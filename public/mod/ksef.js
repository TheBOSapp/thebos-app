/* KSeF: architektura pod API. Faktura może być zwykła albo KSeF, każda z własnym statusem.
   Wysyłką zajmuje się wymienny "dostawca" (window.bosKsef.register). Teraz działa tryb ręczny:
   aplikacja przygotowuje dane i pilnuje statusu, a numer KSeF wpisujesz Ty. Dostawca "api" jest przygotowany, ale wyłączony. */
(function () {
  var K = window.bosK;
  var ST = ['Do wysłania', 'Wysłana', 'Przyjęta', 'Odrzucona', 'Błąd'];
  var CLS = { 'Do wysłania': '', 'Wysłana': '', 'Przyjęta': 'ok', 'Odrzucona': 'bad', 'Błąd': 'bad' };
  var ENV = { test: 'Środowisko testowe', demo: 'Demo (przedprodukcyjne)', prod: 'Produkcyjne' };
  var cfg = function () { return S.biz.ksefCfg = Object.assign({ env: 'test', provider: 'manual', nip: '', name: '', addr: '' }, S.biz.ksefCfg || {}); };
  /* Faktura jest "KSeF", gdy tak ją oznaczono albo ma numer KSeF. Jawne "Nie" wygrywa. */
  var isKs = function (v) { return v.ksOn === 'tak' || (v.ksOn === undefined && !!(v.ksef || (v.ks && v.ks.on))); };
  var sales = function (v) { return v.type === 'sprzedażowa'; };
  var state = function (v) { return isKs(v) ? (v.ks && v.ks.st) || (v.ksef ? 'Przyjęta' : 'Do wysłania') : ''; };
  function nipOk(n) {
    n = String(n || '').replace(/[\s-]|^PL/gi, '');
    if (!/^\d{10}$/.test(n)) return false;
    var w = [6, 5, 7, 2, 3, 4, 5, 6, 7], s = 0; for (var i = 0; i < 9; i++) s += w[i] * +n[i];
    return s % 11 === +n[9];
  }
  var digits = function (n) { return String(n || '').replace(/\D/g, ''); };
  var r2 = function (x) { return (Math.round((+x || 0) * 100) / 100).toFixed(2); };

  /* ---- 1. dane do KSeF (wstępne mapowanie FA(3), do sprawdzenia ze schematem MF) ---- */
  function payload(v) {
    var c = cfg(), rate = +v.rate;
    return {
      format: 'FA(3)', status: 'wersja robocza, wymaga sprawdzenia ze wzorem Ministerstwa Finansów',
      Naglowek: { KodFormularza: 'FA', WariantFormularza: 3 },
      Podmiot1: { NIP: digits(c.nip), Nazwa: c.name, Adres: c.addr },
      Podmiot2: { NIP: digits(v.nip), Nazwa: v.party },
      Fa: {
        KodWaluty: 'PLN', P_1: v.issue, P_2: v.id, P_6: v.sale, RodzajFaktury: v.kor ? 'KOR' : 'VAT', PrzyczynaKorekty: v.kor ? v.kor.reason + (v.kor.note ? ': ' + v.kor.note : '') : undefined, DaneFaKorygowanej: v.kor ? { DataWystFaKorygowanej: v.kor.ofIssue, NrFaKorygowanej: v.kor.of, NrKSeFFaKorygowanej: v.kor.ofKsef || undefined } : undefined,
        Netto: r2(v.net), VAT: r2(v.vat), Brutto: r2(v.gross), StawkaVAT: rate, TerminPlatnosci: v.due,
        FaWiersz: (v.items || []).map(function (it, i) { return { NrWierszaFa: i + 1, P_7: it.n, P_8B: +it.qty || 0, P_9A: r2(it.price), P_11: r2((+it.qty || 0) * (+it.price || 0)), P_12: rate }; })
      }
    };
  }
  function validate(v) {
    var c = cfg(), L = [], add = function (ok, t) { L.push({ ok: ok, t: t }); };
    add(!!c.name && nipOk(c.nip), 'Dane sprzedawcy (Twojej firmy) w „Ustawieniach KSeF”: nazwa i poprawny NIP');
    add(!!String(v.id || '').trim(), 'Numer faktury');
    add(nipOk(v.nip), 'NIP nabywcy poprawny (suma kontrolna). Faktura dla osoby prywatnej nie idzie przez KSeF jako B2B');
    add(!!String(v.party || '').trim(), 'Nazwa nabywcy');
    add(!!v.issue && !!v.sale, 'Data wystawienia i data sprzedaży');
    add((v.items || []).length > 0 && (v.items || []).every(function (i) { return String(i.n || '').trim() && +i.qty > 0; }), 'Co najmniej jedna pozycja z nazwą i ilością');
    add(+v.gross > 0 && Math.abs(+v.net + +v.vat - +v.gross) < 0.02, 'Kwoty netto + VAT = brutto');
    add(!v.draft, 'Faktura zatwierdzona (nie robocza)');
    return L;
  }

  /* ---- 2. dostawcy wysyłki (wymienne) ---- */
  var providers = {
    manual: { id: 'manual', label: 'Ręcznie: wystaw w programie z KSeF i wpisz numer', canSend: false },
    api: {
      id: 'api', label: 'Bezpośrednia wysyłka do KSeF (jeszcze niedostępna)', canSend: false,
      /* Gotowy kształt: send(faktura, ustawienia, dane) → { ksefNumber, upo, referenceNumber }; status(referenceNumber) → { st, ksefNumber, error } */
      send: function () { return Promise.reject(new Error('API_NOT_CONNECTED')); },
      status: function () { return Promise.reject(new Error('API_NOT_CONNECTED')); }
    }
  };
  /* Zmiany statusu zapisane w oknie faktury nie mogą zostać nadpisane starą kopią z formularza przy zapisie. */
  var LAST = window.bosLast = window.bosLast || {};
  var prevApprove = window.approve;
  window.approve = function (o, on) { var l = LAST[o.id]; if (l) { Object.keys(l).forEach(function (k) { o[k] = l[k]; }); delete LAST[o.id]; } return prevApprove(o, on); };
  function logTo(o, text) { var k = o.ks = o.ks || {}; (k.log = k.log || []).unshift({ t: new Date().toISOString(), w: (window.me && me() && me().name) || '', x: text }); k.log = k.log.slice(0, 30); }
  function setState(o, st, extra) { o.ks = Object.assign(o.ks || {}, { on: true, st: st }, extra || {}); logTo(o, 'Status: ' + st + (extra && extra.err ? ' (' + extra.err + ')' : '')); }

  /* ---- 3. widok: oznaczenie i blok w formularzu ---- */
  var badge = function (v) {
    var s = state(v), tag = v.kor ? ' <span class="pill" title="Faktura korygująca">KOR</span>' : (v.corrBy && v.corrBy.length ? ' <span class="pill" title="Skorygowana">skorygowana</span>' : '');
    if (!s) return '<span class="pill" style="opacity:.55">zwykła</span>' + tag;
    return '<span class="pill ' + (CLS[s] || '') + '" title="Faktura KSeF">KSeF: ' + esc(s) + '</span>' + tag;
  };
  function newInvoice() { invForm({ type: 'sprzedażowa', ksOn: 'tak' }, -1); }
  /* Od 1.01.2027 każda faktura dla firmy powstaje w KSeF (koniec ulgi do 10 000 zł brutto miesięcznie). */
  var KSEF_ALL = '2027-01-01';
  function required() { return TODAY >= KSEF_ALL; }
  /* uwaga przy sprzedaży poza KSeF; rodzaj idzie za typem faktury, dopóki nikt go sam nie wybrał */
  function sellHint(sh, v, idx) {
    var type = sh.querySelector('[data-h="type"]'), kind = sh.querySelector('[data-h="ksOn"]'), nip = sh.querySelector('[data-h="nip"]');
    if (!kind || !required() || (idx >= 0 && !(INV()[idx] || {}).draft)) return;
    var note = document.createElement('div'); note.className = 'bos-note'; note.id = 'ksHint'; note.style.cssText = 'font-size:13px;grid-column:1/-1';
    kind.parentElement.insertAdjacentElement('afterend', note);
    var touched = false;
    var show = function () {
      var bad = (type ? type.value : v.type) === 'sprzedażowa' && kind.value !== 'tak';
      note.hidden = !bad;
      if (bad) note.textContent = nip && nip.value.replace(/\D/g, '').length ? 'Nabywca ma NIP. Faktury dla firm wystawia się w KSeF, więc wybierz rodzaj „KSeF”.' : 'Faktury dla firm wystawia się w KSeF. Poza KSeF można wystawić np. fakturę dla osoby prywatnej.';
    };
    kind.addEventListener('change', function () { touched = true; show(); });
    if (nip) nip.addEventListener('input', show);
    if (type) type.addEventListener('change', function () { if (idx < 0 && !touched) kind.value = type.value === 'sprzedażowa' ? 'tak' : ''; show(); });
    show();
  }

  function block(el, idx) {
    var o = INV()[idx]; if (!o || !isKs(o)) { el.innerHTML = ''; return; }
    var s = state(o), c = cfg(), p = providers[c.provider] || providers.manual, k = o.ks || {};
    var salesInv = sales(o);
    el.innerHTML = '<div class="chart" style="margin:12px 0"><div class="bos-line"><b>KSeF</b><span class="pill ' + (CLS[s] || '') + '">' + esc(s) + '</span></div>' +
      (o.ksef ? '<div style="font-size:13px;margin-top:6px">Numer KSeF: <b>' + esc(o.ksef) + '</b></div>' : '') +
      (salesInv ? '<div style="font-size:13px;color:var(--mut);margin:6px 0">Tryb: ' + esc(p.label) + '</div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn g sm" id="ksV">Sprawdź dane</button><button type="button" class="btn sm" id="ksS">Wyślij do KSeF</button><button type="button" class="btn g sm" id="ksJ">Pobierz dane faktury</button></div>' +
        '<h3 class="sec" style="margin-top:12px">Zapisz wynik ręcznie</h3><div class="fg"><div><label for="ksSt">Status</label><select id="ksSt">' + ST.map(function (x) { return '<option' + (x === s ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div><div><label for="ksN">Numer KSeF</label><input id="ksN" value="' + esc(o.ksef || '') + '"></div></div><div class="row" style="margin-top:8px"><button type="button" class="btn sm" id="ksOk">Zapisz status</button></div>' : '<div style="font-size:13px;color:var(--mut)">Faktura zakupowa odebrana z KSeF. Numer wpisz w polu „Numer KSeF”.</div>') +
      '<div id="ksOut" role="status" style="margin-top:10px;font-size:13px"></div>' +
      ((k.log || []).length ? '<details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px">Historia (' + k.log.length + ')</summary>' + k.log.slice(0, 10).map(function (l) { return '<div style="font-size:12px;color:var(--mut)">' + esc(l.t.slice(0, 16).replace('T', ' ')) + ' ' + esc(l.w || '') + ' ' + esc(l.x) + '</div>'; }).join('') + '</details>' : '') + '</div>';
    if (!salesInv) return;
    var out = K.el('ksOut'), redo = function () { LAST[o.id] = Object.assign(LAST[o.id] || {}, { ks: o.ks, ksef: o.ksef }); save(); block(el, idx); };
    K.el('ksV').onclick = function () {
      var L = validate(o), bad = L.filter(function (x) { return !x.ok; });
      out.innerHTML = L.map(function (x) { return '<div class="' + (x.ok ? 'ok' : 'bad') + '">' + (x.ok ? '✓ ' : '✗ ') + esc(x.t) + '</div>'; }).join('') + (bad.length ? '' : '<div class="ok"><b>Dane kompletne.</b></div>');
    };
    K.el('ksJ').onclick = function () { saveFile('ksef-' + String(o.id).replace(/[^\w.-]+/g, '_') + '.json', JSON.stringify(payload(o), null, 2)); };
    K.el('ksS').onclick = function () {
      var bad = validate(o).filter(function (x) { return !x.ok; });
      if (bad.length) { out.innerHTML = '<div class="bad">Najpierw uzupełnij: ' + bad.map(function (x) { return esc(x.t); }).join('; ') + '.</div>'; return; }
      if (!p.canSend) { out.innerHTML = '<div class="dis">Bezpośrednia wysyłka do KSeF nie jest jeszcze dostępna. Wystaw fakturę w programie z KSeF (dane pobierzesz przyciskiem „Pobierz dane faktury”), a potem wpisz poniżej numer KSeF i ustaw status „Przyjęta”.</div>'; return; }
      out.textContent = 'Wysyłanie…';
      p.send(o, c, payload(o)).then(function (r) { setState(o, 'Wysłana', { ref: r.referenceNumber, up: r.upo }); if (r.ksefNumber) { o.ksef = r.ksefNumber; setState(o, 'Przyjęta'); } redo(); }, function (e) { setState(o, 'Błąd', { err: String(e && e.message || e) }); redo(); });
    };
    K.el('ksOk').onclick = function () {
      var st = K.el('ksSt').value, n = K.el('ksN').value.trim();
      if (st === 'Przyjęta' && !n) { out.innerHTML = '<div class="bad">Status „Przyjęta” wymaga numeru KSeF.</div>'; return; }
      o.ksef = n; setState(o, st, { at: TODAY }); redo(); toast(n && window.bosLogic && !window.bosLogic.ksefOk(n) ? 'Status KSeF zapisany. Sprawdź numer KSeF, wygląda na błędny.' : 'Status KSeF zapisany');
    };
  }
  var prevForm = window.invForm;
  window.invForm = function (v, idx) {
    if (idx >= 0 && INV()[idx]) delete LAST[INV()[idx].id];
    if (idx < 0 && required() && v && v.type === 'sprzedażowa' && v.ksOn === undefined) v = Object.assign({ ksOn: 'tak' }, v);
    prevForm(v, idx);
    var sh = document.getElementById('sheetc'), g = sh && sh.querySelector('.fg'); if (!g || sh.querySelector('[data-h="ksOn"]')) return;
    var on = isKs(v) ? 'tak' : '';
    g.insertAdjacentHTML('beforeend', '<div><label>Rodzaj faktury</label><select data-h="ksOn"><option value=""' + (on ? '' : ' selected') + '>Zwykła (bez KSeF)</option><option value="tak"' + (on ? ' selected' : '') + '>KSeF</option></select></div>');
    sellHint(sh, v, idx);
    var holder = document.createElement('div'); g.insertAdjacentElement('afterend', holder);
    /* po tym, jak podgląd/edycja (rxsheet) zablokuje pola formularza: status KSeF działa także na zatwierdzonej fakturze */
    if (idx >= 0) setTimeout(function () { block(holder, idx); }, 0);
    else if (on) holder.innerHTML = '<div class="bos-note" style="font-size:13px">Zapisz fakturę, a potem otwórz ją ponownie: pojawi się tu sprawdzanie danych KSeF i status.</div>';
  };

  /* ---- 4. lista faktur: przyciski i filtr ---- */
  K.watch(function () {
    if (!K.ready() || S.panel !== 'inv') return;
    var row = document.querySelector('#iv > .row'); if (!row) return;
    if (!K.el('iks')) {
      var b = document.createElement('button'); b.className = 'btn sm'; b.id = 'iks'; b.type = 'button'; b.textContent = 'Wystaw fakturę KSeF';
      var first = row.querySelector('#ia'); if (first) first.insertAdjacentElement('afterend', b); else row.appendChild(b);
      b.onclick = newInvoice;
      if (first) {
        first.textContent = required() ? 'Faktura sprzedaży poza KSeF' : 'Wystaw fakturę (bez KSeF)';
        first.onclick = function () { invForm({ type: 'sprzedażowa', ksOn: '' }, -1); };
      }
    }
    if (!K.el('ioff') && K.el('iks')) {
      var o2 = document.createElement('button'); o2.className = 'btn g sm'; o2.id = 'ioff'; o2.type = 'button'; o2.textContent = required() ? 'Dodaj fakturę zakupową' : 'Wpisz fakturę zakupową spoza KSeF';
      o2.title = 'Ręczne wpisanie faktury zakupowej (papierowej, z e-maila, od zagranicznego dostawcy)';
      K.el('iks').insertAdjacentElement('afterend', o2);
      o2.onclick = function () { invForm({ type: 'zakupowa', ksOn: '' }, -1); };
    }
    if (!K.el('ksF') && K.el('ia')) {
      var cur = IF.ks || '', n = INV().filter(isKs).length, all = INV().length;
      var seg = document.createElement('div'); seg.id = 'ksF'; seg.className = 'row'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Pokaż faktury');
      /* filtr „Wszystkie / Tylko KSeF / Bez KSeF” jest teraz w Filtrach (pole „KSeF”), tu zostają tylko ustawienia (IT-006) */
      seg.innerHTML = '<button type="button" class="btn g sm" id="ksCfg" style="margin-left:auto">Ustawienia KSeF</button>';
      row.insertAdjacentElement('afterend', seg);
      K.el('ksCfg').onclick = settings;
    }
    var tb = document.querySelector('#iv table.tb');
    if (tb && !tb.dataset.ks) {
      tb.dataset.ks = 1;
      var rows = tb.querySelectorAll('tr'), shown = INV().map(function (v, i) { return { v: v, i: i }; }).filter(function (o) { return invFilter(o.v); });
      rows[0].insertAdjacentHTML('beforeend', '<th>KSeF</th>');
      for (var i = 1; i < rows.length; i++) { var o = shown[i - 1]; rows[i].insertAdjacentHTML('beforeend', '<td>' + (o ? badge(o.v) : '') + '</td>'); }
    }
  });
  var prevFilter = window.invFilter;
  window.invFilter = function (v) {
    var f = IF;
    if (f.ks === 'tak' && !isKs(v)) return false;
    if (f.ks === 'nie' && isKs(v)) return false;
    return prevFilter(v);
  };

  /* ---- 5. ustawienia ---- */
  function settings() {
    var c = cfg();
    open('<h3>Ustawienia KSeF</h3><div class="bos-note" style="font-size:13px">Dane sprzedawcy trafiają do danych faktury KSeF. <b>Aplikacja nie przechowuje haseł ani certyfikatów do KSeF.</b> Bezpośrednia wysyłka do KSeF nie jest jeszcze dostępna.</div>' +
      '<label for="kcN">Nazwa Twojej firmy (sprzedawca)</label><input id="kcN" value="' + esc(c.name || S.biz.name || '') + '"><label for="kcP">NIP firmy</label><input id="kcP" value="' + esc(c.nip) + '" inputmode="numeric">' +
      '<label for="kcA">Adres firmy</label><input id="kcA" value="' + esc(c.addr) + '"><label for="kcE">Środowisko KSeF</label><select id="kcE">' + Object.keys(ENV).map(function (k) { return '<option value="' + k + '"' + (k === c.env ? ' selected' : '') + '>' + ENV[k] + '</option>'; }).join('') + '</select>' +
      '<label for="kcM">Sposób wysyłki</label><select id="kcM">' + Object.keys(providers).map(function (k) { return '<option value="' + k + '"' + (k === c.provider ? ' selected' : '') + '>' + esc(providers[k].label) + '</option>'; }).join('') + '</select>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="kcOk">Zapisz</button><button class="btn g" id="kcX">Anuluj</button></div>');
    K.el('kcX').onclick = close;
    K.el('kcOk').onclick = function () {
      var nip = K.el('kcP').value.trim();
      if (nip && !nipOk(nip)) { toast('NIP ma niepoprawną sumę kontrolną'); return; }
      Object.assign(cfg(), { name: K.el('kcN').value.trim(), nip: nip, addr: K.el('kcA').value.trim(), env: K.el('kcE').value, provider: K.el('kcM').value });
      save(); close(); toast('Zapisano ustawienia KSeF');
    };
  }

  window.bosKsef = { required: required, isKs: isKs, state: state, badge: badge, validate: validate, payload: payload, nipOk: nipOk, newInvoice: newInvoice, settings: settings,
    register: function (p) { if (p && p.id) providers[p.id] = p; }, providers: providers };
})();
