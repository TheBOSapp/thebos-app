/* Formularz faktury w czterech krokach i pobieranie danych kontrahenta po NIP.
   Układ formularza faktury ustala TYLKO ten moduł (ładowany po modułach, które dokładają pola).
   Przenosi gotowe pola, więc ich obsługa i zapis działają bez zmian. */
(function () {
  if (typeof invForm !== 'function') return;
  var STEPS = ['Kontrahent', 'Pozycje', 'Płatność', 'Przegląd'], cur = 0;
  var st = document.createElement('style');
  st.textContent = '.ivf-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 14px;border-bottom:1px solid var(--line)}' +
    'html body .ivf-tabs>button{background:none;border:0;border-bottom:2px solid transparent;border-radius:0;box-shadow:none;color:var(--mut);font:inherit;font-weight:600;font-size:14px;min-height:44px;padding:6px 10px;cursor:pointer}' +
    'html body .ivf-tabs>button[aria-selected="true"]{color:var(--ac,#0b57d0);border-bottom-color:currentColor}' +
    '.ivf-s{min-height:250px}.ivf-s[hidden]{display:none}.ivf-nav{display:flex;justify-content:space-between;gap:8px;margin:12px 0 0}.ivf-nav>:only-child{margin-left:auto}' +
    '.ivf-sum{display:flex;flex-wrap:wrap;gap:8px 28px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;margin:0 0 12px}.ivf-sum span{display:block;font-size:12px;color:var(--mut)}.ivf-sum b{font-size:19px;font-variant-numeric:tabular-nums}' +
    '.ivf-nip{display:flex;gap:6px}.ivf-nip input{flex:1;min-width:0}.ivf-msg{display:block;font-size:12px;margin-top:4px}' +
    '.ivf-act{position:sticky;bottom:-1px;background:var(--sf,#fff);padding:10px 0;border-top:1px solid var(--line);z-index:2}' +
    '.ivf-tabs>button i{font-style:normal}' +
    '@media(min-width:641px){#sheetc .fg>.ivf-nipbox{grid-column:span 2}}' +
    '@media(max-width:640px){.ivf-act{position:static}.ivf-s{min-height:0}.ivf-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0}html body .ivf-tabs>button{font-size:12px;padding:6px 0;line-height:1.35}.ivf-tabs>button i{display:block;font-style:normal;font-size:15px}}';
  document.head.appendChild(st);

  var digits = function (x) { return String(x || '').replace(/\D/g, ''); };
  function nipOk(n) {
    if (!/^\d{10}$/.test(n)) return false;
    var w = [6, 5, 7, 2, 3, 4, 5, 6, 7], s = 0;
    for (var i = 0; i < 9; i++) s += w[i] * +n[i];
    return s % 11 === +n[9];
  }

  /* dane kontrahenta: najpierw z danych firmy, potem z wykazu podatników VAT */
  function lookup(sh, msg, btn) {
    var F = function (k) { return sh.querySelector('[data-h="' + k + '"]'); };
    var nip = digits(F('nip').value), type = F('type').value, got = [];
    var say = function (t, cls) { msg.textContent = t; msg.className = 'ivf-msg ' + (cls || ''); };
    var fill = function (k, v, label) {
      var e = F(k); if (!e || !v || String(e.value).trim()) return;
      e.value = v; got.push(label);
      e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    };
    if (!nipOk(nip)) { say('Ten NIP ma błąd. Sprawdź, czy to 10 cyfr.', 'bad'); return; }
    var own = (typeof v14all === 'function' ? v14all() : []).filter(function (c) { return digits(c.nip) === nip; })[0];
    if (own) { fill('party', own.name, 'nazwę'); fill('baddr', own.card && own.card.addr, 'adres'); }
    btn.disabled = true; say('Sprawdzanie w wykazie podatników VAT…');
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 8000);
    fetch('https://wykazpodatnikowvat.mf.gov.pl/api/search/nip/' + nip + '?date=' + TODAY, { signal: ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        var s = j && j.result && j.result.subject;
        if (!s) { say('Wykaz podatników VAT nie zna tego NIP. Wpisz dane ręcznie.', 'bad'); return; }
        fill('party', s.name, 'nazwę'); fill('baddr', s.workingAddress || s.residenceAddress, 'adres'); fill('regon', s.regon, 'REGON');
        var acc = (s.accountNumbers || []).map(digits), note = 'Status VAT: ' + (s.statusVat || 'brak danych') + '.';
        if (type === 'zakupowa') {
          if (acc.length === 1) fill('iban', acc[0], 'rachunek');
          var mine = digits(F('iban') && F('iban').value);
          if (mine && acc.indexOf(mine) >= 0) { if (F('wl')) F('wl').value = TODAY; note += ' Rachunek jest na białej liście.'; }
          else if (mine && acc.length) note += ' Rachunku z faktury nie ma na białej liście.';
        }
        say((got.length ? 'Uzupełniono: ' + got.join(', ') + '. ' : 'Dane były już wpisane. ') + note, /nie ma na/.test(note) ? 'bad' : 'ok');
      })
      .catch(function () {
        say((got.length ? 'Uzupełniono z danych firmy: ' + got.join(', ') + '. ' : '') + 'Nie udało się połączyć z wykazem podatników VAT. Wpisz dane ręcznie lub spróbuj później.', got.length ? 'ok' : 'bad');
      })
      .then(function () { clearTimeout(timer); btn.disabled = false; });
  }

  function arrange(sh) {
    var F = function (k) { return sh.querySelector('[data-h="' + k + '"]'); };
    var fg = sh.querySelector('.fg'); if (!fg || !F('party') || !F('type') || sh.querySelector('.ivf-tabs')) return;
    var wrap = function (k) { var e = F(k); return e ? e.closest('div') : null; };
    var tabs = document.createElement('div'); tabs.className = 'ivf-tabs'; tabs.setAttribute('role', 'tablist');
    var sec = STEPS.map(function (name, i) {
      tabs.insertAdjacentHTML('beforeend', '<button type="button" role="tab" data-ivf="' + i + '"><i>' + (i + 1) + '.</i> ' + name + '</button>');
      var d = document.createElement('div'); d.className = 'ivf-s'; d.setAttribute('role', 'tabpanel'); d.setAttribute('aria-label', name); return d;
    });
    var grid = function (i, keys) {
      var g = document.createElement('div'); g.className = 'fg';
      keys.forEach(function (k) { var w = k.nodeType ? k : wrap(k); if (w) g.appendChild(w); });
      sec[i].appendChild(g); return g;
    };
    var table = sh.querySelector('table.tb'), tbox = table && table.parentElement, add = sh.querySelector('#hi'), addRow = add && add.parentElement;
    var disc = sh.querySelector('#ivDp'), discRow = disc && disc.parentElement, checks = sh.querySelector('#ivVat'), img = sh.querySelector('img[alt="Załączony skan"]');
    var act = sh.querySelector('#hd') || sh.querySelector('#ha'); act = act && act.parentElement;
    var title = sh.querySelector('h3'), hint = sh.querySelector('#ksHint'), file = sh.querySelector('#hph');

    grid(0, ['type', 'ksOn'].concat(hint ? [hint] : [], ['nip', 'party', 'baddr', 'regon']));
    grid(1, ['rate', 'cat']);
    [tbox, addRow].forEach(function (e) { if (e) sec[1].appendChild(e); });
    var sums = grid(1, ['net', 'vat']); if (!sums.children.length) sums.remove();
    if (discRow) sec[1].appendChild(discRow);
    [].forEach.call(sh.querySelectorAll(':scope>p'), function (p) { if (/magazyn/i.test(p.textContent)) sec[1].appendChild(p); });
    var pay = grid(2, ['series', 'id', 'issue', 'sale', 'due', 'meth', 'pm', 'iban', 'mpp', 'ksef'].concat(file ? [file.closest('div')] : []));
    if (img) pay.insertAdjacentElement('afterend', img);

    var sum = document.createElement('div'); sum.className = 'ivf-sum'; sum.setAttribute('role', 'status'); sec[3].appendChild(sum);
    grid(3, ['note']);
    var more = document.createElement('details'); more.style.margin = '12px 0'; more.innerHTML = '<summary style="cursor:pointer;font-weight:600;padding:6px 0">Pozostałe opcje</summary>';
    var mg = document.createElement('div'); mg.className = 'fg'; more.appendChild(mg);
    ['adv', 'advOf', 'rc', 'cash', 'self', 'exm', 'wl'].forEach(function (k) { var w = wrap(k); if (w) mg.appendChild(w); });
    more.open = [].some.call(mg.querySelectorAll('[data-h]'), function (e) { return e.value && e.value !== 'nie'; });
    sec[3].appendChild(more);

    /* wszystko, czego nie rozpoznano wyżej, trafia do ostatniego kroku, więc żadne pole nie ginie */
    [].slice.call(sh.children).forEach(function (e) {
      if (e === title || e === act || e === checks || e.tagName === 'DATALIST' || e.classList.contains('dis')) return;
      if (e.tagName === 'H3') { e.remove(); return; }
      if (e === fg) { while (fg.firstElementChild) sec[3].appendChild(fg.firstElementChild); fg.remove(); return; }
      if (e.tagName === 'DETAILS') { if (!e.querySelector('[data-h]')) e.remove(); return; }
      sec[3].appendChild(e);
    });

    var nav = document.createElement('div'); nav.className = 'ivf-nav';
    nav.innerHTML = '<button type="button" class="btn g" data-ivf-go="-1">Wstecz</button><button type="button" class="btn g" data-ivf-go="1">Dalej</button>';
    var frag = document.createDocumentFragment(); frag.appendChild(tabs); sec.forEach(function (s) { frag.appendChild(s); }); frag.appendChild(nav);
    if (checks) frag.appendChild(checks);
    sh.insertBefore(frag, act || null);
    if (act) act.classList.add('ivf-act');

    var totals = function () {
      var D = window.bosInvDoc; if (!D) return;
      var d = D.readForm({ rate: +(F('rate') || {}).value || 23 });
      sum.innerHTML = [['Netto', d.net], ['VAT', d.vat], ['Brutto', d.gross]].map(function (x) { return '<div><span>' + x[0] + '</span><b>' + zl(+x[1] || 0) + '</b></div>'; }).join('');
    };
    var show = function (i) {
      cur = Math.max(0, Math.min(STEPS.length - 1, i));
      sec.forEach(function (s, k) { s.hidden = k !== cur; });
      [].forEach.call(tabs.children, function (b, k) { b.setAttribute('aria-selected', k === cur ? 'true' : 'false'); });
      nav.children[0].style.display = cur ? '' : 'none'; nav.children[1].style.display = cur < STEPS.length - 1 ? '' : 'none';
      nav.style.justifyContent = cur ? 'space-between' : 'flex-end';
      if (cur === 3) totals();
      window.dispatchEvent(new Event('resize'));
    };
    tabs.onclick = function (e) { var b = e.target.closest('[data-ivf]'); if (b) show(+b.dataset.ivf); };
    nav.onclick = function (e) { var b = e.target.closest('[data-ivf-go]'); if (b) { show(cur + +b.dataset.ivfGo); sh.scrollTop = 0; } };
    ['#hd', '#ha'].forEach(function (q) {
      var b = sh.querySelector(q); if (!b) return;
      b.addEventListener('click', function () { if (!F('party').value.trim()) show(0); else if (!F('id').value.trim()) show(2); });
    });

    var nip = F('nip'); if (nip && !nip.disabled) {
      var line = document.createElement('div'); line.className = 'ivf-nip'; nip.parentNode.insertBefore(line, nip); line.appendChild(nip);
      line.parentNode.classList.add('ivf-nipbox');
      nip.setAttribute('inputmode', 'numeric');
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn g sm'; btn.id = 'ivfNip'; btn.textContent = 'Pobierz dane'; btn.setAttribute('data-no-morph', ''); line.appendChild(btn);
      var msg = document.createElement('span'); msg.className = 'ivf-msg'; msg.setAttribute('role', 'status'); line.insertAdjacentElement('afterend', msg);
      btn.onclick = function () { lookup(sh, msg, btn); };
    }
    var iban = F('iban'), own = ((S.biz || {}).invTpl || {}).bank;
    var type = F('type');
    var byType = function () {
      var sale = type.value === 'sprzedażowa', lb = function (k, t) { var w = wrap(k), l = w && w.querySelector('label'); if (l) l.textContent = t; };
      lb('party', sale ? 'Nabywca' : 'Sprzedawca'); lb('baddr', 'Adres'); lb('nip', sale ? 'NIP nabywcy' : 'NIP sprzedawcy');
      if (iban) iban.placeholder = sale && own ? own : '';
    };
    type.addEventListener('change', byType); byType();
    show(cur);
  }

  var prev = window.invForm;
  window.invForm = function (v, idx) {
    var again = !!document.querySelector('#sheet.on #sheetc .ivf-tabs');
    if (!again) cur = 0;
    prev(v, idx);
    var sh = document.getElementById('sheetc'); if (sh) arrange(sh);
  };
})();
