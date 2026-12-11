/* „Chcę zrobić” + termin „do kiedy”.
   - „Dodaj do mojej listy” pyta o termin (Dziś / Jutro / Za tydzień / własna data / bez terminu),
   - na „Mojej liście” termin można zmienić w wierszu,
   - własne zadania i procedury firmy też można dodać do swojej listy (S.biz.wlo),
   - pozycje z terminem i bez trafiają do „Moich zadań” (źródło „Chcę zrobić”) oraz do kalendarza
     (bez terminu: grupa „Bez terminu”).
   Dane: S.biz.wl = [{k, r, due}] (akcje z katalogu), S.biz.wlo = [{o, r, due}] (własne zadania firmy). */
(function () {
  var K = window.bosK; if (!K) return;
  var wl = function () { return (S.biz.wl = S.biz.wl || []); };
  var wlo = function () { return (S.biz.wlo = S.biz.wlo || []); };
  var mineWl = function () { return wl().filter(function (x) { return x.r === S.role && WTD[x.k]; }); };
  var ownOf = function (id) { return (S.biz.own || []).filter(function (x) { return x.id === id; })[0]; };
  var mineWo = function () { return wlo().filter(function (x) { return x.r === S.role && ownOf(x.o); }); };
  var plus = function (n) { var d = new Date(TODAY + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  var rel = function (d) {
    if (!d) return '';
    if (d < TODAY) return '<small class="wd-st bad">po terminie</small>';
    if (d === TODAY) return '<small class="wd-st">dziś</small>';
    if (d === plus(1)) return '<small class="wd-st">jutro</small>';
    return '';
  };

  /* ---- styl ---- */
  var st = document.createElement('style');
  st.textContent = '.wd-due{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--mut);flex-wrap:wrap}' +
    '.wd-due input[type=date]{width:auto;min-height:40px;max-width:100%}' +
    '.wd-st{font-weight:600;color:var(--mut)}.wd-st.bad{color:var(--bad)}' +
    '@media(pointer:coarse){.wd-due input[type=date]{min-height:44px}}' +
    '.wd-ch{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.wd-ch .btn{min-height:44px}';
  document.head.appendChild(st);

  /* ---- okno „Do kiedy?” ---- */
  function ask(title, cb) {
    var h = '<h3>Do kiedy?</h3><p style="color:var(--mut);margin-top:0">' + esc(title) + '</p>' +
      '<div class="wd-ch" data-keep><button type="button" class="btn g sm" data-wd="' + plus(0) + '">Dziś</button>' +
      '<button type="button" class="btn g sm" data-wd="' + plus(1) + '">Jutro</button>' +
      '<button type="button" class="btn g sm" data-wd="' + plus(7) + '">Za tydzień</button></div>' +
      '<label for="wdD">Własny termin</label><div data-keep><input type="date" id="wdD" min="' + TODAY + '" style="max-width:100%"></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" id="wdOk">Dodaj do listy</button>' +
      '<button class="btn g" id="wdNo">Bez terminu</button><button class="btn g" id="wdX">Anuluj</button></div>';
    open(h);
    var inp = K.el('wdD');
    document.querySelectorAll('[data-wd]').forEach(function (b) { b.onclick = function () { inp.value = b.dataset.wd; document.querySelectorAll('[data-wd]').forEach(function (x) { x.classList.toggle('g', x !== b); }); }; });
    K.el('wdOk').onclick = function () { var d = inp.value; if (!d) { toast('Wybierz termin albo „Bez terminu”'); inp.focus(); return; } close(); cb(d); };
    K.el('wdNo').onclick = function () { close(); cb(''); };
    K.el('wdX').onclick = close;
    inp.focus();
  }

  /* ---- przechwycenie „Dodaj do mojej listy” (zanim zadziała wersja bez terminu) ---- */
  function capture(e) {
    var b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b) return;
    var D = b.dataset;
    if (D.aw !== undefined) {
      e.stopPropagation(); e.preventDefault();
      var k = +D.aw;
      if (mineWl().some(function (x) { return x.k === k; })) { toast('Już jest na Twojej liście'); return; }
      ask(WTD[k][1], function (d) { wl().push({ k: k, r: S.role, due: d }); save(); window.wtdp(); toast(d ? 'Dodano do listy, termin: ' + d : 'Dodano do listy (bez terminu)'); });
    } else if (D.oa !== undefined) {
      e.stopPropagation(); e.preventDefault();
      var o = ownOf(D.oa); if (!o) return;
      if (mineWo().some(function (x) { return x.o === o.id; })) { toast('Już jest na Twojej liście'); return; }
      ask(o.t, function (d) { wlo().push({ o: o.id, r: S.role, due: d }); save(); window.wtdp(); toast(d ? 'Dodano do listy, termin: ' + d : 'Dodano do listy (bez terminu)'); });
    } else if (D.woRun !== undefined) {
      e.stopPropagation(); e.preventDefault();
      var t = document.querySelector('#owBox [data-ow="' + D.woRun + '"]'); if (t) t.click();
    } else if (D.woDel !== undefined) {
      e.stopPropagation(); e.preventDefault();
      S.biz.wlo = wlo().filter(function (x) { return !(x.o === D.woDel && x.r === S.role); }); save(); window.wtdp();
    }
  }

  function dateCtl(val, aria, attr, key) {
    return '<span class="wd-due" data-keep><label>Do kiedy <input type="date" value="' + esc(val || '') + '" ' + attr + '="' + esc(key) + '" aria-label="' + esc(aria) + '"></label>' + rel(val) + '</span>';
  }

  /* ---- dekoracja widoku „Chcę zrobić” ---- */
  function decorate(v) {
    /* terminy przy akcjach z katalogu */
    v.querySelectorAll('button[data-dw]').forEach(function (del) {
      var row = del.closest('.dis'); if (!row || row.querySelector('.wd-due')) return;
      var k = +del.dataset.dw, e = mineWl().filter(function (x) { return x.k === k; })[0]; if (!e) return;
      var btns = del.parentElement; btns.insertAdjacentHTML('beforebegin', dateCtl(e.due, 'Do kiedy: ' + WTD[k][1], 'data-wdk', k));
    });
    /* własne zadania firmy: przycisk „Do mojej listy” */
    v.querySelectorAll('#owBox [data-ow]').forEach(function (b) {
      var id = b.dataset.ow, host = b.parentElement; if (!host || host.querySelector('[data-oa]')) return;
      if (mineWo().some(function (x) { return x.o === id; })) return;
      b.insertAdjacentHTML('afterend', ' <button class="btn g sm" data-oa="' + esc(id) + '">Do mojej listy</button>');
    });
    /* własne zadania firmy na mojej liście */
    var heads = [].slice.call(v.querySelectorAll('h3.sec')), hl = heads.filter(function (h) { return /Moja lista/.test(h.textContent); })[0], hc = heads.filter(function (h) { return /Co chcesz zrobić/.test(h.textContent); })[0];
    var mo = mineWo();
    if (hl && hc && mo.length && !v.querySelector('.wd-own')) {
      var empty = hl.nextElementSibling; if (empty && /Lista jest pusta/.test(empty.textContent)) empty.remove();
      mo.forEach(function (x) {
        var o = ownOf(x.o), d = document.createElement('div'); d.className = 'dis wd-own'; d.style.cssText = 'justify-content:space-between;gap:8px;flex-wrap:wrap';
        d.innerHTML = '<span><b>' + esc(o.t) + '</b> <small style="color:var(--mut)">' + ((o.steps || []).length ? 'procedura, ' + o.steps.length + ' kr.' : 'zadanie firmy') + '</small></span>' +
          dateCtl(x.due, 'Do kiedy: ' + o.t, 'data-wdo', x.o) +
          '<span><button class="btn sm" data-wo-run="' + esc(x.o) + '">Zrób to</button> <button class="btn g sm" data-wo-del="' + esc(x.o) + '">Usuń</button></span>';
        hc.parentNode.insertBefore(d, hc);
      });
    }
  }

  function onChange(e) {
    var t = e.target; if (!t || t.type !== 'date') return;
    if (t.dataset.wdk !== undefined) { var x = mineWl().filter(function (y) { return y.k === +t.dataset.wdk; })[0]; if (x) { x.due = t.value; save(); var s = t.closest('.wd-due'); var o = s.querySelector('.wd-st'); if (o) o.remove(); s.insertAdjacentHTML('beforeend', rel(t.value)); } }
    else if (t.dataset.wdo !== undefined) { var z = mineWo().filter(function (y) { return y.o === t.dataset.wdo; })[0]; if (z) { z.due = t.value; save(); var s2 = t.closest('.wd-due'); var o2 = s2.querySelector('.wd-st'); if (o2) o2.remove(); s2.insertAdjacentHTML('beforeend', rel(t.value)); } }
  }

  var prev = window.wtdp;
  window.wtdp = function () {
    prev.apply(this, arguments);
    var v = K.el('view'); if (!v) return;
    if (!v.__wd) { v.__wd = 1; v.addEventListener('click', capture, true); v.addEventListener('change', onChange); }
    try { decorate(v); } catch (er) { if (window.console) console.warn('wtdue', er); }
  };

  /* ---- Moje zadania ---- */
  var cmp = function (x, y) { return (x.st === 'Gotowe') - (y.st === 'Gotowe') || (x.due || '9999').localeCompare(y.due || '9999'); };
  function wtdRows() {
    var r = [];
    mineWl().forEach(function (x) { r.push({ k: 'wl', t: WTD[x.k][1], due: x.due || '', st: 'Do zrobienia', src: 'Chcę zrobić', kind: 'wtd', rec: x }); });
    mineWo().forEach(function (x) { var o = ownOf(x.o); r.push({ k: 'wo', t: o.t, due: x.due || '', st: 'Do zrobienia', src: 'Chcę zrobić · zadanie firmy', kind: 'wtd', rec: x }); });
    return r;
  }
  var omr = window.mtkRows;
  if (typeof omr === 'function') {
    window.mtkRows = mtkRows = function () {
      var R = omr.apply(this, arguments), m = typeof me === 'function' ? me() : null;
      var mine = (m || !MTK.who) ? wtdRows() : [];
      if (!mine.length) return R;
      return { n: R.n || S.role, rows: R.rows.concat(mine).sort(cmp) };
    };
  }
  var omp = window.mtkp;
  if (typeof omp === 'function') {
    window.mtkp = mtkp = function () {
      omp.apply(this, arguments);
      var v = K.el('view'); if (!v) return;
      var all = mtkRows().rows, nW = all.filter(function (r) { return r.kind === 'wtd'; }).length;
      /* filtr źródła „Chcę zrobić” */
      if (nW) {
        var anchor = v.querySelector('[data-mtk="src:prj"]');
        if (anchor && !v.querySelector('[data-mtk="src:wtd"]')) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm' + (MTK.src === 'wtd' ? '' : ' g'); b.style.minHeight = '40px';
          b.setAttribute('data-mtk', 'src:wtd'); b.setAttribute('aria-pressed', MTK.src === 'wtd' ? 'true' : 'false'); b.textContent = 'Chcę zrobić (' + nW + ')';
          b.onclick = function () { MTK.src = 'wtd'; mtkp(); }; anchor.parentNode.appendChild(b);
        }
      }
      v.querySelectorAll('[data-mtko]').forEach(function (b) {
        var r = all[+b.dataset.mtko]; if (!r || (r.k !== 'wl' && r.k !== 'wo')) return;
        var row = b.closest('.dis'); if (!row || row.querySelector('.wd-due')) return;
        var sm = row.querySelector('small'); if (sm && !r.due) sm.insertAdjacentHTML('beforeend', ' · <i>bez terminu</i>');
        b.textContent = 'Zrób teraz';
        b.onclick = function () {
          if (r.k === 'wl') { S.biz.wl = wl().filter(function (x) { return x !== r.rec; }); save(); runW(r.rec.k); }
          else if (window.bosOwnRun) { window.bosOwnRun(ownOf(r.rec.o)); }
        };
        var key = r.k === 'wl' ? r.rec.k : r.rec.o;
        b.insertAdjacentHTML('beforebegin', dateCtl(r.due, 'Do kiedy: ' + r.t, r.k === 'wl' ? 'data-wdk' : 'data-wdo', key));
        var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn g sm'; ok.style.minHeight = '40px'; ok.textContent = 'Zrobione';
        ok.onclick = function () { if (r.k === 'wl') S.biz.wl = wl().filter(function (x) { return x !== r.rec; }); else S.biz.wlo = wlo().filter(function (x) { return x !== r.rec; }); save(); toast('Zdjęto z listy'); mtkp(); };
        b.parentNode.insertBefore(ok, b.nextSibling);
      });
      if (!v.__wdc) { v.__wdc = 1; v.addEventListener('change', onChange); }
    };
  }

  /* ---- kalendarz ---- */
  var oci = window.calItems;
  if (typeof oci === 'function') {
    window.calItems = calItems = function () {
      var L = oci.apply(this, arguments);
      mineWl().forEach(function (x) { L.push({ d: x.due || '', t: WTD[x.k][1], src: 'Chcę zrobić', go: 'wtd' }); });
      mineWo().forEach(function (x) { L.push({ d: x.due || '', t: ownOf(x.o).t, src: 'Chcę zrobić', go: 'wtd' }); });
      return L;
    };
  }
})();
