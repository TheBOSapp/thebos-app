# Instrukcja krok po kroku: podłączenie OneDrive, SharePoint i serwera

> Ten plik jest generowany z `src/lib/setupGuide.ts` poleceniem `node --experimental-strip-types scripts/gen-setup-guide.mjs`. Nie edytuj go ręcznie, zmieniaj plik źródłowy.

Ta instrukcja prowadzi przez wszystkie ustawienia krok po kroku. Nie musisz znać się na komputerach. Wykonuj punkty po kolei.

Jeśli coś się nie uda, wróć do poprzedniego kroku lub zajrzyj do części „Gdy coś nie działa” na końcu.

**Pogrubienie** oznacza przycisk lub napis, który zobaczysz na ekranie. Nazwy przycisków w Microsoft, Apple i Google bywają trochę inne albo leżą w innym miejscu, bo firmy zmieniają je z czasem. Wtedy szukaj podobnego słowa.

## Spis treści

1. [Którą opcję wybrać?](#1-którą-opcję-wybrać)
2. [Konto Microsoft: jak je mieć](#2-konto-microsoft-jak-je-mieć)
3. [Zainstaluj aplikację na telefonie lub komputerze](#3-zainstaluj-aplikację-na-telefonie-lub-komputerze)
4. [Pierwsze logowanie i zgody](#4-pierwsze-logowanie-i-zgody)
5. [OneDrive: zakładam firmę](#5-onedrive-zakładam-firmę)
6. [OneDrive: udostępniam folder pracownikom](#6-onedrive-udostępniam-folder-pracownikom)
7. [Dołączam do firmy (pracownik, OneDrive)](#7-dołączam-do-firmy-pracownik-onedrive)
8. [Zaproszenie pracownika: link i kod QR](#8-zaproszenie-pracownika-link-i-kod-qr)
9. [Finanse i kadry w osobnym folderze (dane poufne)](#9-finanse-i-kadry-w-osobnym-folderze-dane-poufne)
10. [SharePoint: firma w Microsoft 365](#10-sharepoint-firma-w-microsoft-365)
11. [Serwer firmowy (dla informatyka)](#11-serwer-firmowy-dla-informatyka)
12. [Dysk sieciowy (Synology, QNAP, „dysk S:”)](#12-dysk-sieciowy-synology-qnap-dysk-s)
13. [Informatyk: zgoda administratora](#13-informatyk-zgoda-administratora)
14. [Liczba powiadomień przy ikonie](#14-liczba-powiadomień-przy-ikonie)
15. [Gdy coś nie działa](#15-gdy-coś-nie-działa)

## 1. Którą opcję wybrać?

*Dla: Właściciel lub osoba zakładająca firmę.*

Aplikacja musi gdzieś trzymać dane firmy. Do wyboru są trzy miejsca w kreatorze firmy: OneDrive i SharePoint (chmura Microsoft) oraz serwer firmowy. Jest też czwarta możliwość poza kreatorem: praca tylko na tym urządzeniu. Poniżej znajdziesz wskazówki, jak wybrać.

1. **Pracujesz samodzielnie lub w małej firmie i nie wiesz, co wybrać? Wybierz OneDrive.** To najprostsze. Potrzebujesz tylko darmowego konta Microsoft. Dane są w folderze na Twoim OneDrive, a Ty udostępniasz go pracownikom.
2. **Firma ma Microsoft 365 (firmowe adresy e-mail, Teams) i dane mają być firmowe, a nie prywatne? Wybierz SharePoint.** Dane trzyma witryna firmy, więc nie znikną razem z kontem jednej osoby. Potrzebne jest konto firmowe i zwykle pomoc informatyka.
3. **Firma ma własny serwer i informatyka? Wybierz Serwer firmowy.** To ustawienie wykonuje informatyk. W tej instrukcji jest gotowa wiadomość do niego.
4. **Masz dysk sieciowy w biurze (Synology, QNAP, „dysk S:”)? Przeczytaj część „Dysk sieciowy”.** Przeglądarka nie ma do niego dostępu, ale są trzy proste rozwiązania.
5. **Chcesz tylko spróbować albo pracować bez internetu i bez konta? Na ekranie startowym wybierz „Lokalnie na tym urządzeniu”.** Dane zostają tylko w tej przeglądarce i nie synchronizują się z innymi osobami. Kopię zapasową robisz plikiem (część „Dysk sieciowy”, ostatni krok).
6. **Jesteś pracownikiem? Niczego nie wybierasz.** Korzystasz z miejsca wybranego przez właściciela firmy. Poproś go o zaproszenie i przejdź do części „Dołączam do firmy”.

## 2. Konto Microsoft: jak je mieć

*Dla: Każdy, kto będzie logował się do aplikacji.*

Do aplikacji loguje się kontem Microsoft. To zwykły adres e-mail z hasłem. Jest darmowe.

1. **Sprawdź, czy już je masz.** Masz je, jeśli zdarzyło Ci się korzystać z Outlooka, Hotmaila, Skype’a, Xboxa, Office’a lub OneDrive albo logować się adresem e-mail do Windowsa.
2. **Jeśli nie masz, otwórz w przeglądarce stronę account.microsoft.com.** Przeglądarka to program, w którym oglądasz strony internetowe (Chrome, Safari, Edge). Wpisz adres w długim polu na samej górze i naciśnij Enter.
3. **Dotknij Utwórz konto.**
4. **Wybierz, jaki adres e-mail ma być Twoim loginem.** Możesz użyć adresu, który już masz (np. z Gmaila). Najprościej wybrać **Uzyskaj nowy adres e-mail**, wtedy powstanie nowy adres kończący się na @outlook.com.
5. **Ustal hasło i zapisz je w bezpiecznym miejscu.** Microsoft może poprosić o kod z SMS-a albo z e-maila. Wpisz go w okienko. To normalne i służy Twojemu bezpieczeństwu.
6. **Zapamiętaj adres e-mail i hasło.** Będą potrzebne za każdym razem, gdy aplikacja poprosi o logowanie.

**Warto wiedzieć:**

- Konto firmowe (do pracy lub szkoły) dostajesz od informatyka firmy. To inny rodzaj konta niż prywatne. SharePoint wymaga konta firmowego, OneDrive działa z prywatnym.
- Jeśli logowanie adresem Gmail kończy się błędem, załóż nowy adres @outlook.com. To najpewniejsze rozwiązanie.

## 3. Zainstaluj aplikację na telefonie lub komputerze

*Dla: Każdy.*

Aplikacja otwiera się dopiero po zainstalowaniu. Instalacja oznacza, że na ekranie telefonu lub komputera pojawi się ikona aplikacji. Nic nie pobierasz ze sklepu. Adres aplikacji: https://thebosapp.github.io/thebos-app/

### iPhone i iPad

1. **Otwórz Safari.** To niebieska ikona kompasu. W Safari ta opcja na pewno jest. Jeśli klikniesz link w Messengerze albo w innej aplikacji, otworzy się okno, w którym tej opcji często brakuje. Wtedy otwórz Safari i wpisz adres ręcznie.
2. **Wpisz adres https://thebosapp.github.io/thebos-app/ w pasku adresu i przejdź na stronę.**
3. **Dotknij przycisku Udostępnij.** To kwadrat ze strzałką do góry. Na nowszych telefonach bywa w menu „…” obok paska adresu.
4. **Przesuń listę w górę i dotknij Dodaj do ekranu początkowego.**
5. **Dotknij Dodaj w prawym górnym rogu.** Jeśli widzisz przełącznik „Otwórz jako aplikację internetową”, zostaw go włączony.
6. **Zamknij Safari i otwórz aplikację z nowej ikony na ekranie początkowym.** Od teraz zawsze otwierasz ją z tej ikony.

### Telefon z Androidem (Chrome)

1. **Otwórz Chrome.** To kółko w kolorach czerwonym, żółtym, zielonym i niebieskim.
2. **Wpisz adres https://thebosapp.github.io/thebos-app/ w pasku na górze i przejdź na stronę.**
3. **Dotknij trzech kropek w prawym górnym rogu.**
4. **Wybierz Dodaj do ekranu głównego, a potem Zainstaluj aplikację.** W niektórych telefonach pozycja od razu nazywa się **Zainstaluj aplikację**.
5. **Dotknij Zainstaluj.** Ikona pojawi się na ekranie głównym i na liście aplikacji.

### Komputer (Windows lub Mac)

1. **Otwórz Chrome albo Edge i wpisz adres aplikacji w pasku adresu.**
2. **Po prawej stronie paska adresu kliknij ikonę instalacji.** To mały monitor ze strzałką. Potem kliknij **Zainstaluj**.
3. **Jeśli nie ma takiej ikony, otwórz menu przeglądarki (trzy kropki).** W Chrome wejdź w **Zapisz i udostępnij**, potem **Zainstaluj…**. W Edge szukaj w menu „…” słowa „Zainstaluj”.
4. **Aplikacja otworzy się we własnym oknie. Ikonę znajdziesz w menu Start (Windows) albo w Launchpadzie (Mac).**

**Warto wiedzieć:**

- Aplikację zainstalujesz tylko raz na każdym urządzeniu. Na telefonie i na komputerze osobno.

## 4. Pierwsze logowanie i zgody

*Dla: Każdy.*

Przy pierwszym logowaniu aplikacja przenosi Cię na stronę Microsoft. To prawidłowe: hasło wpisujesz bezpiecznie na stronie Microsoft.

1. **Otwórz aplikację z ikony na ekranie.** Zobaczysz pytanie, jak chcesz pracować. Wybierz **Online – wybierz konto Microsoft**, a nie **Lokalnie na tym urządzeniu**.
2. **Na stronie Microsoft wpisz swój adres e-mail i dotknij Dalej, potem wpisz hasło i dotknij Zaloguj.**
3. **Jeśli Microsoft zapyta, czy zostać zalogowanym, wybierz Tak (tylko na własnym telefonie lub komputerze).**
4. **Microsoft pokaże listę uprawnień. Dotknij Akceptuję.** Aplikacja prosi o dostęp do plików w Twoim OneDrive, żeby zapisywać tam dane firmy. Aplikacja nie ma własnego serwera: dane trafiają wyłącznie do OneDrive, SharePointa lub serwera Twojej firmy.
5. **Po zalogowaniu wrócisz do aplikacji.** Jeśli zamiast tego zobaczysz napis „Potrzebna zgoda administratora”, przejdź do części „Informatyk: zgoda administratora”.
6. **Ustaw swój PIN lub hasło do aplikacji.** Aplikacja poprosi o to tylko raz na tym urządzeniu: ustal PIN (4 do 8 cyfr) albo hasło (min. 6 znaków) i wpisz je dwa razy. Potem przy każdym wejściu odblokowujesz nim aplikację. To nie jest hasło do Microsoft i nie jest nigdzie wysyłany.

**Warto wiedzieć:**

- Jeśli jesteś jednocześnie właścicielem firmy i jej pracownikiem, aplikacja zapyta, jak wchodzisz (administrator czy pracownik). Każda rola ma osobny PIN lub hasło.
- Jeśli zapomnisz PIN-u, dotknij **Nie pamiętam PIN-u ani hasła** i zaloguj się ponownie hasłem Microsoft. Dane firmy zostają, ustawisz tylko nowy PIN.
- Jeśli aplikacja pokaże przycisk **Nadaj dostęp**, wybierz go i zaakceptuj uprawnienia na stronie Microsoft. Po powrocie powtórz poprzednią czynność.
- Logowanie wygasa po około dobie. Wtedy aplikacja nadal działa na danych zapisanych w telefonie, a u góry pokaże przycisk **Zaloguj**.

## 5. OneDrive: zakładam firmę

*Dla: Właściciel firmy.*

Aplikacja sama założy folder firmy na Twoim OneDrive i od razu zacznie w nim zapisywać wszystko, co wpiszesz.

1. **Zainstaluj aplikację i zaloguj się (części wyżej).**
2. **Dotknij Utwórz nową firmę.** Ten ekran („Zacznijmy od firmy”) pojawia się po pierwszym logowaniu. Jeśli go nie widzisz, dotknij ikony synchronizacji przy dzwonku na górnym pasku, znajdź część **Firmy** i dotknij **Utwórz firmę**.
3. **Krok 1 z 2: dotknij OneDrive, a potem Połącz i sprawdź.** Nie musisz niczego zmieniać, folder zostanie założony w głównym folderze Twojego OneDrive. Gdy się uda, zobaczysz zielony napis „Połączono: OneDrive”.
4. **Krok 2 z 2: wpisz nazwę firmy i wybierz swój tytuł.** Do wyboru są **Prezes**, **Właściciel**, **Inne** (wpisujesz własny) albo **Na razie nie**. W jednoosobowej działalności wybierz Właściciel.
5. **Dotknij Utwórz firmę.**
6. **Aplikacja otworzy się już wewnątrz firmy.** Na Twoim OneDrive powstał folder „The BOS - nazwa firmy - kod”. Wszystko, co wpiszesz, zapisuje się w nim od razu.
7. **Teraz udostępnij folder pracownikom (następna część).**

**Warto wiedzieć:**

- Nie usuwaj i nie przenoś folderu „The BOS - …” w OneDrive. To są dane firmy.

## 6. OneDrive: udostępniam folder pracownikom

*Dla: Właściciel firmy.*

Pracownik zobaczy dane firmy dopiero wtedy, gdy udostępnisz mu folder. Najłatwiej zrobić to na komputerze.

1. **Na komputerze otwórz stronę onedrive.com i zaloguj się tym samym kontem Microsoft.** Możesz to też zrobić w aplikacji OneDrive na telefonie, ale na komputerze jest wygodniej.
2. **Kliknij Moje pliki i znajdź folder „The BOS - nazwa firmy - …”.**
3. **Zaznacz folder (kółko w rogu) i kliknij Udostępnij.**
4. **W polu wpisz adres e-mail pracownika i naciśnij Enter.** To musi być adres, którego pracownik użyje do logowania w Microsoft. Możesz wpisać kilka osób.
5. **Obok pola wybierz uprawnienie Może edytować.** To ważne. Bez edycji pracownik niczego nie zapisze w aplikacji.
6. **Kliknij Wyślij.** Pracownik dostanie e-mail od OneDrive.
7. **Wyślij pracownikowi także zaproszenie z aplikacji.** Dotknij ikony synchronizacji, w części **Firmy** dotknij **Kod i link zaproszenia**, wybierz osobę (pracownika z listy HR albo innego użytkownika) i dotknij **Napisz e-mail do…** albo pokaż kod QR. Zaproszenie jest tylko dla tej jednej osoby i jej adresu e-mail. Samo nie daje dostępu do plików. Dostęp daje udostępnienie folderu.

**Warto wiedzieć:**

- Nie używaj opcji „Każdy, kto ma link”. Wtedy każdy, kto dostanie link, zobaczy dane firmy. Wybierz „Określone osoby” (wpisane adresy).
- Według odpowiedzi na forum Microsoft osoby z prawem edycji mogą same udostępniać folder dalej, a prostego przełącznika, który by to zablokował, nie ma. Udostępniaj tylko zaufanym osobom.
- Z prywatnego konta Microsoft można udostępniać folder osobom, które też mają konto Microsoft. Dlatego pracownik zakłada darmowe konto (część „Konto Microsoft”).
- Kto ma dostęp do folderu firmy, może czytać i zmieniać wszystkie dane, które w nim są. Finanse i kadry możesz wydzielić (część „Finanse i kadry w osobnym folderze”).
- Aby odebrać komuś dostęp, otwórz folder w OneDrive, wybierz **Zarządzaj dostępem** i usuń tę osobę.

## 7. Dołączam do firmy (pracownik, OneDrive)

*Dla: Pracownik.*

Właściciel założył firmę i udostępnił Ci dostęp. Teraz połączysz z nią swój telefon.

1. **Poproś właściciela firmy o dwie rzeczy.** Po pierwsze: o udostępnienie folderu firmy na Twój adres e-mail Microsoft. Po drugie: o zaproszenie do aplikacji (link albo kod QR).
2. **Zainstaluj aplikację i załóż konto Microsoft, jeśli go nie masz (części wyżej).**
3. **Z zaproszeniem: otwórz link z wiadomości albo zeskanuj kod QR aparatem telefonu.** Zobaczysz duży przycisk logowania z już wpisanym adresem. Zaloguj się i aplikacja przeniesie Cię do firmy.
4. **iPhone, gdy link nie działa w zainstalowanej aplikacji: otwórz aplikację i dotknij Mam zaproszenie do firmy.** Wklej tam skopiowany kod lub link z zaproszenia. Aplikacja z ekranu początkowego nie widzi linków otwartych w Safari, więc trzeba je wkleić.
5. **Bez zaproszenia: po zalogowaniu dotknij Dołącz do istniejącej firmy, potem Połącz miejsce danych i OneDrive.** Wklej link do folderu firmy (właściciel kopiuje go w OneDrive przez **Udostępnij** i **Kopiuj link**) i dotknij **Połącz i sprawdź**.
6. **Wybierz swój tytuł albo Na razie nie i dotknij Dołącz do firmy.** Dołączasz jako pracownik. Uprawnienia w aplikacji nadaje administrator firmy.

**Warto wiedzieć:**

- Jeśli należysz do kilku firm, przełączasz je w polu **Pracujesz w** w oknie konta (ikona synchronizacji przy dzwonku).
- Napis „Wyślij prośbę o dostęp” albo komunikat o braku dostępu (błąd 403 lub 404) oznacza, że właściciel nie udostępnił jeszcze folderu na ten adres. Napisz do niego i upewnij się, że logujesz się dokładnie tym adresem.
- Komunikat „To nie wygląda na folder firmy The BOS” oznacza, że wklejony link prowadzi do niewłaściwego folderu. Poproś o link do folderu, który nazywa się „The BOS - nazwa firmy”.

## 8. Zaproszenie pracownika: link i kod QR

*Dla: Właściciel firmy.*

Zaproszenie to link lub kod QR, który prowadzi pracownika od razu do Twojej firmy.

1. **Dotknij ikony synchronizacji przy dzwonku na górnym pasku.**
2. **W części Firmy znajdź swoją firmę i dotknij Kod i link zaproszenia.**
3. **Wybierz, kogo zapraszasz.** Albo pracownika z listy HR (musi mieć tam wpisany e-mail), albo innego użytkownika, np. zewnętrzne biuro księgowe: wpisz jego nazwę, rolę i e-mail. Link zadziała tylko z tym jednym adresem.
4. **Dotknij Napisz e-mail do… albo Kopiuj wiadomość.** Wiadomość wyślij tylko tej jednej osobie (aplikacja niczego nie wysyła sama). Możesz też pokazać jej kod QR, a ona zeskanuje go aparatem telefonu.
5. **Upewnij się, że folder jest udostępniony.** OneDrive: część „Udostępniam folder”. SharePoint: pracownik musi być członkiem witryny.

**Warto wiedzieć:**

- Zaproszenie nie zawiera haseł ani plików. Samo nie daje dostępu do danych, dostęp daje udostępnienie folderu lub witryny.

## 9. Finanse i kadry w osobnym folderze (dane poufne)

*Dla: Właściciel firmy.*

Domyślnie każdy, kto ma dostęp do folderu firmy, widzi też finanse, faktury, rekrutację i dokumenty kadrowe. Możesz przenieść je do osobnego folderu i pokazać go tylko wybranym osobom, np. księgowej.

1. **Najpierw upewnij się, że wszyscy pracownicy mają najnowszą wersję aplikacji.** Gdy jest nowa wersja, aplikacja pokazuje przycisk **Zainstaluj aktualizację**. Poproś każdego, by go nacisnął. Można też wejść w **Ustawienia** i wybrać **Sprawdź aktualizacje**.
2. **Otwórz swoją firmę w aplikacji, potem dotknij ikony synchronizacji przy dzwonku.**
3. **W części Firmy znajdź ramkę Dane poufne: finanse i kadry i dotknij Włącz folder poufny.** Aplikacja zapyta o potwierdzenie. Potwierdź.
4. **W OneDrive (lub SharePoint) udostępnij folder „The BOS - POUFNE - …” tylko tym osobom, które mają widzieć finanse i kadry.** Zrób to tak samo jak w części „OneDrive: udostępniam folder pracownikom”: **Udostępnij**, adres e-mail, **Może edytować**, **Wyślij**. Skrót do folderu jest w aplikacji: **Otwórz folder poufny w OneDrive**.
5. **Od teraz pozostali pracownicy nie zobaczą tych danych.** Aplikacja pokaże im, że finanse i kadry są ukryte dla ich konta.

**Warto wiedzieć:**

- Starsze wersje plików w historii OneDrive folderu firmy mogą jeszcze zawierać te dane. Jeśli to ważne, sprawdź historię wersji w OneDrive.
- Prawdziwym zabezpieczeniem jest udostępnienie folderu w Microsoft. Role w samej aplikacji zmieniają tylko to, co widać na ekranie.

## 10. SharePoint: firma w Microsoft 365

*Dla: Właściciel lub informatyk oraz pracownicy.*

SharePoint to firmowe miejsce na pliki w Microsoft 365. Dane należą do firmy, a nie do konta jednej osoby. Potrzebne jest konto firmowe, nie prywatne.

### Właściciel lub informatyk

1. **Upewnij się, że masz konto firmowe Microsoft 365.** Jeśli aplikacja po wyszukiwaniu pisze „Nie znaleziono witryn”, to konto nie ma dostępu do SharePointa.
2. **Poproś informatyka o jednorazową zgodę administratora (część „Informatyk: zgoda administratora”).** Dla SharePointa użyj linku z dopiskiem o witrynach SharePoint. Bez tego pracownicy zobaczą komunikat o braku zgody.
3. **Wybierz witrynę, w której mają być dane, albo poproś informatyka o założenie nowej, np. „The BOS”.**
4. **Dodaj ludzi do witryny.** W witrynie zespołu kliknij **członków**, potem **Dodaj członków**, zacznij wpisywać imię lub adres i wybierz osobę z listy. W witrynie komunikacyjnej użyj **Dostęp do witryny**. Potrzebujesz do tego uprawnień właściciela witryny.
5. **W aplikacji dotknij Utwórz nową firmę, potem SharePoint.**
6. **Wpisz nazwę witryny w pole wyszukiwania (puste pole = wszystkie) i dotknij Szukaj.**
7. **Wybierz witrynę z listy, potem bibliotekę dokumentów (zwykle „Dokumenty”) i dotknij Połącz i sprawdź.**
8. **Krok 2 z 2: wpisz nazwę firmy, wybierz tytuł i dotknij Utwórz firmę.**

### Pracownik

1. **Upewnij się, że właściciel lub informatyk dodał Cię do witryny.**
2. **Zaloguj się w aplikacji kontem firmowym.**
3. **Dotknij Dołącz do istniejącej firmy, potem Połącz miejsce danych i SharePoint.**
4. **Dotknij Szukaj, wybierz witrynę i bibliotekę, potem Połącz i sprawdź.**
5. **Wybierz firmę z listy, swój tytuł i dotknij Dołącz do firmy.**

**Warto wiedzieć:**

- Jeśli witryna jest połączona z Microsoft Teams, członkami zarządza się w Teams. Członkowie zespołu są wtedy członkami witryny (dokumentacja Microsoft).
- W witrynie zespołu osoby można też dodać z poziomu ustawień witryny: **Ustawienia**, **Uprawnienia witryny**. Opis: Microsoft Learn, SharePoint site permissions.
- Zamiast szukać, pracownik może otworzyć zaproszenie od właściciela firmy.

## 11. Serwer firmowy (dla informatyka)

*Dla: Informatyk, osoba od komputerów w firmie.*

Własny serwer firmy też może być miejscem na dane. Jego postawienie to praca informatyka. Jeśli nim nie jesteś, wyślij mu gotową wiadomość z tej części.

1. **Skopiuj wiadomość poniżej i wyślij ją informatykowi.** Opisuje, co serwer musi umieć. Szczegóły techniczne są w pliku docs/company-server.md.
2. **Informatyk odpisze adresem serwera, który zaczyna się od https://.** Np. https://bos.twojafirma.pl/api
3. **W aplikacji dotknij Utwórz nową firmę, potem Serwer firmowy.**
4. **Wklej adres i dotknij Połącz i sprawdź.** Aplikacja sprawdzi, czy serwer odpowiada. Jeśli nie, pokaże powód, który możesz przesłać informatykowi.
5. **Krok 2 z 2: wpisz nazwę firmy, wybierz tytuł i dotknij Utwórz firmę.**
6. **Pracownik dołącza przez Dołącz do istniejącej firmy, Połącz miejsce danych, Serwer firmowy, wkleja ten sam adres i wpisuje nazwę firmy taką, jaką widzą wszyscy.**

**Wiadomość do informatyka** (skopiuj i wyślij):

> Dzień dobry,
>
> chcemy korzystać z aplikacji The BOS (https://thebosapp.github.io/thebos-app/) i trzymać jej dane na serwerze naszej firmy.
>
> Potrzebuję od Ciebie adresu serwera (zaczyna się od https://), który:
> 1. odpowiada na GET /records oraz PUT /records/{nazwa},
> 2. sprawdza token Microsoft w nagłówku Authorization: Bearer,
> 3. zezwala na CORS z adresu https://thebosapp.github.io.
>
> Opis i przykład są w pliku docs/company-server.md w repozytorium aplikacji: https://github.com/TheBOSapp/thebos-app/blob/main/docs/company-server.md
>
> Gdy adres będzie gotowy, proszę, odeślij mi go w wiadomości. Wpiszę go w aplikacji.

**Warto wiedzieć:**

- Adres musi zaczynać się od https://. Adresy zaczynające się od http:// nie są przyjmowane.

## 12. Dysk sieciowy (Synology, QNAP, „dysk S:”)

*Dla: Każdy, kto ma w biurze wspólny dysk.*

Aplikacja działa w przeglądarce, a przeglądarka nie ma wstępu do dysków sieciowych (adresy typu \\serwer\folder, dyski podpięte w Windowsie). To ograniczenie przeglądarek, a nie błąd. Są trzy proste wyjścia.

1. **Rozwiązanie pierwsze, najprostsze: załóż firmę na OneDrive.** Aplikacja trzyma w nim tylko swoje własne dane. Pliki z dysku sieciowego nie są jej potrzebne, możesz dalej z nich korzystać jak dotąd.
2. **Rozwiązanie drugie: poproś informatyka o serwer firmowy.** Serwer może zapisywać dane na Waszym dysku sieciowym. Konfiguracją zajmie się informatyk (część „Serwer firmowy”).
3. **Rozwiązanie trzecie: pracuj lokalnie na tym urządzeniu.** Na ekranie startowym wybierz **Lokalnie na tym urządzeniu**. Działa bez internetu i bez konta, ale dane widzisz tylko na tym urządzeniu i nie ma wspólnej pracy.
4. **Kopię zapasową zrobisz zawsze ręcznie.** W aplikacji dotknij kółka z inicjałami lub zdjęciem w prawym górnym rogu i wybierz **Kopia zapasowa**, potem **Pobierz plik kopii**. Pobrany plik możesz skopiować na dysk sieciowy tak, jak każdy inny plik.

## 13. Informatyk: zgoda administratora

*Dla: Informatyk lub administrator Microsoft 365.*

W wielu firmach Microsoft 365 blokuje nowe aplikacje, dopóki administrator ich nie zatwierdzi. Wtedy pracownik widzi napis „Potrzebna zgoda administratora”. Administrator robi to raz dla całej firmy.

1. **Właściciel dotyka ikony synchronizacji i w części Firmy rozwija Dla informatyka: jednorazowa zgoda administratora.**
2. **Kopiuje gotową wiadomość i wysyła ją administratorowi.**
3. **Administrator otwiera link z wiadomości i loguje się jako administrator (Administrator globalny lub Administrator aplikacji).**
4. **Sprawdza listę uprawnień i zatwierdza.** Aplikacja prosi o dostęp do plików w imieniu zalogowanego pracownika. Nie ma własnego serwera.
5. **Po zatwierdzeniu administrator wraca na stronę aplikacji z komunikatem o powodzeniu.**
6. **Pracownicy logują się już bez pytań o zgodę.**

**Warto wiedzieć:**

- Link zgody został przygotowany według dokumentacji Microsoft, ale nie sprawdzono go z prawdziwym kontem administratora. Jeśli Microsoft zgłosi błąd, wyślij jego treść osobie, która wdrażała aplikację.

## 14. Liczba powiadomień przy ikonie

*Dla: Każdy.*

Jak w komunikatorach: mała liczba na ikonie aplikacji. Działa tylko w prawdziwej firmie, w trybie demo jej nie ma.

1. **Zainstaluj aplikację na ekranie telefonu (część „Zainstaluj aplikację”).**
2. **Otwórz aplikację z ikony, nie ze strony w przeglądarce.**
3. **Dotknij kółka w prawym górnym rogu i wybierz Ustawienia.**
4. **W części Powiadomienia dotknij Włącz i zaakceptuj pytanie telefonu.** Na iPhonie liczba przy ikonie pojawi się dopiero po tej zgodzie.
5. **Zamknij aplikację. Liczba na ikonie pokaże, ile powiadomień czeka.**

**Warto wiedzieć:**

- iPhone (iOS 16.4 i nowszy): liczba przy ikonie działa po instalacji i po zgodzie na powiadomienia.
- Android: telefon nie pokazuje liczby, tylko kropkę, gdy jest nieprzeczytane powiadomienie.
- Aplikacja nie ma własnego serwera, dlatego liczba aktualizuje się tylko, gdy aplikacja jest otwarta lub działa w tle. Po dłuższym zamknięciu może pokazywać stary stan.

## 15. Gdy coś nie działa

*Dla: Każdy.*

Najczęstsze kłopoty i co z nimi zrobić. Skopiuj dokładnie tekst komunikatu, jeśli prosisz kogoś o pomoc.

1. **Na iPhonie nie ma Dodaj do ekranu początkowego.** Otwórz stronę w Safari (nie w oknie z innej aplikacji) i spróbuj jeszcze raz.
2. **Aplikacja mówi, że trzeba ją zainstalować.** Zainstaluj ją (część „Zainstaluj aplikację”) i otwórz z ikony na ekranie.
3. **„Potrzebna jest Twoja zgoda w Microsoft”.** Dotknij **Nadaj dostęp**, zaakceptuj na stronie Microsoft i po powrocie powtórz czynność.
4. **„Potrzebna zgoda administratora”.** To sprawa informatyka. Przejdź do części „Informatyk: zgoda administratora”.
5. **„Wyślij prośbę o dostęp” albo brak dostępu do folderu.** Właściciel firmy nie udostępnił folderu na ten adres. Sprawdź, czy logujesz się dokładnie tym adresem, na który poszło udostępnienie, i napisz do właściciela firmy.
6. **„To nie wygląda na folder firmy The BOS” albo „Nie ma folderów firm”.** Poproś o link do folderu „The BOS - nazwa firmy” albo o zaproszenie.
7. **Mam dwa konta Microsoft (prywatne i firmowe) i aplikacja wybrała złe.** Wyloguj się z konta w aplikacji i zaloguj ponownie. Microsoft zapyta, którego konta użyć, wybierz właściwe.
8. **SharePoint: „Nie znaleziono witryn”.** Potrzebujesz konta firmowego Microsoft 365 i dostępu do witryny. Poproś informatyka.
9. **Nie mam internetu.** Aplikacja zapisuje zmiany na urządzeniu i wysyła je, gdy internet wróci.
10. **Po kilkunastu godzinach pojawił się przycisk Zaloguj.** To normalne, logowanie Microsoft wygasa po około dobie. Dotknij go i zaloguj się jeszcze raz.
11. **Nic nie pomaga.** Jeśli możesz wejść do aplikacji, dotknij ikony robaka na górnym pasku (**Zgłoś błąd**). Jeśli nie możesz, zrób zdjęcie ekranu z komunikatem i wyślij je osobie, która wdrażała aplikację.

## Źródła

Kroki w Microsoft, Apple i Google opisano na podstawie ich dokumentacji. Nie sprawdzono ich na prawdziwych kontach i telefonach, więc nazwy przycisków mogą się trochę różnić.

- [Microsoft Learn: uprawnienia witryny SharePoint](https://learn.microsoft.com/sharepoint/customize-sharepoint-site-permissions)
- [Microsoft Learn: udostępnianie i uprawnienia w SharePoint](https://learn.microsoft.com/sharepoint/modern-experience-sharing-permissions)
- [Microsoft Learn: linki udostępniania w OneDrive i SharePoint](https://learn.microsoft.com/sharepoint/shareable-links-anyone-specific-people-organization)
- [Microsoft Support: udostępnianie plików i folderów OneDrive](https://support.microsoft.com/en-us/office/share-onedrive-files-and-folders-9fcc2f7d-de0c-4cec-93b0-a82024800c07)
- [Microsoft Learn: konta Microsoft](https://learn.microsoft.com/windows-server/identity/ad-ds/manage/understand-microsoft-accounts)
- [Apple: dodawanie strony do ekranu początkowego iPhone’a](https://support.apple.com/guide/iphone/bookmark-favorite-webpages-iph42ab2f3a7/15.0/ios)
- [Google Chrome: instalowanie aplikacji internetowych](https://developer.chrome.com/blog/how_chrome_helps_users_install_the_apps_they_value)
