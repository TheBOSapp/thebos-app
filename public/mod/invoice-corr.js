/* Automatyczna numeracja faktur i faktury korygujące (KOR). */
(function () {
  var K = window.bosK;
  var pat = function () { return S.biz.invNum = Object.assign({ inv: 'FV/{NNN}/{RRRR}', kor: 'KOR/{NNN}/{RRRR}' }, S.biz.invNum || {}); };
  var esc2 = function (x) { return x.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); };
  var r2 = function (x) { return Math.round((+x || 0) * 100) / 100; };

  /* wzór: {N}, {NN}, {NNN}... to numer kolejny z zerami, {RRRR} rok, {RR} rok dwucyfrowo, {MM} miesiąc */
  function build(p, date) {
    var y = String(date || TODAY).slice(0, 4), m = String(date || TODAY).slice(5, 7), width = 1, src = '';
    p.split(/(\{N+\}|\{RRRR\}|\{RR\}|\{MM\})/).forEach(function (s) {
      if (!s) return;
      if (/^\{N+\}$/.test(s)) { width = s.length - 2; src += '(\\d+)'; }
      else if (s === '{RRRR}') src += y; else if (s === '{RR}') src += y.slice(2); else if (s === '{MM}') src += m;
      else src += esc2(s);
    });
    var parts = p.split(/(\{N+\}|\{RRRR\}|\{RR\}|\{MM\})/);
    return {
      re: new RegExp('^' + src + '$'),
      make: function (n) { return parts.map(function (s) { return /^\{N+\}$/.test(s) ? ('0000000000' + n).slice(-Math.max(width, String(n).length)) : s === '{RRRR}' ? y : s === '{RR}' ? y.slice(2) : s === '{MM}' ? m : s; }).join(''); }
    };
  }
  var patOf = function (kind) { var p = pat(); if (kind === 'inv' || kind === 'kor') return p[kind]; var f = (p.series || []).filter(function (x) { return 's:' + x.k === kind; })[0]; return f ? f.pat : p.inv; };
  var mine = function (v, kind) { return kind === 'kor' ? !!v.kor && v.type === 'sprzedażowa' : !v.kor && v.type === 'sprzedażowa'; };
  function seqs(kind, date) {
    var b = build(patOf(kind), date), out = [];
    INV().forEach(function (v) { if (!mine(v, kind)) return; var m = String(v.id || '').match(b.re); if (m) out.push(+m[1]); });
    return { b: b, list: out };
  }
  function nextNumber(kind, date) { var s = seqs(kind, date); return s.b.make((s.list.length ? Math.max.apply(null, s.list) : 0) + 1); }
  function check(kind) {
    var s = seqs(kind), max = s.list.length ? Math.max.apply(null, s.list) : 0, have = {}, gaps = [], dup = {};
    s.list.forEach(function (n) { have[n] = (have[n] || 0) + 1; });
    for (var i = 1; i <= max; i++) if (!have[i]) gaps.push(s.b.make(i));
    Object.keys(have).forEach(function (n) { if (have[n] > 1) dup[s.b.make(+n)] = have[n]; });
    return { gaps: gaps, dup: dup, last: max ? s.b.make(max) : '' };
  }
  function dupAll(v, idx) { return INV().some(function (o, i) { return i !== idx && o.type === v.type && String(o.id).trim() && String(o.id).trim() === String(v.id || '').trim(); }); }

  /* ---- okno korekty ---- */
  var REASONS = ['Błąd w cenie lub ilości', 'Zwrot towaru lub usługi', 'Rabat lub bonifikata', 'Błąd w danych nabywcy', 'Inna przyczyna'];
  function diffItems(before, after) {
    var out = [];
    after.forEach(function (a, i) {
      var b = before[i] || { qty: 0, price: 0 }, nb = r2((+b.qty || 0) * (+b.price || 0)), na = r2((+a.qty || 0) * (+a.price || 0));
      if (nb === na && (+a.qty === +b.qty) && (+a.price === +b.price)) return;
      var it = Object.assign({}, a, { n: (a.n || '') + ' (korekta)' });
      if (+a.price === +b.price) { it.qty = r2((+a.qty || 0) - (+b.qty || 0)); it.price = +a.price || 0; }
      else { it.qty = 1; it.price = r2(na - nb); it.u = a.u || 'szt.'; }
      out.push(it);
    });
    return out;
  }
  function korDialog(idx) {
    var o = INV()[idx]; if (!o) return;
    var items = (o.items || []).map(function (i) { return JSON.parse(JSON.stringify(i)); }), before = (o.items || []).map(function (i) { return JSON.parse(JSON.stringify(i)); });
    var tot = function () { var d = diffItems(before, items), S2 = window.bosInvDoc.sums(window.bosInvDoc.lines({ items: d, rate: o.rate })); return { d: d, t: S2.t }; };
    open('<h3>Faktura korygująca do ' + esc(o.id) + '</h3><div class="bos-note" style="font-size:13px">Wpisz, jak faktura ma wyglądać <b>po korekcie</b>. Aplikacja policzy różnicę. Korekta powstaje jako robocza: sprawdzisz ją i zatwierdzisz.</div>' +
      '<div class="fg"><div><label for="kkR">Przyczyna korekty</label><select id="kkR">' + REASONS.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></div><div><label for="kkD">Data wystawienia korekty</label><input id="kkD" type="date" value="' + TODAY + '"></div></div>' +
      '<label for="kkN">Opis przyczyny (widoczny na korekcie)</label><input id="kkN">' +
      (items.length ? '<div><table class="tb"><tr><th>Pozycja</th><th>Przed</th><th>Ilość po</th><th>Cena netto po</th></tr>' + items.map(function (it, i) { return '<tr><td>' + esc(it.n) + '</td><td>' + (+it.qty || 0) + ' × ' + (+it.price || 0) + '</td><td><input type="number" step="any" style="width:80px" data-kq="' + i + '" value="' + (+it.qty || 0) + '"></td><td><input type="number" step="any" style="width:100px" data-kp="' + i + '" value="' + (+it.price || 0) + '"></td></tr>'; }).join('') + '</table></div>' : '<p>Faktura nie ma pozycji, więc korekta dotyczy tylko danych.</p>') +
      '<div id="kkS" role="status" style="margin:10px 0;font-weight:600"></div><div class="row"><button class="btn" id="kkOk">Utwórz korektę</button><button class="btn g" id="kkX">Anuluj</button></div>');
    var show = function () { var t = tot().t; K.el('kkS').textContent = 'Różnica: netto ' + K.zl(t.net) + ', VAT ' + K.zl(t.vat) + ', brutto ' + K.zl(t.gross); };
    document.querySelectorAll('[data-kq]').forEach(function (e) { e.onchange = function () { items[+e.dataset.kq].qty = +e.value || 0; show(); }; });
    document.querySelectorAll('[data-kp]').forEach(function (e) { e.onchange = function () { items[+e.dataset.kp].price = +e.value || 0; show(); }; });
    show(); K.el('kkX').onclick = close;
    K.el('kkOk').onclick = function () {
      var d = tot(), date = K.el('kkD').value || TODAY;
      if (!d.d.length && K.el('kkR').value !== 'Błąd w danych nabywcy' && !K.el('kkN').value.trim()) { toast('Nie zmieniono żadnej pozycji. Wpisz opis przyczyny albo zmień ilość lub cenę.'); return; }
      var c = Object.assign({}, JSON.parse(JSON.stringify(o)), {
        id: o.type === 'sprzedażowa' ? nextNumber('kor', date) : '', issue: date, due: date, items: d.d, net: d.t.net, vat: d.t.vat, gross: d.t.gross, draft: true, st: 'do zapłaty', ksef: '', note: 'Korekta do ' + o.id, pays: undefined, corrBy: undefined,
        kor: { of: o.id, ofIssue: o.issue, ofKsef: o.ksef || '', reason: K.el('kkR').value, note: K.el('kkN').value.trim(), before: before, after: items }
      });
      /* od 1.01.2027 korekta faktury dla firmy (z NIP) powstaje w KSeF, także gdy pierwotna była poza nim */
      if (window.bosKsef && window.bosKsef.required() && c.type === 'sprzedażowa' && String(c.nip || '').replace(/\D/g, '')) c.ksOn = 'tak';
      if (c.ks) c.ks = { on: true, st: 'Do wysłania' }; delete c.pays; delete c.corrBy;
      (o.corrBy = o.corrBy || []).push(c.id || '(bez numeru)');
      INV().unshift(c); save(); close(); invoices(); toast('Utworzono korektę (robocza). Sprawdź ją i zatwierdź.');
      invForm(JSON.parse(JSON.stringify(INV()[0])), 0);
    };
  }

  /* ---- sprawdzenie numeracji ---- */
  function checkDialog() {
    var a = check('inv'), k = check('kor'), L = function (c, name) { return '<h3 class="sec">' + name + '</h3><div>Ostatni numer: <b>' + esc(c.last || 'brak') + '</b></div>' + (c.gaps.length ? '<div class="bad">Brakuje numerów: ' + c.gaps.slice(0, 30).map(esc).join(', ') + (c.gaps.length > 30 ? '…' : '') + '</div>' : '<div class="ok">Bez luk.</div>') + (Object.keys(c.dup).length ? '<div class="bad">Powtórzone: ' + Object.keys(c.dup).map(function (x) { return esc(x) + ' (' + c.dup[x] + '×)'; }).join(', ') + '</div>' : ''); };
    open('<h3>Numeracja faktur sprzedażowych</h3>' + L(a, 'Faktury') + L(k, 'Korekty') + '<div class="bos-note" style="font-size:13px;margin-top:10px">Sprawdzane są numery pasujące do wzoru z „Wygląd i dane firmy” w bieżącym okresie. Luki mogą wynikać z usuniętych faktur roboczych. Faktury zatwierdzone powinny mieć numery bez luk.</div><div class="row" style="margin-top:12px"><button class="btn g" id="nkX">Zamknij</button></div>');
    K.el('nkX').onclick = close;
  }

  /* ---- formularz faktury ---- */
  var prevForm = window.invForm;
  window.invForm = function (v, idx) {
    var orig = v; prevForm(v, idx);
    var sh = document.getElementById('sheetc'), idEl = sh && sh.querySelector('[data-h="id"]'), tEl = sh && sh.querySelector('[data-h="type"]'); if (!idEl || !tEl || sh.querySelector('#ivDup')) return;
    var auto = '', note = document.createElement('small'); note.id = 'ivDup'; note.className = 'bad'; note.setAttribute('role', 'status'); idEl.insertAdjacentElement('afterend', note);
    var warn = function () { var cur = { type: tEl.value, id: idEl.value }; note.textContent = dupAll(cur, idx) ? 'Faktura o takim numerze już istnieje.' : ''; };
    var dateEl = sh.querySelector('[data-h="issue"]');
    var SER = (pat().series || []);
    var kindNow = function () { var se = sh.querySelector('[data-h="series"]'); return se && se.value ? 's:' + se.value : (orig.kor ? 'kor' : 'inv'); };
    if (SER.length && idx < 0 && !orig.kor) {
      idEl.parentNode.insertAdjacentHTML('beforebegin', '<div><label for="ivSer">Seria numeracji</label><select id="ivSer" data-h="series"><option value="">Podstawowa</option>' + SER.map(function (x) { return '<option value="' + esc(x.k) + '"' + (orig.series === x.k ? ' selected' : '') + '>' + esc(x.k) + ': ' + esc(x.pat) + '</option>'; }).join('') + '</select></div>');
      sh.querySelector('#ivSer').addEventListener('change', function () { idEl.value = ''; auto = ''; fill(); });
    }
    var fill = function () {
      if (idx >= 0) return;
      if (tEl.value === 'sprzedażowa' && (!idEl.value || idEl.value === auto)) { auto = nextNumber(kindNow(), (dateEl && dateEl.value) || TODAY); idEl.value = auto; }
      else if (tEl.value !== 'sprzedażowa' && auto && idEl.value === auto) { idEl.value = ''; auto = ''; }
      warn();
    };
    tEl.addEventListener('change', fill); idEl.addEventListener('input', warn); fill(); warn();
    var old = sh.querySelector('#v12k'); if (old) old.remove();
    var n12 = sh.querySelector('#v12n'); if (n12) n12.onclick = function () { tEl.value = 'sprzedażowa'; idEl.value = nextNumber(kindNow(), (dateEl && dateEl.value) || TODAY); auto = idEl.value; warn(); toast('Nadano numer ' + idEl.value); };
    var he = sh.querySelector('#he');
    if (idx >= 0 && !orig.draft && !orig.kor && he && !sh.querySelector('#kkOpen')) {
      he.insertAdjacentHTML('beforebegin', '<button type="button" class="btn g" id="kkOpen">Wystaw korektę</button>');
      K.el('kkOpen').onclick = function () { korDialog(idx); };
    }
    if (orig.kor) sh.querySelector('.fg').insertAdjacentHTML('beforebegin', '<div class="bos-note" style="font-size:13px;margin-bottom:8px"><b>Faktura korygująca</b> do ' + esc(orig.kor.of) + ' z ' + esc(orig.kor.ofIssue || '') + '. Przyczyna: ' + esc(orig.kor.reason) + (orig.kor.note ? ', ' + esc(orig.kor.note) : '') + '. Pozycje to różnice względem faktury pierwotnej.</div>');
    else if ((orig.corrBy || []).length) sh.querySelector('.fg').insertAdjacentHTML('beforebegin', '<div class="bos-note" style="font-size:13px;margin-bottom:8px">Ta faktura została skorygowana: ' + orig.corrBy.map(esc).join(', ') + '.</div>');
  };

  K.watch(function () {
    if (!K.ready() || S.panel !== 'inv') return;
    var seg = K.el('ksF'); if (!seg || K.el('ivNum')) return;
    seg.insertAdjacentHTML('beforeend', '<button type="button" class="btn g sm" id="ivNum">Numeracja</button>');
    K.el('ivNum').onclick = checkDialog;
  });
  window.bosNum = { nextNumber: nextNumber, check: check, build: build, diffItems: diffItems };
})();
