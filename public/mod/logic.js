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
    }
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
  function onlineRole(mode, person) {
    if (mode === 'admin') return person && ADMIN_ACC.indexOf(person.acc) >= 0 ? person.acc : 'Administrator';
    return (person && person.acc) || 'Pracownik';
  }

  return { onlineAccess: onlineAccess, onlineRole: onlineRole, personByEmail: personByEmail, r2: r2, parseMt940: parseMt940, interest: interest, remaining: remaining, measure: measure, csvCell: csvCell, invoiceCsv: invoiceCsv, migrate: migrate, check: check, SCHEMA: STEPS.length };
});
