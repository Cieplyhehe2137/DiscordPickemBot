// UPORZADKOWANY WYNIK FAZY: pierwsza druzyna na liscie to zwyciezca slotu.
//
// PO CO. Slot pochodny ma brac druzyne z wyniku innego slotu
// (`zrodla: [{ z, bierze }]`), a wynik fazy zapisuje UCZESTNIKOW, nie
// zwyciezce - "upper_final_a" to po prostu "Spirit, G2". Dopoki kolejnosc nic
// nie znaczyla, `bierze: "zwyciezca"` nie mialo z czego sie wyliczyc.
//
// CZYM TO MOZE SIE ZEPSUC - i dlaczego kazdy z ponizszych testow istnieje:
//
//   1. Zgadywaniem. Slot wpisany jako czworka nie wskazuje JEDNEGO
//      przegranego, a zgadniety zwyciezca wpisuje zla druzyne do oficjalnego
//      wyniku nastepnej fazy i przelicza punkty wszystkim. Dlatego
//      resolveSource oddaje null wszedzie tam, gdzie nie da sie odpowiedziec
//      uczciwie.
//
//   2. Objeciem zasada czegos wiecej niz trzeba. Zasada dotyczy WYLACZNIE
//      slotow, z ktorych ktos bierze. Zaden dzisiejszy turniej nie deklaruje
//      zrodel, wiec dla kazdego z nich nie zmienia sie nic - i to tez jest
//      tu sprawdzone.
//
//   3. Rozjazdem kopii. Front nie moze zaimportowac modulu rozmawiajacego
//      z baza, wiec orderedSlotKeys istnieje dwa razy. Test wczytuje oba
//      pliki naraz.
//
// CZEGO TA ZMIANA NIE RUSZA: PUNKTOW. Wszystkie cztery fazy licza punkty
// przynaleznoscia (`includes`), nie pozycja, wiec odwrocenie wyniku nie moze
// przyznac ani odebrac punktu. Klasyfikacja kazdego turnieju jest zamrozona,
// wiec to jest tu najwazniejsze zdanie.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  FAZY,
  orderedSlotKeys,
  resolveSource,
  slotyFazy,
} = require("../utils/eventPickemConfig");

const MODUL = "../web/src/lib/phaseSlots.js";

/** Slot taki, jaki oddaje konfiguracja. */
function slot(klucz, zrodla = []) {
  return {
    klucz,
    etykieta: null,
    limit: 2,
    opcjonalny: false,
    unikalnosc: null,
    wchodzi_do: null,
    zrodla,
    zadeklarowany: true,
  };
}

test("ZWYCIEZCA to pierwsza druzyna listy", () => {
  assert.equal(resolveSource(["Spirit", "G2"], "zwyciezca"), "Spirit");

  // Slot o limicie 1 (zwyciezca turnieju) tez ma zwyciezce.
  assert.equal(resolveSource(["Vitality"], "zwyciezca"), "Vitality");

  // Nazwy przychodza z tekstowej kolumny, wiec spacje i puste wpisy odpadaja.
  assert.equal(resolveSource(["  Spirit  ", "G2"], "zwyciezca"), "Spirit");
  assert.equal(resolveSource(["", "G2"], "zwyciezca"), "G2");
});

test("PRZEGRANY ma sens TYLKO dla pary", () => {
  assert.equal(resolveSource(["Spirit", "G2"], "przegrany"), "G2");

  // Czworka nie wskazuje jednego przegranego. Druga pozycja bylaby
  // ZGADYWANIEM, wiec uczciwa odpowiedzia jest brak odpowiedzi.
  assert.equal(resolveSource(["A", "B", "C", "D"], "przegrany"), null);

  // Pojedyncza druzyna nie ma przegranego.
  assert.equal(resolveSource(["Vitality"], "przegrany"), null);
});

test("BRAK WYNIKU i bledne wejscie oddaja null, nie wyjatek", () => {
  for (const puste of [[], null, undefined, "Spirit, G2", 7, {}]) {
    assert.equal(resolveSource(puste, "zwyciezca"), null, String(puste));
    assert.equal(resolveSource(puste, "przegrany"), null, String(puste));
  }

  // Czesc wyniku, ktorej nie znamy - zasada jej nie obejmuje.
  assert.equal(resolveSource(["Spirit", "G2"], "finalista"), null);
  assert.equal(resolveSource(["Spirit", "G2"], undefined), null);
});

test("UPORZADKOWANE SA TYLKO sloty, z ktorych ktos bierze", () => {
  const sloty = [
    slot("upperFinalA"),
    slot("lowerFinalA"),
    slot("semifinalA", [{ z: "upperFinalA", bierze: "zwyciezca" }]),
    slot("lowerQuarter", [
      { z: "upperFinalA", bierze: "przegrany" },
      { z: "lowerFinalA", bierze: "zwyciezca" },
    ]),
  ];

  assert.deepEqual(
    [...orderedSlotKeys(sloty)].sort(),
    ["lowerFinalA", "upperFinalA"],
    "zrodlem jest slot, NA KTORY wskazuje zrodlo, a nie ten, ktory je deklaruje",
  );

  assert.deepEqual([...orderedSlotKeys([slot("a"), slot("b")])], []);
  assert.deepEqual([...orderedSlotKeys(null)], []);
});

test("ZADEN DZISIEJSZY TURNIEJ nie dostaje uporzadkowanego slotu", async () => {
  // Sloty domyslne nie niosa zrodel, a zadna konfiguracja na produkcji ich
  // nie deklaruje - wiec w panelu nie pojawia sie ani jedna linijka wiecej.
  const { grupyWyniku } = await import(MODUL);

  for (const faza of FAZY) {
    assert.deepEqual(
      grupyWyniku(faza, slotyFazy(faza)).map((g) => g.ordered),
      slotyFazy(faza).map(() => false),
      `${faza}: slot domyslny zostal uznany za uporzadkowany`,
    );

    assert.ok(
      grupyWyniku(faza, null).every((g) => g.ordered === false),
      `${faza}: zapas oznaczyl slot jako uporzadkowany`,
    );
  }
});

test("PANEL oznacza uporzadkowany slot po deklaracji", async () => {
  const { grupyWyniku } = await import(MODUL);

  const grupy = grupyWyniku("doubleelim", [
    slot("upperFinalA"),
    slot("semifinalA", [{ z: "upperFinalA", bierze: "zwyciezca" }]),
  ]);

  assert.deepEqual(
    grupy.map((g) => [g.klucz, g.ordered]),
    [
      ["upperFinalA", true],
      ["semifinalA", false],
    ],
  );
});

test("KOPIA orderedSlotKeys w froncie zgadza sie z konfiguracja", async () => {
  const front = await import(MODUL);

  const przypadki = [
    [],
    [slot("a")],
    [slot("a"), slot("b", [{ z: "a", bierze: "zwyciezca" }])],
    [
      slot("a", [{ z: "b", bierze: "przegrany" }]),
      slot("b", [{ z: "c", bierze: "zwyciezca" }]),
      slot("c"),
    ],
    [{ klucz: "bez-zrodel" }],
    null,
  ];

  for (const sloty of przypadki) {
    assert.deepEqual(
      [...front.orderedSlotKeys(sloty)].sort(),
      [...orderedSlotKeys(sloty)].sort(),
      `kopia w froncie rozjechala sie dla ${JSON.stringify(sloty)}`,
    );
  }
});

test("PUNKTACJA NIE PATRZY NA POZYCJE - odwrocony wynik daje tyle samo", () => {
  // Arytmetyka PRZEPISANA z handlers/matches/calculateScores.js: typ dostaje
  // punkt za KAZDA druzyne, ktora jest w wyniku, bez wzgledu na to, gdzie
  // stoi.
  //
  // UWAGA, CZEGO TEN TEST NIE ROBI: nie pilnuje tamtego pliku. Skoro
  // arytmetyka jest tu przepisana, zmiana punktacji na pozycyjna przejdzie
  // obok niego. To jest ZAPIS ZASADY, zeby bylo czarno na bialym, na czym
  // opiera sie zdanie "uporzadkowanie nie rusza punktow" - sprawdzone osobno
  // porownaniem roznicowym na danych produkcyjnych (6515 grup typow, zero
  // rozjazdow po odwroceniu kazdego wyniku).
  const punkty = (typ, wynik, stawka) =>
    typ.reduce((suma, t) => suma + (wynik.includes(t) ? stawka : 0), 0);

  const typ = ["Spirit", "G2"];
  const wynik = ["Spirit", "G2"];

  assert.equal(punkty(typ, wynik, 3), punkty(typ, [...wynik].reverse(), 3));
  assert.equal(punkty(typ, wynik, 3), 6);
});
