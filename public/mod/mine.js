/* „Główne”: Mój ekwipunek (myeq) i Moje uprawnienia (mylic).
   Ekwipunek = osoba.eq z profilu osoby: {n, ty, st, img, sz, d, exp, note, own, log[]}. Dawne ty: Strój/Narzędzie/Sprzęt/Dokument zostają,
   dochodzą BHP i Odzież robocza; dawne st: Posiada/Do otrzymania, dochodzą Do wymiany/Do zwrotu.
   Uprawnienia = rejestr dokumentów kadrowych S.biz.ed (ten sam, co panel „Dokumenty kadrowe”): badania, szkolenia BHP, uprawnienia.
   Pracownik widzi swoje; HR, Prezes, Administrator (a w ekwipunku też Kierownik projektu i Magazynier) wybierają osobę.
   Nic nie jest wysyłane automatycznie. */
(function () {
  'use strict';
  var K = window.bosK; if (!K) return;
  var MGR_EQ = ['Administrator', 'Prezes', 'HR', 'Kierownik projektu', 'Magazynier'];
  var MGR_LIC = ['Administrator', 'Prezes', 'HR'];
  var TY = ['BHP', 'Odzież robocza', 'Narzędzie', 'Sprzęt', 'Dokument'];
  var ST = ['Posiada', 'Do otrzymania', 'Do wymiany', 'Do zwrotu'];
  var GRP = [['BHP', 'Ochrona BHP: kask, obuwie, rękawice, okulary'], ['Odzież robocza', 'Odzież robocza'], ['Narzędzie', 'Narzędzia i sprzęt'], ['Dokument', 'Dokumenty'], ['Inne', 'Inne']];
  var NAMES = { 'BHP': ['Kask ochronny', 'Buty robocze S3', 'Rękawice robocze', 'Okulary ochronne', 'Ochronniki słuchu', 'Kamizelka odblaskowa', 'Szelki i uprząż', 'Maska przeciwpyłowa'], 'Odzież robocza': ['Kurtka robocza', 'Spodnie robocze', 'Bluza robocza', 'Koszulka firmowa', 'Kurtka przeciwdeszczowa'], 'Narzędzie': ['Wiertarka akumulatorowa', 'Wkrętarka', 'Poziomica', 'Miara laserowa', 'Szlifierka kątowa', 'Zestaw kluczy'], 'Sprzęt': ['Laptop', 'Telefon służbowy', 'Tablet', 'Radiotelefon'], 'Dokument': ['Legitymacja', 'Karta dostępu', 'Książka obiektu'] };
  var LIC = ['Praca na wysokości', 'SEP: uprawnienia elektryczne', 'Wózek widłowy (UDT)', 'Operator żurawia lub HDS', 'Montaż rusztowań', 'Spawanie', 'Pierwsza pomoc', 'Uprawnienia budowlane', 'Prawo jazdy kat. B', 'Prawo jazdy kat. C', 'ADR'];
  var LICT = ['Uprawnienia', 'Szkolenie BHP', 'Badania lekarskie', 'Inne'];
  var SEL = '';   /* wybrana osoba (id) dla ról zarządzających */

  var esc2 = function (s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var people = function () { try { return PP() || []; } catch (e) { return []; } };
  var meP = function () { try { return me() || null; } catch (e) { return null; } };
  var days = function (d) { return d ? Math.round((new Date(d + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5) : null; };
  var fd = function (d) { return d ? d.split('-').reverse().join('.') : ''; };
  var grpOf = function (t) { return t === 'Strój' || t === 'Odzież robocza' ? 'Odzież robocza' : t === 'Sprzęt' || t === 'Narzędzie' ? 'Narzędzie' : TY.indexOf(t) >= 0 ? t : 'Inne'; };
  var tyLbl = function (t) { return t === 'Strój' ? 'Odzież robocza' : t; };
  var audit = function (a, o) { K.audit('Zmiana', 'Ekwipunek: ' + a, o); };

  /* osoba, na której pracujemy */
  function target(mgr) {
    var m = meP(), P = people();
    if (mgr.indexOf(S.role) >= 0) {
      var p = P.filter(function (x) { return x.id === SEL; })[0] || m || P[0] || null;
      if (p) SEL = p.id; return p;
    }
    return m;
  }
  var picker = function (p, mgr) {
    if (mgr.indexOf(S.role) < 0) return '';
    return '<div class="row" style="margin:0 0 10px" data-keep><label for="mnP" style="margin:0">Osoba</label><select id="mnP" style="max-width:280px">' +
      people().map(function (x) { return '<option value="' + esc2(x.id) + '"' + (p && x.id === p.id ? ' selected' : '') + '>' + esc2(x.n) + (x.role ? ', ' + esc2(x.role) : '') + '</option>'; }).join('') + '</select></div>';
  };
  var noPerson = function (v, what) {
    v.innerHTML = '<div class="empty"><h3>Konto nie jest powiązane z osobą</h3>' + what + ' zapisujemy przy osobie z zespołu. Poproś administratora lub HR o powiązanie Twojego konta z kartą pracownika.</div>';
  };

  var css = document.createElement('style');
  css.textContent =
    '.mn-g{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));margin:8px 0 16px}' +
    '.mn-c{display:flex;gap:12px;padding:12px;border:1px solid var(--line);border-radius:16px;background:var(--card,var(--sf,#fff));min-width:0}' +
    '.mn-ph{flex:none;width:68px;height:68px;border-radius:12px;background:var(--bg);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;overflow:hidden;color:var(--mut);padding:0;cursor:pointer}' +
    '.mn-ph img{width:100%;height:100%;object-fit:cover;display:block}.mn-ph svg{width:28px;height:28px}' +
    '.mn-b{min-width:0;flex:1}.mn-n{font-weight:700;font-size:16px;line-height:1.25;overflow-wrap:anywhere}.mn-m{font-size:13px;color:var(--mut);margin-top:3px;line-height:1.4}' +
    '.mn-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.mn-ac .btn{min-height:40px}@media(pointer:coarse){.mn-ac .btn{min-height:44px}}' +
    '.mn-s{display:inline-block;font-size:12px;font-weight:600;padding:2px 9px;border-radius:99px;border:1px solid var(--line);margin-right:4px}' +
    '.mn-s.ok{color:var(--ok);border-color:currentColor}.mn-s.warn{color:var(--warn);border-color:currentColor}.mn-s.bad{color:var(--bad);border-color:currentColor}.mn-s.inf{color:var(--ac);border-color:currentColor}' +
    '.mn-h{font:700 15px/1.3 system-ui;margin:16px 0 4px;color:var(--mut);text-transform:none}' +
    '.kpis.mn-k{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.mn-k .kpi{padding:10px 12px;min-width:0}.mn-k .kpi span{font-size:12px;line-height:1.25}.mn-k .kpi b{font-size:22px}' +
    '.mn-z{max-width:100%;height:auto;border-radius:12px;display:block;margin:6px auto}';
  document.head.appendChild(css);

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>';
  var CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';

  /* ====================== Mój ekwipunek ====================== */
  function eqState(e) {
    var d = days(e.exp);
    if (e.st === 'Do otrzymania') return ['Do odebrania', 'inf'];
    if (e.st === 'Do wymiany') return ['Do wymiany', 'warn'];
    if (e.st === 'Do zwrotu') return ['Do zwrotu', 'warn'];
    if (d !== null && d < 0) return ['Po terminie (' + ile((-d),'d')+')', 'bad'];
    if (d !== null && d <= 30) return ['Wymiana za ' + ile(d,'d'), 'warn'];
    return ['Posiadam', 'ok'];
  }
  function eqCard(e, i, can) {
    var s = eqState(e), meta = [tyLbl(e.ty || 'Inne')];
    if (e.sz) meta.push('rozm. ' + esc2(e.sz));
    if (e.d) meta.push('wydano ' + fd(e.d));
    if (e.exp) meta.push('ważne do ' + fd(e.exp));
    return '<div class="mn-c"><button type="button" class="mn-ph" data-mz="' + i + '" aria-label="' + (e.img ? 'Powiększ zdjęcie: ' : 'Dodaj zdjęcie: ') + esc2(e.n) + '">' + (e.img ? '<img src="' + esc2(e.img) + '" alt="">' : CAM) + '</button>' +
      '<div class="mn-b"><div class="mn-n">' + esc2(e.n) + '</div><div style="margin-top:4px"><span class="mn-s ' + s[1] + '">' + s[0] + '</span></div>' +
      '<div class="mn-m">' + meta.join(' · ') + (e.note ? '<br>' + esc2(e.note) : '') + '</div>' +
      '<div class="mn-ac">' + (e.st === 'Do otrzymania' ? '<button type="button" class="btn sm" data-mr="' + i + '">Potwierdź odbiór</button>' : '') +
      '<label class="btn g sm" style="cursor:pointer">' + (e.img ? 'Zmień zdjęcie' : 'Dodaj zdjęcie') + '<input type="file" accept="image/*" data-mf="' + i + '" hidden></label>' +
      (e.st === 'Posiada' ? '<button type="button" class="btn g sm" data-mw="' + i + '">Zgłoś wymianę</button>' : '') +
      (can ? '<button type="button" class="btn g sm" data-me="' + i + '">Edytuj</button>' : '') + '</div></div></div>';
  }
  function eqForm(p, idx) {
    var e = idx >= 0 ? p.eq[idx] : { n: '', ty: TY[0], st: ST[0], sz: '', d: TODAY, exp: '', note: '' }, ty = e.ty === 'Strój' ? 'Odzież robocza' : e.ty;
    var all = []; Object.keys(NAMES).forEach(function (k) { NAMES[k].forEach(function (n) { all.push(n); }); });
    open('<h3>' + (idx >= 0 ? 'Edytuj pozycję' : 'Nowa pozycja ekwipunku') + '</h3><p style="color:var(--mut);margin:0 0 6px">' + esc2(p.n) + '</p><div data-keep>' +
      '<label for="mqN">Nazwa</label><input id="mqN" list="mqL" value="' + esc2(e.n) + '" autocomplete="off"><datalist id="mqL">' + all.map(function (n) { return '<option value="' + esc2(n) + '">'; }).join('') + '</datalist>' +
      '<div class="fg"><div><label for="mqT">Rodzaj</label><select id="mqT">' + TY.map(function (t) { return '<option' + (t === ty ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="mqS">Status</label><select id="mqS">' + ST.map(function (t) { return '<option' + (t === e.st ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="fg"><div><label for="mqZ">Rozmiar (opcjonalnie)</label><input id="mqZ" value="' + esc2(e.sz || '') + '" placeholder="np. L, 43, 58"></div><div><label for="mqD">Data wydania</label><input id="mqD" type="date" value="' + esc2(e.d || '') + '"></div></div>' +
      '<label for="mqX">Ważne do lub wymiana do (opcjonalnie)</label><input id="mqX" type="date" value="' + esc2(e.exp || '') + '">' +
      '<label for="mqO">Uwagi</label><input id="mqO" value="' + esc2(e.note || '') + '"></div>' +
      '<div class="row" style="margin-top:16px"><button class="btn" id="mqK">Zapisz</button><button class="btn g" id="mqC">Anuluj</button>' + (idx >= 0 ? '<button class="btn g" id="mqU">Usuń z listy</button>' : '') + '</div>');
    document.getElementById('mqC').onclick = close;
    document.getElementById('mqK').onclick = function () {
      var n = document.getElementById('mqN').value.trim(); if (!n) { toast('Podaj nazwę pozycji'); return; }
      var o = idx >= 0 ? p.eq[idx] : { own: S.role !== 'HR' && MGR_EQ.indexOf(S.role) < 0 };
      o.n = n; o.ty = document.getElementById('mqT').value; o.st = document.getElementById('mqS').value; o.sz = document.getElementById('mqZ').value.trim(); o.d = document.getElementById('mqD').value;
      o.exp = document.getElementById('mqX').value; o.note = document.getElementById('mqO').value.trim();
      if (idx < 0) p.eq.push(o);
      save(); close(); audit(idx >= 0 ? 'Zmiana pozycji' : 'Nowa pozycja', p.n + ': ' + n); renderApp(); toast('Zapisano');
    };
    if (idx >= 0) document.getElementById('mqU').onclick = function () {
      if (!confirm('Usunąć „' + e.n + '” z listy ekwipunku?')) return;
      p.eq.splice(idx, 1); save(); close(); audit('Usunięcie pozycji', p.n + ': ' + e.n); renderApp();
    };
  }
  function eqView(v) {
    var p = target(MGR_EQ); if (!p) { noPerson(v, 'Ekwipunek'); return; }
    p.eq = p.eq || [];
    var isMgr = MGR_EQ.indexOf(S.role) >= 0, own = !!meP() && meP().id === p.id, can = (isMgr || own) && !S.pv;
    var rcv = p.eq.filter(function (e) { return e.st === 'Do otrzymania'; }).length,
      due = p.eq.filter(function (e) { var d = days(e.exp); return e.st === 'Do wymiany' || e.st === 'Do zwrotu' || (d !== null && d <= 30); }).length,
      has = p.eq.filter(function (e) { return e.st === 'Posiada' || e.st === 'Do wymiany' || e.st === 'Do zwrotu'; }).length;
    var h = picker(p, MGR_EQ) +
      '<div class="kpis mn-k"><div class="kpi"><span>Mam</span><b>' + has + '</b></div><div class="kpi"><span>Do odebrania</span><b>' + rcv + '</b></div><div class="kpi"><span>Wymiana lub zwrot</span><b' + (due ? ' style="color:var(--warn)"' : '') + '>' + due + '</b></div></div>' +
      (can ? '<div class="row" style="margin:12px 0"><button class="btn" id="mqA">Dodaj pozycję</button></div>' : '');
    if (!p.eq.length) {
      h += '<div class="empty"><h3>Brak ekwipunku</h3>' + (can ? 'Dodaj kask, obuwie, odzież roboczą i narzędzia, które masz lub masz dostać. Do każdej pozycji możesz dodać zdjęcie.' : 'Przy tej osobie nie ma jeszcze żadnych pozycji.') + '</div>';
    } else {
      GRP.forEach(function (g) {
        var L = p.eq.map(function (e, i) { return [e, i]; }).filter(function (x) { return grpOf(x[0].ty) === g[0]; });
        if (!L.length) return;
        h += '<div class="mn-h">' + g[1] + ' (' + L.length + ')</div><div class="mn-g">' + L.map(function (x) { return eqCard(x[0], x[1], can); }).join('') + '</div>';
      });
    }
    v.innerHTML = h;
    var sel = document.getElementById('mnP'); if (sel) sel.onchange = function () { SEL = sel.value; eqView(v); };
    var a = document.getElementById('mqA'); if (a) a.onclick = function () { eqForm(p, -1); };
    v.querySelectorAll('[data-me]').forEach(function (b) { b.onclick = function () { eqForm(p, +b.dataset.me); }; });
    v.querySelectorAll('[data-mr]').forEach(function (b) {
      b.onclick = function () { var e = p.eq[+b.dataset.mr]; e.st = 'Posiada'; e.d = e.d || TODAY; e.rcv = TODAY; save(); audit('Odbiór', p.n + ': ' + e.n); renderApp(); toast('Zapisano odbiór'); };
    });
    v.querySelectorAll('[data-mw]').forEach(function (b) {
      b.onclick = function () { var e = p.eq[+b.dataset.mw]; e.st = 'Do wymiany'; save(); audit('Zgłoszenie wymiany', p.n + ': ' + e.n); renderApp(); toast('Zgłoszono wymianę. Poinformuj magazyniera lub przełożonego.'); };
    });
    v.querySelectorAll('input[data-mf]').forEach(function (inp) {
      inp.onchange = function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        if (!/^image\//.test(f.type)) { toast('Wybierz zdjęcie'); return; }
        imgUp(f, 480, function (u) { p.eq[+inp.dataset.mf].img = u; save(); renderApp(); toast('Zdjęcie dodane'); });
      };
    });
    v.querySelectorAll('[data-mz]').forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.mz, e = p.eq[i];
        if (e.img) { open('<h3>' + esc2(e.n) + '</h3><img class="mn-z" src="' + esc2(e.img) + '" alt="' + esc2(e.n) + '"><div class="row"><button class="btn g" id="mzX">Zamknij</button></div>'); document.getElementById('mzX').onclick = close; }
        else { var f = v.querySelector('input[data-mf="' + i + '"]'); if (f) f.click(); }
      };
    });
  }

  /* ====================== Moje uprawnienia ====================== */
  function stLic(x) {
    var d = days(x.exp);
    if (d === null) return ['Bezterminowe', 'ok'];
    if (d < 0) return ['Wygasło ' + ile((-d),'d')+' temu', 'bad'];
    if (d === 0) return ['Wygasa dziś', 'bad'];
    if (d <= 30) return ['Wygasa za ' + ile(d,'d'), 'warn'];
    return ['Ważne do ' + fd(x.exp), 'ok'];
  }
  function licForm(p, id) {
    var L = S.biz.ed = S.biz.ed || [], x = id ? L.filter(function (y) { return y.id === id; })[0] : null;
    var e = x || { type: 'Uprawnienia', title: '', exp: '', d: '', by: '', nr: '', note: '' };
    open('<h3>' + (x ? 'Edytuj uprawnienie' : 'Nowe uprawnienie lub szkolenie') + '</h3><p style="color:var(--mut);margin:0 0 6px">' + esc2(p.n) + '</p><div data-keep>' +
      '<label for="mlN">Nazwa</label><input id="mlN" list="mlL" value="' + esc2(e.title) + '" autocomplete="off"><datalist id="mlL">' + LIC.map(function (n) { return '<option value="' + esc2(n) + '">'; }).join('') + '</datalist>' +
      '<div class="fg"><div><label for="mlT">Rodzaj</label><select id="mlT">' + LICT.map(function (t) { return '<option' + (t === e.type ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div><div><label for="mlR">Numer dokumentu (opcjonalnie)</label><input id="mlR" value="' + esc2(e.nr || '') + '"></div></div>' +
      '<div class="fg"><div><label for="mlD">Data wydania</label><input id="mlD" type="date" value="' + esc2(e.d || '') + '"></div><div><label for="mlX">Ważne do (puste = bezterminowe)</label><input id="mlX" type="date" value="' + esc2(e.exp || '') + '"></div></div>' +
      '<label for="mlB">Wydane przez (opcjonalnie)</label><input id="mlB" value="' + esc2(e.by || '') + '" placeholder="np. UDT, SEP, firma szkoleniowa">' +
      '<label for="mlO">Uwagi</label><input id="mlO" value="' + esc2(e.note || '') + '">' +
      '<label for="mlF">Zdjęcie lub skan (opcjonalnie)</label><input id="mlF" type="file" accept="image/*"></div>' +
      '<div class="row" style="margin-top:16px"><button class="btn" id="mlK">Zapisz</button><button class="btn g" id="mlC">Anuluj</button>' + (x && MGR_LIC.indexOf(S.role) >= 0 ? '<button class="btn g" id="mlU">Usuń wpis</button>' : '') + '</div>');
    document.getElementById('mlC').onclick = close;
    document.getElementById('mlK').onclick = function () {
      var n = document.getElementById('mlN').value.trim(); if (!n) { toast('Podaj nazwę'); return; }
      var o = x || { id: 'e' + Date.now().toString(36), who: p.n, self: MGR_LIC.indexOf(S.role) < 0 };
      o.title = n; o.type = document.getElementById('mlT').value; o.nr = document.getElementById('mlR').value.trim(); o.d = document.getElementById('mlD').value;
      o.exp = document.getElementById('mlX').value; o.by = document.getElementById('mlB').value.trim(); o.note = document.getElementById('mlO').value.trim();
      var f = document.getElementById('mlF').files[0], fin = function () { if (!x) L.push(o); save(); close(); K.audit('Uprawnienia', 'Moje uprawnienia: ' + (x ? 'zmiana wpisu' : 'nowy wpis'), p.n + ': ' + n); renderApp(); toast(o.self && !x ? 'Zapisano. HR potwierdzi wpis.' : 'Zapisano'); };
      if (f && /^image\//.test(f.type)) imgUp(f, 900, function (u) { o.img = u; fin(); }); else fin();
    };
    if (x && document.getElementById('mlU')) document.getElementById('mlU').onclick = function () {
      if (!confirm('Usunąć wpis „' + e.title + '”?')) return;
      L.splice(L.indexOf(x), 1); save(); close(); renderApp();
    };
  }
  function licView(v) {
    var p = target(MGR_LIC); if (!p) { noPerson(v, 'Uprawnienia'); return; }
    var L = (S.biz.ed || []).filter(function (x) { return x.who === p.n && x.type !== 'Umowa'; }).sort(function (a, b) { return (a.exp || '9').localeCompare(b.exp || '9'); });
    var own = !!meP() && meP().id === p.id, can = (MGR_LIC.indexOf(S.role) >= 0 || own) && !S.pv;
    var miss = ['Badania lekarskie', 'Szkolenie BHP'].filter(function (t) { return !L.some(function (x) { return x.type === t; }); });
    var bad = L.filter(function (x) { var d = days(x.exp); return d !== null && d < 0; }).length, soon = L.filter(function (x) { var d = days(x.exp); return d !== null && d >= 0 && d <= 30; }).length;
    var h = picker(p, MGR_LIC) +
      '<div class="kpis mn-k"><div class="kpi"><span>Wpisy</span><b>' + L.length + '</b></div><div class="kpi"><span>Wygasają w 30 dni</span><b' + (soon ? ' style="color:var(--warn)"' : '') + '>' + soon + '</b></div><div class="kpi"><span>Wygasłe</span><b' + (bad ? ' style="color:var(--bad)"' : '') + '>' + bad + '</b></div></div>' +
      (miss.length ? '<div class="dis" role="status"><span>Brakuje wymaganych wpisów: <b>' + miss.map(esc2).join(', ') + '</b>. Praca na budowie wymaga ważnych badań lekarskich i szkolenia BHP.</span></div>' : '') +
      (can ? '<div class="row" style="margin:12px 0"><button class="btn" id="mlA">Dodaj uprawnienie lub szkolenie</button></div>' : '');
    if (!L.length) h += '<div class="empty"><h3>Brak wpisów</h3>' + (can ? 'Dodaj badania lekarskie, szkolenie BHP i uprawnienia, np. pracę na wysokości, SEP albo wózek widłowy. HR potwierdzi wpis.' : 'Przy tej osobie nie ma jeszcze uprawnień.') + '</div>';
    else h += '<div class="mn-g">' + L.map(function (x) {
      var s = stLic(x), meta = [x.type]; if (x.nr) meta.push('nr ' + esc2(x.nr)); if (x.d) meta.push('wydano ' + fd(x.d)); if (x.by) meta.push(esc2(x.by));
      return '<div class="mn-c"><button type="button" class="mn-ph" data-lz="' + x.id + '" aria-label="' + (x.img ? 'Powiększ skan: ' : 'Brak skanu: ') + esc2(x.title) + '">' + (x.img ? '<img src="' + esc2(x.img) + '" alt="">' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>') + '</button>' +
        '<div class="mn-b"><div class="mn-n">' + esc2(x.title) + '</div><div style="margin-top:4px"><span class="mn-s ' + s[1] + '">' + s[0] + '</span>' + (x.self ? '<span class="mn-s inf">Do potwierdzenia przez HR</span>' : '') + '</div>' +
        '<div class="mn-m">' + meta.join(' · ') + (x.note ? '<br>' + esc2(x.note) : '') + '</div>' +
        (can ? '<div class="mn-ac"><button type="button" class="btn g sm" data-le="' + x.id + '">Edytuj</button></div>' : '') + '</div></div>';
    }).join('') + '</div>';
    v.innerHTML = h;
    var sel = document.getElementById('mnP'); if (sel) sel.onchange = function () { SEL = sel.value; licView(v); };
    var a = document.getElementById('mlA'); if (a) a.onclick = function () { licForm(p, ''); };
    v.querySelectorAll('[data-le]').forEach(function (b) { b.onclick = function () { licForm(p, b.dataset.le); }; });
    v.querySelectorAll('[data-lz]').forEach(function (b) {
      b.onclick = function () {
        var x = L.filter(function (y) { return y.id === b.dataset.lz; })[0]; if (!x || !x.img) { if (can && x) licForm(p, x.id); return; }
        open('<h3>' + esc2(x.title) + '</h3><img class="mn-z" src="' + esc2(x.img) + '" alt="' + esc2(x.title) + '"><div class="row"><button class="btn g" id="lzX">Zamknij</button></div>'); document.getElementById('lzX').onclick = close;
      };
    });
  }

  /* ====================== rejestracja w menu „Główne” ====================== */
  function reg(id, title, after, kw, view) {
    if (!PANELS.some(function (x) { return x[0] === id; })) PANELS.splice(PANELS.findIndex(function (x) { return x[0] === after; }) + 1, 0, [id, title, 1]);
    try { mnMK[id] = kw; } catch (e) { }
    var od = mnDef;
    mnDef = function () {
      var t = od(), has = function (a) { return a.some(function (n) { return n.k === 'p' ? n.p === id : has(n.c || []); }); };
      if (!has(t)) { var i = t.findIndex(function (n) { return n.k === 'p' && n.p === after; }); t.splice(i >= 0 ? i + 1 : Math.min(5, t.length), 0, { id: 'p_' + id, k: 'p', p: id, n: title }); }
      return t;
    };
    var o = soon;
    soon = function () { if (S.panel === id) { view(document.getElementById('view')); return; } return o.apply(this, arguments); };
  }
  reg('myeq', 'Mój ekwipunek', 'wnk', 'mój ekwipunek kask buty odzież robocza narzędzia bhp sprzęt zdjęcie odbiór', eqView);
  reg('mylic', 'Moje uprawnienia', 'myeq', 'moje uprawnienia bhp praca na wysokości sep szkolenia badania lekarskie certyfikaty', licView);

  /* alerty: do odebrania, wymiana, wygasające uprawnienia */
  (function () {
    var o = v15alerts;
    v15alerts = function (all) {
      var A = o(all);
      try {
        var m = meP(), sn = typeof v15sn === 'function' ? v15sn() : {}, push = function (p, k, l, t) { if (all || (sn[k] || '') < TODAY) A.push({ p: p, k: k, l: l, t: t }); };
        if (m) {
          var eq = m.eq || [], rc = eq.filter(function (e) { return e.st === 'Do otrzymania'; }).length,
            ex = eq.filter(function (e) { var d = days(e.exp); return d !== null && d <= 30 && e.st !== 'Do otrzymania'; }).length;
          if (rc) push('myeq', 'myeq:rc:' + rc, 'Mój ekwipunek', 'Do odebrania: ' + rc + '. Potwierdź odbiór, gdy go dostaniesz.');
          if (ex) push('myeq', 'myeq:ex:' + ex, 'Mój ekwipunek', 'Do wymiany lub po terminie: ' + ex + '.');
          var li = (S.biz.ed || []).filter(function (x) { return x.who === m.n && x.type !== 'Umowa' && days(x.exp) !== null && days(x.exp) <= 30; }).length;
          if (li) push('mylic', 'mylic:' + li, 'Moje uprawnienia', 'Wygasa lub wygasło: ' + li + '. Odnów, zanim wrócisz na budowę.');
        }
      } catch (e) { }
      return A;
    };
  })();
  window.bosMine = { eq: eqView, lic: licView };
})();
