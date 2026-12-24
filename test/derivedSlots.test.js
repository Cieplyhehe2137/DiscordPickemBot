// SLOTY POCHODNE: wartosc wyliczana z wynikow slotow zrodlowych.
//
// Slot pochodny nie ma wlasnej wartosci - jego druzyny wynikaja z tego, kto
// wygral albo przegral gdzie indziej. Dlatego serwer liczy go przy KAZDYM
// zapisie i nadpisuje tym, co przyszlo w zadaniu.
//
// CZYM TO MOZE SIE ZEPSUC:
//
//   1. Przyjeciem wartosci od klienta. Panel moglby wyslac zwyciezce
//      sprzecznego z wynikiem slotu zrodlowego, a oficjalny wynik fazy
//      przeczylby sam sobie.
//   2. Policzeniem raz. Poprawka w slocie zrodlowym musi przejsc przez cala
//      drabinke, inaczej polfinal zostaje z druzyna, ktora juz nie wygrala.
//   3. Zla kolejnoscia liczenia. Zrodlo samo moze byc slotem pochodnym
//      (cwiercfinal -> polfinal -> final), wiec jedno przejscie po liscie
//      w kolejnosci deklaracji liczyloby final ze starego polfinalu.
//   4. Zapetleniem. Cykli nie przepuszcza walidacja deklaracji, ale ta
//      funkcja dostaje sloty takze z bazy, gdzie deklaracje mogla zapisac
//      starsza wersja kodu.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  deriveSlotResults,
  isDerivedSlot,
} = require("../utils/eventPickemConfig");

const MODUL = "../web/src/lib/phaseSlots.js";
const NAZWY = "../web/src/lib/phaseLabels.js";

function slot(klucz, limit, zrodla = []) {
  return { klucz, etykieta: null, limit, opcjonalny: false, zrodla };
}

/** Drabinka: dwa finaly -> polfinal -> final. */
const DRABINKA = [
  slot("upperFinalA", 2),
  slot("lowerFinalB", 2),
  slot("semifinalA", 2, [
    { z: "upperFinalA", bierze: "zwyciezca" },
    { z: "lowerFinalB", bierze: "przegrany" },
  ]),
  slot("final", 1, [{ z: "semifinalA", bierze: "zwyciezca" }]),
];

const WYNIK = {
  upperFinalA: ["Spirit", "G2"],
  lowerFinalB: ["MOUZ", "Falcons"],
};

test("POCHODNY liczy sie ze zwyciezcy i przegranego zrodel", () => {
  const pelne = deriveSlotResults(DRABINKA, WYNIK);

  assert.deepEqual(pelne.semifinalA, ["Spirit", "Falcons"]);
});

test("LANCUCH liczy sie w dobrej kolejnosci, nie w kolejnosci deklaracji", () => {
  // `final` stoi w deklaracji PO `semifinalA`, ale zalezy od niego - a gdyby
  // liczenie szlo po prostu po liscie, final wziolby wartosc sprzed
  // policzenia polfinalu, czyli pustke.
  assert.deepEqual(deriveSlotResults(DRABINKA, WYNIK).final, ["Spirit"]);

  // To samo przy deklaracji zapisanej w odwrotnej kolejnosci.
  const odwrotnie = [...DRABINKA].reverse();

  assert.deepEqual(deriveSlotResults(odwrotnie, WYNIK).final, ["Spirit"]);
});

test("POCHODNY NADPISUJE to, co przyszlo w zadaniu", () => {
  const zPodstawiona = { ...WYNIK, semifinalA: ["FaZe", "Astralis"] };

  assert.deepEqual(
    deriveSlotResults(DRABINKA, zPodstawiona).semifinalA,
    ["Spirit", "Falcons"],
    "wartosc od klienta przezyla wyliczenie",
  );
});

test("ZRODLO BEZ WYNIKU nie wnosi nic - wynik wpisuje sie etapami", () => {
  // Sam gorny final: polfinal ma dopiero jedna druzyne, a nie zero i nie blad.
  const czesciowy = deriveSlotResults(DRABINKA, {
    upperFinalA: ["Spirit", "G2"],
  });

  assert.deepEqual(czesciowy.semifinalA, ["Spirit"]);
  assert.deepEqual(czesciowy.final, ["Spirit"]);

  // Nic nie wpisane: pochodne sa puste, bez wyjatku.
  const pusty = deriveSlotResults(DRABINKA, {});

  assert.deepEqual(pusty.semifinalA, []);
  assert.deepEqual(pusty.final, []);
});

test("PRZEGRANY NIEROZSTRZYGNIETY nie wnosi nic", () => {
  // Trzy druzyny w zrodle - "przegrany" nie wskazuje jednej z nich.
  const wynik = deriveSlotResults(DRABINKA, {
    upperFinalA: ["Spirit", "G2"],
    lowerFinalB: ["MOUZ", "Falcons", "FaZe"],
  });

  assert.deepEqual(wynik.semifinalA, ["Spirit"]);
});

test("TA SAMA DRUZYNA Z DWOCH ZRODEL wchodzi raz", () => {
  const sloty = [
    slot("a", 2),
    slot("b", 2),
    slot("pochodny", 2, [
      { z: "a", bierze: "zwyciezca" },
      { z: "b", bierze: "zwyciezca" },
    ]),
  ];

  const wynik = deriveSlotResults(sloty, { a: ["Spirit"], b: ["Spirit"] });

  assert.deepEqual(wynik.pochodny, ["Spirit"]);
});

test("LIMIT SLOTU przycina wyliczona liste", () => {
  const sloty = [
    slot("a", 2),
    slot("b", 2),
    slot("jedno", 1, [
      { z: "a", bierze: "zwyciezca" },
      { z: "b", bierze: "zwyciezca" },
    ]),
  ];

  assert.deepEqual(
    deriveSlotResults(sloty, { a: ["Spirit"], b: ["G2"] }).jedno,
    ["Spirit"],
  );
});

test("SLOTY WPISYWANE RECZNIE zostaja nietkniete", () => {
  const pelne = deriveSlotResults(DRABINKA, WYNIK);

  assert.deepEqual(pelne.upperFinalA, WYNIK.upperFinalA);
  assert.deepEqual(pelne.lowerFinalB, WYNIK.lowerFinalB);

  // Klucz, ktorego nie ma w slotach, tez przechodzi bez zmian - zapis moze
  // niesc pola spoza deklaracji (np. z poprzedniej wersji formatu).
  assert.deepEqual(
    deriveSlotResults(DRABINKA, { ...WYNIK, obcy: ["X"] }).obcy,
    ["X"],
  );
});

test("WYNIK ZE STAREJ KOLUMNY, po przecinku, tez sie liczy", () => {
  // Kolumny wynikow sa tekstowe, wiec zrodlo moze przyjsc jako "A, B".
  assert.deepEqual(
    deriveSlotResults(DRABINKA, {
      upperFinalA: "Spirit, G2",
      lowerFinalB: "MOUZ, Falcons",
    }).semifinalA,
    ["Spirit", "Falcons"],
  );
});

test("CYKL W DEKLARACJI nie zawiesza liczenia", () => {
  const cykl = [
    slot("a", 1, [{ z: "b", bierze: "zwyciezca" }]),
    slot("b", 1, [{ z: "a", bierze: "zwyciezca" }]),
  ];

  // Chodzi tylko o to, ze funkcja WRACA. Co wyjdzie, jest bez znaczenia -
  // takiej deklaracji walidacja i tak nie przepusci.
  const wynik = deriveSlotResults(cykl, {});

  assert.ok(Array.isArray(wynik.a));
  assert.ok(Array.isArray(wynik.b));
});

test("ZLE WEJSCIE nie wywraca liczenia", () => {
  for (const sloty of [null, undefined, [], [null], [{}]]) {
    assert.deepEqual(deriveSlotResults(sloty, { a: ["X"] }), { a: ["X"] });
  }

  assert.deepEqual(deriveSlotResults(DRABINKA, null).semifinalA, []);
});

test("isDerivedSlot rozpoznaje slot po zrodlach", () => {
  assert.equal(isDerivedSlot(slot("a", 1)), false);
  assert.equal(isDerivedSlot(slot("a", 1, [{ z: "b", bierze: "zwyciezca" }])), true);
  assert.equal(isDerivedSlot(null), false);
  assert.equal(isDerivedSlot({}), false);
});

test("PANEL oznacza pole pochodne i niesie jego zrodla", async () => {
  const { grupyWyniku } = await import(MODUL);

  const grupy = grupyWyniku("doubleelim", DRABINKA);

  assert.deepEqual(
    grupy.map((g) => [g.klucz, g.derived]),
    [
      ["upperFinalA", false],
      ["lowerFinalB", false],
      ["semifinalA", true],
      ["final", true],
    ],
  );

  assert.deepEqual(
    grupy.find((g) => g.klucz === "semifinalA").zrodla,
    DRABINKA[2].zrodla,
    "bez zrodel panel nie napisze, z czego pole sie liczy",
  );
});

test("ZADEN DZISIEJSZY TURNIEJ nie dostaje pola pochodnego", async () => {
  const { grupyWyniku } = await import(MODUL);
  const { FAZY, slotyFazy } = require("../utils/eventPickemConfig");

  for (const faza of FAZY) {
    assert.ok(
      grupyWyniku(faza, slotyFazy(faza)).every((g) => g.derived === false),
      `${faza}: slot domyslny zostal uznany za pochodny`,
    );

    assert.ok(
      grupyWyniku(faza, null).every((g) => g.derived === false),
      `${faza}: zapas oznaczyl pole jako pochodne`,
    );
  }
});

test("OPIS ZRODEL mowi, z czego pole sie liczy", async () => {
  const { describeSources } = await import(NAZWY);
  const { grupyWyniku } = await import(MODUL);
  const { SLOWNIKI, createTranslator } = await import("../web/src/i18n/index.js");

  const t = createTranslator("pl", SLOWNIKI);
  const grupy = grupyWyniku("doubleelim", DRABINKA);
  const pochodny = grupy.find((g) => g.klucz === "semifinalA");

  assert.equal(
    describeSources(pochodny.zrodla, grupy, t),
    "Upper Final A (zwycięzca), Lower Final B (przegrany)",
  );

  // Zrodlo spoza deklaracji: zostaje sam klucz, zeby bylo czego szukac.
  assert.equal(
    describeSources([{ z: "nie-ma-takiego", bierze: "zwyciezca" }], grupy, t),
    "nie-ma-takiego (zwycięzca)",
  );

  assert.equal(describeSources([], grupy, t), "");
  assert.equal(describeSources(null, grupy, t), "");
});
