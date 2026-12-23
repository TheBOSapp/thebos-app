/* Wersja schematu danych (schemaVersion): ostrzeżenie, gdy dane firmy pochodzą z NOWSZEJ wersji aplikacji niż ta, która jest otwarta.
   Dwie osoby na dwóch wersjach nie mogą po cichu zgubić nowych pól ani nadpisać sobie danych:
   - synchronizacja (src/lib/microsoftSync.ts) nie pobiera i nie nadpisuje rekordów z nowszej wersji,
   - ten moduł pokazuje baner z przyciskiem aktualizacji (dane z nowszej wersji w tym urządzeniu albo w chmurze),
   - wczytanie kopii z pliku / z historii wersji z nowszej aplikacji jest odrzucane (backup.js, safety.js).
   Numer wersji aplikacji to bosLogic.SCHEMA (liczba kroków migracji w logic.js) i musi być równy APP_SCHEMA w src/lib/schemaVersion.ts. */
(function () {
  var K = window.bosK, Lg = window.bosLogic;
  if (!K || !Lg) return;

  /* co wiadomo o nowszych danych: w tym urządzeniu (biz.ver) i w chmurze (powłoka przysyła `schema` w bos-status) */
  function state() {
    var local = S && S.biz ? Lg.check(S.biz) : { status: 'ok', ver: 0, app: Lg.SCHEMA };
    var st = window.bosShellStatus, cloud = st && st.schema ? st.schema : null;
    return {
      local: local.status === 'newer' ? local.ver : 0,
      cloud: cloud ? +cloud.remote || 0 : 0,
      records: cloud ? +cloud.records || 0 : 0,
      app: Lg.SCHEMA
    };
  }
  function update() {
    var u = null; try { u = window.parent !== window ? window.parent.__bosUpdate : null; } catch (e) {}
    if (!u) { location.reload(); return; }
    toast('Sprawdzanie aktualizacji…');
    u.check().then(function (x) {
      if (x === 'ready') { toast('Instalowanie aktualizacji'); setTimeout(function () { u.apply(); }, 400); }
      else if (x === 'none') toast('Ta wersja jest najnowszą, jaka jest teraz dostępna. Poproś osobę, która ją wdrożyła, o odświeżenie strony.');
      else toast('Aktualizacje działają tylko online. Odśwież stronę.');
    }).catch(function () { toast('Nie udało się sprawdzić aktualizacji'); });
  }
  window.bosSchema = { state: state, update: update };

  var css = document.createElement('style');
  css.textContent = '#bosSchema{border:1px solid #d99a00;background:rgba(255,196,0,.14);color:var(--tx,inherit);border-radius:14px;padding:12px 16px;margin:0 0 14px;font-size:14px;line-height:1.45}' +
    '#bosSchema b{display:block;margin-bottom:2px}#bosSchema .row{margin-top:8px}';
  document.head.appendChild(css);

  K.watch(function () {
    var b = K.el('bosSchema');
    if (!K.ready()) { if (b) b.remove(); return; }
    var s = state(), need = s.local || s.cloud;
    if (!need) { if (b) b.remove(); return; }
    var sig = s.local + '/' + s.cloud + '/' + s.records;
    if (b && b.dataset.sig === sig && b.parentNode === K.el('view')) return;
    if (b) b.remove();
    var found = Math.max(s.local, s.cloud);
    var where = s.local && s.cloud ? 'na tym urządzeniu i w chmurze' : s.local ? 'na tym urządzeniu' : 'w chmurze';
    K.el('view').insertAdjacentHTML('afterbegin',
      '<div id="bosSchema" role="alert" data-sig="' + sig + '"><b>Wymagana aktualizacja aplikacji</b>' +
      'Dane firmy ' + where + ' zapisała nowsza wersja aplikacji (wersja danych ' + found + ', ta aplikacja rozumie ' + s.app + '). ' +
      (s.cloud ? 'Dane z nowszej wersji nie są pobierane z chmury, a zmiany z tego urządzenia nie nadpisują ich, dopóki nie zaktualizujesz aplikacji. ' : '') +
      'Do tego czasu nie wczytuj kopii zapasowych i nie zmieniaj ustawień firmy.' +
      '<div class="row"><button type="button" class="btn sm" id="bosSchemaUp">Zaktualizuj aplikację</button></div></div>');
    K.el('bosSchemaUp').onclick = update;
  });
})();
