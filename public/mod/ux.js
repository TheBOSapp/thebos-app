/* UX: cofnij zamiast „Na pewno?”, kreator pierwszych kroków, ulubione i ostatnio otwarte panele, dostępność. */
(function () {
  var K = window.bosK;

  /* ---- usunięcie bez pytania: wykonuje się od razu, a pasek „Cofnij” przywraca poprzedni stan ---- */
  var DEL = /^(Na pewno usunąć|Usunąć|Wycofać|Odrzucić)/i, nativeConfirm = window.confirm.bind(window), undoT;
  window.confirm = function (msg) {
    if (!DEL.test(String(msg)) || !K.ready() || !S.biz) return nativeConfirm(msg);
    var before; try { before = JSON.stringify(S.biz); } catch (e) { return nativeConfirm(msg); }
    var label = String(msg).replace(/\?.*$/, '').trim();
    setTimeout(function () { undoBar(before, label); }, 0);
    return true;
  };
  function undoBar(before, label) {
    var n = K.el('bosUndo'); if (n) n.remove(); clearTimeout(undoT);
    n = document.createElement('div'); n.id = 'bosUndo'; n.setAttribute('role', 'status');
    n.innerHTML = '<span>Zrobione: ' + esc(label.charAt(0).toLowerCase() + label.slice(1)) + '</span><button type="button" class="btn sm" id="bosUndoB">Cofnij</button>';
    document.body.appendChild(n);
    K.el('bosUndoB').onclick = function () {
      try { S.biz = JSON.parse(before); if (window.bosLogic) window.bosLogic.migrate(S.biz); save(); try { close(); } catch (e) {} renderApp(); toast('Cofnięto'); } catch (e) { toast('Nie udało się cofnąć'); }
      n.remove();
    };
    undoT = setTimeout(function () { n.remove(); }, 10000);
  }

  /* ---- kreator pierwszych kroków ---- */
  function steps() {
    var b = S.biz;
    return [
      ['Uzupełnij dane firmy (NIP, adres, konto)', !!(b.own && (b.own.nip || b.own.name)) || !!(b.biz && b.biz.nip), 'wtd'],
      ['Dodaj pierwszy projekt', PR().length > 0, 'prj'],
      ['Dodaj pierwszą fakturę', INV().length > 0, 'inv'],
      ['Zapisz kopię zapasową', !!K.get('bos_backup_done'), 'eks']
    ];
  }
  function wizard() {
    if (!K.ready() || S.panel !== 'dash' || !S.biz || S.biz.onbDone || S.mode === 'demo' || !K.boss() || K.el('bosWiz') || !K.el('view')) return;
    var L = steps(), done = L.filter(function (x) { return x[1]; }).length;
    if (done === L.length) return;
    var d = document.createElement('div'); d.id = 'bosWiz'; d.className = 'bos-note';
    d.innerHTML = '<div class="bos-line"><b>Pierwsze kroki: ' + done + ' z ' + L.length + '</b><button type="button" class="btn g sm" id="bosWizX">Ukryj</button></div>' + L.map(function (x) { return '<div class="bos-chk"><span aria-hidden="true">' + (x[1] ? '✓' : '○') + '</span><span style="flex:1;' + (x[1] ? 'text-decoration:line-through;opacity:.6' : '') + '">' + x[0] + '</span>' + (x[1] ? '' : '<button type="button" class="btn g sm" data-wz="' + x[2] + '">Zrób to</button>') + '</div>'; }).join('');
    K.el('view').insertBefore(d, K.el('view').firstChild);
    K.el('bosWizX').onclick = function () { S.biz.onbDone = 1; save(); d.remove(); };
    d.querySelectorAll('[data-wz]').forEach(function (b) { b.onclick = function () { if (b.dataset.wz === 'eks') K.set('bos_backup_done', '1'); K.go(b.dataset.wz); }; });
  }

  /* ---- ulubione i ostatnio otwarte ---- */
  var FAV = 'bos_fav', REC = 'bos_rec';
  var rd = function (k) { try { return JSON.parse(K.get(k) || '[]'); } catch (e) { return []; } };
  function title(id) { var p = PANELS.filter(function (x) { return x[0] === id; })[0]; return p ? p[1] : ''; }
  function track() {
    if (!K.ready() || !S.panel || /^(dash|set)$/.test(S.panel) || !title(S.panel)) return;
    var r = rd(REC).filter(function (x) { return x !== S.panel; }); r.unshift(S.panel);
    if (rd(REC)[0] !== S.panel) K.set(REC, JSON.stringify(r.slice(0, 4)));
  }
  /* „Przypięte” są u góry menu, „Ostatnio” na jego końcu: lista „Ostatnio” zmienia się przy każdym
     przejściu, więc u góry przesuwałaby wszystkie pozycje pod nią. */
  function favBox(id, label, html, sig) {
    var box = K.el(id);
    if (box && box.dataset.sig === sig) return null;
    if (box) box.remove();
    if (!html) return null;
    box = document.createElement('div'); box.id = id; box.dataset.sig = sig; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    box.innerHTML = html;
    return box;
  }
  function favWire(box) {
    if (window.bosIcons) box.querySelectorAll('[data-fp]').forEach(function (b) { if (!b.querySelector('.ic')) b.insertAdjacentHTML('afterbegin', window.bosIcons.icon(b.dataset.fp)); });
    box.querySelectorAll('[data-fp]').forEach(function (b) { b.onclick = function () { K.go(b.dataset.fp); }; });
    var fx = box.querySelector('.bos-fx'); if (fx) fx.onclick = function () { K.set('bos_norc', '1'); favs(); if (typeof toast === 'function') toast('Ukryto „Ostatnio”. Przywrócisz je w „Dostosuj menu”.'); };
  }
  function favs() {
    if (!K.ready()) return;
    var side = K.el('side'), first = side && side.querySelector('.nav[data-p]'); if (!side || !first) return;
    var al; try { al = allowed(); } catch (e) { return; }
    var f = rd(FAV).filter(function (x) { return al.indexOf(x) >= 0; }), r = K.get('bos_norc') === '1' ? [] : rd(REC).filter(function (x) { return al.indexOf(x) >= 0 && f.indexOf(x) < 0 && x !== S.panel; }).slice(0, 3);
    var tr = K.el('mntree') || first.parentNode;
    var item = function (id) { return '<button type="button" class="nav' + (id === S.panel ? ' on' : '') + '" data-fp="' + id + '">' + esc(title(id)) + '</button>'; };
    var pinned = favBox('bosFav', 'Przypięte', f.length ? '<div class="bos-fh">★ Przypięte</div>' + f.map(item).join('') : '', f.join() + '|' + S.panel);
    if (pinned) { tr.insertBefore(pinned, tr.firstChild); favWire(pinned); }
    var recent = favBox('bosRec', 'Ostatnio otwarte', r.length ? '<div class="bos-fh bos-fhx"><span>Ostatnio</span><button type="button" class="bos-fx" aria-label="Ukryj sekcję Ostatnio" title="Ukryj Ostatnio (przywrócisz w Dostosuj menu)">✕</button></div>' + r.map(item).join('') : '', r.join() + '|' + S.panel);
    if (recent) { tr.insertBefore(recent, tr.querySelector(':scope>.sb-lock')); favWire(recent); }
    else { var old = K.el('bosRec'), lock = tr.querySelector(':scope>.sb-lock'); if (old && lock && old.nextElementSibling !== lock) tr.insertBefore(old, lock); }
  }
  function star() {
    var h = document.querySelector('.top'); if (!h || !S.panel || /^(dash)$/.test(S.panel) || !title(S.panel) || document.querySelector('.main .bos-star')) return;
    var on = rd(FAV).indexOf(S.panel) >= 0, b = document.createElement('button');
    b.type = 'button'; b.className = 'bos-star'; b.textContent = on ? '★' : '☆'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'); b.title = b.getAttribute('aria-label');
    b.onclick = function () { var a = rd(FAV), i = a.indexOf(S.panel); if (i >= 0) a.splice(i, 1); else a.unshift(S.panel); K.set(FAV, JSON.stringify(a.slice(0, 6))); b.remove(); star(); favs(); };
    (h.firstElementChild || h).appendChild(b);
  }

  /* ---- dostępność ---- */
  function a11y() {
    document.querySelectorAll('button:not([aria-label])').forEach(function (b) {
      if ((b.textContent || '').trim().length > 1 && !/^[×✕x]$/.test(b.textContent.trim())) return;
      var t = (b.textContent || '').trim();
      b.setAttribute('aria-label', b.title || (t === '×' || t === '✕' ? 'Usuń lub zamknij' : t || 'Przycisk'));
    });
    var s = K.el('sheet'); if (s && !s.getAttribute('role')) { s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Okno'); }
    document.querySelectorAll('input:not([aria-label]):not([type=hidden]),select:not([aria-label]),textarea:not([aria-label])').forEach(function (e) {
      if (e.id && document.querySelector('label[for="' + e.id + '"]')) return;
      if (e.closest('label')) return;
      var l = e.previousElementSibling; if (l && l.tagName === 'LABEL' && l.textContent.trim()) { e.setAttribute('aria-label', l.textContent.trim()); return; }
      var p = e.placeholder || e.title; if (p) e.setAttribute('aria-label', p);
    });
  }

  var css = document.createElement('style');
  css.textContent = ':focus-visible{outline:3px solid var(--acc,#0071e3)!important;outline-offset:2px}' +
    '#bosUndo{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:95;display:flex;gap:12px;align-items:center;padding:8px 8px 8px 16px;border-radius:14px;background:var(--ink,#111);color:var(--bg,#fff);box-shadow:0 6px 24px #0005;max-width:92vw}#bosUndo .btn{min-height:40px}' +
    '.bos-fhx{display:flex;align-items:center;justify-content:space-between}.bos-fx{border:0;background:none;color:var(--mut);cursor:pointer;min-width:32px;min-height:32px;border-radius:8px}.bos-fx:hover{background:rgba(0,0,0,.06)}#bosFav{margin:0 0 8px;padding:0 0 8px;border-bottom:1px solid var(--line,#ddd)}.bos-fh{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--mut);margin:6px 12px 2px}' +
    '.top .bos-star{flex:none}.bos-star{background:none;border:0;font-size:22px;line-height:1;margin-left:10px;cursor:pointer;color:var(--acc,#0071e3);min-width:40px;min-height:40px;vertical-align:middle}' +
    '@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}';
  document.head.appendChild(css);

  window.bosFavs = favs;
  K.watch(function () { track(); wizard(); favs(); star(); a11y(); });
})();
