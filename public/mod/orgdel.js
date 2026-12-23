/* „Usuń organizację”: osobna czynność od „Usuń konto” i od „Opuść firmę / Usuń z listy”.
   - Usuń konto: osoba odchodzi, firmy zostają (panel konta w powłoce, w trybie lokalnym profile.js › delAcct).
   - Usuń organizację: znika cała firma, dla wszystkich. Dostępne w „Administracja firmy” dla administratora, a online tylko dla właściciela firmy.
   Dwa warianty: „Pobierz wszystkie dane i usuń” albo „Usuń bez pobierania”; zawsze trzeba wpisać nazwę firmy.
   Online: aplikacja pyta o potwierdzenie i robi pobranie, a usunięcie folderów w OneDrive / SharePoint i czyszczenie urządzenia robi powłoka
   (postMessage `bos-delete-org`, odpowiedź `bos-delete-org-result` tylko przy błędzie, bo po sukcesie widok aplikacji jest zamykany).
   Lokalnie: purgeLocal() usuwa firmę, powiązania kont (memb), klucze per firma, historię wersji i zapamiętany stan, żeby nic nie zostało „osierocone”. */
(function () {
  var K = window.bosK;
  if (!K) return;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  var squash = function (t) { return String(t || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('pl'); };

  /* gdzie leży ta firma: online (powłoka zna folder i rolę właściciela) albo tylko na tym urządzeniu */
  function ctx() {
    var st = window.bosShellStatus, on = !!(embedded && st && st.signedIn && st.org);
    return { online: on, org: on ? st.org : null, name: on ? st.org.name : (S.biz && S.biz.name) || '', mode: on ? st.org.mode : 'local' };
  }
  function allowed() {
    if (!K.ready() || S.mode !== 'own' || S.setup || !K.boss()) return false;
    var c = ctx();
    return c.online ? c.org.role === 'owner' : true;
  }
  var fileName = function () { return (S.biz.name || 'firma').replace(/[^\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ-]+/g, '_') + '_wszystkie_dane_' + TODAY + '.json'; };

  /* czyszczenie firmy z tego urządzenia (tryb lokalny); zwraca, ile wpisów usunięto */
  function dropSnapshots(bid) {
    return new Promise(function (ok) {
      if (!window.indexedDB) return ok(0);
      var r; try { r = indexedDB.open('bos-ver', 1); } catch (e) { return ok(0); }
      r.onupgradeneeded = function () { try { r.result.createObjectStore('v', { keyPath: 't' }); } catch (e) {} };
      r.onerror = function () { ok(0); };
      r.onsuccess = function () {
        var d = r.result, n = 0;
        try {
          var t = d.transaction('v', 'readwrite'), s = t.objectStore('v'), q = s.getAll();
          q.onsuccess = function () { (q.result || []).forEach(function (x) { if (String(x.id) === String(bid)) { s.delete(x.t); n++; } }); };
          t.oncomplete = function () { d.close(); ok(n); };
          t.onerror = t.onabort = function () { d.close(); ok(n); };
        } catch (e) { d.close(); ok(0); }
      };
    });
  }
  function purgeLocal(bid) {
    var out = { companies: 0, links: 0, keys: 0, snapshots: 0 }, id = String(bid);
    var all = lget(), keep = all.filter(function (x) { return String(x.id) !== id; });
    out.companies = all.length - keep.length;
    try { localStorage.setItem(LK, JSON.stringify(keep)); } catch (e) {}
    /* konta aplikacji nie mogą wskazywać na firmę, której nie ma */
    var A = ACC.get();
    A.list.forEach(function (a) {
      var n = (a.memb || []).length;
      a.memb = (a.memb || []).filter(function (m) { return String(m.bid) !== id; });
      out.links += n - a.memb.length;
      if (a.last && String(a.last.bid) === id) a.last = null;
    });
    ACC.set(A);
    /* zapamiętany bieżący stan, jeśli dotyczył tej firmy */
    try {
      var cur = JSON.parse(localStorage.getItem('awbos1'));
      if (cur && String(cur.id) === id) { localStorage.removeItem('awbos1'); localStorage.removeItem('awbos1:t'); out.keys++; }
    } catch (e) {}
    /* klucze zapisane osobno dla firmy (kopie, postęp procedur…): bos…:<id>, bos…_<id> */
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (!/^bos/.test(k)) return;
        if (k.slice(-(id.length + 1)) === ':' + id || k.slice(-(id.length + 1)) === '_' + id || k.indexOf('_' + id + '_') >= 0 || k.indexOf(':' + id + ':') >= 0) { localStorage.removeItem(k); out.keys++; }
      });
    } catch (e) {}
    try { window.bosF5 && window.bosF5.clear(); sessionStorage.removeItem('bos_f5'); } catch (e) {}
    return dropSnapshots(bid).then(function (n) { out.snapshots = n; return out; });
  }

  /* ---- okno ---- */
  var css = document.createElement('style');
  css.textContent = '#bosOrgDel[hidden]{display:none!important}#bosOrgDel{color:#c0392b!important}' +
    '#bosOd .bos-odv{display:flex;gap:10px;align-items:flex-start;margin:8px 0;padding:10px 12px;border:1px solid var(--line,#ddd);border-radius:12px;cursor:pointer}' +
    '#bosOd .bos-odv input{margin-top:3px;flex:none}#bosOd .bos-odv small{display:block;color:var(--mut)}#bosOd #bosOdG:disabled{opacity:.5}';
  document.head.appendChild(css);

  function scope(c) {
    if (c.mode === 'local') return 'Firma jest zapisana tylko na tym urządzeniu. Zniknie stąd razem ze zdjęciami, historią wersji i powiązaniami kont. Nie ma jej kopii w chmurze.';
    if (c.mode === 'server') return 'Aplikacja nie może usunąć danych z serwera firmowego. Firma zniknie z Twojej listy i z tego urządzenia, a dane na serwerze musi usunąć jego administrator. Inne osoby zobaczą przy najbliższym otwarciu, że firma jest niedostępna.';
    return 'Foldery firmy w OneDrive / SharePoint (także folder poufny) zostaną usunięte dla wszystkich osób i trafią do kosza Microsoft, skąd administrator może je przywrócić tylko przez ograniczony czas. Wszyscy pracownicy stracą dostęp, a firma zniknie z Twojej listy i z tego urządzenia.';
  }
  var radio = function (v, on, t, d) { return '<label class="bos-odv"><input type="radio" name="bosOdV" value="' + v + '"' + (on ? ' checked' : '') + '><span><b>' + t + '</b><small>' + d + '</small></span></label>'; };

  function openDialog() {
    if (!allowed()) {
      var c0 = ctx();
      toast(c0.online && c0.org && c0.org.role !== 'owner' ? 'Organizację może usunąć tylko jej właściciel. Możesz ją opuścić w panelu konta.' : 'Usuwanie organizacji jest niedostępne w tym widoku');
      return;
    }
    var c = ctx(), st = { variant: 'dl', saved: false, busy: false };
    var hidden = !!window.parent.__bosHidden;
    open('<div id="bosOd"><h3>Usuń organizację „' + esc(c.name) + '”</h3>' +
      '<p style="color:var(--mut)">To osobna czynność od „Usuń konto”: usuwa całą firmę, nie tylko Twoje konto.</p>' +
      '<div class="dis">' + scope(c) + '</div>' +
      '<div data-keep><div style="margin:12px 0 0;font-weight:600">Co zrobić z danymi?</div>' +
      radio('dl', true, 'Pobierz wszystkie dane i usuń', 'Najpierw zapisze się plik z całą firmą razem ze zdjęciami (ten sam format co „Kopia zapasowa”, można go wczytać przez „Przywróć z pliku”). Dopiero potem firma zostanie usunięta.') +
      radio('plain', false, 'Usuń bez pobierania', 'Dane znikną bez kopii. Tego nie da się cofnąć.') +
      (hidden ? '<div class="dis">Twoje konto nie widzi finansów ani kadr, więc plik ich nie będzie zawierał.</div>' : '') +
      '<label for="bosOdN" style="margin-top:12px">Aby potwierdzić, wpisz nazwę firmy: <b>' + esc(c.name) + '</b></label><input id="bosOdN" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<div id="bosOdM" role="status" style="margin-top:8px;color:var(--mut)"></div><div id="bosOdE" role="alert" style="margin-top:8px;color:#c0392b"></div>' +
      '<div class="row" style="margin-top:12px"><button type="button" class="btn g" id="bosOdX">Anuluj</button><button type="button" class="btn" id="bosOdG" disabled style="background:#c0392b;color:#fff">Pobierz dane…</button></div></div></div>');
    var el = K.el, G = el('bosOdG'), N = el('bosOdN'), E = el('bosOdE'), M = el('bosOdM'); G.setAttribute('data-dlg', '1'); G.setAttribute('data-no-morph', '1');
    var ok = function () { return squash(N.value) === squash(c.name) && !st.busy; };
    var label = function () { G.textContent = st.busy ? 'Usuwanie…' : st.variant === 'plain' ? 'Usuń organizację' : st.saved ? 'Plik zapisany: usuń organizację' : 'Pobierz dane…'; G.disabled = !ok(); };
    var fail = function (msg) { st.busy = false; E.textContent = msg; N.disabled = false; label(); };
    N.oninput = function () { E.textContent = ''; label(); };
    [].forEach.call(document.querySelectorAll('#bosOd input[name=bosOdV]'), function (r) {
      r.onchange = function () { st.variant = r.value; st.saved = false; M.textContent = ''; E.textContent = ''; label(); };
    });
    el('bosOdX').onclick = function () { if (!st.busy) close(); };
    function run() {
      st.busy = true; N.disabled = true; E.textContent = ''; label();
      if (c.online) {
        var done = function () { window.removeEventListener('message', on); clearTimeout(to); };
        var on = function (e) { if (e.origin !== location.origin || !e.data || e.data.type !== 'bos-delete-org-result') return; done(); fail(e.data.message || 'Nie udało się usunąć organizacji.'); };
        var to = setTimeout(function () { done(); fail('Brak odpowiedzi. Sprawdź połączenie z internetem. Jeśli firma nadal jest na liście, spróbuj ponownie.'); }, 120000);
        window.addEventListener('message', on);
        window.parent.postMessage({ type: 'bos-delete-org', id: c.org.id }, location.origin);
        return;
      }
      var bid = S.id;
      purgeLocal(bid).then(function () {
        S = { mode: null, biz: null, role: null, panel: 'fin' };
        close(); toast('Organizacja „' + c.name + '” została usunięta z tego urządzenia'); startScreen();
      }).catch(function (e) { fail('Nie udało się usunąć firmy z urządzenia: ' + (e && e.message || e)); });
    }
    G.onclick = function () {
      if (!ok()) return;
      if (st.variant === 'plain' || st.saved) { run(); return; }
      var name = fileName();
      G.disabled = true;
      Promise.resolve(saveFile(name, JSON.stringify(S.biz))).then(function () {
        st.saved = true;
        M.textContent = 'Plik „' + name + '” został zapisany. Sprawdź, że jest na urządzeniu (zwykle w folderze Pobrane). Dopiero potem usuń organizację.';
        label();
      }).catch(function () { fail('Nie udało się zapisać pliku, więc nic nie zostało usunięte.'); });
    };
  }
  window.bosOrg = { open: openDialog, allowed: allowed, purgeLocal: purgeLocal };

  /* pozycja menu pojawia się tylko tam, gdzie czynność jest dozwolona (stan powłoki dochodzi z opóźnieniem) */
  function sync() { var r = K.el('bosOrgDel'); if (r) r.hidden = !allowed(); }
  K.watch(sync);
  /* status z powłoki (rola w firmie) bywa jedyną zmianą, a ona nie rusza DOM: odśwież też przy wiadomości i otwarciu menu */
  window.addEventListener('message', function (e) { if (e.data && e.data.type === 'bos-status') setTimeout(sync, 0); });
  document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#avb')) setTimeout(sync, 0); }, true);
})();
