/* Biuro: KSeF, rozliczenie wg postępu, kody QR sprzętu, RODO. */
(function () {
  var K = window.bosK;

  /* ---- KSeF i faktury częściowe ---- */
  K.watch(function () {
    if (!K.ready()) return;
    var v = K.el('view');
    if (S.panel === 'inv' && !K.el('bosKs')) v.insertAdjacentHTML('afterbegin', '<div class="bos-note" id="bosKs"><b>KSeF:</b> ' + (window.bosKsef && window.bosKsef.required() ? 'faktury dla firm wystawia się w KSeF.' : 'od 1 stycznia 2027 r. faktury dla firm wystawia się w KSeF, także w najmniejszych firmach.') + ' Faktury KSeF oznaczasz przyciskiem „Wystaw fakturę KSeF”. Bezpośrednia wysyłka do KSeF nie jest jeszcze dostępna. Wystaw fakturę w programie z KSeF lub u księgowej, a potem wpisz jej numer w oknie faktury.</div>');
    var add = K.el('pwi+');
    if (add && !K.el('bosTr')) {
      add.parentElement.insertAdjacentHTML('beforeend', '<button type="button" class="btn g sm" id="bosTr">Transza wg postępu</button>');
      K.el('bosTr').onclick = tranche;
    }
  });
  async function tranche() {
    var p = PR()[PV.p]; if (!p || !p.pwB) return;
    var b = p.pwB, sum = function (L, f) { return (L || []).reduce(function (s, x) { return s + (+f(x) || 0); }, 0); };
    var contract = (+p.rev || 0) + sum((b.anx || []).filter(function (a) { return a.st === 'Zaakceptowany' && !a.s; }), function (a) { return a.a; });
    var plan = sum(b.kos, function (k) { return k.q * k.c; }), done = sum(b.kos, function (k) { return k.qd * k.c; });
    var prog = plan ? Math.min(100, Math.round(done / plan * 100)) : pprog(p);
    var billed = sum(b.inv, function (x) { return x.a; }), amount = Math.round(contract * prog / 100 - billed);
    if (!contract) { toast('Najpierw wpisz wartość umowy'); return; }
    if (amount <= 0) { toast('Przy postępie ' + prog + '% nie ma nic więcej do rozliczenia (etapy: ' + K.zl(billed) + ')'); return; }
    if (!await window.bosAsk('Postęp ' + prog + '% (' + (plan ? 'z kosztorysu' : 'z zadań') + '). Umowa ' + K.zl(contract) + ', w etapach już ' + K.zl(billed) + '.\n\nDodać etap „Rozliczenie wg postępu” na ' + K.zl(amount) + '? Kaucję i VAT sprawdź przed wystawieniem faktury.')) return;
    b.inv.push({ id: K.id('i'), n: 'Rozliczenie wg postępu ' + prog + '%', a: amount, d: K.add(TODAY, 14), st: 'Planowana', ph: '' });
    save(); projects(); toast('Dodano etap płatności');
  }

  /* ---- sprzęt: kto ma i kody QR ---- */
  var EQ = function () { return S.biz.eq || []; };
  function hand(id) {
    var e = EQ().filter(function (x) { return x.id === id; })[0] || EQ()[0];
    if (!e) { toast('Najpierw dodaj sprzęt'); return; }
    var opt = function (L, cur, none) { return '<option value="">' + none + '</option>' + L.map(function (n) { return '<option' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join(''); };
    var m = me();
    open('<h3>Przekaż sprzęt</h3><label for="beI">Sprzęt</label><select id="beI">' + EQ().map(function (x) { return '<option value="' + esc(x.id) + '"' + (x === e ? ' selected' : '') + '>' + esc(x.n) + (x.sn ? ' · ' + esc(x.sn) : '') + '</option>'; }).join('') + '</select><label for="beW">Kto ma</label><select id="beW">' + opt(PE().map(function (x) { return x.n; }), e.who || (m && m.n), 'Nikt (w magazynie)') + '</select><label for="beP">Na której budowie</label><select id="beP">' + opt(PR().map(function (x) { return x.name; }), e.prj, 'Bez projektu') + '</select>' +
      ((e.mv || []).length ? '<h3 class="sec">Ostatnie przekazania</h3>' + e.mv.slice(0, 5).map(function (h) { return '<div style="font-size:13px">' + K.date(h.d) + ' · ' + esc(h.who || 'magazyn') + (h.prj ? ' · ' + esc(h.prj) : '') + '</div>'; }).join('') : '') +
      '<div class="row" style="margin-top:14px"><button class="btn" id="beOk">Zapisz</button><button class="btn g" id="beX">Anuluj</button></div>');
    K.el('beI').onchange = function (x) { hand(x.target.value); };
    K.el('beX').onclick = close;
    K.el('beOk').onclick = function () {
      e.who = K.el('beW').value; e.prj = K.el('beP').value;
      e.mv = [{ d: TODAY, who: e.who, prj: e.prj, by: m ? m.n : S.role }].concat(e.mv || []).slice(0, 30);
      save(); close(); renderApp(); toast('Zapisano: ' + e.n);
    };
  }
  function labels() {
    var base = window.parent.location.origin + window.parent.location.pathname.replace(/bos\.html$/, '');
    if (!EQ().length) { toast('Najpierw dodaj sprzęt'); return; }
    pd_print('<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Kody QR sprzętu</title><style>@page{size:A4;margin:12mm}body{font:12px Arial,sans-serif;margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8mm}div{border:1px dashed #888;padding:4mm;text-align:center;break-inside:avoid}b{display:block;font-size:13px}</style></head><body>' +
      EQ().map(function (e) { return '<div>' + bosQrSvg(base + '#sprzet=' + encodeURIComponent(e.id), 150) + '<b>' + esc(e.n) + '</b>' + esc(e.sn || '') + '<br>' + esc(S.biz.name || '') + '</div>'; }).join('') + '</body></html>');
  }
  /* adres ze zeskanowanego kodu */
  var wanted = null;
  function scanned() {
    try {
      var w = window.parent, m = /#sprzet=([^&]+)/.exec(w.location.hash);
      if (m) { w.sessionStorage.setItem('bosEq', decodeURIComponent(m[1])); w.history.replaceState(null, '', w.location.pathname + w.location.search); }
      wanted = w.sessionStorage.getItem('bosEq');
    } catch (e) {}
  }
  function openScanned() {
    scanned();
    if (!wanted || !K.ready() || !EQ().some(function (x) { return x.id === wanted; })) return;
    var id = wanted; wanted = null; window.parent.sessionStorage.removeItem('bosEq');
    hand(id);
  }
  setInterval(openScanned, 1500);
  K.watch(function () {
    var a = K.el('eqa');
    if (a && !K.el('bosQ')) {
      a.parentElement.insertAdjacentHTML('beforeend', '<button type="button" class="btn g" id="bosH">Przekaż sprzęt</button><button type="button" class="btn g" id="bosQ">Kody QR do druku</button>');
      K.el('bosH').onclick = function () { hand(); };
      K.el('bosQ').onclick = labels;
      var held = EQ().filter(function (e) { return e.who; });
      if (held.length) a.parentElement.insertAdjacentHTML('afterend', '<div class="bos-note"><b>U pracowników:</b> ' + held.map(function (e) { return esc(e.n) + ' — ' + esc(e.who); }).join(' · ') + '</div>');
    }
  });
  window.bosHand = hand;

  /* ---- RODO ---- */
  function clause() {
    var n = esc(S.biz.name || '…');
    pd_print('<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Informacja RODO</title><style>@page{size:A4;margin:18mm}body{font:13px/1.55 Arial,sans-serif}h1{font-size:18px}h2{font-size:14px;margin:14px 0 4px}</style></head><body><h1>Informacja o przetwarzaniu danych osobowych pracownika — WZÓR do uzupełnienia</h1><p><i>Wzór pomocniczy. Przed użyciem dostosuj go i skonsultuj z prawnikiem lub inspektorem ochrony danych.</i></p><h2>Administrator</h2><p>' + n + ', adres: …………………, kontakt w sprawach danych: …………………</p><h2>Cele i podstawy</h2><p>Zatrudnienie i obowiązki pracodawcy (art. 6 ust. 1 lit. b i c RODO, art. 22¹ Kodeksu pracy), badania i szkolenia BHP (art. 9 ust. 2 lit. b RODO), organizacja pracy i rozliczanie czasu pracy (art. 6 ust. 1 lit. c i f RODO).</p><h2>Zakres w aplikacji</h2><p>Imię i nazwisko, stanowisko, kontakt, czas pracy, urlopy, dokumenty i terminy kadrowe, zdjęcia z budowy.</p><h2>Odbiorcy</h2><p>Upoważnione osoby w firmie, biuro rachunkowe, dostawca usług chmurowych (Microsoft), ………………… Inne: …………………</p><h2>Okres przechowywania</h2><p>Zgodnie z przepisami o dokumentacji pracowniczej: ………………… Pozostałe dane: …………………</p><h2>Twoje prawa</h2><p>Dostęp, sprostowanie, usunięcie lub ograniczenie przetwarzania, sprzeciw, przenoszenie danych (w granicach przepisów) oraz skarga do Prezesa Urzędu Ochrony Danych Osobowych.</p><p style="margin-top:50px">Data i podpis pracownika: ……………………………</p></body></html>');
  }
  function rodo() {
    open('<h3>RODO i bezpieczeństwo</h3><div class="row"><button class="btn" id="brI">Wzór informacji dla pracownika</button></div><h3 class="sec">Usuń dane byłej osoby</h3><p style="font-size:13px;color:var(--mut)">Usuwa osobę z listy pracowników, jej dane kontaktowe, dokumenty kadrowe i wpisy rekrutacyjne. Godziny, urlopy, zadania i dziennik zostają — część dokumentacji pracodawca musi przechowywać. Ustal to z księgową przed usunięciem.</p><label for="brP">Osoba</label><select id="brP"><option value="">Wybierz</option>' + PE().map(function (p) { return p.n; }).concat((S.biz.rc || []).map(function (c) { return c.name; })).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).sort().map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</select><div class="row" style="margin-top:10px"><button class="btn g" id="brD" style="color:var(--bad)">Usuń dane tej osoby</button></div><h3 class="sec">Zalecenia</h3><ul style="font-size:14px"><li>Włącz weryfikację dwuetapową (MFA) na kontach Microsoft wszystkich osób.</li><li>Po odejściu pracownika odbierz mu dostęp do folderu firmy w OneDrive lub SharePoint.</li><li>Starsze wersje plików w OneDrive i kopie zapasowe nadal mogą zawierać usunięte dane.</li></ul><div class="row"><button class="btn g" id="brC">Zamknij</button></div>');
    K.el('brI').onclick = clause;
    K.el('brC').onclick = close;
    K.el('brD').onclick = function () {
      var n = K.el('brP').value; if (!n) { toast('Wybierz osobę'); return; }
      if (!confirm('Usunąć dane osoby „' + n + '”? Tej operacji nie można cofnąć bez kopii zapasowej.')) return;
      var remove = function () {
        var b = S.biz;
        b.people = PE().filter(function (p) { return p.n !== n; });
        if (b.ed) b.ed = b.ed.filter(function (x) { return x.who !== n; });
        if (b.rc) b.rc = b.rc.filter(function (x) { return x.name !== n; });
        PR().forEach(function (p) { if (p.team) p.team = p.team.filter(function (t) { return t.n !== n; }); });
      };
      /* usunięte dane nie mogą zostać w dzienniku zmian (mod/chlog.js) */
      if (window.bosChlog) window.bosChlog.erasePerson(n, remove); else { remove(); save(); }
      close(); renderApp(); toast('Dane usunięte');
    };
  }
  K.watch(function () {
    var a = K.el('acl');
    if (!K.ready() || !a || K.el('bosRo') || !K.boss() || S.pv) return;
    a.insertAdjacentHTML('afterend', '<button class="nav" id="bosRo">RODO i bezpieczeństwo</button>');
    K.el('bosRo').onclick = rodo;
  });
  window.bosRodo = rodo;
})();
