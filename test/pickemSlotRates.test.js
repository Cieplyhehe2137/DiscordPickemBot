// Stawki punktowe per slot: z konfiguracji turnieju, a w jej braku z regulaminu.
//
// ETAP 3 PLANU (PLAN_DOUBLE_ELIM_BRACKET.md). Etap 2 dal slotom wlasna
// rozlacznosc, ten daje im wlasna STAWKE - zeby pozycja wejscia do playoffow
// mogla byc warta tyle, ile jest trudna, bez dopisywania galezi w kodzie
// dla kazdego turnieju.
//
// CZEGO PILNUJE TEN PLIK NAJMOCNIEJ. Stawka jest liczba, wiec kazdy blad tutaj
// psuje sie BEZ ZADNEGO KOMUNIKATU - nie jako awaria, tylko jako inny ranking:
//
//   1. zadeklarowana stawka czytana dla NIE TEGO slotu (klucz konfiguracji
//      rozjechany z kolumna bazy) - istniejacy doubleElimRates tego NIE lapie,
//      bo jego regex paruje kolumne ze stawka DOMYSLNA, a nie z kluczem,
//   2. ujemna albo ogromna stawka przyjeta z konfiguracji - "-5" odejmowaloby
//      punkty za TRAFIONY typ, a "1e9" wywracaloby ranking jedna literowka,
//   3. zadeklarowana stawka wchodzaca w miejsce wersjonowanej domyslnej tam,
//      gdzie nikt niczego nie deklarowal - czyli ciche przepisanie Krakowa.
//
// Istniejacy test/doubleElimRates.test.js zostaje nietkniety i musi przechodzic
// bez zmian: to on pilnuje, ze Krakow 2026 nadal nalicza 157 pkt, a nie 215.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SCORING = require("../rules/scoring");

const {
  DOMYSLNE,
  FAZY,
  getPhaseSlots,
  slotyFazy,
  stawkaSlotu,
} = require("../utils/eventPickemConfig");

function zrodloLiczenia() {
  return fs
    .readFileSync(
      path.join(__dirname, "..", "handlers", "matches", "calculateScores.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");
}

function blokDoubleElim() {
  const kod = zrodloLiczenia();

  const start = kod.indexOf("DELETE FROM doubleelim_scores");
  const koniec = kod.indexOf("INSERT INTO doubleelim_scores");

  assert.ok(start > 0 && koniec > start, "nie znalazlem bloku double elimination");

  return kod.slice(start, koniec);
}

function atrapaPuli(wiersze = []) {
  const zapytania = [];

  return {
    zapytania,
    async query(sql, params) {
      zapytania.push({ sql, params });

      return [wiersze, []];
    },
  };
}

// KLUCZ KONFIGURACJI MUSI PASOWAC DO KOLUMNY BAZY

test("typ i stawka ida z TEGO SAMEGO slotu", () => {
  // TEGO NIE SPRAWDZA doubleElimRates. Dawniej liczenie mialo cztery
  // wypisane bloki i dalo sie w nich pomylic kolumne ze slotem:
  // `cleanList(p.upper_final_a)` obok `stawkaSlotu(sloty, "lowerFinalA")`
  // czytalo zadeklarowana stawke nie tego slotu i nie dawalo bledu.
  //
  // Od migracji 0018 liczenie idzie PETLA po slotach, wiec rozjazd nie jest
  // juz kwestia uwagi przy czterech kopiach - musi padac jedna nazwa
  // zmiennej. Test pilnuje wlasnie tego: typ, wynik i stawka biora sie
  // z `slot.klucz`, a nie z niczego wpisanego obok.
  const blok = blokDoubleElim();

  assert.match(blok, /for \(const slot of sloty\) \{/, "liczenie nie idzie petla po slotach");
  assert.match(blok, /cleanList\(wynikFazy\[slot\.klucz\]\)/);
  assert.match(blok, /cleanList\(typ\[slot\.klucz\]\)/);
  assert.match(blok, /stawkaSlotu\(sloty, slot\.klucz,/);

  // Zaden klucz slotu nie moze juz byc wpisany w liczeniu z reki - to
  // wlasnie tak powstawal rozjazd.
  for (const klucz of slotyFazy("doubleelim").map((s) => s.klucz)) {
    assert.equal(
      new RegExp(`stawkaSlotu\\(sloty, "${klucz}"`).test(blok),
      false,
      `stawka slotu ${klucz} znowu jest brana po nazwie wpisanej w kod`,
    );
  }
});

test("liczenie przechodzi po WSZYSTKICH slotach fazy, nie po czterech", () => {
  // Gdyby petla chodzila po czterech starych kluczach zamiast po slotach,
  // format Krakowa 2027 liczylby sie tylko w tej czesci, ktora sie w nich
  // miesci - bez bledu.
  const blok = blokDoubleElim();

  assert.equal(
    /for \(const slot of \[/.test(blok),
    false,
    "petla chodzi po liscie wpisanej w kod, a nie po slotach fazy",
  );

  // Lista bierze sie z konfiguracji turnieju - wszystko jedno, czy
  // wywolanie stoi w jednej linii, czy jest zlamane. Z pelnej listy
  // odpada POTEM dokladnie jedna rzecz: sloty POCHODNE, ktorych gracz nie
  // ma jak wytypowac (patrz derivedSlotsPicking).
  assert.match(
    blok,
    /await getPhaseSlots\(\s*pool,\s*guildId,\s*eventId,\s*"doubleelim",?\s*\)/,
    "sloty nie pochodza z konfiguracji tego turnieju",
  );

  // ZADEKLAROWANY SLOT, KTORY NIE JEST POCHODNY, MUSI SIE LICZYC. To jest
  // sedno tego testu: odsiew ma zabierac tylko pola wyliczane, a nie
  // wszystko, czego nie ma wsrod czterech starych kluczy.
  assert.equal(
    /pickableSlots\(zadeklarowane\)/.test(blok),
    true,
    "odsiew nie jest tym, o ktorym mowa w derivedSlotsPicking",
  );

  assert.equal(
    /\bslotyFazy\b|\bDOMYSLNE\b/.test(blok),
    false,
    "liczenie wrocilo do slotow domyslnych zamiast konfiguracji turnieju",
  );
});

test("stawka domyslna nadal idzie z regulaminu TEGO turnieju", () => {
  // Drugi argument kazdego wywolania to stawka domyslna. Gdyby ktos wstawil
  // tam plaskie SCORING.DOUBLE_ELIM, Krakow zaczalby liczyc sie dzisiejszymi
  // stawkami. Istniejacy doubleElimRates tez tego pilnuje - tutaj sprawdzamy
  // to na NOWYM ksztalcie wywolania.
  const blok = blokDoubleElim();

  const domyslne = [
    ...blok.matchAll(/\w+: (zasady\.DOUBLE_ELIM\.\w+),/g),
  ].map((m) => m[1]);

  assert.deepEqual(domyslne, [
    "zasady.DOUBLE_ELIM.UPPER_FINAL",
    "zasady.DOUBLE_ELIM.LOWER_FINAL",
    "zasady.DOUBLE_ELIM.UPPER_FINAL",
    "zasady.DOUBLE_ELIM.LOWER_FINAL",
  ]);

  assert.equal(
    /SCORING\.DOUBLE_ELIM/.test(blok),
    false,
    "blok czyta plaskie SCORING.DOUBLE_ELIM, czyli stawki na dzis",
  );
});

test("liczenie pyta o sloty TEGO turnieju i TEJ fazy", () => {
  // Pobranie slotow innego turnieju albo innej fazy daje stawki, ktorych
  // nikt tu nie zadeklarowal - znowu bez bledu, za to z innym rankingiem.
  assert.match(
    blokDoubleElim(),
    /getPhaseSlots\(\s*pool,\s*guildId,\s*eventId,\s*"doubleelim",?\s*\)/,
    "blok nie pobiera slotow tego turnieju",
  );
});

// ZAKRES STAWKI

const ZLE_STAWKI = [-1, -0.5, 101, 1e9, Infinity, -Infinity, NaN, "duzo"];

test("stawka spoza zakresu uniewaznia CALA deklaracje", () => {
  for (const punkty of ZLE_STAWKI) {
    const klucze = slotyFazy("doubleelim", {
      slots: [{ klucz: "upperFinalA", limit: 1, punkty }],
    }).map((s) => s.klucz);

    assert.deepEqual(
      klucze,
      Object.keys(DOMYSLNE.doubleelim),
      `punkty=${String(punkty)}: deklaracja zostala przyjeta, a nie powinna`,
    );
  }
});

test("stawka null znaczy NIE PODANO, a nie zero", () => {
  // W JSON-ie null to naturalny sposob na brak wartosci, wiec ma wracac do
  // regulaminu - tak samo jak pominiecie klucza. Zamiana go na zero dawalaby
  // slot wart nic, mimo ze nikt zera nie wpisal.
  const sloty = slotyFazy("doubleelim", {
    slots: [{ klucz: "upperFinalA", limit: 1, punkty: null }],
  });

  assert.equal(sloty.length, 1, "null odrzucil cala deklaracje");
  assert.equal(Number.isFinite(sloty[0].punkty), false, "null stal sie zerem");
});

test("wartosci, ktore Number() zamienia na liczbe, sa ODRZUCANE", () => {
  // To jest blad, ktory ten etap wykryl we wlasnej walidacji z etapu 1.
  // `Number(null)`, `Number("")`, `Number([])` daja 0, a `Number(true)` daje 1 -
  // wszystkie przechodzily przez sprawdzenie zakresu i stawaly sie wartoscia,
  // ktorej nikt nie wpisal. Przy stawce znaczylo to slot wart zero zamiast
  // siegniecia po regulamin, przy limicie - slot bez wyboru.
  for (const udawana of ["", "  ", [], [5], true, false, {}]) {
    assert.deepEqual(
      slotyFazy("doubleelim", {
        slots: [{ klucz: "upperFinalA", limit: 1, punkty: udawana }],
      }).map((s) => s.klucz),
      Object.keys(DOMYSLNE.doubleelim),
      `punkty=${JSON.stringify(udawana)} zostalo przyjete jako liczba`,
    );

    assert.deepEqual(
      slotyFazy("doubleelim", {
        slots: [{ klucz: "upperFinalA", limit: udawana }],
      }).map((s) => s.klucz),
      Object.keys(DOMYSLNE.doubleelim),
      `limit=${JSON.stringify(udawana)} zostalo przyjete jako liczba`,
    );
  }

  // Napis z liczba tez nie przechodzi - konfiguracja ma trzymac liczby.
  assert.deepEqual(
    slotyFazy("doubleelim", { slots: [{ klucz: "upperFinalA", limit: "2" }] }).map(
      (s) => s.klucz,
    ),
    Object.keys(DOMYSLNE.doubleelim),
    'limit="2" zostal przyjety jako liczba',
  );
});

test("limit null nie staje sie zerem, tylko uniewaznia deklaracje", () => {
  // Limit MUSI byc podany - slot bez limitu nie ma sensu, wiec tu null nie
  // moze znaczyc "nie podano", inaczej dostalibysmy slot bez wyboru.
  assert.deepEqual(
    slotyFazy("doubleelim", { slots: [{ klucz: "upperFinalA", limit: null }] }).map(
      (s) => s.klucz,
    ),
    Object.keys(DOMYSLNE.doubleelim),
  );
});

test("stawka zero jest poprawna, bo to swiadoma decyzja", () => {
  // Slot wart zero punktow ma sens: pole pomocnicze, ktore sluzy rysowaniu
  // drabinki, a nie punktacji. Odrzucenie zera zmuszaloby do udawania.
  const sloty = slotyFazy("doubleelim", {
    slots: [{ klucz: "upperFinalB", limit: 1, punkty: 0 }],
  });

  assert.equal(sloty.length, 1);
  assert.equal(sloty[0].punkty, 0);
});

test("granice zakresu sa przyjmowane", () => {
  for (const punkty of [0, 1, 2, 100, 2.5]) {
    const sloty = slotyFazy("doubleelim", {
      slots: [{ klucz: "upperFinalA", limit: 1, punkty }],
    });

    assert.equal(sloty.length, 1, `punkty=${punkty} zostalo odrzucone`);
    assert.equal(sloty[0].punkty, punkty);
  }
});

test("brak stawki NIE jest zerem - slot nie ma wtedy klucza punkty", () => {
  // Rozroznienie jest tu cala rzecza: brak znaczy "uzyj regulaminu",
  // a zero znaczy "nie placimy za to nic". Gdyby brak zapadal na zero,
  // kazdy turniej bez deklaracji przestalby naliczac cokolwiek.
  const sloty = slotyFazy("doubleelim", {
    slots: [{ klucz: "upperFinalA", limit: 1 }],
  });

  assert.equal("punkty" in sloty[0], false);
  assert.equal(Number.isFinite(sloty[0].punkty), false);
});

test("sloty domyslne nie maja wlasnej stawki", () => {
  // Gdyby ktorys ja mial, wchodzilby przed wersjonowana stawke z regulaminu
  // i omijal zasadyDlaTurnieju - czyli dokladnie to, czemu etap 3 ma
  // zapobiegac.
  for (const faza of FAZY) {
    for (const slot of slotyFazy(faza)) {
      assert.equal(
        Number.isFinite(slot.punkty),
        false,
        `faza ${faza}, slot ${slot.klucz}: ma wlasna stawke, a nie powinien`,
      );
    }
  }
});

// ODCZYT SLOTOW Z BAZY

test("getPhaseSlots oddaje sloty zadeklarowane w bazie", async () => {
  const pula = atrapaPuli([
    {
      config: {
        slots: [
          { klucz: "upperFinalA", limit: 1, punkty: 4 },
          { klucz: "lowerFinalA", limit: 1, punkty: 3 },
        ],
      },
    },
  ]);

  const sloty = await getPhaseSlots(pula, "1", 1, "doubleelim");

  assert.deepEqual(
    sloty.map((s) => [s.klucz, s.punkty]),
    [
      ["upperFinalA", 4],
      ["lowerFinalA", 3],
    ],
  );
});

test("getPhaseSlots bez deklaracji oddaje sloty domyslne", async () => {
  const sloty = await getPhaseSlots(atrapaPuli([]), "1", 1, "doubleelim");

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    Object.keys(DOMYSLNE.doubleelim),
  );

  for (const slot of sloty) {
    assert.equal(Number.isFinite(slot.punkty), false);
  }
});

test("getPhaseSlots czyta config zapisany jako NAPIS", async () => {
  // Sterownik potrafi oddac kolumne JSON jako tekst. Bez parsowania
  // deklaracja po prostu znika i turniej cicho wraca do slotow domyslnych.
  const pula = atrapaPuli([
    { config: JSON.stringify({ slots: [{ klucz: "upperFinalA", limit: 2, punkty: 7 }] }) },
  ]);

  const sloty = await getPhaseSlots(pula, "1", 1, "doubleelim");

  assert.deepEqual(sloty.map((s) => [s.klucz, s.punkty]), [["upperFinalA", 7]]);
});

test("getPhaseSlots znosi popsuty JSON bez wywracania sie", async () => {
  const pula = atrapaPuli([{ config: "{to nie jest json" }]);

  const sloty = await getPhaseSlots(pula, "1", 1, "doubleelim");

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    Object.keys(DOMYSLNE.doubleelim),
  );
});

test("getPhaseSlots dla nieznanej fazy daje pusta liste", async () => {
  for (const faza of ["nie_ma_takiej", null, undefined, ""]) {
    assert.deepEqual(
      await getPhaseSlots(atrapaPuli([]), "1", 1, faza),
      [],
      `faza ${String(faza)} cos zwrocila`,
    );
  }
});

test("getPhaseSlots pyta o TEN turniej, te gildie i te faze", async () => {
  const pula = atrapaPuli([]);

  await getPhaseSlots(pula, "999", 77, "playoffs");

  assert.equal(pula.zapytania.length, 1, "liczba zapytan sie zmienila");
  assert.deepEqual(pula.zapytania[0].params, ["999", 77, "playoffs"]);
});

// SAMO ROZSTRZYGANIE STAWKI
//
// TE TESTY ISTNIEJA, BO SABOTAZ POKAZAL LUKE. Pierwsza wersja etapu trzymala
// to rozstrzygniecie jako domkniecie wewnatrz calculateScores, a testy
// przepisywaly te sama logike u siebie. Podmiana ciala na `return domyslna`,
// czyli zamiana calej funkcji tego etapu w atrape, PRZECHODZILA przez komplet
// testow - bo sprawdzaly swoja kopie, a nie kod liczacy punkty.

test("zadeklarowana stawka wchodzi zamiast domyslnej", () => {
  const sloty = [{ klucz: "upperFinalA", limit: 1, punkty: 7 }];

  assert.equal(stawkaSlotu(sloty, "upperFinalA", 2), 7);
});

test("brak zadeklarowanej stawki siega po domyslna", () => {
  const sloty = [{ klucz: "upperFinalA", limit: 1 }];

  assert.equal(stawkaSlotu(sloty, "upperFinalA", 2), 2);
});

test("zadeklarowane ZERO to stawka, a nie brak stawki", () => {
  // `slot?.punkty ?? domyslna` zdawaloby tu egzamin pozornie, ale zero jest
  // falsy tylko dla ||; dla ?? przechodzi. Sedno: zero MUSI wygrac
  // z domyslna, bo ktos je swiadomie wpisal.
  const sloty = [{ klucz: "upperFinalA", limit: 1, punkty: 0 }];

  assert.equal(stawkaSlotu(sloty, "upperFinalA", 2), 0, "zero zostalo potraktowane jak brak");
});

test("brak stawki NIE zapada na zero", () => {
  // Odwrotny blad: `slot?.punkty ?? 0` daje zero kazdemu turniejowi bez
  // deklaracji, czyli caly dzisiejszy ruch przestaje naliczac punkty.
  const sloty = slotyFazy("doubleelim");

  for (const slot of sloty) {
    assert.equal(
      stawkaSlotu(sloty, slot.klucz, 2),
      2,
      `slot ${slot.klucz} dostal zero zamiast stawki domyslnej`,
    );
  }
});

test("nieznany klucz slotu siega po domyslna", () => {
  assert.equal(stawkaSlotu([{ klucz: "upperFinalA", punkty: 7 }], "nie_ma", 2), 2);
});

test("brak slotow nie wywraca rozstrzygania", () => {
  for (const sloty of [null, undefined, [], "nie tablica", [null], [{}]]) {
    assert.equal(
      stawkaSlotu(sloty, "upperFinalA", 3),
      3,
      `sloty=${JSON.stringify(sloty)} wywrocily rozstrzyganie`,
    );
  }
});

test("liczy sie slot o TYM kluczu, a nie pierwszy z brzegu", () => {
  const sloty = [
    { klucz: "upperFinalA", limit: 1, punkty: 7 },
    { klucz: "lowerFinalA", limit: 1, punkty: 9 },
  ];

  assert.equal(stawkaSlotu(sloty, "lowerFinalA", 2), 9);
  assert.equal(stawkaSlotu(sloty, "upperFinalA", 2), 7);
});

// REGULAMIN KRAKOWA ZOSTAJE NIETKNIETY

test("Krakow 2026 bez deklaracji nadal liczy oba finaly po 1 pkt", () => {
  // Cala tresc obietnicy etapu 3: stawka per slot nie rusza wersjonowania.
  // Krakow ma id 88 i naliczyl 157 pkt - nie wolno go przepisac na 215.
  const sloty = slotyFazy("doubleelim");
  const zasady = SCORING.zasadyDlaTurnieju(88);

  assert.equal(stawkaSlotu(sloty, "upperFinalA", zasady.DOUBLE_ELIM.UPPER_FINAL), 1);
  assert.equal(stawkaSlotu(sloty, "lowerFinalA", zasady.DOUBLE_ELIM.LOWER_FINAL), 1);
  assert.equal(stawkaSlotu(sloty, "upperFinalB", zasady.DOUBLE_ELIM.UPPER_FINAL), 1);
  assert.equal(stawkaSlotu(sloty, "lowerFinalB", zasady.DOUBLE_ELIM.LOWER_FINAL), 1);
});

test("turniej za progiem bez deklaracji dostaje nowe stawki regulaminu", () => {
  const sloty = slotyFazy("doubleelim");
  const zasady = SCORING.zasadyDlaTurnieju(103);

  assert.equal(stawkaSlotu(sloty, "upperFinalA", zasady.DOUBLE_ELIM.UPPER_FINAL), 1);
  assert.equal(stawkaSlotu(sloty, "lowerFinalA", zasady.DOUBLE_ELIM.LOWER_FINAL), 2);
});

test("zadeklarowana stawka wygrywa z regulaminem", () => {
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2, punkty: 5 },
      { klucz: "lowerFinalA", limit: 2 },
      { klucz: "upperFinalB", limit: 2 },
      { klucz: "lowerFinalB", limit: 2 },
    ],
  });

  const zasady = SCORING.zasadyDlaTurnieju(103);

  assert.equal(stawkaSlotu(sloty, "upperFinalA", zasady.DOUBLE_ELIM.UPPER_FINAL), 5);

  // Slot BEZ wlasnej stawki w tej samej deklaracji nadal bierze regulamin.
  assert.equal(stawkaSlotu(sloty, "lowerFinalA", zasady.DOUBLE_ELIM.LOWER_FINAL), 2);
});
