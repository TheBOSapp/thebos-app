/* Tryb prosty: trzy duże przyciski na starcie. Reszta (Dziś na budowie, Urlop, Terminy…) zostaje, tylko zwinięta
   pod „Więcej opcji”. Przyciski niczego nie przepisują: wywołują te same funkcje co dotychczasowe.            */
(function () {
  var K = window.bosK;
  if (!K) return;
  var more = false;
  var st = document.createElement('style');
  st.textContent = [
    '#bosBig{display:grid;gap:12px;margin:0 0 16px}',
    '#bosBig .b3{display:flex;align-items:center;gap:16px;width:100%;min-height:96px;padding:14px 18px;border-radius:22px;border:1px solid var(--line);background:var(--sf);color:var(--ink);text-align:left;font:inherit;box-shadow:var(--sh);cursor:pointer;transition:transform .15s,box-shadow .15s}',
    '#bosBig .b3:active{transform:scale(.98)}',
    '#bosBig .b3 i{flex:none;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font-size:28px;font-style:normal;background:var(--acs)}',
    '#bosBig .b3 span{min-width:0}',
    '#bosBig .b3 b{display:block;font-size:20px;line-height:1.2}',
    '#bosBig .b3 small{display:block;margin-top:2px;font-size:14px;line-height:1.3;color:var(--mut);font-weight:500}',
    '#bosBig .b3.go{background:var(--ac);border-color:var(--ac);color:#fff}',
    '#bosBig .b3.go i{background:rgba(255,255,255,.22)}',
    '#bosBig .b3.go small{color:rgba(255,255,255,.88)}',
    '#bosBig .b3.stop{border:2px solid var(--bad)}',
    '#bosBig .b3.stop i{background:rgba(211,58,44,.12)}',
    '#bosBig .bos-more{min-height:56px;width:100%;line-height:1.25}','#bosBig .bos-more small{display:block;font-weight:500;font-size:13px;color:var(--mut)}',
    'body.bos-simple.bos-dash:not(.bos-more) #bosToday,body.bos-simple.bos-dash:not(.bos-more) #bosXs{display:none!important}',
    '@media(prefers-reduced-motion:reduce){#bosBig .b3{transition:none}}'
  ].join('\n');
  document.head.appendChild(st);

  function build() {
    var t = K.el('bosT'), d = K.el('bosD'), used = {};
    var site = (function () { var p = K.el('bosP'); return p && p.options[p.selectedIndex] ? p.options[p.selectedIndex].text : ''; })();
    var working = !!(t && /Zakończ/.test(t.textContent));
    var pool = {
      work: t && { id: 'work', ic: tic(working ? 'stop' : 'play'), tt: working ? 'Zakończ pracę' : 'Rozpocznij pracę',
        hint: working ? 'Trwa: ' + ((t.querySelector('small') || {}).textContent || '') : (site ? 'Budowa: ' + site : 'Zacznij liczyć godziny'),
        cls: working ? 'stop' : 'go', f: function () { var e = K.el('bosT'); if (e) e.click(); } },
      tasks: K.can('mtk') && { id: 'tasks', ic: tic('doc'), tt: 'Moje zadania', hint: 'Co mam do zrobienia', f: function () { K.go('mtk'); } },
      photo: d && { id: 'photo', ic: tic('camera'), tt: 'Dodaj zdjęcie', hint: 'Wpis do dziennika budowy', f: function () { var e = K.el('bosD'); if (e) e.click(); } },
      leave: K.can('lve') && { id: 'leave', ic: '🌴', tt: 'Urlop / wniosek', hint: 'Złóż wniosek', f: function () { K.go('lve'); } },
      terms: K.can('trm') && { id: 'terms', ic: '📅', tt: 'Terminy', hint: 'Co jest zaplanowane', f: function () { K.go('trm'); } }
    };
    var slots = [['work', 'terms'], ['tasks', 'leave', 'terms'], ['photo', 'leave', 'terms']], out = [];
    slots.forEach(function (s) {
      for (var i = 0; i < s.length; i++) if (pool[s[i]] && !used[s[i]]) { used[s[i]] = 1; out.push(pool[s[i]]); return; }
    });
    return out;
  }

  K.watch(function () {
    var on = document.body.classList.contains('bos-simple') && document.body.classList.contains('bos-dash');
    var cur = K.el('bosBig'), v = K.el('view');
    if (!K.ready() || !on || !v) {
      if (cur) cur.remove();
      document.body.classList.remove('bos-more');
      return;
    }
    document.body.classList.toggle('bos-more', more);
    var items = build();
    var sig = items.map(function (x) { return x.id + '|' + x.tt + '|' + x.hint + '|' + x.cls; }).join('~');
    if (cur && cur.dataset.sig === sig) return;
    if (cur) cur.remove();
    if (!items.length) return;
    var html = '<section id="bosBig" aria-label="Najczęstsze czynności" data-sig="' + sig.replace(/"/g, '&quot;') + '">' +
      items.map(function (x, i) {
        return '<button type="button" class="b3 ' + (x.cls || '') + '" data-b3="' + i + '"><i aria-hidden="true">' + x.ic + '</i><span><b>' + x.tt + '</b><small>' + String(x.hint).replace(/</g, '&lt;') + '</small></span></button>';
      }).join('') +
      '<button type="button" class="btn g bos-more" id="bosMore" aria-expanded="' + more + '">' + (more ? 'Mniej opcji ▴' : 'Więcej opcji ▾<small>urlop, usterki, materiały, raport</small>') + '</button></section>';
    var out = K.el('bosOut');
    if (out) out.insertAdjacentHTML('afterend', html); else v.insertAdjacentHTML('afterbegin', html);
    var box = K.el('bosBig');
    box.querySelectorAll('[data-b3]').forEach(function (b) { b.onclick = items[+b.dataset.b3].f; });
    K.el('bosMore').onclick = function () {
      more = !more;
      document.body.classList.toggle('bos-more', more);
      this.setAttribute('aria-expanded', String(more));
      this.innerHTML = more ? 'Mniej opcji ▴' : 'Więcej opcji ▾<small>urlop, usterki, materiały, raport</small>';
    };
  });
})();
