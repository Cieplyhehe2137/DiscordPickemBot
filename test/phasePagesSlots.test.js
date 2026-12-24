/**
 * PLAY-IN I PLAYOFFS CZYTAJA SLOTY - W GRANICACH TEGO, CO SLOTY OPISUJA.
 *
 * Playoffs to LEJEK: polfinalistow wybiera sie ze wszystkich druzyn,
 * finalistow z polfinalistow, zwyciezce z finalistow, a odznaczenie
 * polfinalisty kaskadowo czysci reszte. Schemat slotu tej zaleznosci NIE
 * WYRAZA. Jedyne pole, ktore o przeplywie mowi, to `wchodzi_do`, a ono
 * opisuje, GDZIE DRUZYNA TRAFIA na rysunku drabinki - nie, Z CZEGO sie ja
 * wybiera. Dlatego lejek zostaje wpisany w strone, a ze slotow ida etykiety,
 * limity i opcjonalnosc.
 *
 * Zadna z tych faz nie ma kolumny `picks`, wiec slot zadeklarowany ponad
 * schemat nie ma gdzie wyladowac - strony o nim MOWIA, zamiast go pomijac.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { slotyFazy } = require("../utils/eventPickemConfig");

const KORZEN = path.join(__dirname, "..");
const STRONY = path.join(KORZEN, "web", "src", "pages");
const MODUL_KOLUMN = "../web/src/lib/phaseColumns.js";

function czytaj(nazwa) {
  return fs.readFileSync(path.join(STRONY, nazwa), "utf8");
}

test("PLAY-IN bierze limit ze slotu, nie z mapy limitow", () => {
  const kod = czytaj("PlayinPickemPage.jsx");

  assert.match(kod, /slot\?\.klucz === "teams"/);

  // Slot pierwszy, `limity` dopiero jako zapas na okno wdrozenia.
  assert.match(
    kod,
    /slotDruzyn\?\.limit \?\? data\?\.limity\?\.teams \?\? 8/,
    "kolejnosc zrodel: slot, potem limity, potem domyslna 8",
  );

  assert.match(kod, /pickem\.slotsWithoutStorage/);
});

test("PLAYOFFS bierze limity ze slotow i zostawia lejek", () => {
  const kod = czytaj("PlayoffsPickemPage.jsx");

  assert.match(kod, /slot\("semifinalists"\)\?\.limit \?\? data\?\.limity\?\.semifinalists/);
  assert.match(kod, /slot\("finalists"\)\?\.limit \?\? data\?\.limity\?\.finalists/);

  // LEJEK MUSI ZOSTAC, I TO W OBU MIEJSCACH. Z polfinalistow bierze sie
  // DWIE pule: finalisci i 3. miejsce. Pojedyncza asercja przechodzila,
  // dopoki zostalo CHOCBY JEDNO wystapienie - sabotaz pierwszego nie byl
  // lapany. Liczymy je, zamiast sprawdzac, czy jest jakiekolwiek.
  const zPolfinalistow = kod.match(/semifinalists\.map\(/g) || [];

  assert.equal(
    zPolfinalistow.length,
    2,
    "z polfinalistow maja brac sie dwie pule: finalisci i 3. miejsce",
  );

  // Zwyciezca z FINALISTOW, nie z rostera.
  assert.match(kod, /finalists\.map\(\(teamName\) => \{/);

  // I zadna z tych trzech pul nie siega po pelny roster. Robi to wylacznie
  // pierwszy krok - polfinalisci - wiec `data?.teams` ma wystapic RAZ.
  const zRostera = kod.match(/data\?\.teams\?\.map\(/g) || [];

  assert.equal(
    zRostera.length,
    1,
    "tylko pierwszy krok lejka moze brac z pelnego rostera",
  );

  // Kaskada przy odznaczeniu polfinalisty.
  assert.match(kod, /setFinalists\(\(current\) =>\s*\n?\s*current\.filter/);

  assert.match(kod, /pickem\.slotsWithoutStorage/);
});

test("ETYKIETY CZTERECH KROKOW ida przez sloty", () => {
  const kod = czytaj("PlayoffsPickemPage.jsx");

  for (const klucz of ["semifinalists", "finalists", "winner", "third"]) {
    assert.match(
      kod,
      // Odpornie na biale znaki: prettier zawija dluzsze wolanie
      // ("semifinalists") na cztery linie.
      new RegExp('slotTitle\\(\\s*slot\\("' + klucz + '"\\)'),
      klucz,
    );
  }

  // Nie ma juz wolania slownika z pominieciem slotu.
  assert.doesNotMatch(
    kod,
    /<h3>\{t\("phaseResults\./,
    "naglowek znow omija slot",
  );
});

test("SLOT BEZ KOLUMNY wychodzi osobno w obu fazach", async () => {
  const { splitByStorage, PLAYIN_COLUMNS, PLAYOFFS_COLUMNS } =
    await import(MODUL_KOLUMN);

  const playin = splitByStorage(
    [...slotyFazy("playin"), { klucz: "lastChance", limit: 2 }],
    PLAYIN_COLUMNS,
  );

  assert.deepEqual(playin.zapisywalne.map((s) => s.klucz), ["teams"]);
  assert.deepEqual(playin.bezMiejsca.map((s) => s.klucz), ["lastChance"]);

  const playoffs = splitByStorage(
    [...slotyFazy("playoffs"), { klucz: "mvp", limit: 1 }],
    PLAYOFFS_COLUMNS,
  );

  assert.deepEqual(playoffs.zapisywalne.map((s) => s.klucz), [
    "semifinalists",
    "finalists",
    "winner",
    "third",
  ]);

  assert.deepEqual(playoffs.bezMiejsca.map((s) => s.klucz), ["mvp"]);
});

test("KAZDY SLOT DOMYSLNY tych faz MA swoja kolumne", async () => {
  const { PLAYIN_COLUMNS, PLAYOFFS_COLUMNS, SWISS_COLUMNS } =
    await import(MODUL_KOLUMN);

  // Gdyby ktorys domyslny slot wypadl z mapy, strona przestalaby go rysowac
  // i zglosilaby go jako "nieobslugiwany" - czyli cicha utrata pola
  // w fazie, ktora dziala od zawsze.
  const pary = [
    ["playin", PLAYIN_COLUMNS],
    ["playoffs", PLAYOFFS_COLUMNS],
    ["stage1", SWISS_COLUMNS],
    ["stage2", SWISS_COLUMNS],
    ["stage3", SWISS_COLUMNS],
  ];

  for (const [faza, kolumny] of pary) {
    for (const slot of slotyFazy(faza)) {
      assert.ok(
        slot.klucz in kolumny,
        `${faza}: slot ${slot.klucz} nie ma kolumny`,
      );
    }
  }
});
