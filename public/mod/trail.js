/* Ślad czerwonych znaczków: sfera → podsfera → moduł → konkretna sprawa.
   Widok sfery pokazuje przy kafelku modułu licznik i powód (np. „Towary poniżej minimum: 1”),
   przy nagłówku podsfery sumę, a w nagłówku sfery listę miejsc do zrobienia.
   Liczniki w pasku bocznym przy samych modułach dodaje sidebar.js.
   Dane: v15alerts(false) (te same, co dzwonek i znaczki w menu). */
(function () {
  var K = window.bosK; if (!K) return;
  var css = document.createElement('style');
  css.textContent =
    '.sfv .sft .tr-n{flex:none;min-width:22px;height:22px;padding:0 7px;border-radius:11px;background:#dc2626;color:#fff;font:700 12px/22px system-ui;text-align:center;margin-right:2px}' +
    '.sfv .sft .tr-r{display:block;margin-top:3px;font-size:12.5px;line-height:1.3;color:#b91c1c;font-weight:600}' +
    '.sfv .sft.tr-a{border-color:color-mix(in srgb,#dc2626 45%,var(--line))}' +
    '.sfv h3.sfs .tr-h{display:inline-block;margin-left:8px;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#dc2626;color:#fff;font:700 11px/20px system-ui;text-align:center;vertical-align:middle;text-transform:none;letter-spacing:0}' +
    '.sfv .tr-sum{margin:10px 0 2px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,#dc2626 35%,var(--line));background:color-mix(in srgb,#dc2626 6%,var(--card,#fff));font-size:14px;line-height:1.45}' +
    '.sfv .tr-sum b{color:#b91c1c}.sfv .tr-sum button{font:inherit;color:var(--ac);background:none;border:0;padding:6px 2px;min-height:32px;cursor:pointer;text-decoration:underline}' +
    '@media(pointer:coarse){.sfv .tr-sum button{min-height:44px}}';
  document.head.appendChild(css);

  var sel = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function byPanel() {
    var al = []; try { al = v15alerts(false); } catch (e) { }
    var m = {}; al.forEach(function (a) { (m[a.p] = m[a.p] || []).push(a); });
    return m;
  }
  function decorate() {
    var v = K.el('view'), sfv = v && v.querySelector('.sfv'); if (!sfv || sfv.dataset.tr) return;
    sfv.dataset.tr = '1';
    var A = byPanel(), total = 0, where = [];
    sel('.sft[data-sfp]', sfv).forEach(function (t) {
      var p = t.dataset.sfp, L = A[p]; if (!L || !L.length) return;
      total += L.length; t.classList.add('tr-a');
      var nm = (t.querySelector('b') || {}).textContent || p; where.push({ p: p, n: nm, c: L.length });
      var tx = t.querySelector('.tx'); if (tx && !tx.querySelector('.tr-r')) {
        var r = document.createElement('small'); r.className = 'tr-r'; r.textContent = L.slice(0, 2).map(function (a) { return a.t; }).join(' · '); tx.appendChild(r);
      }
      var ar = t.querySelector('.ar'); if (ar) { var b = document.createElement('span'); b.className = 'tr-n'; b.textContent = L.length; b.setAttribute('aria-label', 'Do zrobienia: ' + L.length); t.insertBefore(b, ar); }
    });
    /* nagłówki podsfer: suma własnych kafelków i zagnieżdżonych */
    sel('h3.sfs', sfv).forEach(function (h) {
      var path = h.textContent.replace(/\s+\d+$/, ''), n = 0, e = h.nextElementSibling;
      while (e) {
        if (e.tagName === 'H3') { if ((e.textContent || '').indexOf(path + ' › ') !== 0) break; }
        else sel('.sft.tr-a .tr-n', e).forEach(function (x) { n += +x.textContent || 0; });
        e = e.nextElementSibling;
      }
      if (n) { var c = document.createElement('span'); c.className = 'tr-h'; c.textContent = n; c.setAttribute('aria-label', 'Do zrobienia: ' + n); h.appendChild(c); }
    });
    /* podsumowanie pod tytułem sfery */
    if (total) {
      var hd = sfv.querySelector('.sfh'), s = document.createElement('div'); s.className = 'tr-sum'; s.setAttribute('role', 'status');
      s.innerHTML = '<b>Do zrobienia: ' + total + '.</b> Zacznij od: ' + where.map(function (w, i) { return (i ? ', ' : '') + '<button type="button" data-trp="' + w.p + '">' + (window.esc ? esc(w.n) : w.n) + (w.c > 1 ? ' (' + w.c + ')' : '') + '</button>'; }).join('');
      if (hd) hd.insertAdjacentElement('afterend', s);
      s.addEventListener('click', function (e) { var b = e.target.closest('[data-trp]'); if (!b) return; var t = sfv.querySelector('.sft[data-sfp="' + b.dataset.trp + '"]'); if (t) t.click(); });
    }
  }
  var tm = 0, ob = new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; try { decorate(); } catch (e) { if (window.console) console.warn('trail', e); } }, 60); });
  var start = function () { ob.observe(document.body, { childList: true, subtree: true }); decorate(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
