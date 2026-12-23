# Plan: drabinka Double Elimination z pozycjami wejścia

Status: **propozycja, nic jeszcze nie zaimplementowane.**
Powód powstania: format IEM Kraków 2027, gdzie miejsce w playoffach zależy od
tego, jak drużyna skończyła fazę grupową.

---

## 1. Problem

W Kraków 2027 faza grupowa nie tylko wyłania awansujących — ona ich **rozstawia**:

- zwycięzca Upper Bracket wchodzi od razu do półfinału,
- przegrany finału Upper Bracket wchodzi do ćwierćfinału,
- pozostałe drużyny z Lower Bracket też trafiają do ćwierćfinału.

Dzisiejsze typowanie Double Elim tego nie wyraża. Ma cztery płaskie pola
(`upper_final_a`, `lower_final_a`, `upper_final_b`, `lower_final_b`), po 2 drużyny
każde, i nie wie nic o tym, gdzie te drużyny trafiają dalej.

Cel: gracz typuje całą drabinkę, a serwis sam układa drużyny w rundach na
podstawie wyników. Rozwiązanie ma dać się użyć przy kolejnych turniejach
o podobnym formacie, nie tylko przy tym jednym.

---

## 2. Decyzja projektowa: co przechowujemy, a co rysujemy

Pytanie „osobny system dla grupy i playoffów czy jedna dynamiczna drabinka"
jest postawione na złej osi. Prawdziwy podział to **co punktujemy** kontra
**co rysujemy**. Automatyczne przenoszenie drużyn do rund jest zagadnieniem
prezentacji — drabinkę da się narysować z danych, które już są.

### Odrzucone: drabinka ścieżkowa (typowanie „kto kogo pokona")

Brzmi najbardziej naturalnie i jest pułapką. Jeśli typ brzmi „Team X wygrywa
ćwierćfinał", a Team X odpadł w grupie, cała reszta drabinki tego gracza jest
nie do oceny. Każde wyjście z tego jest złe: zero punktów jest brutalne,
punkty częściowe są arbitralne.

Liczba z własnego turnieju: na **IEM Kraków 2026 finalistów dolnej drabinki
trafiano od 6% typów** (`web/src/i18n/pl.js`, `scoring.doubleElimLower.hint`).
Przy drabince ścieżkowej po pierwszej rundzie 94% stawki ma martwy kupon.

Druga wada, mniej widoczna: ścieżka czyni przeliczanie zależnym od kolejności.
Dziś `SCORING.zasadyDlaTurnieju(eventId)` gwarantuje, że ponowne przeliczenie
nie przepisze historii — komentarz w `handlers/matches/calculateScores.js:441`
podaje konkret, że bez tego Kraków 2026 skoczyłby ze **157 na 215 pkt** po cichu.
Drabinka ścieżkowa tę gwarancję rozmontowuje.

### Przyjęte: sloty z deklarowanym wejściem do drabinki

Punktacja zostaje za **przynależność drużyny do slotu** — model odporny na
niespodzianki, już zaimplementowany i otestowany. Do definicji slotu dochodzi
pole mówiące, **gdzie ten slot wchodzi do drabinki**:

| Slot | Drużyn | Wchodzi do |
|---|---|---|
| `ub_winner` | 1 | półfinał |
| `ub_final_loser` | 1 | ćwierćfinał |
| `lb_advancing` | 4 | ćwierćfinał |

> **Te nazwy kluczy są błędne — nie wpisuj ich do konfiguracji.** Sprawdzone
> przy realizacji etapu 5: typy fazy siedzą w czterech **stałych kolumnach**
> (`upper_final_a`, `lower_final_a`, `upper_final_b`, `lower_final_b`), po
> jednej na klucz domyślny. Slot o nowym kluczu nie ma gdzie trzymać typu
> i kończy się to źle na obie strony: gracz nie może nic zapisać (każdy zapis
> leci błędem), a typ wpisany przez administratora **przepada bez błędu**.
>
> Klucz jest nazwą **miejsca w bazie**. Nazwa dla człowieka to `etykieta` —
> i to ona stoi na ekranie, więc format opisuje się w całości na kluczach,
> które faza zna. Patrz: etap 5 niżej.

`wchodzi_do` **nie bierze udziału w liczeniu punktów**. Służy wyłącznie do
narysowania drabinki i do walidacji. Dzięki temu „system sam przenosi drużyny"
dostajemy bez ryzyka dla rankingu.

---

## 3. Sedno zmiany: `slots` w konfiguracji, która już istnieje

Tabela `event_pickem_phases` ma kolumnę **`config` typu JSON, per (turniej, faza)**,
czytaną przez `getPhaseLimits` (`utils/eventPickemConfig.js:158`).
**Dlatego migracja schematu nie jest potrzebna** — cała definicja formatu mieści
się w istniejącej kolumnie.

Dziś config trzyma wyłącznie limity, a format jest zahardkodowany w trzech
miejscach w `utils/eventPickemConfig.js`:

- `FAZY` (lista faz, linia 17),
- `DOMYSLNE` (slot → limit, linia 22) — z niej `grupyFazy()` wyprowadza listę slotów,
- `UNIKALNE_MIEDZY_GRUPAMI` (linia 49),

plus stawki w `rules/scoring.js`.

### Niezmiennik, którego nie wolno zepsuć

`scalLimity` (linia 88) iteruje po `Object.keys(domyslne)` i **ignoruje nieznane
klucze z bazy**. Komentarz mówi wprost: „konfiguracja nie może wprowadzić grupy,
której dana faza nie zna". To celowa ochrona — zapis do bazy nie może
przemycić slotu, o którym kod nic nie wie.

Plan ten niezmiennik **zachowuje, a nie obchodzi**. Zmienia się tylko źródło
prawdy: slot musi być **zadeklarowany w `config.slots` i przejść walidację
kształtu**, zamiast „istnieć w `DOMYSLNE`". Konfiguracja nadal nie przemyci
niczego przypadkiem, bo nieznane pola slotu będą odrzucane tak samo jak dziś
nieznane klucze limitów.

### Kształt konfiguracji

```json
{
  "slots": [
    { "klucz": "ub_winner", "etykieta": "Zwycięzca Upper Bracket",
      "limit": 1, "punkty": 4, "wchodzi_do": "sf", "unikalnosc": "wejscia" },
    { "klucz": "ub_final_loser", "etykieta": "Przegrany finału UB",
      "limit": 1, "punkty": 3, "wchodzi_do": "qf", "unikalnosc": "wejscia" },
    { "klucz": "lb_advancing", "etykieta": "Awansujące z Lower Bracket",
      "limit": 4, "punkty": 2, "wchodzi_do": "qf", "unikalnosc": "wejscia" }
  ]
}
```

Brak `slots` w configu = zachowanie dzisiejsze, wyprowadzone z `DOMYSLNE`.
To jest ścieżka wyjścia dla wszystkich istniejących turniejów: nie dotykamy
żadnego z nich.

---

## 4. Unikalność musi przestać być flagą na fazę

Dziś `UNIKALNE_MIEDZY_GRUPAMI` to boolean per faza i to rozróżnienie jest
**słuszne**: `playoffs: false`, bo playoffy to hierarchia — finaliści pochodzą
z półfinalistów, więc globalna unikalność odrzucałaby każdy poprawny typ.
`doubleelim: true`, bo sloty są rozłączne.

W formacie mieszanym potrzebne są **obie rzeczy naraz w jednej fazie**: sloty
wejściowe do drabinki wykluczają się wzajemnie, a sloty progresji się zagnieżdżają.

Stąd `unikalnosc` jako **nazwa grupy, nie flaga**: sloty z tą samą nazwą
wykluczają się między sobą, sloty bez nazwy nie podlegają sprawdzeniu.
Dzisiejsze zachowanie odwzorowuje się jeden do jednego:

| Faza | Dziś | Po zmianie |
|---|---|---|
| stage1/2/3, playin, doubleelim | `true` | każdy slot `unikalnosc: "glowna"` |
| playoffs | `false` | każdy slot `unikalnosc: null` |

Duplikat **wewnątrz jednego slotu** pozostaje błędem zawsze, niezależnie od
grupy — tak jak dziś (`utils/eventPickemConfig.js:248`).

To jedyny etap, który dotyka istniejącej logiki akceptacji typów. Reszta planu
tylko dokłada.

---

## 5. Kolejność wdrożenia

Każdy etap to osobna gałąź i osobny PR, każdy samodzielnie testowalny.

### Etap 1 — `slots` w konfiguracji, zero zmian w zachowaniu

- `grupyFazy(phase, config)` czyta `config.slots`, gdy jest; inaczej `DOMYSLNE`.
- `scalLimity` waliduje względem zadeklarowanych slotów, zachowując odrzucanie
  nieznanych kluczy.
- Walidacja kształtu slotu: `klucz` (wymagany, unikalny w fazie), `limit`
  (liczba całkowita 0–64, jak dziś), `punkty`, `wchodzi_do`, `unikalnosc`,
  `opcjonalny`.
- **Test:** dla każdej z sześciu istniejących faz wyprowadzony zestaw slotów
  równa się dzisiejszym kluczom `DOMYSLNE`; config z wymyślonym slotem nadal
  jest ignorowany.

Po tym etapie nic się nie zmienia dla nikogo — żaden turniej nie ma `slots`.

### Etap 2 — unikalność jako grupa

- `UNIKALNE_MIEDZY_GRUPAMI` → `unikalnosc` na slocie, z domyślnymi
  odwzorowującymi dzisiejsze booleany.
- **Test:** dla wszystkich sześciu faz akceptacja i odrzucanie typów jest
  identyczne jak dziś. To etap najwyższego ryzyka — istniejące testy faz
  (`test/phasePickSave.test.js`, `test/phaseFormRead.test.js`,
  `test/userPhasePicks.test.js`, `test/phaseResultRules.test.js`) muszą
  przejść bez zmian, plus nowe przypadki na slot bez grupy i dwie grupy obok siebie.

### Etap 3 — stawki per slot

- `punkty` na slocie, z `rules/scoring.js` jako źródłem domyślnym, nadal
  wersjonowanym przez `zasadyDlaTurnieju`.
- **Test już istnieje:** `test/doubleElimRates.test.js` pilnuje wprost, że
  Kraków 2026 (id 88) nalicza 157 pkt, a nie 215. Musi przejść bez zmian.

### Etap 4 — `wchodzi_do` i komponent drabinki

- Pole jest **dokładane**, punktacja go nie czyta.
- Komponent rysujący drabinkę z (a) oficjalnych wyników fazy i (b) typów gracza.
- **Test:** wynik punktowy jest identyczny z `wchodzi_do` i bez niego.

### Etap 5 — Kraków 2027 jako konfiguracja

- Sam wiersz konfiguracji dla turnieju. ~~**Zero zmian w kodzie.**~~

> **Ta obietnica okazała się nieprawdziwa** i etap 5 wyszedł inaczej, niż tu
> stało. Zapis poniżej jest tym, co faktycznie zrobiono.
>
> **Przywrócony niezmiennik.** Sekcja 3 nazywa „celową ochroną" to, że
> `scalLimity` ignorowało nieznane klucze z bazy. Etap 1 zrobił z limitów
> pochodną slotów i ochrona przestała działać — a była nośna (patrz
> ostrzeżenie przy tabelce w sekcji 1). Klucz zadeklarowanego slotu musi więc
> być kluczem, który faza zna. Nie wymaga to żadnej nowej tablicy: klucze
> domyślne **pokrywają się z kolumnami zapisu co do jednego we wszystkich
> sześciu fazach**, a test to przypina, bo na tej równoważności stoi cała
> ochrona.
>
> **Formularz musiał pójść za konfiguracją.** Miał cztery pola wpisane w kod:
> cztery stany, cztery limity, cztery tytuły i łańcuch blokad. Przy formacie
> o trzech slotach czwarte pole wyskakiwało z limitem 2 (bo `?? 2`), żądało
> dwóch drużyn do zapisu i jeszcze liczyło za nie punkty. Teraz rysuje się ze
> slotów, które trasa formularza oddaje obok limitów, a blokowanie drużyn
> idzie z `unikalnosc`, nie z łańcucha — reguła stoi w
> `web/src/lib/phaseSlots.js` i jest w teście zestawiona z serwerową.
>
> **Ograniczenie, które zostaje.** Format może mieć **najwyżej cztery sloty**
> fazy `doubleelim` i musi używać jej kluczy. Kraków 2027 ma trzy, więc się
> mieści. Format o pięciu slotach wymagałby migracji zapisu (kolumny → JSON),
> i to jest praca na osobny etap, nie konfiguracja.

---

## 6. Zasięg zmiany

Dobra wiadomość: `DOMYSLNE` jest używane tylko w trzech plikach
(`utils/eventPickemConfig.js` plus `test/phaseResultRules.test.js`
i `test/matchMapsWatcher.test.js`), więc definicja slotów mieszka praktycznie
w jednym miejscu.

Gorsza: `sprawdzTyp` woła **21 plików** — cztery handlery Discorda
(swiss, playin, playoffs, doubleelim), `calculateScores`, trasy serwera
(`publicPickem*`, `adminUserPhasePicks`, `matchOps`, `phaseForms`,
`phasePredictionStore`) i testy. To zasięg tak samo szeroki jak `FAZY`, więc
**sygnatura `sprawdzTyp` musi zostać zgodna wstecz** — nowe argumenty wyłącznie
jako opcjonalne, z zachowaniem dzisiejszego zachowania przy ich braku. Bez tego
etap 1 przestaje być bezpieczny i rozlewa się na cały projekt.

`FAZY` używa 21 plików, w tym cztery panele administracyjne frontu — dlatego
lista faz **nie jest** w tym planie ruszana. Zmieniamy definicję slotów
wewnątrz fazy, nie zestaw faz.

---

## 7. Warunki wstępne i ryzyka

**Skład jest jeden na turniej, nie na etap.** Drużyny wyeliminowane nadal
pojawiają się w wyborze na późniejszych etapach. Przy płaskich polach to drobna
niewygoda; drabinka pokazuje to wprost — gracz zobaczy w ćwierćfinale drużynę,
która odpadła. **Skład per etap przestaje być „miło by było" i staje się
warunkiem wstępnym etapu 4.**

**Ponowny import składu czyści kaskadowo wszystkie składy turniejowe.** Im
więcej typów wiąże się z pozycjami w drabince, tym droższa jedna pomyłka admina.

**Bot i API stoją na dwóch hostach.** Cztery handlery Discorda wołają
`sprawdzTyp`, więc każdy etap wymaga restartu bota, a nie tylko wdrożenia API.
Rozjazd wersji między botem a API oznacza, że ta sama konfiguracja jest
walidowana dwiema różnymi regułami.

**Punktacja jest dziś globalna.** Serwis obsługuje dwie społeczności. Jeśli
format ma obowiązywać tylko na jednym serwerze, dochodzi wymiar, którego dziś
nie ma — i to jest decyzja do podjęcia przed etapem 3, nie po.

---

## 8. Czego ten plan nie obejmuje

- Zmiany zestawu faz (`FAZY`) — poza zakresem, 22 pliki.
- Typowania „kto kogo pokona" — świadomie odrzucone, patrz punkt 2.
- Punktów częściowych za drabinkę rozjechaną z rzeczywistością — nie ma takiej
  potrzeby przy punktacji za przynależność.
- Przepisania któregokolwiek turnieju z historii. Konfiguracja jest per turniej,
  więc całość da się włączyć **wyłącznie dla Kraków 2027**.

---

## 9. Do rozstrzygnięcia przed startem

1. **Jeden serwer czy oba?** Punktacja jest globalna; per-serwer to nowy wymiar.
2. **Stawki slotów Kraków 2027.** Propozycja 4 / 3 / 2 opiera się na analogii do
   dolnej drabinki (29–45% kontra 6% trafień). Warto to policzyć na danych
   z Kraków 2026, zanim trafi do regulaminu — po pierwszym turnieju stawki
   zmienią się już tylko dla następnych.
3. **Czy drabinka zastępuje dzisiejszy formularz czterech pól** dla turniejów,
   które już go używają, czy pokazuje się tylko tam, gdzie config ma `slots`.
   Zalecam drugie: mniej ruchu w działającym kodzie.
