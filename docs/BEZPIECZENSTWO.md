# Bezpieczeństwo aplikacji The BOS

Stan na 28.12.2026. To opis tego, co aplikacja robi i czego nie może zrobić. Nie jest audytem bezpieczeństwa ani poradą prawną.

## Jak jest zbudowana (i co z tego wynika)

- Aplikacja to statyczna strona na GitHub Pages. Nie ma własnego serwera ani bazy danych, więc nie ma panelu `/admin`, endpointów API ani haseł w bazie, które dałoby się zaatakować z zewnątrz.
- Logowanie do chmury i synchronizacja idą przez Microsoft Entra ID i Microsoft Graph. Hasła do kont Microsoft aplikacja nigdy nie widzi. Ochrona tych kont (MFA, dostęp warunkowy) jest po stronie Microsoft i Twojej organizacji.
- Dane robocze są w pamięci przeglądarki (`localStorage`) i w folderze aplikacji na OneDrive. `localStorage` nie jest szyfrowany: kto ma dostęp do odblokowanego profilu przeglądarki, może go odczytać. Dlatego warto blokować ekran i szyfrować dysk (BitLocker, FileVault).
- Aplikacja nie wysyła niczego na zewnątrz automatycznie: żadnych maili, plików do KSeF ani przelewów.

## Co zostało dodane w partii #55

1. **Polityka CSP** w `bos.html` (tag `<meta http-equiv="Content-Security-Policy">`). Dopuszcza tylko własne pliki i wymienione hosty: cdnjs i jsDelivr (biblioteki), kafelki map OpenStreetMap i ArcGIS, API pogody (met.no), kursów NBP, wyszukiwarkę adresów Nominatim, dane OCR (tessdata) i wykaz podatników VAT Ministerstwa Finansów (`wykazpodatnikowvat.mf.gov.pl`; wysyłany jest tylko NIP i data, i tylko po kliknięciu „Pobierz dane”). Blokuje `object`, obce ramki formularzy i `base`. Test: wszystkie ~100 paneli otwarte bez naruszeń; przykładowy obcy host jest blokowany.
   - **Ograniczenie:** CSP jest w tagu meta, więc działa tylko dla `bos.html`, a nie dla powłoki React. Zawiera `'unsafe-inline'` w skryptach i stylach, bo aplikacja ma dużo kodu w jednym pliku. To osłabia ochronę przed XSS, ale wciąż blokuje ładowanie obcych skryptów i wysyłanie danych na obce hosty. `frame-ancestors` nie działa w meta.
   - Naruszenia CSP trafiają bez powiadomień do IT › Błędy aplikacji (wpis „CSP: zablokowano …”).
2. **`referrer`: `strict-origin-when-cross-origin`**, żeby adres z ewentualnymi parametrami nie wychodził do obcych hostów.
3. **Hamulec logowania** (`mod/lockout.js`, tylko praca lokalna z kontami aplikacji): po 5 błędnych próbach logowania na konto aplikacji lub do organizacji blokada na 30 s, a każda kolejna nieudana próba podwaja czas (najwyżej 15 minut). Blokada wygasa po 24 godzinach bez prób i zeruje się po udanym logowaniu.
   - **Ograniczenie:** to hamulec w interfejsie. Chroni przed zgadywaniem hasła w aplikacji, ale nie przed kimś, kto czyta dane przeglądarki bezpośrednio. Chmura jest chroniona kontem Microsoft.
4. **Blokada aplikacji: PIN lub hasło** (`src/lib/appLock.ts`, `src/components/AccessGate.tsx`): online obowiązkowa, osobna dla każdej roli (administrator i pracownik tego samego e-maila mają różne sekrety, aplikacja nie pozwoli ustawić tego samego). Zapisywany jest tylko skrót (PBKDF2-SHA256, 150 000 iteracji, losowa sól) na tym urządzeniu; po 5 błędach rosnące przerwy 30 s, 60 s… (najwyżej 15 minut). Zapomniany PIN usuwa dopiero ponowne logowanie hasłem Microsoft.
   - **Ograniczenie:** blokada zasłania ekran (`inert` i nakładka), nie szyfruje danych w przeglądarce. Role w aplikacji to ustawienia widoku. Prawdziwą granicą dostępu do danych firmy jest udostępnienie folderu OneDrive / SharePoint.
5. **Karty firmowe**: pełny numer jest opcjonalny i szyfrowany Twoim hasłem (AES-GCM, klucz z PBKDF2 250 000 iteracji, klucza nie zapisujemy). CVV i PIN nie są zapisywane.
6. **Powiadomienia systemowe** są lokalne (patrz INSTRUKCJA.md) i nie zawierają danych z faktur ani kwot, tylko tytuły alertów.

## Czego nie da się zrobić na GitHub Pages

- Nagłówków HTTP: `Strict-Transport-Security` (HSTS), `X-Frame-Options` / `frame-ancestors`, `Permissions-Policy`, `Cross-Origin-*`. GitHub Pages ich nie pozwala ustawić. HTTPS (certyfikat TLS) jest po stronie GitHub. Aby je mieć, potrzeba własnej domeny za CDN lub proxy (np. Cloudflare, Azure Front Door) z regułami nagłówków.
- Prawdziwego push (powiadomienia przy zamkniętej aplikacji): potrzebny serwer z kluczami VAPID.
- Dostępu do kont bankowych (PSD2): potrzebna licencja AISP/TPP albo pośrednik oraz serwer.

## Zależności (audyt na 13.12.2026)

`bun audit` zgłosił 7 podatności (1 wysoka, 5 umiarkowanych, 1 niska). Wszystkie dotyczą narzędzi deweloperskich i budowania (serwer deweloperski esbuild, glob/minimatch w workbox i eslint, `ws` w jsdom i narzędziach testowych), a nie kodu, który działa w przeglądarce użytkownika. Nie aktualizowałem ich, bo budowanie zarządza Lovable. Warto je odświeżyć przy najbliższej aktualizacji zależności.

## Zalecenia dla organizacji (Microsoft Entra ID)

To są ustawienia po stronie Microsoft. Aplikacja ich nie zmienia. Szczegóły sprawdź w dokumentacji Microsoft Learn dla swojej licencji.

- **MFA dla wszystkich**: najmniej to „Security defaults” (bezpłatnie), a lepiej dostęp warunkowy (wymaga licencji z Entra ID P1).
- **Dostęp warunkowy**: wymagaj MFA dla administratorów i przy logowaniu spoza zaufanych lokalizacji, blokuj logowanie starszymi protokołami i wymagaj zgodnych urządzeń dla kont z dostępem do finansów.
- **Najmniejsze uprawnienia**: aplikacja ma prosić tylko o zakresy Graph, których naprawdę używa (profil, pliki w folderze aplikacji). Nie dawaj zgody administratora na szerokie uprawnienia „dla całej organizacji”, jeśli nie są potrzebne.
- **Rejestracja aplikacji**: aplikacja jednostronicowa (SPA) z przepływem kodu autoryzacji i PKCE, bez sekretu klienta w kodzie, i dokładnie wymienione adresy przekierowań (https://thebosapp.github.io/thebos-app/…). Bez adresów z symbolami wieloznacznymi.
- **Dziennik logowań**: sprawdzaj w Entra „Sign-in logs” i alerty o nietypowych logowaniach. Ustaw powiadomienia dla administratorów.
- **Konta administratorów**: osobne, bez codziennej poczty, z MFA odpornym na wyłudzenie (klucz FIDO2 lub Authenticator).

## Co robić po wycieku lub podejrzeniu włamania

1. Zmień hasło do konta Microsoft i **unieważnij sesje** (Entra: „Revoke sessions”) osoby, której dane wyciekły.
2. Sprawdź dziennik logowań: skąd i kiedy były logowania, czy pojawiły się nowe urządzenia lub reguły poczty.
3. Zmień hasła zapisane w przeglądarce, a jeśli to możliwe, odłącz zgubione urządzenie od konta.
4. W aplikacji: wyloguj się z organizacji, a hasło do konta aplikacji zmień. Zapisane numery kart są chronione osobnym hasłem, więc zmień także je (wymaga wprowadzenia numerów na nowo).
5. Jeżeli wyciekły **dane osobowe** i istnieje ryzyko dla osób, zgłoszenie do UODO jest wymagane bez zbędnej zwłoki, a w miarę możliwości w ciągu 72 godzin od stwierdzenia naruszenia (art. 33 RODO). Każde naruszenie zapisz w wewnętrznym rejestrze naruszeń. Szczegóły ocen z prawnikiem lub inspektorem ochrony danych. Zob. moduł „Zgodność z prawem”.
6. Zgłoś zdarzenie w aplikacji: przycisk „Zgłoś błąd” (Zgłoszenia IT), z opisem, co się stało.

## Zgłaszanie luk

Jeśli znajdziesz lukę, zgłoś ją przez „Zgłoś błąd” (Zgłoszenia IT) albo bezpośrednio twórcy aplikacji. Nie umieszczaj w zgłoszeniu haseł ani pełnych numerów kart.
