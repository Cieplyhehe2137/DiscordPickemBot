// Słownik polski - ŹRÓDŁO PRAWDY.
//
// Ten plik wyznacza zestaw kluczy. Pozostałe cztery muszą mieć dokładnie ten
// sam zestaw, co do jednego klucza, i pilnuje tego test: brak klucza objawia
// się polskim zdaniem wśród niemieckich i nikt tego nie zgłasza, bo strona
// działa dalej.
//
// ZASADY:
//
// 1. Klucze płaskie, z kropkami. Poprawka jednego napisu to zmiana jednej
//    linii - patrz nagłówek translate.js.
//
// 2. Kolejność kluczy jest ta sama we wszystkich pięciu plikach. Dzięki temu
//    `diff pl.js en.js` pokazuje różnice w treści, a nie w układzie.
//
// 3. Zmienne w klamrach: "{nazwa}". Nazwy są po angielsku, bo są częścią
//    wywołania w kodzie.
//
// 4. Liczba mnoga to obiekt z formami: pl/ru/uk mają one/few/many,
//    en/de mają one/other. Nie ma tu "1 gracz / 2 gracze" sklejanego
//    w komponencie - niemiecki i angielski dzielą liczby inaczej niż
//    polski i takie sklejanie nie da się przetłumaczyć.

const pl = {
  // --- Nagłówek i nawigacja ------------------------------------------------
  "layout.logo": "PickEmBot",
  "layout.nav.home": "Start",
  "layout.nav.events": "Eventy",
  "layout.nav.teams": "Drużyny",
  "layout.nav.scoring": "Punktacja",
  "layout.nav.stats": "Statystyki",
  "layout.nav.admin": "Panel",
  "layout.user.loading": "Ładowanie...",
  "layout.user.logout": "Wyloguj",
  "layout.user.login": "Zaloguj",

  // --- Przełącznik motywu --------------------------------------------------
  "theme.toggle.light": "Przełącz na motyw jasny",
  "theme.toggle.dark": "Przełącz na motyw ciemny",

  // --- Przełącznik języka --------------------------------------------------
  //
  // Nazwy samych języków NIE są tłumaczone - leżą w lib/language.js i każdy
  // jest podpisany w swoim własnym języku. "Niemiecki" nie pomaga nikomu,
  // kto szuka słowa "Deutsch".
  "language.label": "Język",
  "language.change": "Zmień język strony",

  // --- Napisy wspolne ------------------------------------------------------
  "common.loading": "Ładowanie...",
  "common.cancel": "Anuluj",
  "common.backToEvent": "Wróć do eventu",
  "common.selected": "Wybrano",
  // Skrot jednostki, nie cale zdanie. Po polsku "pkt" nie
  // odmienia sie wcale, wiec nie ma tu form liczby mnogiej -
  // ale po niemiecku kropka na koncu jest czescia skrotu.
  "common.points": "{count} pkt",
  "common.hits": "{hits}/{total} trafione",
  "common.playersCount": {
    one: "{count} gracz",
    few: "{count} gracze",
    many: "{count} graczy",
  },
  "common.matchesCount": {
    one: "{count} mecz",
    few: "{count} mecze",
    many: "{count} meczów",
  },
  "common.eventsCount": {
    one: "{count} turniej",
    few: "{count} turnieje",
    many: "{count} turniejów",
  },
  "common.loadingEvents": "Ładowanie turniejów",
  "common.eventsError": "Nie udało się pobrać turniejów.",
  "common.loadingMatches": "Ładowanie meczów",
  "common.all": "Wszystkie",
  "common.save": "Zapisz",
  "common.searchPlayer": "Szukaj gracza po nicku...",
  "common.searchPlayerLabel": "Szukaj gracza",
  "common.picksPercent": "{percent}% typów",
  "common.pointsValue": "{value} pkt",
  "common.mapPick": "typ {a}:{b}",
  "common.mapResult": "wynik {a}:{b}",
  "common.mapNo": "Mapa {no}",

  // --- Ekran za logowaniem -------------------------------------------------
  "login.title": "Zaloguj się, żeby zobaczyć",
  "login.discord": "Zaloguj przez Discord",

  // --- Strona 404 ----------------------------------------------------------
  "notFound.kicker": "Błąd 404",
  "notFound.title": "Nie ma takiej strony",
  // Adres jest wstawiany jako <code>, wiec to zdanie renderuje
  // komponent T - patrz i18n/T.jsx.
  "notFound.text": "Adres {path} nie istnieje. Mógł się zdezaktualizować albo zawierać literówkę.",
  "notFound.events": "Zobacz turnieje",
  "notFound.home": "Strona główna",

  // --- Starty w innych turniejach ------------------------------------------
  "history.kicker": "Poza tym turniejem",
  "history.title": "Grał też w",
  "history.count": {
    one: "{count} inny turniej",
    few: "{count} inne turnieje",
    many: "{count} innych turniejów",
  },
  "history.hint": " — kliknij, żeby zobaczyć tamten profil.",
  "history.unranked": "niesklasyfikowany",
  "history.place": "miejsce {rank} z {total}",
  "history.top": "TOP {percent}%",

  // --- Odznaki -------------------------------------------------------------
  "badges.kicker": "Odznaki",
  "badges.title": "Osiągnięcia w tym turnieju",
  "badges.earned": {
    one: "{count} odznaka zdobyta",
    few: "{count} odznaki zdobyte",
    many: "{count} odznak zdobytych",
  },
  "badges.emptyTitle": "Jeszcze żadnej odznaki",
  "badges.emptyText": "Pojawią się po pierwszych rozliczonych meczach — niżej widać, co jest najbliżej.",
  // „Pojawia sie po pierwszych rozliczonych meczach" przeczylo temu,
  // co stalo linijke nizej: liscie odznak w zasiegu, zlozonej z takich,
  // ktore z meczami nie maja nic wspolnego.
  "badges.emptyTextNoMatches": "W tym turnieju nie ma meczów, więc odznaki meczowe nie wchodzą w grę — niżej widać, co jest najbliżej.",
  "badges.near": "W zasięgu",

  // --- Wybor gracza do porownania ------------------------------------------
  "picker.title": "Z kim porównać?",
  "picker.search": "Szukaj gracza po nicku...",
  "picker.searchLabel": "Szukaj gracza",
  "picker.loading": "Szukam graczy...",
  "picker.loadError": "Nie udało się wczytać listy graczy.",
  "picker.noMatch": "Nikt nie pasuje do \"{query}\".",
  "picker.empty": "W tym turnieju nie ma jeszcze sklasyfikowanych graczy.",

  // --- Typy druzyn na profilu ----------------------------------------------
  "teamPicks.kicker": "Typy drużyn",
  "teamPicks.title": "Kogo obstawił na awans",
  "teamPicks.unpublished": "Wynik nieogłoszony",

  // --- Fazy turnieju -------------------------------------------------------
  "phase.notStarted": "Nie rozpoczęty",
  "phase.finished": "Zakończony",
  // Nazwy etapow zostaja po angielsku we WSZYSTKICH jezykach.
  // Tak nazywaja je organizatorzy turniejow i tak sa wypisane na
  // drabince, ktora gracz ma przed oczami - "System szwajcarski"
  // bylby tlumaczeniem, ktorego nie ma gdzie porownac.
  // Test zna te klucze z listy TAKIE_SAME_NAPRAWDE.
  "phase.swiss": "Swiss",
  "phase.swissStage1": "Swiss Stage 1",
  "phase.swissStage2": "Swiss Stage 2",
  "phase.swissStage3": "Swiss Stage 3",
  "phase.playoffs": "Playoffs",
  "phase.playin": "Play-In",
  "phase.doubleElim": "Double Elimination",

  // --- Stan turnieju -------------------------------------------------------
  "eventState.live": "Trwa",
  "eventState.upcoming": "Wkrótce",
  "eventState.finished": "Zakończony",

  // --- Strona glowna -------------------------------------------------------
  "home.hero.predict": "Typuj.",
  "home.hero.compete": "Rywalizuj.",
  "home.hero.win": "Wygrywaj.",
  "home.hero.text": "Typuj mecze CS2, przewiduj wyniki map i zdobywaj punkty razem ze społecznością PickEmBot.",
  "home.hero.events": "Zobacz turnieje",
  "home.hero.rankings": "Przeglądaj rankingi",
  "home.stats.players": "Typujących",
  "home.stats.playersHint": "suma zgłoszeń we wszystkich turniejach",
  "home.stats.events": "Turnieje",
  "home.stats.eventsHint": "rozegrane i w toku",
  "home.stats.matches": "Mecze",
  "home.stats.matchesHint": "do wytypowania",
  "home.stats.visits": "Odwiedzin",
  "home.stats.visitsToday": "{count} dzisiaj",
  "home.empty.title": "Pierwszy turniej przed nami",
  "home.empty.text": "Gdy tylko ruszy typowanie, turnieje pojawią się tutaj.",
  "home.events.kicker": "Turnieje",
  "home.heading.live": "Gdzie się teraz typuje",
  "home.heading.upcoming": "Najbliższe turnieje",
  "home.heading.recent": "Ostatnie turnieje",
  "home.allEvents": "Wszystkie turnieje →",
  "home.servers.kicker": "Gdzie działa bot",
  "home.servers.title": "Serwery",
  "home.servers.open": "{count} w trakcie",
  "home.servers.join": "Dołącz na Discordzie",
  "home.servers.error": "Nie udało się pobrać serwerów.",

  // --- Lista turniejow -----------------------------------------------------
  "events.kicker": "Turnieje",
  "events.title": "Eventy",
  "events.intro": "Wybierz turniej, żeby przejść do typowania meczów, faz turnieju i rankingu. Zakończone Pick'Emy zostają dostępne do przeglądania.",
  "events.error": "Nie udało się pobrać turniejów",
  "events.empty.title": "Nie ma jeszcze turniejów",
  "events.empty.text": "Gdy pierwszy Pick'Em wystartuje, pojawi się na tej liście.",
  "events.live.kicker": "Teraz",
  "events.live.title": "Trwające",
  "events.upcoming.kicker": "Zapowiedź",
  "events.upcoming.title": "Wkrótce",
  "events.upcoming.text": "Turniej jest już utworzony, ale typowanie jeszcze nie ruszyło - zacznie się, gdy na Discordzie pojawi się panel fazy.",
  "events.finished.kicker": "Archiwum",
  "events.finished.title": "Zakończone",
  "events.finished.text": "Aktualnie nie trwa żaden Pick'Em. Poniżej turnieje, które możesz przeglądać.",

  // --- Stan meczu ----------------------------------------------------------
  "matchState.open": "Typowanie otwarte",
  "matchState.locked": "Typowanie zamknięte",
  "matchState.finished": "Zakończone",

  // --- Lista meczow --------------------------------------------------------
  "matches.title": "Mecze",
  "matches.titlePhase": "Mecze — {phase}",
  "matches.countFiltered": {
    one: "{shown} z {count} meczu",
    few: "{shown} z {count} meczów",
    many: "{shown} z {count} meczów",
  },
  "matches.filter.phase": "Faza",
  "matches.filter.team": "Drużyna",
  "matches.filter.state": "Stan",
  "matches.filter.clear": "Wyczyść filtry",
  "matches.progress": "Postęp typowania",
  "matches.partial": "Niekompletne typy:",
  "matches.error": "Nie udało się wczytać meczów",
  "matches.empty.title": "Brak meczów",
  "matches.empty.filtered": "Żaden mecz nie pasuje do wybranych filtrów.",
  "matches.empty.none": "W tym turnieju nie ma jeszcze żadnych zaplanowanych meczów.",
  "matches.status.complete": "Wytypowano",
  "matches.status.partial": "Typ niekompletny",
  "matches.status.missed": "Bez typu",
  "matches.status.empty": "Do wytypowania",
  "matches.no": "Mecz #{no}",
  "matches.foot.final": "Mecz zakończony",
  "matches.foot.locked": "Typowanie zablokowane",
  "matches.foot.saved": "Typ zapisany — możesz go edytować",
  "matches.foot.finish": "Dokończ swój typ",
  "matches.foot.open": "Typowanie otwarte",
  "matches.cta.result": "Zobacz wynik",
  "matches.cta.match": "Zobacz mecz",
  "matches.cta.edit": "Edytuj typ",
  "matches.cta.finish": "Dokończ typ",
  "matches.cta.predict": "Typuj",

  // --- Ranking -------------------------------------------------------------
  "leaderboard.kicker": "Ranking",
  "leaderboard.title": "Ranking graczy",
  "leaderboard.loading": "Ładowanie rankingu",
  "leaderboard.error": "Nie udało się wczytać rankingu",
  "leaderboard.ranked": {
    one: "{count} gracz w klasyfikacji",
    few: "{count} gracze w klasyfikacji",
    many: "{count} graczy w klasyfikacji",
  },
  "leaderboard.findMe": "Znajdź mnie",
  "leaderboard.foundOf": {
    one: "Znaleziono {found} z {count} gracza",
    few: "Znaleziono {found} z {count} graczy",
    many: "Znaleziono {found} z {count} graczy",
  },
  "leaderboard.noMatch": "Nikt nie pasuje do {query}",
  "leaderboard.notStarted.title": "Ranking jeszcze się nie zaczął",
  "leaderboard.notStarted.text": {
    one: "Ten event ma już {count} gracza z oddanymi typami, ale nikt nie ma jeszcze punktów — pojawią się po pierwszych rozliczonych meczach i fazach.",
    few: "Ten event ma już {count} graczy z oddanymi typami, ale nikt nie ma jeszcze punktów — pojawią się po pierwszych rozliczonych meczach i fazach.",
    many: "Ten event ma już {count} graczy z oddanymi typami, ale nikt nie ma jeszcze punktów — pojawią się po pierwszych rozliczonych meczach i fazach.",
  },
  "leaderboard.nobody.title": "Nikt jeszcze nie typował",
  "leaderboard.nobody.text": "Ranking pojawi się, gdy pierwsi gracze oddadzą typy.",
  "leaderboard.head.player": "Gracz",
  "leaderboard.head.breakdown": "Rozbicie",
  "leaderboard.head.points": "Punkty",
  "leaderboard.noPoints": "brak punktów",

  // --- Remis na podium -----------------------------------------------------
  // Przy rownych punktach tabela i tak pokazywala miejsce 1 i 2 tak samo, jak
  // gdyby dzielilo je dwadziescia punktow - a w IEM Krakow 2026 czolowka
  // skonczyla turniej z PO 156 PUNKTOW. Zdanie mowi, ktory szczebel to
  // rozstrzygnal. Sama drabina stoi w server/lib/tieBreak.js.
  //
  // KROTKA FORMA, z tego samego powodu co podpis z lib/pickSummary.js:
  // kolumna nicku ma na telefonie (375 px) 163 px. Zmierzone na
  // wyrenderowanej stronie, nie oszacowane - pelne zdanie
  // ("o kolejnosci zdecydowaly...") zajmowalo TRZY linie i podnosilo wiersz
  // do 195 px. Bez "o kolejnosci" schodzi do dwoch.
  "leaderboard.tie.earnedHits":
    "Równe punkty — zdecydowały zarobione trafienia: {value} do {rival}.",
  "leaderboard.tie.exactMaps":
    "Równe punkty — zdecydowały dokładne wyniki map: {value} do {rival}.",
  "leaderboard.tie.accuracy":
    "Równe punkty — zdecydowała skuteczność: {value} do {rival}.",
  "leaderboard.tie.exAequo": "Równe punkty, nie do rozdzielenia — ex aequo.",
  // Rozbicie punktow na fazy: nazwy etapow ida z tego samego
  // zrodla co wszedzie (Swiss, Playoffs), a tlumaczenia wymagaja
  // tylko "Mecze" i "MVP" - to drugie jest skrotem i zostaje.
  "leaderboard.split.matches": "Mecze",
  "leaderboard.pages": "Strony rankingu",
  "leaderboard.prev": "← Poprzednia",
  "leaderboard.next": "Następna →",
  "leaderboard.pageOf": "Strona {page} z {total}",

  // --- Ranking z poprzednich dni -------------------------------------------
  // Zglosil to gracz: suma punktow mowi, kto wygral, ale nie mowi, jak sie
  // to robilo. Przelacznika nie ma w turnieju importowanym - tam mecze nie
  // maja godzin, wiec nie ma dnia, do ktorego dalo by sie przypisac punkty.
  "leaderboard.days.label": "Stan na dzień",
  "leaderboard.days.now": "Teraz",
  "leaderboard.days.option": "Dzień {n} — {date}",
  "leaderboard.days.prev": "Poprzedni dzień",
  "leaderboard.days.next": "Następny dzień",
  "leaderboard.days.loading": "Wczytuję dzień...",
  "leaderboard.days.intro": "Tabela po dniu {day} z {total}.",
  // Liczby jako ETYKIETY, nie w zdaniu: forma liczby mnogiej wybiera sie
  // po zmiennej "count", a tu sa dwie rozne liczby naraz - zdanie
  // wychodzilo wiec jako "rozegrano 3 mecz(e)".
  "leaderboard.days.stats": "Rozegranych meczów: {matches} · Rozdanych punktów: {points}",
  "leaderboard.days.phases": "Fazy tego dnia: {phases}",
  "leaderboard.days.caveat": "To stan po meczach rozegranych do tego dnia, a nie zapis tego, co tabela pokazywała tamtego wieczoru: wynik wpisany z opóźnieniem liczy się w dniu MECZU. Punkty za typy fazowe lądują w dniu, w którym kończył się dany etap.",
  "leaderboard.days.hits": {
    one: "{count} trafiony zwycięzca",
    few: "{count} trafione zwycięzcy",
    many: "{count} trafionych zwycięzców",
  },
  "leaderboard.days.moveTitle": "Ruch względem poprzedniego dnia",
  "leaderboard.days.moveNone": "bez zmian",
  "leaderboard.days.moveNew": "nowy w tabeli",

  // --- Lista druzyn --------------------------------------------------------
  "teams.kicker": "Drużyny",
  "teams.title": "Kto grał w tych turniejach",
  "teams.intro": {
    one: "{count} drużyna ze wszystkich turniejów — z bilansem i tym, jak chętnie obstawiała ją społeczność.",
    few: "{count} drużyny ze wszystkich turniejów — z bilansem i tym, jak chętnie obstawiała je społeczność.",
    many: "{count} drużyn ze wszystkich turniejów — z bilansem i tym, jak chętnie obstawiała je społeczność.",
  },
  "teams.loading": "Wczytuję drużyny...",
  "teams.error": "Nie udało się wczytać drużyn",
  "teams.errorText": "Nie udało się wczytać drużyn.",
  "teams.search": "Szukaj drużyny...",
  "teams.searchLabel": "Szukaj drużyny",
  "teams.empty.title": "Nic nie pasuje",
  "teams.empty.text": "Żadna drużyna nie pasuje do {query}.",
  "teams.record": {
    one: "{wins}–{losses} w {count} meczu",
    few: "{wins}–{losses} w {count} meczach",
    many: "{wins}–{losses} w {count} meczach",
  },
  "teams.noResult": {
    one: "{count} mecz bez wyniku",
    few: "{count} mecze bez wyniku",
    many: "{count} meczów bez wyniku",
  },

  // --- Strona druzyny ------------------------------------------------------
  "team.backToTeams": "Wróć do drużyn",
  "team.loading": "Wczytuję drużynę...",
  "team.error": "Nie udało się wczytać drużyny",
  "team.errorText": "Nie udało się wczytać drużyny.",
  "team.kicker": "Drużyna",
  "team.played": {
    one: "{count} mecz w {events}",
    few: "{count} mecze w {events}",
    many: "{count} meczów w {events}",
  },
  "team.inEvents": {
    one: "{count} turnieju",
    few: "{count} turniejach",
    many: "{count} turniejach",
  },
  "team.record": "Bilans",
  "team.noPlayed": "brak rozegranych meczów",
  "team.winRate": "{percent}% wygranych",
  "team.trust": "Zaufanie",
  "team.trustHint": "typów stawiało na nią",
  "team.trustHit": "Skutek zaufania",
  "team.trustHitHint": "tych typów się sprawdziło",
  "team.picksTotal": "Typów łącznie",
  "team.picksOf": "na {total} w jej meczach",
  "team.matches": "Mecze",
  "team.history": "Historia",
  "team.historyHint": "Procent przy meczu to udział typów, które stawiały na tę drużynę.",
  "team.noMatches": "Ta drużyna nie ma jeszcze rozpisanych meczów.",
  "team.noScore": "Bez wyniku",

  // --- Punktacja -----------------------------------------------------------
  "scoring.page.kicker": "Regulamin",
  "scoring.page.title": "Punktacja",
  "scoring.page.intro": "Wszystkie stawki pochodzą wprost z reguł, którymi liczony jest ranking — to nie jest osobno spisany opis.",
  "scoring.page.loading": "Wczytuję punktację...",
  "scoring.page.error": "Nie udało się wczytać punktacji",
  "scoring.page.errorText": "Nie udało się wczytać punktacji.",
  "scoring.page.noRates": "Serwer nie oddał stawek punktowych. Spróbuj odświeżyć stronę.",
  "scoring.fromNextEvent": "Nowe od 7 grudnia 2026. Turnieje, które tego dnia już trwały albo były zakończone, liczą się bez tej pozycji - ich punkty się nie zmieniły.",
  "scoring.match.title": "Mecze",
  "scoring.match.lead": "Każdy mecz w turnieju. Punkty za serię i punkty za mapy sumują się - to są dwie osobne rzeczy, nie alternatywa.",
  "scoring.matchWinner.label": "Trafiony zwycięzca serii",
  "scoring.matchWinner.hint": "Sam zwycięzca serii, niezależnie od wyniku. Za trafiony dokładny wynik jest osobna pozycja niżej.",
  "scoring.matchExactSeries.label": "Dokładny wynik serii",
  "scoring.matchExactSeries.hint": "Tylko BO3 i BO5, ponad punkt za zwycięzcę. W BO1 wynik wynika z samego zwycięzcy, więc nie ma za co nagradzać osobno.",
  "scoring.mapWinner.label": "Trafiony zwycięzca mapy",
  "scoring.mapWinner.hint": "Niezależnie od wyniku rund. Dolicza się do stawek poniżej, więc mapa trafiona co do rundy daje jedno i drugie.",
  "scoring.mapOrder.label": "Cała kolejność map",
  "scoring.mapOrder.hint": "Raz na mecz, gdy zgadza się zwycięzca każdej mapy - na przykład Navi, Furia, Navi. Tylko BO3 i BO5.",
  "scoring.maps.title": "Mapy",
  "scoring.maps.lead": "Liczone osobno dla KAŻDEJ mapy w serii. Warunek wstępny: trzeba trafić zwycięzcę mapy - bez tego bliski wynik nie daje nic. Potem liczy się łączne odchylenie od wyniku, czyli różnica rund po jednej stronie plus różnica po drugiej.",
  "scoring.mapExact.label": "Dokładny wynik mapy",
  "scoring.mapExact.hint": "Odchylenie 0 rund.",
  "scoring.mapDiff1.label": "Odchylenie o 1 rundę",
  "scoring.mapDiff1.hint": "Na przykład typ 13:10 przy wyniku 13:11.",
  "scoring.mapDiff2.label": "Odchylenie o 2 rundy",
  "scoring.mapMiss.label": "Zły zwycięzca mapy",
  "scoring.perTeam.lead": "Punkty naliczają się za każdą trafioną drużynę osobno.",
  "scoring.swiss30.label": "Drużyna z bilansem 3-0",
  "scoring.swiss03.label": "Drużyna z bilansem 0-3",
  "scoring.advancing.label": "Drużyna, która awansuje",
  "scoring.semifinalist.label": "Półfinalista",
  "scoring.finalist.label": "Finalista",
  "scoring.winner.label": "Zwycięzca turnieju",
  "scoring.thirdPlace.label": "Zwycięzca meczu o 3. miejsce",
  "scoring.thirdPlace.hint": "Tylko w turnieju, w którym organizator wpisał oficjalny wynik tego meczu.",
  "scoring.doubleElim.lead": "Cztery typy na fazę: Upper Final A, Lower Final A, Upper Final B i Lower Final B.",
  "scoring.doubleElimUpper.label": "Trafiony finalista górnej drabinki",
  "scoring.doubleElimLower.label": "Trafiony finalista dolnej drabinki",
  "scoring.doubleElimLower.hint": "Wart więcej, bo to typ złożony: drużyna musi najpierw przegrać, a potem wygrać w dolnej drabince. W IEM Kraków 2026 finalistów górnej drabinki trafiano w 29–45% typów, a dolnej — już od 6%.",
  "scoring.doubleElimLower.note": "Nowe od 15 grudnia 2026. Turnieje, które tego dnia już trwały albo były zakończone, liczyły oba finały po tyle samo - ich punkty się nie zmieniły.",
  "scoring.mvp.title": "MVP",
  "scoring.mvp.lead": "Jeden typ na cały turniej.",
  "scoring.mvpCorrect.label": "Trafiony MVP turnieju",
  "scoring.booster.title": "Pick'Em Booster",
  "scoring.booster.lead":
    "Jeden Booster na dobę, przypinany do jednego meczu przed jego rozpoczęciem. Po aktywacji nie da się go przenieść na inny mecz, a niewykorzystany przepada wraz z końcem dnia.",
  "scoring.boosterMultiplier.label": "Mnożnik za trafiony mecz z Boosterem",
  "scoring.boosterMultiplier.hint":
    "Liczy się trafiony zwycięzca serii. Wtedy podwajają się WSZYSTKIE punkty za ten mecz - i te za serię, i te za mapy. Przy pudle punkty naliczają się normalnie: Booster niczego nie odbiera.",
  "scoring.boosterMultiplier.note":
    "Nowe od 19 grudnia 2026. Turnieje, które tego dnia już trwały albo były zakończone, rozliczyły się bez Boosterów.",

  // --- Pick'Em Booster: karta na stronie meczu i odmowy serwera ---------
  "booster.lead":
    "Trafisz zwycięzcę tego meczu — zdobyte za niego punkty liczą się podwójnie. Nie trafisz — naliczają się normalnie.",
  "booster.activate": "Postaw Boostera na ten mecz",
  "booster.activated": "Booster postawiony na ten mecz.",
  "booster.confirm":
    "Na pewno ten mecz? Dzisiejszego Boostera nie da się później przenieść ani cofnąć.",
  "booster.confirmYes": "Tak, postaw tutaj",
  "booster.onThisMatch":
    "Twój Booster stoi na tym meczu — punkty za niego liczą się podwójnie.",
  "booster.onOtherMatch":
    "Dzisiejszy Booster stoi już na innym meczu. Następnego dostaniesz jutro.",
  "server.boosterMatchStarted":
    "Mecz już się rozpoczął — Boostera trzeba postawić wcześniej.",
  "server.boosterNoStartTime":
    "Ten mecz nie ma ustawionej godziny startu, więc nie da się na niego postawić Boostera.",
  "server.boosterOtherDay":
    "Boostera można postawić tylko na mecz z dzisiejszego dnia.",
  "server.boosterAlreadyOnMatch": "Ten mecz już ma Twojego Boostera.",
  "server.boosterAlreadyUsedToday":
    "Dzisiejszy Booster jest już wykorzystany — nie można go przenieść.",

  // --- Format fazy ---------------------------------------------------------
  "phaseFormat.title": "Format tej fazy",
  "phaseFormat.record30": {
    one: "{count} drużyna z bilansem 3-0",
    few: "{count} drużyny z bilansem 3-0",
    many: "{count} drużyn z bilansem 3-0",
  },
  "phaseFormat.record03": {
    one: "{count} drużyna z bilansem 0-3",
    few: "{count} drużyny z bilansem 0-3",
    many: "{count} drużyn z bilansem 0-3",
  },
  "phaseFormat.advancing": {
    one: "{count} drużyna do awansu",
    few: "{count} drużyny do awansu",
    many: "{count} drużyn do awansu",
  },
  "phaseFormat.teams": {
    one: "{count} drużyna awansująca",
    few: "{count} drużyny awansujące",
    many: "{count} drużyn awansujących",
  },
  "phaseFormat.semifinalists": {
    one: "{count} półfinalista",
    few: "{count} półfinalistów",
    many: "{count} półfinalistów",
  },
  "phaseFormat.finalists": {
    one: "{count} finalista",
    few: "{count} finalistów",
    many: "{count} finalistów",
  },
  "phaseFormat.winner": {
    one: "{count} zwycięzca",
    few: "{count} zwycięzców",
    many: "{count} zwycięzców",
  },
  "phaseFormat.third": "{count} na 3. miejscu",

  // --- Moje typy -----------------------------------------------------------
  "myPicks.kicker": "Twoje dane",
  "myPicks.title": "Moje typy",
  "myPicks.titleEvent": "Moje typy — {event}",
  "myPicks.intro": "Sprawdź zapisane typy meczów, dokładne wyniki map i zdobyte punkty.",
  "myPicks.loading": "Ładowanie typów",
  "myPicks.loginText": "To Twoje zapisane typy, więc najpierw musimy wiedzieć, kto pyta.",
  "myPicks.error": "Nie udało się wczytać typów",
  "myPicks.errorText": "Nie udało się pobrać typów.",
  "myPicks.empty.title": "Brak meczów w tej fazie",
  "myPicks.empty.text": "Dla wybranej fazy nie ma jeszcze żadnych spotkań. Zajrzyj do innej fazy albo wróć, gdy terminarz się zapełni.",
  "myPicks.finished": "Zakończony",
  "myPicks.pending": "Oczekuje",
  "myPicks.noPick": "Brak zapisanego typu.",
  "myPicks.yourPick": "Twój typ",
  "myPicks.exactScore": "Dokładny wynik",
  "myPicks.noMapPicks": "Brak zapisanych typów map.",
  "myPicks.mapPick": "typ {a}:{b}",
  "myPicks.mapResult": "wynik {a}:{b}",
  "myPicks.mapNoResult": "wynik: —",
  "myPicks.total": "Łącznie",
  "myPicks.totalHint": "punktów za mecz",
  "myPicks.series": "Seria",
  "myPicks.maps": "Mapy",
  "myPicks.later": "Punkty naliczą się po zakończeniu meczu.",
  "myPicks.cta.predict": "Typuj mecz",
  "myPicks.pageOf": "Strona {page}/{total}",

  // --- Nazwy odznak --------------------------------------------------------
  "badge.unitPoints": " pkt",
  "badge.accuracy1": "Celny",
  "badge.accuracy2": "Bardzo celny",
  "badge.accuracy3": "Snajper",
  "badge.accuracy.desc": "{count}% trafionych zwycięzców",
  "badge.streak1": "Rozgrzany",
  "badge.streak2": "Gorąca ręka",
  "badge.streak3": "Nie do zatrzymania",
  "badge.streak.desc": {
    one: "{count} trafienie z rzędu",
    few: "{count} trafienia z rzędu",
    many: "{count} trafień z rzędu",
  },
  "badge.exactSeries1": "Dokładny",
  "badge.exactSeries2": "Precyzyjny",
  "badge.exactSeries3": "Zegarmistrz",
  "badge.exactSeries.desc": {
    one: "{count} dokładny wynik serii",
    few: "{count} dokładne wyniki serii",
    many: "{count} dokładnych wyników serii",
  },
  "badge.exactMaps1": "Znawca map",
  "badge.exactMaps2": "Kartograf",
  "badge.exactMaps3": "Jasnowidz",
  "badge.exactMaps.desc": {
    one: "{count} dokładny wynik mapy",
    few: "{count} dokładne wyniki map",
    many: "{count} dokładnych wyników map",
  },
  "badge.points1": "Pięćdziesiątka",
  "badge.points2": "Setka",
  "badge.points3": "Sto pięćdziesiąt",
  "badge.points.desc": {
    one: "{count} punkt w turnieju",
    few: "{count} punkty w turnieju",
    many: "{count} punktów w turnieju",
  },
  "badge.perfect": "Komplet",
  "badge.perfect.desc": "Mecz trafiony co do mapy",
  "badge.bigMatch": "Wielki mecz",
  "badge.bigMatch.desc": {
    one: "{count} punkt za jeden mecz",
    few: "{count} punkty za jeden mecz",
    many: "{count} punktów za jeden mecz",
  },
  // Nazwy odznak sa TLUMACZONE, bo to nie sa terminy esportowe,
  // tylko zarty jezykowe: "Zegarmistrz" o kims, kto trafia
  // dokladne wyniki. Doslowne tlumaczenie takiego zartu nie zawsze
  // dziala, wiec niektore brzmia inaczej niz polski oryginal - i tak
  // ma byc.
  "badge.podium": "Podium",
  "badge.podium.desc": "Miejsce w pierwszej trójce",
  "badge.regular": "Bywalec",
  "badge.regular.desc": {
    one: "{count} rozliczony typ",
    few: "{count} rozliczone typy",
    many: "{count} rozliczonych typów",
  },

  // --- Okna i powiadomienia ------------------------------------------------
  "dialog.sure": "Na pewno?",
  "dialog.confirm": "Potwierdź",
  "toast.close": "Zamknij powiadomienie",

  // --- Wykres punktow ------------------------------------------------------
  // Opis wykresu dla czytnika ekranu - to jedyna droga do tych
  // liczb dla kogos, kto nie widzi rysunku.
  "chart.title": "Punkty narastająco. {series}.",
  "chart.series": {
    one: "{name}: {points} punktów po {count} meczu",
    few: "{name}: {points} punktów po {count} meczach",
    many: "{name}: {points} punktów po {count} meczach",
  },
  "chart.empty": "Wykres pojawi się po pierwszym rozliczonym meczu.",

  // --- Wyniki fazy ---------------------------------------------------------
  "bracket.entersInto": "Wchodzi do: {round}",
  "bracket.noRound": "Sloty fazy",

  "phaseResults.kicker": "Rozstrzygnięcie",
  "phaseResults.title": "Wyniki fazy",
  "phaseResults.noPick": "Nie masz zapisanego typu dla tej fazy — poniżej sam oficjalny wynik.",
  "phaseResults.official": "Oficjalnie",
  "phaseResults.hitsWithPoints": "{hits}/{total} trafione · {points} pkt",
  "phaseResults.teams30": "Drużyny 3-0",
  "phaseResults.teams03": "Drużyny 0-3",
  "phaseResults.advancing": "Awansujące",
  "phaseResults.semifinalists": "Półfinaliści",
  "phaseResults.finalists": "Finaliści",
  "phaseResults.winner": "Zwycięzca",
  "phaseResults.thirdPlace": "3. miejsce",
  "phaseResults.mvpCandidate": "Kandydat na MVP",
  "phaseResults.advancingTeams": "Drużyny awansujące",

  // --- Profil gracza -------------------------------------------------------
  "profile.loading": "Ładowanie profilu",
  "profile.backToLeaderboard": "Wróć do rankingu",
  "profile.error": "Nie udało się wczytać profilu",
  "profile.errorText": "Nie udało się pobrać profilu gracza.",
  "profile.missing.title": "Nie ma takiego gracza",
  "profile.missing.text": "W tym evencie nikt o takim identyfikatorze nie typował.",
  "profile.compare": "Porównaj z graczem",
  "profile.kicker": "Profil gracza",
  "profile.career": "Dorobek ponad turniejami",
  "profile.points": "Punkty",
  "profile.pointsPerMatch": "{value} pkt / mecz",
  "profile.rank": "Ranking",
  "profile.accuracy": "Skuteczność",
  "profile.accuracyHint": {
    one: "{correct} / {count} meczu",
    few: "{correct} / {count} meczów",
    many: "{correct} / {count} meczów",
  },
  "profile.exactMaps": "Exacty map",
  "profile.exactMapsHint": "{percent}% typowanych map",
  "profile.correctMaps": "Trafione mapy",
  "profile.correctMapsHint": "{percent}% skuteczności",
  "profile.bestMatch": "Najlepszy mecz",
  "profile.bestMatchHint": "punktów w jednym meczu",
  "profile.seriesPoints": "Punkty za serię",
  "profile.mapPoints": "Punkty za mapy",
  "profile.progress.kicker": "Przebieg",
  "profile.progress.title": "Punkty w czasie",
  "profile.progress.caption": "Najedź na punkt, żeby zobaczyć mecz i zdobycz.",
  "profile.form.kicker": "Serie",
  "profile.form.title": "Forma gracza",
  "profile.bestStreak": "Najlepsza seria trafień",
  "profile.currentStreak": "Aktualna seria trafień",
  "profile.streakHint": "meczów z rzędu",
  "profile.perfect": "Perfekcyjne mecze",
  "profile.perfectHint": "idealnie wytypowanych",
  "profile.records.kicker": "Rekordy",
  "profile.records.title": "Rekordy gracza",
  "profile.bestMapScore": "Najlepszy wynik mapowy",
  "profile.bestMapScoreHint": "Najwięcej punktów za mapy w jednym meczu",
  "profile.avgCorrect": "Średnia za trafiony mecz",
  "profile.avgCorrectHint": "Średnia punktów w meczach z trafionym zwycięzcą",
  "profile.comparison.kicker": "Porównanie",
  "profile.comparison.title": "Na tle eventu",
  "profile.comparison.hint": "z {total} · TOP {percent}%",
  "profile.history.kicker": "Historia",
  "profile.history.title": "Ostatnie typy",
  "profile.pick": "Typ: {a}:{b}",
  "profile.result": " · Wynik: {a}:{b}",
  "profile.split": "Seria +{series} · Mapy +{maps}",
  "profile.map.exact": "Exact",
  "profile.map.winner": "Zwycięzca",
  "profile.map.miss": "Pudło",
  "profile.empty.title": "Brak typów",
  "profile.empty.text": "Ten gracz nie zapisał jeszcze żadnego typu w tym evencie.",

  // --- Moje statystyki -----------------------------------------------------
  "myStats.tab.general": "Ogólne",
  "myStats.tab.accuracy": "Skuteczność",
  "myStats.tab.form": "Forma",
  "myStats.tab.comparison": "Porównanie",
  "myStats.tab.analysis": "Analiza",
  "myStats.tab.style": "Styl",
  "myStats.tab.trends": "Trendy",
  "myStats.loading": "Ładowanie statystyk",
  "myStats.loginText": "Statystyki liczą się z Twoich typów, więc musimy wiedzieć, kto pyta.",
  "myStats.error": "Nie udało się wczytać statystyk",
  "myStats.errorText": "Nie udało się pobrać statystyk.",
  "myStats.kicker": "Twoje dane",
  "myStats.title": "Moje statystyki",
  "myStats.titleEvent": "Moje statystyki — {event}",
  "myStats.intro": "Szczegółowe podsumowanie Twojego typowania w evencie.",
  "myStats.empty.title": "Brak danych do pokazania",
  "myStats.empty.text": "Nie masz jeszcze typów meczowych w tym evencie. Statystyki pojawią się po pierwszym zapisanym typie.",
  "myStats.rank": "Ranking",
  "myStats.noPointsYet": "brak jeszcze rozliczonych punktów",
  "myStats.points": "Punkty",
  "myStats.pointsPerMatch": "Punkty / mecz",
  "myStats.profile": "Profil",
  "myStats.steadyForm": "Stabilna forma",
  "myStats.picks": "Typy",
  "myStats.settled": "Rozliczone: {count}",
  "myStats.winners": "Zwycięzcy",
  "myStats.seriesExact": "Exact serii",
  "myStats.maps": "Mapy",
  "myStats.mapWinner": "Zwycięzca: {hits}/{total}",
  "myStats.mapExact": "Exact: {hits}/{total}",
  "myStats.pointsSplit": "Serie: {value} pkt",
  "myStats.pointsSplitMaps": "Mapy: {value} pkt",
  "myStats.matchWinner": "Zwycięzca meczu",
  "myStats.mapWinnerLabel": "Zwycięzca mapy",
  "myStats.mapExactLabel": "Exact mapy",
  "myStats.recent": "Ostatnie mecze",
  "myStats.noData": "Brak danych",
  "myStats.last5": "Ostatnie 5",
  "myStats.last10": "Ostatnie 10",
  "myStats.currentStreak": "Aktualna seria",
  "myStats.bestStreak": "Rekordowa seria",
  "myStats.bestMatch": "Najlepszy mecz",
  "myStats.average": "Średnia: {value}",
  "myStats.eventAverage": "Event: {value}%",
  "myStats.bestTeam": "Najlepiej typowana",
  "myStats.nemesis": "Nemesis",
  "myStats.mostPicked": "Najczęściej wybierana",
  "myStats.mostOneSided": "Najbardziej jednostronny",
  "myStats.mostDivided": "Najbardziej podzielony",
  "myStats.popularScore": "Popularny wynik",
  "myStats.mapAccuracy": "Dokładność map",
  "myStats.averageError": "Średni błąd: {value}",
  "myStats.yourProfile": "Twój profil",
  "myStats.contrarian": "Przeciw większości",
  "myStats.withMajority": "Z większością",
  "myStats.hits": "Trafione: {count}",
  "myStats.rarestHit": "Najrzadszy trafiony pick",
  "myStats.trends": "Trendy",
  "myStats.notEnough": "Za mało danych",
  "myStats.settledOf": "Rozliczone mecze: {count} / 4",
  "myStats.direction": "Kierunek",

  // --- Pojedynek dwoch graczy ----------------------------------------------
  "h2h.loading": "Liczę pojedynek...",
  "h2h.error": "Nie udało się wczytać porównania",
  "h2h.errorText": "Nie udało się wczytać porównania.",
  "h2h.kicker": "Pojedynek",
  "h2h.title": "{a} kontra {b}",
  "h2h.common": {
    one: "{count} wspólny mecz w tym turnieju",
    few: "{count} wspólne mecze w tym turnieju",
    many: "{count} wspólnych meczów w tym turnieju",
  },
  "h2h.backToProfile": "Wróć do profilu",
  "h2h.nothingSettled": "Żaden wspólny mecz nie został jeszcze rozstrzygnięty.",
  "h2h.lead": {
    one: "{name} prowadzi o {count} mecz przy {ties} na {settled}.",
    few: "{name} prowadzi o {count} mecze przy {ties} na {settled}.",
    many: "{name} prowadzi o {count} meczów przy {ties} na {settled}.",
  },
  "h2h.ties": {
    one: "{count} remisie",
    few: "{count} remisach",
    many: "{count} remisach",
  },
  "h2h.settled": {
    one: "{count} wspólnym meczu",
    few: "{count} wspólnych meczach",
    many: "{count} wspólnych meczach",
  },
  "h2h.draw": {
    one: "Remis po {count} wspólnym meczu.",
    few: "Remis po {count} wspólnych meczach.",
    many: "Remis po {count} wspólnych meczach.",
  },
  "h2h.sharedPoints": "Punkty ze wspólnych",
  "h2h.sharedPointsHint": "tylko z rozstrzygniętych meczów",
  "h2h.tiesLabel": "Remisy",
  "h2h.tiesHint": "tyle samo punktów za mecz",
  "h2h.samePick": "Ten sam typ serii",
  "h2h.samePickHint": "punkty i tak mogą się różnić — decydują mapy",
  "h2h.pending": "Jeszcze nierozegrane",
  "h2h.pendingHint": "obstawione przez obu",
  "h2h.progress.kicker": "Przebieg",
  "h2h.progress.title": "Kto kiedy odskoczył",
  "h2h.progress.text": "Punkty narastająco, tylko ze wspólnych meczów — od pierwszego do ostatniego.",
  "h2h.stats.kicker": "Statystyki",
  "h2h.stats.title": "Cały turniej",
  "h2h.stats.text": "Tu liczy się wszystko, co każdy z nich obstawił — także mecze, których ten drugi nie typował.",
  "h2h.row.points": "Punkty w klasyfikacji",
  "h2h.row.rank": "Miejsce w rankingu",
  "h2h.row.accuracy": "Skuteczność",
  "h2h.row.winners": "Trafieni zwycięzcy",
  "h2h.row.exactSeries": "Dokładne wyniki serii",
  "h2h.row.exactMaps": "Exacty map",
  "h2h.row.correctMaps": "Trafione mapy",
  "h2h.row.streak": "Najdłuższa seria",
  "h2h.row.perfect": "Komplety",
  "h2h.row.bestMatch": "Najlepszy mecz",
  "h2h.empty.title": "Brak wspólnych meczów",
  "h2h.empty.text": "Ci dwaj gracze nie obstawili w tym turnieju ani jednego tego samego meczu, więc nie ma czego porównać.",
  "h2h.matches.kicker": "Mecz po meczu",
  "h2h.matches.title": "Wspólne typy",
  "h2h.samePickShort": "ten sam typ serii",

  // --- Strony typowania faz ------------------------------------------------
  "pickem.loading": "Ładowanie fazy",
  "pickem.saved": "Typy zapisane ✅",
  "pickem.derivedSlots": "Tych slotów nie typuje się osobno – wynikają z Twoich typów w slotach źródłowych: {slots}.",
  "pickem.saveError": "Nie udało się zapisać typów.",
  "pickem.saving": "Zapisywanie...",
  "pickem.save": "Zapisz typy",
  "pickem.loginRequired": "Wymaga logowania",
  "pickem.loginCta": "Zaloguj się przez Discord, aby typować",
  "pickem.loadError": "Nie udało się wczytać fazy",
  "pickem.lockedNow": "Typowanie jest obecnie zablokowane.",
  "pickem.swiss.kicker": "Faza szwajcarska · {stage}",
  "pickem.swiss.stages": "Etapy fazy szwajcarskiej",
  "pickem.swiss.loadError": "Nie udało się wczytać Swiss Pick'Em.",
  "pickem.swiss.group30": "Bilans 3-0",
  "pickem.swiss.group03": "Bilans 0-3",
  "pickem.swiss.groupAdvancing": "Awans",
  "pickem.slotsWithoutStorage": "⚠️ Ta faza ma zadeklarowane sloty, których formularz jeszcze nie obsługuje: {slots}. Nie da się ich tu wytypować — reszta zapisuje się normalnie.",
  "pickem.slotPick": {
    one: "Wybierz dokładnie {count} drużynę.",
    few: "Wybierz dokładnie {count} drużyny.",
    many: "Wybierz dokładnie {count} drużyn.",
  },
  "pickem.swiss.desc30": {
    one: "Wybierz dokładnie {count} drużynę z bilansem 3-0.",
    few: "Wybierz dokładnie {count} drużyny z bilansem 3-0.",
    many: "Wybierz dokładnie {count} drużyn z bilansem 3-0.",
  },
  "pickem.swiss.desc03": {
    one: "Wybierz dokładnie {count} drużynę z bilansem 0-3.",
    few: "Wybierz dokładnie {count} drużyny z bilansem 0-3.",
    many: "Wybierz dokładnie {count} drużyn z bilansem 0-3.",
  },
  "pickem.swiss.descAdvancing": {
    one: "Wybierz dokładnie {count} drużynę do awansu.",
    few: "Wybierz dokładnie {count} drużyny do awansu.",
    many: "Wybierz dokładnie {count} drużyn do awansu.",
  },
  "pickem.teamsCount": {
    one: "{count} drużyna",
    few: "{count} drużyny",
    many: "{count} drużyn",
  },
  "pickem.playin.kicker": "Faza turnieju",
  "pickem.playin.loadError": "Nie udało się pobrać Play-In Pick'Em.",
  "pickem.playin.pick": {
    one: "Wybierz {count} drużynę do awansu z fazy",
    few: "Wybierz {count} drużyny do awansu z fazy",
    many: "Wybierz {count} drużyn do awansu z fazy",
  },
  "pickem.playoffs.kicker": "Faza pucharowa",
  "pickem.playoffs.loadError": "Nie udało się pobrać Playoffs Pick'Em.",
  "pickem.step": "Krok {no}",
  "pickem.playoffs.needSemis": "Najpierw wybierz półfinalistów.",
  "pickem.playoffs.needFinalists": "Najpierw wybierz finalistów.",
  "pickem.playoffs.intro": "Typuj drabinkę po kolei: półfinalistów, finalistów, mistrza i trzecie miejsce. Każdy krok zawęża wybór w następnym.",
  "pickem.doubleElim.kicker": "Drabinka podwójnej eliminacji",
  "pickem.doubleElim.intro": "Wskaż uczestników czterech finałów. Drużyna użyta wcześniej nie wraca w kolejnych grupach.",
  "pickem.doubleElim.loadError": "Nie udało się pobrać Double Elimination Pick'Em.",

  // --- Strona turnieju -----------------------------------------------------
  "event.backToList": "Wróć do listy turniejów",
  "event.kicker": "Event",
  "event.error": "Błąd",
  "event.statsError": "Nie udało się pobrać statystyk eventu.",
  "event.statsLoading": "Ładowanie statystyk eventu...",
  "event.phaseLabel": "Faza:",
  "event.statusLabel": "Status:",
  "event.participantsLabel": "Uczestnicy:",
  "event.none": "brak",
  "event.status.open": "Otwarte",
  "event.status.closed": "Zamknięte",
  "event.status.finished": "Zakończone",
  "event.intro": "Centrum eventu — mecze, typy, ranking i aktualny postęp turnieju.",
  "event.archive": "Pobierz archiwum (.xlsx)",
  "event.matchesCount": {
    one: "{count} mecz",
    few: "{count} mecze",
    many: "{count} meczów",
  },
  "event.finishedCount": {
    one: "{count} zakończony",
    few: "{count} zakończone",
    many: "{count} zakończonych",
  },
  "event.scheduledCount": {
    one: "{count} zaplanowany",
    few: "{count} zaplanowane",
    many: "{count} zaplanowanych",
  },
  "event.picksCount": {
    one: "{count} typ",
    few: "{count} typy",
    many: "{count} typów",
  },
  "event.stat.matches": "Mecze",
  "event.stat.matchParticipants": "Typujący mecze",
  "event.stat.ofAllParticipants": {
    one: "z {count} uczestnika",
    few: "z {count} uczestników",
    many: "z {count} uczestników",
  },
  "event.stat.predictions": "Oddane typy",
  "event.stat.mapPredictions": "Typy map",
  "event.stat.averagePoints": "Średnia punktów",
  "event.stat.exactMaps": "Exacty map",
  "event.stat.bestScore": "Najlepszy wynik",
  "event.stat.mostExacts": "Najwięcej exactów",
  "event.stat.bestAccuracy": "Najlepsza skuteczność",
  "event.stat.correctOf": "{correct}/{total} trafionych",
  "event.stat.favoriteTeam": "Ulubieniec graczy",
  "event.summary.kicker": "Twój wynik",
  "event.summary.title": "Twoje podsumowanie eventu",
  "event.summary.place": "Miejsce",
  "event.summary.split": "Seria {series} · Mapy {maps}",
  "event.summary.splitPhases": "· Fazy {phases}",
  "event.summary.correctMatches": "Trafione mecze",
  "event.summary.fullProfile": "Zobacz pełny profil →",
  "event.top.title": "Liderzy eventu",
  "event.top.place": "Miejsce {no}",
  "event.close.kicker": "Najbardziej wyrównane",
  "event.close.title": "Najbardziej podzielony mecz społeczności",
  "event.upset.kicker": "Największy upset",
  "event.upset.title": "Społeczność się przeliczyła",
  "event.upset.winner": "ZWYCIĘZCA",
  "event.upset.won": "wygrał {score}",
  "event.upset.nobody": "Nikt nie przewidział zwycięzcy",
  "event.upset.only": "Tylko {percent} przewidziało zwycięzcę",
  "event.tile.matches": "Mecze",
  "event.tile.matchesHint": "Typuj BO1 / BO3 / BO5 · {matches} · {finished}",
  "event.tile.teamPicks": "Typowanie drużyn",
  "event.tile.myPicks": "Moje typy",
  "event.tile.myPicksHint": "Zobacz swoje zapisane predykcje · {picks}",
  "event.tile.myStats": "Moje statystyki",
  "event.tile.myStatsHint": "Skuteczność · forma · analiza · styl · trendy",
  "event.tile.leaderboard": "Ranking",
  "event.tile.leaderboardHint": "Sprawdź tabelę graczy · {players}",
  "event.phaseLink.settled": "Faza rozliczona",
  "event.phaseLink.closed": "Faza zamknięta",
  "event.teamPick.saved": "typ zapisany, możesz zmienić",
  "event.teamPick.open": "otwarte — oddaj typ",
  "event.teamPick.settled": "rozliczone",
  "event.teamPick.closed": "zamknięte",
  "event.nextMatch": "Następny mecz",
  "event.noNextMatch": "Brak zaplanowanego meczu",
  "event.goToMatch": "Przejdź do meczu",
  "event.phases.kicker": "Turniej",
  "event.phases.title": "Fazy eventu",
  "event.phases.current": "Aktualna faza",
  "event.phases.none": "Brak aktywnej fazy",

  // --- Strona meczu --------------------------------------------------------
  "match.backToList": "Wróć do listy meczów",
  "match.loading": "Ładowanie meczu",
  "match.error": "Nie udało się wczytać meczu",
  "match.notFound": "Nie znaleziono meczu.",
  "match.mapsSource.cito": "Dane map: CitoAPI",
  "match.picksCount": {
    one: "{count} typ",
    few: "{count} typy",
    many: "{count} typów",
  },
  "match.yourPick": "Twój typ",
  "match.seriesTitle": "Wynik serii BO{bo}",
  "match.seriesHint": "Najpierw wybierz wynik serii, potem uzupełnij wyniki kolejnych map.",
  "match.locked": "Typowanie tego meczu jest zablokowane.",
  "match.loginToSave": "Zaloguj się przez Discord, żeby zapisać swój typ.",
  "match.savePick": "Zapisz typ",
  "match.checkingLogin": "Sprawdzanie logowania...",
  "match.saved": "Typ zapisany.",
  "match.bo1Title": "Kto wygra?",
  "match.bo1Hint": "Wskaż zwycięzcę i podaj wynik rund.",
  "match.needLogin": "Najpierw zaloguj się przez Discord.",
  "match.needWinner": "Wybierz zwycięzcę meczu.",
  "match.badScore": "Podaj prawidłowy wynik CS2.",
  "match.winnerMismatch": "Wybrany zwycięzca nie zgadza się z wynikiem.",
  "match.needSeries": "Wybierz wynik serii.",
  "match.badMapScore": "Podaj prawidłowy wynik CS2 dla każdej mapy.",
  "match.seriesTooEarly": "Seria kończy się wcześniej, niż wynika z podanych map.",
  "match.seriesMismatch": "Wyniki map nie zgadzają się z wybranym wynikiem serii.",
  "match.finished": "Mecz zakończony",
  "match.result.kicker": "Rezultat",
  "match.result.title": "Wynik meczu",
  "match.howYouDid": "Zobacz, jak Ci poszło",
  "match.loginToSee": "Zaloguj się przez Discord, żeby zobaczyć swój zapisany typ.",
  "match.yourScore": "Twój wynik",
  "match.pointsEarned": "Zdobyte punkty",
  "match.totalHint": "punktów za ten mecz",
  "match.seriesHintPoints": "za wynik meczu",
  "match.mapsHintPoints": "za wyniki map",
  "match.community.kicker": "Społeczność",
  "match.community.title": "Jak typowała społeczność?",
  "match.community.emptyTitle": "Nikt nie typował tego meczu",
  "match.community.emptyText": "Typowanie zamknęło się bez ani jednego zapisanego typu.",
  "match.community.total": "Łącznie typów:",
  "match.community.popular": "Najpopularniejszy wynik:",
  "match.community.mapsTitle": "Jak typowano mapy?",
  "match.whatYouPicked": "Co obstawiłeś",
  "match.noPick": "Nie typowałeś tego meczu.",

  // --- Komunikaty serwera --------------------------------------------------
  // Serwer odpowiada polskim zdaniem i dokladkiem `code`. Kod
  // prowadzi tutaj, polskie zdanie zostaje zapasem dla klienta,
  // ktory kodu nie zna - patrz lib/apiMessages.js.
  "api.httpError": "Błąd API: {status}",
  "server.dbError": "Błąd bazy danych.",
  "server.mustLogin": "Musisz być zalogowany.",
  "server.notMember": "Nie należysz do tego serwera.",
  "server.teamNotFound": "Nie znaleziono drużyny.",
  "server.eventNotFound": "Nie znaleziono turnieju.",
  "server.leaderboardDaysFailed": "Nie udało się wczytać dni turnieju.",
  "server.leaderboardDayFormat": "Zły format dnia — oczekiwano RRRR-MM-DD.",
  "server.leaderboardDayNotFound": "Ten turniej nie ma takiego dnia.",
  "server.leaderboardDayFailed": "Nie udało się wczytać rankingu z tego dnia.",
  "server.pickStatsFailed": "Nie udało się policzyć statystyk typów.",
  "server.activityFailed": "Nie udało się pobrać ostatniej aktywności.",
  "server.teamIdsArray": "Lista drużyn musi być tablicą identyfikatorów.",
  "server.rosterInvalidIds":
    "Lista drużyn zawiera powtórzenia albo niepoprawne identyfikatory.",
  "server.rosterTooBig": "Roster turnieju może mieć najwyżej {limit} drużyn.",
  "server.rosterForeignTeams":
    "Te drużyny nie należą do tego serwera: {teams}.",
  "server.teamsNotInEvent":
    "Te drużyny nie należą do tego turnieju: {teams}.",
  "server.badBestOf": "Nieznany format serii.",
  "server.badMapList": "Lista map musi być tablicą.",
  "server.tooManyMaps":
    "Seria BO{bestOf} ma najwyżej {max} map, podano {given}.",
  "server.badMapName": "Mapa {no}: „{name}” nie wygląda na nazwę mapy.",
  "server.duplicateMap": "Ta sama mapa podana dwa razy: {maps}.",
  "server.badStartTime": "Niepoprawna godzina startu.",
  "server.startTimeNeedsZone":
    "Godzina startu musi podawać strefę, np. 2026-10-05T14:00:00.000Z. " +
    "Sama ściana zegara nie mówi, czy to czas polski, czy UTC.",
  "server.badMatchPhase":
    "Nieznana faza meczu: {phase}. Mecz w takiej fazie nie pojawiłby się " +
    "w żadnym panelu typowania. Dozwolone: {allowedText}.",
  "server.nothingToChange":
    "Nie ma czego zmienić — wszystkie mecze tej fazy są już w tym formacie.",
  "server.nothingToChangeOrSettled":
    "Nie ma czego zmienić — wszystkie mecze tej fazy są już w tym formacie " +
    "albo rozliczone.",
  "server.bestOfChangeFailed": "Nie udało się zmienić formatu meczów.",
  "server.mapsSaveFailed": "Nie udało się zapisać map.",
  "server.outcomeFailed": "Nie udało się wczytać wyniku turnieju.",
  "server.rivalsFailed": "Nie udało się wczytać rywali.",
  "server.swissPicksFailed": "Nie udało się wczytać typów na fazy.",
  "server.eventTeamsTableMissing":
    "Tabela event_teams nie istnieje — uruchom migrację 0014_event_teams.sql.",
  "server.matchNotFound": "Nie znaleziono meczu.",
  "server.badUserId": "Nieprawidłowy identyfikator gracza.",
  "server.unknownUser": "Nie znam tego gracza - nie ma ani jednego typu, ani profilu na stronie.",
  "server.unknownPhase": "Nieznana faza typowania.",
  "server.badPhasePick": "Typ nie zgadza się z wymaganiami tej fazy.",
  "server.badMvpCandidate": "Nieprawidłowy kandydat MVP.",
  "server.mvpCandidateNotFound": "Nie znaleziono aktywnego kandydata MVP.",
  "server.backupNotFound": "Nie znaleziono pliku kopii zapasowej.",
  "server.badSwissStage": "Nieprawidłowy etap Swiss.",
  "server.badStage": "Nieprawidłowy etap.",
  "server.badStatus": "Nieprawidłowy status.",
  "server.badLockMode": "Nieprawidłowy tryb blokady.",
  "server.badSeriesPick": "Nieprawidłowy typ serii.",
  "server.badCs2Score": "Nieprawidłowy wynik CS2.",
  "server.badWinner": "Nieprawidłowy zwycięzca.",
  "server.badBo": "BO musi wynosić 1, 3 albo 5.",
  "server.badDefaultBo": "Domyślne BO musi wynosić 1, 3 albo 5.",
  "server.bo1OneMap": "BO1 musi zawierać dokładnie jedną mapę.",
  "server.thirdFromSemis": "3. miejsce musi być jednym z półfinalistów.",
  "server.thirdNotFinalist": "3. miejsce nie może być finalistą ani zwycięzcą.",
  "server.finalistsFromSemis": "Finaliści muszą pochodzić z półfinalistów.",
  "server.winnerIsFinalist": "Zwycięzca musi być finalistą.",
  "server.winnerFromFinalists": "Zwycięzca musi być jednym z finalistów.",
  "server.phaseDeadlinePassed": "Deadline typowania dla tej fazy minął.",
  "server.matchDeadlinePassed": "Deadline typowania wyników meczów dla tej fazy minął.",
  "server.needTwoPlayers": "Do porównania potrzeba dwóch różnych graczy.",
  "server.teamExists": "Drużyna o tej nazwie już istnieje na tym serwerze.",
  "server.teamsMustDiffer": "Drużyny muszą być różne.",
  "server.teamNameRequired": "Nazwa drużyny jest wymagana.",
  "server.bothTeamsInEvent": "Obie drużyny muszą należeć do tego turnieju.",
  "server.matchAlreadyFinished": "Mecz został już zakończony.",
  "server.eventAlreadyFinished": "Ten turniej jest już zakończony.",
  "server.matchPickingClosed": "Typowanie tego meczu jest już zamknięte.",
  "server.mapNumbersSequential": "Numery map muszą być kolejne: 1, 2, 3...",
  "server.mapNumbersUnique": "Numery map nie mogą się powtarzać.",
  "server.seriesEndsEarly": "Seria kończy się za wcześnie względem podanych map.",
  "server.winnerMismatch": "Wybrany zwycięzca nie zgadza się z wynikiem.",
  "server.mapsMismatch": "Wyniki map nie zgadzają się z wynikiem serii.",
  "server.scoresNonNegative": "Wyniki muszą być nieujemnymi liczbami całkowitymi.",
  "server.eventChanged": "Stan turnieju zmienił się w trakcie. Odśwież i spróbuj ponownie.",
  "server.phaseAndMatchesRequired": "Wymagane: faza i lista meczów.",
  "server.nothingToCreate": "Nie ma czego utworzyć — żadna linia nie przeszła walidacji.",
  "server.noValidIds": "Żaden z podanych identyfikatorów nie jest poprawny.",
  "server.idsArray": "ids musi być niepustą tablicą identyfikatorów.",
  "server.orderedIdsArray": "orderedIds musi być niepustą tablicą.",
  "server.phasesArray": "fazy musi być niepustą tablicą.",
  "server.entriesArray": "entries musi być niepustą tablicą { nickname, teamName }.",
  "server.permissionCheckFailed": "Nie udało się zweryfikować uprawnień.",
  "server.visitsFailed": "Nie udało się pobrać licznika odwiedzin.",
  "server.matchLoadFailed": "Nie udało się pobrać meczu.",
  "server.archiveFailed": "Nie udało się przygotować archiwum.",
  "server.archiveLoadFailed": "Nie udało się wczytać archiwum.",
  "server.matchDeleteFailed": "Nie udało się usunąć meczu.",
  "server.matchesCreateFailed": "Nie udało się utworzyć meczów.",
  "server.matchSaveFailed": "Nie udało się zapisać zmian w meczu.",
  "server.myPicksFailed": "Nie udało się wczytać Twoich typów.",
  "server.teamsLoadFailed": "Nie udało się wczytać drużyn.",
  "server.teamLoadFailed": "Nie udało się wczytać drużyny.",
  "server.h2hFailed": "Nie udało się wczytać porównania.",
  "server.pointsLoadFailed": "Nie udało się wczytać punktów.",
  "server.swissStatsFailed": "Nie udało się wczytać statystyk Swiss.",
  "server.pickLoadFailed": "Nie udało się wczytać typu.",
  "server.pickSaveFailed": "Nie udało się zapisać typu.",
  "server.swissPicksLoadFailed": "Nie udało się wczytać typów Swiss.",
  "server.swissPicksSaveFailed": "Nie udało się zapisać typów Swiss.",
  "server.playinPicksLoadFailed": "Nie udało się wczytać typów Play-In.",
  "server.playinPicksSaveFailed": "Nie udało się zapisać typów Play-In.",
  "server.playoffsPicksLoadFailed": "Nie udało się wczytać typów Playoffs.",
  "server.playoffsPicksSaveFailed": "Nie udało się zapisać typów Playoffs.",
  "server.dePicksLoadFailed": "Nie udało się wczytać typów Double Elimination.",
  "server.dePicksSaveFailed": "Nie udało się zapisać typów Double Elimination.",
  "server.allTimeFailed": "Nie udało się wczytać klasyfikacji wszech czasów.",
  "server.upsetsFailed": "Nie udało się wczytać niespodzianek.",
  "server.playerNotFound": "Nie znaleziono gracza.",
  "server.playerCareerFailed": "Nie udało się wczytać profilu gracza.",
  "server.mvpVoteFailed": "Nie udało się wczytać głosowania na MVP.",
  "server.mapsFailed": "Nie udało się wczytać statystyk map.",
  "server.matchMissing": "Mecz nie istnieje",
  "server.noSuchEvent": "Nie ma takiego turnieju.",
  "server.notFound": "Nie znaleziono.",
  "server.proposalMissing": "Propozycja nie istnieje",
  "server.needAdmin": "Wymagane uprawnienia administratora na tym serwerze.",
  "server.candidateIdRequired": "Wymagany jest identyfikator kandydata.",
  "server.teamOneSlot": "Drużyna nie może stać w więcej niż jednym miejscu",
  "server.backupFailed": "Nie udało się utworzyć kopii zapasowej",
  "server.backupListFailed": "Nie udało się pobrać listy kopii zapasowych",
  "server.endTournamentFailed": "Nie udało się zakończyć turnieju",
  "server.finalistsMustBeSemis": "Finaliści muszą być półfinalistami",
  "server.badBackupName": "Nieprawidłowa nazwa pliku kopii zapasowej",
  "server.badThirdPlace": "Nieprawidłowe 3. miejsce",
  "server.noTeamsSelected": "Nie wybrano żadnej drużyny",
  "server.noValidCandidates": "Nie podano żadnego poprawnego kandydata",
  "server.restoreFailed": "Nie udało się przywrócić kopii zapasowej",

  // --- Komunikaty serwera - blokady i powody -------------------------------
  "server.lock.matchFinished": "Mecz został zakończony.",
  "server.lock.matchesClosed": "Typowanie meczów jest aktualnie zamknięte.",
  "server.lock.matchLocked": "Mecz jest zablokowany.",
  "server.lock.phaseClosed": "Typowanie tej fazy jest zamknięte.",
  "server.lock.playinClosed": "Typowanie Play-In jest zamknięte.",
  "server.lock.playoffsClosed": "Typowanie Playoffs jest zamknięte.",
  "server.lock.deClosed": "Typowanie Double Elimination jest zamknięte.",
  "server.stale.swiss": "Ten formularz dotyczy poprzedniego eventu. Otwórz aktualny Swiss.",
  "server.stale.playin": "Ten formularz dotyczy poprzedniego eventu. Otwórz aktualny Play-In.",
  "server.stale.playoffs": "Ten formularz dotyczy poprzedniego eventu. Otwórz aktualny Playoffs.",
  "server.stale.de": "Ten formularz dotyczy poprzedniego eventu. Otwórz aktualny panel Double Elimination.",
  "server.frozen.eventOver": "event zakończony",
  "server.frozen.hasPicks": "są już typy lub wynik",
  "server.archiveNotReady": "Archiwum powstaje po zakończeniu turnieju. Ten jeszcze trwa.",
  "server.noProvider": "Dostawca wyników nie jest skonfigurowany (RESULT_PROVIDER w server/.env)",
  "server.phasesFrozen": "Nie można zmienić tych faz: {phases}",
  "server.noChannel": "Nie wiadomo, na którym kanale opublikować panel. {hint}",
  "server.archivedScoring": "Zasady punktacji map zmieniły się po jego zakończeniu - przeliczenie zmieniłoby zamknięty ranking. Jeśli naprawdę tego chcesz, najpierw cofnij archiwizację.",

  // --- Klasyfikacja wszech czasow ------------------------------------------
  "allTime.nav": "Wszech czasów",
  "allTime.kicker": "Ponad turniejami",
  "allTime.title": "Klasyfikacja wszech czasów",
  "allTime.intro": "Kto typuje najlepiej przez cały czas, a nie w jednym turnieju. O miejscu decyduje średnia pozycja w stawce, a nie suma punktów — te są nieporównywalne między turniejami o różnej liczbie meczów.",
  "allTime.loading": "Liczę klasyfikację...",
  "allTime.error": "Nie udało się wczytać klasyfikacji",
  "allTime.ranked": {
    one: "{count} gracz z porównywalnym dorobkiem",
    few: "{count} graczy z porównywalnym dorobkiem",
    many: "{count} graczy z porównywalnym dorobkiem",
  },
  "allTime.head.player": "Gracz",
  "allTime.head.best": "Najlepszy start",
  "allTime.head.average": "Średnio",
  "allTime.starts": {
    one: "{count} start",
    few: "{count} starty",
    many: "{count} startów",
  },
  // Ta sama liczba, ktora profil gracza pokazuje przy kazdym
  // starcie jako "TOP x%" - i to nie jest przypadek, patrz
  // server/lib/allTime.js.
  "allTime.average": "TOP {percent}%",
  "allTime.bestPlace": "#{rank} / {total}",
  "allTime.empty.title": "Za mało turniejów",
  "allTime.empty.text": {
    one: "Klasyfikacja obejmuje graczy z co najmniej {count} startem. Pojawi się, gdy ktokolwiek zagra w dwóch turniejach.",
    few: "Klasyfikacja obejmuje graczy z co najmniej {count} startami. Pojawi się, gdy ktokolwiek zagra w dwóch turniejach.",
    many: "Klasyfikacja obejmuje graczy z co najmniej {count} startami. Pojawi się, gdy ktokolwiek zagra w dwóch turniejach.",
  },
  "allTime.note": {
    one: "W tabeli są gracze z co najmniej {count} startem. Jeden turniej to za mało, żeby odróżnić skuteczność od szczęścia — brakuje Ci jednego startu.",
    few: "W tabeli są gracze z co najmniej {count} startami. Jeden turniej to za mało, żeby odróżnić skuteczność od szczęścia — brakuje Ci jednego startu.",
    many: "W tabeli są gracze z co najmniej {count} startami. Jeden turniej to za mało, żeby odróżnić skuteczność od szczęścia — brakuje Ci jednego startu.",
  },

  // --- Niespodzianki -------------------------------------------------------
  "upsets.nav": "Niespodzianki",
  "upsets.kicker": "Kiedy mylili się prawie wszyscy",
  "upsets.title": "Niespodzianki",
  "upsets.intro": "Mecze, w których zwycięzcę wskazało mniej niż {percent}% typujących. Reszta serwisu pokazuje, kto miał rację — tutaj widać chwile, w których nie miał jej prawie nikt.",
  "upsets.loading": "Szukam niespodzianek...",
  "upsets.error": "Nie udało się wczytać niespodzianek",
  "upsets.counted": {
    one: "{count} mecz poszedł wbrew społeczności",
    few: "{count} mecze poszły wbrew społeczności",
    many: "{count} meczów poszło wbrew społeczności",
  },
  "upsets.head.match": "Mecz",
  "upsets.head.where": "Gdzie",
  "upsets.head.share": "Trafiło",
  "upsets.head.player": "Gracz",
  "upsets.head.hits": "Trafienia",
  "upsets.head.rate": "Skuteczność",
  "upsets.head.team": "Drużyna",
  "upsets.head.judgement": "Ocena",
  "upsets.head.gap": "Różnica",
  // Same liczby i ukosnik - czyta sie tak samo we wszystkich
  // pieciu jezykach. Ten sam zabieg, co przy allTime.bestPlace,
  // i z tego samego powodu: .ui-badge robi uppercase, wiec kazdy
  // przyimek w srodku zaczyna krzyczec.
  "upsets.hits": "{hits} / {total}",
  "upsets.share": "{percent}%",
  "upsets.note": {
    one: "Liczą się mecze z co najmniej {count} typem — przy trzech osobach „nikt nie trafił\" nie znaczy nic. Granicą niespodzianki jest {percent}% trafień.",
    few: "Liczą się mecze z co najmniej {count} typami — przy trzech osobach „nikt nie trafił\" nie znaczy nic. Granicą niespodzianki jest {percent}% trafień.",
    many: "Liczą się mecze z co najmniej {count} typami — przy trzech osobach „nikt nie trafił\" nie znaczy nic. Granicą niespodzianki jest {percent}% trafień.",
  },
  "upsets.empty.title": "Wszystko poszło z faworytami",
  "upsets.empty.text": "Nie ma jeszcze meczu, w którym zwycięzcę wskazałoby mniej niż {percent}% typujących. Pojawi się tu sam, gdy tylko taki padnie.",
  "upsets.people.kicker": "Pod prąd",
  "upsets.people.title": "Kto trafia wbrew wszystkim",
  "upsets.people.intro": "W tych meczach przeciętny uczestnik trafiał w {percent}%. Poniżej ci, którym udawało się częściej — i nie przez jedną szczęśliwą decyzję.",
  // Zakres "od jednej do trzydziestu trzech" to liczba zmierzona
  // na produkcji, a nie figura retoryczna - patrz naglowek
  // server/lib/upsets.js.
  "upsets.people.note": {
    one: "W zestawieniu są gracze z co najmniej {count} okazją, czyli tyloma meczami z tej listy, które typowali. O miejscu decyduje skuteczność, a nie liczba trafień: okazji bywa od jednej do trzydziestu trzech, więc sama liczba nagradzałaby częste granie.",
    few: "W zestawieniu są gracze z co najmniej {count} okazjami, czyli tyloma meczami z tej listy, które typowali. O miejscu decyduje skuteczność, a nie liczba trafień: okazji bywa od jednej do trzydziestu trzech, więc sama liczba nagradzałaby częste granie.",
    many: "W zestawieniu są gracze z co najmniej {count} okazjami, czyli tyloma meczami z tej listy, które typowali. O miejscu decyduje skuteczność, a nie liczba trafień: okazji bywa od jednej do trzydziestu trzech, więc sama liczba nagradzałaby częste granie.",
  },
  "upsets.teams.kicker": "Zaufanie a skutek",
  "upsets.teams.title": "Drużyny przeceniane i niedoceniane",
  "upsets.teams.intro": "Zaufanie to odsetek typów stawianych na drużynę, a skuteczność — odsetek meczów, które wygrywa. Dodatnia różnica znaczy drużynę, której ufa się bardziej, niż na to zasługuje.",
  "upsets.teams.trust": "Zaufanie {percent}%",
  "upsets.teams.wins": "Wygrywa {percent}%",
  "upsets.teams.note": {
    one: "W zestawieniu są drużyny z co najmniej {count} rozstrzygniętym meczem. Przy jednym meczu zaufanie i skuteczność to zero albo sto procent, a różnica między nimi nie mówi o drużynie nic.",
    few: "W zestawieniu są drużyny z co najmniej {count} rozstrzygniętymi meczami. Przy jednym meczu zaufanie i skuteczność to zero albo sto procent, a różnica między nimi nie mówi o drużynie nic.",
    many: "W zestawieniu są drużyny z co najmniej {count} rozstrzygniętymi meczami. Przy jednym meczu zaufanie i skuteczność to zero albo sto procent, a różnica między nimi nie mówi o drużynie nic.",
  },

  // --- Profil gracza ponad turniejami --------------------------------------
  "career.kicker": "Ponad turniejami",
  "career.loading": "Wczytuję dorobek...",
  "career.error": "Nie udało się wczytać profilu",
  "career.played": {
    one: "{count} start w historii serwisu",
    few: "{count} starty w historii serwisu",
    many: "{count} startów w historii serwisu",
  },
  "career.noStarts": "Jeszcze bez miejsca w żadnej klasyfikacji",
  "common.percentValue": "{percent}%",
  "career.stat.average": "Średnio",
  "career.stat.averageHint": "miejsce w stawce",
  "career.stat.best": "Najlepszy start",
  "career.stat.bestValue": "#{rank} / {total}",
  "career.stat.bestHint": "brak sklasyfikowanego startu",
  "career.stat.points": "Punkty",
  "career.stat.pointsHint": "ze wszystkich turniejów razem",
  "career.stat.contra": "Wbrew wszystkim",
  "career.stat.contraHint": "{hits} z {total} niespodzianek",
  "career.stat.contraNone": "żaden mecz nie zaskoczył wszystkich",
  "career.contraShort": {
    one: "Do zestawienia „kto trafia wbrew wszystkim” brakuje jeszcze {count} okazji, czyli meczu, w którym myliła się większość.",
    few: "Do zestawienia „kto trafia wbrew wszystkim” brakuje jeszcze {count} okazji, czyli meczów, w których myliła się większość.",
    many: "Do zestawienia „kto trafia wbrew wszystkim” brakuje jeszcze {count} okazji, czyli meczów, w których myliła się większość.",
  },
  "career.starts.kicker": "Turniej po turnieju",
  "career.starts.title": "Wszystkie starty",
  "career.starts.count": {
    one: "{count} turniej",
    few: "{count} turnieje",
    many: "{count} turniejów",
  },
  // Doklejane do "history.count", dlatego zaczyna sie od myslnika
  // ze spacjami - komponent sklada oba napisy bez separatora.
  "career.starts.hint": " — kliknij, żeby otworzyć profil w tamtym turnieju.",
  "career.teams.kicker": "Komu ufa",
  "career.teams.title": "Na kogo stawia",
  "career.teams.intro": "Drużyny typowane najczęściej, a obok to, jak często wygrywały. Najpierw ta, na którą stawia się najchętniej — skuteczność jest dopiero odpowiedzią na to, czy słusznie.",
  "career.teams.head.team": "Drużyna",
  "career.teams.head.record": "Bilans",
  "career.teams.head.rate": "Wygrane",
  // Same liczby i ukosnik - ten sam zabieg, co przy upsets.hits
  // i allTime.bestPlace, i z tego samego powodu: .ui-badge robi
  // uppercase, wiec kazdy przyimek w srodku zaczyna krzyczec.
  "career.teams.record": "{wins} / {picks}",
  "career.teams.empty": {
    one: "Żadna drużyna nie zebrała jeszcze {count} typu od tego gracza — wszystkich typów na mecze jest {picks}.",
    few: "Żadna drużyna nie zebrała jeszcze {count} typów od tego gracza — wszystkich typów na mecze jest {picks}.",
    many: "Żadna drużyna nie zebrała jeszcze {count} typów od tego gracza — wszystkich typów na mecze jest {picks}.",
  },

  // --- Glosowanie na MVP ---------------------------------------------------
  "mvp.kicker": "Głos społeczności",
  "mvp.title": "Kto miał być MVP",
  "mvp.resolved": "Wygrał {nickname}, a trafiło {percent}% głosujących.",
  "mvp.open": {
    one: "Oddano {count} głos. Zwycięzca nie jest jeszcze wskazany.",
    few: "Oddano {count} głosy. Zwycięzca nie jest jeszcze wskazany.",
    many: "Oddano {count} głosów. Zwycięzca nie jest jeszcze wskazany.",
  },
  "mvp.head.player": "Kandydat",
  "mvp.head.votes": "Głosy",
  "mvp.head.share": "Udział",
  "mvp.votes": {
    one: "{count} głos",
    few: "{count} głosy",
    many: "{count} głosów",
  },
  "mvp.note": {
    one: "Liczone z {count} oddanego głosu. Na liście są kandydaci, którzy dostali choć jeden głos, oraz zwycięzca — nawet gdyby nie dostał żadnego.",
    few: "Liczone z {count} oddanych głosów. Na liście są kandydaci, którzy dostali choć jeden głos, oraz zwycięzca — nawet gdyby nie dostał żadnego.",
    many: "Liczone z {count} oddanych głosów. Na liście są kandydaci, którzy dostali choć jeden głos, oraz zwycięzca — nawet gdyby nie dostał żadnego.",
  },
  "upsets.mvp.kicker": "Nie każda pomyłka jest meczem",
  "upsets.mvp.headline": "W głosowaniu na MVP trafiło {percent}% — wygrał {nickname}, a postawiło na niego {votes} z {total} osób.",

  // --- Czytanie wynikow map ------------------------------------------------
  "maps.nav": "Mapy",
  "maps.kicker": "Rundy, nie mapy",
  "maps.title": "Jak czytamy wyniki map",
  "maps.intro": "Typując mapę, podaje się wynik w rundach. Zestawienie tych typów z tym, co naprawdę padło, mówi o społeczności jedną konkretną rzecz — i nie jest to rzecz, której ktokolwiek by się spodziewał.",
  "maps.loading": "Liczę mapy...",
  "maps.error": "Nie udało się wczytać statystyk map",
  "maps.stat.predicted": "Typowana różnica",
  "maps.stat.predictedHint": "rund między drużynami",
  "maps.stat.actual": "Faktyczna różnica",
  "maps.stat.actualHint": "tyle wychodzi naprawdę",
  "maps.lead": {
    one: "Społeczność typuje mapy CIAŚNIEJ, niż one wychodzą: średnio {predicted} rundy różnicy wobec {actual} w rzeczywistości. Policzone z {count} rozliczonego typu.",
    few: "Społeczność typuje mapy CIAŚNIEJ, niż one wychodzą: średnio {predicted} rundy różnicy wobec {actual} w rzeczywistości. Policzone z {count} rozliczonych typów.",
    many: "Społeczność typuje mapy CIAŚNIEJ, niż one wychodzą: średnio {predicted} rundy różnicy wobec {actual} w rzeczywistości. Policzone z {count} rozliczonych typów.",
  },
  "maps.dist.kicker": "Typ obok rzeczywistości",
  "maps.dist.title": "Najczęstsze wyniki",
  "maps.dist.intro": "Zestawienie tego, co ludzie wpisują najczęściej, z tym, co najczęściej pada. Paski mierzą się do najczęstszego wyniku w swoim zestawieniu, żeby dało się porównać kształt obu.",
  "maps.dist.predicted": "Typowane",
  "maps.dist.actual": "Faktyczne",
  "maps.readers.kicker": "Kto czyta najcelniej",
  "maps.readers.title": "Czytanie map",
  "maps.readers.intro": "O kolejności decyduje odchylenie od wyniku — czyli dokładnie to, na czym stoi punktacja map w tym serwisie. MNIEJ znaczy lepiej.",
  "maps.readers.head.player": "Gracz",
  "maps.readers.head.record": "Bilans",
  "maps.readers.head.deviation": "Odchylenie",
  "maps.readers.picks": {
    one: "{count} rozliczony typ",
    few: "{count} rozliczone typy",
    many: "{count} rozliczonych typów",
  },
  "maps.readers.winners": "Zwycięzca {percent}%",
  "maps.readers.exact": {
    one: "{count} dokładny",
    few: "{count} dokładne",
    many: "{count} dokładnych",
  },
  "maps.readers.note": {
    one: "W zestawieniu są gracze z co najmniej {count} rozliczonym typem mapy — mniej więcej tyle, ile daje przetypowanie jednego turnieju.",
    few: "W zestawieniu są gracze z co najmniej {count} rozliczonymi typami map — mniej więcej tyle, ile daje przetypowanie jednego turnieju.",
    many: "W zestawieniu są gracze z co najmniej {count} rozliczonymi typami map — mniej więcej tyle, ile daje przetypowanie jednego turnieju.",
  },
  "maps.noNames": "Nie ma tu nic o konkretnych mapach, bo nazwy mapy nie ma w danych — typy i wyniki trzymają wyłącznie numer mapy w serii. Sam numer też nic nie mówi: skuteczność na pierwszej, drugiej i trzeciej wychodzi po 54%, 56% i 55%, więc mapa decydująca nie jest trudniejsza od otwierającej.",
  "maps.empty.title": "Brak rozliczonych map",
  "maps.empty.text": "Zestawienie powstaje z typów map, które doczekały się wyniku. Pojawi się, gdy tylko pierwsze mapy zostaną rozliczone.",

  // --- Rywale gracza w turnieju --------------------------------------------
  // Rywale gracza w turnieju.
  //
  // Pojedynek dwoch graczy istnial od dawna, ale wchodzilo sie w niego
  // z JEDNEGO miejsca i trzeba bylo wiedziec, czyj profil otworzyc.
  // Ta sekcja odpowiada na pytanie, ktore pada wczesniej: z kim wlasciwie
  // ten gracz sie sciga.
  "rivals.kicker": "Kto obstawia to samo",
  "rivals.title": "Rywale",
  "rivals.intro": "Gracze, którzy typowali te same mecze. Liczy się wyłącznie to, co obaj obstawili i co zostało rozstrzygnięte — mecz, którego jeden z nich nie typował, nie mówi nic o przewadze nad drugim.",
  "rivals.loading": "Liczenie rywali...",
  "rivals.error": "Nie udało się wczytać rywali.",
  "rivals.head.player": "Rywal",
  "rivals.head.record": "Bilans",
  // Remisy maja wlasna liczbe, bo jest ich duzo: zmierzone na produkcji
  // to 48% wspolnych meczow. Za 60% typow nie ma zadnych punktow,
  // a dwa zera to remis - wiec bez tej liczby bilans 34-14 przy stu
  // wspolnych meczach wygladalby na blad.
  "rivals.ties": {
    one: "{count} remis",
    few: "{count} remisy",
    many: "{count} remisów",
  },
  "rivals.sharedCount": {
    one: "{count} wspólny mecz",
    few: "{count} wspólne mecze",
    many: "{count} wspólnych meczów",
  },
  // Odznaki, nie osobne kafelki: ten sam czlowiek bywa jednoczesnie
  // najczestszym i najrowniejszym rywalem.
  "rivals.badge.most": "najczęstszy",
  "rivals.badge.closest": "najrówniejszy",
  "rivals.badge.best": "największa przewaga",
  "rivals.badge.worst": "największa strata",
  "rivals.duel": "Pojedynek",
  "rivals.more": {
    one: "…i jeszcze {count} rywal",
    few: "…i jeszcze {count} rywali",
    many: "…i jeszcze {count} rywali",
  },
  "rivals.empty.none": "Ten gracz nie ma jeszcze rozstrzygniętych typów w tym turnieju, więc nie ma z czym porównywać.",
  "rivals.empty.tooFew": {
    one: "Nikt nie ma z tym graczem choćby {count} rozstrzygniętego wspólnego meczu — za mało, żeby bilans cokolwiek znaczył.",
    few: "Nikt nie ma z tym graczem choćby {count} rozstrzygniętych wspólnych meczów — za mało, żeby bilans cokolwiek znaczył.",
    many: "Nikt nie ma z tym graczem choćby {count} rozstrzygniętych wspólnych meczów — za mało, żeby bilans cokolwiek znaczył.",
  },
  "rivals.note": {
    one: "Bilans liczy się z meczów rozstrzygniętych MIĘDZY dwojgiem graczy. Remisy — czyli tyle samo punktów za mecz — są liczone osobno, bo stanowią blisko połowę wspólnych meczów. Rywal wchodzi do zestawienia od {count} takiego meczu.",
    few: "Bilans liczy się z meczów rozstrzygniętych MIĘDZY dwojgiem graczy. Remisy — czyli tyle samo punktów za mecz — są liczone osobno, bo stanowią blisko połowę wspólnych meczów. Rywal wchodzi do zestawienia od {count} takich meczów.",
    many: "Bilans liczy się z meczów rozstrzygniętych MIĘDZY dwojgiem graczy. Remisy — czyli tyle samo punktów za mecz — są liczone osobno, bo stanowią blisko połowę wspólnych meczów. Rywal wchodzi do zestawienia od {count} takich meczów.",
  },

  // --- Wynik turnieju ------------------------------------------------------
  // Wynik turnieju na stronie turnieju.
  //
  // Mistrz lezal w playoffs_results od poczatku, ale pokazywal go
  // wylacznie komponent PhaseResults na stronach TYPOWANIA fazy - mozna
  // bylo otworzyc strone IEM Cologne Major 2026 i nie dowiedziec sie,
  // ze wygraly Falcons.
  "outcome.kicker": "Jak to się skończyło",
  "outcome.title": "Wynik turnieju",
  "outcome.intro": "Kto wygrał — i ilu graczy to przewidziało. Procenty liczą się z typów na playoffy, a nie z całej stawki turnieju.",
  // Etykieta plus nazwa, nigdy zdanie z nazwa w srodku. Nazwy druzyn to
  // wolny tekst z bazy, wiec "Falcons pokonali FURIE" wymagaloby biernika,
  // ktorego nie da sie zbudowac ani po polsku, ani po rosyjsku.
  "outcome.champion": "Mistrz",
  "outcome.runnerUp": "Finalista",
  "outcome.semis": {
    one: "Półfinalista",
    few: "Półfinaliści",
    many: "Półfinaliści",
  },
  "outcome.third": "Trzecie miejsce",
  "outcome.called.title": "Ilu to przewidziało",
  "outcome.called.winner": "Trafiony mistrz",
  "outcome.called.finalists": "Obaj finaliści",
  "outcome.called.semifinalists": "Komplet półfinalistów",
  "outcome.favourite": "Faworyt społeczności",
  // Dopisek przy faworycie, nie osobne zdanie - doklejany po nazwie
  // i procencie, wiec dziala bez odmiany. Zmierzone: Krakow trafil
  // (Vitality 80%), Cologne i Budapeszt nie (Spirit 42%, Furia 57%).
  "outcome.favourite.hit": "i tak było",
  "outcome.favourite.miss": "a wygrał kto inny",
  "outcome.note": {
    one: "Podstawą jest {count} typ na playoffy oddany w tym turnieju. Kto nie typował playoffów, nie liczy się w tych procentach — także wtedy, gdy obstawiał mecze.",
    few: "Podstawą są {count} typy na playoffy oddane w tym turnieju. Kto nie typował playoffów, nie liczy się w tych procentach — także wtedy, gdy obstawiał mecze.",
    many: "Podstawą jest {count} typów na playoffy oddanych w tym turnieju. Kto nie typował playoffów, nie liczy się w tych procentach — także wtedy, gdy obstawiał mecze.",
  },

  // --- Typy na fazy Swiss --------------------------------------------------
  // Typy na fazy Swiss zestawione z tym, co sie stalo.
  //
  // teamStats.js mowi wprost, ze liczy WYLACZNIE mecze, bo typy na awans
  // leza w bazie jako listy tekstowe i sa "osobna robota". To jest ta
  // robota: 2 074 wiersze faz daja po rozbiciu 18 803 oceny druzyn,
  // wobec 10 328 typow meczowych.
  //
  // StarLadder Budapest 2025 nie ma ani jednego meczu, wiec bez tej
  // strony nie istnieje w zadnej statystyce druzyn - a ma 837 typow.
  "swissPicks.kicker": "Na co stawiała społeczność",
  "swissPicks.title": "Typy na fazy",
  "swissPicks.intro": "Statystyki drużyn w tym serwisie liczą wyłącznie mecze. To jest druga połowa tego, co społeczność o drużynach sądzi — typy na 3-0, na 0-3 i na awans, zestawione z tym, co naprawdę się stało.",
  "swissPicks.loading": "Wczytywanie typów na fazy...",
  "swissPicks.errorText": "Nie udało się wczytać typów na fazy.",
  "swissPicks.back": "Wróć do turnieju",
  "swissPicks.link": "Typy na fazy Swiss",
  "swissPicks.group.threeZero": "Kto pójdzie 3-0",
  "swissPicks.group.zeroThree": "Kto odpadnie 0-3",
  "swissPicks.group.advancing": "Kto awansuje",
  "swissPicks.total": {
    one: "{count} typujący",
    few: "{count} typujących",
    many: "{count} typujących",
  },
  "swissPicks.correct": "tak było",
  // Najmocniej obstawiona druzyna, ktora NIE byla poprawna odpowiedzia.
  // Zmierzone: GamerLegion 84% na 3-0, THUNDER dOWNUNDER 76% na 0-3,
  // B8 71% na awans - zadna nie wyszla.
  "swissPicks.overrated": "Pewniak, który nie wyszedł",
  // Druga polowa tej historii: poprawne odpowiedzi, ktorych tlum nie
  // widzial. Lynn Vision Gaming 1% na 0-3, FlyQuest 1% na 3-0,
  // SINNERS 2% na 0-3 - wszystkie trzy trafione.
  "swissPicks.missed": {
    one: "{count} przeoczona odpowiedź",
    few: "{count} przeoczone odpowiedzi",
    many: "{count} przeoczonych odpowiedzi",
  },
  "swissPicks.pending": "Ten etap nie ma jeszcze wpisanego wyniku, więc widać sam podział głosów.",
  "swissPicks.note": {
    one: "Za przeoczoną uznana jest poprawna odpowiedź, którą wskazało mniej niż {count}% typujących. W zestawieniu stoi czołówka każdej grupy oraz KAŻDA poprawna odpowiedź, także ta, która wypadła poza czołówkę — bo to o niej jest ta strona.",
    few: "Za przeoczoną uznana jest poprawna odpowiedź, którą wskazało mniej niż {count}% typujących. W zestawieniu stoi czołówka każdej grupy oraz KAŻDA poprawna odpowiedź, także ta, która wypadła poza czołówkę — bo to o niej jest ta strona.",
    many: "Za przeoczoną uznana jest poprawna odpowiedź, którą wskazało mniej niż {count}% typujących. W zestawieniu stoi czołówka każdej grupy oraz KAŻDA poprawna odpowiedź, także ta, która wypadła poza czołówkę — bo to o niej jest ta strona.",
  },
  "swissPicks.empty.title": "Ten turniej nie miał faz Swiss",
  "swissPicks.empty.text": "Nie każdy format ma fazę Swiss — bywa play-in albo drabinka podwójnej eliminacji. Ta strona pojawia się tylko tam, gdzie były typy na etapy Swiss.",

  // --- Odnosniki do wyniku turnieju i rywali -------------------------------
  // Lista turniejow pokazywala same nazwy w kafelkach, wiec zakonczony
  // turniej nie mowil o sobie nic. Mistrz z procentem trafien robi
  // z listy cos, co da sie czytac - i sam prowadzi na strone turnieju.
  //
  // Etykieta obok nazwy, nigdy zdanie z nazwa w srodku: nazwy druzyn to
  // wolny tekst z bazy i nie da sie ich odmienic.
  "events.outcome.champion": "Mistrz",
  "events.outcome.called": "trafiło {percent}%",
  // Sekcja rywali siedzi na profilu gracza, czyli dwa klikniecia od
  // rankingu - i nic w rankingu nie mowilo, ze cos takiego istnieje.
  // Odnosnik pokazuje sie tylko zalogowanemu, bo tylko wtedy wiadomo,
  // czyich rywali pokazac.
  "leaderboard.myRivals": "Moi rywale",

  // --- Strona serwera ------------------------------------------------------
  // Strona pojedynczej spolecznosci.
  //
  // Zmierzone: serwis obsluguje DWIE spolecznosci z turniejami, nie jedna.
  // 848 graczy wylacznie na jednej, 221 wylacznie na drugiej, 41 w obu -
  // a cala strona mieszala ich turnieje w jednej liscie.
  "server.kicker": "Społeczność",
  "server.intro": "Turnieje tej społeczności i jej własna czołówka. Serwis obsługuje kilka serwerów Discorda naraz — tutaj są wyłącznie dane tego jednego.",
  "server.loading": "Wczytywanie serwera...",
  "server.errorText": "Nie udało się wczytać tego serwera.",
  "server.back": "Wróć na stronę główną",
  "server.stats.events": "Turnieje",
  "server.stats.participants": "Typujący",
  "server.stats.predictions": "Oddane typy",
  "server.top.kicker": "Najlepsi w tej społeczności",
  "server.top.title": "Czołówka serwera",
  "server.top.intro": "O kolejności decyduje średnie miejsce w stawce, a nie suma punktów — turnieje bywają różnej wielkości i punkty z nich są nieporównywalne. MNIEJ znaczy lepiej.",
  // Prog dopasowany do serwera, nie sztywne dwa starty.
  //
  // Klasyfikacja wszech czasow wymaga dwoch startow i slusznie. Ale serwer
  // z jednym turniejem nie ma nikogo z dwoma - zmierzone, 221 graczy nie
  // moglo tam wejsc i nie zalezalo to od nich, tylko od tego, ile turniejow
  // zrobil ich serwer.
  "server.top.note": {
    one: "W czołówce są gracze z co najmniej {count} startem w tej społeczności. Próg jest niższy niż w klasyfikacji wszech czasów, bo serwer, który rozegrał jeden turniej, nie ma jeszcze nikogo z dwoma startami.",
    few: "W czołówce są gracze z co najmniej {count} startami w tej społeczności. Próg jest niższy niż w klasyfikacji wszech czasów, bo serwer, który rozegrał jeden turniej, nie ma jeszcze nikogo z dwoma startami.",
    many: "W czołówce są gracze z co najmniej {count} startami w tej społeczności. Próg jest niższy niż w klasyfikacji wszech czasów, bo serwer, który rozegrał jeden turniej, nie ma jeszcze nikogo z dwoma startami.",
  },
  "server.events.title": "Turnieje tej społeczności",
  "server.empty.title": "Ten serwer nie rozegrał jeszcze turnieju",
  "server.empty.text": "Bot jest tu obecny, ale nikt jeszcze nie otworzył typowania. Strona zapełni się przy pierwszym turnieju.",
  "home.servers.view": "Zobacz serwer",

  // --- Termin zamkniecia typowania -----------------------------------------
  // Strona pozwalala typowac i nigdzie nie pisala, do kiedy.
  //
  // Bot wysyla na Discorda <t:unix:F> i <t:unix:R>, czyli date i zywy
  // odliczacz - ale to jest wiadomosc na kanale, ktory mozna wyciszyc,
  // a typ klika sie na stronie. Termin lezal w active_panels.deadline
  // i byl nawet odczytywany przez bramke, ktora brala z niego samo
  // "czy minal" i wyrzucala wartosc.
  //
  // Data jest formatowana w strefie PRZEGLADARKI wraz z nazwa strefy,
  // bo terminy zapisuje sie w Europe/Warsaw, a serwis ma pieciu jezykow
  // i graczy w roznych strefach.
  "deadline.closesAt": "Typowanie zamyka się {date}",
  "deadline.passedAt": "Termin minął {date}",

  // --- Typy na fazy na stronie druzyny -------------------------------------
  // teamStats.js mowi wprost, ze liczy WYLACZNIE mecze. To jest druga
  // polowa - ta sama wiedza zebrana wokol druzyny.
  //
  // Zmierzone: GamerLegion typowana na awans 484 razy, trafnie 11%;
  // PARIVISION 347 razy, trafnie 87%; Imperial skazywana na 0-3 285 razy
  // i ANI RAZU sluszne, a na awans 76 razy przy 95% trafnosci.
  "team.phase.kicker": "Poza meczami",
  "team.phase.title": "Typy na fazy",
  "team.phase.intro": "Statystyki wyżej liczą wyłącznie mecze. Tu jest to, co społeczność o tej drużynie orzekła w fazach turnieju — i jak często miała rację.",
  "team.phase.advance": "Typowana na awans",
  "team.phase.threeZero": "Typowana na 3-0",
  "team.phase.zeroThree": "Skazywana na 0-3",
  "team.phase.hit": "trafnie {percent}%",
  "team.phase.picks": {
    one: "{count} raz",
    few: "{count} razy",
    many: "{count} razy",
  },
  "team.phase.unsettled": "etap bez wyniku",
  "teams.noMatches": "Tylko typy na fazy",
  // Siedem druzyn gralo wylacznie w StarLadder Budapest 2025, ktory nie
  // ma w bazie ani jednego meczu - do tej pory nie istnialy na stronie
  // wcale, mimo setek ocen.
  "team.phaseOnly.title": "Ta drużyna nie rozegrała u nas meczu",
  "team.phaseOnly.text": "Grała w turnieju, z którego w bazie nie ma ani jednego meczu — zostały same typy na fazy. Dlatego nie ma tu statystyk meczowych ani historii spotkań.",

  // --- Profil gracza - punkty z faz ----------------------------------------
  // Dymek nad punktem wykresu. Stala tu polska sklejka na sztywno,
  // wiec „Mecz 3" pokazywalo sie tak samo w pieciu jezykach.
  "chart.point.match": "Mecz {n}",
  // Os moze stac na etapach zamiast na meczach - w turnieju bez ani
  // jednego meczu w bazie „Mecz 3" byloby zwyczajnie nieprawda.
  "chart.point.phase": "Etap {n}",
  "chart.tooltip": "{name}: {points} pkt, razem {total}",
  "chart.seriesPhase": {
    one: "{name}: {points} punktów po {count} etapie",
    few: "{name}: {points} punktów po {count} etapach",
    many: "{name}: {points} punktów po {count} etapach",
  },
  // Klasyfikacja eventu to suma szesciu skladowych, a profil czytal
  // z tego wylacznie match_points.
  //
  // Zmierzone: 708 z 1294 wpisow gracz-turniej nie ma ANI JEDNEGO
  // wiersza w match_points. Pierwsze miejsce StarLadder Budapest 2025
  // ma 47 punktow (stage1 +12, stage2 +16, stage3 +12, playoffs +7)
  // i dostawalo siedem kafelkow z zerem.
  "profile.phase.kicker": "Poza meczami",
  "profile.phase.title": "Punkty z faz",
  "profile.phase.intro": "Klasyfikacja turnieju liczy też typy na fazy — awanse, 3-0 i 0-3. Tyle punktów przyniosły.",
  "profile.phase.total": "Z faz łącznie",
  "profile.phase.mvp": "MVP",
  // Budapeszt ma 509 sklasyfikowanych graczy i ZERO meczow w bazie.
  // Kolonia 148 takich graczy na 523, Krakow 51 na 262.
  "profile.noMatches.title": "Ten wynik nie ma w sobie ani jednego meczu",
  "profile.noMatches.text": "Cały wynik pochodzi z typów na fazy. Dlatego nie ma tu skuteczności, serii ani rekordów meczowych — nie ma z czego ich policzyć.",
  "profile.progress.captionPhase": "Najedź na punkt, żeby zobaczyć etap i zdobycz.",

  // --- Przeceniane i niedoceniane druzyny ----------------------------------
  // Strona druzyny podaje „zaufanie" i „wygrywa" obok siebie i nikt
  // ich od siebie nie odejmuje - a to odejmowanie jest cala trescia.
  //
  // Zmierzone: GamerLegion - stawiano 85%, wygrala 40%. NRG odwrotnie:
  // stawiano 14%, wygrala 44%.
  "bias.kicker": "Gdzie się mylimy",
  "bias.title": "Przeceniane i niedoceniane",
  // Prog osmiu meczow nie jest okragla liczba z sufitu. Mediana
  // |roznicy| spada z 30 (5-7 meczow) na 12 (8-11) i 9 (12+) - to szum,
  // ktory znika, a nie wiedza, ktora sie pojawia.
  "bias.intro": "Jak chętnie stawiano na drużynę, a jak często naprawdę wygrywała. Liczone z {count} drużyn, które mają co najmniej {min} rozstrzygniętych meczów — przy mniejszej liczbie różnica jest szumem, nie wiedzą.",
  "bias.overrated": "Stawiano na nie za często",
  "bias.underrated": "Stawiano na nie za rzadko",
  "bias.row": "stawiano {trust}%, wygrała {win}%",
  "bias.sample": {
    one: "{count} mecz",
    few: "{count} mecze",
    many: "{count} meczów",
  },
  "bias.empty": "Na razie żadna drużyna nie odstaje na tyle, żeby to nazwać pomyłką ogółu.",

  // --- Punktacja - regulaminy juz nieobowiazujace --------------------------
  // Strona pokazywala JEDNA tabele i przypis o zmianie zasad
  // punktowania MAP. Stawka za SERIE zmienila sie mocniej i nie bylo
  // o niej ani slowa - a strona twierdzila wprost, ze „dokladny wynik
  // serii nie daje nic ponad to".
  //
  // Zmierzone: w IEM Cologne Major 2026 trafiony zwyciezca z dokladnym
  // wynikiem dawal 4 pkt, sam zwyciezca 1 pkt. Kolonia trzyma 12 812
  // punktow za serie; wedlug dzisiejszych stawek byloby 7 988.
  "scoringHistory.title": "Co obowiązywało wcześniej",
  "scoringHistory.lead": "Zarchiwizowany turniej zachowuje punkty z chwili rozliczenia — nie przeliczamy go, bo przeliczenie przepisałoby ranking, który gracze widzieli jako ostateczny. Tabela wyżej opisuje więc tylko część turniejów.",
  "scoringHistory.applied": "Obowiązywało w: {events}",
  "scoringHistory.was": "wtedy",
  "scoringHistory.now": "dziś",
  "scoringHistory.cologne.seriesWinnerOnly": "sam trafiony zwycięzca, bez dokładnego wyniku",
  // Uczciwosc wobec czytajacego: tych stawek nie ma w zadnym commicie
  // ani wpisie. Sa wyprowadzone z bazy, wiec strona ma to powiedziec.
  "scoringHistory.cologne.reconstructed": "Te stawki są odtworzone z naliczonych punktów, a nie spisane z ówczesnego regulaminu — takiego zapisu nie ma. Zgadzają się co do punktu na 6378 z 6424 typów na mecze i 6224 z 6274 typów na mapy; pozostałe to wiersze przeliczone później już nową regułą.",
  "scoringHistory.doubleElimEqualFinals.note": "Oba finały drabinki były wtedy warte po tyle samo, choć finalistów dolnej drabinki trafiano kilkakrotnie rzadziej. To jedyny turniej, w którym ta faza w ogóle się rozliczyła — 67 typujących i 157 punktów, przy najlepszym wyniku 5 na 8.",
  "scoringHistory.beforeBonuses.note": "Te trzy nagrody dodano już po rozliczeniu tych turniejów, więc nigdy się w nich nie policzyły. Widać to w danych: typ na serię dostawał tam wyłącznie 0 albo 2 punkty — ani razu 3, a tyle daje dziś trafiony zwycięzca z dokładnym wynikiem. Żaden turniej nie został jeszcze rozliczony z tymi bonusami.",

  // --- Ranking - ile typow za wynikiem -------------------------------------
  // Tabela pokazywala, SKAD wziely sie punkty (Swiss 40, Playoffs 8,
  // Mecze 268), ale nie z ILU typow. Te liczby przychodzily w odpowiedzi
  // i byly wyrzucane.
  //
  // Zmierzone w IEM Cologne Major 2026: przy 109 okazjach mediana
  // pokrycia to DWA procent, a 81% z 523 sklasyfikowanych oddalo mniej
  // niz co dziesiaty typ. „Miejsce 200 z 523" czytalo sie wiec jak
  // „za mna 323 rywali".
  //
  // Konkret z tabeli: #38 karwix ma 187 pkt z 99 typow przy 54%,
  // a #39 Feran 181 pkt z 60 typow przy 67%. Szesc punktow roznicy,
  // dwie zupelnie rozne historie - i nic tego nie pokazywalo.
  "leaderboard.picks": "{done} z {all} typów",
  "leaderboard.picksHit": "{done} z {all} typów · {percent}% trafień",
  "leaderboard.phasePicks": {
    one: "{count} typ fazy",
    few: "{count} typy faz",
    many: "{count} typów faz",
  },

  // --- Tlum jako miara odniesienia -----------------------------------------
  // Tlum jako miara odniesienia. Kazda liczba w serwisie jest
  // bezwzgledna - "69% trafien" nie mowi, czy to duzo. Zmierzone:
  // w Kolonii chodzenie za wiekszoscia dalo by SZOSTE miejsce na 410
  // typujacych, w Krakowie dopiero 28. z 252.
  "crowd.kicker": "Poprzeczka",
  "crowd.title": "Tłum kontra ludzie",
  "crowd.intro": "Wyobraź sobie kogoś, kto w każdym meczu typował po prostu to, co większość — bez żadnej własnej myśli. Tyle by trafił i takie miejsce by zajął.",
  "crowd.stat.correct": "Tłum trafił",
  "crowd.stat.place": "Miejsce w skuteczności",
  "crowd.stat.beatenBy": "Tylu ludzi go pobiło",
  "crowd.stat.ofPlayers": "z {count} w stawce",
  "crowd.whoBeat": "Lepsze oko niż cała reszta razem:",
  // To zdanie musi stac na stronie, bo inaczej ktos slusznie zapyta,
  // skad mial wiedziec przed terminem, co wybierze wiekszosc.
  "crowd.disclaimer": "Większość liczy się po fakcie, ze wszystkich oddanych typów — przed terminem nikt nie mógł jej znać. To nie jest strategia, tylko miara tego, czy własny wybór dołożył coś do wyboru grupy.",
  "crowd.player.title": "Ty kontra tłum",
  "crowd.player.intro": "Wszystko wyżej mówi, ile ten gracz trafił. To mówi, czy jego własny osąd dołożył cokolwiek do osądu grupy. Większość liczona bez jego głosu.",
  "crowd.player.gap": "Wobec tłumu",
  "crowd.player.gapHint": "trafień więcej lub mniej na {count} meczów",
  "crowd.player.you": "Ten gracz trafił",
  "crowd.player.crowd": "Tłum trafiłby",
  "crowd.player.ofMatches": "z {count} tych samych meczów",

  // --- Ranking ze skutecznosci ---------------------------------------------
  "leaderboard.order.label": "Jak ułożyć tabelę",
  "leaderboard.order.points": "Punkty",
  "leaderboard.order.accuracy": "Skuteczność",
  "leaderboard.head.accuracy": "Trafienia",
  // Zmierzone w IEM Cologne: mediana typujacego pominela 103 ze 106
  // meczow, a 163 osoby z 409 oddaly dokladnie jeden typ. Suma punktow
  // mierzy wiec w duzej mierze obecnosc - i dlatego ta tabela istnieje.
  "leaderboard.accuracy.intro": "Ci sami ludzie, ułożeni według odsetka trafionych zwycięzców. Punkty rosną z każdym oddanym typem, więc tabela punktowa w dużej mierze mierzy obecność — ta mierzy oko.",
  "leaderboard.accuracy.field": {
    one: "W stawce jest {count} osoba — ta, która wytypowała co najmniej {threshold} z {all} meczów.",
    few: "W stawce są {count} osoby — te, które wytypowały co najmniej {threshold} z {all} meczów.",
    many: "W stawce jest {count} osób — te, które wytypowały co najmniej {threshold} z {all} meczów.",
  },
  "leaderboard.accuracy.outside": "Nie ma Cię w tej tabeli — do progu brakuje typów. Przełącz na punkty, żeby zobaczyć swoje miejsce.",
  "leaderboard.order.earned": "Zarobione",
  "leaderboard.head.earned": "Zarobione",
  "leaderboard.earned.intro": "Ci sami ludzie, ułożeni według trafień na meczach, których pole NIE trafiało. Trafiony zwycięzca to te same punkty, czy wskazało go całe pole, czy garstka — ta tabela liczy tylko to drugie.",
  "leaderboard.earned.field": {
    one: "W tabeli stoi {count} osoba z co najmniej jednym zarobionym trafieniem. Meczów oczywistych: {obvious} ze {all}.",
    few: "W tabeli stoją {count} osoby z co najmniej jednym zarobionym trafieniem. Meczów oczywistych: {obvious} ze {all}.",
    many: "W tabeli stoi {count} osób z co najmniej jednym zarobionym trafieniem. Meczów oczywistych: {obvious} ze {all}.",
  },
  "leaderboard.earned.afterwards": "Mecz jest oczywisty DOPIERO PO FAKCIE — zgodę pola liczymy ze wszystkich oddanych typów, a przed terminem nikt jej nie znał.",
  "leaderboard.earned.outside": "Nie ma Cię w tej tabeli — nie masz jeszcze ani jednego zarobionego trafienia. Przełącz na punkty, żeby zobaczyć swoje miejsce.",
  "leaderboard.pointsRank": "punktowo #{rank}",
  // Stalo tu wczesniej „#6 z 410” - miejsce w liczbie TRAFIEN
  // wsrod wszystkich, ktorzy oddali choc jeden typ. Prawdziwe i mylace
  // naraz: tlum typuje kazdy mecz, wiec duza czesc tej przewagi to byla
  // sama obecnosc.
  "crowd.field": "Stawką są ci, którzy wytypowali co najmniej {threshold} z {all} meczów. Tłum typował każdy, więc porównanie z kimś, kto oddał jeden typ, nie byłoby porównaniem.",

  // --- Decyzje, ktore zrobily roznice --------------------------------------
  "decisions.title": "Mecze, które zrobiły różnicę",
  "decisions.intro": "Liczba wyżej jest sumą. Bierze się z kilku decyzji, nie ze wszystkich meczów — w większości typów ten gracz szedł tam, gdzie reszta, i dostawał to samo co reszta.",
  "decisions.best": "Miał rację będąc niemal sam",
  // NIE „pomylil sie, choc wiekszosc wiedziala” - ta definicja
  // daje wszystkim TE SAME trzy mecze (w Kolonii: Vitality-9z,
  // MIBR-THUNDER, B8-M80), czyli strone Niespodzianki powtorzona
  // na profilu. Fakt o czlowieku zaczyna sie tam, gdzie czlowiek
  // odszedl od reszty.
  "decisions.worst": "Był sam i się mylił",
  "decisions.pick": "postawił na {team}",
  "decisions.support": "razem z nim {percent}% z {count}",
  // Osobny napis na zero procent. „razem z nim 0% z 53” brzmi jak
  // usterka zaokraglenia, a to jest najmocniejszy wynik w tej
  // sekcji: karwix przy Spirit - MIBR byl jedyna osoba na 53.
  "decisions.alone": "nikt więcej z {count}",
  "decisions.note": "Poparcie liczone bez własnego głosu i tylko w meczach, które wytypowało co najmniej {count} innych osób — przy trzech typujących „byłem sam” nic nie znaczy.",

  // --- Pewnosc typu: 2:0 kontra 2:1 ----------------------------------------
  "confidence.kicker": "Pewność",
  "confidence.title": "Kiedy był pewien",
  // Zmierzone na wszystkich turniejach: typy 2:0 trafiaja zwyciezce
  // w 67.2% (3450 typow), typy 2:1 w 52.3% (3509). Kolumna, ktora nie
  // daje ani jednego punktu, niesie najmocniejszy sygnal w tabeli.
  "confidence.intro": "Wynik serii nie daje w tym turnieju ani jednego punktu — liczy się tylko zwycięzca. A jednak coś mówi: „2:0” to typ pewny, „2:1” to typ z wahaniem. Tak te dwa wychodzą u tego gracza.",
  "confidence.sure": "Typował 2:0",
  "confidence.close": "Typował 2:1",
  "confidence.gap": "Różnica",
  "confidence.ofPicks": {
    one: "trafiony zwycięzca w {count} takim typie",
    few: "trafiony zwycięzca w {count} takich typach",
    many: "trafiony zwycięzca w {count} takich typach",
  },
  "confidence.gapHint": "punktów procentowych na korzyść pewnych typów",
  "confidence.inverted": "U tego gracza pewność działa na odwrót: typy z wahaniem wychodzą mu lepiej niż te, przy których był przekonany. W całej bazie ma tak czternaście osób na sto dwie.",
  // TO JEST ZASTRZEZENIE, KTORE MUSI STAC NA EKRANIE. Bez niego
  // sekcja czyta sie jak „badz pewny siebie, a bedziesz trafial”,
  // czyli jak przyczynowosc, ktorej w tych danych nie ma.
  "confidence.note": "To nie znaczy, że pewność siebie pomaga trafiać. „2:1” wpisuje się w meczach, które naprawdę są wyrównane, więc niższa skuteczność jest po części własnością meczu, nie człowieka. Znaczy tyle, że ta samoocena okazuje się trafna. Liczone z meczów BO3, od {count} typów każdego rodzaju.",

  // --- Cena nieobecnosci: mecze bez typu -----------------------------------
  "absence.kicker": "Co przeszło obok",
  "absence.title": "Mecze bez typu",
  // Zmierzone w IEM Cologne: mediana typujacego pominela 103 ze 106
  // meczow, komplet wytypowaly CZTERY osoby, a lacznie pominiec bylo
  // 36 930. Rekordzista zyskalby +142 pkt i skoczyl o 47 miejsc.
  "absence.intro": "Cały serwis liczy to, co ktoś wytypował. To jest druga strona: mecze, które rozstrzygnęły się bez jego typu. Na każdym z nich stawiamy to, co postawiła większość — najprostszy możliwy zastępnik decyzji.",
  "absence.skipped": "Bez typu",
  "absence.ofSettled": "z {count} rozstrzygniętych",
  "absence.points": "Leżało tam",
  "absence.pointsHint": "punktów, gdyby na każdym pójść za większością",
  "absence.coverage": "Pokrycie turnieju",
  "absence.coverageHint": "meczów z własnym typem",
  "absence.crowdHit": {
    one: "większość trafiła {count} z nich",
    few: "większość trafiła {count} z nich",
    many: "większość trafiła {count} z nich",
  },
  // TO ZASTRZEZENIE MUSI STAC NA EKRANIE. Bez niego liczba czyta sie
  // jak krzywda - a wiekszosci nie dalo sie znac przed terminem, wiec
  // nie byla to strategia, ktora ktokolwiek mogl zastosowac. To samo
  // zdanie stoi pod sekcja tlumu.
  "absence.note": "To nie jest punktacja alternatywna ani „tyle mu się należało”. Większość liczy się po fakcie, ze wszystkich oddanych typów — przed terminem nikt jej nie znał. To wycena tego, ile turnieju przeszło obok, w jedynej walucie, jaką ten serwis ma.",

  // --- Trudnosc trafien: oczywiste kontra zarobione ------------------------
  "difficulty.kicker": "Czy trzeba było mieć rację",
  "difficulty.title": "Trafienia oczywiste i zarobione",
  // Zmierzone: 53 ze 155 meczow w bazie (34%) trafilo ponad 85% pola,
  // dwadziescia trzy z nich ponad 95%. W Kolonii dwa mecze trafili
  // WSZYSCY - Vitality-MOUZ i G2-Monte.
  "difficulty.intro": {
    one: "Trafiony zwycięzca to tyle samo punktów, czy wskazało go całe pole, czy garstka. W tym turnieju {count} z {matches} rozstrzygniętych meczów trafiło co najmniej {threshold}% typujących — tam punkt brał każdy, kto w ogóle oddał typ.",
    few: "Trafiony zwycięzca to tyle samo punktów, czy wskazało go całe pole, czy garstka. W tym turnieju {count} z {matches} rozstrzygniętych meczów trafiło co najmniej {threshold}% typujących — tam punkt brał każdy, kto w ogóle oddał typ.",
    many: "Trafiony zwycięzca to tyle samo punktów, czy wskazało go całe pole, czy garstka. W tym turnieju {count} z {matches} rozstrzygniętych meczów trafiło co najmniej {threshold}% typujących — tam punkt brał każdy, kto w ogóle oddał typ.",
  },
  "difficulty.obvious": "Oczywiste",
  "difficulty.ofHits": {
    one: "z {count} trafionego zwycięzcy",
    few: "z {count} trafionych zwycięzców",
    many: "z {count} trafionych zwycięzców",
  },
  "difficulty.earned": "Zarobione",
  "difficulty.earnedHint": {
    one: "{count} pkt spoza meczów, które trafili prawie wszyscy",
    few: "{count} pkt spoza meczów, które trafili prawie wszyscy",
    many: "{count} pkt spoza meczów, które trafili prawie wszyscy",
  },
  // Bez progu uczestnictwa, bo to LICZBA, a nie odsetek: kto oddal piec
  // typow, ma najwyzej piec zarobionych trafien i sam nie wejdzie wysoko.
  "difficulty.rank": "Miejsce wg zarobionych",
  "difficulty.rankHint": {
    one: "z {count} osoby, która typowała mecze",
    few: "z {count} osób, które typowały mecze",
    many: "z {count} osób, które typowały mecze",
  },
  "difficulty.compare": "Mecze oczywiste to {mine}% jego trafień. U całego pola {field}%.",
  // TO ZASTRZEZENIE MUSI STAC NA EKRANIE. Bez niego sekcja czyta sie
  // jak druga punktacja, ktora odbiera komus punkty. To samo zdanie
  // stoi pod tlumem i pod nieobecnoscia.
  "difficulty.note": "„Oczywisty” jest oczywisty dopiero po fakcie: zgodę pola liczymy ze wszystkich oddanych typów, a przed terminem nikt jej nie znał. To nie jest druga punktacja — punkty w rankingu są za każdy z tych meczów takie same.",
};

export default pl;
