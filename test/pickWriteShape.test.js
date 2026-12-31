// KSZTALT ZAPISU TYPU W SZESCIU MIEJSCACH, KTORE PISZA DO BAZY WPROST.
//
// Trasy gracza i uchwyty bota nie ida przez savePhasePrediction - maja wlasny
// INSERT z wypisanymi kolumnami. Wartosci bierze kazde z nich z JEDNEGO
// wywolania `parametryZapisu`, ktore oddaje je jako `[picks, ...kolumny
// zgodnosci]` i wchodzi do listy argumentow jednym rozwinieciem.
//
// CZEGO TO PILNUJE. Dopisanie kolumny MIEDZY `picks` a kolumny zgodnosci
// przesunelo by wszystkie wartosci o jedno pole. Nic by nie krzyknelo:
// typy wyladowalyby w sasiednich kolumnach, a `active` dostaloby nazwe
// druzyny. Ten sam skutek ma zmiana kolejnosci kolumn zgodnosci w jednym
// miejscu bez drugiego, albo dopisanie `?` bez kolumny.
//
// Czytamy ZRODLO, a nie zachowanie, bo zachowania tych szesciu miejsc nie da
// sie wywolac bez calej atrapy Discorda i sesji - a blad jest czysto
// pozycyjny i widac go w tekscie.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { COMPAT_COLUMNS } = require("../utils/slotPicks");

const KORZEN = path.join(__dirname, "..");

/** Miejsce zapisu: plik, tabela i rodzina, z ktorej bierze kolumny. */
const MIEJSCA = [
  {
    plik: "server/routes/publicPickemSwiss.js",
    tabela: "swiss_predictions",
    rodzina: "swiss",
  },
  {
    plik: "server/routes/publicPickemPlayoffs.js",
    tabela: "playoffs_predictions",
    rodzina: "playoffs",
  },
  {
    plik: "server/routes/publicPickemPlayin.js",
    tabela: "playin_predictions",
    rodzina: "playin",
  },
  {
    plik: "server/routes/publicPickemDoubleElim.js",
    tabela: "doubleelim_predictions",
    rodzina: "doubleelim",
  },
  {
    plik: "handlers/swiss/submitSwissDropdown.js",
    tabela: "swiss_predictions",
    rodzina: "swiss",
  },
  {
    plik: "handlers/playoffs/submitPlayoffsDropdown.js",
    tabela: "playoffs_predictions",
    rodzina: "playoffs",
  },
  {
    plik: "handlers/playin/submitPlayinDropdown.js",
    tabela: "playin_predictions",
    rodzina: "playin",
  },
];

/** Pierwsza grupa w nawiasach od podanego miejsca, rozbita po przecinkach. */
function grupa(tekst, od) {
  const start = tekst.indexOf("(", od);
  const koniec = tekst.indexOf(")", start);

  assert.notEqual(start, -1, "nie znaleziono nawiasu");
  assert.notEqual(koniec, -1, "nawias sie nie domyka");

  return tekst
    .slice(start + 1, koniec)
    .split(",")
    .map((pole) => pole.trim())
    .filter(Boolean);
}

/** `{ kolumny, wartosci }` jednego INSERT-a. */
function wstawienie(plik, tabela) {
  const tresc = fs
    .readFileSync(path.join(KORZEN, plik), "utf8")
    .replace(/\r\n/g, "\n");

  const i = tresc.indexOf(`INSERT INTO ${tabela}`);

  assert.notEqual(i, -1, `${plik}: nie ma INSERT INTO ${tabela}`);

  const kolumny = grupa(tresc, i);

  const j = tresc.indexOf("VALUES", i);

  assert.notEqual(j, -1, `${plik}: INSERT bez VALUES`);

  return { tresc, kolumny, wartosci: grupa(tresc, j) };
}

for (const { plik, tabela, rodzina } of MIEJSCA) {
  test(`${plik}: picks stoi przed kolumnami zgodnosci`, () => {
    const { kolumny } = wstawienie(plik, tabela);

    const i = kolumny.indexOf("picks");

    assert.notEqual(i, -1, "INSERT nie zapisuje kolumny picks");

    const zgodnosci = Object.values(COMPAT_COLUMNS[rodzina].predictions);

    assert.deepEqual(
      kolumny.slice(i + 1, i + 1 + zgodnosci.length),
      zgodnosci,
      "miedzy picks a kolumnami zgodnosci cos stoi albo zmienila sie kolejnosc",
    );
  });

  test(`${plik}: tyle wartosci, ile kolumn`, () => {
    const { kolumny, wartosci } = wstawienie(plik, tabela);

    assert.equal(
      wartosci.length,
      kolumny.length,
      `naglowek ma ${kolumny.length} kolumn, a VALUES ${wartosci.length} pol`,
    );
  });

  test(`${plik}: wartosci typu z jednego opisu zapisu`, () => {
    const { tresc } = wstawienie(plik, tabela);

    assert.ok(
      tresc.includes("...parametryZapisu("),
      "typ nie idzie przez parametryZapisu - kolejnosc kolumn przestala byc pilnowana",
    );
  });
}

test("kazda rodzina ma tyle kolumn zgodnosci, ile parametryZapisu oddaje wartosci", () => {
  // Druga strona tej samej umowy: `parametryZapisu` oddaje `[picks, ...kolumny]`,
  // wiec dolozenie klucza do mapy zgodnosci bez dolozenia kolumny w SQL-u
  // przesuneloby argumenty tak samo jak dolozenie kolumny bez `?`.
  const { pickStoreForFamily } = require("../utils/slotPicks");

  for (const rodzina of Object.keys(COMPAT_COLUMNS)) {
    const { parametryZapisu } = pickStoreForFamily(rodzina);

    assert.equal(
      parametryZapisu({}).length,
      Object.keys(COMPAT_COLUMNS[rodzina].predictions).length + 1,
      `${rodzina}: opis zapisu oddaje inna liczbe wartosci niz ma kolumn`,
    );
  }
});
