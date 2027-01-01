/* Dla zarządzających: rentowność budów, terminy z eksportem do kalendarza, dokumenty podwykonawców. */
(function () {
  var K = window.bosK;
  var sum = function (L, f) { return (L || []).reduce(function (s, x) { return s + (+f(x) || 0); }, 0); };
  var B = function (p) { return p.pwB || {}; };

  /* ---- rentowność ---- */
  function figures(p) {
    pnorm(p);
    var b = B(p);
    var extra = sum((b.anx || []).filter(function (a) { return a.st === 'Zaakceptowany' && !a.s; }), function (a) { return a.a; });
    var ac = bosLogic.actualCost(p, pcost(p));
    var subPaid = ac.sub, other = ac.cx + ac.ex;
    var f = { rev: (+p.rev || 0) + extra, work: pcost(p), sub: subPaid, other: other, bud: +p.bud || 0, prog: pprog(p), paid: sum((b.inv || []).filter(function (x) { return x.st === 'Opłacona'; }), function (x) { return x.a; }) };
    f.cost = ac.total;
    /* zysk liczony od kosztu na koniec: budżet albo wyższa prognoza, nigdy od samych kosztów poniesionych */
    var m = null; try { m = KPIX._bm(p); } catch (e) {}
    f.end = Math.max(m ? m.appr : f.bud, m ? m.eac : 0, f.cost);
    f.margin = f.rev - f.end;
    f.warn = [];
    if (!f.bud) f.warn.push('Brak budżetu kosztów: zysk może być zawyżony');
    if (f.bud && f.cost > f.bud) f.warn.push('Koszty przekroczyły budżet o ' + K.zl(f.cost - f.bud));
    else if (f.bud && f.cost / f.bud * 100 > f.prog + 15) f.warn.push('Zużyte ' + Math.round(f.cost / f.bud * 100) + '% budżetu przy postępie ' + f.prog + '%');
    if (f.rev && f.margin < 0) f.warn.push('Przewidywany koszt jest wyższy niż przychód z umowy');
    if (!f.rev) f.warn.push('Brak wartości umowy');
    return f;
  }
  function addCost(p, view) {
    open('<h3>Koszt: ' + esc(p.name) + '</h3><label for="brT">Za co</label><input id="brT" placeholder="np. beton C25"><label for="brA">Kwota netto (zł)</label><input id="brA" type="number" min="0" step="0.01"><label for="brC">Kategoria</label><select id="brC"><option>Materiały</option><option>Sprzęt</option><option>Usługi</option><option>Inne</option></select><label for="brD">Data</label><input id="brD" type="date" value="' + TODAY + '"><p style="font-size:13px;color:var(--mut)">Płatności dla podwykonawców dodawaj w „Kosztorys i płatności”, żeby nie liczyć ich podwójnie.</p><div class="row"><button class="btn" id="brOk">Zapisz</button><button class="btn g" id="brX">Anuluj</button></div>');
    K.el('brX').onclick = close;
    K.el('brOk').onclick = function () {
      var a = K.num(K.el('brA').value), t = K.el('brT').value.trim();
      if (!t || !(a > 0)) { toast('Podaj opis i kwotę'); return; }
      (p.cx = p.cx || []).push({ id: K.id('x'), k: 'Poniesiony', d: K.el('brD').value || TODAY, t: t, amt: a, cat: K.el('brC').value });
      save(); close(); profit(view);
    };
  }
  function profit(view) {
    var L = PR().filter(function (p) { return p.type === 'Budowlany' && !p.par; });
    var F = L.map(figures), money = K.zl;
    var kpi = function (t, v, bad) { return '<div class="kpi"><span>' + t + '</span><b' + (bad ? ' class="bad"' : '') + '>' + v + '</b></div>'; };
    var margin = sum(F, function (f) { return f.margin; });
    view.innerHTML = '<h2>Rentowność budów</h2><div class="kpis">' + kpi('Przychód z umów', money(sum(F, function (f) { return f.rev; }))) + kpi('Koszty do tej pory', money(sum(F, function (f) { return f.cost; }))) + kpi('Przewidywany koszt na koniec', money(sum(F, function (f) { return f.end; }))) + kpi('Przewidywany zysk', money(margin), margin < 0) + '</div><div class="bos-list">' +
      (L.length ? '<div class="chart"><table class="tb br-t"><tr><th>Budowa</th><th>Umowa</th><th>Koszt dziś</th><th>Koszt na koniec</th><th>Zysk</th><th>Postęp</th></tr>' + L.map(function (p, i) {
        var f = F[i], row = function (t, v) { return '<div class="bos-line"><span>' + t + '</span><b>' + v + '</b></div>'; };
        return '<tr><td><button type="button" class="br-n clk-skip" data-brx="' + i + '" aria-expanded="false">' + (f.warn.length ? '⚠ ' : '') + esc(p.name) + '</button></td><td>' + money(f.rev) + '</td><td>' + money(f.cost) + '</td><td>' + money(f.end) + '</td><td class="' + (f.margin < 0 ? 'bad' : 'ok') + '">' + money(f.margin) + '</td><td>' + f.prog + '%</td></tr>' +
          '<tr class="br-d" data-brd="' + i + '" hidden><td colspan="6">' + f.warn.map(function (w) { return '<div class="bad" role="alert">⚠ ' + esc(w) + '</div>'; }).join('') +
          row('Opłacone przez inwestora', money(f.paid)) + row('Robocizna (godziny × stawka ' + money(p.rate) + ')', money(f.work)) + row('Podwykonawcy (zapłacono)', money(f.sub)) + row('Materiały, sprzęt i inne (wpisane koszty)', money(f.other)) + row('Budżet kosztów', money(f.bud)) +
          '<div class="row" style="margin-top:8px"><button type="button" class="btn sm clk-skip" data-brc="' + i + '">Dodaj koszt</button><button type="button" class="btn g sm clk-skip" data-bro="' + i + '">Kosztorys i płatności</button></div></td></tr>';
      }).join('') + '</table></div>' : '<div class="empty">Brak projektów budowlanych.</div>') + '<p style="font-size:13px;color:var(--mut)">Zysk to umowa z aneksami minus koszt na koniec (budżet albo wyższa prognoza). Liczone tylko z tego, co wpisano w projektach. Faktury zakupowe nie są dodawane automatycznie, żeby nie liczyć kosztów dwa razy. To nie jest wynik księgowy.</p>';
    view.querySelectorAll('[data-brx]').forEach(function (x) { x.onclick = function () { var d = view.querySelector('[data-brd="' + x.dataset.brx + '"]'); d.hidden = !d.hidden; x.setAttribute('aria-expanded', String(!d.hidden)); }; });
    view.querySelectorAll('[data-brc]').forEach(function (x) { x.onclick = function () { addCost(L[+x.dataset.brc], view); }; });
    view.querySelectorAll('[data-bro]').forEach(function (x) { x.onclick = function () { var p = L[+x.dataset.bro]; p.id = p.id || K.id('p'); window.bosOpen(p, 'kos'); }; });
  }
  var brCss = document.createElement('style');
  brCss.textContent = 'html body .br-n{background:none;border:0;padding:0;min-height:36px;margin:0;color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer}html body .br-n::after{content:" ▾";color:var(--mut)}html body .br-n[aria-expanded="true"]::after{content:" ▴"}html body .br-t tr[hidden]{display:none!important}.br-d .bos-line{display:flex!important;flex-wrap:nowrap!important;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0}.br-d .bos-line>:last-child{flex:0 0 auto;white-space:nowrap;margin-left:auto}';
  document.head.appendChild(brCss);
  K.panel('rnt', 'Rentowność budów', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Kierownik projektu'], profit);

  /* ---- dokumenty podwykonawców ---- */
  var DOCS = [['um', 'Umowa podpisana', true], ['oc', 'Polisa OC', true], ['zus', 'Zaświadczenie ZUS o niezaleganiu', true], ['us', 'Zaświadczenie z US o niezaleganiu', true], ['bhp', 'BHP i uprawnienia ekipy', false], ['odb', 'Protokół odbioru', false]];
  function missing(u) {
    return DOCS.filter(function (d) { var x = (u.docs || {})[d[0]]; return d[2] && (!x || !x.ok || (x.exp && x.exp < TODAY)); }).map(function (d) { return d[1]; });
  }
  function findSub(id) {
    var out = null;
    PR().forEach(function (p) { (B(p).sub || []).forEach(function (u) { if (u.id === id) out = { p: p, u: u }; }); });
    return out;
  }
  function documents(id) {
    var s = findSub(id); if (!s) return;
    var u = s.u, D = u.docs || {};
    open('<h3>Dokumenty: ' + esc(u.f) + '</h3><div style="max-height:56vh;overflow:auto">' + DOCS.map(function (d) {
      var x = D[d[0]] || {};
      return '<div style="border-bottom:1px solid var(--line);padding:8px 0"><label class="bos-chk"><input type="checkbox" data-sd="' + d[0] + '"' + (x.ok ? ' checked' : '') + '><span>' + d[1] + (d[2] ? ' <small>(wymagany do płatności)</small>' : '') + '</span></label><label>Ważny do (puste = bezterminowo)</label><input type="date" data-se="' + d[0] + '" value="' + esc(x.exp || '') + '"><label>Skan lub zdjęcie</label><input type="file" data-sf="' + d[0] + '" accept="image/*,application/pdf">' + (x.f ? '<button type="button" class="btn g sm" data-sg="' + d[0] + '">Pobierz: ' + esc(x.fn) + '</button>' : '') + '</div>';
    }).join('') + '<label for="sdK">Termin zwrotu kaucji gwarancyjnej</label><input id="sdK" type="date" value="' + esc(u.kzd || '') + '"></div><div class="row" style="margin-top:14px"><button class="btn" id="sdOk">Zapisz</button><button class="btn g" id="sdX">Anuluj</button></div>');
    var files = {};
    document.querySelectorAll('[data-sf]').forEach(function (i) {
      i.onchange = function () {
        var f = i.files[0]; if (!f) return;
        if (f.size > (window.bosBigFiles ? 8e6 : 1e6)) { toast('Plik jest za duży'); i.value = ''; return; }
        var r = new FileReader(); r.onload = function () { files[i.dataset.sf] = [r.result, f.name]; }; r.readAsDataURL(f);
      };
    });
    document.querySelectorAll('[data-sg]').forEach(function (b) { b.onclick = function () { var x = D[b.dataset.sg]; fetch(x.f).then(function (r) { return r.blob(); }).then(function (bl) { saveFile(x.fn, bl); }); }; });
    K.el('sdX').onclick = close;
    K.el('sdOk').onclick = function () {
      u.docs = u.docs || {};
      DOCS.forEach(function (d) {
        var k = d[0], x = u.docs[k] || {};
        x.ok = document.querySelector('[data-sd="' + k + '"]').checked || !!files[k];
        x.exp = document.querySelector('[data-se="' + k + '"]').value;
        if (files[k]) { x.f = files[k][0]; x.fn = files[k][1]; }
        u.docs[k] = x;
      });
      u.kzd = K.el('sdK').value;
      save(); close(); projects(); toast('Dokumenty zapisane');
    };
  }
  K.watch(function () {
    document.querySelectorAll('[data-pwup]:not([data-bsd])').forEach(function (pay) {
      var s = findSub(pay.dataset.pwup); if (!s) return;
      pay.dataset.bsd = 1;
      var m = missing(s.u);
      pay.parentElement.insertAdjacentHTML('beforeend', '<button type="button" class="btn g sm">Dokumenty</button>');
      pay.parentElement.lastElementChild.onclick = function () { documents(s.u.id); };
      pay.parentElement.insertAdjacentHTML('beforebegin', m.length ? '<div class="bad" role="status">⚠ Brak dokumentu: ' + esc(m.join(', ')) + '</div>' : '<div class="ok">✓ Wymagane dokumenty są aktualne</div>');
    });
  });
  var pass = null;
  document.addEventListener('click', async function (e) {
    var b = e.target.closest && e.target.closest('[data-pwup]'); if (!b || pass === b) { pass = null; return; }
    var s = findSub(b.dataset.pwup); if (!s) return;
    var m = missing(s.u); if (!m.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!K.boss()) { await window.bosNote('Płatność zablokowana. Brak dokumentu: ' + m.join(', ') + '. Uzupełnij je albo poproś administratora.'); return; }
    if (await window.bosAsk('Brak dokumentu: ' + m.join(', ') + '.\n\nDodać płatność mimo braków?')) { pass = b; b.click(); }
  }, true);

  /* ---- terminy ---- */
  function deadlines() {
    var out = [];
    var put = function (d, kind, text, panel) { if (/^\d{4}-\d\d-\d\d$/.test(d || '')) out.push({ d: d, k: kind, t: text, p: panel }); };
    if (K.can('edoc') || K.role('Administrator', 'Prezes', 'HR', 'Kierownik projektu')) (S.biz.ed || []).forEach(function (x) { put(x.exp, 'Kadry i BHP', x.type + ': ' + x.who + (x.title && x.title !== x.type ? ' (' + x.title + ')' : ''), 'edoc'); });
    (S.biz.eq || []).forEach(function (x) { put(x.next, 'Sprzęt', 'Przegląd: ' + x.n, 'ph_pr3'); });
    (S.biz.contracts || []).forEach(function (x) { if (!/zako|rozwi/i.test(x.st || '')) put(x.end, 'Umowy', 'Koniec umowy: ' + x.t, 'leg'); });
    (S.biz.wr || []).forEach(function (x) { if (!x.s || !x.m) return; var d = new Date(x.s + 'T12:00:00'); d.setMonth(d.getMonth() + +x.m); put(K.local(d), 'Gwarancje', 'Koniec gwarancji: ' + x.t, 'war'); });
    if (K.can('inv') || K.can('pay')) (S.biz.inv || []).forEach(function (x) { if (x.st !== 'opłacona' && !x.draft) put(x.due, 'Płatności', (x.type === 'zakupowa' ? 'Zapłać: ' : 'Należność: ') + x.party + ', ' + x.id + ', ' + K.zl(bosLogic.remaining(x)), 'inv'); });
    PR().forEach(function (p) {
      if (K.can('rnt')) (B(p).inv || []).forEach(function (x) { if (x.st !== 'Opłacona') put(x.d, 'Płatności', 'Etap „' + x.n + '” (' + p.name + '): ' + K.zl(x.a), 'prj'); });
      (B(p).sub || []).forEach(function (u) {
        DOCS.forEach(function (d) { var x = (u.docs || {})[d[0]]; if (x && x.ok) put(x.exp, 'Podwykonawcy', d[1] + ': ' + u.f, 'prj'); });
        put(u.kzd, 'Podwykonawcy', 'Zwrot kaucji: ' + u.f + ' (' + p.name + ')', 'prj');
      });
    });
    (window.bosDeadlineHooks || []).forEach(function (f) { try { f(put); } catch (e) { console.error(e); } });
    return out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  }
  function ics(L) {
    var clean = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, ' ').replace(/([;,])/g, '\\$1'); };
    var day = function (d) { return d.replace(/-/g, ''); };
    var uid = function (s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(16); };
    var stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The BOS//PL', 'CALSCALE:GREGORIAN'];
    L.forEach(function (x) {
      lines.push('BEGIN:VEVENT', 'UID:bos-' + uid(x.d + x.t) + '@thebos', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + day(x.d), 'DTEND;VALUE=DATE:' + day(K.add(x.d, 1)), 'SUMMARY:' + clean(x.t), 'CATEGORIES:' + clean(x.k), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + clean(x.t), 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }
  var range = 30;
  function terms(view) {
    var all = deadlines(), L = all.filter(function (x) { return x.d >= K.add(TODAY, -90) && x.d <= K.add(TODAY, range); });
    var late = L.filter(function (x) { return x.d < TODAY; }).length;
    view.innerHTML = '<h2>Terminy</h2><p style="color:var(--mut)">Badania, BHP, uprawnienia, przeglądy, umowy, gwarancje, kaucje i płatności w jednym miejscu.</p><div class="row"><select class="sel" id="btR" aria-label="Zakres">' + [14, 30, 60, 180, 365].map(function (n) { return '<option value="' + n + '"' + (n === range ? ' selected' : '') + '>Najbliższe ' + n + ' dni</option>'; }).join('') + '</select><button class="btn" id="btI">Dodaj do kalendarza (plik .ics)</button></div>' +
      (late ? '<p class="bad" role="alert">Po terminie: ' + late + '</p>' : '') + '<div class="bos-list">' + (L.length ? L.map(function (x) {
        var left = Math.round((new Date(x.d) - new Date(TODAY)) / 864e5);
        return '<div class="chart"><div class="bos-line"><span><b>' + esc(x.t) + '</b><br><small style="color:var(--mut)">' + esc(x.k) + '</small></span><span class="' + (left < 0 ? 'bad' : '') + '">' + K.date(x.d) + '<br><small>' + (left < 0 ? 'po terminie ' + ile(-left,'d') : left === 0 ? 'dziś' : 'za ' + ile(left,'d')) + '</small></span></div></div>';
      }).join('') : '<div class="empty">Brak terminów w tym okresie.</div>') + '</div><p style="font-size:13px;color:var(--mut)">Aplikacja nie wysyła powiadomień, gdy jest zamknięta. Plik .ics otwórz lub zaimportuj w Outlooku albo innym kalendarzu — przypomnienie pojawi się 7 dni wcześniej. Po zmianach terminów wczytaj plik ponownie i sprawdź, czy nie powstały duplikaty.</p>';
    K.el('btR').onchange = function (e) { range = +e.target.value; terms(view); };
    K.el('btI').onclick = function () { var f = L.filter(function (x) { return x.d >= TODAY; }); if (!f.length) { toast('Brak przyszłych terminów'); return; } saveFile('terminy_the_bos.ics', ics(f)); };
  }
  K.panel('trm', 'Terminy', ['Administrator', 'Prezes', 'Dyrektor finansowy', 'Księgowy', 'Kierownik projektu', 'HR', 'Magazynier', 'Prawnik'], terms);
  window.bosDeadlines = deadlines;
  window.bosMissing = missing;
})();
