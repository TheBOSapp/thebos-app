/* Współpraca z powłoką (strona nadrzędna): pomijanie drugiego ekranu startowego, „Cofnij” do wyboru trybu, aktualizacja w ustawieniach. */
(function () {
  var K = window.bosK;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  var parentUpd = function () { try { return window.parent.__bosUpdate || null; } catch (e) { return null; } };

  if (embedded && typeof startScreen === 'function') {
    var os = startScreen;
    startScreen = function () {
      os.apply(this, arguments);
      var st = K.el('start'); if (!st || K.el('bosBackCh')) return;
      st.insertAdjacentHTML('beforeend', '<button type="button" class="btn g" id="bosBackCh" style="margin-top:18px">‹ Cofnij do wyboru: online / lokalnie</button>');
      K.el('bosBackCh').onclick = function () { window.parent.postMessage({ type: 'bos-back' }, location.origin); };
    };
  }

  if (embedded) {
    /* animacja „Kliknij, aby kontynuować” jest teraz w powłoce, przed wyborem online / lokalnie */
    var sp = document.getElementById('splash');
    if (sp) { sp.style.display = 'none'; sp.click(); }
  }

  var ou = typeof uxSettings === 'function' ? uxSettings : null;
  if (ou) uxSettings = function () {
    ou.apply(this, arguments);
    var sc = K.el('sheetc'), row = K.el('uxClose'); if (!sc || !row || K.el('bosUpd')) return;
    row.parentNode.insertAdjacentHTML('beforebegin', '<div class="chart" id="bosUpd" style="margin-top:14px"><b>Wersja aplikacji</b><p style="color:var(--mut);margin:6px 0 10px;font-size:13px">Jeśli ktoś nie ma jeszcze najnowszej wersji, może ją pobrać tutaj.</p><button type="button" class="btn" id="bosUpdB">Sprawdź i zainstaluj aktualizację</button><div id="bosUpdT" role="status" style="margin-top:8px;font-size:13px"></div></div>');
    K.el('bosUpdB').onclick = function () {
      var u = parentUpd(), t = K.el('bosUpdT');
      if (!u) { t.textContent = 'Tu nie można sprawdzić automatycznie. Odśwież stronę (Ctrl+F5 lub przeciągnij w dół na telefonie).'; return; }
      t.textContent = 'Sprawdzam…';
      u.check().then(function (r) {
        if (r === 'ready') { t.textContent = 'Instaluję aktualizację. Aplikacja zaraz się odświeży.'; setTimeout(function () { u.apply(); }, 400); }
        else t.textContent = r === 'none' ? 'Masz najnowszą wersję.' : 'Aktualizacje działają tylko na stronie online. Odśwież stronę.';
      });
    };
  };
  /* wczytywanie zakończone: spinner znika płynnie */
  var boot = document.getElementById('bosBoot');
  if (boot) { setTimeout(function () { boot.classList.add('off'); setTimeout(function () { boot.remove(); }, 300); }, 120); }
})();
