/* Ikonka profilu: menu w sekcjach, status (informacja dla całej firmy), postacie jak w HR zamiast liter,
   konto i wylogowanie, dostępność (klawiatura, dolny panel na telefonie).
   Status i wygląd zapisują się w danych firmy (rekord osoby z HR albo S.biz.selfp), więc synchronizują się i widzą go inni.
   „Nie przeszkadzać” jest tylko informacją: nic nie wycisza. */
(function () {
  var K = window.bosK;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  var ST = { ok: ['Dostępny', '#16a34a'], busy: ['Zajęty', '#dc2626'], dnd: ['Nie przeszkadzać', '#b91c1c'], away: ['Poza biurem', '#d97706'] };
  var OUT = { bud: ['Budowa', '#2b6cb0'], white: ['Biuro', '#1d1d1f'], blue: ['Technik', '#1e5aa8'], gas: ['Laboratorium', '#f5f5f7'], med: ['Medyk', '#2dd4bf'], cas: ['Codzienny', '#8e8e93'] };
  var SKIN = ['#f3d2b3', '#e8b894', '#c98f67', '#9c6a4a', '#6b4430'], HAIR = ['#2b1b10', '#6b4423', '#c99a4b', '#9a9a9a', '#b5392f'];
  var HS = [['short', 'Krótkie'], ['long', 'Długie'], ['none', 'Brak']];
  var ROLE_OUT = { Administrator: 'white', Prezes: 'white', 'Dyrektor finansowy': 'white', 'Księgowy': 'white', 'Kierownik projektu': 'bud', Magazynier: 'blue', Handlowiec: 'cas', HR: 'cas', Prawnik: 'white' };
  var DUR = [['', 'Bez limitu'], ['1h', 'Przez godzinę'], ['day', 'Do końca dnia'], ['morn', 'Do jutra rano'], ['date', 'Do daty…']];

  /* ---- rekord osoby i status ---- */
  function rec() {
    var m = typeof me === 'function' ? me() : null;
    if (m) { var r = PE().filter(function (x) { return x.id === m.id; })[0]; if (r) return r; }
    var h = S.biz.selfp = S.biz.selfp || {};
    var r2 = h[S.role] = h[S.role] || { n: S.role, role: S.role };
    if (!r2.out) r2.out = ROLE_OUT[S.role] || 'cas';
    return r2;
  }
  function onLeave(r) { return (S.biz.lv || []).some(function (l) { return l.who === r.n && /Zaakcept|Zatwierdz/i.test(l.st || '') && l.from <= TODAY && TODAY <= l.to; }); }
  function pres(r) {
    var p = r.pres || {};
    if (p.until && Date.now() > p.until) p = {};
    if (p.s && p.s !== 'ok') return { s: p.s, txt: p.txt || '', until: p.until || 0 };
    if (onLeave(r)) return { s: 'away', txt: 'Urlop', until: 0, auto: 1 };
    return { s: 'ok', txt: p.txt || '', until: 0 };
  }
  var plabel = function (p) { return ST[p.s][0] + (p.txt ? ': ' + p.txt : ''); };
  function untilMs(kind, date) {
    var n = new Date();
    if (kind === '1h') return Date.now() + 36e5;
    if (kind === 'day') { n.setHours(23, 59, 59, 0); return +n; }
    if (kind === 'morn') { n.setDate(n.getDate() + 1); n.setHours(8, 0, 0, 0); return +n; }
    if (kind === 'date' && date) return +new Date(date + 'T23:59:59');
    return 0;
  }

  /* ---- postać (twarz w kółku) ---- */
  var uid = 0;
  function face(r, px) {
    var o = r.out && OUT[r.out] ? r.out : 'cas', c = OUT[o][1], sk = r.skin || '#e8b894', hr = r.hair || '#2b1b10', hs = r.hs || 'short', id = 'bpf' + (++uid);
    var body = '<path d="M8 100 Q8 66 50 62 Q92 66 92 100Z" fill="' + c + '" stroke="#0002"/>' +
      (o === 'bud' ? '<path d="M32 100 L32 72 L40 66 L40 100Z M68 100 L68 72 L60 66 L60 100Z" fill="#f59e0b"/>' : '') +
      (o === 'white' ? '<path d="M44 63 L50 80 L56 63Z" fill="#fff"/><path d="M48.5 67 L51.5 67 L52.5 88 L50 92 L47.5 88Z" fill="#d33a2c"/>' : '') +
      (o === 'gas' ? '<rect x="34" y="80" width="32" height="20" rx="4" fill="#fff" stroke="#d33a2c"/>' : '') +
      (o === 'blue' ? '<rect x="38" y="78" width="24" height="22" rx="3" fill="#1b4b8a"/>' : '');
    var hair = hs === 'none' || o === 'bud' ? '' : '<path d="M28 40 Q28 17 50 17 Q72 17 72 40 Q64 29 50 29 Q36 29 28 40Z" fill="' + hr + '"/>' + (hs === 'long' ? '<path d="M28 40 L25 72 L37 72 L36 42Z M72 40 L75 72 L63 72 L64 42Z" fill="' + hr + '"/>' : '');
    var helmet = o === 'bud' ? '<path d="M27 38 Q27 13 50 13 Q73 13 73 38Z" fill="#facc15"/><rect x="22" y="36" width="56" height="6" rx="3" fill="#eab308"/>' : '';
    var head = '<circle cx="50" cy="44" r="22" fill="' + sk + '"/>' + (r.photo ? '' : '<circle cx="43" cy="44" r="2.2" fill="#1d1d1f"/><circle cx="57" cy="44" r="2.2" fill="#1d1d1f"/><path d="M43 53 Q50 58 57 53" stroke="#1d1d1f" fill="none" stroke-width="2" stroke-linecap="round"/>');
    var inner = r.photo ? '<image href="' + r.photo + '" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice"/>' : '<rect width="100" height="100" fill="#dbe7fb"/>' + body + head + hair + helmet;
    return '<svg viewBox="0 0 100 100" width="' + px + '" height="' + px + '" aria-hidden="true" focusable="false" style="display:block;border-radius:50%"><defs><clipPath id="' + id + '"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#' + id + ')">' + inner + '</g></svg>';
  }
  var dot = function (s, big) { return '<span class="bos-pd bos-pd-' + s + (big ? ' big' : '') + '" style="background:' + ST[s][1] + '" aria-hidden="true"></span>'; };

  /* HR: ta sama postać (skóra, włosy) i kropka statusu przy awatarze osoby */
  if (typeof avatar === 'function') {
    var oAv = avatar;
    avatar = function (p, s) {
      var h = oAv(p, s), r = p;
      if (r.skin) h = h.replace('fill="#e8b894"', 'fill="' + r.skin + '"');
      if (r.hair && r.hs !== 'none' && r.out !== 'bud') h = h.replace(/(<circle cx="50" cy="34" r="22" fill="[^"]+"\/>)/, '$1<path d="M28 30 Q28 8 50 8 Q72 8 72 30 Q64 19 50 19 Q36 19 28 30Z" fill="' + r.hair + '"/>');
      var pr = pres(r);
      if (pr.s !== 'ok') h = h.replace('</svg>', '<g><title>' + esc(plabel(pr)) + '</title><circle cx="82" cy="108" r="9" fill="' + ST[pr.s][1] + '" stroke="#fff" stroke-width="2.5"/></g></svg>');
      return h;
    };
  }

  /* ---- zdjęcie: wcześniej tylko w tej przeglądarce, teraz w danych osoby ---- */
  function migratePhoto(r) {
    if (r.photo || r._pm) return;
    try { var k = 'bosav|' + (S.acct || '') + '|' + (S.uid || S.role || ''), v = localStorage.getItem(k); if (v) { r.photo = v; localStorage.removeItem(k); save(); } } catch (e) {}
    r._pm = 1;
  }
  function squareJpeg(file, cb) {
    var rd = new FileReader();
    rd.onload = function () { var im = new Image(); im.onload = function () { var n = 160, c = document.createElement('canvas'), m = Math.min(im.width, im.height); c.width = c.height = n; c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, n, n); cb(c.toDataURL('image/jpeg', .85)); }; im.src = rd.result; };
    rd.readAsDataURL(file);
  }

  /* ---- okno wyglądu ---- */
  function closeMenu() { var m = K.el('avm'), b = K.el('avb'); if (m) m.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); backdrop(false); }
  function lookDialog() {
    closeMenu();
    var r = rec(), d = { out: r.out || 'cas', skin: r.skin || SKIN[1], hair: r.hair || HAIR[0], hs: r.hs || 'short', photo: r.photo || '' };
    var draw = function () {
      var sw = function (list, key, lab) { return '<div style="margin:8px 0 2px"><b style="font-size:13px">' + lab + '</b></div><div class="row" style="flex-wrap:wrap;gap:8px">' + list.map(function (v) { return '<button type="button" class="bos-sw" data-k="' + key + '" data-v="' + v + '" aria-label="' + lab + '" aria-pressed="' + (d[key] === v) + '" style="background:' + v + '"></button>'; }).join('') + '</div>'; };
      open('<h3>Twoja postać</h3><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div style="width:96px">' + face(d, 96) + '</div><div style="flex:1;min-width:200px;font-size:13px;color:var(--mut)">Ta sama postać jest w module HR. Własne zdjęcie ma pierwszeństwo przed postacią.</div></div>' +
        '<div style="margin:10px 0 2px"><b style="font-size:13px">Strój</b></div><div class="row" style="flex-wrap:wrap;gap:8px">' + Object.keys(OUT).map(function (k) { return '<button type="button" class="btn ' + (d.out === k ? '' : 'g ') + 'sm" data-k="out" data-v="' + k + '" aria-pressed="' + (d.out === k) + '">' + OUT[k][0] + '</button>'; }).join('') + '</div>' +
        sw(SKIN, 'skin', 'Odcień skóry') + sw(HAIR, 'hair', 'Kolor włosów') +
        '<div style="margin:8px 0 2px"><b style="font-size:13px">Fryzura</b></div><div class="row" style="gap:8px">' + HS.map(function (h) { return '<button type="button" class="btn ' + (d.hs === h[0] ? '' : 'g ') + 'sm" data-k="hs" data-v="' + h[0] + '" aria-pressed="' + (d.hs === h[0]) + '">' + h[1] + '</button>'; }).join('') + '</div>' +
        '<div class="row" style="margin-top:12px;flex-wrap:wrap"><button type="button" class="btn g sm" id="lkPh">' + (d.photo ? 'Zmień zdjęcie' : 'Wgraj własne zdjęcie') + '</button>' + (d.photo ? '<button type="button" class="btn g sm" id="lkRm">Usuń zdjęcie</button>' : '') + '<input type="file" id="lkF" accept="image/*" hidden></div>' +
        '<div class="row" style="margin-top:14px"><button type="button" class="btn g" id="lkX">Anuluj</button><button type="button" class="btn" id="lkOk">Zapisz</button></div>');
      document.querySelectorAll('#sheetc [data-k]').forEach(function (b) { b.onclick = function () { d[b.dataset.k] = b.dataset.v; draw(); }; });
      K.el('lkX').onclick = close;
      K.el('lkPh').onclick = function () { K.el('lkF').click(); };
      K.el('lkF').onchange = function (e) { var f = e.target.files[0]; if (f) squareJpeg(f, function (u) { d.photo = u; draw(); }); };
      var rm = K.el('lkRm'); if (rm) rm.onclick = function () { d.photo = ''; draw(); };
      K.el('lkOk').onclick = function () { r.out = d.out; r.skin = d.skin; r.hair = d.hair; r.hs = d.hs; r.photo = d.photo; save(); close(); renderApp(); toast('Zapisano wygląd'); };
    };
    draw();
  }

  /* ---- status ---- */
  function setStatus(s, txt, until) {
    var r = rec(); r.pres = s === 'ok' && !txt ? null : { s: s, txt: txt || '', until: until || 0 };
    if (!r.pres) delete r.pres;
    save(); paintBtn(); fillChip(); fillStatusPanel(); toast('Status: ' + ST[s][0]);
  }
  function fillChip() { var c = K.el('avps'), p = pres(rec()); if (!c) return; c.innerHTML = dot(p.s) + '<span>' + esc(plabel(p)) + (p.auto ? ' (z urlopu)' : '') + '</span><span aria-hidden="true">▾</span>'; }
  function fillStatusPanel() {
    var box = K.el('avst'); if (!box) return; var r = rec(), cur = pres(r);
    box.innerHTML = Object.keys(ST).map(function (k) { return '<button type="button" class="bos-so" role="menuitemradio" aria-checked="' + (cur.s === k && !cur.auto) + '" data-st="' + k + '">' + dot(k) + '<span>' + ST[k][0] + '</span></button>'; }).join('') +
      '<label class="bos-sl" for="avtx">Opis (widzą go wszyscy w firmie)</label><input id="avtx" maxlength="40" placeholder="np. Na budowie do 15:00" value="' + esc((r.pres && r.pres.txt) || '') + '">' +
      '<label class="bos-sl" for="avdu">Wygaśnie</label><select id="avdu">' + DUR.map(function (d) { return '<option value="' + d[0] + '">' + d[1] + '</option>'; }).join('') + '</select><input id="avdd" type="date" hidden aria-label="Data końca statusu" min="' + TODAY + '">' +
      '<div style="font-size:12px;color:var(--mut);margin:6px 2px 2px">Status jest tylko informacją dla innych. Nie wyłącza powiadomień.</div>';
    var du = K.el('avdu'); du.onchange = function () { K.el('avdd').hidden = du.value !== 'date'; };
    box.querySelectorAll('[data-st]').forEach(function (b) {
      b.onclick = function () { var k = du.value, dd = K.el('avdd').value; if (k === 'date' && !dd) { toast('Wybierz datę'); return; } setStatus(b.dataset.st, K.el('avtx').value.trim(), untilMs(k, dd)); };
    });
  }

  /* ---- przycisk konta ---- */
  function paintBtn() {
    var b = K.el('avb'); if (!b) return; var r = rec(), p = pres(r), nm = (r.n || S.role);
    migratePhoto(r);
    b.innerHTML = face(r, 40) + (p.s !== 'ok' ? dot(p.s) : '');
    b.style.background = 'transparent';
    var n = 0; try { if (typeof accApprover === 'function' && accApprover() && !S.pv) n = accPending().length; } catch (e) {}
    if (n) b.insertAdjacentHTML('beforeend', '<span class="bos-bdg" aria-hidden="true">' + n + '</span>');
    b.setAttribute('aria-label', 'Konto: ' + nm + ', ' + plabel(p) + (n ? ', próśb o dostęp: ' + n : ''));
    b.title = nm + ' · ' + plabel(p);
    var b2 = K.el('avb2'); if (b2) { b2.innerHTML = face(r, 72); b2.style.background = 'transparent'; }
  }

  /* ---- menu w sekcjach ---- */
  function go(id) { S.panel = id; save(); renderApp(); }
  function row(txt, fn, id, extra) { var b = document.createElement('button'); b.type = 'button'; b.className = 'nav'; b.setAttribute('role', 'menuitem'); if (id) b.id = id; b.innerHTML = txt; b.onclick = fn; if (extra) extra(b); return b; }
  function sec(t, nodes) { nodes = nodes.filter(Boolean); if (!nodes.length) return null; var d = document.createElement('div'); d.className = 'bos-sec'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', t); var h = document.createElement('div'); h.className = 'bos-sh'; h.textContent = t; d.appendChild(h); nodes.forEach(function (n) { d.appendChild(n); }); return d; }
  function asItem(el) { if (el) { el.setAttribute('role', 'menuitem'); } return el; }

  function restructure() {
    var m = K.el('avm'), b = K.el('avb'); if (!m || !b || m.dataset.bp) return; m.dataset.bp = '1';
    var r = rec(), pr = pres(r), parts = (typeof meLabel === 'function' ? meLabel() : S.role).split(','), nm = (r.n || parts[0] || S.role).trim();
    var take = function (id) { return m.querySelector('#' + id) || K.el(id); };
    var old = {}; ['bs', 'acl', 'bosRo', 'v11a', 'v11d', 'mne', 'mmo', 'mac', 'bk', 'chg', 'home', 'pvb', 'avacc', 'myp', 'arl', 'mna', 'rdm2', 'tutb', 'navtg'].forEach(function (id) { old[id] = take(id); });
    var leftovers = [].slice.call((m.querySelector('#avit') || { children: [] }).children).filter(function (e) { return e.tagName === 'BUTTON' && e.id && !old[e.id] && e.id !== 'thm'; });
    var hold = document.createElement('div'); hold.hidden = true; hold.id = 'avhold'; hold.appendChild(take('thm') || document.createElement('i'));

    var st = window.bosShellStatus, signed = !!(st && st.signedIn), demo = S.mode === 'demo';
    var multi = false; try { multi = (JSON.parse(localStorage.getItem('awlist')) || []).length > 1; } catch (e) {}

    /* nagłówek */
    var head = document.createElement('div'); head.className = 'avh';
    head.innerHTML = '<button type="button" class="avb" id="avb2" aria-label="Zmień postać lub zdjęcie"></button><b></b><span class="bos-sub"></span>' + (signed && st.account ? '<span class="bos-acc">Konto Microsoft: ' + esc(st.account) + '</span>' : '') +
      '<button type="button" class="bos-pst" id="avps" aria-expanded="false" aria-controls="avst"></button><div id="avst" role="menu" aria-label="Wybierz status" hidden></div>';
    head.querySelector('b').textContent = nm;
    head.querySelector('.bos-sub').textContent = [(r.role || parts.slice(1).join(',')).trim() || S.role, S.biz.name].filter(Boolean).join(' · ');

    var themeNow = typeof TH === 'function' ? TH() : '';
    var seg = document.createElement('div'); seg.className = 'bos-seg'; seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Motyw');
    [['', 'Auto'], ['light', 'Jasny'], ['dark', 'Ciemny']].forEach(function (t) {
      var x = document.createElement('button'); x.type = 'button'; x.setAttribute('role', 'radio'); x.setAttribute('aria-checked', String(themeNow === t[0])); x.textContent = t[1];
      x.onclick = function () { setTh(t[0]); renderApp(); }; seg.appendChild(x);
    });
    var themeRow = document.createElement('div'); themeRow.className = 'bos-trow'; themeRow.innerHTML = '<span>Motyw</span>'; themeRow.appendChild(seg);

    var can = function (id) { try { return allowed().indexOf(id) >= 0; } catch (e) { return false; } };
    var sections = [
      sec('Konto', [row('Zmień postać lub zdjęcie', lookDialog), old.myp && row('Mój profil', function () { old.myp.click(); }), old.avacc && asItem(old.avacc)]),
      sec('Moje', [can('cal') && row('Mój kalendarz', function () { go('cal'); }), can('lve') && row('Urlopy i nieobecności', function () { go('lve'); }), can('ph_it2') && row('Moje zgłoszenia IT', function () { go('ph_it2'); })]),
      sec('Wygląd', [themeRow]),
      sec('Pomoc', [
        can('ph_it2') && row('Zgłoś problem', function () { go('ph_it2'); setTimeout(function () { var n = K.el('itNew'); if (n) n.click(); }, 400); }),
        row('Instrukcja', function () { window.open('https://github.com/TheBOSapp/thebos-app/blob/main/docs/INSTRUKCJA.md', '_blank', 'noopener'); }),
        row('Skróty klawiszowe', function () { open('<h3>Skróty klawiszowe</h3><table class="tb"><tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>Szukaj w całej aplikacji</td></tr><tr><td><kbd>Esc</kbd></td><td>Zamyka okno lub menu</td></tr><tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Poruszanie po menu konta</td></tr><tr><td><kbd>Enter</kbd></td><td>Otwiera zaznaczony wiersz listy</td></tr></table><div class="row" style="margin-top:10px"><button type="button" class="btn" id="skX">Zamknij</button></div>'); K.el('skX').onclick = close; }),
        row('Sprawdź aktualizacje', function () { var u; try { u = window.parent.__bosUpdate; } catch (e) {} if (!u) { toast('Odśwież stronę, aby pobrać najnowszą wersję'); return; } toast('Sprawdzam…'); u.check().then(function (x) { if (x === 'ready') { toast('Instaluję aktualizację'); setTimeout(function () { u.apply(); }, 400); } else toast(x === 'none' ? 'Masz najnowszą wersję' : 'Aktualizacje działają tylko online'); }); })
      ])
    ];
    var admin = [old.bs, old.acl, old.bosRo, old.mmo, old.mne, old.mna, old.v11a, old.v11d, old.bk, old.arl, old.rdm2, old.tutb, old.navtg].concat(leftovers).filter(Boolean);
    /* „Usuń organizację” jest osobną czynnością (mod/orgdel.js); pozycja chowa się, gdy nie wolno (np. online bez roli właściciela) */
    if (S.mode === 'own' && K.boss()) { var delRow = row('Usuń organizację…', function () { closeMenu(); if (window.bosOrg) window.bosOrg.open(); }, 'bosOrgDel', function (b) { b.setAttribute('data-dlg', '1'); }); delRow.hidden = !(window.bosOrg && window.bosOrg.allowed()); admin.push(delRow); }
    if (admin.length) {
      var det = document.createElement('details'); det.className = 'bos-adm'; det.innerHTML = '<summary>Administracja firmy</summary>'; admin.forEach(function (e) { det.appendChild(asItem(e)); });
      sections.push(det);
    }
    var sess = [];
    if (embedded) {
      sess.push(row(signed ? 'Konto i synchronizacja' + (st && st.pending > 0 ? ' <span class="pill">' + st.pending + '</span>' : '') : 'Konto i synchronizacja', function () { window.parent.postMessage({ type: 'bos-account' }, location.origin); }));
      if (!signed) sess.push(row('Zaloguj kontem Microsoft', function () { window.parent.postMessage({ type: 'bos-back' }, location.origin); }));
    }
    var outs = [];
    if (embedded) outs.push(row(signed ? 'Wyloguj z aplikacji (konto Microsoft)' : 'Wyloguj z aplikacji (wybór: lokalnie / online)', function () { window.parent.postMessage({ type: signed ? 'bos-signout' : 'bos-back' }, location.origin); }));
    outs.push(row('Wyloguj z organizacji (wybór firmy)', function () { try { window.bosF5 && window.bosF5.clear(); } catch (e) {} startScreen(); }));
    if (S.acct) {
      outs.push(row('Wyloguj z konta aplikacji', function () { try { window.bosF5 && window.bosF5.clear(); homeScr(); if (typeof loginScr === 'function') loginScr(); } catch (e) {} }));
      outs.push(row('Usuń konto…', function () { closeMenu(); delAcct(); }, null, function (b) { b.setAttribute('data-dlg', '1'); }));
    }
    /* pracownik i administrator w jednej osobie: zmiana roli wymaga PIN-u lub hasła tej drugiej roli (pyta powłoka) */
    if (window.bosOnline && window.bosOnline.dual()) sess.push(row('Zmień rolę: administrator / pracownik', function () { closeMenu(); window.bosOnline.switchRole(); }));
    if (old.pvb) sess.push(asItem(old.pvb));
    if (demo && old.chg) sess.push(row('Zmień stanowisko (demo)', function () { old.chg.click(); })); else if (old.chg) hold.appendChild(old.chg);
    if (multi && old.home) sess.push(row('Zmień firmę', function () { old.home.click(); })); else if (old.home) hold.appendChild(old.home);
    sections.push(sec('Sesja', sess));
    sections.push(sec('Wyloguj z…', outs));

    m.innerHTML = ''; m.appendChild(head);
    sections.forEach(function (s) { if (s) m.appendChild(s); });
    m.appendChild(hold);
    m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Menu konta');
    var sp = K.el('avps'); fillChip(); fillStatusPanel();
    K.el('avst').addEventListener('click', function (e) { e.stopPropagation(); });
    sp.onclick = function () { var p = K.el('avst'); p.hidden = !p.hidden; sp.setAttribute('aria-expanded', String(!p.hidden)); };
    K.el('avb2').onclick = lookDialog;
    paintBtn();
  }


  function delAcct() {
    var a = ACC.get().list.find(function (x) { return x.id === S.acct; }); if (!a) return;
    open('<h3>Usunąć konto?</h3><p>Konto <b>' + esc(a.email || a.name || '') + '</b> zniknie z tego urządzenia razem z hasłem, listą firm i zdjęciem profilu. Po ponownym założeniu konta tym adresem lista firm będzie pusta.</p><p style="margin-top:8px"><b>To nie usuwa firm.</b> Ich dane zostają na tym urządzeniu. Żeby firma zniknęła, użyj „Usuń organizację…” w sekcji Administracja firmy.</p><p style="margin-top:8px">Aby potwierdzić, wpisz <b>USUŃ</b>:</p><input id="dat" autocomplete="off" data-keep><div class="row" style="margin-top:10px"><button class="btn" id="dan">Anuluj</button><button class="btn danger" id="day" disabled>Usuń konto</button></div>');
    K.el('dan').onclick = function () { close(); }; K.el('day').setAttribute('data-dlg', '1');
    K.el('dat').oninput = function () { K.el('day').disabled = K.el('dat').value.trim().toUpperCase() !== 'USUŃ'; };
    K.el('day').onclick = function () {
      var all = ACC.get();
      all.list = all.list.filter(function (x) { return x.id !== a.id; }); if (all.last === a.id) all.last = null; ACC.set(all);
      var L = lget();
      (function unlink(o) { if (!o || typeof o !== 'object') return; if (o.acct === a.id) delete o.acct; Object.keys(o).forEach(function (k) { unlink(o[k]); }); })(L);
      try { localStorage.setItem(LK, JSON.stringify(L)); } catch (e) {}
      /* nic po koncie nie może zostać w pamięci: zdjęcia profilu i zapamiętany wybór */
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('bosav|' + a.id + '|') === 0) localStorage.removeItem(k); }); } catch (e) {}
      try { window.bosF5 && window.bosF5.clear(); sessionStorage.removeItem('bos_f5'); } catch (e) {}
      close(); toast('Konto usunięte'); homeScr();
    };
  }

  /* ---- klawiatura i dolny panel ---- */
  function wireKeys() {
    var m = K.el('avm'), b = K.el('avb'); if (!m || !b || b.dataset.bk) return; b.dataset.bk = '1';
    b.addEventListener('click', function () {
      setTimeout(function () { if (m.hidden) return; var f = m.querySelector('.nav,[role=menuitem],button'); if (f) f.focus(); backdrop(true); }, 0);
    });
    new MutationObserver(function () { backdrop(!m.hidden); }).observe(m, { attributes: true, attributeFilter: ['hidden'] });
    m.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
      var items = [].slice.call(m.querySelectorAll('button:not([hidden]),summary')).filter(function (x) { return x.offsetParent !== null; }), i = items.indexOf(document.activeElement);
      if (!items.length) return; e.preventDefault();
      i = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items[i].focus();
    });
  }
  function backdrop(on) {
    var d = K.el('avbd'); if (!d) { d = document.createElement('div'); d.id = 'avbd'; document.body.appendChild(d); }
    d.style.display = on && innerWidth <= 820 ? 'block' : 'none';
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { var m = K.el('avm'), b = K.el('avb'); if (m && m.contains(document.activeElement) && b) setTimeout(function () { b.focus(); }, 0); }
  }, true);

  var css = document.createElement('style');
  css.textContent = '.bos-pd{position:absolute;right:-2px;bottom:-2px;width:14px;height:14px;border-radius:50%;border:2px solid var(--sf,#fff);box-sizing:border-box}' +
    '.bos-pd-dnd::after{content:"";position:absolute;left:2px;right:2px;top:50%;height:2px;margin-top:-1px;background:#fff}.bos-pd-away::after{content:"";position:absolute;inset:2px;border-radius:50%;border:2px solid #fff;box-sizing:border-box;background:transparent}' +
    '.bos-pst .bos-pd,.bos-so .bos-pd,.bos-tm .bos-pd{position:relative;right:auto;bottom:auto;display:inline-block;flex:none}.bos-pd.big{width:16px;height:16px}' +
    '.bos-bdg{position:absolute;left:-6px;top:-6px;min-width:18px;height:18px;border-radius:9px;background:#dc2626;color:#fff;font:700 11px/18px system-ui;text-align:center;padding:0 4px;box-shadow:0 0 0 2px var(--sf,#fff)}' +
    '#tbar .avb{font-size:0;overflow:visible}.avh .avb{overflow:visible}' +
    '.bos-sub{font-size:13px;color:var(--mut)}.bos-acc{font-size:12px;color:var(--mut);word-break:break-all}' +
    '.bos-pst{display:inline-flex;align-items:center;gap:8px;margin-top:6px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}' +
    '#avst{width:100%;text-align:left;display:flex;flex-direction:column;gap:2px;margin-top:6px;padding:6px;border:1px solid var(--line);border-radius:12px}#avst[hidden]{display:none}' +
    '.bos-so{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 10px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left}.bos-so[aria-checked=true]{background:var(--sf2,rgba(0,113,227,.12));font-weight:600}' +
    '.bos-sl{font-size:12px;color:var(--mut);margin:8px 4px 2px}#avst input,#avst select{width:100%;min-height:44px}' +
    '.bos-sec{display:flex;flex-direction:column;gap:2px;margin-top:6px;border-top:1px solid var(--line);padding-top:4px}.bos-sh{font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--mut);margin:6px 12px 2px}' +
    '.avm .nav,.avm summary{min-height:44px;display:flex;align-items:center}.bos-adm{border-top:1px solid var(--line);margin-top:6px;padding-top:4px}.bos-adm summary{cursor:pointer;padding:0 12px;font-size:14px;list-style:none}.bos-adm summary::after{content:"▾";margin-left:auto}.bos-adm[open] summary::after{content:"▴"}' +
    '.bos-trow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 12px;min-height:44px}.bos-seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.bos-seg button{border:0;background:transparent;color:inherit;font:inherit;font-size:13px;min-height:36px;padding:0 12px;cursor:pointer}.bos-seg button[aria-checked=true]{background:var(--ac,#0071e3);color:#fff}' +
    '.bos-sw{width:36px;height:36px;border-radius:50%;border:2px solid var(--line);cursor:pointer}.bos-sw[aria-pressed=true]{outline:3px solid var(--ac,#0071e3);outline-offset:2px}' +
    '#avbd{display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:39}' +
    '@media(max-width:820px){.avm{top:auto!important;left:0!important;right:0!important;bottom:0!important;width:100%!important;max-height:82vh!important;border-radius:20px 20px 0 0!important;padding-bottom:calc(12px + env(safe-area-inset-bottom))!important}}' +
    '.bos-team{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.bos-tm{display:inline-flex;align-items:center;gap:8px;padding:4px 12px 4px 4px;border:1px solid var(--line);border-radius:999px;font-size:13px}';
  document.head.appendChild(css);

  /* pulpit: kto jest zajęty lub poza biurem (widzi cała firma) */
  function teamNow() {
    if (!K.ready() || !S.biz || S.panel !== 'dash' || K.el('bosTeam') || !K.el('view')) return;
    var L = PE().filter(function (p) { return pres(p).s !== 'ok'; });
    var me_ = rec(), mp = pres(me_); if (mp.s !== 'ok' && !L.some(function (x) { return x === me_ || x.id === me_.id; })) L.push(me_);
    if (!L.length) return;
    var d = document.createElement('div'); d.id = 'bosTeam'; d.className = 'chart'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Statusy zespołu');
    d.innerHTML = '<b style="display:block;margin-bottom:6px">Zespół teraz</b><div class="bos-team">' + L.map(function (p) { var s = pres(p); return '<span class="bos-tm"><span style="width:28px;height:28px;display:block">' + face(p, 28) + '</span>' + dot(s.s) + '<span><b>' + esc(p.n || S.role) + '</b>: ' + esc(plabel(s)) + '</span></span>'; }).join('') + '</div>';
    K.el('view').insertBefore(d, K.el('view').firstChild);
  }
  /* listy wyboru osób: dopisek ze statusem (tylko gdy opcja ma własną wartość) */
  function annotate() {
    if (!K.ready()) return;
    var names = {}; PE().forEach(function (p) { var s = pres(p); if (s.s !== 'ok') names[p.n] = ST[s.s][0].toLowerCase(); });
    if (!Object.keys(names).length) return;
    document.querySelectorAll('#sheetc select option,#view select option').forEach(function (o) {
      if (o.dataset.bpo || !o.hasAttribute('value')) return; var n = names[o.textContent.trim()]; if (!n || o.value !== o.textContent.trim()) return;
      o.dataset.bpo = '1'; o.textContent = o.value + ' (' + n + ')';
    });
  }

  var oR = renderApp;
  renderApp = function () { oR.apply(this, arguments); try { restructure(); wireKeys(); paintBtn(); } catch (e) { console.error('profil', e); } };
  K.watch(function () { try { teamNow(); annotate(); } catch (e) { console.error(e); } });
  /* status wygasa sam: odświeżenie kropki co minutę */
  setInterval(function () { try { if (K.ready()) { paintBtn(); fillChip(); } } catch (e) {} }, 60000);
  window.bosProfile = { pres: pres, face: face, rec: rec };
})();
