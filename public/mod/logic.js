/* Czysta logika bez dostępu do DOM — testowana w src/test/logic.test.ts. Dostępna jako window.bosLogic. */
(function (root, factory) {
  var L = factory();
  if (typeof module === 'object' && module.exports) module.exports = L;
  else root.bosLogic = L;
})(typeof window !== 'undefined' ? window : this, function () {
  var r2 = function (n) { return Math.round((+n + Number.EPSILON) * 100) / 100; };
  var day = function (d) { return new Date(d + 'T12:00:00'); };

  /* MT940: :61: operacja, :86: opis (podpola ~20..~25 tytuł, ~32/~33 kontrahent) */
  function parseMt940(text) {
    var out = [], cur = null, lines = String(text).replace(/\r/g, '').split('\n');
    var flush = function () { if (cur) out.push(cur); cur = null; };
    lines.forEach(function (ln) {
      var m = /^:61:(\d{6})(?:\d{4})?(R?[CD])[A-Z]?(\d+,\d*)/.exec(ln);
      if (m) {
        flush();
        var y = +m[1].slice(0, 2), yy = (y > 70 ? 1900 : 2000) + y, amt = +m[3].replace(',', '.');
        if (m[2][m[2].length - 1] === 'D') amt = -amt;
        if (m[2][0] === 'R') amt = -amt;
        cur = { d: yy + '-' + m[1].slice(2, 4) + '-' + m[1].slice(4, 6), amt: r2(amt), title: '', party: '', raw: '' };
        return;
      }
      if (/^:86:/.test(ln)) { if (cur) cur.raw += ln.slice(4); return; }
      if (/^:/.test(ln)) return;
      if (cur && !/^-/.test(ln)) cur.raw += ln;
    });
    flush();
    out.forEach(function (t) {
      var f = {};
      String(t.raw).split(/[~?](?=\d\d)/).slice(1).forEach(function (x) { f[x.slice(0, 2)] = (f[x.slice(0, 2)] || '') + x.slice(2); });
      var title = ['20', '21', '22', '23', '24', '25'].map(function (k) { return f[k] || ''; }).join(' ').replace(/\s+/g, ' ').trim();
      t.title = title || String(t.raw).replace(/\s+/g, ' ').trim();
      t.party = ((f['32'] || '') + ' ' + (f['33'] || '')).trim();
      delete t.raw;
    });
    return out;
  }

  /* odsetki proste: kwota * stopa roczna * dni / 365 */
  function interest(amount, ratePct, from, to) {
    var days = Math.round((day(to) - day(from)) / 864e5);
    if (!(days > 0) || !(amount > 0)) return { days: Math.max(0, days || 0), sum: 0 };
    return { days: days, sum: r2(amount * ratePct / 100 * days / 365) };
  }

  /* kwota pozostała do zapłaty z uwzględnieniem wpłat częściowych */
  function remaining(inv) {
    var paid = (inv.part || []).reduce(function (a, x) { return a + (+x.amt || 0); }, 0);
    return Math.max(0, r2((+inv.gross || 0) - paid));
  }

  /* przedmiar/obmiar: procent realizacji i wartość wykonana */
  function measure(lines) {
    var plan = 0, done = 0;
    (lines || []).forEach(function (l) {
      var p = +l.price || 0; plan += p * (+l.qty || 0); done += p * Math.min(+l.done || 0, +l.qty || 0);
    });
    return { plan: r2(plan), done: r2(done), pct: plan > 0 ? Math.round(done / plan * 1000) / 10 : 0 };
  }

  /* CSV dla księgowej: separator średnik, przecinek dziesiętny, BOM robi wywołujący */
  function csvCell(v) { var s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function num(n) { return (Math.round((+n || 0) * 100) / 100).toFixed(2).replace('.', ','); }
  function invoiceCsv(list) {
    var head = ['Typ', 'Numer', 'Data wystawienia', 'Data sprzedaży', 'Termin', 'Kontrahent', 'NIP', 'Netto', 'VAT', 'Brutto', 'Status'];
    var rows = list.map(function (v) { return [v.type, v.id, v.issue, v.sale, v.due, v.party, v.nip, num(v.net), num(v.vat), num(v.gross), v.st]; });
    return [head].concat(rows).map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n');
  }

  /* migracje schematu danych firmy: każdy krok podnosi biz.ver o 1 i jest idempotentny */
  var STEPS = [
    function (b) { b.audit = b.audit || []; b.rev = b.rev || []; },
    function (b) { (b.inv || []).forEach(function (v) { if (v.part && !Array.isArray(v.part)) v.part = []; }); },
    function (b) { b.invNum = b.invNum || undefined; },
    /* Sprzedaż i CRM to od teraz dwa moduły: kto miał `crm` (uprawnienia roli, nadane osobie, wyłączone moduły), dostaje też `sal`, żeby nikt nie stracił dostępu; dalej ustawia się je osobno */
    function (b) {
      function add(l) { if (Array.isArray(l) && l.indexOf('crm') >= 0 && l.indexOf('sal') < 0) l.push('sal'); }
      [b.acl, b.grants].forEach(function (m) { if (m && typeof m === 'object') Object.keys(m).forEach(function (k) { add(m[k]); }); });
      add(b.modOff);
    },
    /* dziennik zmian w kadrach: `chlog` (dane otwarte) i `chsec` (dane poufne, osobny folder). Starsza aplikacja nie wie, że `chsec` jest poufne, stąd nowa wersja danych */
    function (b) { b.chlog = b.chlog || []; },
    /* rachunki (`bacc`) i windykacja (`dun`) przeszły do folderu poufnego; starsza aplikacja wpisałaby je z powrotem do danych otwartych, stąd nowa wersja danych */
    function () {}
  ];
  function migrate(biz) {
    if (!biz || typeof biz !== 'object') return biz;
    var v = +biz.ver || 0;
    for (; v < STEPS.length; v++) STEPS[v](biz);
    /* dane z NOWSZEJ aplikacji zachowują swoją wersję: stara aplikacja nie może jej obniżyć, bo nowsza uznałaby je za nieprzemigrowane */
    biz.ver = Math.max(+biz.ver || 0, STEPS.length);
    return biz;
  }
  /* ok = ta sama wersja, older = dane starsze (zostaną przemigrowane), newer = dane z nowszej aplikacji: nie zmieniać, nie nadpisywać */
  function check(biz) {
    var ver = biz && typeof biz === 'object' ? +biz.ver || 0 : 0;
    return { status: ver > STEPS.length ? 'newer' : ver < STEPS.length ? 'older' : 'ok', ver: ver, app: STEPS.length };
  }

  /* ---- dziennik zmian (kadry) i selektywne cofanie ----
     Wpis = jedno pole jednego rekordu: { id, changeId, actorUserId, actorName, actorRole, timestamp, entityType, entityId,
     field, previousValue, newValue, status: 'applied' | 'reverted' | 'conflict', label }. field '*' = cały rekord
     (dodanie: previousValue null, usunięcie: newValue null). Cofnięcie dopisuje nowy wpis (revertOf), historii nie kasuje. */
  var AUDIT = {
    /* `pres` (status dostępności) i `inv` (ślad wysłanego zaproszenia) to nie są zmiany w kadrach */
    people: { key: 'id', name: 'n', skip: ['pres', 'inv'] },
    pos: { key: 'n', name: 'n' },
    /* `days` wynika z dat; `groups` = pola, których późniejsza zmiana przez INNĄ osobę blokuje cofnięcie pozostałych */
    lv: { key: 'id', name: 'who', skip: ['days'], groups: [['who', 'from', 'to', 'type', 'st']] },
    tm: { key: 'id', name: 'who', groups: [['who', 'd', 'h', 'cf']] },
    lp: { key: 'id', name: 'id' },
    ed: { key: 'id', name: 'who', secret: true, groups: [['who', 'type', 'title', 'exp']] },
    rc: { key: 'id', name: 'name', secret: true, erase: true, groups: [['stage', 'h']] },
    ob: { key: 'id', name: 'name', secret: true, groups: [['name', 'pos', 'start', 'tasks']] }
  };
  var copy = function (v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); };
  function blank(v) { return v === undefined || v === null || v === '' || Array.isArray(v) && !v.length; }
  function canon(v) {
    if (blank(v)) return '';
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (typeof v === 'object') return '{' + Object.keys(v).sort().filter(function (k) { return !blank(v[k]); }).map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  var same = function (a, b) { return canon(a) === canon(b); };
  /* pola techniczne (`_…`) i pomijane przy porównaniach, także całych rekordów */
  function ignored(type, k) { return k.charAt(0) === '_' || ((AUDIT[type] || {}).skip || []).indexOf(k) >= 0; }
  function bare(type, r) {
    var o = {};
    Object.keys(r || {}).forEach(function (k) { if (!ignored(type, k)) o[k] = r[k]; });
    return o;
  }

  /* kopia śledzonych list firmy; null = listy jeszcze nie ma. `lp` to w danych mapa „osoba|kurs” → procent */
  /* `prev` = poprzednia kopia: niezmieniona lista jest przejmowana bez parsowania i bez porównywania (zapis jest częsty, a czas pracy bywa długi) */
  var SOURCE = new WeakMap(); // kopia listy → jej zapis JSON
  function audSnap(biz, prev) {
    var out = {};
    Object.keys(AUDIT).forEach(function (t) {
      var v = biz ? biz[t] : undefined;
      if (t === 'lp' ? !v : !Array.isArray(v)) { out[t] = null; return; }
      var s = JSON.stringify(v), old = prev && prev[t];
      if (old && SOURCE.get(old) === s) { out[t] = old; return; }
      var c = JSON.parse(s);
      if (t === 'lp') c = Object.keys(c).map(function (k) { return { id: k, progress: c[k] }; });
      SOURCE.set(c, s);
      out[t] = c;
    });
    return out;
  }
  function byKey(list, key) {
    var m = Object.create(null);
    (list || []).forEach(function (r, i) { if (r && !blank(r[key])) m[r[key]] = { r: r, i: i }; });
    return m;
  }
  /* różnice między dwiema kopiami z audSnap: lista zmian bez danych o autorze */
  function audDiff(before, after) {
    var out = [];
    Object.keys(AUDIT).forEach(function (t) {
      if (before && after && before[t] && before[t] === after[t]) return;
      var cfg = AUDIT[t], a = byKey(before && before[t], cfg.key), b = byKey(after && after[t], cfg.key);
      var add = function (id, field, prev, next, label, index) {
        var c = { entityType: t, entityId: String(id), field: field, previousValue: prev === undefined ? null : prev, newValue: next === undefined ? null : next, label: String(label || '') };
        if (index !== undefined) c.index = index;
        out.push(c);
      };
      Object.keys(b).forEach(function (id) {
        var n = b[id].r, o = a[id] && a[id].r;
        if (!o) { add(id, '*', null, copy(n), n[cfg.name], b[id].i); return; }
        if (JSON.stringify(o) === JSON.stringify(n)) return;
        var keys = Object.keys(o).concat(Object.keys(n).filter(function (k) { return !(k in o); }));
        keys.forEach(function (k) {
          if (k === cfg.key || ignored(t, k) || same(o[k], n[k])) return;
          add(id, k, copy(o[k]), copy(n[k]), n[cfg.name]);
        });
      });
      Object.keys(a).forEach(function (id) { if (!b[id]) add(id, '*', copy(a[id].r), null, a[id].r[cfg.name], a[id].i); });
    });
    return out;
  }

  /* wpisy innych list, które wskazują na tę osobę: cofnięcie jej dodania albo zmiany nazwiska zostawiłoby je bez właściciela */
  function references(data, name, id) {
    var hit = [];
    var has = function (t, f) { return (data[t] || []).some(function (r) { return r && r[f] === name; }); };
    if (name) {
      if (has('lv', 'who')) hit.push('urlopy');
      if (has('tm', 'who')) hit.push('czas pracy');
      if (has('ed', 'who')) hit.push('dokumenty');
      if (has('ob', 'name')) hit.push('wdrożenie');
      if ((data.taskWho || []).indexOf(name) >= 0) hit.push('zadania w projektach');
    }
    if (id && (data.lp || []).some(function (r) { return String(r.id).indexOf(id + '|') === 0; })) hit.push('szkolenia');
    return hit;
  }
  function related(type, a, b) {
    return ((AUDIT[type] || {}).groups || []).some(function (g) { return g.indexOf(a) >= 0 && g.indexOf(b) >= 0; });
  }
  /* kolejność chronologiczna; przy tej samej chwili decyduje kolejność dopisania */
  function audOrder(log) {
    return (log || []).map(function (e, i) { return { e: e, i: i }; })
      .sort(function (x, y) { return String(x.e.timestamp).localeCompare(String(y.e.timestamp)) || x.i - y.i; })
      .map(function (x) { return x.e; });
  }

  /* Plan cofnięcia wybranych wpisów. `data` = audSnap(firma) + taskWho. Nic nie zmienia; zwraca:
     items  – dla każdego wybranego wpisu { entry, ok, reason, current } (od najnowszego),
     ops    – operacje do wykonania na danych: { entityType, entityId, kind: 'set'|'remove'|'insert', field, value, index }. */
  function audPlan(data, log, ids) {
    var order = audOrder(log), pos = Object.create(null), want = Object.create(null), done = Object.create(null);
    order.forEach(function (e, i) { pos[e.changeId] = i; });
    (ids || []).forEach(function (i) { want[i] = 1; });
    var work = copy(data) || {}, items = [], ops = [];
    order.filter(function (e) { return want[e.changeId] && e.status !== 'reverted'; }).reverse().forEach(function (e) {
      var cfg = AUDIT[e.entityType], at = pos[e.changeId];
      var list = work[e.entityType] || (work[e.entityType] = []);
      var idx = -1;
      if (cfg) list.some(function (r, i) { if (r && String(r[cfg.key]) === e.entityId) { idx = i; return true; } return false; });
      var rec = idx >= 0 ? list[idx] : null;
      var current = e.field === '*' ? rec : rec ? rec[e.field] : undefined;
      var fail = function (reason, by) { items.push({ entry: e, ok: false, reason: reason, by: by || null, current: current === undefined ? null : copy(current) }); };
      if (!cfg) return fail('Tego rodzaju wpisu nie można cofnąć.');
      if (e.erased) return fail('Dane z tego wpisu zostały trwale usunięte.');
      var later = order.slice(at + 1).filter(function (x) {
        if (x.entityType !== e.entityType || x.entityId !== e.entityId || x.status === 'reverted' || done[x.changeId]) return false;
        if (x.revertOf && pos[x.revertOf] > at) return false; /* cofnięcie późniejszej zmiany: razem z nią nic nie zmienia */
        if (e.field === '*' || x.field === '*' || x.field === e.field) return true;
        return x.actorUserId !== e.actorUserId && related(e.entityType, e.field, x.field);
      });
      if (later.length) {
        var x = later[later.length - 1];
        return fail(x.field === e.field ? 'To pole zmieniono później.' : x.field === '*' ? 'Ten wpis usunięto albo dodano ponownie później.' : e.field === '*' ? 'Ten wpis zmieniono później.' : 'Powiązane pole zmieniono później.', x);
      }
      if (e.field === '*' && e.previousValue === null) { /* cofnięcie dodania */
        if (!rec) return fail('Ten wpis został już usunięty.');
        if (!same(bare(e.entityType, rec), bare(e.entityType, e.newValue))) return fail('Ten wpis zmienił się od tamtej pory.');
        if (e.entityType === 'people') { var h = references(work, rec.n, rec.id); if (h.length) return fail('Ta osoba ma już powiązane wpisy: ' + h.join(', ') + '.'); }
        list.splice(idx, 1);
        ops.push({ entityType: e.entityType, entityId: e.entityId, kind: 'remove' });
      } else if (e.field === '*') { /* cofnięcie usunięcia */
        if (rec) return fail('Wpis o tym identyfikatorze już istnieje.');
        if (e.entityType === 'people' && list.some(function (p) { return p && p.n === e.previousValue.n; })) return fail('Osoba o tym imieniu i nazwisku została dodana ponownie.');
        var where = Math.min(e.index === undefined ? list.length : e.index, list.length);
        list.splice(where, 0, copy(e.previousValue));
        ops.push({ entityType: e.entityType, entityId: e.entityId, kind: 'insert', value: copy(e.previousValue), index: where });
      } else {
        if (!rec) return fail('Ten wpis został usunięty.');
        if (!same(current, e.newValue)) return fail(same(current, e.previousValue) ? 'Wartość jest już taka jak przed tą zmianą.' : 'Wartość zmieniła się od tamtej pory.');
        if (e.entityType === 'people' && e.field === 'n' && references(work, e.newValue).length) return fail('Nowe imię i nazwisko jest już użyte w innych wpisach (' + references(work, e.newValue).join(', ') + ').');
        if (e.previousValue === null) delete rec[e.field]; else rec[e.field] = copy(e.previousValue);
        ops.push({ entityType: e.entityType, entityId: e.entityId, kind: 'set', field: e.field, value: copy(e.previousValue) });
      }
      done[e.changeId] = 1;
      items.push({ entry: e, ok: true, reason: '', by: null, current: current === undefined ? null : copy(current) });
    });
    return { items: items, ops: ops };
  }

  /* trwałe usunięcie danych z dziennika (RODO, usunięcie kandydata): zostaje ślad, kto i kiedy, bez treści */
  function audErase(e) {
    e.previousValue = null; e.newValue = null; e.label = '(dane usunięte)'; e.erased = true; delete e.index;
    return e;
  }
  function audMentions(e, name, id) {
    if (e.entityType === 'people' && id && e.entityId === id) return true;
    if (!name) return false;
    if (e.label === name) return true;
    return [e.previousValue, e.newValue].some(function (v) { return v === name || v && typeof v === 'object' && (v.who === name || v.name === name || v.n === name); });
  }

  /* Dostęp online: kim jest osoba zalogowana w Microsoft w otwartej firmie. Tożsamość to e-mail (login), a rola wynika z Zespołu,
     więc nie ma osobnego „konta aplikacji”:
     - osoba z uprawnieniami Administrator lub Prezes ma jedną rolę, „admin”;
     - właściciel organizacji (albo własnej firmy) bez osoby w Zespole też ma jedną rolę, „admin”;
     - właściciel, który ma w Zespole osobę z niższymi uprawnieniami (pracownik + administrator), ma DWIE role: „admin” i „user”
       (każda ma własny PIN lub hasło odblokowujące, patrz src/lib/appLock.ts);
     - członek firmy ma jedną rolę, „user” (osoba z Zespołu; gdy jej nie ma, aplikacja dopisze ją jako Pracownika). */
  var ADMIN_ACC = ['Administrator', 'Prezes'];
  function personByEmail(people, email) {
    var e = String(email || '').trim().toLowerCase();
    if (!e || !Array.isArray(people)) return null;
    for (var i = 0; i < people.length; i++) if (people[i] && String(people[i].email || '').trim().toLowerCase() === e) return people[i];
    return null;
  }
  function onlineAccess(email, owner, people) {
    var person = personByEmail(people, email);
    var adminPerson = !!person && ADMIN_ACC.indexOf(person.acc) >= 0;
    var modes = adminPerson ? ['admin'] : owner ? (person ? ['admin', 'user'] : ['admin']) : ['user'];
    return { person: person, modes: modes, dual: modes.length > 1 };
  }
  /* rola w aplikacji (klucz w uprawnieniach) dla wybranego trybu */
  /* Numer KSeF w płatnościach (art. 108g ustawy o VAT): obowiązkowy dla przelewów od 1.01.2027.
     Budowa wg dokumentacji MF: NIP-RRRRMMDD-12 znaków HEX-suma CRC-8, razem 35 znaków. */
  var KSEF_PAY_FROM = '2027-01-01';
  /* Jedno wyliczenie kosztu poniesionego projektu: praca (podaje wywołujący), wpisy kosztowe (p.cx),
     wydatki z zakładki Finanse (p.pwEx) i zapłacone kwoty podwykonawców. phase: tylko wydatki tej fazy. */
  function actualCost(p, lab, phase) {
    var add = function (L, f) { return (L || []).reduce(function (s, x) { return s + (+f(x) || 0); }, 0); };
    var amt = function (x) { return x.a; };
    var ex = add((p.pwEx || []).filter(function (x) { return !phase || x.ph === phase; }), amt);
    var cx = phase ? 0 : add((p.cx || []).filter(function (x) { return x.k === 'Poniesiony'; }), function (x) { return x.amt; });
    var subs = (p.pwB && p.pwB.sub) || [];
    var sub = phase ? 0 : subs.length ? add(subs, function (u) { return add(u.pay, amt); }) : add(p.b_sub, function (u) { return u.pd; });
    var work = +lab || 0;
    return { lab: work, cx: cx, ex: ex, sub: sub, total: r2(work + cx + ex + sub) };
  }
  function ksefNo(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toUpperCase(); }
  function ksefOk(s) {
    var n = ksefNo(s); if (!/^\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2}$/.test(n)) return false;
    var c = 0; for (var i = 0; i < 32; i++) { c ^= n.charCodeAt(i); for (var b = 0; b < 8; b++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xFF : (c << 1) & 0xFF; }
    return ('0' + c.toString(16)).slice(-2).toUpperCase() === n.slice(-2);
  }
  /* Tytuł przelewu za fakturę zakupową; date = dzień przelewu (RRRR-MM-DD).
     W podzielonej płatności (MPP) numer KSeF zastępuje numer faktury w polu /INV/ dopiero od 1.01.2027. */
  function payTitle(v, date) {
    var id = String(v.id || '').trim(), k = ksefNo(v.ksef);
    if (/^(tak|mpp|true|1)/i.test(String(v.mpp || ''))) {
      var byK = !!k && String(date || '') >= KSEF_PAY_FROM, note = byK && ('Faktura ' + id).length <= 33 ? 'Faktura ' + id : 'Zapłata za fakturę';
      var pre = '/VAT/' + num(v.vat) + '/IDC/' + String(v.nip || '').replace(/\D/g, '') + '/INV/' + (byK ? k : id), full = pre + '/TXT/' + note;
      return full.length <= 140 ? full : pre;
    }
    return k ? k + ' Faktura ' + id : 'Faktura ' + id;
  }

  function onlineRole(mode, person) {
    if (mode === 'admin') return person && ADMIN_ACC.indexOf(person.acc) >= 0 ? person.acc : 'Administrator';
    return (person && person.acc) || 'Pracownik';
  }

  return { AUDIT: AUDIT, audSnap: audSnap, audDiff: audDiff, audPlan: audPlan, audOrder: audOrder, audSame: same, audErase: audErase, audMentions: audMentions, onlineAccess: onlineAccess, onlineRole: onlineRole, personByEmail: personByEmail, actualCost: actualCost, r2: r2, KSEF_PAY_FROM: KSEF_PAY_FROM, ksefNo: ksefNo, ksefOk: ksefOk, payTitle: payTitle, parseMt940: parseMt940, interest: interest, remaining: remaining, measure: measure, csvCell: csvCell, invoiceCsv: invoiceCsv, migrate: migrate, check: check, SCHEMA: STEPS.length };
});
