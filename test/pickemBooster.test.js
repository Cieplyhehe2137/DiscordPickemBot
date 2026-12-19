// Pick'Em Booster: mnoznik x2 za trafiony mecz.
//
// ZASADA, ktorej pilnuje ten plik:
//
//   trafiony zwyciezca serii  ->  WSZYSTKIE punkty za ten mecz x2,
//                                 i te za serie, i te za mapy,
//   pudlo                     ->  punkty normalnie, tak jak bez Boostera.
//
// Booster NIGDY niczego nie odbiera. Wariant, w ktorym pudlo zeruje caly
// mecz, byl rozwazany i odrzucony swiadoma decyzja - mechanika ma nagradzac
// trafny wybor meczu, a nie karac. Zmierzone przy tej okazji na Singapurze:
// 19% pudel (412 z 2165 par gracz-mecz) i tak punktowalo za mapy, srednio po
// 2,01 pkt, wiec tamten wariant mialby realne zeby.
//
// CZTERY RZECZY PSUJA SIE TU BEZ ZADNEGO BLEDU:
//
//   1. podwojenie TYLKO serii albo TYLKO map - punkty za mecz sa w tej bazie
//      dwoma osobnymi wierszami (source = 'series' i 'map'), wiec latwo
//      pomnozyc jeden i zapomniec o drugim,
//   2. mnozenie przy pudle - czyli nagroda za nietrafienie,
//   3. mnozenie w turnieju na starych zasadach - przepisalo by punkty
//      w zamknietym turnieju,
//   4. odpalenie Boostera z cudzego meczu albo cudzego gracza.
//
// Testy jada na atrapie puli - zadne zapytanie nie trafia do bazy.

const test = require("node:test");
const assert = require("node:assert/strict");

const db = require("../db.js");
const SCORING = require("../rules/scoring.js");
const { isSeriesHit } = require("../utils/matchScoring.js");

const GUILD_ID = "1161660208951607397";
const USER = "gracz-1";

// Turniej NOWSZY niz prog starych zasad - tylko tam Booster dziala.
const EVENT_NOWY = SCORING.OSTATNI_TURNIEJ_STARYCH_ZASAD + 1;
const EVENT_STARY = SCORING.OSTATNI_TURNIEJ_STARYCH_ZASAD;

function utworzPule({ boostery = [], series = [], bo1Maps = [], boMaps = [] }) {
  const zapisane = [];

  const pool = {
    query(sql, params) {
      const t = String(sql);

      if (/FROM\s+match_boosters/i.test(t)) return Promise.resolve([boostery, []]);

      // Trzy zapytania chodza po tych samych tabelach - rozroznia je
      // kolumna, ktora wybieraja, i warunek na best_of.
      if (/AND m\.best_of = 1/i.test(t)) return Promise.resolve([bo1Maps, []]);
      if (/AND m\.best_of IN \(3, 5\)/i.test(t)) return Promise.resolve([boMaps, []]);
      if (/p\.pred_a,/i.test(t)) return Promise.resolve([series, []]);

      if (/INSERT\s+INTO\s+match_points/i.test(t)) {
        // params[0] to tablica [guild, event, match, user, punkty, source]
        for (const w of params[0]) {
          zapisane.push({
            match: w[2],
            user: w[3],
            punkty: w[4],
            source: w[5],
          });
        }
        return Promise.resolve([{ affectedRows: params[0].length }, []]);
      }

      return Promise.resolve([[], []]);
    },
    getConnection() {
      return Promise.resolve({
        query: pool.query,
        release() {},
        beginTransaction: () => Promise.resolve(),
        commit: () => Promise.resolve(),
        rollback: () => Promise.resolve(),
      });
    },
  };

  return { pool, zapisane };
}

async function policz(ustawienie, eventId = EVENT_NOWY) {
  const { pool, zapisane } = utworzPule(ustawienie);
  const oryginalny = db.getPoolForGuild;

  db.getPoolForGuild = () => pool;

  try {
    const calculateScores = require("../handlers/matches/calculateScores.js");
    await calculateScores(GUILD_ID, eventId);
  } finally {
    db.getPoolForGuild = oryginalny;
  }

  // Suma punktow wg zrodla, zeby test mowil o tym samym, co tabela.
  const wynik = { series: 0, map: 0, wierszy: zapisane.length };
  for (const w of zapisane) wynik[w.source] += w.punkty;
  return { wynik, zapisane };
}

// --- przypadek BO1: trafiona seria i trafiona mapa -------------------------

// Mecz 1, BO1. Typ 1:0, wynik 1:0 - zwyciezca trafiony.
const SERIA_TRAFIONA = [
  {
    match_id: 1,
    best_of: 1,
    user_id: USER,
    pred_a: 1,
    pred_b: 0,
    res_a: 1,
    res_b: 0,
  },
];

// Ta sama mapa co do rundy: zwyciezca mapy + dokladny wynik.
const MAPA_TRAFIONA = [
  { match_id: 1, user_id: USER, predA: 13, predB: 7, resA: 13, resB: 7 },
];

const BOOSTER_NA_MECZ_1 = [{ match_id: 1, user_id: USER }];

test("bez Boostera punkty sa takie, jak byly", async () => {
  const { wynik } = await policz({
    series: SERIA_TRAFIONA,
    bo1Maps: MAPA_TRAFIONA,
  });

  assert.equal(wynik.series, SCORING.MATCH.WINNER);
  assert.equal(wynik.map, SCORING.MAP.WINNER + SCORING.MAP.EXACT);
});

test("Booster na trafionym meczu podwaja OBA zrodla", async () => {
  // Najwazniejszy test pliku. Punkty za mecz to dwa osobne wiersze
  // (source = 'series' i 'map') - podwojenie jednego i pominiecie drugiego
  // nie daje bledu, tylko po cichu polowiczna nagrode.
  const bez = await policz({ series: SERIA_TRAFIONA, bo1Maps: MAPA_TRAFIONA });
  const z = await policz({
    boostery: BOOSTER_NA_MECZ_1,
    series: SERIA_TRAFIONA,
    bo1Maps: MAPA_TRAFIONA,
  });

  const m = SCORING.BOOSTER.MULTIPLIER;

  assert.equal(z.wynik.series, bez.wynik.series * m, "seria nie podwojona");
  assert.equal(z.wynik.map, bez.wynik.map * m, "mapy nie podwojone");
});

// --- przypadek BO3: pudlo w serii, ale punkty za mapy ----------------------

// Mecz 2, BO3. Typ 2:1 dla A, wynik 1:2 - zwyciezca serii NIE trafiony.
const SERIA_PUDLO = [
  {
    match_id: 2,
    best_of: 3,
    user_id: USER,
    pred_a: 2,
    pred_b: 1,
    res_a: 1,
    res_b: 2,
  },
];

// Dwie mapy trafione co do rundy mimo pudla w serii - to jest te 19%
// z pomiaru w naglowku.
const MAPY_TRAFIONE = [
  {
    match_id: 2,
    user_id: USER,
    map_no: 1,
    predA: 13,
    predB: 7,
    resA: 13,
    resB: 7,
  },
  {
    match_id: 2,
    user_id: USER,
    map_no: 2,
    predA: 7,
    predB: 13,
    resA: 7,
    resB: 13,
  },
];

test("pudlo w serii NIE zeruje punktow za mapy", async () => {
  // Kontrola zalozenia, na ktorym stoi caly ten plik: nietrafiona seria nie
  // znaczy w tym systemie zera.
  const { wynik } = await policz({
    series: SERIA_PUDLO,
    boMaps: MAPY_TRAFIONE,
  });

  assert.equal(wynik.series, 0, "pudlo w serii dalo punkty");
  assert.ok(wynik.map > 0, "trafione mapy nie dostaly punktow");
});

test("Booster przy pudle NIE ZMIENIA NICZEGO", async () => {
  // Zasada wprost: "jezeli nie trafi, dostaje normalnie punkty razy jeden
  // jak dotychczas". Booster nie moze tu ani dodac, ani odjac.
  const bez = await policz({ series: SERIA_PUDLO, boMaps: MAPY_TRAFIONE });
  const z = await policz({
    boostery: [{ match_id: 2, user_id: USER }],
    series: SERIA_PUDLO,
    boMaps: MAPY_TRAFIONE,
  });

  assert.deepEqual(
    z.wynik,
    bez.wynik,
    "Booster ruszyl punkty mimo nietrafionej serii",
  );
});

// --- zamkniete turnieje ----------------------------------------------------

test("w turnieju na STARYCH zasadach Booster nie mnozy", async () => {
  // Mnoznik dla tamtych turniejow wynosi 1. Gdyby bylo inaczej, ponowne
  // przeliczenie zamknietego turnieju przepisaloby ranking, ktory gracze
  // zobaczyli jako ostateczny - dokladnie to, czemu zapobiega prog
  // OSTATNI_TURNIEJ_STARYCH_ZASAD.
  const bez = await policz(
    { series: SERIA_TRAFIONA, bo1Maps: MAPA_TRAFIONA },
    EVENT_STARY,
  );
  const z = await policz(
    {
      boostery: BOOSTER_NA_MECZ_1,
      series: SERIA_TRAFIONA,
      bo1Maps: MAPA_TRAFIONA,
    },
    EVENT_STARY,
  );

  assert.deepEqual(z.wynik, bez.wynik, "stary turniej dostal mnoznik");
  assert.equal(SCORING.zasadyDlaTurnieju(EVENT_STARY).BOOSTER.MULTIPLIER, 1);
});

// --- cudze Boostery --------------------------------------------------------

test("Booster innego gracza nie podwaja moich punktow", async () => {
  const bez = await policz({ series: SERIA_TRAFIONA, bo1Maps: MAPA_TRAFIONA });
  const z = await policz({
    boostery: [{ match_id: 1, user_id: "kto-inny" }],
    series: SERIA_TRAFIONA,
    bo1Maps: MAPA_TRAFIONA,
  });

  assert.deepEqual(z.wynik, bez.wynik);
});

test("Booster z innego meczu nie podwaja tego meczu", async () => {
  const bez = await policz({ series: SERIA_TRAFIONA, bo1Maps: MAPA_TRAFIONA });
  const z = await policz({
    boostery: [{ match_id: 999, user_id: USER }],
    series: SERIA_TRAFIONA,
    bo1Maps: MAPA_TRAFIONA,
  });

  assert.deepEqual(z.wynik, bez.wynik);
});

// --- sam predykat trafienia ------------------------------------------------

test("isSeriesHit patrzy na ZWYCIEZCE, nie na dokladny wynik", () => {
  // Trafiony zwyciezca przy zlym wyniku to nadal trafienie - inaczej Booster
  // odpalalby sie wylacznie przy dokladnym wyniku serii, czyli prawie nigdy.
  assert.equal(
    isSeriesHit({ predA: 2, predB: 0, resA: 2, resB: 1 }),
    true,
    "trafiony zwyciezca przy innym wyniku nie liczy sie jako trafienie",
  );
  assert.equal(isSeriesHit({ predA: 2, predB: 1, resA: 1, resB: 2 }), false);
});

test("isSeriesHit nie liczy remisu ani braku danych", () => {
  // Mecz bez wyniku nie moze odpalic Boostera - punkty jeszcze nie padly.
  assert.equal(isSeriesHit({ predA: 1, predB: 1, resA: 1, resB: 1 }), false);
  assert.equal(isSeriesHit({ predA: 1, predB: 0, resA: null, resB: null }), false);
  assert.equal(isSeriesHit({ predA: null, predB: 0, resA: 1, resB: 0 }), false);
  assert.equal(isSeriesHit({}), false);
});

test("isSeriesHit odrzuca wynik wpisany POLOWICZNIE", () => {
  // Osobny przypadek od "brak calego wyniku" i jedyny, ktory naprawde
  // potrzebuje straznika na null. Przy obu brakach getWinner(null, null)
  // samo zwraca null, wiec test przechodzi takze bez niego - ale przy
  // wyniku 2:brak JavaScript porownuje `2 > null` jako `2 > 0` i oglasza
  // zwyciezce A. Mecz jeszcze nierozliczony odpalilby Booster.
  assert.equal(
    isSeriesHit({ predA: 1, predB: 0, resA: 2, resB: null }),
    false,
    "polowiczny wynik uznany za trafienie",
  );
  assert.equal(
    isSeriesHit({ predA: 2, predB: null, resA: 2, resB: 0 }),
    false,
    "polowiczny TYP uznany za trafienie",
  );
});

test("isSeriesHit NIE opiera sie na liczbie punktow", () => {
  // Gdyby trafienie czytac z `computeSeriesPoints(...) > 0`, zerowa stawka
  // za zwyciezce cicho wylaczylaby wszystkie Boostery. Ten test pilnuje, ze
  // predykat jest niezalezny od stawek - dostaje tylko wyniki, bez regulaminu.
  assert.equal(isSeriesHit.length, 1, "predykat przyjmuje regulamin");

  const kod = require("node:fs")
    .readFileSync(
      require("node:path").join(__dirname, "..", "utils", "matchScoring.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  const od = kod.indexOf("function isSeriesHit");
  const blok = kod.slice(od, kod.indexOf("\n}", od));

  assert.equal(
    /zasady|STAWKI|SCORING/.test(blok),
    false,
    "isSeriesHit siega po stawki punktowe",
  );
});

// --- strazniki zrodla ------------------------------------------------------

test("mnoznik odpala sie z JEDNEGO warunku dla obu zrodel", () => {
  // Dwa osobne warunki (jeden przy serii, drugi przy mapach) rozjechalyby
  // sie przy pierwszej zmianie - mecz mialby podwojona serie i pojedyncze
  // mapy albo odwrotnie.
  const kod = require("node:fs")
    .readFileSync(
      require("node:path").join(
        __dirname,
        "..",
        "handlers",
        "matches",
        "calculateScores.js",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  const uzycia = [...kod.matchAll(/odpalone\.has\(/g)];
  assert.equal(uzycia.length, 2, "zbior odpalonych Boosterow czytany inaczej");

  const dodania = [...kod.matchAll(/odpalone\.add\(/g)];
  assert.equal(
    dodania.length,
    1,
    "warunek odpalenia Boostera stoi w wiecej niz jednym miejscu",
  );
});

test("warunek odpalenia pyta isSeriesHit, a nie o liczbe punktow", () => {
  // ZADEN test zachowania tego nie zlapie: `seriesPts > 0` daje DZIS
  // identyczne wyniki, bo MATCH.WINNER wynosi 2. Rozjechaloby sie dopiero
  // przy stawce zerowej - wtedy wszystkie Boostery cicho przestalyby
  // dzialac, bez bledu i bez wpisu w logach. Stad straznik na zrodle.
  const kod = require("node:fs")
    .readFileSync(
      require("node:path").join(
        __dirname,
        "..",
        "handlers",
        "matches",
        "calculateScores.js",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(kod, /isSeriesHit\(\{/, "calculateScores nie wola isSeriesHit");

  const bezKomentarzy = kod
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

  assert.equal(
    /seriesPts\s*>\s*0/.test(bezKomentarzy),
    false,
    "trafienie wnioskowane z liczby punktow zamiast z predykatu",
  );
});

test("mnoznik na stronie rysuje sie jako x2, a nie jako punkty", () => {
  // Bez `jednostka` strona pokazuje "2 pkt" przy Boosterze - czyli mowi, ze
  // za sam Booster dostaje sie dwa punkty. Tego nie widzi zaden test
  // punktacji, bo liczba jest poprawna; klamie jednostka.
  const fs = require("node:fs");
  const path = require("node:path");

  const lib = fs
    .readFileSync(path.join(__dirname, "..", "web", "src", "lib", "scoring.js"), "utf8")
    .replace(/\r\n/g, "\n");

  const od = lib.indexOf('path: "BOOSTER.MULTIPLIER"');
  assert.notEqual(od, -1, "wiersz Boostera zniknal z tabeli zasad");

  const wiersz = lib.slice(od, lib.indexOf("}", od));
  assert.match(
    wiersz,
    /jednostka:\s*"mnoznik"/,
    "wiersz Boostera stracil oznaczenie jednostki",
  );

  const strona = fs
    .readFileSync(
      path.join(__dirname, "..", "web", "src", "pages", "ScoringPage.jsx"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(
    strona,
    /jednostka === "mnoznik"/,
    "strona nie rozroznia juz mnoznika od stawki punktowej",
  );
  assert.match(strona, /×\{punkty\}/, "zniknal sam zapis x2");
});

test("znaczek przy typach zostaje TAKZE na rozliczonym meczu", () => {
  // Po co to pilnowac: gracz patrzacy na historie musi widziec, skad wzielo
  // sie podwojenie punktow. Gdyby znaczek znikal razem z doba albo razem
  // z zakonczeniem meczu, w tabeli zostalby wynik, ktorego nie da sie
  // odtworzyc ze stawek - a punktacja tego serwisu opiera sie na tym, ze
  // kazdy punkt da sie wyprowadzic z regulaminu.
  const strona = require("node:fs")
    .readFileSync(
      require("node:path").join(
        __dirname,
        "..",
        "web",
        "src",
        "pages",
        "MyPicksPage.jsx",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  const od = strona.indexOf("boostery.some(");
  assert.notEqual(od, -1, "zniknal znaczek Boostera z listy typow");

  // Warunek musi stac SAM w klamrze JSX. Dopisane przed nim `false &&`
  // zostawia caly kod na miejscu, a znaczek gasi - i zadne szukanie
  // "czy wywolanie istnieje" tego nie zobaczy.
  assert.match(
    strona,
    /\{\s*boostery\.some\(/,
    "warunek znaczka zostal wyłączony czyms dopisanym przed nim",
  );

  // Sam znaczek i powiazanie z KONKRETNYM meczem.
  const blok = strona.slice(od, od + 400);

  assert.match(blok, /Number\(b\.matchId\) === Number\(match\.id\)/);
  assert.match(blok, /\u26a1/, "znaczek przestal byc blyskawica");

  // Warunek NIE moze pytac o `match.result` - to by go zdejmowalo
  // z rozliczonych meczow.
  assert.equal(
    /match\.result/.test(blok.slice(0, blok.indexOf("\u26a1"))),
    false,
    "znaczek schowany przy rozliczonym meczu",
  );
});

test("lista typow NIE laczy sie z match_boosters w SQL", () => {
  // Osobne zapytanie, a nie LEFT JOIN w trasie typow. Przy nieuruchomionej
  // migracji 0016 zlaczenie wywrocilo by CALA strone typow, a tak nie
  // dziala tylko znaczek. To realne: migracje uruchamia sie recznie, wiec
  // kod potrafi trafic na produkcje przed tabela.
  const trasa = require("node:fs")
    .readFileSync(
      require("node:path").join(
        __dirname,
        "..",
        "server",
        "routes",
        "myPicks.js",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.equal(
    /match_boosters/i.test(trasa),
    false,
    "trasa typow laczy sie z tabela Boosterow",
  );
});

test("Boostery czytane bez pytania o wersje regulaminu", () => {
  // Gałąź "czy ten turniej zna Boostery" byłaby drugim miejscem, w ktorym
  // rozstrzyga sie regulamin. Jedno juz jest - rules/scoring.js, gdzie stary
  // mnoznik wynosi 1.
  const kod = require("node:fs")
    .readFileSync(
      require("node:path").join(
        __dirname,
        "..",
        "handlers",
        "matches",
        "calculateScores.js",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  const od = kod.indexOf("FROM match_boosters");
  assert.notEqual(od, -1, "zniknelo czytanie Boosterow");

  const przed = kod.slice(Math.max(0, od - 600), od);
  assert.equal(
    /if\s*\([^)]*MULTIPLIER/.test(przed),
    false,
    "czytanie Boosterow schowane za warunkiem o regulaminie",
  );
});
