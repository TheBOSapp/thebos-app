/* Zgodność z prawem (Biznes › Legal, moduł ph_le1): lista kontrolna RODO, prawa pracy, BHP, KSeF/VAT i umów.
   To NIE jest porada prawna. Aplikacja nie zna Twojego stanu faktycznego: pokazuje, co warto sprawdzić, i zaznacza rzeczy,
   które widać w danych aplikacji (terminy badań i szkoleń, umowy kończące się, faktury sprzedaży bez NIP nabywcy).
   Dane: S.biz.lgc = { it: { <id punktu>: { st: 'ok'|'gap'|'na'|'' , who, rv (data przeglądu), nx (następny przegląd), n } } }.
   Nic nie jest wysyłane automatycznie. Alert na czerwonym znaczku: punkty „Do poprawy”, zaległe przeglądy i ostrzeżenia z danych. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;
  var ID = 'ph_le1';
  var AS_OF = '12.12.2026';
  var AREAS = ['RODO', 'Prawo pracy', 'BHP', 'KSeF i VAT', 'Umowy i dokumenty'];
  var ST = { '': 'Do sprawdzenia', ok: 'Zgodne', gap: 'Do poprawy', na: 'Nie dotyczy' };
  var F = { q: '', a: '', s: '' };
  var data = function () { var l = S.biz.lgc = S.biz.lgc || {}; l.it = l.it || {}; return l; };
  var rec = function (id) { return data().it[id] || {}; };
  var canEdit = function () { return !S.pv && ['Administrator', 'Prezes', 'HR', 'Dyrektor finansowy'].indexOf(S.role) >= 0; };
  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var days = function (d) { return d ? Math.round((new Date(d + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5) : null; };
  var fd = function (d) { return d ? d.split('-').reverse().join('.') : ''; };
  var audit = function (a, o) { K.audit('Zmiana', 'Zgodność z prawem: ' + a, o); };
  var GOV_AKTA = ['gov.pl: akta osobowe', 'https://www.gov.pl/web/rodzina/akta-osobowe'];
  var GOV_BHP = ['gov.pl: BHP, informacje dla pracodawcy', 'https://www.gov.pl/web/rodzina/informacje-dla-pracodawcy-BHP'];
  var GOV_KSEF = ['Ministerstwo Finansów: etapy wdrożenia KSeF', 'https://ksef.podatki.gov.pl/etapy-wdrozenia-ksef'];

  /* ───────── katalog punktów ─────────
     id, a (obszar), t (tytuł), q (co sprawdzić), b (podstawa; „do weryfikacji” = z pamięci, nie z oficjalnego źródła), s (źródło [nazwa, url]), auto (nazwa sprawdzenia) */
  var CAT = [
    { id: 'r1', a: 'RODO', t: 'Rejestr czynności przetwarzania', q: 'Czy masz spisane, jakie dane osobowe przetwarzasz, w jakim celu, na jakiej podstawie, komu je przekazujesz i jak długo je trzymasz?', b: 'Art. 30 RODO. Wyjątek dla firm do 250 osób jest wąski (nie obejmuje przetwarzania regularnego, np. danych pracowników). Do weryfikacji.' },
    { id: 'r2', a: 'RODO', t: 'Obowiązek informacyjny', q: 'Czy pracownicy, kandydaci, klienci i kontrahenci dostają informację o tym, kto przetwarza ich dane, po co i jakie mają prawa?', b: 'Art. 13 i 14 RODO. Do weryfikacji.' },
    { id: 'r3', a: 'RODO', t: 'Umowy powierzenia danych', q: 'Czy masz umowy z podmiotami, którym powierzasz dane (biuro rachunkowe, hosting, system kadrowy, dostawca poczty i chmury)?', b: 'Art. 28 RODO. Do weryfikacji.' },
    { id: 'r4', a: 'RODO', t: 'Procedura naruszenia ochrony danych', q: 'Czy wiesz, kto i jak ocenia incydent (zgubiony laptop, błędnie wysłany mail, włamanie), zgłasza go do UODO w ciągu 72 godzin, jeśli jest ryzyko, i zapisuje go w rejestrze naruszeń?', b: 'Art. 33 i 34 RODO (zgłoszenie do organu nadzorczego, zawiadomienie osób). Do weryfikacji.' },
    { id: 'r5', a: 'RODO', t: 'Zabezpieczenia techniczne i organizacyjne', q: 'Czy konta mają uwierzytelnianie wieloskładnikowe, uprawnienia są najmniejsze potrzebne, urządzenia są szyfrowane, a kopie zapasowe działają i były sprawdzone?', b: 'Art. 32 RODO. Do weryfikacji. Szczegóły techniczne aplikacji: docs/BEZPIECZENSTWO.md.' },
    { id: 'r6', a: 'RODO', t: 'Upoważnienia i szkolenia z ochrony danych', q: 'Czy osoby, które widzą dane osobowe, mają upoważnienie lub zakres obowiązków i zostały przeszkolone?', b: 'Art. 29 i 32 ust. 4 RODO. Do weryfikacji.' },

    { id: 'p1', a: 'Prawo pracy', t: 'Akta osobowe pracowników', q: 'Czy akta są prowadzone w częściach A–E, kompletne i przechowywane przez wymagany okres (dla zatrudnionych od 1 stycznia 2019: czas zatrudnienia plus 10 lat od końca roku kalendarzowego, w którym stosunek pracy się skończył)?', b: 'Kodeks pracy i rozporządzenie o dokumentacji pracowniczej (dane ze strony gov.pl). Dla zatrudnionych wcześniej okresy bywają inne: 10 lat albo 50 lat, zależnie od daty i raportu ZUS.', s: GOV_AKTA, auto: 'noContract' },
    { id: 'p2', a: 'Prawo pracy', t: 'Umowa o pracę na piśmie', q: 'Czy każdy pracownik ma umowę pisemną, a jeśli zaczął pracę bez niej, czy dostał pisemne potwierdzenie ustaleń najpóźniej w dniu rozpoczęcia pracy?', b: 'Kodeks pracy, art. 29 § 2. Do weryfikacji.' },
    { id: 'p3', a: 'Prawo pracy', t: 'Ewidencja czasu pracy', q: 'Czy ewidencja czasu pracy jest prowadzona dla każdego pracownika (godziny, nadgodziny, dyżury, dni wolne)?', b: 'Kodeks pracy, art. 149. Do weryfikacji. W aplikacji: Biznes › HR › Czas pracy.' },
    { id: 'p4', a: 'Prawo pracy', t: 'Urlopy i plan urlopów', q: 'Czy wnioski urlopowe są ewidencjonowane, a zaległy urlop jest planowany i udzielany w terminie?', b: 'Kodeks pracy, dział siódmy. Do weryfikacji. W aplikacji: Biznes › HR › Urlopy.' },
    { id: 'p5', a: 'Prawo pracy', t: 'Regulaminy pracy i wynagradzania', q: 'Czy firma ma regulamin pracy, jeśli zatrudnia co najmniej 50 osób (a regulamin wynagradzania, jeśli nie ma zakładowych układów)? Poniżej tego progu informacje o zasadach pracy mogą być w umowach lub obwieszczeniu.', b: 'Kodeks pracy, art. 104 i 77². Progi do weryfikacji w aktualnym brzmieniu.' },
    { id: 'p6', a: 'Prawo pracy', t: 'Zgłoszenia do ZUS i rozliczenia', q: 'Czy pracownicy i zleceniobiorcy są zgłaszani do ubezpieczeń w ustawowym terminie, a składki i deklaracje są rozliczane na czas?', b: 'Ustawa o systemie ubezpieczeń społecznych. Do weryfikacji z biurem rachunkowym.' },

    { id: 'b1', a: 'BHP', t: 'Ocena ryzyka zawodowego', q: 'Czy ocena ryzyka jest udokumentowana dla każdego stanowiska i aktualizowana po zmianach (nowa maszyna, nowa technologia, wypadek)?', b: 'Dane ze strony gov.pl dla pracodawcy: ocena ryzyka musi być udokumentowana i aktualizowana.', s: GOV_BHP },
    { id: 'b2', a: 'BHP', t: 'Szkolenia BHP wstępne i okresowe', q: 'Czy każdy pracownik przeszedł szkolenie wstępne przed dopuszczeniem do pracy i ma ważne szkolenie okresowe?', b: 'Dane ze strony gov.pl dla pracodawcy.', s: GOV_BHP, auto: 'bhpTraining' },
    { id: 'b3', a: 'BHP', t: 'Orzeczenia lekarskie', q: 'Czy nikt nie pracuje bez ważnego orzeczenia (badania wstępne, okresowe, kontrolne), a koszt badań pokrywa pracodawca?', b: 'Dane ze strony gov.pl dla pracodawcy.', s: GOV_BHP, auto: 'medical' },
    { id: 'b4', a: 'BHP', t: 'Środki ochrony indywidualnej i odzież robocza', q: 'Czy pracownicy dostają bezpłatnie środki ochrony i odzież, a wydania są zapisane? Zapisy może prowadzić moduł „Mój ekwipunek” i magazyn.', b: 'Dane ze strony gov.pl dla pracodawcy.', s: GOV_BHP },
    { id: 'b5', a: 'BHP', t: 'Pierwsza pomoc, ochrona przeciwpożarowa i ewakuacja', q: 'Czy wyznaczono i przeszkolono osoby do udzielania pierwszej pomocy, zwalczania pożaru i ewakuacji, a instrukcje i apteczki są na miejscu?', b: 'Dane ze strony gov.pl dla pracodawcy.', s: GOV_BHP },
    { id: 'b6', a: 'BHP', t: 'Służba BHP lub osoba wykonująca jej zadania', q: 'Czy zadania służby BHP wykonuje wymagana osoba? Strona gov.pl opisuje progi: powyżej 100 zatrudnionych służba, a w małych firmach pracodawca może zrobić to sam po szkoleniu (do 10 osób albo do 50 osób w firmach z najwyżej trzecią kategorią ryzyka).', b: 'Dane ze strony gov.pl dla pracodawcy. Przepis wykonawczy do weryfikacji.', s: GOV_BHP },
    { id: 'b7', a: 'BHP', t: 'Wypadki przy pracy i choroby zawodowe', q: 'Czy wiesz, jak zgłosić wypadek ciężki lub śmiertelny (do PIP i prokuratora), jak sporządzić protokół (przechowywany 10 lat) i zgłaszać choroby zawodowe?', b: 'Dane ze strony gov.pl dla pracodawcy.', s: GOV_BHP },

    { id: 'k1', a: 'KSeF i VAT', t: 'Obowiązek wystawiania faktur w KSeF', q: 'Czy wiesz, od kiedy Twoja firma musi wystawiać faktury w KSeF? Według strony Ministerstwa Finansów: od 1 lutego 2026 dla dużych firm, od 1 kwietnia 2026 dla pozostałych, a dla najmniejszych (sprzedaż fakturowana do 10 000 zł miesięcznie) od 1 stycznia 2027.', b: 'Źródło: oficjalna strona KSeF. Szczegóły o trybie awaryjnym i karach nie były w źródle: sprawdź z doradcą podatkowym.', s: GOV_KSEF, auto: 'ksef' },
    { id: 'k2', a: 'KSeF i VAT', t: 'Uprawnienia i dostęp do KSeF', q: 'Czy osoby w firmie i biuro rachunkowe mają nadane właściwe uprawnienia, a certyfikat lub token dostępu jest zabezpieczony i nie jest przechowywany w e-mailu?', b: 'Do weryfikacji w dokumentacji KSeF. Aplikacja nie wysyła faktur do KSeF automatycznie.' },
    { id: 'k3', a: 'KSeF i VAT', t: 'Dane nabywcy na fakturach sprzedaży', q: 'Czy faktury sprzedaży dla firm mają poprawny NIP i nazwę nabywcy? (Przy sprzedaży konsumentom NIP nie jest wymagany.)', b: 'Do weryfikacji w ustawie o VAT.', auto: 'saleNip' },
    { id: 'k4', a: 'KSeF i VAT', t: 'Przechowywanie faktur i ksiąg', q: 'Czy faktury i dokumenty księgowe są przechowywane przez wymagany okres i można je szybko wskazać na kontroli?', b: 'Zwykle 5 lat od końca roku podatkowego (ustawa o VAT i Ordynacja podatkowa). Do weryfikacji.' },
    { id: 'k5', a: 'KSeF i VAT', t: 'Mechanizm podzielonej płatności i biała lista', q: 'Czy sprawdzasz rachunek kontrahenta na białej liście i stosujesz MPP tam, gdzie to wymagane? Aplikacja pokazuje dane do przelewu z oznaczeniem MPP.', b: 'Do weryfikacji w ustawie o VAT.' },

    { id: 'u1', a: 'Umowy i dokumenty', t: 'Umowy z terminem końca', q: 'Czy wiesz, które umowy kończą się lub wymagają wypowiedzenia lub waloryzacji w najbliższym czasie?', b: 'Wynika z treści umów. Aplikacja czyta daty z modułu Umowy.', auto: 'contracts' },
    { id: 'u2', a: 'Umowy i dokumenty', t: 'Umowy z podwykonawcami i inwestorami', q: 'Czy umowy mają pisemną formę, określone terminy, kary i zasady odbiorów, a aneksy są podpisane przed zmianą zakresu?', b: 'Kodeks cywilny. Treść umów oceń z prawnikiem.' },
    { id: 'u3', a: 'Umowy i dokumenty', t: 'Kopie zapasowe i odtwarzanie danych', q: 'Czy dane aplikacji i dokumenty mają kopię poza urządzeniem (OneDrive firmy) i czy odtworzenie było kiedyś sprawdzone?', b: 'Dobra praktyka i art. 32 RODO. Do weryfikacji.' }
  ];

  /* ───────── sprawdzenia na danych aplikacji ───────── */
  function eds() {
    return (S.biz.ed || []).map(function (x) { return Array.isArray(x) ? { who: x[0], type: x[1], title: x[2], exp: x[3] } : x; }).filter(Boolean);
  }
  function expiry(re, label) {
    var over = 0, soon = 0, names = [];
    eds().forEach(function (x) {
      if (!x.exp || !re.test(norm((x.type || '') + ' ' + (x.title || '')))) return;
      var d = days(x.exp); if (d == null) return;
      if (d < 0) { over++; names.push(x.who); } else if (d <= 30) { soon++; names.push(x.who); }
    });
    if (!over && !soon) return { s: 'ok', t: 'W rejestrze dokumentów kadrowych: brak ' + label + ' po terminie lub w ciągu 30 dni.' };
    return { s: over ? 'bad' : 'warn', t: (over ? 'Po terminie: ' + over + '. ' : '') + (soon ? 'W ciągu 30 dni: ' + soon + '. ' : '') + (names.length ? 'Osoby: ' + names.slice(0, 5).map(esc2).join(', ') + (names.length > 5 ? ' i inne' : '') + '.' : '') };
  }
  var AUTO = {
    bhpTraining: function () { return expiry(/bhp|szkolen/, 'szkoleń'); },
    medical: function () { return expiry(/badan|lekar|orzecz/, 'badań'); },
    noContract: function () {
      var P = []; try { P = PP() || []; } catch (e) { }
      if (!P.length) return null;
      var has = {}; eds().forEach(function (x) { if (/umow/.test(norm(x.type))) has[x.who] = 1; });
      var miss = P.filter(function (p) { return p && p.n && !has[p.n]; });
      if (!miss.length) return { s: 'ok', t: 'Każda osoba z zespołu ma w rejestrze dokumentów kadrowych zapisaną umowę.' };
      return { s: 'info', t: 'Bez zapisanej umowy w rejestrze dokumentów kadrowych: ' + miss.length + ' (' + miss.slice(0, 4).map(function (p) { return esc2(p.n); }).join(', ') + (miss.length > 4 ? ' i inni' : '') + '). Możliwe, że umowa jest tylko w papierowych aktach.' };
    },
    saleNip: function () {
      var L = (S.biz.inv || []).filter(function (v) { return v.type === 'sprzedażowa' && !v.draft; });
      if (!L.length) return null;
      var bad = L.filter(function (v) { return String(v.nip || '').replace(/\D/g, '').length !== 10; });
      return bad.length ? { s: 'info', t: 'Faktury sprzedaży bez poprawnego 10-cyfrowego NIP nabywcy: ' + bad.length + ' z ' + L.length + '. Dla sprzedaży konsumentom to normalne.' } : { s: 'ok', t: 'Wszystkie faktury sprzedaży (' + L.length + ') mają 10-cyfrowy NIP nabywcy.' };
    },
    ksef: function () {
      var L = (S.biz.inv || []).filter(function (v) { return v.type === 'sprzedażowa' && !v.draft; });
      if (!L.length) return null;
      var n = L.filter(function (v) { return v.ksef; }).length;
      return { s: 'info', t: 'Faktury sprzedaży z numerem KSeF zapisanym w aplikacji: ' + n + ' z ' + L.length + '. Numer wpisujesz po wystawieniu faktury w systemie KSeF; aplikacja niczego tam nie wysyła.' };
    },
    contracts: function () {
      var L = (S.biz.contracts || []).filter(function (c) { return c && c.end && c.st !== 'Zakończona'; });
      var soon = L.filter(function (c) { var d = days(c.end); return d != null && d <= 30; });
      if (!L.length) return null;
      if (!soon.length) return { s: 'ok', t: 'Żadna z ' + L.length + ' umów z datą końca nie kończy się w ciągu 30 dni.' };
      var over = soon.filter(function (c) { return days(c.end) < 0; }).length;
      return { s: over ? 'bad' : 'warn', t: 'Umowy z końcem w ciągu 30 dni lub po terminie: ' + soon.length + ' (' + soon.slice(0, 3).map(function (c) { return esc2(c.t || c.party || 'umowa') + ' ' + fd(c.end); }).join('; ') + (soon.length > 3 ? ' i inne' : '') + ').' };
    }
  };
  function auto(it) { try { return it.auto && AUTO[it.auto] ? AUTO[it.auto]() : null; } catch (e) { return null; } }

  /* ───────── stan i liczniki ───────── */
  function reviewDue(id) { var r = rec(id); return !!(r.nx && days(r.nx) != null && days(r.nx) < 0); }
  function counts() {
    var c = { ok: 0, gap: 0, todo: 0, na: 0, due: 0, warn: 0 };
    CAT.forEach(function (it) {
      var r = rec(it.id), k = r.st || 'todo'; c[k] = (c[k] || 0) + 1;
      if (reviewDue(it.id)) c.due++;
      var a = auto(it); if (a && (a.s === 'bad' || a.s === 'warn')) c.warn++;
    });
    return c;
  }

  var css = document.createElement('style');
  css.textContent = '.lg-p{display:block;height:8px;border-radius:4px;background:var(--line);overflow:hidden}.lg-p i{display:block;height:100%;background:var(--ok)}' +
    '.lg-pr{margin:10px 0}.lg-pr b{display:block;margin-bottom:6px}.lg-bad{color:var(--bad)}' +
    '.lg-ar{border:1px solid var(--line);border-radius:16px;margin:8px 0;padding:0 12px}.lg-ar>summary{cursor:pointer;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:12px 0;min-height:44px;list-style:none}.lg-ar>summary::-webkit-details-marker{display:none}' +
    '.lg-ar>summary b::after{content:" ▾";color:var(--mut)}.lg-ar[open]>summary b::after{content:" ▴"}.lg-ar>summary small{color:var(--mut);text-align:right}.lg-ar>summary .lg-p{grid-column:1/-1}' +
    '.lg-n{margin:10px 0;padding:12px 14px;border:1px solid var(--line);border-radius:14px;font-size:13.5px;line-height:1.45;color:var(--mut)}' +
    '.lg-n b{color:var(--ink)}' +
    '.lg-g{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));margin:10px 0}' +
    '.lg-c{padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--card,var(--sf,#fff));min-width:0;display:flex;flex-direction:column;gap:6px}' +
    '.lg-h{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap}' +
    '.lg-a{font-size:12px;font-weight:600;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}' +
    '.lg-t{font-weight:600;overflow-wrap:anywhere}.lg-q{font-size:14px;line-height:1.45}' +
    '.lg-b{font-size:12.5px;color:var(--mut);line-height:1.4}' +
    '.lg-s{font-size:12.5px;font-weight:600;padding:2px 10px;border-radius:99px;border:1px solid currentColor;white-space:nowrap}' +
    '.lg-s.ok{color:var(--ok)}.lg-s.gap{color:var(--bad)}.lg-s.todo{color:var(--mut)}.lg-s.na{color:var(--mut)}' +
    '.lg-x{font-size:13px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);line-height:1.4}' +
    '.lg-x.bad{border-color:var(--bad);color:var(--bad)}.lg-x.warn{border-color:var(--warn)}.lg-x.ok{border-color:var(--ok)}' +
    '.lg-m{font-size:12.5px;color:var(--mut)}' +
    '.lg-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:6px}.lg-ac .btn{min-height:40px}@media(pointer:coarse){.lg-ac .btn{min-height:44px}}' +
    '.kpis.lg-k{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.lg-k .kpi{min-width:0}';
  document.head.appendChild(css);

  function rows() {
    var q = norm(F.q);
    return CAT.filter(function (it) {
      if (F.a && it.a !== F.a) return false;
      var r = rec(it.id);
      if (F.s && (r.st || 'todo') !== F.s) return false;
      if (!q) return true;
      return norm([it.t, it.q, it.b, it.a].join(' ')).indexOf(q) >= 0;
    });
  }

  /* kolejność: najpilniejsze na górze; obszary zwinięte, żeby nie pokazywać wszystkich kart naraz */
  var OPEN = {};
  function weight(it) {
    var r = rec(it.id), n = r.nx ? days(r.nx) : null;
    if (r.st === 'gap') return 0;
    if (n !== null && n < 0) return 1;
    return r.st === 'ok' ? 3 : r.st === 'na' ? 4 : 2;
  }
  function done(L) { return L.filter(function (it) { return !!rec(it.id).st; }).length; }
  function bar(n, all) { return '<span class="lg-p" role="img" aria-label="Ocenione ' + n + ' z ' + all + '"><i style="width:' + (all ? n / all * 100 : 0) + '%"></i></span>'; }
  function progress() { return '<div class="lg-pr"><b>Ocenione: ' + done(CAT) + ' z ' + CAT.length + '</b>' + bar(done(CAT), CAT.length) + '</div>'; }
  function groups(L) {
    var G = AREAS.map(function (a) {
      var l = L.filter(function (it) { return it.a === a; }).sort(function (x, y) { return weight(x) - weight(y); });
      return { a: a, l: l, w: l.length ? weight(l[0]) : 9 };
    }).filter(function (g) { return g.l.length; }).sort(function (x, y) { return x.w - y.w; });
    var filtered = F.q || F.a || F.s;
    return G.map(function (g, i) {
      var all = CAT.filter(function (it) { return it.a === g.a; }), gaps = all.filter(function (it) { return weight(it) < 2; }).length;
      var open = filtered ? true : OPEN[g.a] !== undefined ? OPEN[g.a] : i === 0;
      return '<details class="lg-ar" data-a="' + g.a + '"' + (open ? ' open' : '') + '><summary><b>' + g.a + '</b><small>' + done(all) + ' z ' + all.length + ' ocenionych' + (gaps ? ' · <span class="lg-bad">pilne: ' + gaps + '</span>' : '') + '</small>' + bar(done(all), all.length) + '</summary><div class="lg-g">' + g.l.map(card).join('') + '</div></details>';
    }).join('');
  }

  function view(v) {
    var c = counts(), L = rows(), ed = canEdit();
    v.innerHTML = '<div class="kpis lg-k"><div class="kpi"><span>Zgodne</span><b>' + c.ok + '</b></div><div class="kpi"><span>Do poprawy</span><b' + (c.gap ? ' style="color:var(--bad)"' : '') + '>' + c.gap + '</b></div><div class="kpi"><span>Do sprawdzenia</span><b>' + c.todo + '</b></div><div class="kpi"><span>Ostrzeżenia z danych</span><b' + (c.warn ? ' style="color:var(--warn)"' : '') + '>' + c.warn + '</b></div></div>' +
      '<div class="lg-n"><b>To lista kontrolna, a nie porada prawna.</b> Przepisy się zmieniają, a odwołania na kartach mogą być nieaktualne albo niepełne (stan źródeł: ' + AS_OF + '). Punkty oznaczone „Do weryfikacji” pochodzą z pamięci, a nie z oficjalnego tekstu. Przed decyzją sprawdź je z prawnikiem, doradcą podatkowym lub inspektorem ochrony danych.</div>' +
      '<div class="row" style="margin:12px 0;gap:8px;flex-wrap:wrap" data-keep><input id="lgQ" type="search" placeholder="Szukaj: temat, przepis…" aria-label="Szukaj w liście kontrolnej" value="' + esc2(F.q) + '" style="flex:1;min-width:200px">' +
      '<select id="lgA" aria-label="Obszar" style="max-width:190px"><option value="">Wszystkie obszary</option>' + AREAS.map(function (a) { return '<option' + (F.a === a ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>' +
      '<select id="lgS" aria-label="Status" style="max-width:170px"><option value="">Każdy status</option>' + ['todo', 'ok', 'gap', 'na'].map(function (k) { return '<option value="' + k + '"' + (F.s === k ? ' selected' : '') + '>' + ST[k === 'todo' ? '' : k] + '</option>'; }).join('') + '</select>' +
      '<button class="btn g" id="lgE">Eksport</button></div>' +
      progress() +
      (L.length ? groups(L) : '<div class="empty"><h3>Brak wyników</h3>Zmień szukaną frazę, obszar lub status.</div>');
    v.querySelectorAll('details.lg-ar').forEach(function (d) { d.ontoggle = function () { OPEN[d.dataset.a] = d.open; }; });
    var q = K.el('lgQ'); if (q) q.oninput = function () { F.q = q.value; var pos = q.selectionStart; view(v); var n = K.el('lgQ'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } };
    K.el('lgA').onchange = function () { F.a = K.el('lgA').value; view(v); };
    K.el('lgS').onchange = function () { F.s = K.el('lgS').value; view(v); };
    K.el('lgE').onclick = exportIt;
    v.querySelectorAll('[data-le]').forEach(function (b) { b.onclick = function () { edit(b.dataset.le); }; });
  }

  function card(it) {
    var r = rec(it.id), k = r.st || 'todo', a = auto(it), ed = canEdit();
    return '<div class="lg-c"><div class="lg-h"><span class="lg-a">' + esc2(it.a) + '</span><span class="lg-s ' + k + '">' + ST[k === 'todo' ? '' : k] + '</span></div>' +
      '<div class="lg-t">' + esc2(it.t) + '</div><div class="lg-q">' + esc2(it.q) + '</div>' +
      '<div class="lg-b">Podstawa: ' + esc2(it.b) + (it.s ? ' <a href="' + it.s[1] + '" target="_blank" rel="noopener noreferrer">' + esc2(it.s[0]) + '</a>' : '') + '</div>' +
      (a ? '<div class="lg-x ' + (a.s === 'info' ? '' : a.s) + '">Z danych aplikacji: ' + a.t + '</div>' : '') +
      ((r.who || r.rv || r.nx || r.n) ? '<div class="lg-m">' + (r.rv ? 'Przegląd: ' + fd(r.rv) : '') + (r.who ? (r.rv ? ' · ' : '') + 'Odpowiada: ' + esc2(r.who) : '') + (r.nx ? ((r.rv || r.who) ? ' · ' : '') + 'Następny: ' + fd(r.nx) + (reviewDue(it.id) ? ' (zaległy)' : '') : '') + (r.n ? '<br>' + esc2(r.n) : '') + '</div>' : '') +
      '<div class="lg-ac">' + (ed ? '<button class="btn g sm" data-le="' + it.id + '">Oceń i opisz</button>' : '') + '</div></div>';
  }

  function edit(id) {
    var it = CAT.filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var r = rec(id);
    open('<h3>' + esc2(it.t) + '</h3><div data-keep><p class="lg-q">' + esc2(it.q) + '</p>' +
      '<div class="fg"><div><label for="lgSt">Ocena</label><select id="lgSt">' + [['', 'Do sprawdzenia'], ['ok', 'Zgodne'], ['gap', 'Do poprawy'], ['na', 'Nie dotyczy']].map(function (o) { return '<option value="' + o[0] + '"' + ((r.st || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="lgW">Kto odpowiada</label><input id="lgW" value="' + esc2(r.who || '') + '" placeholder="np. HR, księgowość, inspektor"></div></div>' +
      '<div class="fg"><div><label for="lgN1">Następny przegląd</label><input id="lgN1" type="date" value="' + esc2(r.nx || '') + '"></div></div>' +
      '<label for="lgNt">Notatka (gdzie jest dokument, co zrobić)</label><textarea id="lgNt" rows="3" maxlength="600">' + esc2(r.n || '') + '</textarea></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="lgOk">Zapisz</button><button class="btn g" id="lgX">Anuluj</button></div>');
    K.el('lgX').onclick = close;
    K.el('lgOk').onclick = function () {
      var st = K.el('lgSt').value, n = {
        st: st, who: K.el('lgW').value.trim(), nx: K.el('lgN1').value, n: K.el('lgNt').value.trim(),
        rv: st ? TODAY : ''
      };
      data().it[id] = n;
      audit('Ocena punktu „' + it.t + '”: ' + ST[st], it.a); save(); close(); view(K.el('view')); toast('Zapisano');
    };
  }

  function exportIt() {
    var t = [['Obszar', 'Punkt', 'Ocena', 'Odpowiada', 'Ostatni przegląd', 'Następny przegląd', 'Z danych aplikacji', 'Notatka', 'Podstawa (do weryfikacji)']].concat(rows().map(function (it) {
      var r = rec(it.id), a = auto(it);
      return [it.a, it.t, ST[r.st || ''], r.who || '', r.rv || '', r.nx || '', a ? String(a.t).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"') : '', r.n || '', it.b];
    }));
    exportDoc({ title: 'Zgodność z prawem - ' + TODAY, blocks: [{ h: 'Zgodność z prawem: lista kontrolna' }, { p: (S.biz.name || '') + ', ' + TODAY + '. To lista kontrolna, a nie porada prawna. Stan źródeł: ' + AS_OF + '. Punkty oznaczone „Do weryfikacji” wymagają potwierdzenia z prawnikiem.' }, { t: t }] });
    audit('Eksport listy kontrolnej', 'lista');
  }

  K.panel(ID, 'Zgodność z prawem', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'HR', 'Księgowy'], view);

  /* alerty: punkty „Do poprawy”, zaległe przeglądy i ostrzeżenia z danych (tylko dla ról z dostępem do modułu) */
  (function () {
    var o = v15alerts;
    v15alerts = function (all) {
      var A = o(all);
      try {
        if (allowed().indexOf(ID) < 0) return A;
        var c = counts(), n = c.gap + c.due + c.warn;
        var k = 'lgc:' + TODAY.slice(0, 7) + ':' + c.gap + ':' + c.due + ':' + c.warn, sn = typeof v15sn === 'function' ? v15sn() : {};
        if (n && (all || (sn[k] || '') < TODAY)) A.push({ p: ID, k: k, l: 'Zgodność z prawem', t: [c.gap ? 'Do poprawy: ' + c.gap : '', c.due ? 'zaległe przeglądy: ' + c.due : '', c.warn ? 'ostrzeżenia z danych: ' + c.warn : ''].filter(Boolean).join(', ') + '.' });
      } catch (e) { }
      return A;
    };
  })();
  window.bosLegal = { cat: CAT, counts: counts, auto: auto };
})();
