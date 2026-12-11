/* Telefony i numery (IT): służbowe numery, karty SIM i telefony. Kto ma który numer, od kiedy, jaki to sprzęt i ile kosztuje.
   Rejestr S.biz.phn = [{id, num, op, plan, cost, model, imei, who (id osoby z zespołu lub ''), whoN (nazwa wpisana ręcznie),
   since, st, note, log:[{d, w, x}]}]. Nie zapisujemy PIN ani PUK. Nic nie jest wysyłane automatycznie. */
(function () {
  var K = window.bosK; if (!K) return;
  var ID = 'ph_it3';
  var ST = ['W użyciu', 'Zapas', 'Zgubiony', 'Wycofany'];
  var OP = ['Orange', 'Play', 'Plus', 'T-Mobile', 'Inny'];
  var F = { q: '', st: '' };
  var list = function () { return S.biz.phn = S.biz.phn || []; };
  var people = function () { try { return PP() || []; } catch (e) { return []; } };
  var pName = function (id) { var p = people().filter(function (x) { return x.id === id; })[0]; return p ? p.n : ''; };
  var holder = function (t) { return t.who ? (pName(t.who) || t.whoN || 'Osoba usunięta z zespołu') : (t.whoN || ''); };
  var canEdit = function () { return !S.pv && ['Administrator', 'Prezes', 'HR'].indexOf(S.role) >= 0; };
  var me = function () { try { return (typeof window.me === 'function' && window.me() && window.me().n) || S.role; } catch (e) { return S.role; } };
  var digits = function (n) { return String(n || '').replace(/\D/g, ''); };
  /* 9 cyfr → +48 600 100 200; z kierunkowym 48 → to samo; inne zostawiamy tak, jak wpisano */
  var fmt = function (n) {
    var d = digits(n), raw = String(n || '').trim();
    if (d.length === 11 && d.slice(0, 2) === '48') d = d.slice(2);
    if (d.length === 9) return '+48 ' + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6);
    return raw;
  };
  var key = function (n) { var d = digits(n); return d.length === 11 && d.slice(0, 2) === '48' ? d.slice(2) : d; };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var pill = function (st) { var c = st === 'W użyciu' ? '#16a34a' : st === 'Zapas' ? '#0071e3' : '#dc2626'; return '<span class="pill" style="border-color:' + c + ';color:' + c + '">' + st + '</span>'; };
  var log = function (t, x) { t.log = t.log || []; t.log.unshift({ d: TODAY, w: me(), x: x }); if (t.log.length > 60) t.log.length = 60; };
  var audit = function (a, o) { try { alog('IT', a, o); } catch (e) { } };

  var css = document.createElement('style');
  css.textContent = '.ph-row{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--line);border-radius:14px;margin:8px 0;background:var(--card,#fff)}' +
    '.ph-n{font:700 17px/1.2 system-ui;letter-spacing:.2px}.ph-m{font-size:13px;color:var(--mut);margin-top:3px}.ph-w{font-size:15px;margin-top:4px}.ph-ac{display:flex;gap:6px;flex-wrap:wrap}' +
    '.ph-ac .btn{min-height:40px}@media(pointer:coarse){.ph-ac .btn{min-height:44px}}';
  document.head.appendChild(css);

  function rows() {
    var q = norm(F.q), qd = digits(F.q);
    return list().filter(function (t) {
      if (F.st && t.st !== F.st) return false;
      if (!q) return true;
      return norm([t.num, holder(t), t.model, t.op, t.plan, t.imei, t.note].join(' ')).indexOf(q) >= 0 || (qd && digits(t.num).indexOf(qd) >= 0);
    }).sort(function (a, b) { return (a.st === 'W użyciu' ? 0 : 1) - (b.st === 'W użyciu' ? 0 : 1) || norm(holder(a) || 'zzz').localeCompare(norm(holder(b) || 'zzz')); });
  }
  function exportIt() {
    var L = rows(), ver = '';
    var t = [['Numer', 'Przypisany do', 'Status', 'Urządzenie', 'IMEI', 'Operator', 'Taryfa', 'Koszt mies. (zł)', 'Od kiedy', 'Uwagi']].concat(L.map(function (x) { return [fmt(x.num), holder(x) || '—', x.st, x.model || '', x.imei || '', x.op || '', x.plan || '', x.cost || '', x.since || '', x.note || '']; }));
    exportDoc({ title: 'Telefony służbowe - ' + TODAY, blocks: [{ h: 'Telefony i numery służbowe' }, { p: (S.biz.name || '') + ', ' + TODAY + '. Pozycji: ' + L.length + '.' }, { t: t }] });
  }

  function view(v) {
    var all = list(), L = rows(), inUse = all.filter(function (t) { return t.st === 'W użyciu'; }), spare = all.filter(function (t) { return t.st === 'Zapas'; }),
      cost = all.filter(function (t) { return t.st === 'W użyciu' || t.st === 'Zapas'; }).reduce(function (s, t) { return s + (+t.cost || 0); }, 0);
    var assigned = {}; all.forEach(function (t) { if (t.who && t.st === 'W użyciu') assigned[t.who] = 1; });
    var without = people().filter(function (p) { return !assigned[p.id]; });
    var ed = canEdit();
    v.innerHTML = '<div class="kpis"><div class="kpi"><span>Numery</span><b>' + all.length + '</b></div><div class="kpi"><span>W użyciu</span><b>' + inUse.length + '</b></div><div class="kpi"><span>W zapasie</span><b>' + spare.length + '</b></div><div class="kpi"><span>Koszt miesięcznie</span><b>' + K.zl(cost) + '</b></div></div>' +
      '<div class="row" style="margin:12px 0;gap:8px;flex-wrap:wrap" data-keep>' +
      '<input id="phQ" type="search" placeholder="Szukaj: numer, osoba, model…" aria-label="Szukaj numeru lub osoby" value="' + esc(F.q) + '" style="flex:1;min-width:200px">' +
      '<select id="phF" aria-label="Status">' + ['', ].concat(ST).map(function (s) { return '<option value="' + s + '"' + (F.st === s ? ' selected' : '') + '>' + (s || 'Wszystkie statusy') + '</option>'; }).join('') + '</select>' +
      (ed ? '<button class="btn" id="phAdd">Dodaj numer</button>' : '') + '<button class="btn g" id="phEx">Eksport</button></div>' +
      (L.length ? L.map(function (t) {
        var h = holder(t);
        return '<div class="ph-row"><div style="min-width:0"><div class="ph-n">' + esc(fmt(t.num)) + ' ' + pill(t.st) + '</div>' +
          '<div class="ph-w">' + (h ? '<b>' + esc(h) + '</b>' : '<i style="color:var(--mut)">Nie przypisano</i>') + (t.since && h ? ' <span style="color:var(--mut);font-size:13px">od ' + K.date(t.since) + '</span>' : '') + '</div>' +
          '<div class="ph-m">' + [t.model, t.op ? t.op + (t.plan ? ', ' + t.plan : '') : t.plan, t.cost ? K.zl(t.cost) + ' / mies.' : '', t.imei ? 'IMEI ' + t.imei : ''].filter(Boolean).map(esc).join(' · ') + '</div>' +
          (t.note ? '<div class="ph-m">' + esc(t.note) + '</div>' : '') + '</div>' +
          '<div class="ph-ac"><button class="btn g sm" data-phh="' + t.id + '">Historia</button>' + (ed ? '<button class="btn sm" data-pha="' + t.id + '">Przekaż</button><button class="btn g sm" data-phe="' + t.id + '">Edytuj</button>' : '') + '</div></div>';
      }).join('') : '<div class="empty"><h3>' + (all.length ? 'Nic nie pasuje' : 'Brak numerów') + '</h3>' + (all.length ? 'Zmień wyszukiwanie lub filtr statusu.' : 'Dodaj pierwszy służbowy numer i przypisz go osobie.') + (ed && !all.length ? '<div style="margin-top:10px"><button class="btn" id="phAdd2">Dodaj numer</button></div>' : '') + '</div>') +
      (all.length && without.length ? '<details style="margin-top:14px"><summary>Osoby bez służbowego numeru (' + without.length + ')</summary><div style="margin-top:8px;font-size:14px">' + without.map(function (p) { return esc(p.n) + ' <span style="color:var(--mut)">· ' + esc(p.role || '') + '</span>'; }).join('<br>') + '</div></details>' : '');
    K.el('phQ').oninput = function () { F.q = this.value; var p = this.selectionStart; view(v); var q = K.el('phQ'); q.focus(); try { q.setSelectionRange(p, p); } catch (e) { } };
    K.el('phF').onchange = function () { F.st = this.value; view(v); };
    K.el('phEx').onclick = exportIt;
    [K.el('phAdd'), K.el('phAdd2')].forEach(function (b) { if (b) b.onclick = function () { edit(null); }; });
    v.querySelectorAll('[data-phe]').forEach(function (b) { b.onclick = function () { edit(b.dataset.phe); }; });
    v.querySelectorAll('[data-pha]').forEach(function (b) { b.onclick = function () { give(b.dataset.pha); }; });
    v.querySelectorAll('[data-phh]').forEach(function (b) { b.onclick = function () { hist(b.dataset.phh); }; });
  }

  function find(id) { return list().filter(function (t) { return t.id === id; })[0]; }
  function whoOpts(t) {
    return '<option value="">Nikt (zapas)</option>' + people().map(function (p) { return '<option value="' + esc(p.id) + '"' + (t && t.who === p.id ? ' selected' : '') + '>' + esc(p.n) + (p.role ? ' · ' + esc(p.role) : '') + '</option>'; }).join('') +
      '<option value="__other"' + (t && !t.who && t.whoN ? ' selected' : '') + '>Inna osoba (wpisz nazwę)</option>';
  }

  function edit(id) {
    var t = id ? find(id) : null; if (id && !t) return;
    open('<h3>' + (t ? 'Edytuj numer' : 'Nowy numer służbowy') + '</h3>' +
      '<label for="phN">Numer telefonu</label><input id="phN" type="tel" inputmode="tel" placeholder="np. 600 100 200" value="' + esc(t ? t.num : '') + '">' +
      '<div class="fg"><div><label for="phO">Operator</label><select id="phO">' + OP.map(function (o) { return '<option' + (t && t.op === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="phP">Taryfa lub abonament</label><input id="phP" value="' + esc(t ? t.plan : '') + '" placeholder="np. Firma 50 GB"></div></div>' +
      '<div class="fg"><div><label for="phC">Koszt miesięcznie (zł)</label><input id="phC" type="number" inputmode="decimal" min="0" step="0.01" value="' + esc(t && t.cost ? t.cost : '') + '"></div>' +
      '<div><label for="phS">Status</label><select id="phS">' + ST.map(function (s) { return '<option' + (t && t.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="fg"><div><label for="phM">Urządzenie (model)</label><input id="phM" value="' + esc(t ? t.model : '') + '" placeholder="np. Samsung Galaxy A54"></div>' +
      '<div><label for="phI">IMEI (15 cyfr)</label><input id="phI" inputmode="numeric" maxlength="20" value="' + esc(t ? t.imei : '') + '"></div></div>' +
      '<label for="phW">Przypisany do</label><select id="phW">' + whoOpts(t) + '</select>' +
      '<div id="phWNw" style="display:none"><label for="phWN">Nazwa osoby</label><input id="phWN" value="' + esc(t ? t.whoN : '') + '"></div>' +
      '<label for="phD">Od kiedy ma numer</label><input id="phD" type="date" value="' + esc(t && t.since ? t.since : TODAY) + '">' +
      '<label for="phT">Uwagi</label><textarea id="phT" rows="2" placeholder="Nie wpisuj PIN ani PUK">' + esc(t ? t.note : '') + '</textarea>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="phOk">Zapisz</button><button class="btn g" id="phX">Anuluj</button>' + (t ? '<button class="btn g" id="phDel" style="margin-left:auto">Usuń z rejestru</button>' : '') + '</div>');
    var sel = K.el('phW'), shw = function () { K.el('phWNw').style.display = sel.value === '__other' ? '' : 'none'; }; sel.onchange = shw; shw();
    K.el('phX').onclick = close;
    if (t) K.el('phDel').onclick = function () { if (!confirm('Usunąć numer ' + fmt(t.num) + ' z rejestru? Historia też zniknie.')) return; S.biz.phn = list().filter(function (x) { return x !== t; }); audit('Telefon: usunięto numer', fmt(t.num)); save(); close(); view(K.el('view')); toast('Usunięto z rejestru'); };
    K.el('phOk').onclick = function () {
      var num = K.el('phN').value.trim(), d = digits(num);
      if (d.length < 9) { toast('Wpisz poprawny numer (co najmniej 9 cyfr)'); K.el('phN').focus(); return; }
      if (list().some(function (x) { return x !== t && key(x.num) === key(num); })) { toast('Taki numer już jest w rejestrze'); K.el('phN').focus(); return; }
      var im = K.el('phI').value.replace(/\s/g, ''); if (im && !/^\d{15}$/.test(im)) { toast('IMEI ma 15 cyfr albo zostaw puste'); K.el('phI').focus(); return; }
      var w = sel.value, who = w && w !== '__other' ? w : '', whoN = w === '__other' ? K.el('phWN').value.trim() : '';
      if (w === '__other' && !whoN) { toast('Wpisz nazwę osoby'); K.el('phWN').focus(); return; }
      var rec = { num: fmt(num), op: K.el('phO').value, plan: K.el('phP').value.trim(), cost: K.num(K.el('phC').value) || 0, model: K.el('phM').value.trim(), imei: im, who: who, whoN: whoN, since: K.el('phD').value || TODAY, st: K.el('phS').value, note: K.el('phT').value.trim() };
      if (t) {
        var ch = []; if (rec.who !== t.who || rec.whoN !== t.whoN) ch.push('przypisanie: ' + (holder(t) || 'nikt') + ' → ' + (rec.who ? pName(rec.who) : rec.whoN || 'nikt')); if (rec.st !== t.st) ch.push('status: ' + t.st + ' → ' + rec.st); if (rec.model !== t.model) ch.push('urządzenie: ' + (rec.model || '—')); if (rec.num !== t.num) ch.push('numer: ' + t.num + ' → ' + rec.num);
        Object.keys(rec).forEach(function (k) { t[k] = rec[k]; }); if (ch.length) log(t, 'Zmiana: ' + ch.join('; ')); audit('Telefon: zmiana', rec.num);
      } else {
        rec.id = K.id('ph'); rec.log = []; list().unshift(rec); log(rec, 'Dodano do rejestru' + (rec.who || rec.whoN ? ', przypisano: ' + (rec.who ? pName(rec.who) : rec.whoN) : '')); audit('Telefon: dodano numer', rec.num);
      }
      save(); close(); view(K.el('view')); toast('Zapisano');
    };
  }

  /* szybkie przekazanie numeru innej osobie (z zapisem w historii) */
  function give(id) {
    var t = find(id); if (!t) return;
    open('<h3>Przekaż numer ' + esc(fmt(t.num)) + '</h3><p style="color:var(--mut);margin-top:0">Teraz: ' + (holder(t) ? '<b>' + esc(holder(t)) + '</b>' : 'nie przypisano') + '</p>' +
      '<label for="phW2">Komu</label><select id="phW2">' + whoOpts(null) + '</select><div id="phWN2w" style="display:none"><label for="phWN2">Nazwa osoby</label><input id="phWN2"></div>' +
      '<label for="phD2">Od kiedy</label><input id="phD2" type="date" value="' + TODAY + '">' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="phOk2">Przekaż</button><button class="btn g" id="phX2">Anuluj</button></div>');
    var sel = K.el('phW2'), shw = function () { K.el('phWN2w').style.display = sel.value === '__other' ? '' : 'none'; }; sel.onchange = shw;
    K.el('phX2').onclick = close;
    K.el('phOk2').onclick = function () {
      var w = sel.value, who = w && w !== '__other' ? w : '', whoN = w === '__other' ? K.el('phWN2').value.trim() : '';
      if (w === '__other' && !whoN) { toast('Wpisz nazwę osoby'); return; }
      var from = holder(t) || 'nikt', to = who ? pName(who) : whoN || 'nikt';
      t.who = who; t.whoN = whoN; t.since = K.el('phD2').value || TODAY; t.st = who || whoN ? 'W użyciu' : 'Zapas';
      log(t, 'Przekazano: ' + from + ' → ' + to); audit('Telefon: przekazanie ' + fmt(t.num), from + ' → ' + to); save(); close(); view(K.el('view')); toast('Numer przekazany: ' + to);
    };
  }

  function hist(id) {
    var t = find(id); if (!t) return;
    open('<h3>Historia numeru ' + esc(fmt(t.num)) + '</h3>' + ((t.log || []).length ? '<div style="max-height:320px;overflow:auto;font-size:14px">' + t.log.map(function (l) { return '<div style="margin:6px 0">' + K.date(l.d) + ' <b>' + esc(l.w) + '</b>: ' + esc(l.x) + '</div>'; }).join('') + '</div>' : '<p>Brak wpisów.</p>') +
      '<div class="row" style="margin-top:12px"><button class="btn g" id="phHX">Zamknij</button></div>');
    K.el('phHX').onclick = close;
  }

  K.panel(ID, 'Telefony i numery', ['Administrator', 'Prezes', 'HR', 'Dyrektor finansowy'], view);
})();
