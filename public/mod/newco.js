/* Nowa firma w zespole: ciąg dalszy kreatora z powłoki (kolejność: miejsce danych → nazwa i tytuł → reszta w aplikacji).
   - powłoka zapisuje w sessionStorage `__bos_newco` {kind, title, name, email, company, at}, gdy utworzyła firmę lub do niej dołączyła;
   - aplikacja ma własne konta lokalne (ekran „Stwórz konto / Zaloguj się”), a lista organizacji należy do takiego konta.
     Dlatego osoba zalogowana w Microsoft dostaje konto aplikacji z jej adresem (pole ms:true, bez możliwości zalogowania hasłem:
     hash „-” nigdy nie pasuje). Przy kolejnych wejściach aplikacja sama wchodzi na to konto i otwiera ostatnią firmę,
   - nowa, pusta firma od razu otwiera „Nowy biznes” z podpowiedzianą nazwą (zamiast ekranu „Demo / Stwórz konto”),
   - wybrany tytuł zakłada osobę w Zespole: właściciel/prezes/inne przy tworzeniu = pełny dostęp (konto „Prezes”),
     przy dołączaniu = zwykły pracownik (uprawnienia nadaje administrator) i powiadomienie dla Prezesa,
   - „Na razie nie” przy tworzeniu nie zakłada osoby: jest tylko konto Administrator, a swoje konto osobowe dodasz później w Zespole;
     przy dołączaniu „Na razie nie” niczego nie zmienia (wejście jak dotąd: kod i login od pracodawcy),
   - na ekranie startowym konta osobistego są przyciski „Utwórz firmę z zespołem” i „Dołącz do firmy” (otwierają kreator w powłoce).
   Nic nie jest wysyłane na zewnątrz. Poziomy dostępu w aplikacji to ustawienia widoku, nie zabezpieczenie danych na serwerze. */
(function () {
  var K = window.bosK;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  if (!K || !embedded) return;
  var KEY = '__bos_newco';

  function flag() {
    try {
      var j = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (j && (j.kind === 'create' || j.kind === 'join') && Date.now() - (+j.at || 0) < 86400000) return j;
    } catch (e) {}
    return null;
  }
  function clear() { try { sessionStorage.removeItem(KEY); } catch (e) {} }
  var status = function () { return window.bosShellStatus || {}; };
  var skipAuto = false; /* „Wstecz” z „Nowy biznes” pokazuje zwykły ekran zamiast wracać w pętli */

  /* ---- konto aplikacji osoby zalogowanej w Microsoft ---- */
  function msAccount(create, h) {
    var st = status(), email = String(st.account || '').toLowerCase();
    if (!st.signedIn || !email || typeof ACC === 'undefined') return null;
    var A = ACC.get(), a = A.list.find(function (x) { return x.ms && String(x.login || '').toLowerCase() === email; });
    if (!a && create) {
      a = { id: 'a' + Date.now(), name: (h && h.name) || st.account, login: st.account, salt: 'x', hash: '-', type: 'user', ms: true, memb: [] };
      A.list.push(a); ACC.set(A);
    }
    return a || null;
  }
  /* przypisuje osobę z Zespołu do członkostwa w koncie (po ponownym wejściu rola i podpis są jej, a nie „bez osoby”) */
  function link() {
    try {
      if (typeof ACC === 'undefined' || !S.acct || !S.id || !S.uid) return;
      var A = ACC.get(), a = A.list.find(function (x) { return x.id === S.acct; });
      var m = a && (a.memb || []).find(function (x) { return x.bid === S.id; });
      var ch = false;
      if (m && m.uid !== S.uid) { m.uid = S.uid; ch = true; }
      if (a && a.last && a.last.bid === S.id && a.last.uid !== S.uid) { a.last.uid = S.uid; ch = true; }
      if (ch) ACC.set(A);
    } catch (e) {}
  }

  /* Osoba z tytułem. Zwraca true, gdy coś zostało zapisane. Powtórne wywołanie niczego nie dubluje (szukamy po e-mailu). */
  function apply(h) {
    if (!h || !h.title || typeof S === 'undefined' || !S.biz || typeof PE !== 'function' || typeof pn !== 'function') return false;
    var P = PE(), email = String(h.email || '').toLowerCase(), exec = h.kind === 'create';
    var me = email ? P.find(function (x) { return String(x.email || '').toLowerCase() === email; }) : null;
    if (!me) {
      me = pn({ n: h.name || h.email || 'Ja', role: h.title, dept: exec ? 'Zarząd' : '', exp: 0, acc: exec ? 'Prezes' : 'Pracownik', email: h.email || '', phone: '', duty: [], eq: [] });
      P.push(me);
      if (!exec) {
        try {
          var d = typeof TODAY !== 'undefined' ? TODAY : new Date().toISOString().slice(0, 10);
          P.filter(function (x) { return x.acc === 'Prezes'; }).forEach(function (x) {
            (S.biz.nt = S.biz.nt || []).unshift({ to: x.n, msg: 'Nowa osoba w firmie: ' + me.n + ' (' + h.title + '). Nadaj jej uprawnienia w Zespole.', d: d, r: 0 });
          });
        } catch (e) {}
      }
    } else if (!me.role) me.role = h.title;
    S.uid = me.id; /* podpis „Imię, tytuł”; poziom dostępu wynika z konta osoby w Zespole */
    try { save(); } catch (e) {}
    link();
    return true;
  }

  function hasBusiness() {
    try { if (typeof store !== 'undefined' && store.get()) return true; } catch (e) {}
    try { if (typeof lget === 'function' && lget().length) return true; } catch (e) {}
    return false;
  }
  var can = function (n) { return typeof window[n] === 'function' || (function () { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })(); };

  /* nowa firma: „Nowy biznes” w kontekście konta osoby */
  function startCreate(a) {
    if (typeof V32S !== 'undefined') V32S = a.id;
    v8fresh(a.id);
    newBiz();
  }
  /* dołączanie do firmy z tytułem: osoba trafia do Zespołu jako pracownik i firma od razu się otwiera */
  function joinOrg(a, h) {
    try {
      var L = lget(), x = null, want = String(h.company || '').trim().toLowerCase();
      if (want) x = L.find(function (o) { return o.biz && String(o.biz.name || '').trim().toLowerCase() === want; });
      if (!x && L.length === 1) x = L[0];
      if (!x) return false;
      if (typeof V32S !== 'undefined') V32S = a.id;
      S = JSON.parse(JSON.stringify(x)); S.acct = a.id; S.mode = 'own';
      if (!apply(h)) return false;
      clear();
      var A = ACC.get(), aa = A.list.find(function (y) { return y.id === a.id; });
      var m = aa && (aa.memb || []).find(function (y) { return y.bid === S.id; });
      if (!m) return false;
      v8open(aa, m);
      return true;
    } catch (e) { return false; }
  }
  /* kolejne wejścia: konto Microsoft → ostatnia firma (albo lista firm) */
  function enter(a) {
    if (typeof V32S !== 'undefined') V32S = a.id;
    var m = a.last && (a.memb || []).find(function (x) { return x.bid === a.last.bid; }); /* członkostwo ma aktualną osobę, „last” bywa starsze */
    if (m && typeof bizOf === 'function' && bizOf(m.bid)) { v8fresh(a.id); v8open(a, m); }
    else afterLogin(a);
  }

  /* ekran startowy: przyciski dla konta osobistego + nowa firma od razu w „Nowy biznes” */
  if (typeof startScreen === 'function') {
    var os = startScreen;
    startScreen = function () {
      var h = flag();
      if (!skipAuto && h && h.kind === 'create' && !hasBusiness() && typeof newBiz === 'function') {
        var a0 = msAccount(true, h);
        if (a0) { startCreate(a0); return; }
      }
      os.apply(this, arguments);
      var st = status(), box = K.el('start');
      if (!box || K.el('bosTeam') || !st.signedIn || st.workspace !== 'Konto osobiste') return;
      var cards = box.querySelector('.cards');
      var html = '<div id="bosTeam" style="margin-top:26px;text-align:center"><b>Praca w zespole</b>' +
        '<p style="color:var(--mut);margin:6px 0 12px;font-size:14px">Dane firmy trzymasz na OneDrive, SharePoint lub serwerze, a pracownicy widzą zmiany na bieżąco.</p>' +
        '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn" id="bosTeamC">Utwórz firmę z zespołem</button><button type="button" class="btn g" id="bosTeamJ">Dołącz do firmy</button></div></div>';
      if (cards) cards.insertAdjacentHTML('afterend', html); else box.insertAdjacentHTML('beforeend', html);
      var ask = function (mode) { try { window.parent.postMessage({ type: 'bos-company', mode: mode }, location.origin); } catch (e) {} };
      K.el('bosTeamC').onclick = function () { ask('create'); };
      K.el('bosTeamJ').onclick = function () { ask('join'); };
    };
  }

  /* „Nowy biznes”: nazwa z kreatora, a po „Utwórz firmę” osoba z tytułem */
  if (typeof newBiz === 'function') {
    var on = newBiz;
    newBiz = function () {
      on.apply(this, arguments);
      var h = flag(); if (!h || h.kind !== 'create') return;
      var n = K.el('bn'); if (n && !n.value && h.company) n.value = h.company;
      var bb = K.el('bb');
      if (bb && !bb.dataset.nc) { bb.dataset.nc = '1'; var back = bb.onclick; bb.onclick = function () { skipAuto = true; return back.apply(this, arguments); }; }
      var bc = K.el('bc'); if (!bc || bc.dataset.nc) return;
      bc.dataset.nc = '1';
      var go = bc.onclick;
      bc.onclick = function () {
        var r = go.apply(this, arguments);
        if (typeof S !== 'undefined' && S.biz && S.biz.name) { apply(h); clear(); } /* utworzono: dopiero teraz */
        return r;
      };
    };
  }

  /* wejście do istniejącej firmy starą ścieżką („Kontynuuj”): osobę dopisujemy przy pierwszym „Kim jesteś?” (nie w demo) */
  if (typeof roleScreen === 'function') {
    var orole = roleScreen;
    roleScreen = function () {
      var h = flag();
      if (h && typeof S !== 'undefined' && S.biz && S.mode !== 'demo') {
        if (h.title) apply(h);
        if (h.title || h.kind === 'create') clear();
      }
      return orole.apply(this, arguments);
    };
  }

  /* Start. shell.js klika ekran powitalny jeszcze przed wczytaniem tego pliku, więc pierwszy ekran powstaje bez naszej nakładki.
     Po załadowaniu strony i po pierwszym statusie z powłoki (adres konta Microsoft) robimy wejście jeszcze raz, już z nią. */
  var loaded = document.readyState === 'complete', haveStatus = !!window.bosShellStatus, timedOut = false, done = false;
  function boot() {
    var app = K.el('app'); if (app && !app.hidden) return; /* aplikacja już otwarta (np. przywrócona po F5) */
    var h = flag(), st = status(), a = null;
    if (st.signedIn && st.account && !skipAuto) {
      a = msAccount(!!(h && (h.kind === 'create' || (h.kind === 'join' && h.title))), h);
      if (a) {
        if (h && h.kind === 'create' && !hasBusiness()) { startCreate(a); return; }
        if (h && h.kind === 'join' && h.title && joinOrg(a, h)) return;
        if (!h || h.kind === 'create') { enter(a); return; }
      }
    }
    if (typeof startScreen === 'function') startScreen();
  }
  function go() { if (done || !loaded || (!haveStatus && !timedOut)) return; done = true; boot(); }
  if (loaded) setTimeout(go, 0); else window.addEventListener('load', function () { loaded = true; setTimeout(go, 0); });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'bos-status') return;
    haveStatus = true; setTimeout(go, 0);
  });
  setTimeout(function () { timedOut = true; go(); }, 3000);
})();
