// Bonusy meczowe: dokladny wynik serii i kolejnosc map.
//
// SKAD SIE TO WZIELO. Zglosil to gracz, a pomiary na produkcji 2026-12-07
// pokazaly dwie rzeczy:
//
//   1. Dokladny wynik serii nie dawal nic. W Cologne dawal (4 pkt za
//      zwyciezce z wynikiem, 1 za samego zwyciezce) - potem to splaszczono
//      do 2 pkt niezaleznie od wyniku, patrz rules/scoringHistory.js.
//
//   2. Mapa punktowala WYLACZNIE za blizkosc rund, wiec trafiony zwyciezca
//      mapy z odchylka 3+ dawal zero. Na Singapurze 1870 z 3309 trafionych
//      map (57%) nie dalo ani jednego punktu, na ESL 267 z 536 (50%).
//      Mozna bylo podac Navi-Furia-Navi idealnie i wyjsc z zerem.
//
// DLACZEGO BO1 JEST WYKLUCZONE Z BONUSU ZA WYNIK. W BO1 wynik wynika
// z samego zwyciezcy. Zmierzone na Singapurze: trafiony zwyciezca oznaczal
// trafiony wynik w 1377 na 1377 przypadkow, czyli 100%. Bonus bylby tam
// podwyzka stawki za zwyciezce, a nie nagroda za trudniejszy typ. W BO3
// to 51%, czyli realne roznicowanie.
//
// DLACZEGO PROG PO ID TURNIEJU. Zmiana zasad w trakcie turnieju przepisalaby
// punkty za mecze juz rozegrane. Bonusy licza sie wiec dopiero turniejom
// o id wyzszym niz ten, ktory trwal w chwili zmiany.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

const SCORING = require("../rules/scoring");

const {
  computeSeriesPoints,
  computeMapPoints,
  computeMapOrderBonus,
  computeTotalPoints,
} = require("../utils/matchScoring");

const STARY = SCORING.OSTATNI_TURNIEJ_STARYCH_ZASAD;
const NOWY = STARY + 1;

const zasadyStare = SCORING.zasadyDlaTurnieju(STARY);
const zasadyNowe = SCORING.zasadyDlaTurnieju(NOWY);

/* ============================================================
   PROG: OD KTOREGO TURNIEJU
   ============================================================ */

test("turniej z chwili zmiany i starsze licza sie po staremu", () => {
  for (const id of [1, 37, 99, STARY]) {
    const z = SCORING.zasadyDlaTurnieju(id);

    assert.equal(z.MATCH.EXACT_SERIES, 0, `turniej ${id} dostal bonus za wynik`);
    assert.equal(z.MAP.WINNER, 0, `turniej ${id} dostal punkt za zwyciezce mapy`);
    assert.equal(z.MAP.ORDER, 0, `turniej ${id} dostal bonus za kolejnosc`);
  }
});

test("kazdy nowszy turniej dostaje bonusy", () => {
  for (const id of [NOWY, NOWY + 1, 500]) {
    const z = SCORING.zasadyDlaTurnieju(id);

    assert.ok(z.MATCH.EXACT_SERIES > 0, `turniej ${id} nie dostal bonusu za wynik`);
    assert.ok(z.MAP.WINNER > 0, `turniej ${id} nie dostal punktu za zwyciezce mapy`);
    assert.ok(z.MAP.ORDER > 0, `turniej ${id} nie dostal bonusu za kolejnosc`);
  }
});

test("brak id znaczy stare zasady, a nie bonusy po cichu", () => {
  // Strona bezpieczna: pomylka w nowym miejscu ma zaniżyc punkty, a nie
  // dosypac ich komus bez powodu. Zanizone widac od razu.
  for (const zle of [undefined, null, "", "abc", NaN, -5]) {
    const z = SCORING.zasadyDlaTurnieju(zle);

    assert.equal(
      z.MAP.ORDER,
      0,
      `eventId = ${String(zle)} wlaczyl bonusy`,
    );
  }
});

test("stawki podstawowe sa w obu wersjach te same", () => {
  // Zmiana ma DODAWAC, a nie przestawiac to, co bylo. Gdyby ktos przy
  // okazji ruszyl stawke za zwyciezce serii, stary turniej policzylby sie
  // inaczej niz wtedy, gdy go rozgrywano.
  assert.equal(zasadyStare.MATCH.WINNER, zasadyNowe.MATCH.WINNER);
  assert.equal(zasadyStare.MAP.EXACT, zasadyNowe.MAP.EXACT);
  assert.equal(zasadyStare.MAP.DIFF_1, zasadyNowe.MAP.DIFF_1);
  assert.equal(zasadyStare.MAP.DIFF_2, zasadyNowe.MAP.DIFF_2);
  assert.equal(zasadyStare.MVP.CORRECT, zasadyNowe.MVP.CORRECT);
  assert.equal(zasadyStare.SWISS.PICK_3_0, zasadyNowe.SWISS.PICK_3_0);
});

test("stawki meczowe sa przypiete do konkretnych liczb", () => {
  // Test powyzej porownuje obie wersje ze soba, wiec NIE zauwazy stawki
  // ruszonej raz w STAWKI - obie wersje czytaja ta sama tabele. Te liczby
  // sa ogloszone graczom na stronie, wiec zmiana ktorejkolwiek z nich jest
  // decyzja, a nie poprawka: trzeba wtedy swiadomie ruszyc ten test
  // i dopisac wpis do rules/scoringHistory.js.
  assert.equal(zasadyNowe.MATCH.WINNER, 2);
  assert.equal(zasadyNowe.MATCH.EXACT_SERIES, 1);

  assert.equal(zasadyNowe.MAP.WINNER, 1);
  assert.equal(zasadyNowe.MAP.EXACT, 3);
  assert.equal(zasadyNowe.MAP.DIFF_1, 2);
  assert.equal(zasadyNowe.MAP.DIFF_2, 1);
  assert.equal(zasadyNowe.MAP.MISS, 0);
  assert.equal(zasadyNowe.MAP.ORDER, 2);
});

/* ============================================================
   DOKLADNY WYNIK SERII
   ============================================================ */

test("BO3: dokladny wynik dokłada do punktu za zwyciezce", () => {
  const typ = { predA: 2, predB: 1, resA: 2, resB: 1, bestOf: 3 };

  assert.equal(
    computeSeriesPoints(typ, zasadyNowe),
    zasadyNowe.MATCH.WINNER + zasadyNowe.MATCH.EXACT_SERIES,
  );
});

test("BO3: trafiony zwyciezca z innym wynikiem to sama stawka za zwyciezce", () => {
  const typ = { predA: 2, predB: 0, resA: 2, resB: 1, bestOf: 3 };

  assert.equal(computeSeriesPoints(typ, zasadyNowe), zasadyNowe.MATCH.WINNER);
});

test("BO1: dokladny wynik NIE daje nic ponad zwyciezce", () => {
  // Gdyby dawal, kazdy kto trafil zwyciezce BO1 dostawalby bonus za darmo -
  // 1:0 to jedyny mozliwy wynik przy trafionym zwyciezcy.
  const typ = { predA: 1, predB: 0, resA: 1, resB: 0, bestOf: 1 };

  assert.equal(
    computeSeriesPoints(typ, zasadyNowe),
    zasadyNowe.MATCH.WINNER,
    "BO1 dostalo bonus za wynik, ktory wynika z samego zwyciezcy",
  );
});

test("BO5: dokladny wynik liczy sie tak jak w BO3", () => {
  const typ = { predA: 3, predB: 2, resA: 3, resB: 2, bestOf: 5 };

  assert.equal(
    computeSeriesPoints(typ, zasadyNowe),
    zasadyNowe.MATCH.WINNER + zasadyNowe.MATCH.EXACT_SERIES,
  );
});

test("pudlo to zero, takze przy dokladnie odwrotnym wyniku", () => {
  const typ = { predA: 1, predB: 2, resA: 2, resB: 1, bestOf: 3 };

  assert.equal(computeSeriesPoints(typ, zasadyNowe), 0);
});

test("stary turniej liczy serie dokladnie tak jak przed zmiana", () => {
  const typ = { predA: 2, predB: 1, resA: 2, resB: 1, bestOf: 3 };

  assert.equal(computeSeriesPoints(typ, zasadyStare), zasadyStare.MATCH.WINNER);
});

/* ============================================================
   PUNKT ZA ZWYCIEZCE MAPY
   ============================================================ */

test("trafiony zwyciezca mapy z duza odchylka NIE daje juz zera", () => {
  // To jest ta zmierzona dziura: 57% trafionych map na Singapurze.
  const mapa = { predExactA: 13, predExactB: 4, exactA: 13, exactB: 9 };

  assert.equal(computeMapPoints(mapa, zasadyStare), 0, "stan sprzed zmiany");

  assert.equal(
    computeMapPoints(mapa, zasadyNowe),
    zasadyNowe.MAP.WINNER,
    "trafiona mapa dalej daje zero",
  );
});

test("punkt za zwyciezce dolicza sie DO drabinki za rundy", () => {
  const pary = [
    [{ predExactA: 13, predExactB: 11, exactA: 13, exactB: 11 }, "EXACT"],
    [{ predExactA: 13, predExactB: 10, exactA: 13, exactB: 11 }, "DIFF_1"],
    [{ predExactA: 13, predExactB: 9, exactA: 13, exactB: 11 }, "DIFF_2"],
  ];

  for (const [mapa, klucz] of pary) {
    assert.equal(
      computeMapPoints(mapa, zasadyNowe),
      zasadyNowe.MAP.WINNER + zasadyNowe.MAP[klucz],
      `${klucz}: punkt za zwyciezce nie dolozyl sie do stawki za rundy`,
    );
  }
});

test("zly zwyciezca mapy to nadal czyste zero", () => {
  // Punkt za zwyciezce ma nagradzac TRAFIENIE, nie samo wpisanie wyniku.
  const mapa = { predExactA: 11, predExactB: 13, exactA: 13, exactB: 11 };

  assert.equal(computeMapPoints(mapa, zasadyNowe), 0);
});

test("brak wyniku mapy to zero, a nie punkt za zwyciezce", () => {
  const mapa = { predExactA: 13, predExactB: 7, exactA: null, exactB: null };

  assert.equal(computeMapPoints(mapa, zasadyNowe), 0);
});

/* ============================================================
   KOLEJNOSC MAP
   ============================================================ */

function mapa(predA, predB, resA, resB) {
  return { predA, predB, resA, resB };
}

test("cala kolejnosc trafiona daje bonus", () => {
  // Navi-Furia-Navi: B, A, B.
  const seria = [
    mapa(11, 13, 11, 13),
    mapa(13, 10, 13, 7),
    mapa(5, 13, 9, 13),
  ];

  assert.equal(computeMapOrderBonus(seria, zasadyNowe), zasadyNowe.MAP.ORDER);
});

test("jedna mapa nie tak i bonusu nie ma", () => {
  const seria = [
    mapa(11, 13, 11, 13),
    mapa(13, 10, 7, 13),
    mapa(5, 13, 9, 13),
  ];

  assert.equal(computeMapOrderBonus(seria, zasadyNowe), 0);
});

test("bonus nie zalezy od celnosci rund", () => {
  // Kolejnosc to osobna informacja niz dokladnosc wyniku. Kto przewidzial
  // przebieg serii, ma dostac bonus takze wtedy, gdy rundy byly daleko.
  const seria = [mapa(13, 1, 13, 11), mapa(2, 13, 10, 13)];

  assert.equal(computeMapOrderBonus(seria, zasadyNowe), zasadyNowe.MAP.ORDER);
});

test("pusta seria nie jest trafiona w calosci", () => {
  // Inaczej mecz bez ani jednej wpisanej mapy dawalby bonus za nic.
  assert.equal(computeMapOrderBonus([], zasadyNowe), 0);
  assert.equal(computeMapOrderBonus(null, zasadyNowe), 0);
  assert.equal(computeMapOrderBonus(undefined, zasadyNowe), 0);
});

test("brakujacy wynik ktorejkolwiek mapy zeruje bonus", () => {
  const seria = [mapa(13, 5, 13, 5), mapa(7, 13, null, null)];

  assert.equal(computeMapOrderBonus(seria, zasadyNowe), 0);
});

test("stary turniej nie dostaje bonusu za kolejnosc", () => {
  const seria = [mapa(11, 13, 11, 13), mapa(13, 10, 13, 7)];

  assert.equal(computeMapOrderBonus(seria, zasadyStare), 0);
});

/* ============================================================
   SUMA
   ============================================================ */

test("computeTotalPoints nie dolicza kolejnosci map", () => {
  // Ta funkcja widzi JEDNA pare wynikow, a kolejnosc jest wlasnoscia calej
  // serii. Doliczenie jej tutaj naliczyloby bonus raz na mape.
  const dane = {
    predA: 2,
    predB: 1,
    resA: 2,
    resB: 1,
    bestOf: 3,
    predExactA: 13,
    predExactB: 11,
    exactA: 13,
    exactB: 11,
  };

  const oczekiwane =
    zasadyNowe.MATCH.WINNER +
    zasadyNowe.MATCH.EXACT_SERIES +
    zasadyNowe.MAP.WINNER +
    zasadyNowe.MAP.EXACT;

  assert.equal(computeTotalPoints(dane, zasadyNowe), oczekiwane);
});

test("wywolanie bez regulaminu zachowuje sie jak przed zmiana", () => {
  // Wazne dla kazdego miejsca, ktore jeszcze nie przekazuje turnieju:
  // ma liczyc po staremu, a nie sypac bonusami.
  const dane = {
    predA: 2,
    predB: 1,
    resA: 2,
    resB: 1,
    bestOf: 3,
    predExactA: 13,
    predExactB: 11,
    exactA: 13,
    exactB: 11,
  };

  assert.equal(
    computeTotalPoints(dane),
    zasadyStare.MATCH.WINNER + zasadyStare.MAP.EXACT,
  );
});

/* ============================================================
   JEDEN REGULAMIN NA TURNIEJ, WE WSZYSTKICH MIEJSCACH
   ============================================================ */

function kodBezKomentarzy(sciezka) {
  return fs
    .readFileSync(sciezka, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

test("licznik punktow bierze regulamin z turnieju", () => {
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "matches", "calculateScores.js"),
  );

  assert.match(
    kod,
    /zasadyDlaTurnieju\(\s*eventId\s*\)/,
    "calculateScores przestal pytac o regulamin turnieju",
  );

  assert.match(
    kod,
    /computeMapOrderBonus\(/,
    "zniknal bonus za kolejnosc map",
  );
});

test("eksport klasyfikacji liczy tym samym regulaminem", () => {
  // Gdyby liczyl wlasnymi stawkami, arkusz pokazywalby inne punkty niz
  // ranking - i nikt by nie wiedzial, ktore sa prawdziwe.
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "admin", "exportClassification.js"),
  );

  assert.match(
    kod,
    /zasadyDlaTurnieju\(\s*eventId\s*\)/,
    "eksport nie bierze regulaminu turnieju",
  );

  assert.match(
    kod,
    /computeMapPoints\([\s\S]{0,260}?zasadyEventu/,
    "eksport liczy mapy bez regulaminu turnieju",
  );
});

test("ocena mapy w eksporcie nie jest przypieta do liczby punktow", () => {
  // Etykiety stały kiedys na `points === 3` / `=== 2` / `=== 1`. Po dodaniu
  // punktu za zwyciezce mapy te liczby sie przesunely, wiec porownania do
  // stalych pokazywalyby zle oceny - po cichu, bo plik i tak by powstal.
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "admin", "exportClassification.js"),
  );

  assert.doesNotMatch(
    kod,
    /points === 3/,
    "ocena mapy znowu zalezy od liczby punktow",
  );

  assert.match(kod, /function ocenMape/, "zniknela osobna ocena mapy");
});

test("regulamin na stronie mowi, ze bonusy nie licza sie wszedzie", async () => {
  // Trasa /api/public/scoring oddaje JEDNA tabele - stawki na dzis - wiec
  // bez przypisu strona obiecuje bonus takze komus, kto gra turniej
  // rozliczany po staremu. To nie jest kosmetyka: gracz typuje pod to,
  // co przeczytal w regulaminie.
  const { SECTIONS } = await import("../web/src/lib/scoring.js");

  const wiersze = new Map(
    SECTIONS.flatMap((sekcja) => sekcja.rows).map((z) => [z.path, z]),
  );

  for (const sciezka of [
    "MATCH.EXACT_SERIES",
    "MAP.WINNER",
    "MAP.ORDER",

    // Czwarta stawka, ktora nie obowiazuje wszedzie, i jedyna NIE bedaca
    // bonusem: finał dolnej drabinki kosztuje 2 pkt zamiast 1 dopiero od
    // turniejow nowszych niz IEM Krakow 2026. Tamten rozliczyl sie przy obu
    // finalach po 1 pkt, wiec bez przypisu tabela mowilaby o jego wyniku
    // nieprawde - a to jedyny turniej, w ktorym ta faza w ogole dala punkty.
    "DOUBLE_ELIM.LOWER_FINAL",
  ]) {
    assert.ok(
      wiersze.get(sciezka)?.noteKey,
      `${sciezka} stoi na stronie bez przypisu, od kiedy obowiazuje`,
    );
  }
});

test("przypis stoi TYLKO przy stawkach wprowadzonych pozniej", async () => {
  // Druga strona poprzedniego testu. Przypis rozwieszony po calej tabeli
  // przestaje cokolwiek znaczyc, a przy starej stawce po prostu klamie -
  // te obowiazywaly od poczatku.
  //
  // Pierwsza wersja liczyla wystapienia napisu "noteKey:" w pliku i wymagala
  // dokladnie trzech. Policzyla przez to takze `noteKey` w
  // buildScoringHistory, ktory jest czyms innym - przypisem CALEGO dawnego
  // regulaminu, mowiacym skad znamy tamte stawki. Test pyta wiec teraz
  // o DANE: ktore wiersze tabeli niosa przypis, a nie ile razy slowo pada
  // w kodzie.
  const { SECTIONS } = await import("../web/src/lib/scoring.js");

  const zPrzypisem = SECTIONS.flatMap((sekcja) => sekcja.rows)
    .filter((z) => z.noteKey)
    .map((z) => z.path)
    .sort();

  // DWIE ROZNE DATY, jeden prog turniejowy. Bonusy weszly 7 grudnia 2026,
  // podwyzka za finał dolnej drabinki 15 grudnia 2026 - ale obie obowiazuja
  // od turniejow nowszych niz OSTATNI_TURNIEJ_STARYCH_ZASAD, bo przez te
  // osiem dni nie zalozono zadnego turnieju. Dlatego kazda z tych stawek ma
  // WLASNY przypis z wlasna data, a nie jeden wspolny: wspolny musialby
  // podac jedna date i dla drugiej stawki byłby nieprawdziwy.
  // TRZECIA DATA: Pick'Em Booster, 19 grudnia 2026. Znowu wlasny przypis
  // z wlasna data i znowu ten sam prog turniejowy - przez te cztery dni od
  // podwyzki za dolny final tez nie zalozono nowego turnieju.
  assert.deepEqual(
    zPrzypisem,
    [
      "BOOSTER.MULTIPLIER",
      "DOUBLE_ELIM.LOWER_FINAL",
      "MAP.ORDER",
      "MAP.WINNER",
      "MATCH.EXACT_SERIES",
    ],
    "przypis o dacie stoi przy innej stawce niz te piec",
  );
});
