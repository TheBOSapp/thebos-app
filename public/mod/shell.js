/* Współpraca z powłoką (strona nadrzędna): pomijanie drugiego ekranu startowego, „Cofnij” do wyboru trybu, aktualizacja w ustawieniach. */
(function () {
  var K = window.bosK;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  var parentUpd = function () { try { return window.parent.__bosUpdate || null; } catch (e) { return null; } };

  if (embedded) {
    /* „Cofnij do wyboru: online / lokalnie” ma być widoczne na każdym ekranie startowym (Demo, Stwórz konto, Zaloguj się,
       lista firm), także po „Wstecz”, które przebudowuje ekran bez wywołania startScreen(). Dlatego pilnuje go obserwator
       samego #start (tylko jego dzieci i klasa „off”, bez poddrzewa). */
    var addBack = function () {
      var st = K.el('start');
      if (!st || st.classList.contains('off') || K.el('bosBackCh')) return;
      if (st.querySelector('#bn')) return; /* formularz „Nowy biznes” ma własne „Wstecz” */
      st.insertAdjacentHTML('beforeend', '<button type="button" class="btn g" id="bosBackCh" style="margin-top:18px">‹ Cofnij do wyboru: online / lokalnie</button>');
      K.el('bosBackCh').onclick = function () { window.parent.postMessage({ type: 'bos-back' }, location.origin); };
    };
    var stEl = K.el('start');
    if (stEl) new MutationObserver(addBack).observe(stEl, { childList: true, attributes: true, attributeFilter: ['class'] });
    if (typeof startScreen === 'function') {
      var os = startScreen;
      startScreen = function () { var r = os.apply(this, arguments); addBack(); return r; };
    }
    addBack();
  }

  if (embedded) {
    /* animacja „Kliknij, aby kontynuować” jest teraz w powłoce, przed wyborem online / lokalnie */
    var sp = document.getElementById('splash');
    if (sp) { sp.style.display = 'none'; sp.click(); }
  }


  /* stan synchronizacji: jedna stała ikona w górnym pasku, cztery kolory (nic nie miga, tekst się nie przełącza):
     zielony = synchronizacja działa, czerwony = brak internetu, żółty = błąd synchronizacji (aplikacja działa),
     szary = tryb offline. Kolor wylicza powłoka (src/lib/syncIndicator.ts) i przysyła w `ind`; kształt ikony też jest inny
     dla każdego koloru, żeby nie opierać się tylko na barwie. */
  if (embedded) {
    var SIC = {
      green: '<path d="M17.5 19a4.5 4.5 0 1 0-1-8.9A6 6 0 1 0 5 14a4 4 0 0 0 .5 5z"/><path d="M9 13l2 2 4-4"/>',
      red: '<path d="M2 2l20 20"/><path d="M17 17H7a4 4 0 0 1-.9-7.9M9 5.3A6 6 0 0 1 18 10a4 4 0 0 1 3 3.8"/>',
      yellow: '<path d="M17.5 19a4.5 4.5 0 1 0-1-8.9A6 6 0 1 0 5 14a4 4 0 0 0 .5 5z"/><path d="M12 9.5v3.5M12 16v.01"/>',
      grey: '<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M11 18h2"/>'
    };
    /* gdy powłoka nie przysłała `ind` (starsza wersja), kolor wynika ze starego statusu */
    var OLD = { local: 'grey', offline: 'red', syncing: 'green', synced: 'green', signin: 'yellow', error: 'yellow' };
    var cur = null;
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'bos-status') return;
      cur = e.data; window.bosShellStatus = cur; paintStatus();
    });
    var hello = function () { try { window.parent.postMessage({ type: 'bos-hello' }, location.origin); } catch (e) {} };
    hello(); setTimeout(function () { if (!cur) hello(); }, 1500); setTimeout(function () { if (!cur) hello(); }, 4000);
    function paintStatus() {
      var top = K.el('tbar') || document.querySelector('.top'), b = K.el('bosSt');
      if (!cur || !top || !K.ready()) { if (b && !K.ready()) b.remove(); return; }
      var ind = cur.ind || { color: OLD[cur.status] || 'grey', label: cur.label || '', detail: '' };
      var col = SIC[ind.color] ? ind.color : 'grey';
      var tip = ind.label + (ind.detail ? '. ' + ind.detail : '') + (cur.pending > 0 ? ' (' + cur.pending + ' do wysłania)' : '') + (cur.workspace ? '. ' + cur.workspace : '') + '. Wybierz, aby otworzyć konto';
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.id = 'bosSt'; b.className = 'btn g tbi';
        b.onclick = function () { window.parent.postMessage({ type: 'bos-account' }, location.origin); };
        var anchor = K.el('tbn') || K.el('emt'); (anchor && anchor.parentNode ? anchor.parentNode : top).insertBefore(b, anchor || null);
      }
      var sig = col + '|' + tip;
      if (b.dataset.sig === sig) return; b.dataset.sig = sig;
      b.dataset.c = col; b.setAttribute('role', 'status'); b.setAttribute('aria-label', tip); b.title = tip;
      b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round">' + SIC[col] + '</svg><span class="bos-stl">' + ind.label + '</span>';
    }
    K.watch(paintStatus);
    var css = document.createElement('style');
    css.textContent = '#bosSt{display:inline-flex;align-items:center;gap:6px;min-width:40px;min-height:40px;justify-content:center;transition:none}#bosSt .bos-stl{display:none;font-size:12px}@media (min-width:900px){#bosSt .bos-stl{display:inline}}' +
      'html body #bosSt[data-c=green]{color:#15803d}html body #bosSt[data-c=red]{color:#dc2626}html body #bosSt[data-c=yellow]{color:#a16207}html body #bosSt[data-c=grey]{color:#6b7280}' +
      'html.dark body #bosSt[data-c=green],html[data-theme=dark] body #bosSt[data-c=green]{color:#4ade80}html.dark body #bosSt[data-c=red],html[data-theme=dark] body #bosSt[data-c=red]{color:#f87171}html.dark body #bosSt[data-c=yellow],html[data-theme=dark] body #bosSt[data-c=yellow]{color:#facc15}html.dark body #bosSt[data-c=grey],html[data-theme=dark] body #bosSt[data-c=grey]{color:#9ca3af}' +
      '@media (prefers-color-scheme:dark){html:not([data-theme=light]) body #bosSt[data-c=green]{color:#4ade80}html:not([data-theme=light]) body #bosSt[data-c=red]{color:#f87171}html:not([data-theme=light]) body #bosSt[data-c=yellow]{color:#facc15}html:not([data-theme=light]) body #bosSt[data-c=grey]{color:#9ca3af}}';
    document.head.appendChild(css);
  }

  var ou = typeof uxSettings === 'function' ? uxSettings : null;
  if (ou) uxSettings = function () {
    ou.apply(this, arguments);
    var sc = K.el('sheetc'), row = K.el('uxClose'); if (!sc || !row || K.el('bosUpd')) return;
    row.parentNode.insertAdjacentHTML('beforebegin', '<div class="chart" id="bosUpd" style="margin-top:14px"><b>Wersja aplikacji</b><p style="color:var(--mut);margin:6px 0 10px;font-size:13px">Jeśli ktoś nie ma jeszcze najnowszej wersji, może ją pobrać tutaj.</p><button type="button" class="btn" id="bosUpdB">Sprawdź i zainstaluj aktualizację</button><div id="bosUpdT" role="status" style="margin-top:8px;font-size:13px"></div></div>');
    K.el('bosUpdB').onclick = function () {
      var u = parentUpd(), t = K.el('bosUpdT');
      if (!u) { t.textContent = 'Tu nie można sprawdzić automatycznie. Odśwież stronę (Ctrl+F5 lub przeciągnij w dół na telefonie).'; return; }
      t.textContent = 'Sprawdzanie…';
      u.check().then(function (r) {
        if (r === 'ready') { t.textContent = 'Instalowanie aktualizacji. Aplikacja zaraz się odświeży.'; setTimeout(function () { u.apply(); }, 400); }
        else t.textContent = r === 'none' ? 'Masz najnowszą wersję.' : 'Aktualizacje działają tylko na stronie online. Odśwież stronę.';
      });
    };
  };
  /* wczytywanie zakończone: spinner znika płynnie */
  var boot = document.getElementById('bosBoot');
  if (boot) { setTimeout(function () { boot.classList.add('off'); setTimeout(function () { boot.remove(); }, 300); }, 120); }
})();
