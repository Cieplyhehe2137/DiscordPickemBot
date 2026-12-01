// Dwie wartosci zapasowe jednej funkcji liczbowej (server/lib/num.js,
// web/src/lib/num.js).
//
// SKAD SIE TO WZIELO. Ta sama siedmiolinijkowa funkcja `liczbaAlbo` stala
// w CZTERNASTU modulach: jedenastu w server/lib i trzech w web/src/lib.
// Przy przegladzie duplikatow (2026-11-27) wygladalo to na najprostsze
// scalenie w repozytorium, dopoki porownanie naglowkow nie pokazalo, ze
// kopie rozni WARTOSC ZAPASOWA:
//
//   0      allTime, mvpVote, playerHistory, pointsProgress
//   null   headToHead, mapReading, playerCareer, pickStats, teamStats,
//          upsets, userAudit  (oraz wszystkie trzy moduly web/src/lib)
//
// Na stronie to nie drobiazg. `0` rysuje sie jako zero, `null` jako
// myslnik albo brak wiersza - czyli "zagral i ma zero" kontra "nie ma
// danych". Scalenie w jedna funkcje z jedna domyslna przestawiloby to po
// cichu w kilkunastu miejscach, bo czesc wywolan nie podaje drugiego
// argumentu i polega wlasnie na domyslnej.
//
// JAK TO ROZWIAZANO (2026-11-29). Jedna implementacja, dwa warianty
// rozniace sie tylko domyslna, a kazdy modul importuje swoj POD DAWNA
// NAZWA LOKALNA (`numberOrZero as liczbaAlbo`). Dzieki temu nie trzeba
// bylo tknac ani jednego z 69 wywolan - rozroznienie zostalo, przestalo
// tylko byc powtarzane dziesiec razy.
//
// CZEGO PILNUJE TEN PLIK:
//
//   1. zachowania obu wariantow - bo to one decyduja, czy strona pokaze
//      zero, czy myslnik;
//   2. tego, KTORY modul bierze KTORY wariant - zamiana jednego importu
//      jest zmiana jednoznakowa, niewidoczna w przegladzie, a zmienia
//      liczby na stronie;
//   3. tego, ze zadny modul nie odtworzyl u siebie lokalnej kopii.
//
// Punkt, ktorego pilnowac nie trzeba: poprzedni test sprawdzal, czy
// dziesiec kopii liczy tak samo. Kopia jest juz jedna, wiec to ryzyko
// zniklo razem z nimi.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const MODUL_SERVER = "../server/lib/num.js";
const MODUL_WEB = "../web/src/lib/num.js";

const LIB_SERVER = path.join(__dirname, "..", "server", "lib");
const LIB_WEB = path.join(__dirname, "..", "web", "src", "lib");

/** Moduly server/lib wedlug wariantu, ktory maja importowac. */
const SERVER_ZERO = [
  "allTime.js",
  "mvpVote.js",
  "playerHistory.js",
  "pointsProgress.js",
];

const SERVER_NULL = [
  "headToHead.js",
  "mapReading.js",
  "pickStats.js",
  "playerCareer.js",
  "teamStats.js",
  "upsets.js",
  "userAudit.js",
];

const WEB_NULL = ["badges.js", "crowdBias.js", "headToHeadStats.js"];

/* ============================================================
   1. ZACHOWANIE
   ============================================================ */

// Wejscia, dla ktorych funkcja ma oddac wartosc zapasowa. Pierwsze trzy
// to realne odpowiedzi mysql2: NULL z bazy, brak kolumny w wierszu i puste
// pole tekstowe. Dwa ostatnie to zabezpieczenie przed NaN, ktory inaczej
// wyciekalby na strone jako "NaN".
const PUSTE = [null, undefined, "", "nie liczba", {}];

// mysql2 oddaje DECIMAL i BIGINT jako napisy - stad napisy w tej liscie.
const LICZBY = [
  ["0", 0],
  ["12", 12],
  ["12.5", 12.5],
  ["-3", -3],
  [7, 7],
  [0, 0],
];

test("numberOrZero: brak danych to zero", async () => {
  const { numberOrZero } = await import(MODUL_SERVER);

  for (const wejscie of PUSTE) {
    assert.equal(
      numberOrZero(wejscie),
      0,
      `numberOrZero(${JSON.stringify(wejscie)}) ma dac 0`,
    );
  }

  for (const [wejscie, oczekiwane] of LICZBY) {
    assert.equal(numberOrZero(wejscie), oczekiwane);
  }

  // Jawny zapas wygrywa z domyslnym - userAudit podaje `, 1` dla best_of,
  // bo mecz bez zapisanego formatu to nadal mecz o jedna mape.
  assert.equal(numberOrZero(null, 1), 1);
  assert.equal(numberOrZero(null, null), null);
});

test("numberOrNull: brak danych to pustka", async () => {
  const { numberOrNull } = await import(MODUL_SERVER);

  for (const wejscie of PUSTE) {
    assert.equal(
      numberOrNull(wejscie),
      null,
      `numberOrNull(${JSON.stringify(wejscie)}) ma dac null`,
    );
  }

  for (const [wejscie, oczekiwane] of LICZBY) {
    assert.equal(numberOrNull(wejscie), oczekiwane);
  }

  assert.equal(numberOrNull(null, 0), 0);
});

test("oba warianty licza tak samo wszedzie poza brakiem danych", async () => {
  // Gdyby ktos poprawil regule tylko w jednym wariancie, ten test to zlapie.
  const { numberOrZero, numberOrNull } = await import(MODUL_SERVER);

  for (const [wejscie] of LICZBY) {
    assert.equal(numberOrZero(wejscie), numberOrNull(wejscie));
  }

  // I odwrotnie: przy braku danych MUSZA sie roznic, bo inaczej caly ten
  // podzial jest pozorny.
  for (const wejscie of PUSTE) {
    assert.notEqual(numberOrZero(wejscie), numberOrNull(wejscie));
  }
});

test("web ma ten sam wariant null co server", async () => {
  // Dwa moduly, bo web/src nie importuje niczego spoza web/. Rozjechanie
  // sie ich zachowania dalo by inna liczbe na stronie niz w API.
  const { numberOrNull: wWeb } = await import(MODUL_WEB);
  const { numberOrNull: wServer } = await import(MODUL_SERVER);

  for (const wejscie of PUSTE) {
    assert.equal(wWeb(wejscie), wServer(wejscie));
  }

  for (const [wejscie] of LICZBY) {
    assert.equal(wWeb(wejscie), wServer(wejscie));
  }

  assert.equal(wWeb(null, 0), wServer(null, 0));
});

/* ============================================================
   2. KTORY MODUL BIERZE KTORY WARIANT
   ============================================================ */

/** Nazwa wariantu importowanego przez dany plik, albo null. */
function wariant(katalog, nazwa) {
  const tresc = fs.readFileSync(path.join(katalog, nazwa), "utf8");

  const m = /import\s*\{\s*(numberOr\w+)[^}]*\}\s*from\s*"\.\/num\.js"/.exec(
    tresc,
  );

  return m ? m[1] : null;
}

test("kazdy modul importuje swoj wariant, nie cudzy", () => {
  for (const nazwa of SERVER_ZERO) {
    assert.equal(
      wariant(LIB_SERVER, nazwa),
      "numberOrZero",
      `server/lib/${nazwa} ma brac numberOrZero - patrz naglowek tego pliku`,
    );
  }

  for (const nazwa of SERVER_NULL) {
    assert.equal(
      wariant(LIB_SERVER, nazwa),
      "numberOrNull",
      `server/lib/${nazwa} ma brac numberOrNull - patrz naglowek tego pliku`,
    );
  }

  for (const nazwa of WEB_NULL) {
    assert.equal(
      wariant(LIB_WEB, nazwa),
      "numberOrNull",
      `web/src/lib/${nazwa} ma brac numberOrNull`,
    );
  }
});

test("nigdzie nie wrocila lokalna kopia", () => {
  const znalezione = [];

  for (const [katalog, etykieta] of [
    [LIB_SERVER, "server/lib"],
    [LIB_WEB, "web/src/lib"],
  ]) {
    for (const nazwa of fs.readdirSync(katalog)) {
      if (!nazwa.endsWith(".js") || nazwa === "num.js") continue;

      const tresc = fs.readFileSync(path.join(katalog, nazwa), "utf8");

      // Lokalna deklaracja funkcji zwracajacej liczbe albo zapas - pod
      // dowolna z nazw, ktore nosily te czternascie kopii.
      if (/function\s+(liczbaAlbo\w*|toNumber|numberOr\w+)\s*\(/.test(tresc)) {
        znalezione.push(`${etykieta}/${nazwa}`);
      }
    }
  }

  assert.deepEqual(
    znalezione,
    [],
    "lokalna kopia funkcji liczbowej wrocila w: " + znalezione.join(", "),
  );
});
