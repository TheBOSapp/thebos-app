/* Ustawienia: jedno miejsce na wygląd, aplikację, konto i firmę. Lista pozycji i reguły widoczności są tutaj;
   przyciski nie są już dokładane do menu bocznego ani przenoszone między menu. Menu profilu (mod/profile.js)
   zawiera tylko sprawy zalogowanej osoby. */
(function () {
  var K = window.bosK;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  var MANUAL = 'https://github.com/TheBOSapp/thebos-app/blob/main/docs/INSTRUKCJA.md';
  var is = function (f) { try { return !!f(); } catch (e) { return false; } };
  var chief = function () { return !S.pv && K.boss(); };
  var shell = function () { return window.bosShellStatus || {}; };
  var toShell = function (type) { window.parent.postMessage({ type: type }, location.origin); };
  var pending = function () { try { return !S.pv && accApprover() ? accPending().length : 0; } catch (e) { return 0; } };
  var tutOff = function () { var T = v5tut(); return !!T.off[S.uid || S.role]; };

  function toggleTut() {
    var T = v5tut(), k = S.uid || S.role, off = !!T.off[k];
    T.off[k] = !off;
    if (off) Object.keys(T.seen).forEach(function (x) { if (x.indexOf(k + '|') === 0) delete T.seen[x]; });
    save(); renderApp(); toast(off ? 'Samouczki włączone' : 'Samouczki wyłączone');
  }
  function shortcuts() {
    open('<h3>Skróty klawiszowe</h3><table class="tb"><tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>Szukaj w całej aplikacji</td></tr><tr><td><kbd>Esc</kbd></td><td>Zamyka okno lub menu</td></tr><tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Poruszanie po menu konta</td></tr><tr><td><kbd>Enter</kbd></td><td>Otwiera zaznaczony wiersz listy</td></tr></table><div class="row" style="margin-top:10px"><button type="button" class="btn" id="skX">Zamknij</button></div>');
    K.el('skX').onclick = close;
  }
  function update() {
    var t = K.el('bosUpdT'), u = null; try { u = window.parent.__bosUpdate; } catch (e) {}
    if (!u) { t.textContent = 'Tu nie można sprawdzić automatycznie. Odśwież stronę (Ctrl+F5 lub przeciągnij w dół na telefonie).'; return; }
    t.textContent = 'Sprawdzanie…';
    u.check().then(function (r) {
      if (r === 'ready') { t.textContent = 'Instalowanie aktualizacji. Aplikacja zaraz się odświeży.'; setTimeout(function () { u.apply(); }, 400); }
      else t.textContent = r === 'none' ? 'Masz najnowszą wersję.' : 'Aktualizacje działają tylko na stronie online. Odśwież stronę.';
    });
  }

  function delAcct() {
    var a = ACC.get().list.find(function (x) { return x.id === S.acct; }); if (!a) return;
    open('<h3>Usunąć konto?</h3><p>Konto <b>' + esc(a.email || a.name || '') + '</b> zniknie z tego urządzenia razem z hasłem, listą firm i zdjęciem profilu. Po ponownym założeniu konta tym adresem lista firm będzie pusta.</p><p style="margin-top:8px"><b>To nie usuwa firm.</b> Ich dane zostają na tym urządzeniu. Żeby firma zniknęła, użyj „Usuń organizację…” w Ustawieniach, w części Firma.</p><p style="margin-top:8px">Aby potwierdzić, wpisz <b>USUŃ</b>:</p><input id="dat" autocomplete="off" aria-label="Wpisz USUŃ"><div class="row" style="margin-top:14px"><button type="button" class="btn g" id="dan">Anuluj</button><button type="button" class="btn del" id="day" disabled>Usuń konto</button></div>');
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

  /* „Dostosuj menu” żyje w menu bocznym (podgląd na żywo), stąd otwieramy je i rozwijamy tę sekcję. */
  function menuCfg() {
    var side = K.el('side'), c = K.el('sbCfg'); if (!side || !c) return;
    document.body.classList.remove('sb-rail');
    if (matchMedia('(max-width:820px)').matches) side.classList.add('on');
    window.bosMenuCfgOpen = true; c.open = true; c.scrollIntoView({ block: 'nearest' });
  }
  function timeCfg() {
    K.go('tms');
    setTimeout(function () {
      var d = [].slice.call(document.querySelectorAll('#view details')).filter(function (x) { return /Ustawienia czasu pracy/.test((x.querySelector('summary') || {}).textContent || ''); })[0];
      if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); }
    }, 350);
  }
  var simpleShown = function () { return !!window.bosSimple && (window.bosSimple.narrow() || window.bosSimple.active()); };
  var inv = function () { return !S.pv && K.can('inv'); };

  /* [id, etykieta, kiedy widać, co robi, opcje] */
  var GROUPS = [
    ['Bezpieczeństwo', [
      ['setLock', 'Blokada PIN-em lub hasłem', function () { return embedded && !S.pv; }, function () { window.parent.postMessage({ type: 'bos-account', focus: 'lock' }, location.origin); }]
    ]],
    ['Menu i Pulpit', [
      ['setMenu', 'Dostosuj menu', function () { return !S.pv && !!K.el('sbCfg') && !(window.bosSimple && window.bosSimple.active()); }, menuCfg],
      ['setDash', 'Dostosuj pulpit', function () { return !S.pv && typeof v12cfg === 'function' && !(window.bosSimple && window.bosSimple.active()); }, function () { v12cfg(); }]
    ]],
    ['Aplikacja', [
      ['setUpd', 'Sprawdź aktualizacje', function () { return true; }, update, { stay: 1 }],
      ['tutb', function () { return tutOff() ? 'Włącz samouczki' : 'Wyłącz samouczki'; }, function () { return !S.pv; }, toggleTut, { redraw: 1 }],
      ['tourb', 'Przewodnik po aplikacji', function () { return !S.pv && typeof tourOpen === 'function'; }, function () { var sd = K.el('side'); if (sd) sd.classList.remove('on'); tourOpen(0); }],
      ['setMan', 'Instrukcja', function () { return true; }, function () { window.open(MANUAL, '_blank', 'noopener'); }, { stay: 1 }],
      ['setKeys', 'Skróty klawiszowe', function () { return matchMedia('(min-width:821px) and (pointer:fine)').matches; }, shortcuts],
      ['rdm2', 'Resetuj dane demo', function () { return !S.pv && S.mode === 'demo'; }, function () { resetDemo(); }]
    ]],
    ['Konto', [
      ['setSync', function () { var n = shell().pending; return 'Konto i synchronizacja' + (shell().signedIn && n > 0 ? ' (' + n + ')' : ''); }, function () { return embedded; }, function () { toShell('bos-account'); }],
      ['setMs', 'Zaloguj kontem Microsoft', function () { return embedded && !shell().signedIn; }, function () { toShell('bos-back'); }],
      ['setDelAcc', 'Usuń konto…', function () { return !!S.acct && !S.pv; }, delAcct, { danger: 1 }]
    ]],
    ['Firma', [
      ['bs', 'Dane firmy', function () { return !!window.bset && (chief() || inv()); }, function () { window.bset(); }],
      ['setInv', 'Faktury: wygląd i numeracja', function () { return inv() && !!window.bosInvDoc; }, function () { window.bosInvDoc.template(); }],
      ['setKsef', 'KSeF', function () { return inv() && !!window.bosKsef; }, function () { window.bosKsef.settings(); }],
      ['setDun', 'Windykacja: odsetki i terminy', function () { return !S.pv && K.can('wnd') && !!window.bosCollect; }, function () { window.bosCollect.settings(); }],
      ['setTime', 'Czas pracy: zmiany i przerwy', function () { return !S.pv && K.can('tms') && typeof tmzApp === 'function' && tmzApp(); }, timeCfg],
      ['acl', 'Uprawnienia', chief, function () { aclSheet(); }],
      ['setScp', 'Zakresy dostępu', function () { return !S.pv && chief() && K.can('scp'); }, function () { K.go('scp'); }],
      ['setCtxd', 'Kontekst danych', function () { return !S.pv && chief() && K.can('ctxd'); }, function () { K.go('ctxd'); }],
      ['arl', function () { var n = pending(); return 'Prośby o dostęp' + (n ? ' (' + n + ')' : ''); }, function () { return !S.pv && accApprover(); }, function () { accList(); }],
      ['mac', 'Dostęp do organizacji', function () { return chief() && S.mode !== 'demo' && !(window.bosOnline && window.bosOnline.on()); }, function () { accEdit(); }],
      ['mmo', 'Moduły firmy', function () { return modEd(); }, function () { modEdit(); }],
      ['mne', 'Edytuj menu', chief, function () { mnEdit(); }],
      ['mna', 'Dodaj moduł do menu', chief, function () { mnAdd(); }],
      ['pvb', 'Podgląd jako…', chief, function () { pvSheet(); }],
      ['v11a', 'Dziennik zmian', function () { return !S.pv && v8adm(); }, function () { v11log(); }],
      ['bosHist', 'Historia zmian i cofanie', function () { return chief() && !!window.bosChlog; }, function () { window.bosChlog.open(); }],
      ['v11d', 'Eksport i import', function () { return !S.pv && v8adm(); }, function () { v11data(); }],
      ['bk', 'Kopia zapasowa', chief, function () { backup(); }],
      ['bosRo', 'RODO i bezpieczeństwo', function () { return chief() && !!window.bosRodo; }, function () { window.bosRodo(); }],
      /* usunięcie organizacji: lokalnie administrator, online tylko właściciel (mod/orgdel.js) */
      ['bosOrgDel', 'Usuń organizację…', function () { return S.mode === 'own' && chief() && !!window.bosOrg && window.bosOrg.allowed(); }, function () { window.bosOrg.open(); }, { danger: 1 }]
    ]]
  ];

  function chk(id, label, on) { return '<label class="set-chk"><input type="checkbox" data-opt="' + id + '"' + (on ? ' checked' : '') + '> <span>' + label + '</span></label>'; }
  function seg(label, attr, items, now) {
    return '<div class="set-trow"><span>' + label + '</span><div class="set-seg" role="radiogroup" aria-label="' + label + '">' +
      items.map(function (t) { return '<button type="button" role="radio" ' + attr + '="' + t[0] + '" aria-checked="' + (now === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></div>';
  }
  function looks() {
    return '<div class="set-sec" role="group" aria-label="Wygląd"><h4>Wygląd</h4>' +
      seg('Motyw', 'data-th', [['', 'Auto'], ['light', 'Jasny'], ['dark', 'Ciemny']], typeof TH === 'function' ? TH() : '') +
      seg('Rozmiar tekstu', 'data-fs', [['', 'Zwykły'], ['1', 'Większy']], K.get('bos_fs') === '1' ? '1' : '') +
      chk('sun', 'Wysoki kontrast (praca w słońcu)', K.get('awsun') === '1') +
      (simpleShown() ? chk('simple', 'Tryb prosty (duże przyciski)', window.bosSimple.active()) : '') + '</div>';
  }
  function notices() {
    return window.bosNotify && window.bosNotify.row ? '<div class="set-sec" id="setNtf" role="group" aria-label="Powiadomienia"><h4>Powiadomienia</h4>' + window.bosNotify.row() + '</div>' : '';
  }

  function show(focus) {
    if (S.setup || !S.biz) return;
    var shown = [];
    var html = looks() + notices() + GROUPS.map(function (g) {
      var rows = g[1].filter(function (it) { return is(it[2]); });
      if (!rows.length) return '';
      return '<div class="set-sec" role="group" aria-label="' + g[0] + '"><h4>' + g[0] + '</h4><div class="set-list">' + rows.map(function (it) {
        shown.push(it);
        return '<button type="button" class="set-row' + (it[4] && it[4].danger ? ' danger' : '') + '" data-set="' + it[0] + '"' + (it[4] && it[4].danger ? ' data-dlg="1"' : '') + '>' + esc(typeof it[1] === 'function' ? it[1]() : it[1]) + '</button>';
      }).join('') + '</div>' + (g[0] === 'Aplikacja' ? '<div id="bosUpdT" role="status" class="set-note"></div>' : '') + '</div>';
    }).join('');
    open('<div class="set"><h3>Ustawienia</h3>' + html + '<div class="row" style="margin-top:16px"><button type="button" class="btn g" id="setX">Zamknij</button></div></div>');
    var box = K.el('sheetc');
    K.el('setX').onclick = close;
    box.querySelectorAll('[data-th]').forEach(function (b) { b.onclick = function () { setTh(b.dataset.th); renderApp(); show(); }; });
    box.querySelectorAll('[data-fs]').forEach(function (b) { b.onclick = function () { K.set('bos_fs', b.dataset.fs); document.body.classList.toggle('bos-big', b.dataset.fs === '1'); show(); }; });
    box.querySelectorAll('[data-opt]').forEach(function (c) {
      c.onchange = function () {
        if (c.dataset.opt === 'sun') { K.set('awsun', c.checked ? '1' : '0'); document.body.classList.toggle('bos-sun', c.checked); }
        else { close(); window.bosSimple.set(c.checked); }
      };
    });
    if (K.el('setNtf')) window.bosNotify.wire();
    if (focus === 'ntf' && K.el('setNtf')) K.el('setNtf').scrollIntoView({ block: 'start' });
    box.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        var it = shown.filter(function (x) { return x[0] === b.dataset.set; })[0], o = it[4] || {};
        if (!o.stay && !o.redraw) close();
        it[3]();
        if (o.redraw) show();
      };
    });
  }

  var css = document.createElement('style');
  css.textContent = '.set-sec{margin-top:16px}.set-sec h4{margin:0 0 6px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);font-weight:600}' +
    '.set-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}@media(max-width:560px){.set-list{grid-template-columns:1fr}}' +
    '.set-row{min-height:44px;padding:10px 14px;text-align:left;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:inherit;font:inherit;font-size:14px;cursor:pointer}' +
    '.set-row:hover{border-color:var(--ac)}.set-row:focus-visible{outline:2px solid var(--ac);outline-offset:2px}.set-row.danger{color:#c0392b}' +
    '.set-trow{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;min-height:44px}.set-seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}' +
    '.set-seg button{border:0;background:transparent;color:inherit;font:inherit;font-size:13px;min-height:40px;padding:0 16px;cursor:pointer}.set-seg button[aria-checked=true]{background:var(--ac,#0071e3);color:#fff}' +
    '.set-note{font-size:13px;color:var(--mut);margin-top:6px}.set-note:empty{display:none}' +
    '.set-sec #ntRow{margin-top:0!important}.set-chk{display:flex;align-items:center;gap:10px;min-height:44px;margin:0;color:inherit;font-size:14px;cursor:pointer}.set-chk input{width:18px;height:18px;margin:0;flex:none}' +
    'body.bos-big #view,body.bos-big #sheetc{zoom:1.12}';
  document.head.appendChild(css);

  window.bosSettings = { open: show, pending: pending };
})();
