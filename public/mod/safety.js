/* Księgowość i kopie: eksport CSV dla księgowej, historia wersji z przywracaniem, dziennik błędów,
   migracja schematu danych, informacja o braku sieci. */
(function () {
  var K = window.bosK, Lg = window.bosLogic;

  /* ---- dziennik błędów ---- */
  var LOGK = 'bos_errlog', lastToast = 0;
  function log(m) {
    try {
      var a = JSON.parse(K.get(LOGK) || '[]'); a.unshift({ t: new Date().toISOString().slice(0, 19).replace('T', ' '), m: String(m).slice(0, 300) });
      K.set(LOGK, JSON.stringify(a.slice(0, 40)));
    } catch (e) {}
  }
  function human(m) { return /quota|storage/i.test(m) ? 'Brak miejsca w pamięci urządzenia. Pobierz kopię zapasową.' : /network|fetch|load failed/i.test(m) ? 'Brak połączenia z internetem. Zmiany zapiszą się na tym urządzeniu.' : 'Wystąpił błąd. Twoje dane są bezpieczne. Szczegóły znajdziesz w „Księgowość i kopie”, w dzienniku błędów.'; }
  function oops(m) {
    if (/ResizeObserver|Script error/i.test(m)) return;
    log(m);
    if (Date.now() - lastToast > 60000) { lastToast = Date.now(); try { toast(human(m)); } catch (e) {} }
  }
  window.addEventListener('error', function (e) { oops(e.message + (e.lineno ? ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')' : '')); });
  /* zablokowany zasób (polityka CSP w bos.html) trafia do dziennika błędów, bez wyskakującego komunikatu */
  window.addEventListener('securitypolicyviolation', function (e) {
    log('CSP: zablokowano ' + (e.blockedURI || 'inline') + ' (' + (e.violatedDirective || e.effectiveDirective || '') + ')');
  });
  window.addEventListener('unhandledrejection', function (e) { oops((e.reason && e.reason.message) || e.reason || 'odrzucona obietnica'); });

  /* ---- migracja schematu ---- */
  var migrated = false;
  K.watch(function () {
    if (migrated || !K.ready() || !S.biz) return;
    migrated = true;
    if ((+S.biz.ver || 0) < Lg.SCHEMA) { Lg.migrate(S.biz); try { save(); } catch (e) {} }
  });

  /* ---- historia wersji w IndexedDB ---- */
  var DB = 'bos-ver', ST = 'v', MAX = 12, EVERY = 30 * 60 * 1000;
  /* Kopie automatyczne mają osobne limity, żeby częste kopie co 30 minut nie wypchnęły dobowych ani tych sprzed aktualizacji. */
  var DAILY = 'dobowa', PRE = 'przed aktualizacją', LIMIT = {}; LIMIT[DAILY] = 14; LIMIT[PRE] = 5;
  var localDay = function (t) { var d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  /* które wpisy (najnowsze pierwsze) wypadają poza limit swojej grupy */
  function overLimit(a) {
    var n = {}, del = [];
    a.forEach(function (x) { var g = LIMIT[x.why] ? x.why : '_'; n[g] = (n[g] || 0) + 1; if (n[g] > (LIMIT[g] || MAX)) del.push(x.t); });
    return del;
  }
  function db() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(ST, { keyPath: 't' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function tx(mode, f) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction(ST, mode), s = t.objectStore(ST), res = f(s); t.oncomplete = function () { ok(res && res.result); }; t.onerror = function () { no(t.error); }; }); }); }
  function list() { return tx('readonly', function (s) { return s.getAll(); }).then(function (a) { return (a || []).filter(function (x) { return String(x.id) === String(S.id); }).sort(function (a, b) { return b.t - a.t; }); }); }
  var lastJson = '';
  function snap(why, force) {
    if (!K.ready() || !S.biz || !window.indexedDB) return Promise.resolve();
    var j = JSON.stringify(S.biz);
    if (!force && j === lastJson) return Promise.resolve();
    lastJson = j;
    return tx('readwrite', function (s) { s.put({ t: Date.now(), id: S.id, why: why || 'auto', json: j }); }).then(list).then(function (a) {
      var del = overLimit(a);
      return del.length ? tx('readwrite', function (s) { del.forEach(function (t) { s.delete(t); }); }) : null;
    }).catch(function (e) { log('Historia wersji: ' + (e && e.message)); });
  }
  /* Kopia dobowa: raz na dobę, o północy, jeśli aplikacja jest wtedy otwarta, a jeśli była zamknięta, przy pierwszym otwarciu po północy
     (przeglądarka nie uruchamia niczego, gdy aplikacja jest zamknięta). Zapisuje stan sprzed pierwszych zmian nowego dnia. Demo pomijamy. */
  var checked = '';
  function daily() {
    if (!K.ready() || !S.biz || S.mode === 'demo' || !window.indexedDB) return;
    var day = localDay(); if (checked === day + '|' + S.id) return;
    checked = day + '|' + S.id;
    list().then(function (a) {
      if (a.some(function (x) { return x.why === DAILY && localDay(x.t) === day; })) return;
      return snap(DAILY, true);
    }).catch(function (e) { log('Kopia dobowa: ' + (e && e.message)); });
  }
  function midnight() {
    var n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
    setTimeout(function () { daily(); midnight(); }, Math.max(1000, next - n));
  }
  midnight();
  K.watch(daily);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') daily(); });
  setInterval(function () { snap('auto'); }, EVERY);
  setTimeout(function () { snap('start'); }, 20000);
  window.addEventListener('pagehide', function () { snap('wyjście'); });

  /* ---- brak sieci ---- */
  function net() {
    var n = K.el('bosNet'), off = navigator.onLine === false;
    if (!off) { if (n) n.remove(); return; }
    if (!n) { n = document.createElement('div'); n.id = 'bosNet'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:50%;bottom:calc(70px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:80;max-width:92vw;padding:8px 14px;border-radius:12px;background:var(--sf,#fff);color:var(--ink,#111);border:1px solid var(--line,#ccc);font-size:13px;box-shadow:0 4px 16px #0003'; document.body.appendChild(n); }
    n.textContent = 'Brak internetu. Zmiany zapisują się na tym urządzeniu i wyślą się, gdy wróci sieć.';
  }
  window.addEventListener('online', net); window.addEventListener('offline', net); net();

  /* ---- panel ---- */
  function download(name, text, type) {
    var a = document.createElement('a'), u = URL.createObjectURL(new Blob(['﻿' + text], { type: type || 'text/csv;charset=utf-8' }));
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
  }
  function view(h) {
    var mon = TODAY.slice(0, 7), errs = []; try { errs = JSON.parse(K.get(LOGK) || '[]'); } catch (e) {}
    h.innerHTML = '<h1>Księgowość i kopie</h1><div data-keep>' +
      '<div class="chart"><h3>Eksport dla księgowej (CSV)</h3><div class="fg"><div><label for="ekT">Faktury</label><select id="ekT"><option value="">sprzedażowe i zakupowe</option><option>sprzedażowa</option><option>zakupowa</option></select></div><div><label for="ekM">Miesiąc (według daty wystawienia)</label><input id="ekM" type="month" value="' + mon + '"></div></div><div class="row" style="margin-top:10px"><button type="button" class="btn" id="ekGo">Pobierz CSV</button> <button type="button" class="btn g" id="ekAll">Pobierz cały rok</button></div><div style="font-size:12px;color:var(--mut);margin-top:6px">Plik CSV: kolumny rozdziela średnik, a kwoty mają przecinek. Plików JPK_V7 i JPK_FA aplikacja nie tworzy. Przygotowuje je program księgowy na podstawie faktur z KSeF.</div></div>' +
      '<div class="chart"><h3>Kopie zapasowe i historia wersji</h3><p style="color:var(--mut);margin:0 0 8px">Aplikacja sama zapisuje kopię na tym urządzeniu: <b>raz na dobę</b> (o północy; jeśli aplikacja była wtedy zamknięta, przy pierwszym otwarciu po północy), <b>przed każdą aktualizacją</b> aplikacji, co 30 minut przy zmianach i przy wyjściu. Zostaje 14 kopii dobowych, 5 sprzed aktualizacji i 12 pozostałych. Kopia na urządzeniu nie pomoże, gdy telefon zginie albo dane przeglądarki zostaną wyczyszczone, dlatego co jakiś czas pobierz plik („Pobierz kopię zapasową”) i trzymaj go poza telefonem.</p><div id="ekV">' + ((window.bosK && window.bosK.skelRows) ? window.bosK.skelRows(3) : 'Wczytywanie…') + '</div><div class="row" style="margin-top:8px"><button type="button" class="btn g" id="ekSn">Zapisz wersję teraz</button> <button type="button" class="btn g" id="ekBk">Pobierz kopię zapasową</button></div></div>' +
      '<div class="chart"><h3>Dziennik błędów</h3>' + (errs.length ? '<div style="max-height:200px;overflow:auto;font-size:12px">' + errs.map(function (e) { return '<div>' + esc(e.t) + ' — ' + esc(e.m) + '</div>'; }).join('') + '</div><div class="row" style="margin-top:8px"><button type="button" class="btn g sm" id="ekCp">Kopiuj</button> <button type="button" class="btn g sm" id="ekCl">Wyczyść</button></div>' : '<div style="color:var(--mut)">Brak zapisanych błędów.</div>') + '</div></div>';
    var pick = function (all) {
      var m = K.el('ekM').value, t = K.el('ekT').value;
      var L = INV().filter(function (v) { return !v.draft && (!t || v.type === t) && (all ? String(v.issue || '').slice(0, 4) === m.slice(0, 4) : String(v.issue || '').slice(0, 7) === m); });
      if (!L.length) { toast('Brak faktur w tym okresie'); return; }
      download('faktury-' + (all ? m.slice(0, 4) : m) + '.csv', Lg.invoiceCsv(L)); toast('Pobrano ' + ile(L.length, 'fka'));
    };
    K.el('ekGo').onclick = function () { pick(false); }; K.el('ekAll').onclick = function () { pick(true); };
    K.el('ekSn').onclick = function () { snap('ręczna', true).then(function () { toast('Wersja zapisana'); view(h); }); };
    K.el('ekBk').onclick = function () { download('kopia-' + TODAY + '.json', JSON.stringify(S.biz), 'application/json'); };
    var cp = K.el('ekCp'); if (cp) cp.onclick = function () { try { navigator.clipboard.writeText(errs.map(function (e) { return e.t + ' ' + e.m; }).join('\n')); toast('Skopiowano'); } catch (e) { toast('Nie udało się skopiować'); } };
    var cl = K.el('ekCl'); if (cl) cl.onclick = function () { K.set(LOGK, '[]'); view(h); };
    list().then(function (a) {
      var box = K.el('ekV'); if (!box) return;
      box.innerHTML = a.length ? '<table class="tb"><tr><th>Kiedy</th><th>Powód</th><th>Rozmiar</th><th></th></tr>' + a.map(function (x) { return '<tr><td>' + new Date(x.t).toLocaleString('pl-PL',{useGrouping:'always'}) + '</td><td>' + esc(x.why) + '</td><td>' + Math.round(x.json.length / 1024) + ' KB</td><td><button type="button" class="btn g sm" data-rs="' + x.t + '">Przywróć</button></td></tr>'; }).join('') + '</table>' : '<div style="color:var(--mut)">Brak zapisanych wersji. Pierwsza zapisze się po kilku minutach pracy.</div>';
      box.querySelectorAll('[data-rs]').forEach(function (b) {
        b.onclick = async function () {
          var x = a.filter(function (y) { return String(y.t) === b.dataset.rs; })[0]; if (!x) return;
          var chk; try { chk = Lg.check(JSON.parse(x.json)); } catch (e) { chk = null; }
          if (chk && chk.status === 'newer') { await window.bosNote('Ta wersja pochodzi z nowszej wersji aplikacji (wersja danych ' + chk.ver + ', ta aplikacja rozumie ' + chk.app + '). Zaktualizuj aplikację, aby ją przywrócić. Nic nie zostało zmienione.'); return; }
          if (!await window.bosAsk('Przywrócić dane z ' + new Date(x.t).toLocaleString('pl-PL',{useGrouping:'always'}) + '? Obecny stan zostanie zapisany jako wersja, więc można wrócić.')) return;
          snap('przed przywróceniem', true).then(function () {
            try { S.biz = Lg.migrate(JSON.parse(x.json)); save(); renderApp(); toast('Przywrócono wersję'); } catch (e) { toast('Nie udało się przywrócić wersji'); }
          });
        };
      });
    }).catch(function () { var box = K.el('ekV'); if (box) box.textContent = 'Historia wersji niedostępna w tej przeglądarce.'; });
  }
  window.bosSafety = { snap: snap, list: list, log: log, beforeUpdate: function () { return snap(PRE, true); } };
  K.panel('eks', 'Księgowość i kopie', ['Administrator', 'Prezes', 'Księgowy', 'Dyrektor finansowy'], view);
})();
