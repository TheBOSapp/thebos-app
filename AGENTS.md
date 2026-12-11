<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- The BOS app itself is the single file `public/bos.html`, shown full-screen in an iframe by `src/routes/index.tsx`; replace that file to ship a new app version. Why: keeps the user's app untouched.
- Accounts and data: Microsoft Entra ID (MSAL.js v5) and Microsoft Graph only, no backend and no database. Do not reintroduce Supabase auth or sync into the app shell. Why: the user requires it.
- Sync lives in `src/lib/microsoftSync.ts` and shares only the keys listed in `src/lib/bosData.ts` (never all of localStorage: it also holds sign-in tokens). Each workspace has its own device copy (`src/lib/localVault.ts`); cloud data is written into localStorage only while the `bos.html` frame is not mounted. Why: prevents overwritten edits and data crossing between companies.
- The MSAL redirect URI is `<app url>redirect.html` (`pages/redirect.html`); setup is described in `docs/microsoft-setup.md`. Microsoft sign-in works in the GitHub Pages build only.
- PWA uses vite-plugin-pwa with `registerType: "prompt"` (not autoUpdate) because the user wants an "install update" button; registration only in `src/lib/pwa.ts`.
- GitHub Pages: a separate static build (`vite.pages.config.ts`, entry `pages/`, output `dist-pages/`) deployed by `.github/workflows/pages.yml`; the shell UI lives in `src/components/BosShell.tsx`, shared with the Lovable route. Why: github.io can't run the TanStack Start server. Use `import.meta.env.BASE_URL` for app paths, never a leading `/`.
- GitHub Pages opens the app only when launched as an installed app; a browser tab shows `src/components/InstallGate.tsx` (wired in `pages/main.tsx`). Why: the user requires install before use. The Lovable route stays ungated.
- With the user's approval, `public/bos.html` may be edited; keep changes additive (the `v40`–`v42` blocks before `</body>`) where possible. Why: easy to review or carry into a new app version.

- Photos/attachments: large base64 data URLs in `awbos1`/`awlist` are stored in IndexedDB (`src/lib/blobs.ts`); localStorage and cloud records keep `bosblob:<hash>`. `public/mod/storage.js` must stay the first script of `bos.html`. Photos sync as immutable `blob-*.json` files.
- Confidential folder: `cfg/confidential` in the company store points to a second folder; keys in `CONFIDENTIAL` (src/lib/bosData.ts) live there as `sec/<id>`. New finance/HR keys in bos.html must be added to that list. `public/mod/confidential.js` is the last script and hides those panels.

- `public/mod/*.js` are additive modules loaded at the end of `bos.html` (order: qr, base, backup, field, boss, office, retention, ksef, live, confidential). They use `window.bosK` helpers from `base.js`. qr.js bundles qrcode-terminal's MIT QRCode library. Weather uses api.met.no (CC BY 4.0, attribution shown).
- `public/mod/retention.js` (panel `kgw`, "Kaucje i gwarancje"): retention/guarantee schedules stored on the project (`p.kg`, `p.ret`) and on subcontractors (`pwB.sub[].kg`). Defaults (70% after 30 days from acceptance, rest 15 days after warranty end) follow Pzp art. 453 and are editable per contract. Reminders reach "Terminy" and the .ics through `window.bosDeadlineHooks`. Not legal advice.
- Live sync: changes are sent ~0.7 s after any write (every module switch writes too) and the cloud is polled every 5 s while the window is visible (`light()` in `useCloudSession.ts`). Incoming data is applied inside the running app only when `window.bosLive.idle()` (`public/mod/live.js`: no typing/open dialog for 2.5 s); otherwise the "Są nowe dane od innych" banner stays. `bosLive.apply()` re-reads `awbos1`, re-renders and animates new rows. OneDrive has no push channel for a browser-only app, hence polling.
- KSeF architecture: `public/mod/ksef.js` + `docs/ksef-architecture.md`. Invoices carry `ksOn` ('tak'/'') and `ks` {st, log}; sending goes through swappable providers (`window.bosKsef.register`); the `api` provider is intentionally disabled and no KSeF credentials may be stored in the repo or in synced data.
- Start choice: every app start (new tab/session) shows `ChooseModeScreen` ("Online jako …" / "Lokalnie na tym urządzeniu"); the answer is kept in `sessionStorage` (`__bos_choice`) so a reload or update in the same tab doesn't ask again, and returning from a Microsoft redirect (`RETURN_FLAG`) continues online. Simple mode (`field.js`) only applies below 900 px width; an always-visible "↩ Pełna aplikacja" chip exits it.
- Invoice document + import: `public/mod/invoice-doc.js` (visual editor, template S.biz.invTpl, QR KOD I, art. 106e checks) and `public/mod/ksef-import.js` (FA XML, xlsx/csv). Item rows may carry `u` (unit) and `vr` (per-item VAT rate; `tot()` in bos.html honours it). Status/hash changes made outside the invoice form go through `window.bosLast` so the form's stale copy cannot overwrite them (see `approve` wrapper in ksef.js).
- Conflicts on live sync: `merge3`/`mergeList` in `src/lib/merge.ts` record a `Conflict` when both sides changed the same field (local wins as before, but it is no longer silent). `microsoftSync.ts` stores them in `bosconf` (localStorage) and `public/mod/live.js` shows "ta faktura/pozycja została właśnie zmieniona przez kogoś innego" (`#bosCf`). `snap` fields are ignored.
- Numbering and corrections: `public/mod/invoice-corr.js`. Patterns in `S.biz.invNum` ({NNN} sequence, {RRRR}/{RR} year, {MM} month; edited in "Wygląd i dane firmy"). New sales invoices get the next number automatically; the "Numeracja" button lists gaps and duplicates. "Wystaw korektę" (replaces the old `v12k` button) builds a KOR draft with `v.kor` {of, ofIssue, ofKsef, reason, note, before, after}; item rows are differences, the original gets `corrBy`. `ksef.js` maps `v.kor` to RodzajFaktury KOR.
- Collections: `public/mod/collect.js` (panel `wnd`, "Windykacja"). Settings in `S.biz.dun` {rate, eur, days} (statutory interest rate and EUR rate are user-entered, not fetched). Letters in 3 stages, history in `v.dun`; art. 10 compensation 40/70/100 EUR. Bank statement import (CSV/xlsx via `bosKsefImport`) matches by invoice number, amount plus name/NIP, and lump-sum subsets; only confirmed rows are marked paid (`payPost`).
- Start flow: `SplashScreen` (in `MicrosoftAuthScreens.tsx`, shown by `BosShell` before the online/local choice, `sessionStorage` `__bos_splash`); `public/mod/shell.js` hides the app's own splash when embedded and adds "Cofnij" (postMessage `bos-back` -> `session.backToChoice`, which syncs, clears `__bos_choice` and reloads). The account panel has the same button.
- Updates: `src/lib/pwa.ts` polls `registration.update()` every minute, on focus/visibility/online, and exposes `window.__bosUpdate` {check, apply, run}; the app's "Ustawienia i narzędzia" (shell.js) and the account panel have "Sprawdź aktualizacje".
- Menu: `public/mod/nav.js` adds icons to sidebar buttons and removes `rnt`, `trm`, `kgw`, `wnd` from it; they are reached from "Na skróty" tiles (Pulpit, Finanse, Projekty, Faktury) and from "Chcę zrobić". `public/mod/wtd.js`: own tasks and procedures in `S.biz.own` ({t, d, p, steps:[{t,p}]}); step progress is per device (localStorage). `public/mod/protviz.js`: "Podgląd" for protocols and handovers; `pd_print` is not reachable (separate scope), so it reads the `#pdprint` iframe instead.
- Icons: `public/favicon.ico` was the Lovable icon; it is now the BOS icon (also `icons/favicon-32.png`, linked in `pages/index.html`).
- Faktury: `mod/invoice-vat.js` (zaliczkowa/końcowa, odwrotne obciążenie, MPP, biała lista, rabat) i serie numeracji (`S.biz.invNum.series`, `kind 's:KOD'`).
- Windykacja (`mod/collect.js`): wpłaty częściowe (`v.part`, `rem()`, `applyPay`), ugody ratalne, kurs NBP, wyciągi MT940, zapamiętany układ kolumn (`cfg().bankMap`), przypomnienia tylko wewnętrzne (`bosDeadlineHooks`). Nic nie jest wysyłane na zewnątrz.
- `.github/workflows/checks.yml`: tsc + vitest.
- `mod/logic.js` (UMD, czysta logika: MT940, odsetki, wpłaty, przedmiar, CSV, migracje `biz.ver`) + testy `src/test/logic.test.ts`. Nowa logika bez DOM trafia tutaj.
- `mod/budowa.js` (panel `bkb`, dane `p.bk`; NIE `p.bud` — to budżet), `mod/safety.js` (panel `eks`: CSV, historia wersji w IndexedDB `bos-ver`, dziennik błędów `bos_errlog`), `mod/ux.js` (confirm „Usunąć…” → pasek Cofnij, kreator, ulubione, a11y).
- Moduły z polami w `tr/.chart/.card` muszą mieć `data-keep` na wrapperze, inaczej blokada edycji (v24) wyłączy pola.
- docs/INSTRUKCJA.md: instrukcja użytkownika.
- Status synchronizacji: powłoka (`BosShell.tsx`) wysyła `bos-status` do iframe, a `mod/shell.js` rysuje ikonę `#bosSt` w `#tbar` (przed dzwonkiem). Dotknięcie → `bos-account` otwiera panel konta. Pływająca pigułka powłoki jest tylko awaryjna (po 4 s bez `bos-hello`). „Cofnij” do wyboru jest w panelu konta i na ekranie startowym aplikacji, nie na pasku.
- `src/lib/forget.ts` + `forgetAccount()` w `useCloudSession`: „Usuń konto z tego urządzenia” (kod 6 cyfr, czyści localStorage, IndexedDB `the-bos`, `bos-ver`, wylogowanie Microsoft). Chmura nietknięta.
- `mod/it.js`: Zgłoszenia IT (`ph_it2`, dane `S.biz.itk`), dostępne dla wszystkich ról; eksport przez `exportDoc`. `mod/invite.js`: przycisk „Zaproś pracownika” w HR i Strukturze (demo: komunikat).
- `mod/profile.js`: menu konta w sekcjach (opakowuje `renderApp` po bloku awatara z bos.html), status `rec().pres` {s,txt,until} widoczny dla całej firmy (tylko informacja, nic nie wycisza), postać jak w HR (`out/skin/hair/hs/photo` w rekordzie osoby lub `S.biz.selfp[rola]`), `avatar()` z HR opakowany o skórę/włosy/kropkę statusu, widżet „Zespół teraz” na Pulpicie, dolny panel na telefonie. Powłoka obsługuje `bos-signout`; `bos-status` niesie `account`.
- `mod/sidebar.js` (ostatni w `bos.html`): pasek boczny. Nagłówek `#sbHead` (logo, jedna wyszukiwarka → `openSearch()`, zwijanie `#sbCol` do szyny ikon `body.sb-rail`, `#sbX` na telefonie, licznik pracy), kolejność: Przypięte, Ostatnie (max 3), Główne, Praca, Sfery (akordeon, jedna otwarta, zapis `bos_mnO`), narzędzia. Moduły bez uprawnień ukryte domyślnie (`S.biz.mnlk`) z wierszem `.sb-lock` „Pokaż”. „Dostosuj menu” (`#sbCfg`) zawiera `#mnbar` i `#mnyr`. Aktywny moduł: `aria-current`, rozwinięta sfera, przewinięcie do widoku. Telefon: szuflada z tłem `#sbBd`, Esc, przesunięcie palcem, cele 44 px, fokus wraca do `#tbm`. Ikony z `window.bosIcons` (`mod/nav.js`).
- `mod/dash.js` (ostatni skrypt w `bos.html`): przestawia DOM Pulpitu po `renderApp` (+350/1200 ms dla warstw asynchronicznych), pomija tryb prosty. Kolejność: `#dgr` (data, powitanie, „Dostosuj pulpit”) → „Wymaga uwagi” (`#dgl`, przyciski Otwórz/Odłóż, odłożone w localStorage `bos_dsn` do jutra) → `.kpis` (klikalne, kwoty ≥1 mln skrócone, „ponad budżet = 0” ukryte) → `#bosTeam` → `#dsc` (jeden rząd skrótów) → „Dziś na budowie” (zwinięte w `details.dtd` dla ról biurowych; rozwinięte dla Kierownika projektu, Magazyniera itd.). Oryginalne `#bosSc` i `#bosXs` zostają w DOM (inne warstwy je odtwarzają) i są ukryte CSS-em; `#dsc` ma przyciski-pośredniki. Testy używają `#dsc`, nie `#bosSc`.
- `mod/sub.js` (po `dash.js`): dopracowanie paneli `wtd`, `cal`, `mtk`, `wnk` przez DOM (MutationObserver na `body`, debounce 140 ms, znacznik `#subM` w `#view` zapewnia idempotencję; ponowny render panelu kasuje znacznik). Wspólne: samouczek `#tut` jako zwijane „Jak działa ten panel”. wtd: wyszukiwarka akcji, sugestie przy pustej liście, liczniki kategorii, „Zadania firmy” na końcu. cal: karty jako filtry sekcji, jedna linia dodawania (data/godzina po fokusie), „Jutro”, „Przełóż własne na dziś”. mtk: wybór osoby jako przyciski (zapamiętany `bos_mtkw`), grupy czasowe, „Zrobione”. wnk: ikony zamiast emoji, „czeka N dni”, siatka typów nad listą (na telefonie zwinięta), licznik „do rozpatrzenia” przy pozycji menu (`.sb-n2`). Wycofanie wniosku ma cofnięcie z `ux.js`.
- `mod/work.js` (po `sub.js`): panele `wsz`, `gen`, `prj` (lista). Obserwator DOM jest throttlowany (nie debounce: tykające elementy głodziły debounce); marker `#wrkM`. wsz: jeden pasek filtrów (`#v35q` przeniesiony, selecty „Typ”/„Sfera” pośredniczą w klikach w ukryte chipy), projekty jako tabela (wiersz klika ukryty `[data-v35p]`), tablica z limitem 12 kart i zakładkami kolumn na telefonie. gen: grupy `details.wk-g` (otwarte z alertami), etykiety grup po polsku (`PL`), wyszukiwarka `#gsq` otwiera pasujące grupy. prj: „+ Nowy projekt” w pasku filtrów (kafelek `#np` ukryty), zapamiętany widok (`bos_pjv`), stan pusty. `mod/ux.js`: „Ostatnio” (`#bosFav`) wstawiane jako pierwsze w `#mntree`, z ikonami. `S` to nie `window.S` — w modułach używać gołego `S`.

## Pasek boczny, okruszki, F5, logowanie (partia po Pracy)
- `mod/sidebar.js`: pole `#sbq` to prawdziwy input „Szukaj w menu” (wyniki `#sbRes` z `mnMods()` po nazwie i ścieżce, z uprawnieniami); „Asystent” (`#sbAsy`, dawny Ctrl K / `openSearch()`) jest pozycją menu nad „Praca”; „Ustawienia aplikacji” to ostatni element `.sidefoot`; `bkb` (Budowa: dokumenty) leży pod „Wszystkie projekty”, `eks` w Finansach (wrapper `mnDef`); widok łączony usunięty (`tidy()` kończy się wcześniej).
- `ux.js`: `bos_norc=1` ukrywa „Ostatnio” (przycisk ✕ w nagłówku).
- Okruszki (`uxCrumbs` w bos.html): sfera → otwiera widok sfery (klik w nagłówek `.sh[data-mg]`), `whpick` wraca do wyboru magazynu, konkretny magazyn jest ostatnim okruszkiem.
- `mod/f5.js`: stan (konto, firma, panel, projekt/zakładka, magazyn) w `sessionStorage` `bos_f5`; po F5 wraca w to samo miejsce. Czyszczony przy powrocie na ekran startowy/wyboru firm. Tylko ta karta przeglądarki.
- React: `chooseOnline` zawsze idzie do Microsoft z `prompt: select_account` (bez cichego „Online jako…”); `LoadingScreen` to szkielet (`.bs-sk`), nie kółko.

## Partia #47 (PDF, protokoły, zakładki projektu, mapa, role)
- PDF z `exportDoc` (`pdfJpegs`/`pdfBytes`): strona to obraz JPEG + niewidzialna warstwa tekstu (`3 Tr`, Helvetica, `Differences` dla polskich znaków), więc tekst da się zaznaczać i wyszukiwać.
- Protokoły w projekcie (`pd_prot`): pole „Tytuł protokołu” (`x.k`), także dla „Inny protokół”.
- `.pwnav` (zakładki projektu): strzałki `.pwar` (sticky), kółko myszy przewija poziomo, cienki pasek na urządzeniach z myszą.
- Magazyn: wybór magazynu (`wvPick`) ma widok „Mapa” (`S.whv==='map'`, Leaflet + kafelki OSM, pinezki z `w.lat/w.lng`; brak współrzędnych → geokodowanie Nominatim, wymaga internetu).
- `mod/perms.js`: realistyczne zestawy paneli dla ról (Pracownik, Magazynier, Księgowy, Dyrektor finansowy, Handlowiec, HR, Prawnik, Kierownik projektu). Ustawienia firmy (`S.biz.acl`, granty) mają pierwszeństwo.
- Wylogowanie: sekcja „Wyloguj z…” w menu profilu (z aplikacji / z organizacji / z konta aplikacji), „Usuń to konto aplikacji…”; „Usuń konto z tego urządzenia” może też skasować folder aplikacji w OneDrive (`deleteAppData`). Zgód Microsoft nie da się cofnąć z aplikacji (brak backendu): panel linkuje do stron Microsoft.

## Partia #48 (styl „Apple minimal” – etap 1 i moduł wzorcowy Faktury)
- `mod/apple.js` (ładowany po `perms.js`, przed `f5.js`): tylko nadpisania wyglądu i opakowanie istniejących elementów, bez zmiany funkcji. Zmienne: `--ctl`, `--r-card:18px`, `--r-ctl:12px`, `--ease` (sprężyna); karty 18 px, kontrolki 12 px, przyciski `.g` neutralne (akcent tylko na głównym przycisku), fokus 2 px, szkło na pasku bocznym, `prefers-reduced-motion`.
- `UI.tabs` zwraca `.seg` (`role=tablist`, `aria-selected`); `segs()` opakowuje ręcznie budowane rzędy `.btn.sm` (ten sam pierwszy atrybut `data-*`, jeden aktywny) w segment. `dkey()` pomija atrybuty znaczników (`data-ds7`, `data-st`, `data-apc`, `data-ap`).
- Moduł wzorcowy **Faktury** (`chrome()`, `bars()`, `kpis()`): zakładki modułu na górze widoku; wiersz `.ap-head` (Zakres + „Analizy działu ▾”); jeden przycisk główny + „Inne sposoby ▾” + „Ustawienia ▾” (węzły są przenoszone, więc zachowują obsługę zdarzeń); pasek `.ap-bar` (szukaj, sortuj, kierunek, eksport), „Filtry” + chipy aktywnych filtrów z ×; kafelki KPI. Tytuł strony (`.top h2`) jest tylko dla czytników ekranu, bo tytuł jest w okruszkach.
- „+” : na komputerze w pasku górnym (`#tbp`), na telefonie pływający `#fab` nad dolnym paskiem. Nic z tego nie zmienia danych ani logiki.
- Kolejne moduły przejmują wzorzec dopiero po akceptacji wzorca przez użytkownika.

## Partia #49 (styl „Apple minimal” w całej aplikacji)
- Wzorzec z Faktur jest teraz ogólny (`mod/apple.js`, funkcje `segs/views/chrome/primaries/filt/bars/crumbs/bnavFit/tabmem`):
  - `.ui-vw` (przełącznik widoków) i ręcznie budowane rzędy `.btn.sm` stają się segmentami `.seg`; `html .seg{flex-wrap:nowrap}`.
  - Zakładki modułu (pierwszy `.seg` w `#view`) są na górze widoku; wybrana zakładka jest pamiętana w `localStorage` pod `bos_apt_<panel>` (liczniki w nawiasach są pomijane), a przy wejściu do panelu przywracana raz.
  - „Symulacje działu” i „Strategia działu” (`data-dx`, tworzone przez `dpx`) są przenoszone do menu „Analizy działu ▾” w pasku `.main>.top`. Przyciski zachowują obsługę, a „← Wróć do panelu” działa jak dotąd.
  - `#cxbar` (zakres danych) to znacznik `details.ap-scope` w wierszu `.ap-head`.
  - `primaries()`: w rzędzie bez przycisku głównego pierwszy „Dodaj/Nowy/Wystaw/Utwórz/…” (bez `data-*`, bez `aria-pressed`) traci klasę `g` i staje się niebieski.
  - `filt()` + `chipsFor()`: `details` „Wyszukiwanie i filtry” → „Filtry (n z m)”, a pod nim chipy aktywnych filtrów z × (zdarzenie `change`; × reaguje na `pointerdown`, bo blur pola przebudowuje widok). `bars()` dokłada eksport i filtry do paska `.tbx` (szukaj/sortuj), gdy ten istnieje (`tbxEnhance` buduje go dopiero od 6 wierszy).
  - Tytuł strony `.main>.top h2/.sub` jest tylko dla czytników ekranu; okruszki: ostatni element skracany do części przed „ · ”; na komputerze rodzice okruszków skracają się przed ostatnim, a przycisk Asystenta ma 44 px w zakresie 821–1100 px.
  - Dolny pasek: etykiety do 2 linii, rozmiar czcionki dopasowywany do szerokości (`bnavFit`), pełna nazwa w `title`.
  - `.empty` (stan pusty): ikona, tytuł, jedno zdanie; przycisk akcji pod spodem.
  - „+”: komputer = `#tbp` w pasku górnym (`#fab` ukryty), telefon = pływający `#fab` nad dolnym paskiem (`#tbp` ukryty, gdy jest `#fab`).
- Kontrola jakości (poza repo, skrypty w katalogu roboczym): przegląd wszystkich ~96 paneli × 320/360/414/768/1024/1280 px, jasny i ciemny motyw, role Administrator/Kierownik projektu/Magazynier/Pracownik: brak przewijania poziomego, ucięć i nakładania (wyjątek: celowa nakładka „Zdjęcie” na okładce projektu).
- Znane, odziedziczone: `tbxEnhance` nie buduje paska szukania dla tabel <6 wierszy, więc po zawężeniu filtrem pole szukania znika do wyczyszczenia filtra (chipy zostają).
- Pasek boczny: szkło (`--glass` + blur) tylko na komputerze; na telefonie (≤820 px, szuflada) tło jest pełne `var(--sf)`, bo półprzezroczystość pokazywała szare przyciemnienie spod szuflady.

## Partia #50 (przycisk „Zgłoś błąd” → Zgłoszenia IT)
- `mod/report.js` (po `apple.js`): przycisk `#tbb` (ikona robaka, `btn g tbi`) w `#tbar` przed `#tbp`, dokładany przez MutationObserver (`ensure()`), widoczny tylko gdy `allowed()` zawiera `ph_it2` (wyłączony moduł lub ACL ukrywa przycisk). Klik: `collect('przycisk')` → `S.panel='ph_it2'` → po 80 ms `window.bosIt.form('app', ctx)`.
- `collect()` zwraca ekran (okruszki bez „Przejdź do:”), nazwę i id panelu, poprzedni ekran, aktywne `.seg`, otwarte okno, rolę/tryb/firmę, rozmiar ekranu, dotyk/mysz, motyw, online, UA, adres, datę budowy, ostatnie 8 kliknięć (tylko etykiety przycisków), 8 ekranów (opakowany `renderApp`) i 8 błędów (`error`, `unhandledrejection`, `console.error`, błędy ładowania zasobów); stan w `sessionStorage` `bos_rep`. `window.bosBug = {collect, lines}`.
- `mod/it.js`: `form(prefCat, ctx)`; bez `ctx` (formularz z listy) dane zbiera `bosBug.collect('z formularza Zgłoszeń IT')`, a bez `report.js` działa dawne `tech()`. Zgłoszenie dostaje `env` (tekst danych technicznych) i `scr` (nazwa ekranu). Szczegóły: „Kopiuj zgłoszenie” (`ticketText`), eksport ma kolumnę „Ekran”. `window.bosIt = {next, SLA, form, ID}`.
- `.wnb` (rozwijane „Zapisane automatycznie”) jest stylowane w `report.js`.
- Poprawki przy okazji: pływający „+” (`#fab`) chowa się, gdy otwarte jest okno (`.sheet.on`) na telefonie; w trybie prostym (`bos-simple`, <900 px) `.app` ma jedną kolumnę, bo przy 821–899 px obszar główny miał tylko 280 px (`mod/base.js`).

## Partia #51 (poprawki 1–5)
- Telefon: znaczek powiadomień `#tbar .tbn` ma `top:1px;right:-2px` (nie jest już ucinany u góry); zdjęcie profilu `#tbar .avb` i `.avh .avb` to `display:flex` z wyśrodkowanym SVG; pole „Szukaj w menu” (`.sb-q`) ma stałą neutralną ramkę, a ogólny niebieski pierścień fokusu `input:focus` jest wyłączony na wewnętrznym `.sb-qi`; pod treścią (`#view::after`, 84 px) jest miejsce na pływający „+” (tylko gdy jest `#fab`, ≤820 px). Wszystko w `mod/apple.js`.
- `mod/pwtools.js` (po `report.js`): dawny przycisk „Narzędzia” w projekcie (`#pwadv`, widok `PW.adv`) usunięty z `bos.html`. Zawartość rozdzielona na zakładki paska modułów projektu jako przełącznik widoków `.pwsg` (`UI.tabs('pwsg')`) nad treścią modułu: Pulpit (Moduły i fazy + Przypnij, Aktywność, Portfel, Automatyzacje), Zadania (Kanban, Eisenhower, RACI), Harmonogram (dawny „Kalendarz”: Fazy, Gantt, Gantt + kalendarz, Kalendarz pracy, Kamienie milowe, Linia czasu), Ludzie (Obciążenie, Podwykonawcy), Finanse (Budżet, Rozliczenie, Inwestor), nowy moduł Rejestry (Ryzyka, Decyzje, Akceptacje, Problemy). Rzędy „Powiązane” prowadzą do paneli: Finanse → Rentowność budów, Kaucje i gwarancje; Harmonogram → Terminy; Dokumenty → Budowa: dokumenty.
- Osadzanie dawnych zakładek: `embed()` podmienia na chwilę `id` prawdziwego `#view`, tak że stary kod rysuje do ukrytego `#view`, po czym `#pv` jest przenoszony do `#pwsgc` (z `PG.ok=p.id`, żeby stary wybór fazy się nie pokazywał). Nic nie jest przepisywane. `window.__PW={PW,PWM}` (bos.html) daje modułom dostęp do stanu projektu (`const` w bloku). `PDM[m]` nadpisuje rendery rdzeniowe; `projects` jest opakowane po raz ostatni: ustawia `PV.tab` na „Moduł: widok” i odświeża okruszki (`uxCrumbs`).
- `.pwsg` jest wykluczone z `tabmem()` w `apple.js` (pamięć ostatniej zakładki).


## Partia #52 (poprawki 6–11)
- `mod/wtdue.js` (po `wtd.js`): termin „do kiedy” w „Chcę zrobić”. Okno `ask()` (Dziś/Jutro/Za tydzień/własna data/„Bez terminu”) przechwytuje w fazie capture klik `[data-aw]` i `[data-oa]` w `#view`. Dane: `S.biz.wl=[{k,r,due}]` (akcje z katalogu), `S.biz.wlo=[{o,r,due}]` (własne zadania firmy). Opakowane: `wtdp` (data przy każdym wierszu), `mtkRows`/`mtkp` (wiersze „Chcę zrobić” w Moich zadaniach, filtr `src:wtd`, „Zrób teraz” = `bosOwnRun`), `calItems` (bez daty → grupa „Bez terminu”). `wtd.js` eksportuje `window.bosOwnRun`.
- Moje wnioski (`bos.html`, blok wnioskow): załączniki `att=[{n,t,z,u}]` (do 5 plików, limit z `bosBigFiles`: 8 MB z IndexedDB, inaczej 1,2 MB), pole `#wn_f`, pobieranie przez blob (`data-wnf="id|idx"`). Przy urlopie `att` trafia też do `lv`.
- `mod/trail.js`: ślad czerwonego znaczka w widoku sfery (`.sfv`): kafelki z alertami (`tr-a`, licznik, powód), sumy przy podsferach (`tr-h`), podsumowanie „Do zrobienia: N. Zacznij od: …”. `mod/sidebar.js` dodaje `.sb-n` także do modułów w drzewie sfer.
- `mod/dept.js`: Analizy i Strategie działu osobno dla każdego działu. `bosDeptOf(x)` mapuje moduł (lub stare `o.d`) na klucz działu `d_<slug obszaru>`, `bosDeptMods`, `bosDeptName`; nowe symulacje (R&D, Production, After Sales, IT, Intelligence); `sweep()` dokłada `dpx(S.panel)` modułom bez własnej analizy (tylko poza trybem prostym i dla ról z `fin` lub `org`). Rdzeń: `stEd`, `stOk`, `dpx` korzystają z `bosDeptOf`; nagłówek „Symulacje działu: <dział>”. Stare cele (`d` puste) = dział Admin / Management.
- `mod/apple.js`: poprawka duplikowania menu „Analizy działu” w CRM (`.ap-dxm` zastępowane, nie dokładane; sprzątanie przy `chrome()`). **Poprawka regresji:** przeniesiony do paska `.tbx` przycisk „Eksport tabeli” (`[data-xp]`) dostaje `_tbl` (tabela), a rdzeń (`bos.html`, handler `[data-xp],[data-xt]`) używa `b._tbl||…`. Wcześniej eksport tabel z paskiem (≥6 wierszy) nie robił nic.
- `mod/phones.js` (po `perms.js`): moduł `ph_it3` „Telefony i numery” w IT (`S.biz.phn`): numery, operator, plan, koszt, model, IMEI (15 cyfr), użytkownik (osoba z zespołu lub wpisana), status, historia przekazań, eksport. Edycja: Administrator/Prezes/HR; Dyrektor finansowy tylko odczyt. Nie przechowujemy PIN/PUK.
- `mod/accexp.js` (po `phones.js`): „Eksport tabeli” na liście Faktur otwiera wybór: tabela z widoku (bieżący format: Word/PDF/Excel/CSV), Comarch ERP Optima, Symfonia. Dwa ostatnie to REJESTR VAT w CSV (średnik, przecinek dziesiętny, kolumny Netto/VAT 23/8/5/0 + „inna stawka”, stawka liczona z VAT÷netto; robocze pomijane; kodowanie UTF-8 z BOM lub Windows-1250). **To nie jest oficjalny szablon importu producenta** (nie ma publicznego, sprawdzalnego opisu kolumn; JPK_V7 i EDI Optimy nie są zaimplementowane). Uprawnienie: `window.bosCanExport()` (ustawiane w `bos.html` przy opakowaniu `exportDoc`) + wpis w audycie. Stary eksport księgowej CSV (`mod/safety.js`, panel `eks`) bez zmian.
