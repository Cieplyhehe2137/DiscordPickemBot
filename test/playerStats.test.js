// Matematyka statystyk gracza (utils/playerStats.js).
//
// PO CO TEN PLIK. Te szesnascie funkcji liczy wszystko, co gracz widzi
// o sobie: skutecznosc, serie, forme, trafnosc map, porownanie ze
// spolecznoscia i nazwe stylu typowania. Czytaja je DWIE sciezki naraz -
// komenda bota (handlers/matches/showMyStats.js) i trasa strony
// (server/routes/publicMyStats.js) - wiec kazda zmiana tutaj zmienia
// liczby w obu miejscach jednoczesnie.
//
// Do tej pory nie mialy ani jednego testu. Czyste funkcje, zero bazy,
// zero sieci: nie ma powodu, zeby ich nie miec.
//
// CZEGO TEN PLIK PILNUJE NAJMOCNIEJ. Nie tego, ze dodawanie dziala, ale
// granic i kolejnosci - tego, co da sie zmienic "porzadkujac" i czego
// zadna inna bramka nie zauwazy:
//   - progu, przy ktorym funkcja mowi "za malo danych",
//   - KOLEJNOSCI kaskady stylow (kto wygrywa, gdy pasuja dwa),
//   - tego, ze remis w typie nie liczy sie jako trafienie,
//   - tego, ze "exact" w trafnosci map liczy ROZNICE, a nie wynik,
//   - tego, ze BO1 liczy exact serii z wyniku MAPY, nie serii.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  pct,
  percentageNumber,
  winnerSide,
  isWinnerCorrect,
  isSeriesExact,
  isMapWinnerCorrect,
  isMapExact,
  calculateStreaks,
  calculateRecentForm,
  getBoStats,
  calculateMapAccuracy,
  calculateTeamStats,
  calculateContrarianStats,
  calculateCommunityAnalysis,
  calculateTrendStats,
  calculatePlayerStyle,
} = require("../utils/playerStats");

/** Mecz serii: typ gracza (pred_a/b) i wynik oficjalny (res_a/b). */
function mecz({ id = 1, a = "FaZe", b = "NAVI", bo = 3, typ, wynik, nr = id }) {
  return {
    match_id: id,
    match_no: nr,
    team_a: a,
    team_b: b,
    best_of: bo,
    pred_a: typ?.[0] ?? null,
    pred_b: typ?.[1] ?? null,
    res_a: wynik?.[0] ?? null,
    res_b: wynik?.[1] ?? null,
  };
}

/** Mapa w meczu: typ na dokladny wynik mapy i wynik oficjalny. */
function mapa({ id = 1, nr = 1, typ, wynik }) {
  return {
    match_id: id,
    map_no: nr,
    pred_exact_a: typ?.[0] ?? null,
    pred_exact_b: typ?.[1] ?? null,
    exact_a: wynik?.[0] ?? null,
    exact_b: wynik?.[1] ?? null,
  };
}

/* ============================================================
   1. PROCENTY
   ============================================================ */

test("pct bez mianownika oddaje kreske, a nie zero ani NaN", () => {
  // Zero procent i BRAK danych to dwie rozne rzeczy na ekranie: gracz bez
  // ani jednego rozliczonego meczu nie ma zerowej skutecznosci, on jej
  // jeszcze nie ma. "0%" bylo by nieprawda.
  assert.equal(pct(0, 0), "—");
  assert.equal(pct(5, 0), "—");
  assert.equal(pct(5, null), "—");
  assert.equal(pct(5, undefined), "—");
});

test("pct ucina zbedne zero po kropce, ale nie znaczace cyfry", () => {
  assert.equal(pct(1, 2), "50%", "50.0% ma sie skrocic");
  assert.equal(pct(1, 1), "100%");
  assert.equal(pct(0, 7), "0%");
  assert.equal(pct(1, 3), "33.3%", "znaczaca cyfra zostaje");
  assert.equal(pct(2, 3), "66.7%");
});

test("percentageNumber oddaje liczbe, a przy braku danych zero", () => {
  // Rozne od pct nie tylko typem: tutaj brak danych MUSI byc liczba, bo
  // wyniki tej funkcji sie odejmuje (trendy) i porownuje z progami (styl).
  assert.equal(percentageNumber(1, 2), 50);
  assert.equal(percentageNumber(0, 0), 0);
  assert.equal(percentageNumber(3, 0), 0);
  assert.equal(percentageNumber(1, 3), (1 / 3) * 100);
});

test("topPercent zaokragla W GORE, bo to prog, a nie pomiar", () => {
  const { topPercent } = require("../utils/playerStats");

  // "TOP 5,35%" znaczy: miesci sie w najlepszych SZESCIU procentach.
  // Zwykle zaokraglenie zanizaloby do pieciu, a ucinanie ulamka - do pieciu
  // przy 5,9%. To jedyny powod, dla ktorego stoi tu ceil, a nie round.
  assert.equal(topPercent(107, 2000), 6, "5,35% to szosty procent");
  assert.equal(topPercent(50, 1000), 5, "rowne 5% zostaje piatym");
  assert.equal(topPercent(51, 1000), 6);
});

test("topPercent nie oddaje zera zwyciezcy stawki", () => {
  const { topPercent } = require("../utils/playerStats");

  // Pierwszy z pieciuset to 0,2% - bez podlogi wyszloby "TOP 0%", co
  // wyglada na usterke, a nie na najlepszy mozliwy wynik.
  assert.equal(topPercent(1, 500), 1);
  assert.equal(topPercent(1, 1), 100, "jedyny uczestnik to cala stawka");
});

test("topPercent przy braku danych oddaje null, nie zero", () => {
  const { topPercent } = require("../utils/playerStats");

  // Zero w tej skali to NAJLEPSZY wynik, wiec "nie wiadomo" nie moze go
  // udawac - inaczej gracz bez rozliczonych typow stanalby na szczycie.
  assert.equal(topPercent(0, 100), null);
  assert.equal(topPercent(5, 0), null);
  assert.equal(topPercent(null, 100), null);
  assert.equal(topPercent(5, null), null);
  assert.equal(topPercent(-3, 100), null);
});

test("topPercent nigdy nie przekracza stu", () => {
  const { topPercent } = require("../utils/playerStats");

  // Ostatni w stawce to dokladnie 100%, nie wiecej.
  assert.equal(topPercent(200, 200), 100);
  assert.equal(topPercent(199, 200), 100, "199/200 to 99,5% -> w gore do 100");
});

/* ============================================================
   2. KTO WYGRAL - PODSTAWA WSZYSTKIEGO
   ============================================================ */

test("winnerSide: remis i wartosci nieliczbowe to zero, nie strona", () => {
  // Zero znaczy "nie wiadomo" i jest sprawdzane wszedzie dalej. Gdyby remis
  // oddawal strone, kazdy nieuzupelniony typ zaczalby sie liczyc jako wybor.
  assert.equal(winnerSide(2, 0), 1);
  assert.equal(winnerSide(0, 2), -1);
  assert.equal(winnerSide(1, 1), 0, "remis");
  assert.equal(winnerSide(undefined, undefined), 0);
  assert.equal(winnerSide(undefined, 2), 0);
  assert.equal(winnerSide("nie liczba", 2), 0);
});

test("winnerSide czyta NULL jako zero, a nie jako brak wartosci", () => {
  // PULAPKA, i to nieoczywista: Number(null) daje 0, ktore jest skonczone,
  // wiec przechodzi przez Number.isFinite. Number(undefined) daje NaN i nie
  // przechodzi. Czyli null i undefined zachowuja sie TU INACZEJ.
  //
  // Skutek: wiersz z NULL-em po jednej stronie i liczba po drugiej czyta sie
  // jako wybor tej drugiej druzyny, mimo ze nikt takiego typu nie oddal.
  //
  // Dlaczego nie jest to dzis blad: pred_a i pred_b w match_predictions sa
  // NOT NULL w schemacie, wiec typy SERII nie moga przyjsc polowicznie.
  // Sprawdzilem tez dane: w match_map_predictions, match_map_results
  // i match_predictions nie ma ani jednego wiersza z NULL-em po jednej
  // stronie (0 na 45 tysiecy wierszy).
  //
  // Test stoi tu po to, zeby ta zaleznosc nie byla niewidzialna: jesli
  // kiedykolwiek cokolwiek zacznie zapisywac polowiczny typ, trafi na opis
  // tego zachowania zamiast szukac, czemu komus urosla skutecznosc.
  assert.equal(winnerSide(null, 2), -1, "NULL po lewej czyta sie jako 0");
  assert.equal(winnerSide(2, null), 1, "NULL po prawej czyta sie jako 0");
  assert.equal(winnerSide(null, null), 0, "oba NULL to 0 = 0, czyli remis");
});

test("winnerSide czyta liczby podane tekstem", () => {
  // mysql2 oddaje czesc kolumn jako napisy, wiec to nie jest teoria.
  assert.equal(winnerSide("2", "1"), 1);
  assert.equal(winnerSide("1", "2"), -1);
  assert.equal(winnerSide("1", "1"), 0);
});

test("trafiony zwyciezca wymaga typu, nie tylko zgodnosci", () => {
  assert.equal(
    isWinnerCorrect(mecz({ typ: [2, 0], wynik: [2, 1] })),
    true,
    "ta sama strona wygrala",
  );
  assert.equal(isWinnerCorrect(mecz({ typ: [2, 0], wynik: [0, 2] })), false);

  // Typ bez strony nie moze byc trafieniem, nawet gdy wynik tez jest remisem.
  assert.equal(
    isWinnerCorrect(mecz({ typ: [1, 1], wynik: [1, 1] })),
    false,
    "remis typu nie jest trafieniem, choc predicted === official",
  );
  assert.equal(
    isWinnerCorrect(mecz({ typ: null, wynik: [2, 0] })),
    false,
    "brak typu nie jest trafieniem",
  );
  assert.equal(
    isWinnerCorrect(mecz({ typ: [2, 0], wynik: null })),
    false,
    "mecz nierozliczony nie jest trafieniem",
  );
});

/* ============================================================
   3. EXACT SERII - BO1 LICZY SIE INACZEJ
   ============================================================ */

test("exact serii w BO3 porownuje wynik SERII", () => {
  assert.equal(isSeriesExact(mecz({ bo: 3, typ: [2, 1], wynik: [2, 1] })), true);
  assert.equal(
    isSeriesExact(mecz({ bo: 3, typ: [2, 0], wynik: [2, 1] })),
    false,
    "dobry zwyciezca, zly wynik serii",
  );
  assert.equal(isSeriesExact(mecz({ bo: 3, typ: [2, 1], wynik: null })), false);
  assert.equal(isSeriesExact(mecz({ bo: 3, typ: null, wynik: [2, 1] })), false);
});

test("exact serii w BO1 porownuje wynik MAPY, nie serii", () => {
  // W BO1 wynik serii jest zawsze 1:0 - exact z niego byloby tym samym co
  // trafiony zwyciezca i kazdy trafiony BO1 liczylby sie jako exact.
  // Dlatego BO1 czyta pred_exact_* i exact_*, czyli wynik rund na mapie.
  const wiersz = {
    ...mecz({ bo: 1, typ: [1, 0], wynik: [1, 0] }),
    pred_exact_a: 13,
    pred_exact_b: 7,
    exact_a: 13,
    exact_b: 7,
  };

  assert.equal(isSeriesExact(wiersz), true, "wynik mapy trafiony co do rundy");

  assert.equal(
    isSeriesExact({ ...wiersz, exact_b: 9 }),
    false,
    "trafiony zwyciezca BO1 to jeszcze nie exact",
  );

  assert.equal(
    isSeriesExact({ ...wiersz, pred_exact_a: null, pred_exact_b: null }),
    false,
    "BO1 bez typu na wynik mapy nie ma exacta",
  );

  // I dowod, ze BO1 NIE patrzy na wynik serii: seria zgadza sie idealnie,
  // a mapa nie - exacta nie ma.
  assert.equal(
    isSeriesExact({ ...wiersz, exact_a: 13, exact_b: 11 }),
    false,
    "zgodna seria nie ratuje BO1 przy innym wyniku mapy",
  );
});

test("zero jako wynik liczy sie normalnie, a null nie", () => {
  // Pulapka na odruch "if (!row.pred_a)": 0 to prawidlowy wynik.
  assert.equal(isSeriesExact(mecz({ bo: 3, typ: [2, 0], wynik: [2, 0] })), true);
  assert.equal(isMapExact(mapa({ typ: [13, 0], wynik: [13, 0] })), true);
  assert.equal(isMapExact(mapa({ typ: [13, 0], wynik: [13, null] })), false);
});

test("typ 0:0 wobec braku wyniku to NIE jest exact", () => {
  // To jest jedyny przypadek, w ktorym bramki "!= null" w exactach robia
  // cokolwiek - i dlatego latwo je uznac za zbedne i usunac. Bez nich
  // Number(0) === Number(null) jest PRAWDA, wiec typ 0:0 na nierozliczonym
  // meczu liczylby sie jako trafiony co do wyniku.
  //
  // Znalezione sabotazem: usuniecie tych bramek nie psulo zadnego innego
  // testu w tym pliku.
  assert.equal(
    isSeriesExact({
      ...mecz({ bo: 3, typ: [0, 0], wynik: null }),
    }),
    false,
    "seria: 0:0 wobec NULL-a nie jest exactem",
  );

  assert.equal(
    isSeriesExact({
      ...mecz({ bo: 1, typ: [0, 0], wynik: null }),
      pred_exact_a: 0,
      pred_exact_b: 0,
      exact_a: null,
      exact_b: null,
    }),
    false,
    "BO1: 0:0 wobec NULL-a nie jest exactem",
  );

  assert.equal(
    isMapExact(mapa({ typ: [0, 0], wynik: null })),
    false,
    "mapa: 0:0 wobec NULL-a nie jest exactem",
  );
});

/* ============================================================
   4. MAPY
   ============================================================ */

test("trafiony zwyciezca mapy czyta wynik mapy, nie serii", () => {
  assert.equal(isMapWinnerCorrect(mapa({ typ: [13, 7], wynik: [13, 9] })), true);
  assert.equal(isMapWinnerCorrect(mapa({ typ: [13, 7], wynik: [9, 13] })), false);
  assert.equal(
    isMapWinnerCorrect(mapa({ typ: [13, 13], wynik: [13, 13] })),
    false,
    "remis na mapie to brak strony",
  );
});

test("exact mapy wymaga obu liczb, nie samej roznicy", () => {
  assert.equal(isMapExact(mapa({ typ: [13, 7], wynik: [13, 7] })), true);
  assert.equal(
    isMapExact(mapa({ typ: [13, 7], wynik: [16, 10] })),
    false,
    "ta sama roznica to nie ten sam wynik",
  );
});

test("trafnosc map liczy ROZNICE, wiec jej exact to co innego niz isMapExact", () => {
  // To jest najlatwiejsza do zepsucia rzecz w tym pliku. calculateMapAccuracy
  // nie pyta "czy wynik sie zgadza", tylko "o ile pomylilem sie w roznicy".
  // 13:7 wobec 16:10 to ta sama roznica szesciu rund, wiec blad zero - choc
  // isMapExact mowi tu NIE. Obie odpowiedzi sa poprawne, bo odpowiadaja na
  // rozne pytania, i wlasnie dlatego nie wolno ich zlaczyc.
  const taSamaRoznica = mapa({ typ: [13, 7], wynik: [16, 10] });

  assert.equal(isMapExact(taSamaRoznica), false);

  const wynik = calculateMapAccuracy([taSamaRoznica]);

  assert.equal(wynik.exact, 1, "zgodna roznica liczy sie jako exact roznicy");
  assert.equal(wynik.averageError, 0);
});

test("trafnosc map rozklada bledy na kubelki 0 / 1 / 2 / 3+", () => {
  const wynik = calculateMapAccuracy([
    mapa({ nr: 1, typ: [13, 7], wynik: [13, 7] }), // roznica 6 vs 6 -> 0
    mapa({ nr: 2, typ: [13, 7], wynik: [13, 8] }), // 6 vs 5 -> 1
    mapa({ nr: 3, typ: [13, 7], wynik: [13, 9] }), // 6 vs 4 -> 2
    mapa({ nr: 4, typ: [13, 7], wynik: [13, 12] }), // 6 vs 1 -> 5
  ]);

  assert.equal(wynik.total, 4);
  assert.equal(wynik.exact, 1);
  assert.equal(wynik.error1, 1);
  assert.equal(wynik.error2, 1);
  assert.equal(wynik.error3plus, 1, "piec rund wpada do kubelka 3+");
  assert.equal(wynik.errorSum, 0 + 1 + 2 + 5);
  assert.equal(wynik.averageError, 2);
});

test("zly zwyciezca mapy podwaja blad roznicy, nie zeruje go", () => {
  // Typ 13:7 (roznica +6) wobec wyniku 7:13 (roznica -6) to blad 12, a nie 0.
  // Gdyby liczylo sie modulami roznic, pomylka co do strony byla by darmowa.
  const wynik = calculateMapAccuracy([mapa({ typ: [13, 7], wynik: [7, 13] })]);

  assert.equal(wynik.errorSum, 12);
  assert.equal(wynik.error3plus, 1);
});

test("mapy z wartosciami nieliczbowymi nie wchodza do mianownika", () => {
  const wynik = calculateMapAccuracy([
    mapa({ nr: 1, typ: [13, 7], wynik: [13, 7] }),
    { match_id: 1, map_no: 2 }, // brak pol w ogole -> NaN -> pominiete
    { match_id: 1, map_no: 3, pred_exact_a: "x", pred_exact_b: "y", exact_a: 13, exact_b: 7 },
  ]);

  assert.equal(wynik.total, 1, "liczy tylko mapy, ktore da sie porownac");
  assert.equal(wynik.averageError, 0);
});

test("trafnosc map na pustej liscie nie dzieli przez zero", () => {
  const wynik = calculateMapAccuracy([]);

  assert.equal(wynik.total, 0);
  assert.equal(wynik.averageError, 0);
});

test("mapa bez zapisanego wyniku nie jest porownywana z zerem", () => {
  // Mapa, ktora sie NIE ODBYLA, i tak ma wiersz w match_map_results -
  // z pustymi exact_a i exact_b. Na produkcji wszystkie 37 takich wierszy
  // to trzecia mapa BO3 zakonczonego 2:0 albo czwarta i piata mapa BO5
  // zakonczonego 0:3, czyli mapy, ktorych nikt nie zagral.
  //
  // Bez bramki Number(null) daje 0, wiec typ 13:7 byl porownywany z 0:0:
  // blad szesciu rund i jeden wiersz wiecej w mianowniku. Dotykalo to 906
  // typow od 114 graczy. isMapExact mial te bramke od poczatku, wiec dwie
  // funkcje w jednym pliku odpowiadaly na to samo pytanie inaczej.
  const niezagrana = mapa({ nr: 3, typ: [13, 7], wynik: null });

  assert.equal(isMapExact(niezagrana), false, "to akurat dzialalo zawsze");

  const wynik = calculateMapAccuracy([
    mapa({ nr: 1, typ: [13, 7], wynik: [13, 7] }),
    mapa({ nr: 2, typ: [13, 7], wynik: [13, 9] }),
    niezagrana,
  ]);

  assert.equal(wynik.total, 2, "niezagrana mapa nie wchodzi do mianownika");
  assert.equal(wynik.errorSum, 2, "ani do sumy bledow");
  assert.equal(wynik.error3plus, 0, "ani do kubelka duzych pomylek");
  assert.equal(wynik.averageError, 1);
});

test("mapa, ktorej gracz nie typowal, tez nie wchodzi do mianownika", () => {
  // Druga strona tej samej bramki: wynik jest, typu nie ma.
  const wynik = calculateMapAccuracy([
    mapa({ nr: 1, typ: [13, 7], wynik: [13, 7] }),
    mapa({ nr: 2, typ: null, wynik: [13, 7] }),
  ]);

  assert.equal(wynik.total, 1);
});

/* ============================================================
   5. SERIE TRAFIEN
   ============================================================ */

test("seria biezaca liczy sie od KONCA listy, a najlepsza to maksimum", () => {
  // Kolejnosc wierszy jest tu znaczaca: oba wolajace sortuja mecze po
  // finished_at. Odwrocenie sortowania zamienilo by "seria teraz" na
  // "seria na poczatku turnieju" i nic by o tym nie powiedzialo.
  const trafiony = (id) => mecz({ id, typ: [2, 0], wynik: [2, 0] });
  const pudlo = (id) => mecz({ id, typ: [2, 0], wynik: [0, 2] });

  const wynik = calculateStreaks([
    trafiony(1),
    trafiony(2),
    trafiony(3),
    pudlo(4),
    trafiony(5),
  ]);

  assert.equal(wynik.current, 1, "po pudle seria zaczyna sie od nowa");
  assert.equal(wynik.best, 3);
});

test("seria przerwana na koncu to zero, choc najlepsza zostaje", () => {
  const wynik = calculateStreaks([
    mecz({ id: 1, typ: [2, 0], wynik: [2, 0] }),
    mecz({ id: 2, typ: [2, 0], wynik: [2, 0] }),
    mecz({ id: 3, typ: [2, 0], wynik: [0, 2] }),
  ]);

  assert.equal(wynik.current, 0);
  assert.equal(wynik.best, 2);
});

test("serie na pustej liscie to dwa zera", () => {
  assert.deepEqual(calculateStreaks([]), { current: 0, best: 0 });
});

/* ============================================================
   6. FORMA Z OSTATNICH MECZOW
   ============================================================ */

test("forma bierze OSTATNIE n meczow, nie pierwsze", () => {
  const trafiony = (id) => mecz({ id, typ: [2, 0], wynik: [2, 0] });
  const pudlo = (id) => mecz({ id, typ: [2, 0], wynik: [0, 2] });

  // Pierwsze trzy pudla, ostatnie trzy trafione.
  const wiersze = [pudlo(1), pudlo(2), pudlo(3), trafiony(4), trafiony(5), trafiony(6)];

  const wynik = calculateRecentForm(wiersze, 3);

  assert.equal(wynik.total, 3);
  assert.equal(wynik.hits, 3, "wziete zostaly trzy ostatnie, a nie trzy pierwsze");
  assert.equal(wynik.percentage, "100%");
});

test("forma przy mniejszej liczbie meczow niz okno bierze wszystkie", () => {
  const wynik = calculateRecentForm(
    [mecz({ id: 1, typ: [2, 0], wynik: [2, 0] })],
    10,
  );

  assert.equal(wynik.total, 1);
  assert.equal(wynik.hits, 1);
  assert.equal(wynik.percentage, "100%");
});

test("forma bez meczow oddaje kreske, nie zero procent", () => {
  const wynik = calculateRecentForm([], 5);

  assert.equal(wynik.total, 0);
  assert.equal(wynik.percentage, "—");
});

/* ============================================================
   7. ROZBICIE NA BO1 / BO3 / BO5
   ============================================================ */

test("getBoStats bierze tylko wlasciwy format serii", () => {
  const wiersze = [
    mecz({ id: 1, bo: 1, typ: [1, 0], wynik: [1, 0] }),
    mecz({ id: 2, bo: 3, typ: [2, 1], wynik: [2, 1] }),
    mecz({ id: 3, bo: 3, typ: [2, 0], wynik: [0, 2] }),
    mecz({ id: 4, bo: 5, typ: [3, 1], wynik: [3, 2] }),
  ];

  const bo3 = getBoStats(wiersze, 3);

  assert.equal(bo3.total, 2);
  assert.equal(bo3.winnerHits, 1);
  assert.equal(bo3.exactHits, 1);

  assert.equal(getBoStats(wiersze, 5).total, 1);
  assert.equal(getBoStats(wiersze, 7).total, 0, "format bez meczow to zera");
});

test("getBoStats porownuje format liczbowo, nie tekstowo", () => {
  // best_of przychodzi z mysql2 i bywa napisem.
  const wiersze = [{ ...mecz({ id: 1, typ: [2, 1], wynik: [2, 1] }), best_of: "3" }];

  assert.equal(getBoStats(wiersze, 3).total, 1);
  assert.equal(getBoStats(wiersze, "3").total, 1);
});

/* ============================================================
   8. DRUZYNY: ULUBIONA, NAJLEPSZA, NEMEZIS
   ============================================================ */

test("druzyna liczy sie jako typowana tylko wtedy, gdy byla wybrana", () => {
  const wynik = calculateTeamStats([
    mecz({ id: 1, a: "FaZe", b: "NAVI", typ: [2, 0], wynik: [2, 0] }),
    mecz({ id: 2, a: "FaZe", b: "G2", typ: [0, 2], wynik: [0, 2] }),
  ]);

  // FaZe: typowana raz (mecz 1), trafiona raz. G2: typowana raz, trafiona raz.
  // NAVI nie byla typowana ani razu, wiec nie ma jej na liscie.
  assert.equal(wynik.mostPicked.picked, 1);
  assert.ok(
    ["FaZe", "G2"].includes(wynik.mostPicked.name),
    "nietypowana druzyna nie moze byc najczesciej typowana",
  );
});

test("najlepsza i nemezis wymagaja minimum trzech typow", () => {
  // Bez progu jedna szczesliwa pomylka dawalaby "najlepsza druzyne 100%".
  const trafiona = (id) =>
    mecz({ id, a: "FaZe", b: "NAVI", typ: [2, 0], wynik: [2, 0] });

  const jeden = calculateTeamStats([trafiona(1)]);

  assert.equal(jeden.mostPicked.name, "FaZe", "ulubiona nie ma progu");
  assert.equal(jeden.best, null, "jeden typ to za malo na ocene");
  assert.equal(jeden.nemesis, null);

  const trzy = calculateTeamStats([trafiona(1), trafiona(2), trafiona(3)]);

  assert.equal(trzy.best.name, "FaZe");
  assert.equal(trzy.best.accuracy, 100);
});

test("nemezis to druzyna o NAJNIZSZEJ skutecznosci, nie najrzadziej typowana", () => {
  const wiersze = [];

  // FaZe: trzy typy, trzy trafienia.
  for (let i = 1; i <= 3; i += 1) {
    wiersze.push(mecz({ id: i, a: "FaZe", b: "NAVI", typ: [2, 0], wynik: [2, 0] }));
  }

  // G2: cztery typy, zero trafien - czyli typowana CZESCIEJ niz FaZe.
  for (let i = 4; i <= 7; i += 1) {
    wiersze.push(mecz({ id: i, a: "G2", b: "Spirit", typ: [2, 0], wynik: [0, 2] }));
  }

  const wynik = calculateTeamStats(wiersze);

  assert.equal(wynik.best.name, "FaZe");
  assert.equal(wynik.nemesis.name, "G2");
  assert.equal(wynik.nemesis.accuracy, 0);
  assert.equal(wynik.mostPicked.name, "G2", "ulubiona to liczba typow, nie jakosc");
});

test("remis skutecznosci rozstrzyga liczba typow", () => {
  const wiersze = [];

  // FaZe: trzy typy, wszystkie trafione.
  for (let i = 1; i <= 3; i += 1) {
    wiersze.push(mecz({ id: i, a: "FaZe", b: "NAVI", typ: [2, 0], wynik: [2, 0] }));
  }

  // G2: piec typow, wszystkie trafione - ta sama skutecznosc, wieksza proba.
  for (let i = 4; i <= 8; i += 1) {
    wiersze.push(mecz({ id: i, a: "G2", b: "Spirit", typ: [2, 0], wynik: [2, 0] }));
  }

  assert.equal(calculateTeamStats(wiersze).best.name, "G2");
});

test("brak jakiegokolwiek typu oddaje same null-e, a nie wyjatek", () => {
  const wynik = calculateTeamStats([
    mecz({ id: 1, typ: null, wynik: [2, 0] }),
  ]);

  assert.equal(wynik.best, null);
  assert.equal(wynik.nemesis, null);
  assert.equal(wynik.mostPicked, null);
});

/* ============================================================
   9. POD PRAD CZY Z TLUMEM
   ============================================================ */

test("typ pod prad to mniej niz polowa tlumu, a dokladna polowa to ani jedno, ani drugie", () => {
  // Granica 50% jest tu swiadomie wylaczona z obu kubelkow: przy dwoch
  // typach po jednej stronie nikt nie jest ani odwazny, ani bezpieczny.
  const tlum = [
    // Mecz 1: 1 z 4 na FaZe -> 25%, czyli pod prad.
    { match_id: 1, pred_a: 2, pred_b: 0 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },

    // Mecz 2: 3 z 4 na FaZe -> 75%, czyli z tlumem.
    { match_id: 2, pred_a: 2, pred_b: 0 },
    { match_id: 2, pred_a: 2, pred_b: 0 },
    { match_id: 2, pred_a: 2, pred_b: 0 },
    { match_id: 2, pred_a: 0, pred_b: 2 },

    // Mecz 3: 1 z 2 na FaZe -> dokladnie 50%.
    { match_id: 3, pred_a: 2, pred_b: 0 },
    { match_id: 3, pred_a: 0, pred_b: 2 },
  ];

  const moje = [
    mecz({ id: 1, typ: [2, 0], wynik: [2, 0] }),
    mecz({ id: 2, typ: [2, 0], wynik: [2, 0] }),
    mecz({ id: 3, typ: [2, 0], wynik: [2, 0] }),
  ];

  const wynik = calculateContrarianStats(moje, tlum);

  assert.equal(wynik.contrarianPicks, 1);
  assert.equal(wynik.contrarianHits, 1);
  assert.equal(wynik.majorityPicks, 1);
  assert.equal(wynik.majorityHits, 1);
  assert.equal(
    wynik.contrarianPicks + wynik.majorityPicks,
    2,
    "mecz z podzialem 50/50 nie wpada do zadnego kubelka",
  );
});

test("najrzadszy trafiony typ to ten o NAJNIZSZYM poparciu, nie pierwszy z brzegu", () => {
  const tlum = [
    // Mecz 1: 1 z 5 na FaZe -> 20%.
    { match_id: 1, pred_a: 2, pred_b: 0 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },

    // Mecz 2: 1 z 10 na Spirit -> 10%.
    { match_id: 2, pred_a: 2, pred_b: 0 },
    ...Array.from({ length: 9 }, () => ({ match_id: 2, pred_a: 0, pred_b: 2 })),
  ];

  const moje = [
    mecz({ id: 1, a: "FaZe", b: "NAVI", nr: 11, typ: [2, 0], wynik: [2, 0] }),
    mecz({ id: 2, a: "Spirit", b: "G2", nr: 22, typ: [2, 0], wynik: [2, 0] }),
  ];

  const wynik = calculateContrarianStats(moje, tlum);

  assert.equal(wynik.contrarianPicks, 2);
  assert.equal(wynik.contrarianHits, 2);
  assert.equal(wynik.rarestHit.percent, 10);
  assert.equal(wynik.rarestHit.team, "Spirit");
  assert.equal(wynik.rarestHit.opponent, "G2");
  assert.equal(wynik.rarestHit.matchNo, 22);
});

test("nietrafiony typ pod prad nie zostaje najrzadszym trafieniem", () => {
  const tlum = [
    { match_id: 1, pred_a: 2, pred_b: 0 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
    { match_id: 1, pred_a: 0, pred_b: 2 },
  ];

  const wynik = calculateContrarianStats(
    [mecz({ id: 1, typ: [2, 0], wynik: [0, 2] })],
    tlum,
  );

  assert.equal(wynik.contrarianPicks, 1);
  assert.equal(wynik.contrarianHits, 0);
  assert.equal(wynik.rarestHit, null);
});

test("mecz, o ktorym tlum nic nie mowi, nie liczy sie w zadna strone", () => {
  const wynik = calculateContrarianStats(
    [mecz({ id: 99, typ: [2, 0], wynik: [2, 0] })],
    [{ match_id: 1, pred_a: 2, pred_b: 0 }],
  );

  assert.equal(wynik.contrarianPicks, 0);
  assert.equal(wynik.majorityPicks, 0);
});

test("id meczu dopasowuje sie jako tekst, wiec liczba i napis to ten sam mecz", () => {
  // Jedna sciezka czyta id z bazy, druga z parametru URL - rozne typy tej
  // samej wartosci sa tu norma, nie wyjatkiem.
  const wynik = calculateContrarianStats(
    [{ ...mecz({ id: "7", typ: [2, 0], wynik: [2, 0] }) }],
    [
      { match_id: 7, pred_a: 2, pred_b: 0 },
      { match_id: 7, pred_a: 0, pred_b: 2 },
      { match_id: 7, pred_a: 0, pred_b: 2 },
    ],
  );

  assert.equal(wynik.contrarianPicks, 1, "napis '7' i liczba 7 to ten sam mecz");
});

/* ============================================================
   10. OBRAZ SPOLECZNOSCI
   ============================================================ */

test("analiza spolecznosci pomija mecze z jednym typem", () => {
  // Jeden typ to nie podzial opinii: "100% spolecznosci" przy jednej osobie
  // byloby najbardziej jednostronnym meczem turnieju.
  const wynik = calculateCommunityAnalysis([
    { match_id: 1, match_no: 1, team_a: "FaZe", team_b: "NAVI", pred_a: 2, pred_b: 0, best_of: 3 },
  ]);

  assert.equal(wynik.matchesAnalyzed, 0);
  assert.equal(wynik.mostOneSided, null);
  assert.equal(wynik.mostDivided, null);
});

test("najbardziej jednostronny i najbardziej podzielony to dwa konce tej samej listy", () => {
  const wiersz = (id, a, b, naA) => ({
    match_id: id,
    match_no: id,
    team_a: a,
    team_b: b,
    pred_a: naA ? 2 : 0,
    pred_b: naA ? 0 : 2,
    best_of: 3,
  });

  const wynik = calculateCommunityAnalysis([
    // Mecz 1: 4 z 4 na FaZe -> roznica 100.
    wiersz(1, "FaZe", "NAVI", true),
    wiersz(1, "FaZe", "NAVI", true),
    wiersz(1, "FaZe", "NAVI", true),
    wiersz(1, "FaZe", "NAVI", true),

    // Mecz 2: 2 z 4 -> roznica 0.
    wiersz(2, "G2", "Spirit", true),
    wiersz(2, "G2", "Spirit", true),
    wiersz(2, "G2", "Spirit", false),
    wiersz(2, "G2", "Spirit", false),
  ]);

  assert.equal(wynik.matchesAnalyzed, 2);
  assert.equal(wynik.mostOneSided.matchId, "1");
  assert.equal(wynik.mostOneSided.difference, 100);
  assert.equal(wynik.mostOneSided.majorityTeam, "FaZe");
  assert.equal(wynik.mostOneSided.majorityPercent, 100);

  assert.equal(wynik.mostDivided.matchId, "2");
  assert.equal(wynik.mostDivided.difference, 0);
});

test("przy podziale po rowno wiekszosc wskazuje gospodarza, nie nikogo", () => {
  const wiersz = (naA) => ({
    match_id: 1,
    match_no: 1,
    team_a: "FaZe",
    team_b: "NAVI",
    pred_a: naA ? 2 : 0,
    pred_b: naA ? 0 : 2,
    best_of: 3,
  });

  const wynik = calculateCommunityAnalysis([wiersz(true), wiersz(false)]);

  assert.equal(
    wynik.mostDivided.majorityTeam,
    "FaZe",
    "remis rozstrzyga sie na strone team_a",
  );
});

test("najpopularniejszy wynik serii liczy sie tylko z serii dluzszych niz BO1", () => {
  // W BO1 wynik serii jest zawsze 1:0, wiec wpuszczenie go tutaj zrobilo by
  // z "1:0" najpopularniejszy typ kazdego turnieju z choc jednym BO1.
  const wynik = calculateCommunityAnalysis([
    { match_id: 1, match_no: 1, team_a: "A", team_b: "B", pred_a: 1, pred_b: 0, best_of: 1 },
    { match_id: 1, match_no: 1, team_a: "A", team_b: "B", pred_a: 1, pred_b: 0, best_of: 1 },
    { match_id: 2, match_no: 2, team_a: "C", team_b: "D", pred_a: 2, pred_b: 1, best_of: 3 },
    { match_id: 2, match_no: 2, team_a: "C", team_b: "D", pred_a: 2, pred_b: 1, best_of: 3 },
    { match_id: 3, match_no: 3, team_a: "E", team_b: "F", pred_a: 2, pred_b: 0, best_of: 3 },
  ]);

  assert.equal(wynik.mostPopularScore.score, "2:1");
  assert.equal(wynik.mostPopularScore.count, 2);
  assert.equal(
    wynik.mostPopularScore.percent,
    (2 / 3) * 100,
    "mianownik to same serie BO3+, bez BO1",
  );
});

test("najpopularniejsza druzyna liczy sie z typow na zwyciezce", () => {
  const wiersz = (id, a, b, naA) => ({
    match_id: id,
    match_no: id,
    team_a: a,
    team_b: b,
    pred_a: naA ? 2 : 0,
    pred_b: naA ? 0 : 2,
    best_of: 3,
  });

  const wynik = calculateCommunityAnalysis([
    wiersz(1, "FaZe", "NAVI", true),
    wiersz(1, "FaZe", "NAVI", true),
    wiersz(2, "FaZe", "G2", true),
    wiersz(2, "FaZe", "G2", false),
  ]);

  assert.equal(wynik.mostPopularTeam.team, "FaZe");
  assert.equal(wynik.mostPopularTeam.count, 3);
  assert.equal(wynik.totalWinnerPicks, 4);
  assert.equal(wynik.mostPopularTeam.percent, 75);
});

test("typ bez strony nie podbija zadnego licznika spolecznosci", () => {
  const wynik = calculateCommunityAnalysis([
    { match_id: 1, match_no: 1, team_a: "A", team_b: "B", pred_a: 1, pred_b: 1, best_of: 3 },
    { match_id: 1, match_no: 1, team_a: "A", team_b: "B", pred_a: null, pred_b: null, best_of: 3 },
  ]);

  assert.equal(wynik.totalWinnerPicks, 0);
  assert.equal(wynik.matchesAnalyzed, 0, "zero stron to zero typow w meczu");
  assert.equal(wynik.mostPopularTeam, null);
});

/* ============================================================
   11. TREND: PIERWSZA POLOWA WOBEC DRUGIEJ
   ============================================================ */

test("trend milczy przy mniej niz czterech meczach", () => {
  const trzy = Array.from({ length: 3 }, (_, i) =>
    mecz({ id: i + 1, typ: [2, 0], wynik: [2, 0] }),
  );

  const wynik = calculateTrendStats({
    settledRows: trzy,
    mapRows: [],
    pointsByMatch: new Map(),
  });

  assert.equal(wynik.enoughData, false);
  assert.equal(wynik.totalMatches, 3);
});

test("trend dzieli mecze na pol i porownuje polowy", () => {
  const trafiony = (id) => mecz({ id, typ: [2, 0], wynik: [2, 0] });
  const pudlo = (id) => mecz({ id, typ: [2, 0], wynik: [0, 2] });

  const wynik = calculateTrendStats({
    settledRows: [pudlo(1), pudlo(2), trafiony(3), trafiony(4)],
    mapRows: [],
    pointsByMatch: new Map(),
  });

  assert.equal(wynik.enoughData, true);
  assert.equal(wynik.first.winnerAccuracy, 0);
  assert.equal(wynik.second.winnerAccuracy, 100);
  assert.equal(wynik.winnerDelta, 100);
  assert.equal(wynik.direction.name, "Forma rośnie");
});

test("przy nieparzystej liczbie meczow druga polowa jest wieksza", () => {
  const wiersze = Array.from({ length: 5 }, (_, i) =>
    mecz({ id: i + 1, typ: [2, 0], wynik: [2, 0] }),
  );

  const wynik = calculateTrendStats({
    settledRows: wiersze,
    mapRows: [],
    pointsByMatch: new Map(),
  });

  assert.equal(wynik.first.matches, 2);
  assert.equal(wynik.second.matches, 3);
});

test("spadek formy nazywa sie spadkiem, a male wahanie stabilnoscia", () => {
  const trafiony = (id) => mecz({ id, typ: [2, 0], wynik: [2, 0] });
  const pudlo = (id) => mecz({ id, typ: [2, 0], wynik: [0, 2] });

  const spadek = calculateTrendStats({
    settledRows: [trafiony(1), trafiony(2), pudlo(3), pudlo(4)],
    mapRows: [],
    pointsByMatch: new Map(),
  });

  assert.equal(spadek.direction.name, "Forma spada");

  // Te same trafienia w obu polowach: zero zmiany.
  const stabilna = calculateTrendStats({
    settledRows: [trafiony(1), pudlo(2), trafiony(3), pudlo(4)],
    mapRows: [],
    pointsByMatch: new Map(),
  });

  assert.equal(stabilna.averageTrend, 0);
  assert.equal(stabilna.direction.name, "Stabilna forma");
});

test("exacty map wchodza do sredniej trendu tylko wtedy, gdy obie polowy maja mapy", () => {
  // Inaczej turniej, w ktorym mapy pojawily sie dopiero w playoffach,
  // raportowalby skok formy wziety z niczego.
  const trafiony = (id) => mecz({ id, typ: [2, 0], wynik: [2, 0] });

  const mapyTylkoWDrugiej = calculateTrendStats({
    settledRows: [trafiony(1), trafiony(2), trafiony(3), trafiony(4)],
    mapRows: [mapa({ id: 3, typ: [13, 7], wynik: [13, 7] })],
    pointsByMatch: new Map(),
  });

  assert.equal(mapyTylkoWDrugiej.first.maps, 0);
  assert.equal(mapyTylkoWDrugiej.second.maps, 1);
  assert.equal(
    mapyTylkoWDrugiej.averageTrend,
    0,
    "mapDelta nie wchodzi do sredniej, gdy jedna polowa nie ma map",
  );

  const mapyWObu = calculateTrendStats({
    settledRows: [trafiony(1), trafiony(2), trafiony(3), trafiony(4)],
    mapRows: [
      mapa({ id: 1, typ: [13, 7], wynik: [9, 13] }),
      mapa({ id: 3, typ: [13, 7], wynik: [13, 7] }),
    ],
    pointsByMatch: new Map(),
  });

  assert.equal(mapyWObu.first.maps, 1);
  assert.equal(mapyWObu.second.maps, 1);
  assert.equal(mapyWObu.mapDelta, 100);
  assert.ok(
    mapyWObu.averageTrend > 0,
    "przy mapach w obu polowach mapDelta liczy sie do sredniej",
  );
});

test("punkty wchodza do trendu, ale NIE do sredniej procentowej", () => {
  // pointsDelta jest w punktach, nie w procentach - wrzucenie go do
  // averageTrend mieszaloby dwie jednostki i jeden duzy mecz przewazalby
  // cala ocene formy.
  const trafiony = (id) => mecz({ id, typ: [2, 0], wynik: [2, 0] });

  const wynik = calculateTrendStats({
    settledRows: [trafiony(1), trafiony(2), trafiony(3), trafiony(4)],
    mapRows: [],
    pointsByMatch: new Map([
      ["1", 1],
      ["2", 1],
      ["3", 50],
      ["4", 50],
    ]),
  });

  assert.equal(wynik.first.totalPoints, 2);
  assert.equal(wynik.second.totalPoints, 100);
  assert.equal(wynik.pointsDelta, 49);
  assert.equal(
    wynik.averageTrend,
    0,
    "skuteczonosc sie nie zmienila, wiec srednia trendu zostaje zerem",
  );
  assert.equal(wynik.direction.name, "Stabilna forma");
});

/* ============================================================
   12. STYL TYPOWANIA - KASKADA, W KTOREJ KOLEJNOSC JEST REGULA
   ============================================================ */

/** Wejscie stylu z samymi zerami, do nadpisania pojedynczymi polami. */
function styl(nadpisania = {}) {
  return calculatePlayerStyle({
    settledMatches: 10,
    winnerHits: 0,
    seriesExacts: 0,

    settledMaps: 0,
    mapWinnerHits: 0,
    exactMaps: 0,

    contrarianPicks: 0,
    contrarianHits: 0,

    majorityPicks: 0,
    majorityHits: 0,

    ...nadpisania,
  });
}

test("pod piec rozliczonych meczow styl sie nie orzeka", () => {
  assert.equal(styl({ settledMatches: 4 }).name, "Debiutant");
  assert.equal(styl({ settledMatches: 0 }).name, "Debiutant");

  assert.notEqual(
    styl({ settledMatches: 5 }).name,
    "Debiutant",
    "piaty mecz otwiera ocene",
  );
});

test("kazdy styl da sie osiagnac", () => {
  assert.equal(
    styl({ contrarianPicks: 5, contrarianHits: 3 }).name,
    "Underdog Hunter",
  );
  assert.equal(styl({ settledMaps: 8, mapWinnerHits: 7 }).name, "Map Expert");
  assert.equal(styl({ seriesExacts: 4 }).name, "Snajper");
  assert.equal(styl({ majorityPicks: 8, majorityHits: 6 }).name, "Bezpieczny gracz");
  assert.equal(styl({ winnerHits: 8 }).name, "Regularny");
  assert.equal(styl({ settledMaps: 8, exactMaps: 3 }).name, "Map Sniper");
  assert.equal(styl({ contrarianPicks: 4 }).name, "Ryzykant");
  assert.equal(styl().name, "Zbalansowany", "nic nie pasuje - styl mieszany");
});

test("kolejnosc kaskady jest regula: wygrywa wyzszy, nie lepszy", () => {
  // Gracz, ktory spelnia warunki Underdog Huntera i Map Experta naraz, ma
  // dostac Underdog Huntera, bo ten stoi wyzej. To nie jest przypadek
  // kolejnosci if-ow - to jest decyzja, ktora opisuje gracza rzadszym
  // z dwoch zachowan.
  assert.equal(
    styl({
      contrarianPicks: 5,
      contrarianHits: 3,
      settledMaps: 8,
      mapWinnerHits: 8,
    }).name,
    "Underdog Hunter",
  );

  // Map Expert przed Snajperem.
  assert.equal(
    styl({ settledMaps: 8, mapWinnerHits: 7, seriesExacts: 9 }).name,
    "Map Expert",
  );

  // Snajper przed Bezpiecznym graczem.
  assert.equal(
    styl({ seriesExacts: 4, majorityPicks: 9, majorityHits: 9 }).name,
    "Snajper",
  );

  // Bezpieczny gracz przed Regularnym.
  assert.equal(
    styl({ majorityPicks: 8, majorityHits: 6, winnerHits: 9 }).name,
    "Bezpieczny gracz",
  );

  // Regularny przed Map Sniperem.
  assert.equal(
    styl({ winnerHits: 8, settledMaps: 8, exactMaps: 3 }).name,
    "Regularny",
  );

  // Map Sniper przed Ryzykantem.
  assert.equal(
    styl({ settledMaps: 8, exactMaps: 3, contrarianPicks: 4 }).name,
    "Map Sniper",
  );
});

test("Underdog Hunter wymaga wszystkich trzech warunkow naraz", () => {
  // Trzy typy pod prad, 30% udzialu i 50% trafien - kazdy osobno nie starcza.
  assert.equal(
    styl({ contrarianPicks: 2, contrarianHits: 2 }).name,
    "Zbalansowany",
    "dwa typy pod prad to za malo, nawet przy pelnej trafnosci",
  );

  assert.equal(
    styl({ settledMatches: 20, contrarianPicks: 3, contrarianHits: 3 }).name,
    "Zbalansowany",
    "trzy typy na dwadziescia meczow to 15% udzialu, czyli ponizej progu",
  );

  assert.equal(
    styl({ contrarianPicks: 5, contrarianHits: 2 }).name,
    "Ryzykant",
    "duzo typow pod prad bez trafien to Ryzykant, nie Underdog Hunter",
  );
});

test("Map Expert i Map Sniper wymagaja minimum pieciu map", () => {
  assert.equal(
    styl({ settledMaps: 4, mapWinnerHits: 4 }).name,
    "Zbalansowany",
    "cztery mapy to za malo na ocene trafnosci map",
  );

  assert.equal(
    styl({ settledMaps: 4, exactMaps: 4 }).name,
    "Zbalansowany",
    "to samo dla exactow map",
  );
});

test("styl nie dzieli przez zero, gdy czegos nie bylo wcale", () => {
  const wynik = styl({ settledMaps: 0, contrarianPicks: 0, majorityPicks: 0 });

  assert.equal(wynik.name, "Zbalansowany");
  assert.ok(wynik.emoji, "styl zawsze ma emoji");
  assert.ok(wynik.description, "styl zawsze ma opis");
});

/* ============================================================
   13. OBIE SCIEZKI CZYTAJA TE SAMA MATEMATYKE
   ============================================================ */

test("obie sciezki odsiewaja mapy bez wyniku, zanim policza mianownik", () => {
  // Bramka w getMapMarginError naprawia sredni blad i kubelki, ale NIE
  // mianownik "na ilu mapach" - ten liczy sie u wolajacych jako
  // mapRows.length. Bez odsiania przy zrodle "Zwyciezca: 12/40" nadal
  // mialoby w czterdziestce mapy, ktorych nikt nie zagral.
  const fs = require("node:fs");
  const path = require("node:path");

  const ROOT = path.join(__dirname, "..");

  const czytaj = (plik) =>
    fs.readFileSync(path.join(ROOT, plik), "utf8").replace(/\r\n/g, "\n");

  // Odsiewanie stoi juz w JEDNYM miejscu - we wspolnym potoku, z ktorego
  // korzysta i bot, i strona. Wczesniej ten test pilnowal dwoch kopii.
  const potok = czytaj(path.join("utils", "playerEventStats.js"));

  assert.ok(
    /mapRowsRaw\.filter\(maZapisanyWynik\)/.test(potok),
    "wspolny potok nie odsiewa map bez zapisanego wyniku",
  );

  assert.ok(
    potok.includes("const settledMaps = mapRows.length"),
    "mianownik przestal liczyc sie z odsianej listy",
  );

  // A oba ekrany musza nadal brac liczby WLASNIE stamtad, bo inaczej
  // odsianie niczego nie zmienia.
  for (const plik of [
    path.join("handlers", "matches", "showMyStats.js"),
    path.join("server", "routes", "publicMyStats.js"),
  ]) {
    assert.ok(
      czytaj(plik).includes("loadPlayerEventStats"),
      `${plik} nie korzysta ze wspolnego potoku statystyk`,
    );
  }
});

test("bot i strona licza statystyki z jednego modulu", () => {
  const fs = require("node:fs");
  const path = require("node:path");

  const ROOT = path.join(__dirname, "..");

  // Bot wola modul wprost.
  const bot = fs.readFileSync(
    path.join(ROOT, "handlers", "matches", "showMyStats.js"),
    "utf8",
  );

  assert.ok(
    bot.includes("utils/playerStats"),
    "showMyStats.js przestal czytac wspolna matematyke",
  );

  // API dostaje te funkcje wstrzyknieciem z server/app.js.
  const app = fs.readFileSync(path.join(ROOT, "server", "app.js"), "utf8");

  assert.ok(
    app.includes("utils/playerStats"),
    "server/app.js przestal czytac wspolna matematyke",
  );

  const trasa = fs.readFileSync(
    path.join(ROOT, "server", "routes", "publicMyStats.js"),
    "utf8",
  );

  // Gdyby trasa zaczela liczyc sama, pojawilaby sie u niej wlasna definicja
  // ktorejkolwiek z tych funkcji - dzis wszystkie przychodza argumentem.
  for (const nazwa of [
    "calculateStreaks",
    "getBoStats",
    "isWinnerCorrect",
    "isSeriesExact",
  ]) {
    assert.ok(
      !new RegExp(`function\\s+${nazwa}\\s*\\(`).test(trasa),
      `publicMyStats.js ma wlasna kopie ${nazwa}`,
    );
  }
});
