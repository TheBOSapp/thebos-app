/* Reakcje na działania użytkownika (jedyne miejsce, które za to odpowiada):
   - powiadomienia: karty z ikoną i kolorem, jedna pod drugą (najwyżej 3), pasek czasu, zamykanie „×” lub przesunięciem,
     opcjonalnie przycisk działania (np. „Cofnij”). API: toast(tekst, {type:'ok'|'err'|'info', action:{label, run}, ms, id})
   - własne okna zamiast systemowych: await bosAsk(pytanie, {ok, danger}), await bosNote(tekst), await bosPrompt(pytanie, wartość)
   - przyciski: najechanie, wciśnięcie, fala po dotknięciu, kółko przy działaniu, które trwa, blokada podwójnego kliknięcia
   Przy „ograniczeniu ruchu” nie ma przesunięć ani fali. */
(function () {
  'use strict';
  if (window.bosToast) return;
  var RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var css = document.createElement('style'); css.id = 'bosFeedback';
  css.textContent = [
    /* powiadomienia */
    '#toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;flex-direction:column;gap:8px;align-items:stretch;width:min(400px,calc(100vw - 24px));pointer-events:none}',
    '@media(min-width:821px){#toast{left:auto;right:20px;transform:none;width:360px}}',
    '@media(max-width:820px){#toast{bottom:calc(84px + env(safe-area-inset-bottom,0px))}body:has(#sheet.on) #toast,body:has(#prcT) #toast{bottom:auto;top:calc(8px + env(safe-area-inset-top,0px))}}',
    '.tst{pointer-events:auto;position:relative;overflow:hidden;display:flex;align-items:center;gap:10px;box-sizing:border-box;flex:none;padding:10px 8px 12px 12px;border:1px solid var(--line);border-radius:16px;background:var(--sf);color:var(--ink);font-size:14px;line-height:1.4;box-shadow:0 12px 32px rgba(0,0,0,.16);touch-action:pan-y}',
    '.tst>i{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font-style:normal;font-weight:800;background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}',
    '.tst{--c:var(--ac)}.tst.ok{--c:#1a7f4b}.tst.err{--c:var(--bad,#c62828)}',
    '.tst>span{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.tst button{flex:none;border:0;background:none;color:var(--acp);font:inherit;font-weight:700;min-height:40px;min-width:40px;padding:0 10px;border-radius:10px;cursor:pointer}',
    '.tst button.tx{color:var(--mut);font-size:18px;font-weight:400;padding:0}',
    '.tst button:hover{background:var(--ctl)}',
    '.tst>b{position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--c);transform-origin:left;opacity:.55}',
    /* własne okna */
    'dialog.ask{box-sizing:border-box;width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:22px;border:1px solid var(--line);border-radius:20px;background:var(--sf);color:var(--ink);box-shadow:0 24px 60px rgba(0,0,0,.28)}',
    'dialog.ask::backdrop{background:rgba(10,12,16,.42);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}',
    'dialog.ask p{margin:0 0 18px;white-space:pre-line;font-size:15px;line-height:1.5}',
    'dialog.ask input{box-sizing:border-box;width:100%;margin:0 0 18px;min-height:44px}',
    'dialog.ask .row{justify-content:flex-end;gap:8px}dialog.ask .btn{min-height:44px}',
    'html dialog.ask .btn.danger{background:var(--bad,#c62828);color:#fff}',
    /* pola formularzy */
    '.fb-note{margin:4px 2px 0;font-size:12.5px;line-height:1.35;color:var(--bad,#c62828)}.fb-note.ok{color:#1a7f4b}',
    'html body input.fb-bad,html body select.fb-bad,html body textarea.fb-bad{border-color:var(--bad,#c62828)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--bad,#c62828) 18%,transparent)!important}',
    'html body input.fb-ok{border-color:#1a7f4b!important}',
    'input[type=checkbox]{-webkit-appearance:none;appearance:none;box-sizing:border-box;display:inline-grid;place-content:center;width:20px!important;height:20px!important;min-width:20px;max-width:20px;flex:none;padding:0;border:1.6px solid color-mix(in srgb,var(--ink) 40%,transparent);border-radius:6px;background:var(--sf);cursor:pointer;vertical-align:middle;transition:background-color .15s,border-color .15s,transform .12s}',
    'input[type=checkbox]::before{content:"";width:10px;height:5px;margin-top:-2px;border-left:2.2px solid #fff;border-bottom:2.2px solid #fff;transform:rotate(-45deg) scale(0);transition:transform .18s cubic-bezier(.2,.9,.3,1.6)}',
    'input[type=checkbox]:checked,input[type=checkbox]:indeterminate{background:var(--ac);border-color:var(--ac)}input[type=checkbox]:checked::before{transform:rotate(-45deg) scale(1)}input[type=checkbox]:indeterminate::before{height:0;margin-top:0;border-left:0;transform:scale(1)}',
    'input[type=checkbox]:active{transform:scale(.88)}input[type=checkbox]:disabled{opacity:.5;cursor:default}',
    'input[type=checkbox]:focus-visible{outline:2px solid var(--ac);outline-offset:2px}',
    '@media(prefers-reduced-motion:reduce){input[type=checkbox],input[type=checkbox]::before{transition:none}}',
    /* przyciski */
    'html .btn,html .bnav button,html #tbar button{transition:transform .16s cubic-bezier(.2,.8,.2,1),background-color .18s,border-color .18s,box-shadow .18s,opacity .18s,filter .18s;-webkit-tap-highlight-color:transparent}',
    'html .btn:active,html #side .nav:active,html .bnav button:active,html #tbar button:active{transform:scale(.96)}',
    '@media(hover:hover){html .btn:not(.g):not(.seg>.btn):hover{filter:brightness(1.07);box-shadow:0 6px 16px color-mix(in srgb,var(--ac) 28%,transparent);transform:translateY(-1px)}html .btn:not(.g):not(.seg>.btn):active{transform:translateY(0) scale(.96);box-shadow:none}html .btn.g:not(.seg>.btn):hover,html #tbar button:hover{filter:brightness(.97)}}',
    '.btn:disabled{opacity:.55;cursor:default;pointer-events:none}',
    '.btn.is-busy{color:transparent!important;position:relative;pointer-events:none}.btn.is-busy::after{content:"";position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2px solid var(--busy,#fff);border-right-color:transparent;animation:fb-spin .7s linear infinite}.btn.g.is-busy{--busy:var(--ink)}',
    '@keyframes fb-spin{to{transform:rotate(360deg)}}',
    '.fb-rip{position:fixed;overflow:hidden;pointer-events:none;z-index:70}.fb-rip>i{position:absolute;border-radius:50%;background:currentColor}',
    '@media(prefers-reduced-motion:reduce){html .btn,html .btn:hover,html .btn:active,html .bnav button:active,html #tbar button:active{transform:none!important}.btn.is-busy::after{animation-duration:2s!important}}'
  ].join('\n');
  document.head.appendChild(css);

  var anim = function (el, frames, opt) { if (el.animate) return el.animate(RM.matches ? [{ opacity: frames[0].opacity }, { opacity: frames[frames.length - 1].opacity }] : frames, opt); };

  /* ---------- powiadomienia ---------- */
  var lastBtn = null, lastAt = 0;
  var ERR = /^(nie |brak |błąd|popraw|podaj|wpisz|wybierz|uzupełnij|zaznacz|najpierw|nieprawidłow|za )|nie udało|niepoprawn|nieprawidłow|nie można/i;
  var OK = /(zapisan|dodan|usunię|przywróc|wysłan|zatwierdz|skopiow|utworz|opłac|przyjęt|wydan|zamknię|gotow|oznaczon|zmienion|odłożon|cofnię|wycofan|odrzucon|pobran|zapisano|zaimportow|wczytan)/i;
  var ICON = { ok: '✓', err: '!', info: 'i' };
  var muted = false;

  function box() {
    var b = document.getElementById('toast');
    if (!b) { b = document.createElement('div'); b.id = 'toast'; document.body.appendChild(b); }
    return b;
  }
  function shake(btn) {
    if (btn && btn.isConnected && !RM.matches && btn.animate) btn.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 320 });
  }
  function drop(t, dir) {
    if (!t || t.dataset.out) return; t.dataset.out = '1';
    var rm = function () { if (t.parentNode) t.parentNode.removeChild(t); };
    var a = anim(t, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: dir ? 'translateX(' + dir * 110 + '%)' : 'translateY(8px) scale(.96)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
    if (a) a.onfinish = rm; setTimeout(rm, 300);
  }
  function toast(message, o) {
    o = o || {};
    if (muted) return null;
    /* np. ekran logowania podmienia treść komunikatu o błędnym haśle */
    var d = { message: String(message == null ? '' : message) };
    document.dispatchEvent(new CustomEvent('bos:toast', { detail: d }));
    var type = o.type || (ERR.test(d.message) ? 'err' : OK.test(d.message) ? 'ok' : 'info');
    var b = box(), live = [].filter.call(b.children, function (x) { return !x.dataset.out; });
    /* ten sam komunikat nie mnoży się, tylko odnawia */
    live.forEach(function (x) { if (x.dataset.msg === d.message || (o.id && x.id === o.id)) { x.dataset.out = '1'; b.removeChild(x); } });
    live = [].filter.call(b.children, function (x) { return !x.dataset.out; });
    while (live.length > 2) drop(live.shift());
    var t = document.createElement('div'); t.className = 'tst ' + type; t.dataset.msg = d.message; if (o.id) t.id = o.id;
    t.innerHTML = '<i aria-hidden="true">' + ICON[type] + '</i><span>' + esc(d.message) + '</span>' +
      (o.action ? '<button type="button" class="ta"' + (o.action.id ? ' id="' + o.action.id + '"' : '') + '>' + esc(o.action.label) + '</button>' : '') +
      '<button type="button" class="tx" aria-label="Zamknij powiadomienie">×</button><b></b>';
    b.appendChild(t);
    anim(t, [{ opacity: 0, transform: 'translateY(16px) scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.25,1.15)' });
    var ms = o.ms || Math.min(7000, Math.max(type === 'err' ? 4500 : 2800, 1800 + d.message.length * 45));
    var left = ms, from = Date.now(), timer = setTimeout(function () { drop(t); }, ms);
    var bar = t.querySelector('b'), pa = bar.animate && !RM.matches ? bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: ms, fill: 'forwards' }) : null;
    var hold = function () { if (!timer) return; clearTimeout(timer); timer = 0; left -= Date.now() - from; if (pa) pa.pause(); };
    var go = function () { if (timer) return; from = Date.now(); timer = setTimeout(function () { drop(t); }, Math.max(1200, left)); if (pa) pa.play(); };
    t.addEventListener('mouseenter', hold); t.addEventListener('mouseleave', go);
    t.addEventListener('focusin', hold); t.addEventListener('focusout', go);
    t.querySelector('.tx').onclick = function () { drop(t); };
    if (o.action) t.querySelector('.ta').onclick = function () { drop(t); o.action.run(); };
    var sx = null, dx = 0;
    t.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; sx = e.clientX; dx = 0; hold(); try { t.setPointerCapture(e.pointerId); } catch (x) { } });
    t.addEventListener('pointermove', function (e) { if (sx === null) return; dx = e.clientX - sx; t.style.transform = 'translateX(' + dx + 'px)'; t.style.opacity = Math.max(.3, 1 - Math.abs(dx) / 240); });
    var end = function () { if (sx === null) return; sx = null; if (Math.abs(dx) > 80) drop(t, dx > 0 ? 1 : -1); else { t.style.transform = t.style.opacity = ''; go(); } };
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
    if (type === 'err' && Date.now() - lastAt < 500) { shake(lastBtn); markField(d.message); }
    return t;
  }
  window.bosToast = toast;

  /* ---------- formularze: błąd pod polem, zielony znacznik przy poprawnym numerze ---------- */
  var SKIPW = /^(wpisz|podaj|wybierz|uzupełnij|zaznacz|popraw|brak|najpierw|nieprawidłow|niepoprawn|przynajmniej|większ|mniejsz|oraz|albo|jest|pole)/;
  function labelOf(f) {
    var l = f.id && document.querySelector('label[for="' + f.id + '"]');
    if (!l) l = f.closest('label') || (f.previousElementSibling && f.previousElementSibling.tagName === 'LABEL' ? f.previousElementSibling : f.parentNode.querySelector(':scope>label'));
    return ((l && l.textContent) || f.getAttribute('aria-label') || f.placeholder || '').toLowerCase();
  }
  function note(f, text, ok) {
    var n = f.__note;
    if (!text) { if (n) n.remove(); f.__note = null; f.classList.remove('fb-bad', 'fb-ok'); f.removeAttribute('aria-invalid'); return; }
    if (!n || !n.isConnected) { n = f.__note = document.createElement('div'); f.insertAdjacentElement('afterend', n); }
    n.className = 'fb-note' + (ok ? ' ok' : ''); n.textContent = (ok ? '✓ ' : '') + text;
    f.classList.toggle('fb-bad', !ok); f.classList.toggle('fb-ok', !!ok);
    if (ok) f.removeAttribute('aria-invalid'); else f.setAttribute('aria-invalid', 'true');
  }
  function fields() {
    var root = document.querySelector('#sheet.on #sheetc') || document.getElementById('view');
    return root ? [].filter.call(root.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]),select,textarea'), function (f) { return f.getClientRects().length && !f.disabled; }) : [];
  }
  /* pole wskazujemy tylko wtedy, gdy jego podpis pasuje do treści komunikatu */
  function markField(message) {
    var stems = String(message).toLowerCase().split(/[^a-ząćęłńóśźż-]+/).filter(function (w) { return w.length >= 3 && !SKIPW.test(w); }).map(function (w) { return w.slice(0, Math.min(6, Math.max(3, w.length - 2))); });
    if (!stems.length) return;
    var wrong = /popraw|nieprawidłow|niepoprawn/i.test(message), best = null, score = 0;
    fields().forEach(function (f) {
      if (String(f.value).trim() && !wrong) return;
      var l = labelOf(f), n = stems.filter(function (s) { return l.indexOf(s) > -1; }).length;
      if (n > score) { score = n; best = f; }
    });
    if (!best) return;
    note(best, message);
    best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', behavior: RM.matches ? 'auto' : 'smooth' });
    anim(best.__note, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 180 });
  }
  var CHECKS = [
    [/\bnip\b/, function (v) { var d = v.replace(/[\s-]/g, ''); if (!/^\d{10}$/.test(d)) return false; var w = [6, 5, 7, 2, 3, 4, 5, 6, 7], s = 0; for (var i = 0; i < 9; i++) s += w[i] * d[i]; return s % 11 === +d[9]; }, 'NIP poprawny', 'Sprawdź NIP: cyfra kontrolna się nie zgadza.', function (v) { return /^[\d\s-]+$/.test(v); }],
    [/rachunek|iban|konto bankowe|nr konta|numer konta/, function (v) { return !!(window.bosIban && window.bosIban.check(v)); }, 'Numer rachunku poprawny', 'Sprawdź numer rachunku: suma kontrolna się nie zgadza.', function (v) { return /^(PL)?[\d\s]+$/i.test(v); }],
    [/e-?mail/, function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); }, 'Adres poprawny', 'Sprawdź adres e-mail.', function () { return true; }]
  ];
  document.addEventListener('input', function (e) { var f = e.target; if (f.__note) note(f, ''); }, true);
  /* Dopisek pod polem przesuwa resztę formularza. „change” przychodzi już przy wciśnięciu na innym elemencie,
     więc czekamy do końca kliknięcia, inaczej pierwsze kliknięcie obok pola przepada. */
  var pressed = false, waiting = [], off = 0;
  function release() { clearTimeout(off); off = 0; pressed = false; var w = waiting; waiting = []; w.forEach(function (run) { setTimeout(run, 0); }); }
  ['pointerdown', 'mousedown'].forEach(function (t) { document.addEventListener(t, function () { clearTimeout(off); off = setTimeout(release, 1500); pressed = true; }, true); });
  document.addEventListener('mouseup', function () { clearTimeout(off); off = setTimeout(release, 50); }, true);
  document.addEventListener('click', function () { if (pressed) release(); }, true);
  function check(f) {
    if (!f.isConnected) return;
    var v = String(f.value).trim(); if (!v) return note(f, '');
    var l = labelOf(f);
    for (var i = 0; i < CHECKS.length; i++) {
      var c = CHECKS[i];
      if (c[0].test(l) && c[4](v)) { var ok = c[1](v); return note(f, ok ? c[2] : c[3], ok); }
    }
  }
  document.addEventListener('change', function (e) {
    var f = e.target; if (!f.matches || !f.matches('input[type=text],input[type=email],input:not([type]),textarea,select')) return;
    if (pressed) waiting.push(function () { check(f); }); else check(f);
  }, true);
  window.bosToastMute = function (on) { muted = !!on; };

  /* ---------- własne okna zamiast systemowych ---------- */
  var DANGER = /^\s*(Usunąć|Wycofać|Odrzucić|Skasować|Zastąpić|Wczytać|Przywrócić|Zacząć od nowa|Na pewno)/i;
  function dialog(text, o) {
    return new Promise(function (resolve) {
      var back = document.activeElement, d = document.createElement('dialog'), done = false;
      d.className = 'ask'; d.setAttribute('aria-label', String(text).split(/[.?\n]/)[0]);
      d.innerHTML = '<p>' + esc(text) + '</p>' + (o.value !== undefined ? '<input type="text" aria-label="' + esc(String(text)) + '">' : '') +
        '<div class="row">' + (o.note ? '' : '<button type="button" class="btn g" data-no>' + esc(o.no || 'Anuluj') + '</button>') +
        '<button type="button" class="btn' + (o.danger ? ' danger' : '') + '" data-yes data-dlg="1">' + esc(o.ok || 'Tak') + '</button></div>';
      document.body.appendChild(d);
      var inp = d.querySelector('input'); if (inp) inp.value = o.value;
      var finish = function (yes) {
        if (done) return; done = true;
        var val = inp ? (yes ? inp.value : null) : yes;
        var out = function () { if (d.open) d.close(); d.remove(); if (back && back.isConnected && back.focus) back.focus(); resolve(val); };
        var a = anim(d, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(.96)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
        if (a) { a.onfinish = out; setTimeout(out, 300); } else out();
      };
      d.querySelector('[data-yes]').onclick = function () { finish(true); };
      var no = d.querySelector('[data-no]'); if (no) no.onclick = function () { finish(false); };
      d.addEventListener('cancel', function (e) { e.preventDefault(); finish(false); });
      d.addEventListener('click', function (e) { if (e.target === d) finish(false); });
      /* klawisze zostają w oknie, żeby skróty aplikacji nie zamknęły formularza pod spodem */
      d.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && inp && e.target === inp) { e.preventDefault(); finish(true); } });
      d.showModal();
      anim(d, [{ opacity: 0, transform: 'translateY(14px) scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.9,.25,1.15)' });
      (inp || d.querySelector(o.danger && no ? '[data-no]' : '[data-yes]')).focus();
      if (inp) inp.select();
    });
  }
  /* przycisk mówi, co się stanie: czasownik z pytania („Przywrócić…?” → „Przywróć”) */
  var DO = [['Pominąć', 'Pomiń'], ['Zacząć', 'Zacznij od nowa'], ['Przywrócić', 'Przywróć'], ['Wczytać', 'Wczytaj'], ['Zastąpić', 'Zastąp'], ['Zapisać', 'Zapisz'], ['Dopisać', 'Dopisz'], ['Dodać', 'Dodaj'], ['Przyjąć', 'Przyjmij'], ['Złożyć', 'Złóż'], ['Wysłać', 'Wyślij'], ['Kontynuować', 'Kontynuuj']];
  function verb(text) {
    var best = null, at = -1;
    DO.forEach(function (v) { var i = String(text).lastIndexOf(v[0]); if (i > at) { at = i; best = v; } });
    if (!best) return '';
    var more = /mimo (to|braków)/.test(text) ? ' mimo to' : '';
    return best[1] + more;
  }
  window.bosAsk = function (text, o) { o = o || {}; return dialog(text, { ok: o.ok || verb(text), no: o.no, danger: o.danger === undefined ? DANGER.test(text) : o.danger }); };
  window.bosNote = function (text) { return dialog(text, { note: true, ok: 'OK' }); };
  window.bosPrompt = function (text, value) { return dialog(text, { value: value == null ? '' : String(value), ok: 'Zapisz' }); };

  /* ---------- przyciski ---------- */
  var SKIP = '.seg,[data-no-morph],summary';
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button'); if (!b) return;
    var now = Date.now();
    /* drugie kliknięcie tego samego przycisku głównego w oknie w ciągu 500 ms nie zapisuje drugi raz */
    if (b === lastBtn && now - lastAt < 500 && b.matches('#sheetc .btn:not(.g)') && !b.closest(SKIP)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    lastBtn = b; lastAt = now;
    /* działanie, które trwa (funkcja async), pokazuje kółko na przycisku */
    var own = b.onclick;
    if (!own || own.__fb || !b.classList.contains('btn')) return;
    var w = function (ev) {
      var self = this, r = own.call(self, ev);
      if (r && typeof r.then === 'function') {
        var t = setTimeout(function () { if (self.isConnected && !document.querySelector('dialog.ask[open]')) { self.classList.add('is-busy'); self.setAttribute('aria-busy', 'true'); } }, 150);
        var off = function () { clearTimeout(t); self.classList.remove('is-busy'); self.removeAttribute('aria-busy'); };
        r.then(off, off);
      }
      return r;
    };
    w.__fb = 1; b.onclick = w;
  }, true);

  /* fala od miejsca dotknięcia: osobna warstwa nad przyciskiem, przycisk się nie zmienia */
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch' || RM.matches) return;
    var b = e.target.closest && e.target.closest('.btn,.bnav button'); if (!b || b.disabled || !b.animate) return;
    var r = b.getBoundingClientRect(), s = getComputedStyle(b), size = Math.max(r.width, r.height) * 2.2;
    var l = document.createElement('div'), i = document.createElement('i');
    l.className = 'fb-rip'; l.setAttribute('aria-hidden', 'true');
    l.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;border-radius:' + s.borderRadius + ';color:' + s.color;
    i.style.cssText = 'left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px';
    l.appendChild(i); (b.closest('dialog') || document.body).appendChild(l);
    i.animate([{ transform: 'scale(.1)', opacity: .22 }, { transform: 'scale(1)', opacity: 0 }], { duration: 480, easing: 'ease-out', fill: 'forwards' });
    setTimeout(function () { l.remove(); }, 500);
  }, { capture: true, passive: true });
})();
