// Jedyne źródło stałych punktowych.
//
// Do tej pory tylko MATCH i MAP były stąd faktycznie czytane (przez
// utils/matchScoring.js). Wartości dla SWISS, PLAYOFFS, MVP, DOUBLE_ELIM
// i PLAY_IN były wpisane na sztywno w handlers/matches/calculateScores.js,
// i to INNE liczby niż tutaj: Swiss punktował 4/4/2 zamiast 3/3/1,
// a Playoffs 1/2/3/2 zamiast 2/3/5/2. Ten plik pokazywał więc regulamin,
// którego bot nie stosował.
//
// Poniższe wartości to te, które obowiązują naprawdę - calculateScores
// czyta je teraz stąd, więc jedna zmiana wystarcza i nie da się już
// rozjechać obu miejsc.
// OD KTÓREGO TURNIEJU OBOWIĄZUJĄ NOWE BONUSY.
//
// Zmiana zasad w trakcie turnieju przepisałaby punkty za mecze już
// rozegrane - ludzie zobaczyliby inne liczby niż wczoraj. Dlatego bonusy
// liczą się wyłącznie turniejom o id WIĘKSZYM niż poniższy.
//
// 102 to PGL Major Singapore 2026, czyli ten, który trwał w chwili zmiany.
// Kolejny założony turniej dostanie wyższe id i nowe zasady automatycznie,
// bez migracji i bez niczyjej pamięci o przestawieniu przełącznika.
//
// Id eventów rosną wspólnie dla wszystkich serwerów (jedna baza), więc
// próg działa tak samo dla każdej społeczności.
const OSTATNI_TURNIEJ_STARYCH_ZASAD = 102;

const STAWKI = {
  MATCH: {
    WINNER: 2,

    // Dokładny wynik serii (np. 2:1), PONAD punkt za zwycięzcę.
    //
    // TYLKO BO3 I BO5. W BO1 wynik wynika z samego zwycięzcy - jeśli
    // trafisz, 1:0 masz za darmo. Zmierzone na Singapurze: w BO1 trafiony
    // zwycięzca oznaczał trafiony wynik w 1377 na 1377 przypadków, czyli
    // 100%. Bonus w BO1 byłby więc podwyżką stawki za zwycięzcę, a nie
    // nagrodą za trudniejszy typ. W BO3 to 51% - tam różnicuje naprawdę.
    EXACT_SERIES: 1,
  },

  MAP: {
    EXACT: 3,
    DIFF_1: 2,
    DIFF_2: 1,
    MISS: 0,

    // Trafiony ZWYCIĘZCA mapy, niezależnie od wyniku rund.
    //
    // Łata dziurę: do tej pory mapa punktowała wyłącznie za bliskość
    // wyniku rund, więc trafiony zwycięzca z odchyłką 3+ dawał zero.
    // Zmierzone: na Singapurze 1870 z 3309 trafionych map (57%) nie dało
    // ani jednego punktu, na ESL 267 z 536 (50%). Ten punkt dolicza się
    // DO drabinki za rundy, więc mapa trafiona co do rundy daje 1+3.
    WINNER: 1,

    // Cała kolejność map trafiona - każdy zwycięzca mapy się zgadza.
    // To jest ta propozycja wprost: "Navi-Furia-Navi".
    //
    // Liczone raz na mecz, nie na mapę. W BO1 nie ma sensu (jedna mapa
    // to ta sama informacja co zwycięzca serii), więc tam się nie nalicza.
    ORDER: 2,
  },

  SWISS: {
    PICK_3_0: 4,
    PICK_0_3: 4,
    ADVANCING: 2,
  },

  PLAYOFFS: {
    SEMIFINALIST: 1,
    FINALIST: 2,
    WINNER: 3,
    THIRD_PLACE: 2,
  },

  MVP: {
    CORRECT: 5,
  },

  DOUBLE_ELIM: {
    // Finał GÓRNEJ drabinki: drużyna, która wygra dwa mecze z rzędu.
    UPPER_FINAL: 1,

    // Finał DOLNEJ drabinki wart WIĘCEJ, bo to typ złożony: trzeba wskazać
    // drużynę, która najpierw przegra, a potem odbije się dolną drabinką.
    //
    // ZMIERZONE NA IEM KRAKÓW 2026 (jedyny turniej, w którym ta faza się
    // rozliczyła - 67 typujących, tylko odczyt). Trafienia wg slotu, przy
    // 134 szansach na slot:
    //
    //   Upper Final A   29%        Lower Final A    6%
    //   Upper Final B   45%        Lower Final B   37%
    //
    // Lower Final A trafiono 8 razy na 134. Dlaczego akurat on: 56 z 67 osób
    // (84%) wstawiło FURIĘ do górnego finału, a FURIA przegrała otwarcie
    // 0:2 z FUT Esports i doszła do finału DOLNEJ drabinki. Slot, który to
    // wyłapywał, płacił dokładnie tyle samo, co slot trafiany przez połowę
    // stawki.
    //
    // DLACZEGO NIE JEDNOLITA PODWYŻKA. Pomnożenie obu stawek przez tę samą
    // liczbę jest czystym przeskalowaniem: korelacja rang z dotychczasową
    // kolejnością wynosi 1,000, żadna z 67 osób nie zmienia pozycji, a
    // rozrzut względny (odchylenie / średnia) zostaje co do trzeciego
    // miejsca po przecinku - 0,433. Rośnie tylko waga fazy w turnieju.
    //
    // 1/2 przestawia 42 z 67 osób i podnosi rozrzut względny z 0,433 na
    // 0,468, a sumę fazy ze 157 na 215 pkt (2,0% -> 2,7% punktów turnieju).
    // Wyżej nie, celowo: typ fazowy pokrywa się z punktami tej samej osoby
    // za pojedyncze mecze tej samej fazy tylko w 0,32 (korelacja rang, 79
    // osób), więc dokładanie mu wagi robi turniej mniej sprawiedliwym, nie
    // bardziej. Warianty 1/3, 2/3 i 2/5 też policzone - rozrzut rośnie
    // dalej, ale razem z nim waga czegoś słabo powiązanego z umiejętnością.
    LOWER_FINAL: 2,
  },

  PLAY_IN: {
    CORRECT_PICK: 1,
  },

  BOOSTER: {
    // Pick'Em Booster: jeden na dobę, przypinany do jednego meczu przed
    // jego startem. Trafiony zwycięzca serii -> WSZYSTKIE punkty za ten
    // mecz liczą się podwójnie, te za serię i te za mapy.
    //
    // NIE MA STRONY UJEMNEJ. Przy pudle gracz dostaje punkty normalnie,
    // dokładnie tak jak bez Boostera - stąd mnożnik, a nie druga tabela
    // stawek. Rozważany był wariant, w którym pudło zeruje cały mecz:
    // zmierzone na Singapurze, 19% pudeł (412 z 2165) i tak punktowało za
    // mapy, średnio po 2,01 pkt, więc ryzyko byłoby realne. Odrzucone
    // świadomą decyzją - mechanika ma nagradzać trafny wybór meczu, a nie
    // karać.
    //
    // ILE TO WARTE (Singapur, 155 graczy, tylko odczyt). Pojedynczy mecz
    // daje średnio 2,02 pkt, mediana 2, maksimum 10. Gdyby każdy codziennie
    // podwoił swój najlepszy mecz tego dnia - czyli grał z doskonałą wiedzą
    // po fakcie, więc to GÓRNA granica - średni wynik rośnie z 68,3 na 90,3
    // (+32%), a 96 ze 155 osób zmienia miejsce, największe przesunięcie
    // o 16 pozycji. Lider zostaje, ale drugie i trzecie miejsce się
    // przestawiają.
    //
    // To jedyna pozycja regulaminu, która NIE JEST liczbą punktów. Strona
    // rysuje ją jako "×2", nie "2 pkt" - patrz web/src/lib/scoring.js
    // (jednostka: "mnoznik").
    MULTIPLIER: 2,
  },
};

// Stawki, którymi rozliczyły się turnieje do OSTATNI_TURNIEJ_STARYCH_ZASAD.
//
// Dwie zmiany, nie jedna: trzy nowe nagrody przy meczach i mapach (wtedy na
// zero) ORAZ wyższa stawka za finał dolnej drabinki (wtedy równa górnej).
// Dlatego ten obiekt nie nazywa się już "bez bonusów" - podwyżka za dolny
// finał bonusem nie jest, tylko przeważeniem slotu, który okazał się
// pięciokrotnie trudniejszy od sąsiedniego.
//
// Stawki wyzerowane i nadpisane, a nie usunięte, bo dzięki temu obie wersje
// mają IDENTYCZNY kształt. Kod liczący punkty nie musi pytać "czy ten turniej
// ma bonusy" - dodaje zero i wychodzi mu to, co wychodziło zawsze. Gałąź `if`
// w liczeniu punktów to miejsce, w którym dwie wersje regulaminu cicho się
// rozjeżdżają.
const STAWKI_STARYCH_ZASAD = {
  ...STAWKI,
  MATCH: { ...STAWKI.MATCH, EXACT_SERIES: 0 },
  MAP: { ...STAWKI.MAP, WINNER: 0, ORDER: 0 },

  // IEM Kraków 2026 naliczył 157 pkt przy obu finałach po 1 pkt. Ta linia
  // jest jedynym powodem, dla którego ponowne przeliczenie tamtego turnieju
  // nadal daje 157, a nie 215.
  DOUBLE_ELIM: { ...STAWKI.DOUBLE_ELIM, LOWER_FINAL: 1 },

  // Mnożnik 1 to Booster WYŁĄCZONY. W zamkniętych turniejach nikt go nie
  // miał, więc ponowne przeliczenie któregokolwiek z nich nie może niczego
  // podwoić - nawet gdyby ktoś ręcznie wpisał wiersz do match_boosters.
  // Jedynka zamiast pominięcia klucza celowo, tak jak przy pozostałych
  // stawkach: obie wersje regulaminu mają wtedy identyczny kształt i kod
  // liczący punkty nie musi pytać, czy ten turniej zna Boostery - mnoży
  // przez jeden i wychodzi mu to, co wychodziło zawsze.
  BOOSTER: { ...STAWKI.BOOSTER, MULTIPLIER: 1 },
};

/**
 * Regulamin obowiązujący dany turniej.
 *
 * Turnieje do OSTATNI_TURNIEJ_STARYCH_ZASAD włącznie liczą się tak, jak
 * liczyły się od początku. Każdy nowszy dostaje bonusy.
 *
 * Brak id (albo id nie-liczba) oznacza stare zasady. To jest świadomy
 * wybór strony bezpiecznej: pomyłka w nowym miejscu nie doda nikomu
 * punktów po cichu, a zaniżone punkty widać od razu.
 */
function zasadyDlaTurnieju(eventId) {
  const id = Number(eventId);

  if (!Number.isInteger(id) || id <= OSTATNI_TURNIEJ_STARYCH_ZASAD) {
    return STAWKI_STARYCH_ZASAD;
  }

  return STAWKI;
}

// Rozsypane, żeby `SCORING.MATCH.WINNER` działało tak jak dotąd - ten moduł
// jest czytany w kilku miejscach i żadne nie musi wiedzieć o wersjach.
//
// STAWKI_STARYCH_ZASAD NIE WYCHODZI stąd jako osobny obiekt, choć kusi.
// test/scoringContract.js chodzi po wszystkich kluczach tego modułu i
// wymaga, żeby każda stawka miała swój wiersz na stronie - drugi komplet
// stawek w eksporcie wyglądałby dla niego jak drugi regulamin do pokazania.
// Kto potrzebuje starych stawek, bierze je przez zasadyDlaTurnieju(null).
module.exports = {
  ...STAWKI,
  OSTATNI_TURNIEJ_STARYCH_ZASAD,
  zasadyDlaTurnieju,
};
