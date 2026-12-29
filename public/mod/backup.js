/* Kopia zapasowa do pliku, przywracanie i przypomnienie. */
(function () {
  var K = window.bosK, textBackup = backup;
  var key = function () { return 'bos:bk:' + (S.id || ''); };
  var fileName = function () { return (S.biz.name || 'firma').replace(/[^\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ-]+/g, '_') + '_kopia_' + TODAY + '.json'; };
  function download() {
    saveFile(fileName(), JSON.stringify(S.biz));
    K.set(key(), TODAY);
    var r = K.el('bosBk'); if (r) r.remove();
    toast('Kopia pobrana. Przechowuj ją poza tym urządzeniem.');
  }
  function restore(file) {
    var r = new FileReader();
    r.onload = async function () {
      var o;
      try { o = JSON.parse(r.result); if (!o || typeof o.name !== 'string' || !Array.isArray(o.rev)) throw 0; }
      catch (e) { toast('To nie jest plik kopii The BOS'); return; }
      /* kopia zapisana przez NOWSZĄ aplikację: starsza nie zna jej pól i po wczytaniu mogłaby je zgubić */
      var chk = window.bosLogic.check(o);
      if (chk.status === 'newer') { await window.bosNote('Ta kopia pochodzi z nowszej wersji aplikacji (wersja danych ' + chk.ver + ', ta aplikacja rozumie ' + chk.app + '). Zaktualizuj aplikację i wczytaj kopię ponownie. Nic nie zostało zmienione.'); return; }
      if (!await window.bosAsk('Wczytać kopię firmy „' + o.name + '”? Zastąpi wszystkie dane firmy „' + S.biz.name + '”.')) return;
      saveFile('przed_przywroceniem_' + fileName(), JSON.stringify(S.biz));
      S.biz = window.bosLogic.migrate(Object.assign(JSON.parse(JSON.stringify(EMPTY)), o));
      save(); close(); renderApp(); toast('Kopia wczytana. Poprzedni stan został pobrany jako plik.');
    };
    r.readAsText(file);
  }
  backup = function () {
    if (!S.biz) return textBackup();
    var last = K.get(key()), admin = K.boss();
    open('<h3>Kopia zapasowa</h3><p style="color:var(--mut)">Plik zawiera dane tej firmy razem ze zdjęciami. Synchronizacja nie zastępuje kopii: usunięcie danych też się synchronizuje.</p>' +
      '<p>Ostatnia kopia na tym urządzeniu: <b>' + (last ? K.date(last) : 'brak') + '</b></p>' +
      (window.parent.__bosHidden ? '<div class="dis">Twoje konto nie widzi finansów ani kadr, więc ta kopia ich nie zawiera.</div>' : '') +
      '<div class="row"><button class="btn" id="bosBd">Pobierz plik kopii</button>' +
      (admin ? '<label class="btn g" style="cursor:pointer">Przywróć z pliku<input type="file" id="bosBr" accept=".json,application/json" hidden></label>' : '') +
      '</div><div class="row" style="margin-top:16px"><button class="btn g sm" id="bosBt">Kopia jako tekst</button><button class="btn g sm" id="bosBx">Zamknij</button></div>');
    K.el('bosBd').onclick = function () { download(); close(); };
    if (admin) K.el('bosBr').onchange = function (e) { if (e.target.files[0]) restore(e.target.files[0]); };
    K.el('bosBt').onclick = textBackup;
    K.el('bosBx').onclick = close;
  };
  /* przypomnienie na pulpicie: co 7 dni, dla osoby zarządzającej */
  K.watch(function () {
    if (!K.ready() || S.panel !== 'dash' || S.mode !== 'own' || !K.boss() || K.el('bosBk') || document.body.classList.contains('bos-simple')) return;
    var last = K.get(key()), snooze = K.get(key() + ':s');
    if ((last && last > K.add(TODAY, -7)) || (snooze && snooze > TODAY)) return;
    K.el('view').insertAdjacentHTML('afterbegin', '<div class="bos-note" id="bosBk"><b>' + (last ? 'Ostatnia kopia zapasowa: ' + K.date(last) : 'Nie masz jeszcze kopii zapasowej') + '</b><div class="row" style="margin-top:8px"><button class="btn sm" id="bosBk1">Pobierz teraz</button><button class="btn g sm" id="bosBk2">Przypomnij za 3 dni</button></div></div>');
    K.el('bosBk1').onclick = download;
    K.el('bosBk2').onclick = function () { K.set(key() + ':s', K.add(TODAY, 3)); K.el('bosBk').remove(); };
  });
})();
