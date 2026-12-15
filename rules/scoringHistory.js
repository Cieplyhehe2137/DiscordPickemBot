// Regulaminy, które JUŻ NIE OBOWIĄZUJĄ.
//
// rules/scoring.js jest jedynym źródłem stawek NA DZIŚ i tak ma zostać. Ten
// plik odpowiada na inne pytanie: czym liczono turniej, który jest już
// zamknięty. Zarchiwizowanego turnieju nie przeliczamy - przeliczenie
// przepisałoby ranking, który ludzie widzieli jako ostateczny - więc punkty
// w bazie zostają takie, jakimi je naliczono.
//
// PO CO TO ISTNIEJE. Strona „Punktacja" pokazywała jedną tabelę i jeden
// przypis o zmianie zasad punktowania MAP. Zmiana stawek za SERIĘ była
// większa i nie było o niej ani słowa - a strona twierdziła wprost, że
// „dokładny wynik serii nie daje nic ponad to". W IEM Cologne Major 2026
// dawał czterokrotność.
//
// STAWKI SĄ ZREKONSTRUOWANE Z DANYCH, nie znalezione w historii zmian.
// Nie ma po nich commita ani wpisu - są wyprowadzone z tego, co naliczono
// w bazie, przez porównanie każdego typu z przyznanym punktem. To jest
// mocna rekonstrukcja, ale rekonstrukcja:
//
//   serie   zgadza się co do punktu na 6378 z 6424 typów  (99,3%)
//   mapy    zgadza się na 6224 z 6274 par gracz-mecz      (99,2%)
//
// Odstępstwa to wiersze przeliczone później już nową regułą - wszystkie 46
// wyjątków przy seriach ma dokładnie 2 punkty, czyli dzisiejszą stawkę.
//
// Dlatego tu, a nie w komponencie strony: ten sam komplet stawek stał już
// kiedyś w dwóch miejscach naraz i rozjechał się cicho (patrz nagłówek
// rules/scoring.js). Historia ma leżeć tam, gdzie teraźniejszość.

// Kolejność: od NAJNOWSZEGO regulaminu do najstarszego. Czytający zaczyna od
// tego, co obowiązywało ostatnio, bo to jego turniej jest najświeższy.
module.exports = [
  {
    id: "doubleelim-rowne-finaly",

    // Oba finały drabinki podwójnej eliminacji były warte po 1 pkt. Dziś
    // finał DOLNEJ daje 2 pkt, bo wskazanie go wymaga typu złożonego:
    // drużyna musi najpierw przegrać, a potem odbić się dolną drabinką.
    //
    // To nie jest rekonstrukcja - przełącznik stoi w kodzie
    // (OSTATNI_TURNIEJ_STARYCH_ZASAD w rules/scoring.js, wartość 102).
    //
    // NA LIŚCIE STOI SAM KRAKÓW, choć stare zasady obejmują pięć turniejów.
    // Reszta nie miała fazy double elimination w ogóle: zmierzone na
    // produkcji, tylko odczyt - doubleelim_predictions, doubleelim_scores
    // i doubleelim_results mają wiersze wyłącznie dla turnieju o id 88.
    // Wpisanie tu turnieju bez tej fazy mówiłoby o stawce, która nigdy
    // nie naliczyła tam ani jednego punktu.
    //
    // CO DOKŁADNIE WYSZŁO W KRAKOWIE przy obu finałach po 1 pkt: 67 osób,
    // 157 pkt, najlepszy wynik 5 z 8. Trafienia wg slotu - Upper Final A
    // 29%, Lower Final A 6%, Upper Final B 45%, Lower Final B 37%. To te
    // 6% są powodem zmiany.
    events: [{ slug: "iem-krakow-2026", name: "IEM Kraków 2026" }],

    noteKey: "scoringHistory.doubleElimEqualFinals.note",

    // UPPER_FINAL nie ma na liście, bo się nie zmienił - i tak było, i jest
    // 1 pkt. Przypis mówi wprost, że obie stawki były wtedy równe, więc
    // wiersz powtarzający dzisiejszą liczbę niczego by nie dodał.
    changes: [{ path: "DOUBLE_ELIM.LOWER_FINAL", was: 1 }],
  },

  {
    id: "przed-bonusami",

    // Trzy nagrody dodane po tych turniejach: punkt za dokładny wynik serii
    // ponad trafionego zwycięzcę, punkt za samego zwycięzcę mapy i dwa punkty
    // za trafioną KOLEJNOŚĆ wyników map.
    //
    // To nie jest rekonstrukcja - przełącznik stoi w kodzie i działa do dziś:
    // OSTATNI_TURNIEJ_STARYCH_ZASAD w rules/scoring.js ma wartość 102, czyli
    // id PGL Major Singapore. Turniej o id nie większym liczy się bez bonusów.
    //
    // POTWIERDZONE W DANYCH: w tych trzech turniejach typ na serię dostawał
    // wyłącznie 0 albo 2 punkty - ani razu 3, a tyle daje dziś trafiony
    // zwycięzca z dokładnym wynikiem. Zmierzone na produkcji, tylko odczyt:
    //
    //   iem-krakow-2026            0 pkt x1790, 2 pkt x2114
    //   epl-season24               0 pkt x154,  2 pkt x304
    //   pgl-major-singapore-2026   0 pkt x2154, 2 pkt x3077
    //
    // Budapesztu NIE MA na liście, choć jest starszy: tam nikt nie typował
    // meczów, więc nie ma ani jednego wiersza w match_points i żadna z tych
    // stawek nigdy się tam nie policzyła.
    //
    // Żaden turniej nie ma dziś id większego niż 102, więc te trzy bonusy
    // nie rozliczyły jeszcze ŻADNEGO turnieju - tabela na stronie opisuje
    // zasady, które dopiero czekają na pierwszy start.
    events: [
      { slug: "pgl-major-singapore-2026", name: "PGL Major Singapore 2026" },
      { slug: "epl-season24", name: "ESL Pro League Season 24" },
      { slug: "iem-krakow-2026", name: "IEM Kraków 2026" },
    ],

    noteKey: "scoringHistory.beforeBonuses.note",

    changes: [
      { path: "MATCH.EXACT_SERIES", was: 0 },
      { path: "MAP.WINNER", was: 0 },
      { path: "MAP.ORDER", was: 0 },
    ],
  },

  {
    id: "cologne-2026",

    // Turnieje rozliczone tym regulaminem.
    //
    // Slug prowadzi na stronę turnieju, nazwa stoi w zdaniu. Nazwa jest
    // TUTAJ, a nie dociagana z bazy, i to jest świadome: turniej z tej
    // listy jest zamknięty, więc jego nazwa już się nie zmieni, a pytanie
    // o nią kosztowałoby podróż do bazy na trasie, która dziś w ogóle
    // jej nie dotyka.
    events: [
      { slug: "iem-cologne-major-2026", name: "IEM Cologne Major 2026" },
    ],

    // Przypis jest WŁASNOŚCIĄ REGULAMINU, nie całej sekcji. Zdanie o tym, że
    // stawki są odtworzone z naliczonych punktów, dotyczy wyłącznie Cologne -
    // stało pod każdym wpisem i przy drugim regulaminie mówiłoby nieprawdę,
    // bo tamten ma przełącznik w kodzie, a nie rekonstrukcję z danych.
    noteKey: "scoringHistory.cologne.reconstructed",

    // Czym RÓŻNIŁ SIĘ od dzisiejszego. Tylko różnice - powtarzanie stawek,
    // które się nie zmieniły, kazałoby utrzymywać drugą pełną kopię tabeli
    // i to ona rozjechałaby się jako pierwsza.
    //
    // Kolejność ścieżek jest ta sama, co w web/src/lib/scoring.js, żeby
    // różnice dało się czytać obok bieżącej tabeli.
    changes: [
      {
        path: "MATCH.WINNER",

        // 4 pkt za trafionego zwycięzcę Z DOKŁADNYM wynikiem serii,
        // 1 pkt za samego zwycięzcę. Dzisiejsze 2 pkt nie zależy od wyniku.
        was: 4,
        alsoKey: "scoringHistory.cologne.seriesWinnerOnly",
        alsoValue: 1,
      },

      {
        path: "MAP.EXACT",

        // Mapa dawała punkty WYŁĄCZNIE za dokładny wynik. Odchylenie o rundę
        // czy dwie nie dawało nic, więc DIFF_1 i DIFF_2 jeszcze nie istniały.
        was: 3,
      },

      { path: "MAP.DIFF_1", was: 0 },
      { path: "MAP.DIFF_2", was: 0 },
    ],
  },
];
