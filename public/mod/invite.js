/* Zaproszenie pracownika do aplikacji. Link i kod tworzy panel konta (powłoka), bo wymaga zalogowania kontem Microsoft
   i firmy w OneDrive / SharePoint. W demo i w trybie lokalnym przycisk tłumaczy, dlaczego to nie działa. */
(function () {
  var K = window.bosK;
  var embedded = false; try { embedded = window.parent !== window; } catch (e) {}
  var PANELS_WITH = { hr: 1, org: 1 };

  function dialog() {
    var demo = S.mode === 'demo', st = window.bosShellStatus, signed = !!(st && st.signedIn);
    var body, can = false;
    if (demo) body = '<div class="bos-note"><b>W wersji demo zaproszenia nie działają.</b><br>Dane demo są tylko na tym urządzeniu i nikt inny ich nie zobaczy. Żeby zaprosić pracowników, załóż własną firmę i zaloguj się kontem Microsoft.</div>';
    else if (!embedded) body = '<div class="bos-note"><b>Zaproszenia wymagają logowania kontem Microsoft.</b><br>Otwórz aplikację ze strony głównej, wybierz „Zaloguj się”, a potem utwórz firmę w panelu konta.</div>';
    else if (!signed) body = '<div class="bos-note"><b>Na tym urządzeniu pracujesz lokalnie.</b><br>Zaproszenia działają po zalogowaniu kontem Microsoft. Użyj „Cofnij” w panelu konta, wybierz „Zaloguj się”, utwórz firmę i wróć tutaj.</div><div class="row"><button type="button" class="btn" id="ivOpen">Otwórz panel konta</button></div>', can = true;
    else body = '<p>Link i kod zaproszenia tworzysz w panelu konta, w sekcji firmy: <b>Kod i link zaproszenia</b>. Wyślij go pracownikowi sam (np. wiadomością). Aplikacja niczego nie wysyła automatycznie.</p><ol style="margin:6px 0 10px 18px"><li>Pracownik otwiera link i loguje się swoim kontem Microsoft.</li><li>Ty udostępniasz mu folder firmy w Microsoft 365 z prawem edycji.</li><li>Pracownik dostaje rolę, którą nadasz mu w aplikacji.</li></ol><div class="row"><button type="button" class="btn" id="ivOpen">Otwórz panel zaproszeń</button></div>', can = true;
    open('<h3>Zaproś pracownika</h3>' + body + '<div class="row" style="margin-top:10px"><button type="button" class="btn g" id="ivX">Zamknij</button></div>');
    K.el('ivX').onclick = close;
    var b = K.el('ivOpen'); if (b && can) b.onclick = function () { close(); window.parent.postMessage({ type: 'bos-account' }, location.origin); };
  }

  K.watch(function () {
    if (!K.ready() || !PANELS_WITH[S.panel] || !K.boss() || K.el('bosInv')) return;
    var v = K.el('view'); if (!v) return;
    var d = document.createElement('div'); d.id = 'bosInv'; d.className = 'bos-note';
    d.innerHTML = '<div class="bos-line"><span><b>Pracownicy w aplikacji</b><br><small style="color:var(--mut)">Zaproś osobę linkiem i kodem' + (S.mode === 'demo' ? ' (w demo niedostępne)' : '') + '</small></span><button type="button" class="btn g sm" id="bosInvB">Zaproś pracownika</button></div>';
    v.insertBefore(d, v.firstChild);
    K.el('bosInvB').onclick = dialog;
  });
  window.bosInvite = { dialog: dialog };
})();
