# The BOS: krótka instrukcja

## Pierwsze kroki
1. Otwórz aplikację i wybierz: **Zaloguj się kontem Microsoft** (dane synchronizują się z Twoim OneDrive/SharePoint) albo **Lokalnie na tym urządzeniu**.
2. Na Pulpicie zobaczysz „Pierwsze kroki”: dane firmy i logo, pracownicy, pierwszy projekt, klienci i dostawcy, pierwsza faktura, kopia zapasowa.
3. Przycisk **‹ Cofnij** wraca do wyboru online/lokalnie. Działa tak samo za każdym razem (także po Demo, „Stwórz konto”, „Zaloguj się” i „Mam zaproszenie”).

## Faktury i KSeF
- **Formularz faktury ma cztery kroki:** Kontrahent, Pozycje, Płatność, Przegląd. Przechodzisz przyciskiem **Dalej** albo wybierasz krok u góry. Zapisać możesz w każdym kroku.
- **Pobierz dane:** wpisz NIP i wybierz **Pobierz dane**. Aplikacja najpierw sprawdza dane firmy już wpisane w aplikacji, potem wykaz podatników VAT (biała lista). Uzupełnia tylko puste pola. Przy fakturze zakupowej sprawdza też, czy rachunek jest na białej liście. Potrzebny jest internet; wykaz ma dzienny limit zapytań. Gdy nie odpowiada, wpisz dane ręcznie.
- Numeracja jest automatyczna. W ustawieniach faktur można ustawić wzorzec i osobne serie (np. FS dla zaliczkowych).
- Faktura zaliczkowa i końcowa (z odliczeniem zaliczek), rabat, odwrotne obciążenie, MPP i biała lista: aplikacja podpowiada, kiedy są wymagane.
- Faktury z KSeF importujesz z pliku. Aplikacja **nie wysyła** niczego do KSeF.
- Numer KSeF faktury sprzedażowej pojawia się na wydruku przy danych do płatności.
- **Od 1 stycznia 2027** nowa faktura sprzedażowa jest domyślnie oznaczana jako „KSeF”. Fakturę spoza KSeF (np. dla osoby prywatnej) wystawisz przez **Inne sposoby** → **Faktura sprzedaży poza KSeF**. Ponieważ aplikacja nie wysyła faktur do KSeF, ustal z księgową, gdzie będą wystawiane.

## Windykacja
- Lista zaległych faktur z odsetkami ustawowymi (stopę wpisujesz w ustawieniach) i rekompensatą 40/70/100 euro.
- **Wpłata** (częściowa lub pełna), **ugoda ratalna**, status sprawy, pismo do wydruku.
- **Wyciąg bankowy**: CSV, XLSX lub MT940. Układ kolumn jest zapamiętywany. Wpłata jest rozpoznawana po numerze faktury lub numerze KSeF w tytule. Pewne dopasowania są zaznaczone, resztę zaznaczasz ręcznie.
- Jeśli faktura ma numer KSeF, pismo do klienta podaje go i prosi o wpisanie go w tytule przelewu.
- Przypomnienia są **tylko w aplikacji** (Terminy, dzwonek). Nic nie jest wysyłane na zewnątrz.

## Budowa: dokumenty
- **Podwykonawcy**: data zgłoszenia umowy inwestorowi, 30 dni na zastrzeżenia (art. 647¹ KC), zgoda lub sprzeciw, oświadczenia o zapłacie, wzory pism.
- **Przedmiar i obmiar**: pozycje, import kosztorysu z CSV, procent wykonania.
- **Etapy i faktury**: protokół częściowy z obmiaru i szkic faktury etapowej.
- **Książka obiektu**: wpisy z datą i autorem, wydruk.
- Wzory pism są ogólne. Przed użyciem skonsultuj z prawnikiem.

## Księgowość i kopie
- Eksport faktur do CSV (średnik, przecinek dziesiętny). JPK generuje program księgowy.
- **Historia wersji**: automatyczne zapisy co 30 minut, ostatnie 12. Przywrócenie zapisuje wcześniej obecny stan.
- **Dziennik błędów**: do skopiowania i wysłania osobie wspierającej.

## Powiadomienia i pytania na ekranie
- Komunikaty pokazują się jako karty (na telefonie nad dolnym paskiem, na komputerze w prawym dolnym rogu): zielona to potwierdzenie, czerwona to błąd, niebieska to informacja. Znikają same, a pasek na dole karty pokazuje, ile czasu zostało. Kartę zamkniesz przyciskiem **×** albo przesunięciem w bok; najechanie myszą zatrzymuje czas.
- Gdy aplikacja pyta o decyzję, przycisk mówi, co się stanie, np. **Przywróć** albo **Dodaj mimo to**. **Anuluj**, klawisz Esc i Wstecz zamykają pytanie bez zmian.

## Menu, „Dodaj” i okna
- **Dodaj** (+) otwiera listę przy przycisku: „W firmie” (np. nowa faktura, klient, towar) i „W projekcie” (np. zadanie, spotkanie, notatka). Widzisz tylko to, do czego masz uprawnienia.
- Okno na telefonie zamkniesz, zsuwając je w dół za uchwyt lub tytuł.

## Formularze
- Gdy czegoś brakuje, aplikacja zaznacza pole na czerwono i pisze pod nim, co poprawić.
- Po wpisaniu NIP, numeru rachunku lub adresu e-mail widać od razu, czy zapis jest poprawny.

## Cofanie zamiast „Na pewno?”
Usunięcie wykonuje się od razu, a przez 8 sekund widać powiadomienie z przyciskiem **Cofnij** (na komputerze działa też Ctrl+Z).

## Zgłoszenia IT
- Każdy pracownik: **Zgłoś problem** (menu IT → Zgłoszenia IT albo „Chcę zrobić”). Wybierasz: błąd lub pomysł w aplikacji albo sprawa IT w firmie (sprzęt, konto, sieć).
- Informatyk (Administrator, Prezes) ustawia status, pilność, osobę prowadzącą i termin, dopisuje historię napraw.
- **Eksport dla twórcy**: PDF, Word, Excel lub CSV ze zgłoszeniami do aplikacji. Wysyłasz plik sam. Nic nie wychodzi automatycznie.

### Przycisk „Zgłoś błąd” na pasku górnym
- Ikonka robaka na pasku górnym (obok „+”) działa na każdym ekranie. Jedno dotknięcie otwiera **Zgłoszenia IT** z gotowym formularzem „Aplikacja The BOS: Błąd, coś nie działa”. Tytuł jest już wpisany (nazwa ekranu), Ty opisujesz tylko, co się stało.
- Aplikacja sama zapisuje w zgłoszeniu: ścieżkę ekranu, aktywne zakładki, otwarte okno, rolę i tryb, rozmiar ekranu, dotyk albo mysz, motyw, przeglądarkę, ostatnie 8 kliknięć (nazwy przycisków), ostatnie 8 ekranów i ostatnie błędy. **Nie zapisuje** haseł ani wpisanych danych. Całość widzisz w rozwijanym polu „Zapisane automatycznie” i możesz odznaczyć „Dołącz dane techniczne”.
- Informatyk widzi ekran w liście („ekran: Faktury”), w szczegółach i w eksporcie dla twórcy (kolumny „Ekran” i „Dane techniczne”). Przycisk „Kopiuj zgłoszenie” kopiuje całość jako tekst do wklejenia w wiadomość. Nic nie jest wysyłane automatycznie.
- Przycisk znika, jeśli moduł Zgłoszenia IT jest wyłączony lub niedostępny dla Twojej roli.

## Konto na tym urządzeniu
Panel konta pokazuje, jakie konto Microsoft jest zapamiętane. **Usuń konto** (potrzebny internet) kasuje Twój profil w OneDrive (listę firm i zatwierdzone urządzenia) oraz wszystko, co aplikacja zapamiętała na tym urządzeniu; trzeba przepisać kod z okna. Po ponownym zalogowaniu lista organizacji jest pusta. **Firmy nie są usuwane**: ich dane zostają w OneDrive / SharePoint i inni dalej z nich korzystają. Jeśli jesteś właścicielem firmy, która ma zniknąć, najpierw usuń organizację (następny rozdział).

## Usuwanie organizacji
Tylko właściciel firmy (online) albo administrator (lokalnie): **Ustawienia** → **Firma** → **Usuń organizację…**. To osobna czynność od „Usuń konto”. W oknie zobaczysz, co zniknie (lokalnie: dane z tego urządzenia; OneDrive / SharePoint: foldery firmy, także poufny, dla wszystkich osób; serwer: aplikacja nie ma tam uprawnień, więc tylko usuwa firmę z Twojej listy, dane musi skasować administrator serwera). Wybierasz: **Pobierz wszystkie dane i usuń** (najpierw zapisze się plik z kopią, dopiero potem drugi przycisk usuwa) albo **Usuń bez pobierania**. Na koniec wpisujesz nazwę firmy. Foldery z OneDrive trafiają do kosza Microsoft, skąd administrator może je jeszcze przywrócić, ale tylko przez ograniczony czas; liczyć na to nie należy. Pozostali pracownicy po następnej synchronizacji zobaczą komunikat, że firma została usunięta, i będą mogli usunąć ją z listy. **Opuść / usuń z mojej listy** w „Organizacje” działa inaczej: tylko Ty przestajesz widzieć firmę, jej dane zostają.

## Zaproszenie pracownika
HR lub Struktura organizacyjna → **Zaproś osobę**. W demo zaproszenia nie działają.

## Profil i Ustawienia
**Profil** (kółko w prawym górnym rogu) dotyczy tylko Ciebie: zdjęcie lub postać (dotknij kółka w menu), status, „Mój profil”, zmiana roli, stanowiska (demo) lub firmy, **Ustawienia** i **Wyloguj**.

**Ustawienia** (z profilu albo na dole menu bocznego) mają części:
- **Wygląd:** motyw, rozmiar tekstu (zwykły lub większy), wysoki kontrast, na telefonie także tryb prosty. Rozmiar tekstu i kontrast dotyczą tylko tego urządzenia.
- **Powiadomienia:** włączenie na tym urządzeniu, „Tylko pilne”, „Nie w nocy”, próbne powiadomienie.
- **Bezpieczeństwo:** blokada PIN-em lub hasłem.
- **Menu i Pulpit:** „Dostosuj menu” (także pokazywanie „Ostatnio”) i „Dostosuj pulpit”.
- **Aplikacja:** aktualizacje, samouczki, przewodnik, instrukcja, skróty klawiszowe na komputerze.
- **Konto:** synchronizacja, logowanie Microsoft, usunięcie konta.
- **Firma:** **Dane firmy** (nazwa, NIP, adres, kontakt, rachunek, logo i kolor w jednym oknie), faktury, KSeF, windykacja, czas pracy, uprawnienia, prośby o dostęp, moduły i menu, historia, eksport, kopia, RODO, usunięcie organizacji.

Każdy widzi tylko pozycje, do których ma uprawnienia.

Kalendarz, urlopy i zgłoszenia IT są w menu bocznym; błąd zgłosisz ikoną na górnym pasku.

## Menu konta i status
Kółko w prawym górnym rogu: status (Dostępny, Zajęty, Nie przeszkadzać, Poza biurem, z opisem i czasem wygaśnięcia) widzi cała firma. To tylko informacja, nic nie wycisza. Postać lub zdjęcie zmienisz, dotykając dużego kółka w menu. Poza biurem ustawia się samo podczas zatwierdzonego urlopu.

## Tabele
- Dotknięcie lub kliknięcie wiersza otwiera pozycję (w Fakturach: szczegóły w panelu z boku). Pozostałe działania są pod **⋯**.
- Na telefonie przesuń wiersz w prawo, aby otworzyć, albo w lewo, aby przejść do działania (np. wpłaty). Nic nie zapisze się bez potwierdzenia.

Tabel nie trzeba przewijać w bok. Aplikacja sama dopasowuje je do miejsca na ekranie:

- gdy miejsca jest dużo, widzisz pełną tabelę,
- gdy robi się ciaśniej, tabela ma mniejsze odstępy i mniejsze litery, a przyciski w wierszu układają się jeden pod drugim,
- gdy to nie wystarcza (tablet, telefon, wąskie okno), każdy wiersz staje się kartą z opisanymi polami. Na szerszym ekranie karty stoją obok siebie.

Po schowaniu paska bocznego albo powiększeniu okna tabela od razu się poszerza. Na telefonie listy są zawsze kartami. Kalendarze miesięczne także mieszczą się w całości. Wykres Gantta i tablica zadań z kolumnami nie są tabelami i nadal przesuwa się je palcem lub myszą.

## Stały układ ekranu
- U góry jest jeden pasek: ‹ › (cofnij, dalej), nazwa miejsca i gwiazdka (ulubione), a po prawej pomoc ⓘ, powiadomienia, zgłoszenie błędu i konto. Na telefonie menu otwierasz przyciskiem **Więcej** na dole.

Na każdym ekranie te same rzeczy są w tym samym miejscu:

1. **Pasek u góry:** ‹ › i gwiazdka po lewej, po prawej przycisk **ⓘ**.
2. **Zakładki** modułu, zawsze jako pierwszy rząd. Nie przewija się ich w bok. Gdy się nie mieszczą, przechodzą do kolejnego rzędu, a pozostałe są pod „Więcej”.
3. **Przyciski:** niebieski przycisk dodawania po lewej, obok pozostałe działania, po prawej „Zakres”.
4. Niżej treść.

Tak samo jest w modułach otwartego projektu (np. Finanse czy Kosztorys): pod zakładkami modułu są przyciski, a niżej treść.

**ⓘ** otwiera krótkie wyjaśnienie „Jak działa ten panel”. Przy pierwszym wejściu do panelu okienko otwiera się samo; zamkniesz je przyciskiem „Rozumiem”. Okienko nie przesuwa treści.

Na telefonie **dolny pasek** ma zawsze te same przyciski w tych samych miejscach. Gdy jesteś w panelu spoza paska, podświetla się „Więcej”.

## Pasek boczny

Na górze jest wyszukiwarka (Ctrl+K), pod nią przypięte moduły, potem Główne, Praca i Sfery, a na końcu ostatnio otwarte. Menu nie przeskakuje: wybrana pozycja zostaje w tym samym miejscu. Wybranie sfery zwija pozostałe. Przejście do modułu spoza menu rozwija jego sferę i nie zwija innych. Moduły, do których nie masz uprawnień, są ukryte; wiersz „Ukryte moduły… Pokaż” je odsłania. Strzałka u góry zwija menu do ikon. „Dostosuj menu” (w Ustawieniach) otwiera na dole menu układ i zestawy. Na telefonie menu otwiera się z lewej, zamkniesz je krzyżykiem, Esc, tłem lub przesunięciem w lewo.

## Pulpit

Na górze widzisz datę i powitanie, potem „Wymaga uwagi”. Każdą sprawę otworzysz przyciskiem „Otwórz” lub odłożysz do jutra („Odłóż”). Odłożone wracają następnego dnia, a „Pokaż odłożone” przywraca je od razu. Pod listą są liczby (kliknięcie otwiera właściwy moduł), potem jeden rząd skrótów. „Dziś na budowie” jest zwinięte dla ról biurowych. Zawartość Pulpitu wybierzesz w **Ustawienia → Dostosuj pulpit**.

## Chcę zrobić, Kalendarz, Zadania, Wnioski

W kalendarzu dotknij karty (Zaległe, Dziś, W tym tygodniu), żeby zobaczyć tylko tę grupę; własne wpisy przełożysz na jutro lub dziś. W „Moich zadaniach” zadania są pogrupowane według terminu, a „Zrobione” zamyka zadanie jednym kliknięciem. W „Moich wnioskach” wybierz rodzaj wniosku nad listą; wycofanie można cofnąć. Osoby, które rozpatrują wnioski, widzą ich licznik przy pozycji w menu. Pomoc do panelu rozwiniesz przyciskiem „Jak działa ten panel”.

## Wszystkie prace, Działalność bieżąca, Projekty
- W menu działów nie ma już osobnej pozycji „Działalność bieżąca”, bo powtarzała moduły widoczne obok. Wszystkie wpisy ogólne są w **Cała działalność bieżąca**.

W „Wszystkich pracach” filtry są w jednym pasku (szukanie, Typ, Sfera), projekty w tabeli, a zadania na tablicy z zakładkami kolumn na telefonie. „Cała działalność bieżąca” ma grupy modułów, które rozwijasz kliknięciem; grupy z alertami są rozwinięte od razu. W „Wszystkich projektach” przycisk „+ Nowy projekt” jest przy filtrach, a wybrany widok (Kafelki, Lista, Portfel) zostaje zapamiętany na tym urządzeniu.

## Ulubione
Gwiazdka w pasku u góry dodaje panel do ulubionych. Przypięte są na górze menu bocznego, a ostatnio otwarte na jego końcu.

## Na telefonie
- Na listach widać najpierw jeden główny przycisk; pozostałe działania są pod **Więcej**.
- W menu pozycje osobiste i „Praca” stoją w dwóch kolumnach, a pod nimi są **Sfery**.
- Po otwarciu modułu ze strony sfery przycisk **Wstecz** wraca do listy modułów tej sfery.

## Wstecz, Dalej i klawisz Esc
Aplikacja pamięta widoki od chwili otwarcia firmy (panel, zakładka, otwarty projekt).
- **‹ i ›** w górnym pasku przechodzą do poprzedniego i następnego widoku. Wyszarzony przycisk oznacza, że nie ma już dokąd przejść.
- **Cofnij na telefonie** (przycisk lub gest) oraz przycisk Wstecz przeglądarki działają tak samo. Jeśli jest otwarte okno lub menu, najpierw je zamykają. Aplikacja zamyka się dopiero z pierwszego widoku.
- **Esc na komputerze** zamyka otwarte okno lub menu, a gdy nic nie jest otwarte, wraca o jeden widok. W polu tekstowym Esc nie zmienia widoku.
- Razem z widokiem wracają otwarty projekt i jego zakładka, widok kalendarza i miejsce przewinięcia. Filtry w części modułów mogą zostać takie, jakie ustawiono ostatnio.
- Zmiana firmy lub roli oraz wyjście do ekranu startowego czyszczą historię. To, co nie zostało zapisane w otwartym oknie, przepada po jego zamknięciu.

## Brak internetu
Zmiany zapisują się na urządzeniu i wysyłają po powrocie sieci. Przy konflikcie dwóch osób aplikacja pokazuje, co wybrać.

## Dla administratora
- Logowanie Microsoft wymaga identyfikatora aplikacji Azure (`MICROSOFT_CLIENT_ID`) ustawionego przy budowaniu.
- Aktualizacje: Ustawienia → Sprawdź aktualizacje. Gdy jest nowa wersja, u góry ekranu widać „Jest nowa wersja aplikacji” z przyciskami „Zainstaluj” i „Pomiń tę wersję”. Informacja zostaje po zamknięciu i ponownym otwarciu aplikacji, także bez internetu, dopóki nie zainstalujesz aktualizacji albo jej nie pominiesz. Pominięta wersja nadal czeka w panelu konta, a nowsza pokaże się znowu.

## Pasek boczny: szukanie, Asystent, ścieżka, F5
- Pole „Szukaj w menu” na górze paska znajduje moduły po nazwie i ścieżce (np. „Biznes”). Enter otwiera pierwszy wynik.
- „Asystent” (skrót Ctrl K) szuka w danych firmy: faktury, klienci, towary, pracownicy.
- Ścieżka u góry jest klikalna: kliknięcie sfery otwiera jej widok, kliknięcie „Magazyn” wraca do wyboru magazynu.
- Po odświeżeniu strony (F5) wracasz do ostatniego miejsca. Zamknięcie karty lub wylogowanie to kasuje.
- Przy logowaniu online zawsze wybierasz, którego e-maila Microsoft użyć.

## Wylogowanie i usuwanie konta
Menu profilu (kółko w prawym górnym rogu) → **Wyloguj**. Gdy możliwości jest więcej, aplikacja pyta, z czego: z firmy (wybór firmy), z konta aplikacji (ekran logowania) albo z aplikacji (konto Microsoft lub wybór lokalnie/online). „Usuń konto…” jest w **Ustawienia → Konto**: kasuje konto z urządzenia (firm nie usuwa; do tego służy „Usuń organizację…”). W „Konto i synchronizacja” → „Usuń konto” kasuje też profil w OneDrive. Zgody dla aplikacji cofniesz na stronie konta Microsoft (linki są w oknie).

## Inne zmiany
- PDF z eksportu ma zaznaczalny tekst.
- Protokoły: wpisz własny tytuł.
- Zakładek projektu nie trzeba przewijać. Gdy się nie mieszczą, pozostałe są pod „Więcej”.
- Magazyn → wybór magazynu ma widok „Mapa” (OpenStreetMap, wymaga internetu).
- Role w demo budowlanym mają realistyczne uprawnienia (np. pracownik budowy nie widzi finansów).

## Nowy wygląd (etap próbny: Faktury)
Aplikacja dostaje spokojniejszy styl: jaśniejsze karty, przełączniki zakładek zamiast rzędu przycisków i jeden niebieski przycisk główny. W Fakturach: zakładki są pod paskiem górnym, „Wystaw fakturę” jest głównym przyciskiem, inne sposoby dodania i ustawienia są w rozwijanych menu, a nad listą są cztery kafelki z sumami. Filtry pokazują wybrane warunki jako znaczniki, które usuniesz krzyżykiem. Na telefonie „+” pływa nad dolnym paskiem. Pozostałe moduły zmienię po Twojej akceptacji tego wzoru.

## Nowy wygląd w całej aplikacji
Wszystkie panele mają ten sam układ: zakładki modułu pod paskiem górnym, jeden niebieski przycisk główny, reszta w rozwijanych menu, filtry z znacznikami do usunięcia krzyżykiem i spokojne stany puste. Analizy i symulacje działu to osobne pozycje menu (patrz „Analizy i symulacje działu”). Aplikacja pamięta, której zakładki użyłeś ostatnio w danym panelu. Na telefonie „+” (szybkie dodawanie) jest pływającym przyciskiem nad dolnym paskiem, a na komputerze w pasku górnym. Styl działa w jasnym i ciemnym motywie.

## Projekt: koniec przycisku „Narzędzia”
- Dawny przycisk „Narzędzia” został usunięty. Jego zawartość jest teraz w zakładkach paska nad projektem, jako przełącznik widoków tuż pod paskiem:
  - **Pulpit:** Moduły i fazy (z oś zdarzeń i „Przypnij do paska bocznego”), Aktywność, Portfel, Automatyzacje.
  - **Zadania:** Kanban, Eisenhower, RACI.
  - **Harmonogram** (dawny Kalendarz): Kalendarz, Gantt (na laptopie otwiera się od razu), Kalendarz pracy, Kamienie milowe, Linia czasu.
  - **Ludzie:** Obciążenie, Podwykonawcy. **Finanse:** Budżet, Rozliczenie, Inwestor.
  - **Rejestry** (nowa zakładka): Ryzyka, Decyzje, Akceptacje, Problemy.
- Skróty do Rentowności budów, Kaucji i gwarancji, Terminów i „Budowa: dokumenty” są w rzędzie „Powiązane” pod odpowiednią zakładką. Zakładki możesz wyłączyć w „⚙ Ustawienia”.
- Telefon: znaczek powiadomień nie jest już ucinany, zdjęcie profilu jest wyśrodkowane, pole „Szukaj w menu” ma zwykłą szarą ramkę, a pod treścią jest wolne miejsce na niebieski „+”.


## Chcę zrobić
- **Szukaj**: wpisz np. „faktura”, „usterka”, „urlop”. Enter otwiera pierwszy wynik.
- **Kafelki**: dotknij kategorii, potem czynności. „+” dodaje ją do Twojej listy z terminem, gwiazdka przypina na górze ekranu.
- **Moja lista** jest Twoja osobista. Kółko po lewej oznacza „Zrobione” (można cofnąć), przycisk z datą zmienia termin. Pozycje są też w **Moich zadaniach** i w kalendarzu.
- **Zadania i procedury firmy**: dodają je i zmieniają Administrator, Prezes, HR i Kierownik projektu. Pod „⋯” są: przypisanie osobie, postęp zespołu, edycja, usunięcie.
- **Gotowe procedury**: odbiór łazienki, przed betonowaniem, BHP nowego pracownika. Dopasuj kroki do swojej firmy.
- Postęp innych osób widać po synchronizacji danych firmy.

## Moje wnioski: załączniki
Do wniosku (np. urlopu) możesz dołączyć do 5 plików (zdjęcia, PDF, Word, Excel, tekst). Limit rozmiaru jest podany pod polem. Załączniki są na liście wniosków i można je pobrać.

## Czerwony znaczek: gdzie jest do zrobienia
W widoku sfery (np. Produkt) kafelki z alertami mają licznik i powód, podsfery sumę, a na górze jest „Do zrobienia: N. Zacznij od: …” z przyciskami do właściwych modułów. W pasku bocznym liczniki są też przy modułach w drzewie.

## Analizy i symulacje działu
W menu każdego działu (np. HR, Finanse, Sprzedaż, IT, R&D) obok „Pulpitu” i „Projektów” są dwie osobne pozycje. Na telefonie znajdziesz je po wybraniu sfery (np. Biznes), przy nazwie działu. Na ekranach modułów nie ma przycisków analiz ani symulacji.

- **Analizy:** cele działu i ich wyniki kluczowe. „Nowy cel” dodaje cel, „Dodaj wynik kluczowy” dopisuje miernik, a „−” i „+” zmieniają jego realizację.
- **Symulacje:** suwaki „co, jeśli” z wynikiem liczonym od razu. Nie zmieniają danych firmy. W dziale Operacje jest też symulacja opóźnienia projektu: wybierz projekt z listy.

Obie pozycje widzą osoby z dostępem do modułów działu, które mają własne analizy (np. Magazyn w Fulfilment, CRM w Sprzedaży), oraz osoby z dostępem do finansów lub struktury firmy. Sam dostęp do „Projektów” lub „Szkoleń” ich nie otwiera. Cele może dodawać Administrator, Prezes i osoba z prawem edycji w modułach działu. Wcześniejsze cele są w swoich działach, a cele bez działu w Admin / Management.

## IT: Telefony i numery
Nowy moduł w IT: lista służbowych numerów z operatorem, kosztem, modelem i IMEI, z informacją, kto ma który numer i od kiedy. „Przekaż” zapisuje historię. PIN i PUK nie są przechowywane. Edytują Administrator, Prezes i HR.

## Eksport faktur: Optima i Symfonia
- Na liście Faktur „Eksport tabeli” pyta o format: **Tabela z widoku** (dotychczasowy: Word, PDF, Excel, CSV), **Comarch ERP Optima** albo **Symfonia**.
- Dwa ostatnie to rejestr VAT w pliku CSV z podziałem na stawki 23, 8, 5 i 0%. Robocze faktury są pomijane, a okno ostrzega o brakującym NIP i niestandardowej stawce.
- **Ważne:** to nie jest oficjalny szablon importu producenta. Przy pierwszym imporcie zmapuj kolumny w kreatorze programu albo sprawdź plik na kopii bazy. Gdy księgowa przyśle przykładowy plik importu, układ można dopasować dokładnie.
- Naprawione: „Eksport tabeli” w tabelach z paskiem szukania nie robił nic po zmianie wyglądu.

## Mój ekwipunek i Moje uprawnienia
- W pasku bocznym w „Główne” (pod „Moje wnioski”) są dwie pozycje dla każdego pracownika.
- **Mój ekwipunek:** narzędzia, odzież robocza, hełm i sprzęt BHP, dokumenty. Każda pozycja ma stan (Posiada, Do otrzymania, Do wymiany, Do zwrotu), rozmiar, datę, termin ważności i zdjęcie. „Potwierdź odbiór” potwierdza, że rzecz dotarła, „Zgłoś wymianę” informuje magazyn. Administrator, Prezes, HR, Kierownik projektu i Magazynier wybierają osobę z listy.
- **Moje uprawnienia:** szkolenia BHP, badania lekarskie, uprawnienia (np. prace na wysokości) ze skanem. Wpis dodany przez pracownika czeka na potwierdzenie przez HR. Brak wymaganych badań lub szkolenia BHP jest oznaczony, a termin ≤30 dni trafia do czerwonego znaczka.

## Samochody
Biznes › Operacje › Samochody: rejestr pojazdów (numer rejestracyjny, VIN, przebieg, OC, AC, przegląd, serwis), kierowca z historią przekazań, koszty i alerty o terminach. Edytują Administrator, Prezes i Kierownik projektu, a Dyrektor finansowy i Księgowy mają odczyt. Walidacja: numer rejestracyjny nie może się powtórzyć, VIN ma 17 znaków (bez I, O, Q), niższy przebieg wymaga potwierdzenia.

## Konta i gotówka
- Biznes › Finanse › Konta i gotówka: rachunki bankowe (numer NRB z kontrolą cyfr kontrolnych), karty firmowe (ostatnie 4 cyfry, ważność, limit, kto ją ma) i kasy gotówkowe z wpłatami i wypłatami. Salda wpisujesz ręcznie, bo aplikacja nie łączy się z bankiem.
- **Pełny numer karty** możesz zapisać opcjonalnie. Jest szyfrowany Twoim hasłem (min. 10 znaków) na tym urządzeniu: samej aplikacji nie da się go odczytać bez hasła, a zapomnianego hasła nie da się odzyskać (zapisz numer ponownie). Po 5 błędnych hasłach jest minuta przerwy, a odsłonięty numer znika po 30 sekundach. CVV i PIN nigdy nie są zapisywane. Każde odsłonięcie jest w audycie (bez numeru).

## Płatności: dane do przelewu i plik do banku
- Faktury do zapłaty są w trzech grupach: **Zaległe i na dziś**, **W ciągu 7 dni** i **Później**, każda z sumą na górze.
- Zaznacz faktury w kolumnie „Wybór” i kliknij **Plik przelewów: N zaznaczone**, żeby przygotować jeden plik tylko z nimi.
- **Wpłata częściowa** działa też przy fakturach zakupu: wszędzie w aplikacji liczy się potem tylko pozostała kwota.
- Termin zapłaty zmienisz w menu „⋯” → **Termin zapłaty**.
- Przy każdej fakturze do zapłaty jest **Dane do przelewu**: odbiorca, numer rachunku (sprawdzany), kwota, tytuł, data i konto do obciążenia, każde pole z „Kopiuj” oraz „Kopiuj wszystko”. Przy podzielonej płatności (MPP) są też kwota VAT, NIP i numer faktury. Powyżej 15 000 zł aplikacja przypomina o białej liście VAT. Brakujący numer rachunku można wpisać na miejscu.
- **Numer KSeF w przelewie.** Od 1 stycznia 2027 r. przy przelewie za fakturę z KSeF trzeba podać jej numer KSeF. W „Dane do przelewu” numer faktury i numer KSeF są osobno, każdy ze swoim „Kopiuj”. Aplikacja stawia numer KSeF na początku tytułu przelewu (także w pliku dla banku), a w przelewie MPP od 2027 r. wpisuje go w miejsce numeru faktury. Liczy się dzień przelewu. Jeśli numeru brakuje albo ma błąd, zobaczysz ostrzeżenie i możesz go wpisać na miejscu.
- **Kilka faktur jednym przelewem:** aplikacja przygotowuje osobny przelew za każdą fakturę. Jeśli łączysz płatności sam w banku, potrzebujesz zbiorczego identyfikatora z KSeF (aplikacja go nie tworzy).
- **Otwórz stronę banku** otwiera stronę główną wybranego banku w nowej karcie. Aplikacja niczego nie wypełnia w banku (nie ma połączenia PSD2), więc wklejasz skopiowane dane.
- **Plik przelewów do banku:** zaznaczasz faktury i pobierasz plik tekstowy w formacie Elixir (Windows-1250) do wczytania w bankowości firmowej. Nic nie jest wysyłane ani oznaczane jako opłacone. **Plik nie był testowany z żadnym bankiem:** w banku sprawdź podgląd przed autoryzacją.

## Procedury firmy: okno kroku i znacznik postępu
- „Zrób to” przy procedurze otwiera małe okno: nazwa, pasek postępu (krok x z y i procent), opis kroku, przyciski „Przejdź dalej: <zakładka>” lub link zewnętrzny oraz „Zrobione”, „Wstecz”.
- Po „Przejdź dalej” okno się zamyka, a na ekranie zostaje **znacznik postępu**: pastylka z kółkiem procentów i bieżącym krokiem. Dotknięcie rozwija listę kroków (✓ zrobione, bieżący, następne) i przycisk „Otwórz krok”. „Ukryj” zwija go całkiem.
- W edytorze każdy krok ma tytuł, opis, zakładkę lub link https oraz **powtarzanie**: „Stała liczba razy” (np. Piętro 3 z 10) albo „Pytaj po każdym razie” (wybierasz „Powtórz” albo „Następny krok”). Nazwę powtórzenia ustalasz sam (Piętro, Ściana, Pomieszczenie).
- Postęp jest zapisany na tym urządzeniu, a nie w chmurze.

## Dziennik audytu
Naprawione: wpisy z nowych modułów (eksport Optima/Symfonia, telefony, konta i karty, samochody, ekwipunek, przelewy, procedury) wcześniej się nie zapisywały. Teraz są widoczne w Audycie (zakładki Dostęp, Zmiana, Eksport, Uprawnienia).

## Historia zmian w kadrach i cofanie działań pracownika
Widzą ją **Administrator** i **Prezes**. Otworzysz ją w trzech miejscach:
- **Ustawienia** → **Firma** → **Historia zmian i cofanie**,
- Kadry → **Historia zmian**,
- karta pracownika → **Cofnij działania tego pracownika** (od razu pokazuje zmiany zrobione przez tę osobę).

Zapisywane są zmiany danych pracowników, stanowisk, urlopów i nieobecności, czasu pracy, postępów szkoleń, dokumentów i szkoleń, kandydatów oraz wdrożeń. Przy każdej zmianie widać, kto i kiedy ją wprowadził, którego pola dotyczy oraz jaka była wartość przed i po.

Jak cofnąć zmiany:
1. Zawęź listę filtrami: kto zmienił, czego dotyczy, daty, stan.
2. Zaznacz zmiany i wybierz **Cofnij zaznaczone**, albo przy jednej wybierz **Cofnij ten wpis**.
3. Sprawdź **Podgląd przed cofnięciem**.
4. Zatwierdź. Jeśli masz dwie role (administratora i pracownika), aplikacja poprosi o PIN lub hasło administratora.

Cofane są tylko wybrane zmiany. Jeżeli to samo pole (lub powiązane) zmieniono później, aplikacja go nie nadpisuje: zmiana trafia do **Konfliktów** i pokazuje wartości przed zmianą, po niej i obecną. Taką poprawkę wprowadź ręcznie. Historia nie jest kasowana: każde cofnięcie to nowy wpis.

Warto wiedzieć:
- Historia zaczyna się od tej wersji aplikacji i obejmuje Kadry, a nie całą aplikację.
- Przechowywane jest 1000 ostatnich wpisów o danych zwykłych i 1000 o poufnych. Wpisy o danych poufnych (dokumenty, kandydaci, wdrożenia) leżą w folderze poufnym.
- W pracy tylko na tym urządzeniu pole „kto” zależy od wybranej tam osoby lub roli.
- **Usuń dane byłej osoby** (RODO) oraz usunięcie kandydata czyszczą też treść wpisów o tej osobie.
- Wszyscy w firmie powinni mieć aktualną wersję aplikacji. Starsza wersja poprosi o aktualizację.

## Wygląd i ruch
- **Przyciski:** główna akcja jest wypełniona kolorem z lekkim cieniem, pozostałe mają ramkę, przełączniki widoków (pastylki) są płaskie. Klikalne karty i kafelki mają przy najechaniu ramkę, a kafelki KPI strzałkę ›.
- **Cyfry:** kwoty i liczby mają równą szerokość cyfr, a kolumny liczbowe w tabelach są wyrównane do prawej.
- **Ładowanie i puste listy:** zamiast kółka jest szkielet w kształcie widoku. Pusta lista mówi, co się tu pojawi, i podaje jedną akcję.
- **Ruch:** widoki wchodzą kaskadą, lista przesuwa się na miejsce po usunięciu pozycji, cyfry w kafelkach „toczą się” do nowej wartości, okna znikają po około 0,15 s, a okładka projektu rośnie do jego nagłówka. Po włączeniu w systemie „ograniczenia ruchu” zostaje tylko krótkie wygaszanie.
- **Formularze:** w dłuższych formularzach (np. Samochody) na wierzchu są najważniejsze pola, resztę otworzysz w sekcjach „Terminy…” i „Dane techniczne i uwagi”. Przy błędzie w ukrytym polu sekcja otwiera się sama.
- **Konta i gotówka:** poprawka danych. Wcześniej rachunki trafiały do tablicy rozliczeń międzyokresowych. Aplikacja sama przenosi je do osobnej listy przy następnym odświeżeniu.

## Powiadomienia
**Ustawienia → Powiadomienia → Włącz** (przeglądarka zapyta o zgodę). Do tej części prowadzi też przycisk w oknie dzwonka. Aplikacja pokaże na telefonie lub komputerze najwyżej 3 najważniejsze alerty dziennie (każdy raz) i podsumowanie. **Tylko pilne** ogranicza do pilnych, **Nie w nocy** wycisza godziny 22–7, **Wyślij próbne** sprawdza, czy system pokazuje powiadomienia. Powiadomienia działają, gdy aplikacja jest otwarta lub działa w tle (zainstalowana jako aplikacja). Przy całkiem zamkniętej aplikacji nie przyjdą: to wymaga serwera. Treść to tylko tytuły alertów, bez kwot.

## Bezpieczeństwo logowania
Po 5 błędnych hasłach logowanie blokuje się na 30 sekund, a kolejne błędy wydłużają blokadę (najwyżej 15 minut). Dotyczy lokalnych kont aplikacji (praca bez Microsoft). To samo dotyczy PIN-u i hasła blokady online: 5 prób, potem przerwy 30 s, 60 s i tak dalej (najwyżej 15 minut). Szczegóły i zalecenia dla organizacji: `docs/BEZPIECZENSTWO.md`.

## Zgodność z prawem
Biznes › Prawo › **Zgodność z prawem**: lista kontrolna RODO, prawa pracy, BHP, KSeF i umów. Przy każdym punkcie oceniasz: Zgodne / Do poprawy / Nie dotyczy, wpisujesz, kto odpowiada, notatkę i datę następnego przeglądu. Aplikacja dodaje ostrzeżenia z Twoich danych (przeterminowane badania i szkolenia, umowy kończące się w 30 dni, faktury sprzedaży bez NIP). Zaległe przeglądy i punkty „Do poprawy” trafiają do dzwonka. **To nie jest porada prawna**: odwołania do przepisów mogą być nieaktualne, a punkty „Do weryfikacji” wymagają potwierdzenia z prawnikiem. Eksport zapisuje listę jako dokument (Word, PDF, Excel, CSV).


## Zrzut ekranu w zgłoszeniu błędu
Gdy klikniesz ikonę robaka w pasku górnym, aplikacja robi zrzut aktualnego ekranu i dołącza go do formularza Zgłoszeń IT razem z danymi technicznymi. Na zrzucie widać to, co jest na ekranie, w tym dane, dlatego można go odznaczyć („Dołącz zrzut ekranu”). Możesz też dodać własny obraz (np. zrzut z telefonu). Zrzut trafia tylko do zgłoszenia w danych firmy. W szczegółach zgłoszenia jest podgląd i „Pobierz zrzut”. Obrazy spoza aplikacji (np. kafelki mapy) mogą być puste, a w niektórych przeglądarkach (np. Safari) zrzut może się nie zrobić. Wtedy dodaj własny obraz.

## Wpłaty od klientów (faktury sprzedażowe)
Faktura sprzedażowa czekająca na zapłatę ma status **Do opłacenia**. Gdy klient zapłacił, kliknij **Wpłata** przy fakturze (w Faktury albo w Należności), wpisz kwotę (domyślnie cała pozostała), datę i sposób. Wpłata niższa niż kwota faktury daje status **Częściowo opłacona: X z Y** i na liście oraz w należnościach liczy się tylko pozostała kwota. Wpłata równa lub wyższa zamyka fakturę (nadwyżka zapisuje się jako nadpłata). Błędną wpłatę cofniesz w tym samym oknie przyciskiem „Cofnij”. Pisma i przypomnienia dla klienta (Windykacja oraz „Przypomnienie” w Należności) pokazują wartość brutto, wpłaconą kwotę i kwotę pozostałą do zapłaty. Nic nie jest wysyłane automatycznie, a treść kopiujesz lub otwierasz w poczcie.

## Pulpit działu
W menu każdego działu (np. IT, HR, Finanse) pierwszą pozycją jest „Pulpit <dział>”. Pokazuje najważniejsze liczby z modułów działu (np. w IT liczbę numerów telefonów i otwartych zgłoszeń, w HR zespół i urlopy do akceptacji, w Finanse faktury do opłacenia i zaległe), listę „Wymaga uwagi”, projekty działu z postępem i skróty do modułów. Dotknięcie liczby otwiera odpowiedni moduł. Widzisz tylko liczby z modułów, do których masz dostęp. Projekt trafia na pulpit działu, gdy w jego ustawieniach wybierzesz obszar tego działu. R&D i Production nie mają jeszcze własnych danych, więc pokazują tylko projekty.

## Samochody: koszty
W module Samochody przełącznik „Pojazdy / Koszty” pokazuje koszty wszystkich pojazdów. Możesz filtrować po rodzaju (np. tylko paliwo albo naprawy), po pojeździe i po okresie, zobaczyć sumy według rodzaju i wyeksportować dokładnie to, co widzisz (Word, PDF, Excel, CSV).

## Faktury, Towary i statystyki, Należności
To trzy osobne moduły w dziale Finanse, każdy z własnym uprawnieniem. Faktury edytujesz bez przycisku „Edytuj”: otwórz fakturę i zmień pola, a zapis zatwierdź przyciskiem „Zapisz”. Filtr KSeF (wszystkie, tylko KSeF, bez KSeF) jest w „Filtry”.

## Płynne przejścia
Przy przejściu do innego modułu stary ekran łagodnie przenika w nowy (ok. 0,3 s), zamiast przebudowywać się na oczach. Lewe menu zachowuje swoje przewinięcie. Jeśli w systemie włączono „ogranicz ruch”, zostaje tylko krótkie przenikanie bez przesuwania.

## Proste logowanie i dostęp
- **Zaproszenie pracownika.** W panelu konta (Organizacja → „Kod i link zaproszenia”; w aplikacji także przycisk „Zaproś osobę” w Zespole) wybierz, kogo zapraszasz: **pracownika z listy HR** (e-mail bierze się z HR) albo **innego użytkownika** z własną nazwą, rolą i e-mailem (np. zewnętrzne biuro księgowe lub HR). Potem „Napisz e-mail do…” (otwiera list zaadresowany tylko do tej osoby), „Kopiuj wiadomość” albo „Pokaż kod QR”. Link jest przypisany do tego jednego adresu: z innego konta Microsoft aplikacja nie pozwoli dołączyć. Osoba otwiera link, widzi swoje imię i rolę, loguje się i trafia do firmy. Folder firmy w OneDrive lub SharePoint nadal musisz mu udostępnić.
- **iPhone po instalacji aplikacji.** Zainstalowana aplikacja nie widzi linku otwartego w Safari. Na ekranie startowym dotknij „Skopiuj zaproszenie”, a w aplikacji wybierz kafelek „Mam zaproszenie do firmy”: otworzy się osobny ekran z polem na link lub kod. Na górze jest „‹ Cofnij”, który zawsze wraca do wyboru online/lokalnie. Z zaproszenia można tylko dołączyć do istniejącej firmy; założenie nowej organizacji jest w tym czasie zablokowane.
- **Zgoda administratora (dla informatyka).** W panelu firmy rozwiń „Dla informatyka: jednorazowa zgoda administratora”, wyślij gotową wiadomość. Po jednym zatwierdzeniu pracownicy nie zobaczą komunikatu „Potrzebna zgoda administratora”. Adres główny aplikacji musi być zarejestrowany jako adres przekierowania (SPA) w rejestracji aplikacji w Entra ID, zob. `docs/microsoft-setup.md`.
- **Blokada: PIN lub hasło.** Online jest obowiązkowa: przy pierwszym wejściu ustawiasz PIN (4–8 cyfr) albo hasło (min. 6 znaków), a przy następnych wejściach go wpisujesz. Czas autoblokady i odcisk palca lub twarz (opcjonalnie) ustawisz w panelu konta › „Blokada aplikacji”. PIN lub hasło tylko zasłania ekran, nie szyfruje danych. Po 5 błędach aplikacja wprowadza coraz dłuższe przerwy. Zapomnianego PIN-u lub hasła pozbywasz się, logując się ponownie hasłem Microsoft („Nie pamiętam PIN-u ani hasła”). Pracując tylko na tym urządzeniu (bez Microsoft) blokada jest opcjonalna i można ją wyłączyć.
- **„Pamiętaj mnie na tym telefonie”.** Aplikacja otwiera się od razu online, bez pytania „online czy lokalnie”. Dane i tak otwiera dopiero Twój PIN lub hasło. Logowanie Microsoft wygasa po ok. 24 godzinach; wtedy pokaże się baner „Zaloguj”, a do tego czasu aplikacja działa na danych zapisanych na telefonie.
- **Instalacja w 3 krokach.** Ekran instalacji pokazuje trzy duże kroki dla iPhone’a, Androida i komputera.
- **Tryb prosty (dla pracownika słabo ogarniającego telefon).** Na pulpicie są trzy duże przyciski: Rozpocznij / Zakończ pracę, Moje zadania i Dodaj zdjęcie. Urlop, usterki, materiały i raport dnia są pod „Więcej opcji”. Tryb włączysz i wyłączysz w **Ustawienia → Wygląd**; „Pełna aplikacja” na Pulpicie też go wyłącza.

## Zakładanie firmy i dołączanie (miejsce danych na początku)
- **Utwórz firmę** (panel konta › Organizacja albo ekran „Zacznijmy od firmy” po pierwszym logowaniu). **Krok 1 z 2: gdzie będą dane firmy.** Wybierasz OneDrive, SharePoint albo serwer firmowy, a aplikacja od razu sprawdza, że miejsce działa. **Krok 2 z 2: nazwa i Twój tytuł.** Po „Utwórz firmę” aplikacja otwiera się już wewnątrz firmy, więc wszystko, co wpiszesz dalej, zapisuje się od razu w wybranym miejscu i widzą to inni.
- **Twój tytuł w firmie.** Prezes, Właściciel (np. jednoosobowa działalność), Inne (wpisujesz własny, np. Wspólnik) albo **Na razie nie**. Z tytułem zakładamy Ci osobę w Zespole z pełnym dostępem (poziom „Prezes”). „Na razie nie” zostawia tylko konto Administrator, a swoje konto osobowe dodasz później w Zespole.
- **Dołącz do istniejącej firmy.** Masz zaproszenie (kod albo link) albo wklejasz link do folderu firmy albo wybierasz bibliotekę SharePoint albo wpisujesz adres serwera. Aplikacja szuka w tym miejscu firmy (plik `.bos-company.json`; starsze firmy bez pliku rozpoznaje po nazwie folderu `The BOS - nazwa - …`). Tytuł jest opcjonalny: z tytułem dopisujemy Cię do Zespołu jako zwykłego pracownika (uprawnienia nadaje administrator, a Prezes dostaje powiadomienie). Bez tytułu nic się nie zmienia.
- **Jedno logowanie online.** Przy logowaniu przez Microsoft nie ma osobnego „konta aplikacji”, formularza „Stwórz konto”, hasła do organizacji ani kodu organizacji: loginem jest Twój e-mail Microsoft, a aplikację odblokowuje lokalny PIN lub hasło (rozdział „Jedno logowanie online: konto Microsoft i PIN lub hasło”). Ekrany „Stwórz konto” i „Zaloguj się” zostają tylko w pracy lokalnej i w Demo.
- **Co dalej z folderem.** Folder firmy (OneDrive, SharePoint) udostępniasz pracownikom sam; aplikacja niczego nie wysyła automatycznie.


## Przycisk „Cofnij do wyboru” na ekranie startowym
„‹ Cofnij do wyboru: online / lokalnie” jest widoczny na każdym ekranie startu aplikacji: na wyborze Demo / Stwórz konto / Zaloguj się, po „Wróć” z Dema, w „Stwórz konto”, „Zaloguj się” i na liście firm. Nie ma go tylko w formularzu „Nowy biznes”, który ma własne „Wstecz”.

## Powiadomienia w Demo i w prawdziwej firmie
Dzwonek, liczniki w menu i powiadomienia systemowe dotyczą wyłącznie prawdziwej firmy. W Demo na początku jest pusto: w oknie dzwonka dotknij **Pokaż przykładowe powiadomienia**, jeśli chcesz je przetestować. Przykłady widać do wyjścia z Dema.

## Liczba powiadomień przy ikonie (jak w komunikatorach)
Zainstaluj aplikację na ekranie telefonu, otwórz **Ustawienia → Powiadomienia** i dotknij **Włącz**. **iPhone** (iOS 16.4 i nowszy) pokazuje liczbę przy ikonie po instalacji i zgodzie na powiadomienia. **Android** nie pokazuje liczby, tylko kropkę. Aplikacja nie ma serwera, więc liczba odświeża się, gdy jest otwarta lub działa w tle. W Demo liczby nie ma.

## Instrukcja krok po kroku (OneDrive, SharePoint, serwer)
Dla osób, które słabo znają komputer: **Instrukcja krok po kroku** w kreatorze firmy, na ekranie instalacji, na ekranie logowania i w panelu konta. Obejmuje: konto Microsoft, instalację na iPhonie, Androidzie i komputerze, pierwsze logowanie, OneDrive (zakładanie firmy, udostępnianie folderu, dołączanie), zaproszenie linkiem i kodem QR, dane poufne, SharePoint, serwer firmowy (z gotową wiadomością do informatyka), dysk sieciowy, zgodę administratora i listę najczęstszych kłopotów. Ta sama treść jest w pliku `docs/PODLACZENIE-KROK-PO-KROKU.md`. Kroki w Microsoft, Apple i Google opisano według ich dokumentacji, nazwy przycisków mogą się nieco różnić.

## Gdzie trzymać dane firmy: chmura, serwer, tylko to urządzenie
W kreatorze firmy karty są w dwóch grupach. **W chmurze Microsoft:** OneDrive (najprościej, wystarczy darmowe konto) i SharePoint (dla firm z Microsoft 365). **Na serwerze lub dysku firmy:** serwer firmowy z adresem na `https`; dysk sieciowy (Synology, QNAP, „dysk S:”) podłącza do serwera informatyk, bo przeglądarka sama nie sięga do takich dysków. Jest też trzecia możliwość poza kreatorem: na ekranie startowym **Lokalnie na tym urządzeniu**. Działa bez konta i bez internetu, ale dane są tylko w tej przeglądarce i nie ma wspólnej pracy, więc kopię zapasową zrób plikiem. Szczegóły krok po kroku: „Instrukcja krok po kroku” w kreatorze lub `docs/PODLACZENIE-KROK-PO-KROKU.md`.

## Kopie zapasowe: automatyczne i przed aktualizacją
Aplikacja sama robi na urządzeniu **kopię dobową** (przy pierwszym otwarciu po północy, a gdy jest otwarta o północy, zaraz po niej) oraz **kopię przed każdą aktualizacją**. Trzyma 14 kopii dobowych i 5 przedaktualizacyjnych, a każda firma ma własne. Demo nie jest kopiowane. Listę kopii i przywracanie znajdziesz w panelu **Księgowość i kopie** → **Kopie zapasowe i historia wersji**. Dwa ograniczenia: przeglądarka nie uruchamia niczego, gdy jest zamknięta, więc kopia za noc powstanie dopiero po otwarciu; a kopie zapisane na urządzeniu nie pomogą, gdy zgubisz telefon, dlatego co jakiś czas pobierz też plik kopii (**Ustawienia** → **Firma** → **Kopia zapasowa** → **Pobierz plik kopii**) i schowaj go poza urządzeniem.

## Jedno logowanie online: konto Microsoft i PIN lub hasło
- **Jak to działa.** Logujesz się kontem Microsoft (Twój login to e-mail), a aplikację na tym urządzeniu odblokowujesz PIN-em lub hasłem. Aplikacja nie zakłada osobnego konta ani hasła do organizacji. Kim jesteś w firmie, wynika z Twojego e-maila i z listy osób w Zespole.
- **Jedna rola.** Jeśli jesteś administratorem (albo Prezesem), wchodzisz jako administrator. Jeśli jesteś zwykłym członkiem firmy, wchodzisz jako pracownik: gdy nie ma Cię jeszcze w Zespole, aplikacja dopisze Cię tam jako Pracownika z najniższymi uprawnieniami, a Prezes dostanie powiadomienie.
- **Dwie role (właściciel, który jest też pracownikiem).** Przy wejściu pytamy „Jak wchodzisz?”: jako administrator albo jako pracownik. Każda rola ma **własny** PIN lub hasło i aplikacja nie pozwoli ustawić w obu tego samego. Zmienić rolę możesz w menu profilu → „Zmień rolę: administrator / pracownik”: niezapisane zmiany zapisują się, a potem wpisujesz PIN lub hasło tej drugiej roli (jest też „Wróć”).
- **Po odświeżeniu strony (F5).** Przez pierwszą minutę po odblokowaniu aplikacja nie pyta o PIN ponownie. Dłużej niż minutę w tle, zależnie od ustawionego czasu autoblokady, wymaga PIN-u.
- **Stary PIN z tego telefonu.** Pojedynczy PIN ustawiony w poprzedniej wersji jest przejęty raz: zostaje PIN-em Twojej roli (przy dwóch rolach: roli pracownika, bezpieczniej) i potem możesz go zmienić.
- **Czego to nie robi.** PIN i hasło zasłaniają ekran, nie szyfrują danych zapisanych w przeglądarce. Role (administrator, pracownik) to ustawienia widoku, a nie zabezpieczenie danych: dane w folderze firmy zabezpiecza wyłącznie jego udostępnienie.

## Test na prawdziwych kontach
Krótka lista do przejścia na komputerze i telefonie: `docs/TEST_NA_URZADZENIACH.md`.

## Wykresy na Pulpicie i karta budowy
- **Gotówka: najbliższe 90 dni** pokazuje, jak zmieni się stan gotówki, jeśli faktury zostaną opłacone w terminie. Nie obejmuje płac, podatków ani kosztów bez faktury, a zaległości klientów nie są liczone jako wpływ.
- **Budżet i koszty budów** pokazuje, ile wydano i ile wyniesie koszt na koniec. Czerwony kolor oznacza, że budżet zostanie przekroczony. Wybierz budowę, aby ją otworzyć.
- W projekcie budowlanym (widok „Cały projekt”) sekcje **Budżet i koszty** oraz **Na budowie** zbierają kwoty, usterki i faktury zakupu z przyciskami do szczegółów.
- To, co widzisz, zależy od uprawnień Twojej roli.

## Koszty budowy i przewidywany zysk
- Te same koszty widać w projekcie (zakładka Finanse), na Pulpicie i w Rentowności budów: praca, wpisane wydatki i koszty oraz zapłaty dla podwykonawców.
- **Przewidywany zysk** to wartość umowy minus koszt na koniec budowy (budżet albo wyższa prognoza).

## Projekt, kalendarz i przegląd Finansów
- Projekt otwiera się od razu na Pulpicie. **Cały projekt albo fazę** wybierasz z listy pod nazwą projektu.
- W projekcie jest 5 części: **Przegląd, Plan, Koszty, Budowa, Dokumenty**. Pod nimi wybierasz moduł. Jeśli moduł ma kilka widoków (np. Zadania: Kanban), jego przycisk jest listą wyboru.
- **Ustawienia projektu** (koło zębate): zdjęcie projektu i włączone moduły.
- **Lista projektów** pokazuje termin, budżet ze zmianami i liczbę zadań po terminie.
- **Zadania** pokazują domyślnie tylko niezakończone, zaległe na górze. Nad listą jest pasek podziału: **Ukończone, W toku, Do zrobienia, Po terminie** — kliknij, aby zobaczyć tylko te zadania, kliknij ponownie, aby wrócić.
- **Stan projektu** (na kafelku, liście i Pulpicie): paski **Czas**, **Prace** (udział ukończonych zadań) i **Budżet** (tylko dla osób widzących kwoty). Czerwony: minął termin albo przekroczono budżet. Żółty: są zadania po terminie, prace są o ponad 15 punktów za czasem albo koszty o ponad 15 punktów przed pracami. To porównanie orientacyjne: każde zadanie liczy się tak samo.
- **Pulpit** ma oś czasu faz z kreską „dzisiaj”. **Finanse** pokazują, na co idą pieniądze, i wydatki narastająco na tle budżetu. **Ryzyka** mają macierz 5×5, **BHP** tabelę uprawnień osób, **Ludzie** paski otwartych zadań, **Dziennik budowy** galerię zdjęć.
- **Struktura:** ukończone fazy są zwinięte. **Ludzie:** stanowisko i telefon z kartoteki pracownika. **Ryzyka:** największe na górze, z kolorem oceny.
- **Magazyn:** lista zawiera tylko miejsca, które mają magazyn. Przy zakładaniu nowego wybierasz, dla czego ma być.
- **BHP:** każda osoba to jedna linia. Kliknij, żeby zobaczyć szczegóły.
- **Dokumenty i pliki** to jedna lista z filtrem. Zakładki „Pliki” już nie ma.
- W kalendarzu projektu każde zadanie to jeden pasek od początku do końca. Kliknij pasek, żeby otworzyć zadanie.
- Na liście zadań kliknij wiersz, żeby otworzyć zadanie. **+ Podzadanie** i **Magazyn zadania** są w menu „⋯”.
- **Finanse → Przegląd** pokazuje 6 najważniejszych kwot i wykres. Kliknij kwotę, żeby zobaczyć, skąd się bierze. Pozostałe wskaźniki są niżej.

## Na telefonie
- Listy (np. Faktury) pokazują po dwa pola w rzędzie, więc na ekranie mieści się więcej pozycji.
- Przycisk **Dodaj** („+”) jest na dolnym pasku.

## Telefon, tablet i duży monitor

- **Filtry na telefonie** otwierają się od dołu ekranu. Zamkniesz je przyciskiem „Gotowe”, dotknięciem przyciemnionego tła albo „Wstecz”.
- **Na tablecie** menu boczne jest węższe, a górny pasek pokazuje samą nazwę ekranu.
- **Małe przyciski z ikoną** (strzałki, koło zębate, krzyżyk, gwiazdka) działają jak dawniej; po najechaniu myszą lub w czytniku ekranu mają nazwę.


## Dane poufne: rachunki i windykacja
- Jeśli firma ma **folder poufny** (Organizacja › „Włącz folder poufny”), rachunki bankowe, karty, kasy z saldami i sprawy windykacyjne też są teraz w nim. Przenoszą się same przy pierwszej synchronizacji właściciela po aktualizacji.
- Zaktualizuj aplikację na wszystkich urządzeniach. Starsza wersja nie wczyta nowych danych, dopóki jej nie zaktualizujesz.
- Starsze wersje plików w historii OneDrive mogą nadal zawierać te dane.
- Stawki i budżety projektów nie są rozdzielane: widzi je każdy, kto ma dostęp do folderu firmy.

## Układ ekranów

- Główny przycisk ekranu jest po prawej stronie, pod zakładkami. Eksport znajdziesz w menu „Więcej” lub „⋯” przy tabeli.
- Gdy zakładek jest więcej niż sześć, reszta jest pod „Więcej”.
- Dłuższe objaśnienia otworzysz przyciskiem „ⓘ Jak to działa”.
- Osoby mają awatar z inicjałami. Zdjęcie lub rysowaną postać ustawisz w menu profilu → „Wygląd”.

## Menu

- Powiązane ekrany są pod jedną pozycją i przełączasz je zakładkami u góry: Projekty, Portfel, Harmonogram, BHP i uprawnienia, Należności, Gwarancje i kaucje, Finanse z Raportami.
- „Projekty” i „Analizy” działu pojawiają się w menu, gdy dział ma projekt lub cel. Pierwszy cel dodasz z pulpitu działu („Moduły działu”).
- „Zakresy dostępu” i „Kontekst danych” są w Ustawieniach, w części „Firma”.
- Modułów bez treści (w przygotowaniu) nie ma w menu.

## Zadania, faktury, płatności, rentowność, kaucje i pulpit
- **Moje zadania**: aplikacja sama wybiera Twoją osobę. Jeśli nie ma Cię w zespole, administrator może kliknąć „To ja: dodaj mnie do zespołu”.
- **Faktury**: typ i kategoria są pod nazwą kontrahenta; pozostałe działania są w menu ⋯.
- **Płatności**: po zaznaczeniu faktur na dole widać ich liczbę i sumę.
- **Rentowność budów**: kliknij nazwę budowy, aby zobaczyć koszty.
- **Kaucje**: projekty bez kaucji są na krótkiej liście z przyciskiem „Ustaw kaucję”.
- **Pulpit**: „Dostosuj pulpit” ukrywa sekcje i zmienia ich kolejność.

## Lejek, rekrutacja, magazyn, urlopy i karta firmy
- **Sprzedaż i Rekrutacja**: przeciągnij kartę do innego etapu myszą; na telefonie użyj przycisków na karcie.
- **Magazyn (lista)**: pasek pod ilością pokazuje stan; kreska to minimum.
- **Urlopy**: „Kalendarz zespołu” pokazuje urlopy, wnioski do decyzji i dni z wpisanym czasem pracy.
- **CRM i Kontrahenci**: kliknięcie firmy otwiera kartę z osobami kontaktowymi, historią, fakturami, zamówieniami i szansami.

## Zgodność z prawem, szkolenia, symulacje, plan biura
- **Zgodność z prawem**: dotknij nazwy obszaru, aby rozwinąć punkty. Pilne są na górze.
- **Szkolenia**: termin kursu obowiązkowego ustawisz w „Edytor”.
- **Symulacje**: wynik widać także na wykresie. W menu są te, które korzystają z danych firmy; pozostałe znajdziesz w wyszukiwarce.
- **Wirtualne biuro**: inicjały na biurku pokazują, kto przy nim pracuje.

## Na budowie, oferty i import
- **Dziś na budowie** (menu, pod „Moje zadania”): obecność brygady, zdjęcie, wpis do dziennika i usterka jednym dotknięciem. Na dole raport dzienny i tygodniowy dla inwestora (bez kwot).
- **Rysunek na zdjęciu usterki:** po wybraniu zdjęcia zaznacz miejsce palcem i wybierz **Zapisz rysunek**.
- **Podpis palcem:** przy raporcie dziennym, liście obecności i protokole odbioru. Podpisy trafiają tylko na wydruk i nie są zapisywane. To nie jest podpis kwalifikowany.
- **Oferta w PDF:** w projekcie, w zakładce kosztorysu. Ceny z kosztorysu są netto; wybierasz VAT i termin ważności.
- **Wczytaj z Excela:** u dołu list pracowników, kontrahentów i towarów (.xlsx lub .csv; wzór do pobrania w oknie).
- **Logo i dane firmy** z „Danych firmy” pojawiają się na wydrukach.
- Aby zapisać PDF, w oknie drukowania wybierz **Zapisz jako PDF**.
