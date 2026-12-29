/* Zdjęcia i załączniki trafiają do IndexedDB, a w localStorage zostaje krótkie odwołanie.
   Logika jest w aplikacji nadrzędnej (src/lib/blobs.ts). Musi się wczytać przed resztą skryptów. */
(function () {
  var bridge;
  try { bridge = window.parent !== window && window.parent.__bosBlobs; } catch (e) {}
  var KEYS = { awbos1: 1, awlist: 1 };
  var get = Storage.prototype.getItem, set = Storage.prototype.setItem, warned = 0;
  function full() {
    if (Date.now() - warned < 30000) return;
    warned = Date.now();
    setTimeout(function () { var m = 'Brak miejsca w pamięci urządzenia — ostatnia zmiana mogła się nie zapisać. Pobierz kopię zapasową i usuń zbędne pliki.'; if (window.bosNote) window.bosNote(m); else alert(m); }, 0);
  }
  Storage.prototype.getItem = function (k) {
    var v = get.call(this, k);
    return bridge && v !== null && this === window.localStorage && KEYS[k] ? bridge.hydrate(v) : v;
  };
  Storage.prototype.setItem = function (k, v) {
    var self = this, text = String(v);
    var mine = this === window.localStorage && KEYS[k];
    try {
      if (bridge && mine) {
        var short = bridge.dehydrate(text, function () { try { set.call(self, k, text); } catch (e) { full(); } });
        set.call(self, k, short);
      } else set.call(self, k, text);
    } catch (e) {
      if (mine) full();
      throw e;
    }
  };
  window.bosBigFiles = !!bridge;
})();
