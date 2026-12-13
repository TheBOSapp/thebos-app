/* Zrzut ekranu do zgłoszenia IT: lekki zrzut widoku zrobiony w przeglądarce (SVG foreignObject → obraz JPEG),
   bez bibliotek i bez wysyłania czegokolwiek na zewnątrz. Zrzut trafia tylko do zgłoszenia w danych firmy.
   Ograniczenia: nie obejmuje obrazów spoza aplikacji (np. kafelków mapy), a część przeglądarek (Safari) może go zablokować;
   wtedy użytkownik dodaje własny obraz. */
(function () {
  'use strict';
  var MAXW = 900, MAXB = 170000;
  function cssText() {
    var out = [];
    [].forEach.call(document.styleSheets, function (sh) { try { [].forEach.call(sh.cssRules, function (r) { out.push(r.cssText); }); } catch (e) {} });
    return out.join('\n');
  }
  function snapDom() {
    var W = innerWidth, H = innerHeight, root = document.documentElement;
    var src = [].slice.call(root.querySelectorAll('*')), c = root.cloneNode(true), dst = [].slice.call(c.querySelectorAll('*'));
    src.forEach(function (o, i) {
      var d = dst[i]; if (!d) return;
      var t = o.tagName;
      if (t === 'CANVAS') { try { var im = document.createElement('img'); im.setAttribute('src', o.toDataURL()); im.setAttribute('style', 'width:' + o.clientWidth + 'px;height:' + o.clientHeight + 'px'); d.replaceWith(im); } catch (e) {} return; }
      if (t === 'INPUT') { if (o.type === 'password') d.setAttribute('value', ''); else d.setAttribute('value', o.value); if (o.checked) d.setAttribute('checked', 'checked'); else d.removeAttribute('checked'); }
      else if (t === 'TEXTAREA') d.textContent = o.value;
      else if (t === 'SELECT') [].forEach.call(d.options, function (op, k) { if (o.options[k] && o.options[k].selected) op.setAttribute('selected', 'selected'); else op.removeAttribute('selected'); });
      if (o.scrollTop > 0 && d.firstElementChild && o !== document.body && o !== root) { d.style.overflow = 'hidden'; d.firstElementChild.style.marginTop = (-o.scrollTop) + 'px'; }
    });
    [].forEach.call(c.querySelectorAll('script,iframe,noscript,link,video,audio,#sbBd'), function (n) { n.remove(); });
    var st = document.createElement('style'); st.textContent = cssText() + '\n*{animation:none!important;transition:none!important}'; c.querySelector('head').appendChild(st);
    var b = c.querySelector('body'); b.style.width = W + 'px'; b.style.height = H + 'px'; b.style.overflow = 'hidden'; b.style.margin = '0';
    if (window.scrollY > 0) { b.firstElementChild && (b.firstElementChild.style.marginTop = (-window.scrollY) + 'px'); }
    var xml = new XMLSerializer().serializeToString(c);
    return { W: W, H: H, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="100%" height="100%">' + xml + '</foreignObject></svg>' };
  }
  function toJpeg(img, w, h) {
    var s = Math.min(1, MAXW / w), cv = document.createElement('canvas'); cv.width = Math.round(w * s); cv.height = Math.round(h * s);
    var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    var q = .72, d = cv.toDataURL('image/jpeg', q);
    while (d.length * .75 > MAXB && q > .3) { q -= .12; d = cv.toDataURL('image/jpeg', q); }
    return d;
  }
  function capture() {
    return new Promise(function (res) {
      var done = false, fin = function (v) { if (!done) { done = true; res(v || ''); } };
      setTimeout(function () { fin(''); }, 3000);
      try {
        /* data: URL, a nie blob: — blob z foreignObject „brudzi” płótno i blokuje eksport */
        var s = snapDom(), url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.svg), im = new Image();
        im.onload = function () { try { fin(toJpeg(im, s.W, s.H)); } catch (e) { fin(''); } };
        im.onerror = function () { fin(''); };
        im.src = url;
      } catch (e) { fin(''); }
    });
  }
  /* własny obraz (np. zrzut z telefonu) zmniejszony do rozsądnego rozmiaru */
  function fromFile(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type)) { rej(new Error('To nie jest obraz')); return; }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { try { res(toJpeg(im, im.naturalWidth, im.naturalHeight)); } catch (e) { rej(e); } URL.revokeObjectURL(url); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Nie udało się wczytać obrazu')); };
      im.src = url;
    });
  }
  window.bosShot = { capture: capture, fromFile: fromFile };
})();
