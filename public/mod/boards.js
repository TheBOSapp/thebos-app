/* Tablice z przeciąganiem (lejek, rekrutacja), pasek stanu magazynowego i kalendarz nieobecności.
   Widoki w bos.html tylko wołają te funkcje; dane i zapis zostają po ich stronie. */
(function () {
  var css = document.createElement('style');
  css.textContent =
    '@media(max-width:700px){.of-view text{font-size:16px}}' +
    '.sm-ch{grid-column:1/-1;flex:1 0 100%;display:grid;gap:6px;padding:12px;border:1px solid var(--line);border-radius:16px;font-size:13px}.sm-ch>div{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,2fr) auto;gap:8px;align-items:center}' +
    '.sm-ch i{display:block;height:12px;border-radius:6px;background:var(--bg);overflow:hidden}.sm-ch b{display:block;height:100%;background:var(--ac)}.sm-ch b.neg{background:var(--bad)}.sm-ch em{font-style:normal;text-align:right;white-space:nowrap}' +
    '.bd-drag{cursor:grab}.bd-drag:active{cursor:grabbing}.bd-over{outline:2px dashed var(--ac);outline-offset:-2px}' +
    'html body .stg.bd{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:6px;overflow:visible}html body .stg.bd.fun{grid-template-columns:repeat(5,minmax(0,1fr)) repeat(2,minmax(0,.85fr))}' +
    'html body .stg.bd .col{min-width:0;padding:6px}html body .stg.bd .col>b{font-size:13px}html body .stg.bd .tk{overflow-wrap:break-word;hyphens:auto;padding:8px;font-size:13px}.bd-sum{display:block;font-weight:600}' +
    'html body .stg.bd .tk .row{gap:4px;flex-wrap:wrap}html body .stg.bd .tk .btn{min-width:0;width:auto;padding:0 6px;font-size:13px}html body .stg.bd .tk .row{flex-wrap:nowrap}' +
    '@media(max-width:700px){.cal-r{grid-template-columns:minmax(70px,88px) repeat(var(--d),minmax(0,1fr));gap:1px}.cal-r>span{font-size:11px}.cal-r>small{font-size:10px;letter-spacing:-.3px;white-space:nowrap;overflow:visible}}' +
    '@media(max-width:900px){html body .stg.bd,html body .stg.bd.fun{grid-template-columns:minmax(0,1fr)}html body .stg.bd .col.nil{padding:8px 10px}}' +
    '.st-bar{display:block;position:relative;height:6px;max-width:130px;min-width:60px;margin-top:4px;border-radius:3px;background:var(--line);overflow:hidden}' +
    '.st-bar i{display:block;height:100%;background:var(--ok)}.st-bar.low i{background:var(--bad)}.st-bar.mid i{background:#e08a00}' +
    '.st-bar u{position:absolute;top:0;bottom:0;width:2px;background:var(--ink);opacity:.45}' +
    '.cal-h{display:flex;align-items:center;gap:8px;margin-bottom:8px}.cal-h b{min-width:150px;text-align:center}' +
    '.cal-r{display:grid;grid-template-columns:minmax(90px,150px) repeat(var(--d),minmax(0,1fr));gap:2px;align-items:center;margin-bottom:2px}' +
    '.cal-r>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.cal-r>small{text-align:center;color:var(--mut);font-size:11px;overflow:hidden}' +
    '.cal-r>i{display:block;height:20px;border-radius:4px;background:var(--bg)}.cal-r>i.we{background:var(--line)}.cal-r>i.now{box-shadow:inset 0 0 0 1px var(--ac)}' +
    '.cal-r>i.w,.cal-k i.w{background:#a8dcc0}.cal-r>i.u,.cal-k i.u{background:var(--ac)}.cal-r>i.c,.cal-k i.c{background:#e08a00}.cal-r>i.o,.cal-k i.o{background:#8e5cf7}' +
    '.cal-r>i.p,.cal-k i.p{background:repeating-linear-gradient(45deg,var(--ac) 0 3px,transparent 3px 6px)}' +
    '.cal-k{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--mut);margin-top:8px}.cal-k i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}';
  document.head.appendChild(css);

  /* karty [data-drag] przeciągane na kolumny [data-drop]; na ekranie dotykowym zostają przyciski na kartach */
  window.bosBoard = function (root, move) {
    if (!root) return;
    var id = null;
    var col = function (e) { return e.target.closest && e.target.closest('[data-drop]'); };
    var clear = function () { root.querySelectorAll('.bd-over').forEach(function (x) { x.classList.remove('bd-over'); }); };
    root.querySelectorAll('[data-drag]').forEach(function (c) { c.draggable = true; c.classList.add('bd-drag'); });
    root.ondragstart = function (e) { var c = e.target.closest('[data-drag]'); if (!c) return; id = c.dataset.drag; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); };
    root.ondragover = function (e) { var t = col(e); if (id === null || !t) return; e.preventDefault(); clear(); t.classList.add('bd-over'); };
    root.ondragend = function () { id = null; clear(); };
    root.ondrop = function (e) { var t = col(e); if (id === null || !t) return; e.preventDefault(); var x = id; id = null; clear(); move(x, t.dataset.drop); };
  };

  /* pasek: pełny przy trzykrotności minimum, kreska pokazuje minimum */
  window.bosStock = function (qty, min) {
    if (!(+min > 0)) return '';
    var full = Math.max(min * 3, 1), k = qty < min ? 'low' : qty < min * 1.5 ? 'mid' : '';
    return '<span class="st-bar ' + k + '" role="img" aria-label="Stan ' + qty + ', minimum ' + min + '"><i style="width:' + Math.max(0, Math.min(100, qty / full * 100)) + '%"></i><u style="left:' + (min / full * 100) + '%"></u></span>';
  };

  var MIES = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
  var KIND = { 'Wypoczynkowy': 'u', 'Na żądanie': 'u', 'Chorobowy': 'c', 'Okolicznościowy': 'o' };
  var shift = 0;                               /* przesunięcie o miesiące (na telefonie: o 10 dni) */
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* people: nazwiska; leaves: wnioski urlopowe; times: wpisy czasu pracy {who, d} */
  window.bosCal = function (el, today, people, leaves, times) {
    if (!el) return;
    var narrow = window.innerWidth < 700, t = new Date(today + 'T12:00:00'), days = [], title, i, x;
    if (narrow) {
      x = new Date(t); x.setDate(x.getDate() - 2 + shift * 10);
      for (i = 0; i < 10; i++) { days.push(new Date(x)); x.setDate(x.getDate() + 1); }
      title = days[0].getDate() + '.' + String(days[0].getMonth() + 1).padStart(2, '0') + ' – ' + days[9].getDate() + '.' + String(days[9].getMonth() + 1).padStart(2, '0');
    } else {
      x = new Date(t.getFullYear(), t.getMonth() + shift, 1, 12);
      title = MIES[x.getMonth()] + ' ' + x.getFullYear();
      var m = x.getMonth();
      while (x.getMonth() === m) { days.push(new Date(x)); x.setDate(x.getDate() + 1); }
    }
    var esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var worked = {}; (times || []).forEach(function (w) { worked[w.who + '|' + w.d] = 1; });
    var head = '<div class="cal-r" aria-hidden="true"><span></span>' + days.map(function (d) { return '<small>' + d.getDate() + '</small>'; }).join('') + '</div>';
    var rows = people.map(function (n) {
      return '<div class="cal-r"><span title="' + esc(n) + '">' + esc(n) + '</span>' + days.map(function (d) {
        var s = iso(d), we = d.getDay() === 0 || d.getDay() === 6, c = we ? 'we' : '', tip = '';
        var l = (leaves || []).find(function (z) { return z.who === n && z.st !== 'Odrzucony' && z.from <= s && z.to >= s; });
        if (l && !we) { c = l.st === 'Oczekuje' ? 'p' : KIND[l.type] || 'o'; tip = l.type + (l.st === 'Oczekuje' ? ', do decyzji' : ''); }
        else if (worked[n + '|' + s]) { c = 'w'; tip = 'Wpis czasu pracy'; }
        return '<i class="' + c + (s === today ? ' now' : '') + '"' + (tip ? ' title="' + esc(n + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + ': ' + tip) + '"' : '') + '></i>';
      }).join('') + '</div>';
    }).join('');
    el.innerHTML = '<div class="chart"><div class="cal-h"><button type="button" class="btn g sm" data-cm="-1" aria-label="Wcześniej">←</button><b>' + title + '</b><button type="button" class="btn g sm" data-cm="1" aria-label="Później">→</button></div>' +
      '<div style="--d:' + days.length + '">' + head + rows + '</div>' +
      '<div class="cal-k"><span><i class="u"></i>Urlop</span><span><i class="c"></i>Chorobowe</span><span><i class="o"></i>Okolicznościowy</span><span><i class="p"></i>Do decyzji</span><span><i class="w"></i>W pracy</span></div></div>';
    el.querySelectorAll('[data-cm]').forEach(function (b) { b.onclick = function () { shift += +b.dataset.cm; window.bosCal(el, today, people, leaves, times); }; });
  };
})();
