/* „Chcę zrobić”: własne zadania i procedury firmy (kroki, każdy z możliwym przejściem do panelu). */
(function () {
  var K = window.bosK;
  var list = function () { return S.biz.own = S.biz.own || []; };
  var uid = function () { return 'o' + Date.now().toString(36) + Math.floor(Math.random() * 1e3); };
  var pn = function (id) { var p = PANELS.filter(function (x) { return x[0] === id; })[0]; return p ? p[1] : ''; };
  var panelOpts = function (cur) { var al = allowed(); return '<option value="">— bez przejścia —</option>' + PANELS.filter(function (p) { return al.indexOf(p[0]) >= 0; }).map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === cur ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join(''); };
  var key = function (id) { return 'bos_proc_' + (S.id || '') + '_' + id; };
  var done = function (id) { try { return JSON.parse(K.get(key(id)) || '[]'); } catch (e) { return []; } };

  /* ---- okno procedury: co robić krok po kroku ---- */
  function run(o) {
    var steps = o.steps || [], d = done(o.id);
    var h = '<h3>' + esc(o.t) + '</h3>' + (o.d ? '<p style="color:var(--mut);white-space:pre-wrap">' + esc(o.d) + '</p>' : '');
    if (steps.length) {
      h += '<ol style="padding-left:0;list-style:none;margin:12px 0">' + steps.map(function (s, i) {
        return '<li class="bos-chk" style="align-items:flex-start"><input type="checkbox" id="prc' + i + '" data-st="' + i + '"' + (d.indexOf(i) >= 0 ? ' checked' : '') + '><label for="prc' + i + '" style="flex:1;margin:0"><b>' + (i + 1) + '.</b> ' + esc(s.t) + '</label>' + (s.p && pn(s.p) ? '<button type="button" class="btn g sm" data-go="' + s.p + '">Otwórz: ' + esc(pn(s.p)) + '</button>' : '') + '</li>';
      }).join('') + '</ol><div id="prcS" role="status" style="font-size:13px;color:var(--mut)"></div>';
    }
    h += '<div class="row" style="margin-top:14px">' + (o.p && pn(o.p) ? '<button class="btn" id="prcGo">Otwórz: ' + esc(pn(o.p)) + '</button>' : '') + (steps.length ? '<button class="btn g" id="prcRs">Zacznij od nowa</button>' : '') + '<button class="btn g" id="prcX">Zamknij</button></div>';
    open(h);
    var upd = function () {
      var n = document.querySelectorAll('[data-st]:checked').length, t = K.el('prcS'); if (t) t.textContent = 'Zrobione: ' + n + ' z ' + steps.length + (n === steps.length ? '. Procedura zakończona.' : '');
    };
    document.querySelectorAll('[data-st]').forEach(function (c) { c.onchange = function () { var a = []; document.querySelectorAll('[data-st]:checked').forEach(function (x) { a.push(+x.dataset.st); }); K.set(key(o.id), JSON.stringify(a)); upd(); }; });
    document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { close(); K.go(b.dataset.go); }; });
    K.el('prcX').onclick = close;
    if (K.el('prcGo')) K.el('prcGo').onclick = function () { close(); K.go(o.p); };
    if (K.el('prcRs')) K.el('prcRs').onclick = function () { K.set(key(o.id), '[]'); run(o); };
    if (steps.length) upd();
  }

  window.bosOwnRun = run;

  /* ---- edycja ---- */
  function edit(id) {
    var o = list().filter(function (x) { return x.id === id; })[0] || { id: uid(), t: '', d: '', p: '', steps: [] }, isNew = !list().some(function (x) { return x.id === o.id; });
    var steps = (o.steps || []).map(function (s) { return { t: s.t, p: s.p || '' }; });
    var draw = function () {
      K.el('owS').innerHTML = steps.map(function (s, i) {
        return '<div class="row" style="margin:6px 0;align-items:center"><span style="width:22px">' + (i + 1) + '.</span><input style="flex:2;min-width:140px" data-sx="' + i + '" value="' + esc(s.t) + '" aria-label="Krok ' + (i + 1) + '"><select style="flex:1;min-width:120px" data-sp="' + i + '" aria-label="Panel do kroku ' + (i + 1) + '">' + panelOpts(s.p) + '</select><button type="button" class="btn g sm" data-sd="' + i + '" aria-label="Skasuj krok ' + (i + 1) + '">✕</button></div>';
      }).join('');
      document.querySelectorAll('[data-sx]').forEach(function (e) { e.oninput = function () { steps[+e.dataset.sx].t = e.value; }; });
      document.querySelectorAll('[data-sp]').forEach(function (e) { e.onchange = function () { steps[+e.dataset.sp].p = e.value; }; });
      document.querySelectorAll('[data-sd]').forEach(function (e) { e.onclick = function () { steps.splice(+e.dataset.sd, 1); draw(); }; });
    };
    open('<h3>' + (isNew ? 'Nowe zadanie lub procedura' : 'Edycja') + '</h3><div class="bos-note" style="font-size:13px">Wpisz, co pracownik ma zrobić. Dodaj kroki, jeśli to procedura. Każdy krok może otwierać właściwą zakładkę aplikacji.</div>' +
      '<label for="owT">Nazwa (np. „Rozliczyć budowę po odbiorze”)</label><input id="owT" value="' + esc(o.t) + '">' +
      '<label for="owD">Opis, na co zwrócić uwagę</label><textarea id="owD" style="width:100%;min-height:70px">' + esc(o.d || '') + '</textarea>' +
      '<label for="owP">Po kliknięciu „Zrób to” otwórz zakładkę (gdy nie ma kroków)</label><select id="owP">' + panelOpts(o.p) + '</select>' +
      '<h3 class="sec">Kroki procedury</h3><div id="owS"></div><div class="row"><button type="button" class="btn g sm" id="owA">Dodaj krok</button></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="owOk">Gotowe</button><button class="btn g" id="owX">Anuluj</button></div>');
    draw();
    K.el('owA').onclick = function () { steps.push({ t: '', p: '' }); draw(); var i = document.querySelectorAll('[data-sx]'); if (i.length) i[i.length - 1].focus(); };
    K.el('owX').onclick = close;
    K.el('owOk').onclick = function () {
      var t = K.el('owT').value.trim(); if (!t) { toast('Wpisz nazwę'); K.el('owT').focus(); return; }
      o.t = t; o.d = K.el('owD').value.trim(); o.p = K.el('owP').value; o.steps = steps.filter(function (s) { return s.t.trim(); }).map(function (s) { return { t: s.t.trim(), p: s.p }; });
      if (isNew) list().push(o);
      save(); close(); wtdp();
    };
  }

  var prev = window.wtdp;
  window.wtdp = function () {
    prev.apply(this, arguments);
    var v = K.el('view'); if (!v || K.el('owBox')) return;
    var L = list(), b = document.createElement('div'); b.id = 'owBox';
    b.innerHTML = '<h3 class="sec" style="margin-top:0">Zadania i procedury firmy</h3>' +
      (L.length ? L.map(function (o) { return '<div class="dis" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><span><b>' + esc(o.t) + '</b>' + ((o.steps || []).length ? ' <small style="color:var(--mut)">procedura, ' + o.steps.length + ' kroków</small>' : '') + '</span><span><button class="btn sm" data-ow="' + o.id + '">Zrób to</button> <button class="btn g sm" data-oe="' + o.id + '">Edytuj</button> <button class="btn g sm" data-od="' + o.id + '">Usuń</button></span></div>'; }).join('') : '<div class="dis">Nie ma jeszcze własnych zadań. Dodaj pierwsze albo całą procedurę krok po kroku.</div>') +
      '<div class="row" style="margin:8px 0 18px"><button class="btn sm" id="owNew">Dodaj własne zadanie lub procedurę</button></div>';
    var first = v.querySelector('h3.sec'); v.insertBefore(b, first || null);
    K.el('owNew').onclick = function () { edit(''); };
    b.querySelectorAll('[data-ow]').forEach(function (x) { x.onclick = function () { var o = list().filter(function (y) { return y.id === x.dataset.ow; })[0]; if (!o) return; if (!(o.steps || []).length && o.p && !o.d) { K.go(o.p); return; } run(o); }; });
    b.querySelectorAll('[data-oe]').forEach(function (x) { x.onclick = function () { edit(x.dataset.oe); }; });
    b.querySelectorAll('[data-od]').forEach(function (x) { x.onclick = function () { var o = list().filter(function (y) { return y.id === x.dataset.od; })[0]; if (!o || !confirm('Usunąć „' + o.t + '” z listy firmy?')) return; S.biz.own = list().filter(function (y) { return y.id !== o.id; }); save(); wtdp(); }; });
  };
})();
