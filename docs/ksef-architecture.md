# KSeF: architektura

## Co jest dziś (tryb ręczny)
- Przycisk **Wystaw fakturę KSeF** (lista faktur) i **Wystaw fakturę (bez KSeF)**. Zwykła faktura działa jak dotąd.
- Pole **Rodzaj faktury** w formularzu: zwykła albo KSeF. Faktura z numerem KSeF, zapisana wcześniej, jest traktowana jako KSeF, chyba że wybierzesz „zwykła”.
- Lista: przyciski **Wszystkie / Tylko KSeF / Bez KSeF** (filtr `IF.ks`) i kolumna KSeF ze statusem.
- Status faktury sprzedażowej KSeF (`v.ks.st`): Do wysłania → Wysłana → Przyjęta (z numerem KSeF) / Odrzucona / Błąd. Historia zmian w `v.ks.log`.
- „Sprawdź dane” (NIP z sumą kontrolną, daty, pozycje, kwoty) i „Pobierz dane (JSON)” (wstępne mapowanie FA(3), do sprawdzenia ze schematem MF).
- Ustawienia firmy: `S.biz.ksefCfg` = `{ env, provider, nip, name, addr }`. Nie ma w nich tokenów ani certyfikatów.

Kod: `public/mod/ksef.js`, interfejs `window.bosKsef`.

## Dostawca wysyłki
```
provider = { id, label, canSend, send(faktura, ustawienia, dane) → { ksefNumber, upo, referenceNumber }, status(referenceNumber) → { st, ksefNumber, error } }
window.bosKsef.register(provider)
```
Dostawca `manual` nie wysyła. Dostawca `api` ma ten kształt, ale `canSend=false` i odrzuca wywołanie.

## API KSeF 2.0: co z dokumentacji MF wynika dla przeglądarki
- Logowanie: `POST /auth/challenge`, potem podpis XAdES (`/auth/xades-signature`) albo token KSeF zaszyfrowany kluczem publicznym MF (`/auth/ksef-token`), następnie `/auth/token/redeem`. Access token żyje krótko, refresh token do 7 dni.
- Dokumentacja nie opisuje CORS, więc nie wiadomo, czy przeglądarka może wołać API bezpośrednio. Trzeba to sprawdzić na środowisku testowym.
- Token lub certyfikat to dane uwierzytelniające firmy. W aplikacji bez własnego serwera nie ma bezpiecznego miejsca, gdzie mogą leżeć na stałe. Dlatego włączenie wysyłki wymaga decyzji: (a) wpisywanie tokenu przy każdej sesji (tylko w pamięci), (b) zewnętrzny pośrednik, który trzyma poświadczenia, np. Power Automate lub funkcja w Azure, (c) program księgowy.
- Pierwsze kroki: środowisko testowe `api-test.ksef.mf.gov.pl`, tylko tam dopuszczone są certyfikaty samopodpisane.

Źródło: https://flopsstuff.github.io/ksef-docs/en/uwierzytelnianie.html (lustro dokumentacji MF), https://ksef.podatki.gov.pl

## Przyjmowanie faktur z KSeF (`public/mod/ksef-import.js`)
- Przycisk **Przyjmij z KSeF (XML / Excel)** na liście faktur. Obsługuje pliki XML faktur (FA(2) i FA(3), kilka naraz), zestawienia w .xlsx i .csv.
- XML daje pozycje, stawki VAT, termin i rachunek, adnotacje (MPP, metoda kasowa, odwrotne obciążenie, zwolnienie) i kod QR (skrót SHA-256 pliku). Numer KSeF jest brany z nazwy pliku lub treści, jeśli tam jest.
- Zestawienie (Excel/CSV): kolumny są rozpoznawane po nagłówkach i można je poprawić ręcznie przed wczytaniem. Daje tylko kwoty, bez pozycji.
- Typ faktury (sprzedażowa lub zakupowa) wynika z porównania NIP sprzedawcy z NIP firmy z „Ustawień KSeF”. Duplikaty (ten sam numer KSeF albo numer + NIP + data) są odznaczone.
- Wszystko trafia jako faktura robocza. Czytanie plików dzieje się w przeglądarce.

## Wizualizacja faktury (`public/mod/invoice-doc.js`)
- „Widok wizualny” w formularzu faktury: faktura jak na wydruku, pola edytowalne w miejscu, przycisk powrotu do zwykłego formularza, „Drukuj / PDF”.
- „Dane firmy” (`mod/firm.js`): logo, kontakt, domyślny rachunek, dane sprzedawcy.
- „Wygląd i numeracja”: kolor, czcionka, tytuł, stopka, wzory numerów.
- Dodatkowe dane na fakturze: adres nabywcy, forma płatności, rachunek, MPP, metoda kasowa, odwrotne obciążenie, samofakturowanie, podstawa zwolnienia, miara i stawka VAT przy każdej pozycji (kilka stawek na jednej fakturze).
- Lista wymaganych elementów wg art. 106e ustawy o VAT (pomoc, nie porada prawna).
- **KOD I (QR)**: `{adres QR}/invoice/{NIP sprzedawcy}/{DD-MM-RRRR}/{SHA-256 pliku XML w Base64URL}`, pod kodem numer KSeF. Adresy: `qr-test.ksef.mf.gov.pl`, `qr-demo.ksef.mf.gov.pl`, `qr.ksef.mf.gov.pl`. Skrót liczy się z pliku XML, więc dla własnej faktury wgrywasz plik XML z KSeF („Wgraj plik XML z KSeF”).
- **KOD II (certyfikat)** potrzebny tylko dla faktur offline i wymaga certyfikatu KSeF: nie jest zaimplementowany.

Źródło: https://flopsstuff.github.io/ksef-docs/en/kody-qr.html, https://ksef.podatki.gov.pl/informacje-ogolne-ksef-20/kody-weryfikujace-qr/
