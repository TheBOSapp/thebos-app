/* Dziennik zmian w kadrach i selektywne cofanie (punkt 12 specyfikacji).
   - Każdy zapis porównuje śledzone listy (Lg.AUDIT) z poprzednim stanem i dopisuje po jednym wpisie na zmienione pole.
     Dane, które przyszły z synchronizacji, nie są przypisywane tej osobie: po podmianie S.biz stan wyjściowy liczymy od nowa.
   - Wpisy o danych otwartych trafiają do S.biz.chlog, o poufnych (dokumenty, rekrutacja, wdrożenia) do S.biz.chsec
     (folder poufny, patrz src/lib/bosData.ts).
   - Cofanie (tylko Administrator i Prezes) przywraca wyłącznie wybrane wpisy; gdy ktoś później zmienił to samo, powstaje konflikt
     i nic nie jest nadpisywane. Historia nie jest kasowana. Logika planu: Lg.audPlan w mod/logic.js. */
(function () {
  var K = window.bosK, Lg = window.bosLogic;
  if (!K || !Lg || !Lg.audDiff || typeof store === 'undefined') return;
  var LIMIT = 1000; // tyle wpisów trzyma każdy z dwóch dzienników; najstarsze odpadają

  /* ---- przechwytywanie zmian ---- */
  var base = null, baseFor = null, quiet = 0;

  function ready() { return !!(S && S.biz && !S.setup); }
  function snapshot() {
    if (S.biz.people) PP(); // uzupełnia identyfikatory i pola domyślne, żeby nie wyglądały jak zmiana
    return Lg.audSnap(S.biz, base);
  }
  function seedPos() {
    try { return (POSLIB[S.biz.tpl] || POSLIB['Ogólne']).map(function (p) { return { n: p[0], d: p[1] }; }); } catch (e) { return []; }
  }
  function rebase() {
    if (!ready()) { base = null; baseFor = null; return; }
    baseFor = S.biz; base = snapshot();
  }
  /* lista, która pojawiła się przy samym wejściu w panel (dane przykładowe demo, domyślne stanowiska), to nie jest zmiana użytkownika */
  function adopt() {
    var missing = Object.keys(Lg.AUDIT).filter(function (t) { return !base[t] && S.biz[t]; });
    if (!missing.length) return;
    var cur = snapshot();
    missing.forEach(function (t) { base[t] = cur[t]; });
  }

  function actor() {
    var m = null; try { m = typeof me === 'function' ? me() : null; } catch (e) {}
    var st = window.bosShellStatus, mail = st && st.signedIn ? String(st.account || '') : '';
    return { id: m ? m.id : mail ? 'msa:' + mail.toLowerCase() : 'role:' + S.role, name: m ? m.n : mail || S.role, role: S.role };
  }
  function logOf(type) {
    var key = Lg.AUDIT[type] && Lg.AUDIT[type].secret ? 'chsec' : 'chlog';
    return Array.isArray(S.biz[key]) ? S.biz[key] : (S.biz[key] = []);
  }
  function append(a, when, c, extra) {
    var id = K.id('c');
    var e = Object.assign({ id: id, changeId: id, actorUserId: a.id, actorName: a.name, actorRole: a.role, timestamp: when, status: 'applied' }, c, extra || {});
    var L = logOf(c.entityType);
    L.push(e);
    if (L.length > LIMIT) L.splice(0, L.length - LIMIT);
    return e;
  }

  function capture() {
    if (quiet || !ready()) return;
    if (S.biz !== baseFor) { rebase(); return; } // dane wczytane albo podmienione w całości: to nie jest edycja tej osoby
    var cur = snapshot();
    var before = Object.assign({}, base);
    if (!before.pos && cur.pos) before.pos = seedPos();
    if (S.mode === 'demo') Object.keys(cur).forEach(function (t) { if (!before[t]) before[t] = cur[t]; });
    var changes = Lg.audDiff(before, cur).filter(function (c) { return !(c.entityType === 'ed' && c.field === '*' && c.previousValue === null && c.entityId.indexOf('pde') === 0); });
    base = cur;
    if (!changes.length) return;
    var a = actor(), when = new Date().toISOString();
    changes.forEach(function (c) {
      var e = append(a, when, c);
      /* usunięcie kandydata obiecuje skasowanie danych, więc dziennik też ich nie trzyma */
      if (Lg.AUDIT[c.entityType].erase && c.field === '*' && c.newValue === null) {
        logOf(c.entityType).forEach(function (x) { if (x.entityType === c.entityType && x.entityId === c.entityId) Lg.audErase(x); });
        Lg.audErase(e);
      }
    });
  }

  var set = store.set;
  store.set = function (v) {
    if (v === S) { try { capture(); } catch (e) { console.error(e); } }
    return set.call(store, v);
  };
  K.watch(function () { if (!ready() || S.biz !== baseFor) rebase(); else adopt(); });

  /* usunięcie danych osoby (RODO): `fn` usuwa je bez zapisywania treści, potem znikają też ze starszych wpisów */
  function erasePerson(name, fn) {
    var p = PE().filter(function (x) { return x.n === name; })[0], pid = p && p.id;
    quiet++;
    try { fn(); } finally { quiet--; }
    (S.biz.chlog || []).concat(S.biz.chsec || []).forEach(function (e) { if (Lg.audMentions(e, name, pid)) Lg.audErase(e); });
    append(actor(), new Date().toISOString(), { entityType: 'people', entityId: pid || K.id('x'), field: '*', previousValue: null, newValue: null, label: '' }, { erased: true, label: '(dane usunięte)' });
    rebase(); save();
  }

  /* ---- cofanie ---- */
  function entries() { return Lg.audOrder((S.biz.chlog || []).concat(S.biz.chsec || [])); }
  function current() {
    var d = snapshot(), who = [];
    PR().forEach(function (p) {
      (p.tasks || []).forEach(function (t) { who = who.concat(t.who || []); });
      (p.team || []).forEach(function (t) { if (t && t.n) who.push(t.n); });
    });
    d.taskWho = who;
    return d;
  }
  /* przed planem i zapisem bierzemy to, co już przyszło od innych osób, żeby konflikt liczyć na świeżych danych */
  function refresh() {
    try { if (window.bosLive) window.bosLive.apply(); } catch (e) { console.error(e); }
    rebase();
  }
  /* dni robocze (pn–pt) urlopu, tak jak liczy je formularz wniosku */
  function workDays(from, to) {
    var n = 0, x = new Date(from + 'T12:00:00'), end = new Date(to + 'T12:00:00');
    for (; x <= end; x.setDate(x.getDate() + 1)) if (x.getDay() % 6) n++;
    return n;
  }
  function applyOp(op) {
    var cfg = Lg.AUDIT[op.entityType];
    if (op.entityType === 'lp') {
      var m = S.biz.lp = S.biz.lp || {};
      if (op.kind === 'remove') delete m[op.entityId];
      else m[op.entityId] = op.kind === 'insert' ? op.value.progress : op.value;
      return;
    }
    var L = S.biz[op.entityType] = S.biz[op.entityType] || [];
    var i = -1;
    L.some(function (r, n) { if (r && String(r[cfg.key]) === op.entityId) { i = n; return true; } return false; });
    if (op.kind === 'remove') { if (i >= 0) L.splice(i, 1); return; }
    if (op.kind === 'insert') { L.splice(Math.min(op.index, L.length), 0, op.value); return; }
    var r = L[i];
    if (!r) return;
    if (op.value === null) delete r[op.field]; else r[op.field] = op.value;
    if (op.entityType === 'people') pn(r);
    if (op.entityType === 'lv' && (op.field === 'from' || op.field === 'to') && r.from && r.to) r.days = workDays(r.from, r.to);
  }
  function commit(plan) {
    var a = actor(), when = new Date().toISOString();
    plan.ops.forEach(applyOp);
    var all = (S.biz.chlog || []).concat(S.biz.chsec || []);
    plan.items.forEach(function (it) {
      var e = all.filter(function (x) { return x.changeId === it.entry.changeId; })[0];
      if (!e) return;
      if (!it.ok) { e.status = 'conflict'; e.conflictReason = it.reason; return; }
      e.status = 'reverted'; e.revertedAt = when; e.revertedBy = a.name;
      delete e.conflictReason;
      var c = { entityType: e.entityType, entityId: e.entityId, field: e.field, previousValue: e.newValue, newValue: e.previousValue, label: e.label };
      if (e.index !== undefined) c.index = e.index;
      append(a, when, c, { revertOf: e.changeId });
    });
    base = snapshot(); // te zmiany mają już swoje wpisy
    save();
  }
  /* przy podwójnej ochronie (dwie role, dwa PIN-y) powłoka prosi jeszcze raz o PIN lub hasło administratora */
  function confirmAdmin(done) {
    if (!(window.bosOnline && window.bosOnline.dual())) return done(true);
    var nonce = K.id('n');
    var on = function (e) {
      var d = e.data || {};
      if (e.source !== window.parent || e.origin !== location.origin || d.type !== 'bos-admin-confirmed' || d.nonce !== nonce) return;
      window.removeEventListener('message', on);
      done(d.ok === true);
    };
    window.addEventListener('message', on);
    window.parent.postMessage({ type: 'bos-confirm-admin', nonce: nonce }, location.origin);
  }

  /* ---- opis wpisu po polsku ---- */
  var TYPES = { people: 'Pracownik', pos: 'Stanowisko', lv: 'Urlop lub nieobecność', tm: 'Czas pracy', lp: 'Postęp szkolenia', ed: 'Dokument lub szkolenie', rc: 'Kandydat', ob: 'Wdrożenie pracownika' };
  var FIELDS = { n: 'Imię i nazwisko', name: 'Imię i nazwisko', role: 'Stanowisko', dept: 'Dział', acc: 'Uprawnienia w aplikacji', out: 'Strój awatara', email: 'E-mail', phone: 'Telefon', photo: 'Zdjęcie', eq: 'Ekwipunek', duty: 'Obowiązki', promo: 'Historia awansów', who: 'Pracownik', from: 'Od', to: 'Do', st: 'Status', note: 'Notatka', h: 'Godziny', cf: 'Potwierdzenie', title: 'Nazwa', stage: 'Etap', src: 'Źródło', contact: 'Kontakt', pos: 'Stanowisko', tasks: 'Zadania wdrożenia', start: 'Data startu', progress: 'Postęp (%)' };
  var BY_TYPE = { people: { exp: 'Doświadczenie (lata)' }, pos: { n: 'Nazwa', d: 'Obowiązki' }, tm: { d: 'Data', n: 'Opis' }, ed: { exp: 'Ważne do', type: 'Rodzaj' }, lv: { type: 'Rodzaj' }, rc: { d: 'Data dodania', h: 'Historia etapów' } };
  var fieldName = function (e) { return e.field === '*' ? '' : (BY_TYPE[e.entityType] || {})[e.field] || FIELDS[e.field] || e.field; };
  function short(s) { s = String(s); return s.length > 90 ? s.slice(0, 89) + '…' : s; }
  function item(v) {
    if (v === null || typeof v !== 'object') return String(v);
    if (v.t !== undefined) return v.t + ('done' in v ? (v.done ? ' (zrobione)' : ' (otwarte)') : '') + (v.f !== undefined ? ' (z: ' + v.f + ')' : '');
    if (v.n !== undefined) return v.n + (v.st ? ' (' + v.st + ')' : '');
    if (v.s !== undefined) return v.s + (v.d ? ' ' + K.date(v.d) : '');
    return Object.keys(v).map(function (k) { return v[k]; }).join(', ');
  }
  function show(e, v) {
    if (e.field === 'photo') return v ? 'zdjęcie' : '(brak)';
    if (v === null || v === undefined || v === '' || Array.isArray(v) && !v.length) return '(puste)';
    if (e.field === 'tasks' && Array.isArray(v)) return 'zrobione ' + v.filter(function (t) { return t.done; }).length + ' z ' + v.length;
    if (Array.isArray(v)) return short(v.map(item).join('; '));
    if (typeof v === 'object') return short(item(v));
    if (typeof v === 'boolean') return v ? 'tak' : 'nie';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return K.date(v);
    return short(v);
  }
  function who(e) {
    var n = e.label;
    if (e.entityType === 'lp') { var p = String(e.entityId).split('|'), per = PE().filter(function (x) { return x.id === p[0]; })[0], c = (S.biz.courses || []).filter(function (x) { return x.id === p[1]; })[0]; n = [per && per.n, c && (c.t || c.n)].filter(Boolean).join(', '); }
    return TYPES[e.entityType] + (n ? ': ' + n : '');
  }
  function when(t) { var d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString('pl-PL') + ', ' + d.toTimeString().slice(0, 5); }
  function change(e) {
    if (e.erased) return '<i>Treść usunięta na życzenie (RODO).</i>';
    if (e.field === '*') return e.previousValue === null ? 'Dodano wpis' : 'Usunięto wpis';
    return '<b>' + esc(fieldName(e)) + ':</b> ' + esc(show(e, e.previousValue)) + ' → ' + esc(show(e, e.newValue));
  }
  var STATUS = { applied: ['Aktywna', ''], reverted: ['Cofnięta', ''], conflict: ['Konflikt', 'bad'] };

  /* ---- okno historii ---- */
  var F = { who: '', from: '', to: '', type: '', st: '', q: '', limit: 60 }, picked = Object.create(null);
  function revertable(e) { return e.status !== 'reverted' && !e.erased; }
  function match(e) {
    if (F.who && e.actorUserId !== F.who) return false;
    if (F.type && e.entityType !== F.type) return false;
    if (F.st && e.status !== F.st) return false;
    var d = K.local(new Date(e.timestamp));
    if (F.from && d < F.from || F.to && d > F.to) return false;
    if (F.q) { var text = (who(e) + ' ' + fieldName(e) + ' ' + show(e, e.previousValue) + ' ' + show(e, e.newValue) + ' ' + e.actorName).toLowerCase(); if (text.indexOf(F.q.toLowerCase()) < 0) return false; }
    return true;
  }
  var found = function () { return entries().filter(match).reverse(); };

  function row(e) {
    var st = STATUS[e.status] || STATUS.applied, ok = revertable(e);
    return '<li class="bos-ch"><label class="bos-ch-c"><input type="checkbox" data-c="' + esc(e.changeId) + '"' + (picked[e.changeId] ? ' checked' : '') + (ok ? '' : ' disabled') + ' aria-label="Zaznacz zmianę: ' + esc(who(e) + ' ' + fieldName(e)) + '"></label><div class="bos-ch-b">' +
      '<div class="bos-ch-h"><span><b>' + esc(e.actorName) + '</b> · ' + when(e.timestamp) + '</span><span class="pill ' + st[1] + '">' + st[0] + '</span></div>' +
      '<div>' + esc(who(e)) + '</div><div class="bos-ch-v">' + (e.revertOf ? '<span class="pill">Cofnięcie zmiany</span> ' : '') + change(e) + '</div>' +
      (e.status === 'conflict' && e.conflictReason ? '<div class="bos-ch-w">' + esc(e.conflictReason) + '</div>' : '') +
      (e.status === 'reverted' && e.revertedBy ? '<small>Cofnął(-ęła): ' + esc(e.revertedBy) + ', ' + when(e.revertedAt) + '</small>' : '') +
      (ok ? '<div class="row"><button type="button" class="btn g sm" data-one="' + esc(e.changeId) + '">' + (e.status === 'conflict' ? 'Porównaj wartości' : 'Cofnij ten wpis') + '</button></div>' : '') +
      '</div></li>';
  }
  function list() {
    var L = found(), box = K.el('chList');
    if (!box) return;
    box.innerHTML = L.length ? '<ul class="bos-chs">' + L.slice(0, F.limit).map(row).join('') + '</ul>' + (L.length > F.limit ? '<button type="button" class="btn g sm" id="chMore">Pokaż więcej (' + (L.length - F.limit) + ')</button>' : '')
      : '<p class="bos-ch-n">' + (entries().length ? 'Żadna zmiana nie pasuje do filtrów.' : 'Nie ma jeszcze zapisanych zmian. Dziennik zapisuje zmiany od tej wersji aplikacji.') + '</p>';
    if (K.el('chMore')) K.el('chMore').onclick = function () { F.limit += 60; list(); };
    box.querySelectorAll('[data-c]').forEach(function (c) { c.onchange = function () { if (c.checked) picked[c.dataset.c] = 1; else delete picked[c.dataset.c]; count(); }; });
    box.querySelectorAll('[data-one]').forEach(function (b) { b.onclick = function () { preview([b.dataset.one]); }; });
    count();
  }
  function selected() { return entries().filter(function (e) { return picked[e.changeId] && revertable(e); }).map(function (e) { return e.changeId; }); }
  function count() {
    var n = selected().length, a = K.el('chUndo'), p = K.el('chPerson');
    if (a) { a.textContent = 'Cofnij zaznaczone (' + n + ')'; a.disabled = !n; }
    if (p) p.disabled = !(F.who && found().some(revertable));
  }
  function view() {
    if (!K.boss() || !ready()) return;
    var actors = {}, types = {};
    entries().forEach(function (e) { actors[e.actorUserId] = e.actorName + (e.actorRole && e.actorRole !== e.actorName ? ' (' + e.actorRole + ')' : ''); types[e.entityType] = TYPES[e.entityType]; });
    if (F.who && !actors[F.who]) actors[F.who] = F.whoName || 'Wybrana osoba';
    var opt = function (map, cur, all) { return '<option value="">' + all + '</option>' + Object.keys(map).map(function (k) { return '<option value="' + esc(k) + '"' + (cur === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); };
    open('<h3>Historia zmian w kadrach</h3><p class="bos-ch-n">Kto i kiedy zmienił dane pracowników. Zaznacz zmiany do cofnięcia. Przed zapisem zobaczysz podgląd.</p>' +
      '<div class="fg"><div><label for="chWho">Kto zmienił</label><select id="chWho">' + opt(actors, F.who, 'Wszyscy') + '</select></div>' +
      '<div><label for="chType">Czego dotyczy</label><select id="chType">' + opt(types, F.type, 'Wszystko') + '</select></div>' +
      '<div><label for="chFrom">Od dnia</label><input id="chFrom" type="date" value="' + F.from + '"></div>' +
      '<div><label for="chTo">Do dnia</label><input id="chTo" type="date" value="' + F.to + '"></div>' +
      '<div><label for="chSt">Stan</label><select id="chSt">' + opt({ applied: 'Aktywne', reverted: 'Cofnięte', conflict: 'Konflikty' }, F.st, 'Wszystkie') + '</select></div>' +
      '<div><label for="chQ">Szukaj</label><input id="chQ" type="search" value="' + esc(F.q) + '"></div></div>' +
      '<div class="row"><button type="button" class="btn g sm" id="chAll">Zaznacz widoczne</button><button type="button" class="btn g sm" id="chNone">Odznacz wszystkie</button></div>' +
      '<div id="chList"></div>' +
      '<div class="row bos-ch-act"><button type="button" class="btn" id="chUndo">Cofnij zaznaczone (0)</button><button type="button" class="btn g" id="chPerson">Cofnij działania tego pracownika</button><button type="button" class="btn g" id="chClose">Zamknij</button></div>');
    [['chWho', 'who'], ['chType', 'type'], ['chFrom', 'from'], ['chTo', 'to'], ['chSt', 'st'], ['chQ', 'q']].forEach(function (p) {
      K.el(p[0])[p[1] === 'q' ? 'oninput' : 'onchange'] = function () { F[p[1]] = this.value; F.limit = 60; picked = Object.create(null); list(); };
    });
    K.el('chAll').onclick = function () { found().slice(0, F.limit).filter(revertable).forEach(function (e) { picked[e.changeId] = 1; }); list(); };
    K.el('chNone').onclick = function () { picked = Object.create(null); list(); };
    K.el('chUndo').onclick = function () { preview(selected()); };
    K.el('chPerson').onclick = function () { preview(found().filter(revertable).map(function (e) { return e.changeId; })); };
    K.el('chClose').onclick = close;
    list();
  }

  function values(it) {
    var e = it.entry;
    if (e.field === '*') return '';
    return '<table class="tb bos-ch-t"><tr><th>Przed zmianą</th><th>Po tej zmianie</th><th>Teraz</th></tr><tr><td>' + esc(show(e, e.previousValue)) + '</td><td>' + esc(show(e, e.newValue)) + '</td><td>' + esc(show(e, it.current)) + '</td></tr></table>';
  }
  function preview(ids, note) {
    if (!ids.length) return;
    refresh();
    var plan = Lg.audPlan(current(), entries(), ids);
    var ok = plan.items.filter(function (i) { return i.ok; }), bad = plan.items.filter(function (i) { return !i.ok; });
    var line = function (it) {
      var e = it.entry;
      var back = e.field === '*' ? (e.previousValue === null ? 'Wpis zostanie usunięty (cofnięcie dodania).' : 'Wpis zostanie przywrócony.') :
        '<b>' + esc(fieldName(e)) + ':</b> teraz ' + esc(show(e, it.current)) + ' → wróci ' + esc(show(e, e.previousValue));
      return '<li class="bos-ch"><div class="bos-ch-b"><div>' + esc(who(e)) + '</div><div class="bos-ch-v">' + (it.ok ? back : change(e)) + '</div><small>' + esc(e.actorName) + ', ' + when(e.timestamp) + '</small>' +
        (it.ok ? '' : '<div class="bos-ch-w">' + esc(it.reason) + (it.by ? ' Zmienił(a): ' + esc(it.by.actorName) + ', ' + when(it.by.timestamp) + '.' : '') + '</div>' + values(it)) + '</div></li>';
    };
    open('<h3>Podgląd przed cofnięciem</h3>' + (note ? '<p class="bos-ch-w" role="status">' + note + '</p>' : '') +
      '<p class="bos-ch-n">Do cofnięcia: ' + ok.length + '. Konflikty: ' + bad.length + '. Pozostałe dane nie zmienią się.</p>' +
      (ok.length ? '<h4>Zostanie cofnięte</h4><ul class="bos-chs">' + ok.map(line).join('') + '</ul>' : '') +
      (bad.length ? '<h4>Konflikty, bez zmian</h4><p class="bos-ch-n">Te dane zmieniono później, dlatego nie zostaną nadpisane. Sprawdź je i w razie potrzeby popraw ręcznie w module Kadry.</p><ul class="bos-chs">' + bad.map(line).join('') + '</ul>' : '') +
      '<div class="row bos-ch-act"><button type="button" class="btn" id="chOk">' + (ok.length ? 'Zatwierdź cofnięcie (' + ok.length + ')' : 'Oznacz jako konflikt') + '</button><button type="button" class="btn g" id="chBack">Wróć</button></div>');
    K.el('chBack').onclick = view;
    var key = function (p) { return p.items.map(function (i) { return i.entry.changeId + (i.ok ? '+' : '-'); }).join(); };
    K.el('chOk').onclick = function () {
      var button = this; button.disabled = true;
      confirmAdmin(function (yes) {
        if (!yes || !K.boss()) { button.disabled = false; toast('Nie potwierdzono. Nic nie zostało zmienione.'); return; }
        refresh();
        var now = Lg.audPlan(current(), entries(), ids);
        if (key(now) !== key(plan)) { preview(ids, 'Dane zmieniły się w międzyczasie. Sprawdź podgląd jeszcze raz.'); return; }
        commit(now);
        var done = now.items.filter(function (i) { return i.ok; }).length, left = now.items.length - done;
        K.audit('Zmiana', 'Cofnięto zmiany w kadrach: ' + done + (left ? ', konflikty: ' + left : ''));
        picked = Object.create(null);
        close(); renderApp(); view();
        toast(done ? 'Cofnięto zmiany: ' + done + (left ? '. Konflikty: ' + left : '') : 'Oznaczono konflikty: ' + left);
      });
    };
  }

  function openHistory(opts) {
    if (!K.boss() || !ready()) return;
    refresh();
    F = { who: '', from: '', to: '', type: '', st: '', q: '', limit: 60 };
    picked = Object.create(null);
    if (opts && opts.person) {
      var p = opts.person, mine = 'msa:' + String(p.email || '').trim().toLowerCase();
      var L = entries(), by = L.filter(function (e) { return e.actorUserId === p.id; })[0] || (p.email && L.filter(function (e) { return e.actorUserId === mine; })[0]);
      F.who = by ? by.actorUserId : p.id; F.whoName = p.n;
      L.filter(function (e) { return e.actorUserId === F.who && revertable(e) && !e.revertOf; }).forEach(function (e) { picked[e.changeId] = 1; });
    }
    view();
  }

  /* ---- wejścia: menu „Administracja firmy”, moduł Kadry, karta pracownika ---- */
  function button(id, label, cls, onClick) {
    var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = cls; b.textContent = label; b.onclick = onClick; return b;
  }
  function closeAccountMenu() {
    var m = K.el('avm'), b = K.el('avb'), d = K.el('avbd');
    if (m) m.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); if (d) d.style.display = 'none';
  }
  K.watch(function () {
    if (!K.ready() || !K.boss() || S.pv) return;
    var at = K.el('bosRo') || K.el('acl');
    if (at && !K.el('bosHist')) at.parentNode.insertBefore(button('bosHist', 'Historia zmian i cofanie', 'nav', function () { closeAccountMenu(); openHistory(); }), at.nextSibling);
    var add = K.el('ea');
    if (add && S.panel === 'hr' && !K.el('bosHistHr')) add.parentNode.insertBefore(button('bosHistHr', 'Historia zmian', 'btn g sm', function () { openHistory(); }), add.nextSibling);
  });
  if (typeof pprof === 'function') {
    var profile = pprof;
    pprof = function (id) {
      profile.apply(this, arguments);
      var p = PE().filter(function (x) { return x.id === id; })[0], at = K.el('pe2');
      if (p && at && K.boss() && !K.el('bosUndoPerson')) at.parentNode.insertBefore(button('bosUndoPerson', 'Cofnij działania tego pracownika', 'btn g sm', function () { openHistory({ person: p }); }), at.nextSibling);
    };
  }

  var css = document.createElement('style');
  css.textContent = '.bos-chs{list-style:none;margin:10px 0;padding:0}.bos-ch{display:flex;gap:10px;border-top:1px solid var(--line);padding:10px 0}' +
    '.bos-ch-c{margin:0;flex:none;min-width:28px}.bos-ch-c input{width:22px;height:22px;margin:0}.bos-ch-b{flex:1;min-width:0;overflow-wrap:anywhere}' +
    '.bos-ch-h{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.bos-ch-b small,.bos-ch-n{color:var(--mut)}.bos-ch-b .row{margin:8px 0 0}' +
    '.bos-ch-w{color:var(--bad);margin:6px 0}.bos-ch-t{width:100%;table-layout:fixed}.bos-ch-t td,.bos-ch-t th{white-space:normal;overflow-wrap:anywhere;vertical-align:top}' +
    '.bos-ch-act{position:sticky;bottom:0;background:var(--sf);padding:10px 0;flex-wrap:wrap}';
  document.head.appendChild(css);

  window.bosChlog = { entries: function () { return ready() ? entries() : []; }, open: openHistory, erasePerson: erasePerson, rebase: rebase };
})();
