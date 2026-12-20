/* Wejście online: jedno konto Microsoft (login = e-mail) + lokalny PIN lub hasło odblokowujące. To zastąpiło newco.js.
   Nie ma osobnego „konta aplikacji” przy logowaniu przez Microsoft (usunięte: konto `ms:true` z hashem „-”, formularz „Stwórz konto”,
   „Zaloguj się” i „Zaloguj do organizacji z kodu” w trybie online, flagi `__bos_newco` i `skipAuto`).
   - Kim jest osoba, wynika z e-maila konta Microsoft i z Zespołu firmy (bosLogic.onlineAccess): administrator, pracownik albo
     (właściciel, który jest też pracownikiem) obie role. Każda rola ma w powłoce własny PIN lub hasło (src/lib/appLock.ts).
   - Powłoka pokazuje blokadę przed aplikacją. Aplikacja niczego nie otwiera sama: wysyła `bos-access` (e-mail i dostępne role),
     a po odblokowaniu dostaje `bos-enter` {mode, welcome} i dopiero wtedy otwiera firmę w tej roli.
   - To, co osoba wpisała w kreatorze firmy (tytuł, nazwa), przychodzi w `bos-enter` jako `welcome` i leży tylko w pamięci strony.
   - Tryb lokalny i Demo (bez konta Microsoft) działają jak dotąd: lokalne konta, kod organizacji i ekran „Stwórz konto / Zaloguj się”.
   Poziomy dostępu w aplikacji to ustawienia widoku, nie zabezpieczenie danych (każdy z dostępem do folderu może odczytać wszystko). */
(function () {
  var K = window.bosK, L = window.bosLogic;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  if (!K || !L || !embedded) return;

  /* sprzątanie po poprzedniej wersji: konta „ms” (hash „-”, zakładane automatycznie dla zalogowanych w Microsoft) nie są już potrzebne
     ani nie dało się na nie zalogować; firmy z tych kont zostają w liście firm tego miejsca (otwiera je e-mail Microsoft) */
  try {
    if (typeof ACC !== 'undefined') {
      var A0 = ACC.get(), keep = (A0.list || []).filter(function (a) { return !(a && a.ms === true && a.hash === '-'); });
      if (keep.length !== (A0.list || []).length) { A0.list = keep; if (A0.last && !keep.some(function (a) { return a.id === A0.last; })) A0.last = null; ACC.set(A0); }
    }
  } catch (e) {}

  var LASTK = 'bos_online_last'; /* ostatnio otwarta firma w tym miejscu (ustawienie, nie flaga nawigacji) */
  var mode = null;               /* rola wybrana przy odblokowaniu: 'admin' | 'user'; null = jeszcze nie odblokowano */
  var dual = false;              /* ta osoba ma w tej firmie dwie role (pokazujemy „Zmień rolę”) */
  var welcome = null;            /* tytuł i nazwa z kreatora firmy, tylko w pamięci */
  var waiting = false, announced = '';

  var status = function () { return window.bosShellStatus || {}; };
  var email = function () { return String(status().account || '').trim(); };
  var on = function () { var s = status(); return !!(s.signedIn && s.account); };
  /* właściciel: własne miejsce (Konto osobiste) albo organizacja, w której ma rolę „owner” */
  var isOwner = function () { var s = status(); return !s.org || s.org.role === 'owner'; };
  var post = function (m) { try { window.parent.postMessage(m, location.origin); } catch (e) {} };
  var esc2 = function (t) { return typeof esc === 'function' ? esc(t) : String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function accOf(p) {
    if (p.acc) return p.acc;
    try { var g = GUESS.find(function (x) { return x[0].test(p.role || ''); }); if (g) return g[1]; } catch (e) {}
    return 'Pracownik';
  }
  function peopleOf(x) {
    return x && x.biz && Array.isArray(x.biz.people) ? x.biz.people.map(function (p) { return { id: p.id, n: p.n, role: p.role, email: p.email, acc: accOf(p) }; }) : [];
  }
  function lastId() { try { return localStorage.getItem(LASTK) || ''; } catch (e) { return ''; } }
  /* firma, którą otworzymy po odblokowaniu: jedyna albo ostatnio używana */
  function candidate() {
    var l = lget();
    if (l.length === 1) return l[0];
    var id = lastId();
    return l.filter(function (x) { return String(x.id) === id; })[0] || null;
  }
  function label(m, person) {
    if (m === 'admin') return 'Administrator' + (person && person.n ? ' (' + person.n + ')' : '');
    return person ? person.n + ', ' + (person.role || 'pracownik') : 'Pracownik';
  }

  /* powłoka dostaje e-mail i dostępne role, żeby poprosić o odpowiedni PIN lub hasło */
  function announce() {
    if (!on() || typeof lget !== 'function') return;
    var x = candidate(), a = L.onlineAccess(email(), isOwner(), peopleOf(x));
    dual = a.dual;
    var msg = { type: 'bos-access', email: email(), dual: a.dual, company: x && x.biz ? x.biz.name : '', modes: a.modes.map(function (m) { return { id: m, label: label(m, a.person) }; }) };
    var sig = JSON.stringify(msg);
    if (sig === announced) return;
    announced = sig; post(msg);
  }

  /* osoba z tytułem z kreatora. Zwraca osobę z Zespołu (szuka po e-mailu, więc nic się nie dubluje) */
  function applyPerson(h) {
    if (!h || typeof S === 'undefined' || !S.biz || typeof PE !== 'function' || typeof pn !== 'function') return null;
    var P = PE(), mail = String(h.email || email()).toLowerCase(), exec = h.kind === 'create';
    var me = mail ? P.filter(function (x) { return String(x.email || '').toLowerCase() === mail; })[0] : null;
    if (!me && !h.title) return null;
    if (!me) {
      me = pn({ n: h.name || h.email || email() || 'Ja', role: h.title, dept: exec ? 'Zarząd' : '', exp: 0, acc: exec ? 'Prezes' : 'Pracownik', email: h.email || email(), phone: '', duty: [], eq: [] });
      P.push(me);
      if (!exec) notifyBoss(me);
    } else if (!me.role && h.title) me.role = h.title;
    return me;
  }
  function notifyBoss(me) {
    try {
      var d = typeof TODAY !== 'undefined' ? TODAY : new Date().toISOString().slice(0, 10);
      PE().filter(function (x) { return accOf(x) === 'Prezes'; }).forEach(function (x) {
        (S.biz.nt = S.biz.nt || []).unshift({ to: x.n, msg: 'Nowa osoba w firmie: ' + me.n + (me.role ? ' (' + me.role + ')' : '') + '. Nadaj jej uprawnienia w Zespole.', d: d, r: 0 });
      });
    } catch (e) {}
  }
  /* członek firmy, którego nie ma jeszcze w Zespole, trafia tam jako Pracownik z najniższymi uprawnieniami */
  function addMember() {
    var me = pn({ n: email(), role: '', dept: '', exp: 0, acc: 'Pracownik', email: email(), phone: '', duty: [], eq: [] });
    PE().push(me); notifyBoss(me);
    return me;
  }
  function welcomeDone() { if (welcome) { welcome = null; post({ type: 'bos-welcome-done' }); } }

  /* otwiera firmę w wybranej roli */
  function openBusiness(x) {
    S = JSON.parse(JSON.stringify(x)); delete S.acct; S.mode = 'own';
    var person = welcome && welcome.title ? applyPerson(welcome) : null;
    var a = L.onlineAccess(email(), isOwner(), typeof PP === 'function' ? PP() : []);
    person = person || a.person;
    if (!person && !isOwner()) person = addMember();
    var avail = L.onlineAccess(email(), isOwner(), PP()).modes;
    var m = avail.indexOf(mode) >= 0 ? mode : (mode === 'user' ? 'user' : avail[0]);
    S.uid = person ? person.id : undefined;
    S.role = m === 'user' ? v8emp(person ? { acc: accOf(person) } : { acc: 'Pracownik' }) : L.onlineRole('admin', person ? { acc: accOf(person) } : null);
    mode = m; dual = avail.length > 1;
    S.panel = allowed()[0];
    try { /* po odświeżeniu (F5) wracasz do panelu, w którym skończyłeś */
      var f = window.bosF5 && window.bosF5.peek && window.bosF5.peek();
      if (f && f.bid === S.id && f.panel && allowed().indexOf(f.panel) >= 0) S.panel = f.panel;
    } catch (e) {}
    try { localStorage.setItem(LASTK, String(S.id)); } catch (e) {}
    save(); openApp();
    if (welcome && welcome.title) welcomeDone();
  }

  function fresh() { S = { mode: null, biz: null, role: null, panel: 'fin' }; }
  /* pierwsza firma: „Nowy biznes” od razu, z nazwą z kreatora */
  function startCreate() { fresh(); newBiz(); }

  function logo() { return '<div class="logo" style="width:56px;height:56px;border-radius:16px;font-size:20px;animation:none">BOS</div>'; }
  function waitScreen() { var b = K.el('start'); if (!b) return; b.innerHTML = logo() + '<p style="color:var(--mut);margin-top:18px">Odblokuj aplikację, aby kontynuować.</p>'; show('start'); }

  /* ekran startowy online: firmy w tym miejscu, nowa firma, praca w zespole (kreator w powłoce) i Demo */
  function start() {
    var list = lget(), owner = isOwner(), s = status(), personal = !s.org;
    var cards = list.map(function (x, i) {
      var a = L.onlineAccess(email(), owner, peopleOf(x)), r = a.person ? (a.person.role || a.person.acc) : (owner ? 'Administrator' : 'Pracownik');
      return '<button class="card" id="olb' + i + '" style="text-align:left"><h3 style="margin:0 0 2px">' + esc2(x.biz && x.biz.name || 'Firma') + '</h3><p>' + esc2(r) + '</p></button>';
    }).join('');
    var html = logo() + '<h1 style="font-size:clamp(24px,5vw,34px);margin-top:20px">' + esc2(s.workspace || 'The BOS') + '</h1><p style="color:var(--mut);margin:6px 0 0">' + esc2(email()) + '</p>';
    html += list.length ? '<h3 class="sec">Twoje firmy (' + list.length + ')</h3><div class="cards">' + cards + '</div>'
      : owner ? '<p style="color:var(--mut);margin:14px 0 0">Nie ma tu jeszcze firmy.</p>'
      : '<p style="color:var(--mut);margin:14px 0 0">Właściciel nie utworzył jeszcze firmy w tym miejscu. Poproś go o to i wróć za chwilę.</p>';
    if (owner) {
      html += '<div class="cards" style="margin-top:16px"><button class="card" id="olN"><h3>Nowa firma</h3><p>Kreator Business Builder poprowadzi Cię od pomysłu do startu.</p></button>';
      if (personal) html += '<button class="card" id="olC"><h3>Utwórz firmę z zespołem</h3><p>Dane na OneDrive, SharePoint lub serwerze, a pracownicy widzą zmiany na bieżąco.</p></button>';
      html += '</div>';
    }
    html += '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px"><button class="btn g" id="olJ">Dołącz do firmy</button><button class="btn g" id="olD">Demo na przykładowych danych</button></div>';
    var box = K.el('start'); if (!box) return;
    box.innerHTML = html; show('start');
    list.forEach(function (x, i) { K.el('olb' + i).onclick = function () { openBusiness(x); }; });
    if (K.el('olN')) K.el('olN').onclick = startCreate;
    if (K.el('olC')) K.el('olC').onclick = function () { post({ type: 'bos-company', mode: 'create' }); };
    K.el('olJ').onclick = function () { post({ type: 'bos-company', mode: 'join' }); };
    K.el('olD').onclick = function () { fresh(); if (typeof demoHub === 'function') demoHub(); };
  }

  /* powłoka: odblokowano rolę */
  function enter() {
    var x = candidate();
    if (x) return openBusiness(x);
    if (!lget().length && welcome && welcome.kind === 'create' && isOwner() && typeof newBiz === 'function') return startCreate();
    start();
  }

  /* ekran startowy: online (dopiero po odblokowaniu) albo stary, lokalny.
     Skrypt jest wczytywany przed shell.js, który od razu „klika” ekran powitalny, więc pierwsze wywołanie może wypaść,
     zanim powłoka przyśle status: wtedy pokazujemy samo logo i czekamy (najwyżej 3 s) zamiast starego ekranu kont. */
  var os = startScreen, own = false; /* own: na ekranie jest teraz nasz ekran (oczekiwanie lub wybór firmy) */
  startScreen = function () {
    var haveStatus = !!window.bosShellStatus;
    if (!haveStatus && !waiting) { waiting = true; setTimeout(function () { if (waiting) { waiting = false; var ap = K.el('app'); if (!on() && !(ap && !ap.hidden)) { own = false; os.apply(window, []); } } }, 3000); }
    if (!haveStatus) { var b = K.el('start'); if (b) { b.innerHTML = logo(); show('start'); } own = true; return; }
    if (!on()) { own = false; return os.apply(this, arguments); }
    own = true;
    if (!mode) { waitScreen(); announce(); return; }
    start();
  };

  /* powłoka przysłała status (shell.js zapisuje go w tej samej wiadomości, dlatego dopiero po jej obsłudze) */
  function onStatus() {
    var app = K.el('app'), open = app && !app.hidden;
    if (waiting) { waiting = false; if (!open) startScreen(); }
    else if (!open && on() && !own) startScreen();       /* pierwszy ekran powstał bez statusu */
    else if (!open && !on() && own) startScreen();       /* wylogowano: wraca zwykły ekran lokalny */
    if (on()) announce();
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    var d = e.data;
    if (d.type === 'bos-status') setTimeout(onStatus, 0);
    else if (d.type === 'bos-enter' && on()) {
      var next = d.mode === 'user' ? 'user' : 'admin', app2 = K.el('app'), openNow = app2 && !app2.hidden && typeof S !== 'undefined' && S && S.biz;
      if (d.welcome && typeof d.welcome === 'object') welcome = d.welcome;
      if (openNow && next === mode && !welcome) return; /* powtórzone „wejdź” w tej samej roli niczego nie otwiera od nowa */
      mode = next;
      enter();
    }
  });
  /* status mógł dojść jeszcze przed wczytaniem tego pliku */
  if (window.bosShellStatus) setTimeout(onStatus, 0);

  /* nie ma konta aplikacji, kodu organizacji ani haseł pracowników: dostęp daje konto Microsoft */
  window.bosOnline = {
    on: on,
    mode: function () { return on() ? mode : null; },
    dual: function () { return on() && dual; },
    switchRole: function () { try { save(); } catch (e) {} post({ type: 'bos-role' }); }
  };
})();
