# API Pick'Ema dla aplikacji

Stan na 29 grudnia 2026. Opis powstał z kodu serwera i z odpowiedzi działającego API.

- **Adres:** `https://api.pickembot.pl`
- **Format:** JSON w obie strony. Przy `POST` wyślij nagłówek `Content-Type: application/json`.
- **Strona korzystająca z tego samego API:** https://pickembot.pl

## Na czym stoimy

| Część | Stan |
|---|---|
| Turnieje, mecze, wyniki, rankingi, profile | działa, bez logowania |
| Zapisywanie typów | działa, ale tylko dla zalogowanych na stronie |
| Logowanie z aplikacji | **jeszcze nie istnieje**, patrz [Logowanie](#logowanie) |
| Stały adres `/api/v1` | **jeszcze nie istnieje**; dzisiejsze adresy mogą się zmienić |

Zacznij od ekranów, które tylko czytają dane. Typowanie dojdzie, gdy będzie logowanie.

## Zasady współpracy

1. Aplikacja rozmawia tylko z API. Nie łączy się z bazą danych ani z botem.
2. Punkty, blokady i uprawnienia liczy serwer. Aplikacja je pokazuje, ale ich nie wylicza.
3. Nie testuj zapisu na działającym API, bo zapisuje prawdziwe typy.
4. W aplikacji nie może być żadnych haseł ani sekretów. Z zainstalowanej aplikacji da się je wyciągnąć.
5. Ignoruj pola, których nie znasz. Nowe mogą dochodzić bez zapowiedzi.
6. Nie odpytuj API częściej niż co 30 sekund. Do odświeżania na bieżąco służą [zdarzenia](#zdarzenia-na-żywo).

## Podstawy

**Serwer (guild):** społeczność na Discordzie. Jest ich kilka i każda ma własne turnieje.

**Turniej (event):** ma liczbowe `id` i tekstowy `slug`, np. `pgl-major-singapore-2026`. Większość adresów używa `slug`.

**Identyfikatory:** `user_id` i `guild_id` to numery z Discorda przesyłane jako **tekst**. Nie zamieniaj ich na liczbę, bo stracą ostatnie cyfry.

**Czas:** pola takie jak `start_time_utc` są w UTC, np. `2026-11-24T04:00:00.000Z`. Mogą mieć wartość `null`. Dni w rankingu dziennym i w Boosterze liczą się według czasu polskiego.

**Avatar:** pole `avatar` to skrót z Discorda, a nie adres. Obrazek jest pod `https://cdn.discordapp.com/avatars/{user_id}/{avatar}.png`. Przy `null` pokaż własną ikonę.

**Drużyny:** w typach i meczach występują pod **nazwą**, nie pod numerem. Wysyłaj nazwę dokładnie taką, jaką oddało API.

**Fazy:** ta sama faza bywa zapisana różnie, np. `SWISS_STAGE1` i `swiss_stage1`, także w jednym turnieju. Przed porównaniem lub grupowaniem zamień ją na małe litery i sprowadź do jednej z wartości:

| Faza | W meczach | W adresach typów i wyników faz |
|---|---|---|
| Swiss, etap 1, 2, 3 | `swiss_stage1`, `swiss_stage2`, `swiss_stage3` | `stage1`, `stage2`, `stage3` |
| Play-In | `playin` | `playin` |
| Playoffs | `playoffs` | `playoffs` |
| Double Elimination | `doubleelim` | `doubleelim` |

Starsze dane mogą mieć też zapisy `double_elim`, `play_in` i `swiss_stage_1`. Turniej ma dodatkowo fazy `NOT_STARTED` i `FINISHED`.

### Błędy

```json
{ "error": "Nie znaleziono turnieju.", "code": "server.eventNotFound" }
```

`error` to gotowy tekst po polsku. `code` służy do tłumaczeń i do rozpoznawania błędu w kodzie, ale **nie każdy błąd go ma**.

| Kod HTTP | Znaczenie |
|---|---|
| 400 | złe dane, np. niemożliwy wynik |
| 401 | trzeba się zalogować (`server.mustLogin`) |
| 403 | brak dostępu albo typowanie zamknięte |
| 404 | nie ma takiego turnieju, meczu itp. |
| 409 | konflikt, np. Booster już wykorzystany albo formularz z poprzedniego turnieju |
| 500 | błąd serwera, spróbuj później |

## Ekrany i adresy

### Turnieje

| Adres | Co zwraca |
|---|---|
| `GET /api/public/events` | wszystkie turnieje, także zakończone |
| `GET /api/events/active` | tylko trwające, z najbliższym terminem typowania |
| `GET /api/public/servers` | serwery Discord i ich turnieje |
| `GET /api/events/{slug}/summary` | stan turnieju: liczniki, następny mecz, otwarte fazy |
| `GET /api/public/events/{slug}/outcome` | zwycięzca turnieju i ilu graczy go wytypowało |
| `GET /api/public/events/{slug}/mvp` | głosowanie na MVP |

Przykład `GET /api/public/events`:

```json
{
  "events": [{
    "id": 102,
    "guild_id": "123456789012345678",
    "name": "PGL Major Singapore 2026",
    "slug": "pgl-major-singapore-2026",
    "phase": "FINISHED",
    "status": "FINISHED",
    "is_live": false,
    "is_archived": true,
    "matches_count": 106,
    "participants": 220,
    "created_at": "2026-10-26T10:13:59.000Z",
    "guild": { "slug": "hyperland", "name": "Hyperland", "discord_url": "https://…" },
    "outcome": {
      "winner": { "name": "FURIA", "logo": "https://…" },
      "called_percent": 47,
      "total": 55
    }
  }]
}
```

W `summary` obiekt `pickem_druzyn.fazy` mówi, które formularze faz istnieją (`faza`), które przyjmują typy (`otwarta`) i czy zalogowany gracz już typował (`mamTyp`).

### Mecze

| Adres | Co zwraca |
|---|---|
| `GET /api/events/{slug}/matches` | wszystkie mecze turnieju i postęp typowania |
| `GET /api/public/matches/{matchId}` | jeden mecz i jego mapy |
| `GET /api/public/matches/{matchId}/result` | wynik serii i map |
| `GET /api/events/{slug}/matches/{matchId}/pick-stats` | jak typowali gracze |

Mecz na liście:

```json
{
  "id": 604,
  "event_id": 102,
  "guild_id": "123456789012345678",
  "phase": "SWISS_STAGE1",
  "match_no": 1,
  "team_a": "Heroic",
  "team_b": "Imperial",
  "best_of": 1,
  "start_time_utc": "2026-11-24T04:00:00.000Z",
  "ui_status": "FINAL",
  "predictions_allowed": false,
  "lock_reason": "Mecz został zakończony.",
  "lock_reason_code": "server.lock.matchFinished",
  "prediction_status": "empty",
  "pred_a": null,
  "pred_b": null,
  "pred_exact_a": null,
  "pred_exact_b": null,
  "saved_maps": 0
}
```

- **`predictions_allowed` decyduje, czy pokazać formularz.** Nie wyliczaj tego z godziny meczu: organizator może mecz zablokować albo otworzyć ręcznie.
- `ui_status`: `OPEN`, `LOCKED` albo `FINAL`.
- `prediction_status`: `empty`, `partial` albo `complete`. Bez logowania zawsze `empty`.
- Pola `pred_*` to typ zalogowanego gracza.
- Lista nie zawiera wyniku. Pobierz go z `/result`:

```json
{
  "bestOf": 1,
  "maxMaps": 1,
  "series": { "a": 0, "b": 1 },
  "maps": [{ "mapNo": 1, "exactA": 6, "exactB": 13 }]
}
```

Wynik serii bierz z `series`. Nie licz go z map, bo czasem znany jest tylko wynik serii.

### Rankingi

| Adres | Co zwraca |
|---|---|
| `GET /api/events/{slug}/leaderboard` | ranking turnieju, stronicowany |
| `GET /api/events/{slug}/leaderboard/days` | lista dni turnieju |
| `GET /api/events/{slug}/leaderboard/days/{RRRR-MM-DD}` | ranking z jednego dnia |
| `GET /api/public/all-time` | ranking ze wszystkich turniejów |
| `GET /api/public/scoring` | za co i ile jest punktów |

Parametry rankingu turnieju:

| Parametr | Znaczenie |
|---|---|
| `strona` | numer strony, od 1 |
| `naStronie` | ilu graczy na stronie: domyślnie 50, najwyżej 200 |
| `szukaj` | fragment nicku albo `user_id` |
| `znajdz` | `user_id`; zwraca stronę, na której jest ten gracz |
| `porzadek` | `skutecznosc` albo `zarobione`; bez tego ranking jest według punktów |

Odpowiedź (najważniejsze pola):

```json
{
  "leaderboard": [{
    "rank": 1,
    "user_id": "123456789012345678",
    "displayname": "Gracz",
    "avatar": "0123456789abcdef0123456789abcdef",
    "total_points": 296,
    "series_points": 138,
    "map_points": 105,
    "swiss_points": 42,
    "playoffs_points": 6,
    "playin_points": 0,
    "doubleelim_points": 0,
    "mvp_points": 5,
    "accuracy": 66
  }],
  "porzadek": "punkty",
  "strony": { "numer": 1, "naStronie": 50, "ile": 5, "wszystkich": 220, "pozaStawka": false }
}
```

Gdy API nie może ułożyć rankingu w wybranym porządku, wraca do punktów. Dlatego nagłówek ustawiaj według `porzadek` z odpowiedzi. `pozaStawka: true` znaczy, że gracza z `znajdz` nie ma w rankingu.

### Gracze i statystyki

| Adres | Co zwraca |
|---|---|
| `GET /api/public/players/{userId}` | profil gracza ze wszystkich turniejów |
| `GET /api/public/events/{slug}/players/{userId}` | szczegóły gracza w jednym turnieju |
| `GET /api/public/events/{slug}/players/{userId}/rivals` | z kim gracz wygrywa i przegrywa |
| `GET /api/public/events/{slug}/head-to-head/{userA}/{userB}` | porównanie dwóch graczy |
| `GET /api/events/{slug}/stats` | statystyki turnieju |
| `GET /api/public/teams`, `GET /api/public/teams/{nazwa}` | drużyny i jak są typowane |
| `GET /api/public/upsets` | największe niespodzianki |
| `GET /api/public/maps` | jak gracze przewidują wyniki map |

Typy innych graczy pokazuj dopiero po rozstrzygnięciu meczu. W porównaniu graczy oznacza to `settled: true`. Dane o meczach nierozstrzygniętych mogą zniknąć z tych odpowiedzi.

### Wyniki faz i typy społeczności

| Adres | Co zwraca |
|---|---|
| `GET /api/public/events/{slug}/phase-results/{faza}` | oficjalny wynik fazy, a po zalogowaniu także własny typ i punkty |
| `GET /api/public/events/{slug}/swiss-picks` | jak gracze typowali fazy Swiss |

`{faza}` to `stage1`, `stage2`, `stage3`, `playin`, `playoffs` albo `doubleelim`. Dopóki wyniku nie ma, `published` ma wartość `false`.

## Logowanie

Strona loguje przez Discorda i trzyma sesję w ciasteczku przeglądarki. **Aplikacja nie powinna z tego korzystać.** Nie przechwytuj ciasteczka ze strony i nie pytaj nikogo o hasło do Discorda.

Plan do ustalenia z właścicielem API. Tych adresów **jeszcze nie ma**:

1. Aplikacja otwiera logowanie Discorda w przeglądarce systemowej (OAuth z PKCE).
2. Po zalogowaniu wraca do aplikacji z jednorazowym kodem.
3. Aplikacja wymienia kod w API na własny token Pick'Ema.
4. Token wysyła w nagłówku `Authorization: Bearer …` i trzyma w bezpiecznym magazynie systemu (Keychain, Keystore).
5. Wylogowanie unieważnia token na serwerze.

Potrzebny będzie adres powrotu do aplikacji, np. `pickembot://login`. Napisz, jaki wybierasz.

Kto jest zalogowany, mówi `GET /api/auth/me`. Bez logowania zwraca `{ "user": null, "canAccessAdmin": false, "adminGuildIds": [] }`.

Gracz może typować tylko na serwerach Discord, do których należy. W przeciwnym razie dostaje 403 z kodem `server.notMember`.

## Typowanie

Wszystko poniżej wymaga logowania. Kształt danych jest taki sam jak na stronie, więc możesz już projektować ekrany. Ponowny zapis zastępuje poprzedni typ. Zapis może się nie udać, nawet jeśli formularz był przed chwilą otwarty, więc zawsze obsłuż 403.

### Typ na mecz

`GET /api/public/matches/{matchId}/prediction` zwraca własny typ albo `{ "prediction": null }`.

`POST /api/public/matches/{matchId}/prediction` go zapisuje. Dla Bo1:

```json
{ "winner": "team_a", "score_a": 13, "score_b": 8 }
```

Dla Bo3 i Bo5:

```json
{
  "series": { "pred_a": 2, "pred_b": 1 },
  "maps": [
    { "map_no": 1, "pred_exact_a": 13, "pred_exact_b": 7 },
    { "map_no": 2, "pred_exact_a": 10, "pred_exact_b": 13 },
    { "map_no": 3, "pred_exact_a": 16, "pred_exact_b": 14 }
  ]
}
```

Serwer sprawdza, że:

- mapę wygrywa się 13 rundami, a przegrany ma od 0 do 11,
- po dogrywce wygrany ma 16, 19, 22 itd., a przegrany o 2, 3 albo 4 mniej,
- Bo3 kończy się 2:0 lub 2:1, a Bo5 3:0, 3:1 lub 3:2,
- map jest tyle, ile wynosi suma wyniku serii, z numerami od 1 bez przerw,
- wyniki map zgadzają się z wynikiem serii i seria nie kończy się przed ostatnią mapą.

### Booster

Booster podwaja punkty za mecz. Gracz ma jeden na dzień i nie może go przenieść.

| Adres | Działanie |
|---|---|
| `POST /api/public/matches/{matchId}/booster` | stawia Boostera; bez treści |
| `GET /api/public/events/{eventId}/my-boosters` | własne Boostery i dzisiejsza data; uwaga: tu `eventId`, nie `slug` |

Działa tylko na mecz z dzisiejszego dnia (czas polski), który ma ustawioną godzinę i jeszcze się nie zaczął. Przed postawieniem pokaż potwierdzenie, bo nie da się tego cofnąć.

### Typy na fazy

| Faza | Adres (`GET` i `POST`) | Treść zapisu |
|---|---|---|
| Swiss | `/api/public/events/{slug}/swiss-pickem/{stage1, stage2 lub stage3}` | `three_zero`, `zero_three`, `advancing`: listy nazw |
| Play-In | `/api/public/events/{slug}/playin-pickem` | `teams`: lista nazw |
| Playoffs | `/api/public/events/{slug}/playoffs-pickem` | `semifinalists`, `finalists`: listy; `winner`, `third_place_winner`: nazwa |
| Double Elimination | `/api/public/events/{slug}/doubleelim-pickem` | `wybory`: obiekt z listą nazw dla każdego slotu |

`GET` działa też bez logowania (zalogowany spoza serwera Discord dostaje 403) i zwraca wszystko, czego potrzebuje formularz:

```json
{
  "event": { "id": 102, "name": "…", "slug": "…" },
  "stage": "stage1",
  "teams": [{ "id": 1, "name": "100 Thieves", "active": true }],
  "limity": { "x3_0": 2, "x0_3": 2, "advancing": 6 },
  "sloty": [{
    "klucz": "x3_0",
    "etykieta": "Drużyny 3-0",
    "limit": 2,
    "opcjonalny": false,
    "unikalnosc": "wszystkie",
    "wchodzi_do": null,
    "zrodla": []
  }],
  "prediction": null,
  "lock": { "allowed": false, "message": "…", "code": null, "deadline": null }
}
```

- **Rysuj formularz z `sloty`, a liczby wyboru bierz z `limit`.** Turnieje mają różne ustawienia, więc nie wpisuj na stałe np. „2 drużyny 3-0”.
- Slot z `opcjonalny: false` wymaga dokładnie tylu drużyn, ile wynosi `limit`. W opcjonalnym `limit` to maksimum.
- Sloty z taką samą, niepustą wartością `unikalnosc` nie mogą mieć wspólnych drużyn.
- `lock.allowed` mówi, czy można zapisywać, a `lock.message` podaje powód blokady.

W Swissie nazwy w zapisie różnią się od kluczy slotów: `x3_0` to `three_zero`, a `x0_3` to `zero_three`. W playoffach slot `third` to `third_place_winner`, a finaliści muszą być wśród półfinalistów, zwycięzca wśród finalistów, a trzecie miejsce wśród półfinalistów spoza finału.

Przykład zapisu Double Elimination (klucze bierz z `sloty`):

```json
{
  "wybory": {
    "upperFinalA": ["Vitality", "Spirit"],
    "lowerFinalA": ["G2", "MOUZ"],
    "upperFinalB": ["FURIA", "Falcons"],
    "lowerFinalB": ["FaZe Clan", "Heroic"]
  }
}
```

Uwaga: zapisany typ wraca w `prediction` pod innymi nazwami: `upper_final_a`, `lower_final_a`, `upper_final_b`, `lower_final_b`.

### Moje typy i punkty

| Adres | Co zwraca |
|---|---|
| `GET /api/public/events/{slug}/my-predictions/{faza meczu}?page=0` | własne typy, wyniki i punkty, po 5 meczów; strony od **0**; faza jak w meczach, np. `swiss_stage1` |
| `GET /api/public/matches/{matchId}/my-points` | punkty za jeden mecz |
| `GET /api/public/events/{slug}/my-stats` | podsumowanie własnej gry w turnieju |

## Zdarzenia na żywo

API wysyła powiadomienia przez **Socket.IO** pod tym samym adresem (`https://api.pickembot.pl`). Zwykły WebSocket nie wystarczy, potrzebna jest biblioteka Socket.IO. Logowanie nie jest potrzebne.

| Zdarzenie | Treść | Co zrobić |
|---|---|---|
| `dashboard:refresh` | `{ slug }`, czasem puste | pobierz dane turnieju ponownie; bez `slug` odśwież wszystko |
| `event:status_updated` | `{ slug, status }` | odśwież stan turnieju |
| `match:updated` | `{ slug, matchId, mode }` | odśwież mecz, bo zmieniła się jego blokada |

Zdarzenia dostają wszyscy, ze wszystkich turniejów, więc filtruj je po `slug`. Są tylko sygnałem do ponownego pobrania danych. Gdy aplikacja wraca z tła, pobierz dane od nowa, bo zdarzenia z tego czasu przepadają.

To nie są powiadomienia push. Te wymagałyby osobnej pracy po stronie serwera.

## Czego nie używać

Adresy, których nie ma w tym opisie, służą panelowi administratora albo stronie i mogą zmienić się bez zapowiedzi. Jeśli czegoś brakuje, napisz, zamiast szukać obejścia.

## Do ustalenia

Odpowiedz na te pytania, a dopasujemy API:

1. W czym piszesz aplikację i na jakie systemy (Android, iOS)?
2. Czy masz już własny serwer albo bazę danych? Co w nich trzymasz?
3. Jakie ekrany planujesz i których danych tu brakuje?
4. Czy potrzebujesz powiadomień push i o czym?
5. Jaki adres powrotu po logowaniu wybierasz?
6. Pod czyją nazwą i kontem aplikacja trafi do sklepów?
