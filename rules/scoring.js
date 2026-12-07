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
    CORRECT_PICK: 1,
  },

  PLAY_IN: {
    CORRECT_PICK: 1,
  },
};

// Stawki sprzed bonusów: wszystko to samo, tylko trzy nowe nagrody na zero.
//
// Wyzerowane, a nie usunięte, bo dzięki temu obie wersje mają IDENTYCZNY
// kształt. Kod liczący punkty nie musi pytać "czy ten turniej ma bonusy" -
// dodaje zero i wychodzi mu to, co wychodziło zawsze. Gałąź `if` w liczeniu
// punktów to miejsce, w którym dwie wersje regulaminu cicho się rozjeżdżają.
const STAWKI_BEZ_BONUSOW = {
  ...STAWKI,
  MATCH: { ...STAWKI.MATCH, EXACT_SERIES: 0 },
  MAP: { ...STAWKI.MAP, WINNER: 0, ORDER: 0 },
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
    return STAWKI_BEZ_BONUSOW;
  }

  return STAWKI;
}

// Rozsypane, żeby `SCORING.MATCH.WINNER` działało tak jak dotąd - ten moduł
// jest czytany w kilku miejscach i żadne nie musi wiedzieć o wersjach.
//
// STAWKI_BEZ_BONUSOW NIE WYCHODZI stąd jako osobny obiekt, choć kusi.
// test/scoringContract.js chodzi po wszystkich kluczach tego modułu i
// wymaga, żeby każda stawka miała swój wiersz na stronie - drugi komplet
// stawek w eksporcie wyglądałby dla niego jak drugi regulamin do pokazania.
// Kto potrzebuje starych stawek, bierze je przez zasadyDlaTurnieju(null).
module.exports = {
  ...STAWKI,
  OSTATNI_TURNIEJ_STARYCH_ZASAD,
  zasadyDlaTurnieju,
};
