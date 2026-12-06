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
