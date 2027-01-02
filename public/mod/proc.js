/* Procedury firmy: okno kroku, pasek postępu i zwijany znacznik postępu.
   Okno kroku pokazuje: nazwę procedury, postęp (krok x z y i procent), opis „co zrobić”, opcjonalne przejścia
   („Przejdź dalej: <zakładka>” albo link zewnętrzny) oraz przyciski „Zrobione” i „Wstecz”.
   Krok można powtarzać: stała liczba razy (np. „Piętro 3 z 10”) albo „pytaj po każdym razie” (Powtórz / Następny krok).
   Po „Przejdź dalej” okno się zamyka, ale znacznik postępu zostaje na ekranie (zwinięty do pastylki z kółkiem
   postępu i nazwą bieżącego kroku), więc łatwo wrócić do procedury. Znacznik rozwija się do listy kroków
   (kółka: zrobione ✓ / bieżący / następne).
   Dane kroku (w S.biz.own[].steps[]): t (tytuł), d (opis), p (panel), u (link https), rep (liczba powtórzeń),
   ra (pytaj po każdym razie), rl (nazwa powtórzenia). Postęp jest zapisany na tym urządzeniu
   (localStorage bos_procr_<firma>_<id>); stary format (bos_proc_…) jest przenoszony przy pierwszym otwarciu. */
(function () {
  'use strict';
  var K = window.bosK; if (!K || typeof window.bosOwnRun !== 'function') return;
  var legacyRun = window.bosOwnRun;
  var A_KEY = 'bos_procA', T_KEY = 'bos_procTo';

  var pn = function (id) { var p = PANELS.filter(function (x) { return x[0] === id; })[0]; return p ? p[1] : ''; };
  var okP = function (id) { return !!id && !!pn(id) && allowed().indexOf(id) >= 0; };
  var okU = function (u) { return /^https:\/\/[^\s]+\.[^\s]+$/i.test(u || ''); };
  var host = function (u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  var audit = function (a, o) { K.audit('Zmiana', 'Procedury: ' + a, o); };
  var own = function (id) { return (S.biz && S.biz.own || []).filter(function (x) { return x.id === id; })[0]; };

  function stepsOf(o) {
    return (o.steps || []).map(function (s) {
      var rep = Math.max(1, Math.min(99, parseInt(s.rep, 10) || 1));
      return { t: s.t || '', d: s.d || '', p: s.p || '', u: s.u || '', rep: rep, ra: !!s.ra, rl: String(s.rl || '').trim() || 'Powtórzenie' };
    });
  }

  /* ---- stan (na tym urządzeniu) ---- */
  var base = function (id) { return 'bos_procr_' + (S.id || '') + '_' + id; };
  var key = function (id) { return base(id) + (S.uid ? '_' + S.uid : ''); };
  function load(o) {
    var S2 = stepsOf(o), st = null;
    try { st = JSON.parse(K.get(key(o.id)) || 'null'); } catch (e) { st = null; }
    /* postęp zapisany przed podziałem na osoby */
    if (!st && S.uid && K.get(base(o.id))) { try { st = JSON.parse(K.get(base(o.id))); K.set(key(o.id), K.get(base(o.id))); localStorage.removeItem(base(o.id)); } catch (e) { st = null; } }
    if (!st || typeof st !== 'object') {
      st = { c: [], f: [], h: [] };
      var old = []; try { old = JSON.parse(K.get('bos_proc_' + (S.id || '') + '_' + o.id) || '[]'); } catch (e) { old = []; }
      (old || []).forEach(function (i) { if (S2[i]) { st.c[i] = S2[i].ra ? 1 : S2[i].rep; st.f[i] = 1; } });
    }
    st.c = Array.isArray(st.c) ? st.c : []; st.f = Array.isArray(st.f) ? st.f : []; st.h = Array.isArray(st.h) ? st.h : [];
    S2.forEach(function (s, i) { st.c[i] = +st.c[i] || 0; st.f[i] = st.f[i] ? 1 : 0; });
    st.c.length = st.f.length = S2.length; return st;
  }
  var persist = function (o, st) { if (st.h.length > 200) st.h = st.h.slice(-200); K.set(key(o.id), JSON.stringify(st)); report(o, st); };
  /* postęp widoczny kierownikowi (synchronizuje się z danymi firmy) */
  function report(o, st) {
    if (!S.biz || S.pv) return;
    var S2 = stepsOf(o), L = S.biz.procLog = S.biz.procLog || {}, m = typeof me === 'function' ? me() : null, u = S.uid || 'r:' + S.role;
    var e = L[o.id] = L[o.id] || {}, i = cur(S2, st);
    e[u] = { n: m ? m.n : S.role, i: i < 0 ? S2.length : i, of: S2.length, p: pct(S2, st), at: TODAY };
    save();
  }
  var fin = function (s, st, i) { return st.f[i] === 1 || (!s.ra && st.c[i] >= s.rep); };
  function cur(S2, st) { for (var i = 0; i < S2.length; i++) if (!fin(S2[i], st, i)) return i; return -1; }
  function pct(S2, st) {
    var tot = 0, dn = 0;
    S2.forEach(function (s, i) { var u = s.ra ? 1 : s.rep; tot += u; dn += fin(s, st, i) ? u : (s.ra ? 0 : Math.min(st.c[i], s.rep)); });
    return tot ? Math.round(dn / tot * 100) : 0;
  }
  function label(o) {
    var S2 = stepsOf(o); if (!S2.length) return '';
    var st = load(o), i = cur(S2, st), started = st.c.some(function (x) { return x > 0; }) || st.f.some(Boolean);
    if (!started) return '';
    return i < 0 ? 'zakończona' : 'krok ' + (i + 1) + ' z ' + S2.length + ', ' + pct(S2, st) + '%';
  }

  function act(o, kind) {
    var S2 = stepsOf(o), st = load(o), i = cur(S2, st), e;
    if (kind === 'undo') {
      e = st.h.pop(); if (!e || !S2[e.i]) return;
      if (e.sk) st.f[e.i] = 0; else { st.c[e.i] = Math.max(0, st.c[e.i] - 1); if (e.f) st.f[e.i] = 0; }
      persist(o, st); return;
    }
    if (i < 0) return; var s = S2[i];
    if (kind === 'done') { st.c[i]++; st.h.push({ i: i }); }
    else if (kind === 'next') { st.c[i]++; st.f[i] = 1; st.h.push({ i: i, f: 1 }); }
    else if (kind === 'skip') { st.f[i] = 1; st.h.push({ i: i, sk: 1 }); }
    persist(o, st);
    if (cur(S2, st) < 0) audit('Zakończono procedurę', o.t);
  }
  function reset(o) { K.set(key(o.id), JSON.stringify({ c: [], f: [], h: [] })); report(o, load(o)); try { localStorage.removeItem('bos_proc_' + (S.id || '') + '_' + o.id); } catch (e) { } }

  /* ---- styl ---- */
  var css = document.createElement('style');
  css.textContent = '.pc-k{margin:0 0 4px;font-size:13px;color:var(--mut)}' +
    '.pc-bar{height:8px;border-radius:99px;background:color-mix(in srgb,var(--mut) 22%,transparent);overflow:hidden}.pc-bar i{display:block;height:100%;background:var(--ac);border-radius:99px;transition:width .35s var(--ease,ease)}' +
    '.pc-pl{display:flex;justify-content:space-between;font-size:13px;color:var(--mut);margin:6px 0 12px}.pc-pl b{color:var(--ink,inherit)}' +
    '.pc-card{border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:0 0 12px}.pc-card small.pc-n{display:block;color:var(--mut);font-size:12px;letter-spacing:.04em;text-transform:uppercase}' +
    '.pc-card h3{margin:2px 0 6px}.pc-d{white-space:pre-wrap;margin:6px 0 0;line-height:1.5;overflow-wrap:anywhere}' +
    '.pc-chip{display:inline-flex;align-items:center;gap:8px;margin:6px 0 2px;padding:4px 10px;border-radius:99px;background:color-mix(in srgb,var(--ac) 14%,transparent);color:var(--ac);font-weight:600;font-size:13px}' +
    '.pc-dots{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0 0}.pc-dots i{width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--mut) 28%,transparent)}.pc-dots i.on{background:var(--ok)}' +
    '.pc-lk{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0}.pc-lk .btn{min-height:44px;text-decoration:none;display:inline-flex;align-items:center}' +
    '.pc-ac{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0}.pc-ac .btn{min-height:44px}.pc-q{font-size:13px;color:var(--mut);margin:12px 0 0}' +
    '.pc-ft{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.pc-ft .btn{min-height:40px}' +
    '.pc-done{text-align:center;padding:10px 0 4px}.pc-done b{display:block;font-size:20px;margin:6px 0}' +
    /* znacznik postępu */
    '#prcT{position:fixed;z-index:15;right:16px;bottom:16px;width:min(340px,calc(100vw - 32px));background:var(--sf);border:1px solid var(--line);border-radius:18px;box-shadow:0 12px 34px rgba(0,0,0,.16);overflow:hidden;animation:pc-in .28s both}' +
    '@media(max-width:820px){#prcT{left:12px;right:84px;bottom:calc(76px + env(safe-area-inset-bottom,0px));width:auto}}' +
    '@keyframes pc-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
    '#prcT .pc-h{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 12px;background:none;border:0;text-align:left;color:inherit;cursor:pointer;font:inherit}' +
    '#prcT .pc-ht{flex:1;min-width:0}#prcT .pc-ht small{display:block;color:var(--mut);font-size:12px}#prcT .pc-ht b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}' +
    '#prcT .pc-ch{flex:none;color:var(--mut);transition:transform .2s}#prcT.open .pc-ch{transform:rotate(180deg)}' +
    '#prcT .pc-b{display:none;border-top:1px solid var(--line);padding:8px 12px 12px}#prcT.open .pc-b{display:block}' +
    '.pc-l{list-style:none;margin:0;padding:0;max-height:min(44vh,300px);overflow:auto}.pc-l li{position:relative;display:flex;gap:10px;align-items:flex-start;padding:6px 0 10px 0;min-height:34px}' +
    '.pc-l li::before{content:"";position:absolute;left:11px;top:28px;bottom:-4px;width:2px;background:var(--line)}.pc-l li:last-child::before{display:none}' +
    '.pc-c{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;font-size:12px;font-weight:700;color:var(--mut);background:var(--sf);position:relative;z-index:1}' +
    '.pc-l li.ok .pc-c{background:var(--ok);border-color:var(--ok);color:#fff}.pc-l li.now .pc-c{border-color:var(--ac);color:var(--ac);box-shadow:0 0 0 3px color-mix(in srgb,var(--ac) 20%,transparent)}' +
    '.pc-l li span{min-width:0;overflow-wrap:anywhere;font-size:14px;line-height:1.35}.pc-l li.ok span{color:var(--mut)}.pc-l li.now span{font-weight:700}.pc-l li small{display:block;color:var(--mut);font-weight:400;font-size:12px}' +
    '#prcT .pc-ba{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}#prcT .pc-ba .btn{min-height:44px}' +
    '@media(prefers-reduced-motion:reduce){#prcT,.pc-bar i,#prcT .pc-ch{animation:none;transition:none}}@media print{#prcT{display:none}}';
  document.head.appendChild(css);

  /* ---- elementy graficzne ---- */
  function ring(p, size) {
    var r = 15, c = 2 * Math.PI * r, sz = size || 40;
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 40 40" aria-hidden="true" style="flex:none"><circle cx="20" cy="20" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="20" cy="20" r="' + r + '" fill="none" stroke="' + (p >= 100 ? 'var(--ok)' : 'var(--ac)') + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + (c * p / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 20 20)"/><text x="20" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">' + (p >= 100 ? '✓' : p + '%') + '</text></svg>';
  }
  var bar = function (S2, st, i, p) {
    return '<div class="pc-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-label="Postęp procedury"><i style="width:' + p + '%"></i></div>' +
      '<div class="pc-pl"><span>' + (i < 0 ? 'Wszystkie kroki zrobione' : 'Krok ' + (i + 1) + ' z ' + S2.length) + '</span><b>' + p + '%</b></div>';
  };

  /* ---- aktywna procedura (znacznik) ---- */
  function setActive(o) { try { sessionStorage.setItem(A_KEY, JSON.stringify({ b: String(S.id || ''), o: o.id })); } catch (e) { } }
  function getActive() { try { var a = JSON.parse(sessionStorage.getItem(A_KEY) || 'null'); return a && a.b === String(S.id || '') ? own(a.o) : null; } catch (e) { return null; } }
  function clearActive() { try { sessionStorage.removeItem(A_KEY); } catch (e) { } var t = document.getElementById('prcT'); if (t) t.remove(); }

  /* ---- okno kroku ---- */
  function win(o) {
    var S2 = stepsOf(o), st = load(o), i = cur(S2, st), p = pct(S2, st);
    if (!S2.length) { simple(o); return; }
    setActive(o);
    var h = '<p class="pc-k">Procedura</p><h3 style="margin:0 0 10px">' + esc(o.t) + '</h3>' + bar(S2, st, i, p);
    if (i < 0) {
      h += '<div class="pc-done"><div style="font-size:34px" aria-hidden="true">✓</div><b>Procedura zakończona</b><span style="color:var(--mut)">' + (S2.length === 1 ? 'Jedyny krok jest zrobiony.' : 'Wszystkie kroki są zrobione (' + S2.length + ').') + '</span></div>' +
        '<div class="pc-ft"><button class="btn g" id="pcUn">Cofnij ostatni krok</button><button class="btn g" id="pcRs">Zacznij od nowa</button><button class="btn" id="pcX">Zamknij</button></div>';
    } else {
      var s = S2[i], c = st.c[i], links = '', acts = '';
      if (s.p) links += okP(s.p) ? '<button class="btn" id="pcGo">Przejdź dalej: ' + esc(pn(s.p)) + '</button>' : '<span class="pc-q" style="margin:0">Zakładka „' + esc(pn(s.p) || s.p) + '” jest dla Ciebie niedostępna.</span>';
      if (s.u) links += okU(s.u) ? '<a class="btn g" id="pcLk" href="' + esc(s.u) + '" target="_blank" rel="noopener noreferrer">Otwórz link: ' + esc(host(s.u)) + ' ↗</a>' : '';
      var rep = '';
      if (s.ra) rep = c > 0 ? '<div class="pc-chip">' + esc(s.rl) + ' ' + (c + 1) + ' · zrobione: ' + c + '</div>' : '';
      else if (s.rep > 1) rep = '<div class="pc-chip">' + esc(s.rl) + ' ' + (c + 1) + ' z ' + s.rep + '</div>' + (s.rep <= 20 ? '<div class="pc-dots" aria-hidden="true">' + Array.apply(null, Array(s.rep)).map(function (_, k) { return '<i' + (k < c ? ' class="on"' : '') + '></i>'; }).join('') + '</div>' : '');
      var last = S2.every(function (x, k) { return k === i || fin(x, st, k); });
      if (s.ra) acts = '<div class="pc-q" style="margin-top:12px">Zrobione? Wybierz, co dalej.</div><div class="pc-ac"><button class="btn" id="pcNx">Następny krok</button><button class="btn g" id="pcDn">Powtórz: ' + esc(s.rl) + ' ' + (c + 2) + '</button></div>';
      else if (s.rep > 1) acts = '<div class="pc-ac"><button class="btn" id="pcDn">Zrobione: ' + esc(s.rl) + ' ' + (c + 1) + ' z ' + s.rep + '</button><button class="btn g" id="pcSk">Pomiń pozostałe i przejdź dalej</button></div>';
      else acts = '<div class="pc-ac"><button class="btn" id="pcDn">' + (last ? 'Zrobione, zakończ' : 'Zrobione, następny krok') + '</button></div>';
      h += '<div class="pc-card"><small class="pc-n">Krok ' + (i + 1) + ' z ' + S2.length + '</small><h3>' + esc(s.t) + '</h3>' + rep +
        (s.d ? '<p class="pc-d">' + esc(s.d) + '</p>' : (!s.p && !s.u ? '<p class="pc-d" style="color:var(--mut)">Zrób to, co opisuje tytuł kroku, i wybierz „Zrobione”.</p>' : '')) +
        (links ? '<div class="pc-lk">' + links + '</div>' : '') + '</div>' + acts +
        '<div class="pc-ft">' + (st.h.length ? '<button class="btn g" id="pcUn">Wstecz</button>' : '') + '<button class="btn g" id="pcTr">Pokaż postęp</button><button class="btn g" id="pcRs">Zacznij od nowa</button><button class="btn g" id="pcX">Zamknij</button></div>';
    }
    open(h); wire(o); track();
  }
  function wire(o) {
    var on = function (id, f) { var b = K.el(id); if (b) b.onclick = f; };
    var go = function (kind) { return function () { act(o, kind); win(o); try { var b = K.el('pcDn') || K.el('pcNx'); if (b) b.focus(); } catch (e) { } }; };
    on('pcDn', go('done')); on('pcNx', go('next')); on('pcUn', go('undo'));
    on('pcSk', async function () { var S2 = stepsOf(o), st = load(o), i = cur(S2, st); if (i < 0) return; if (await window.bosAsk('Pominąć pozostałe powtórzenia kroku „' + S2[i].t + '”?')) { act(o, 'skip'); win(o); } });
    on('pcRs', async function () { if (await window.bosAsk('Zacząć procedurę od nowa? Dotychczasowy postęp zostanie skasowany.')) { reset(o); win(o); } });
    on('pcX', close);
    on('pcTr', function () { try { localStorage.setItem(T_KEY, '1'); } catch (e) { } close(); setActive(o); track(true); });
    on('pcGo', function () { var S2 = stepsOf(o), i = cur(S2, load(o)); if (i < 0) return; var pid = S2[i].p; setActive(o); try { localStorage.setItem(T_KEY, '0'); } catch (e) { } close(); K.go(pid); });
  }
  function simple(o) {
    var go = okP(o.p), h = '<h3>' + esc(o.t) + '</h3>' + (o.d ? '<p class="pc-d">' + esc(o.d) + '</p>' : '<p class="pc-d" style="color:var(--mut)">Zrób to, co opisuje nazwa zadania.</p>') +
      '<div class="pc-lk">' + (go ? '<button class="btn" id="pcGo">Przejdź dalej: ' + esc(pn(o.p)) + '</button>' : '') + '<button class="btn g" id="pcX">Zamknij</button></div>';
    open(h); K.el('pcX').onclick = close; if (go) K.el('pcGo').onclick = function () { close(); K.go(o.p); };
  }

  /* ---- znacznik postępu ---- */
  var lastSig = '';
  function track(force) {
    var o = getActive(), t = document.getElementById('prcT');
    if (!o || !document.getElementById('view') || !stepsOf(o).length) { if (t) t.remove(); lastSig = ''; return; }
    var S2 = stepsOf(o), st = load(o), i = cur(S2, st), p = pct(S2, st), openT = K.get(T_KEY) === '1';
    var sig = [o.id, o.t, JSON.stringify(S2), JSON.stringify(st.c), JSON.stringify(st.f), openT].join('|');
    if (t && sig === lastSig && !force) return;
    lastSig = sig;
    if (!t) { t = document.createElement('div'); t.id = 'prcT'; t.setAttribute('role', 'region'); t.setAttribute('aria-label', 'Postęp procedury'); document.body.appendChild(t); t.addEventListener('click', onTrack); }
    t.className = openT ? 'open' : '';
    var title = i < 0 ? 'Procedura zakończona' : S2[i].t, sub = esc(o.t) + ' · ' + (i < 0 ? 'gotowe' : 'krok ' + (i + 1) + ' z ' + S2.length + ' · ' + p + '%');
    t.innerHTML = '<button class="pc-h" id="pcTh" aria-expanded="' + openT + '" aria-controls="pcTb" aria-label="Postęp procedury: ' + esc(o.t) + ', ' + p + '%. ' + (openT ? 'Zwiń' : 'Rozwiń') + '">' + ring(p) +
      '<span class="pc-ht"><small>' + sub + '</small><b>' + esc(title) + '</b></span><span class="pc-ch" aria-hidden="true">▲</span></button>' +
      '<div class="pc-b" id="pcTb"><ol class="pc-l">' + S2.map(function (s, k) {
        var d = fin(s, st, k), n = k === i, extra = s.ra ? (st.c[k] ? 'zrobione: ' + st.c[k] : '') : (s.rep > 1 ? (d ? s.rep + ' z ' + s.rep : st.c[k] + ' z ' + s.rep) : '');
        return '<li class="' + (d ? 'ok' : n ? 'now' : '') + '"' + (n ? ' aria-current="step"' : '') + '><i class="pc-c">' + (d ? '✓' : (k + 1)) + '</i><span>' + esc(s.t) + (extra ? '<small>' + esc(s.rl) + ': ' + esc(extra) + '</small>' : '') + '</span></li>';
      }).join('') + '</ol><div class="pc-ba"><button class="btn sm" id="pcTo">' + (i < 0 ? 'Pokaż podsumowanie' : 'Otwórz krok') + '</button><button class="btn g sm" id="pcTx">Ukryj</button></div></div>';
  }
  function onTrack(e) {
    var b = e.target.closest && e.target.closest('button'); if (!b) return;
    var o = getActive(); if (!o) return;
    if (b.id === 'pcTh') { var cur2 = K.get(T_KEY) === '1'; try { localStorage.setItem(T_KEY, cur2 ? '0' : '1'); } catch (er) { } track(true); }
    else if (b.id === 'pcTo') win(o);
    else if (b.id === 'pcTx') { clearActive(); toast('Postęp ukryty. Wrócisz do niego przez „Zrób to”.'); }
  }
  var ro = renderApp;
  renderApp = function () { var r = ro.apply(this, arguments); try { track(); } catch (e) { } return r; };

  /* ---- punkt wejścia dla „Zrób to” ---- */
  window.bosOwnRun = function (o) { if (!o) return; try { win(o); } catch (e) { if (window.console) console.warn('proc', e); legacyRun(o); } };
  window.bosProc = { win: win, load: load, act: act, pct: function (o) { return pct(stepsOf(o), load(o)); }, label: label, steps: stepsOf, cur: function (o) { return cur(stepsOf(o), load(o)); }, hide: clearActive };
  setTimeout(function () { try { track(); } catch (e) { } }, 900);
})();
