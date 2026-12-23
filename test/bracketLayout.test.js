// Uklad drabinki: sloty fazy ustawione w kolumny wedlug pozycji wejscia.
//
// ETAP 4 PLANU (PLAN_DOUBLE_ELIM_BRACKET.md). Wynik fazy Double Elimination
// pokazywal cztery plaskie listy jedna pod druga - dla dzisiejszego formatu
// to wystarczalo, bo sloty sa rownolegle. Format IEM Krakow 2027 ustawia je
// w HIERARCHII: zwyciezca gornej drabinki wchodzi do polfinalu, przegrany
// finalu gornej do cwiercfinalu. Cztery listy obok siebie nie pokazuja,
// ze jedna pozycja jest dalej w turnieju niz druga.
//
// CZEGO PILNUJE TEN PLIK:
//
//   1. ze `wchodzi_do` NIE WCHODZI do punktacji - to jest cala obietnica
//      tego etapu i jedyna rzecz, ktora moglaby tu popsuc ranking,
//   2. ze slot bez odwzorowania na kolumne bazy jest widoczny jako slot
//      BEZ ZAPISANEGO WYNIKU, a nie jako pusta lista; typy fazy siedza
//      w czterech stalych kolumnach, wiec zadeklarowany slot o innym kluczu
//      nie ma dzis gdzie trzymac wyniku,
//   3. ze kolejnosc kolumn idzie z DEKLARACJI, nie z alfabetu - deklaracja
//      opisuje turniej od najdalszej rundy do najblizszej albo odwrotnie
//      i sortowanie po nazwie by to zniszczylo.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../web/src/lib/bracket.js";

const { slotyFazy, stawkaSlotu } = require("../utils/eventPickemConfig");
const SCORING = require("../rules/scoring");

const WYNIK = {
  upper_final_a: ["FURIA", "G2"],
  lower_final_a: ["Spirit", "MOUZ"],
  upper_final_b: ["Vitality", "NAVI"],
  lower_final_b: ["FaZe", "Liquid"],
};

const TYP = {
  upper_final_a: ["FURIA", "Vitality"],
  lower_final_a: ["Spirit", "NAVI"],
  upper_final_b: ["Vitality", "G2"],
  lower_final_b: ["1win", "Liquid"],
};

// `wchodzi_do` NIE DOTYKA PUNKTACJI

test("wynik punktowy jest identyczny z wchodzi_do i bez niego", async () => {
  // To jest test, ktory plan wpisal wprost dla tego etapu. Pozycja wejscia
  // opisuje, GDZIE druzyna trafia - nie ile jest warta.
  const bez = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2, punkty: 1 },
      { klucz: "lowerFinalA", limit: 2, punkty: 2 },
    ],
  });

  const z = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2, punkty: 1, wchodzi_do: "sf" },
      { klucz: "lowerFinalA", limit: 2, punkty: 2, wchodzi_do: "qf" },
    ],
  });

  for (const klucz of ["upperFinalA", "lowerFinalA"]) {
    assert.equal(
      stawkaSlotu(z, klucz, 99),
      stawkaSlotu(bez, klucz, 99),
      `slot ${klucz}: wchodzi_do zmienilo stawke`,
    );
  }

  // I to samo dla slotow domyslnych, gdzie stawka idzie z regulaminu.
  const zasady = SCORING.zasadyDlaTurnieju(103);
  const domyslne = slotyFazy("doubleelim");

  const zPozycja = slotyFazy("doubleelim", {
    slots: domyslne.map((s) => ({
      klucz: s.klucz,
      limit: s.limit,
      wchodzi_do: "sf",
    })),
  });

  assert.equal(
    stawkaSlotu(zPozycja, "lowerFinalA", zasady.DOUBLE_ELIM.LOWER_FINAL),
    stawkaSlotu(domyslne, "lowerFinalA", zasady.DOUBLE_ELIM.LOWER_FINAL),
  );
});

test("sloty domyslne nie maja pozycji wejscia", async () => {
  // Zadna z szesciu dzisiejszych faz pozycji nie opisuje. Gdyby ktoras
  // dostala, drabinka zaczelaby rysowac kolumny tam, gdzie dotad byla
  // jedna lista - bez zmiany w konfiguracji turnieju.
  const { FAZY } = require("../utils/eventPickemConfig");

  for (const faza of FAZY) {
    for (const slot of slotyFazy(faza)) {
      assert.equal(
        slot.wchodzi_do,
        null,
        `faza ${faza}, slot ${slot.klucz}: dostal pozycje wejscia`,
      );
    }
  }
});

test("pusty napis jako wchodzi_do uniewaznia CALA deklaracje", async () => {
  // "" wygladaloby na ustawione, a drabinka traktowalaby je jak brak pozycji.
  const { DOMYSLNE } = require("../utils/eventPickemConfig");

  assert.deepEqual(
    slotyFazy("doubleelim", {
      slots: [{ klucz: "upperFinalA", limit: 1, wchodzi_do: "" }],
    }).map((s) => s.klucz),
    Object.keys(DOMYSLNE.doubleelim),
  );
});

// UKLAD KOLUMN

test("sloty bez pozycji wejscia staja w JEDNEJ kolumnie bez nazwy", async () => {
  // Tak wyglada kazdy dzisiejszy turniej. Ten sam komponent ma rysowac
  // i to, i Krakow 2027 - bez galezi "jesli to nowy format".
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const kolumny = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: WYNIK,
    prediction: TYP,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(kolumny.length, 1, "sloty bez pozycji rozpadly sie na kolumny");
  assert.equal(kolumny[0].wchodzi_do, null);
  assert.deepEqual(
    kolumny[0].pozycje.map((p) => p.klucz),
    ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
  );
});

test("sloty o tej samej pozycji stoja razem", async () => {
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const kolumny = zbudujDrabinke({
    sloty: slotyFazy("doubleelim", {
      slots: [
        { klucz: "upperFinalA", limit: 2, wchodzi_do: "sf" },
        { klucz: "upperFinalB", limit: 2, wchodzi_do: "sf" },
        { klucz: "lowerFinalA", limit: 2, wchodzi_do: "qf" },
        { klucz: "lowerFinalB", limit: 2, wchodzi_do: "qf" },
      ],
    }),
    results: WYNIK,
    prediction: TYP,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.deepEqual(
    kolumny.map((k) => [k.wchodzi_do, k.pozycje.map((p) => p.klucz)]),
    [
      ["sf", ["upperFinalA", "upperFinalB"]],
      ["qf", ["lowerFinalA", "lowerFinalB"]],
    ],
  );
});

test("kolejnosc kolumn idzie z DEKLARACJI, nie z alfabetu", async () => {
  // "sf" przed "qf" w deklaracji ma zostac "sf" przed "qf" na ekranie,
  // choc alfabetycznie jest odwrotnie.
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const nazwy = (deklaracja) =>
    zbudujDrabinke({
      sloty: slotyFazy("doubleelim", { slots: deklaracja }),
      results: WYNIK,
      prediction: TYP,
      kolumny: KOLUMNY_DOUBLE_ELIM,
    }).map((k) => k.wchodzi_do);

  assert.deepEqual(
    nazwy([
      { klucz: "upperFinalA", limit: 2, wchodzi_do: "sf" },
      { klucz: "lowerFinalA", limit: 2, wchodzi_do: "qf" },
    ]),
    ["sf", "qf"],
  );

  assert.deepEqual(
    nazwy([
      { klucz: "upperFinalA", limit: 2, wchodzi_do: "qf" },
      { klucz: "lowerFinalA", limit: 2, wchodzi_do: "sf" },
    ]),
    ["qf", "sf"],
    "kolejnosc zostala posortowana zamiast wziąć sie z deklaracji",
  );
});

// TRAFIENIA

test("trafienia liczone po NAZWIE, tak jak liczy je serwer", async () => {
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const [kolumna] = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: WYNIK,
    prediction: TYP,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  const wg = Object.fromEntries(kolumna.pozycje.map((p) => [p.klucz, p]));

  // upper_final_a: typ FURIA + Vitality, poprawne FURIA + G2 -> jedno trafienie
  assert.equal(wg.upperFinalA.trafienia, 1);
  assert.deepEqual(wg.upperFinalA.wybrane, [
    { team: "FURIA", hit: true },
    { team: "Vitality", hit: false },
  ]);

  // lower_final_b: typ 1win + Liquid, poprawne FaZe + Liquid -> jedno
  assert.equal(wg.lowerFinalB.trafienia, 1);

  assert.equal(kolumna.trafienia, 4, "suma trafien w kolumnie sie nie zgadza");
  assert.equal(kolumna.postawione, 8, "suma postawionych typow sie nie zgadza");
});

test("brak typu to NIE to samo, co typ nietrafiony", async () => {
  // Na ekranie oba wygladaja jak zero trafien, a znacza co innego: jedno
  // to pomylka, drugie to niewypelniony kupon.
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const [pusty] = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: WYNIK,
    prediction: null,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(pusty.trafienia, 0);
  assert.equal(pusty.postawione, 0, "brak typu policzyl sie jako postawiony");

  const [pudla] = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: WYNIK,
    prediction: { upper_final_a: ["1win", "ENCE"] },
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(pudla.trafienia, 0);
  assert.equal(pudla.postawione, 2, "nietrafione typy zniknely z licznika");
});

// SLOT BEZ MIEJSCA W BAZIE

test("slot bez wlasnej kolumny czyta swoj wynik z postaci po kluczach", async () => {
  // DAWNIEJ BYLO ODWROTNIE. Typy fazy siedzialy w czterech stalych
  // kolumnach, wiec slot o innym kluczu nie mial gdzie trzymac wyniku -
  // dostawal flage `zapisywalny: false`, a ekran o tym pisal.
  //
  // Migracja 0018 dala kolumne `picks` z typem pod kluczem slotu. Miejsce
  // ma juz kazdy slot, flaga zniknela, a dane takiego slotu przychodza
  // POSTACIA PO KLUCZACH - i stad maja byc czytane.
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const [kolumna] = zbudujDrabinke({
    sloty: [
      { klucz: "upperFinalA", etykieta: "Upper Final A", limit: 2 },
      { klucz: "ub_winner", etykieta: "Slot bez kolumny", limit: 1 },
    ],
    results: WYNIK,
    prediction: TYP,
    kolumny: KOLUMNY_DOUBLE_ELIM,
    resultsSloty: { ub_winner: ["Spirit"] },
    predictionSloty: { ub_winner: ["Spirit"] },
  });

  const wg = Object.fromEntries(kolumna.pozycje.map((p) => [p.klucz, p]));

  assert.equal(
    "zapisywalny" in wg.upperFinalA,
    false,
    "flaga zapisywalnosci wrocila, a nie ma juz slotu bez miejsca",
  );

  assert.deepEqual(wg.ub_winner.poprawne, ["Spirit"]);
  assert.deepEqual(wg.ub_winner.wybrane, [{ team: "Spirit", hit: true }]);
  assert.equal(wg.ub_winner.trafienia, 1);
});

test("postac po kluczach WYGRYWA z nazwami kolumn", async () => {
  // Oba zrodla przychodza naraz przez caly czas, odkad API je oddaje.
  // Gdyby wygrywaly kolumny, poprawka zapisana po migracji byla by
  // przykrywana stara zawartoscia kolumny - bez bledu.
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const [kolumna] = zbudujDrabinke({
    sloty: [{ klucz: "upperFinalA", limit: 2 }],
    results: { upper_final_a: ["StareDane"] },
    prediction: { upper_final_a: ["StareDane"] },
    kolumny: KOLUMNY_DOUBLE_ELIM,
    resultsSloty: { upperFinalA: ["Spirit"] },
    predictionSloty: { upperFinalA: ["Spirit"] },
  });

  assert.deepEqual(kolumna.pozycje[0].poprawne, ["Spirit"]);
});

test("slot bez odwzorowania NIE czyta pola o zgadnietej nazwie", async () => {
  // Kusi, zeby przerobic upperFinalA na upper_final_a automatycznie. Wtedy
  // KAZDY zadeklarowany slot dostaje wymyslona nazwe kolumny - a takiej
  // kolumny w bazie nie ma.
  const { zbudujDrabinke } = await import(MODUL);

  const [kolumna] = zbudujDrabinke({
    sloty: slotyFazy("doubleelim", { slots: [{ klucz: "upperFinalA", limit: 2 }] }),
    results: WYNIK,
    prediction: TYP,
    kolumny: {},
  });

  assert.deepEqual(
    kolumna.pozycje[0].poprawne,
    [],
    "slot przeczytal kolumne mimo braku odwzorowania",
  );
});

// BRAK DANYCH

test("brak slotow daje pusta drabinke, a nie wyjatek", async () => {
  const { zbudujDrabinke } = await import(MODUL);

  for (const sloty of [null, undefined, [], "nie tablica", [null], [{}]]) {
    assert.deepEqual(
      zbudujDrabinke({ sloty, results: WYNIK, prediction: TYP }),
      [],
      `sloty=${JSON.stringify(sloty)} wywrocily budowanie`,
    );
  }

  assert.deepEqual(zbudujDrabinke(), []);
  assert.deepEqual(zbudujDrabinke({}), []);
});

test("brak wyniku i typu nie wywraca budowania", async () => {
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const kolumny = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: null,
    prediction: undefined,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(kolumny.length, 1);
  assert.equal(kolumny[0].trafienia, 0);

  for (const p of kolumny[0].pozycje) {
    assert.deepEqual(p.poprawne, []);
    assert.deepEqual(p.wybrane, []);
  }
});

test("dziurawe listy druzyn sa odsiewane", async () => {
  // Niepelny import zostawia null zamiast nazwy. Bez odsiania robi sie
  // z tego kafelek bez napisu.
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const [kolumna] = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: { upper_final_a: ["FURIA", null, ""] },
    prediction: { upper_final_a: [null, "FURIA"] },
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.deepEqual(kolumna.pozycje[0].poprawne, ["FURIA"]);
  assert.deepEqual(kolumna.pozycje[0].wybrane, [{ team: "FURIA", hit: true }]);
});

// CZY W OGOLE POKAZYWAC

test("drabinka bez wyniku i bez typu nie ma co pokazywac", async () => {
  const { zbudujDrabinke, drabinkaMaDane, KOLUMNY_DOUBLE_ELIM } =
    await import(MODUL);

  const pusta = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: null,
    prediction: null,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(drabinkaMaDane(pusta), false, "puste rusztowanie uznano za dane");

  const zWynikiem = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: { upper_final_a: ["FURIA"] },
    prediction: null,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(drabinkaMaDane(zWynikiem), true);

  const samTyp = zbudujDrabinke({
    sloty: slotyFazy("doubleelim"),
    results: null,
    prediction: { upper_final_a: ["FURIA"] },
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.equal(drabinkaMaDane(samTyp), true, "sam typ gracza tez jest dana");
});

test("drabinkaMaDane znosi brak wejscia", async () => {
  const { drabinkaMaDane } = await import(MODUL);

  for (const wejscie of [null, undefined, [], "nie tablica"]) {
    assert.equal(drabinkaMaDane(wejscie), false);
  }
});

// PODPIECIE: SKAD DRABINKA BIERZE DANE

function zrodlo(...czesci) {
  const fs = require("node:fs");
  const path = require("node:path");

  return fs
    .readFileSync(path.join(__dirname, "..", ...czesci), "utf8")
    .replace(/\r\n/g, "\n");
}

test("wynik fazy rysuje drabinke i PODAJE jej odwzorowanie kolumn", () => {
  // Bez `kolumny` kazda pozycja jest niezapisywalna i drabinka nie pokazuje
  // niczego - czyli cala zmiana jest niewidoczna, bez bledu.
  const kod = zrodlo("web", "src", "components", "PhaseResults.jsx");

  assert.match(kod, /import PhaseBracket from "\.\/PhaseBracket\.jsx"/);

  assert.match(
    kod,
    /<PhaseBracket[\s\S]{0,260}?kolumny=\{KOLUMNY_DOUBLE_ELIM\}/,
    "drabinka nie dostaje odwzorowania slot -> kolumna wyniku",
  );

  assert.match(
    kod,
    /<PhaseBracket[\s\S]{0,260}?sloty=\{sloty\}/,
    "drabinka nie dostaje slotow z odpowiedzi serwera",
  );
});

test("wynik fazy ROZPAKOWUJE sloty z odpowiedzi serwera", () => {
  // Gdyby `sloty` nie weszlo do destrukturyzacji, do drabinki szloby
  // undefined i wychodzilaby pusta - znowu bez bledu.
  const kod = zrodlo("web", "src", "components", "PhaseResults.jsx");

  assert.match(kod, /const \{ results, prediction, points, kind, sloty \} = dane;/);
});

test("drabinka ALBO plaskie listy, nigdy oboje naraz", () => {
  // ZMIERZONE NA EKRANIE, nie wymyslone. Pierwsza wersja rysowala drabinke
  // NAD listami zawsze. Dla dzisiejszego formatu drabinka pokazuje dokladnie
  // to samo co listy - sloty sa rownolegle, wiec wychodzi jedna kolumna
  // z czterema pozycjami - i strona IEM Krakow 2026 wypisala kazdy oficjalny
  // wynik DWA RAZY pod rzad. Zaden test tego nie lapal, bo oba widoki byly
  // osobno poprawne.
  const kod = zrodlo("web", "src", "components", "PhaseResults.jsx");

  assert.match(
    kod,
    /\{kind === "doubleelim" && maPozycjeWejscia\(sloty\) && \(/,
    "drabinka nie jest bramkowana pozycjami wejscia",
  );

  assert.match(
    kod,
    /\{kind === "doubleelim" && !maPozycjeWejscia\(sloty\) && \(/,
    "plaskie listy nie chowaja sie, gdy rysuje sie drabinka",
  );

  // Listy zostaja w kodzie - dla kazdego dzisiejszego turnieju to one sa
  // widokiem, a drabinka nie pokazuje sie wcale.
  for (const tytul of [
    "Upper Final A",
    "Lower Final A",
    "Upper Final B",
    "Lower Final B",
  ]) {
    assert.ok(kod.includes(tytul), `znikla plaska lista ${tytul}`);
  }
});

test("dzisiejszy format NIE rysuje drabinki", async () => {
  // Zadna z szesciu faz nie opisuje pozycji wejscia, wiec kazdy istniejacy
  // turniej ma wygladac tak, jak wygladal.
  const { maPozycjeWejscia } = await import(MODUL);
  const { FAZY } = require("../utils/eventPickemConfig");

  for (const faza of FAZY) {
    assert.equal(
      maPozycjeWejscia(slotyFazy(faza)),
      false,
      `faza ${faza} zaczela rysowac drabinke bez zmiany w konfiguracji`,
    );
  }
});

test("format z choc jedna pozycja wejscia rysuje drabinke", async () => {
  const { maPozycjeWejscia } = await import(MODUL);

  assert.equal(
    maPozycjeWejscia(
      slotyFazy("doubleelim", {
        slots: [
          { klucz: "upperFinalA", limit: 1, wchodzi_do: "sf" },
          { klucz: "lowerFinalA", limit: 1 },
        ],
      }),
    ),
    true,
    "jedna pozycja wejscia nie wystarczyla do pokazania drabinki",
  );
});

test("maPozycjeWejscia znosi brak wejscia", async () => {
  const { maPozycjeWejscia } = await import(MODUL);

  for (const sloty of [null, undefined, [], "nie tablica", [null], [{}]]) {
    assert.equal(maPozycjeWejscia(sloty), false);
  }
});

test("trasa wyniku fazy ODDAJE sloty", () => {
  const kod = zrodlo("server", "routes", "publicEvents.js");

  assert.match(
    kod,
    /getPhaseSlots\(pool, event\.guild_id, event\.id, phase\)/,
    "trasa nie pobiera slotow tego turnieju i tej fazy",
  );

  assert.match(kod, /^\s*sloty,$/m, "sloty nie wchodza do odpowiedzi");
});

test("nieudany odczyt slotow NIE chowa oficjalnego wyniku", () => {
  // Wynik fazy da sie pokazac bez drabinki. Gdyby odczyt konfiguracji
  // dzielil los calej trasy, jeden blad w konfiguracji chowalby wynik,
  // ktory jest publiczny i poprawny.
  const kod = zrodlo("server", "routes", "publicEvents.js");

  assert.match(
    kod,
    /try \{\s*if \(typeof getPhaseSlots === "function"\)[\s\S]{0,200}?\} catch/,
    "odczyt slotow nie ma wlasnego catch",
  );
});

test("serwer WSTRZYKUJE getPhaseSlots do trasy publicznej", () => {
  // Trasa sprawdza `typeof getPhaseSlots === "function"`, wiec brak
  // wstrzykniecia nie wywalilby niczego - drabinka po prostu nigdy by sie
  // nie pokazala.
  const kod = zrodlo("server", "app.js");

  assert.match(
    kod,
    /registerPublicEventRoutes\(app, \{[\s\S]{0,500}?getPhaseSlots,/,
    "getPhaseSlots nie jest wstrzykniete do registerPublicEventRoutes",
  );
});

test("drabinka NIE zastepuje formularza typowania", () => {
  // Typowanie przez klikanie w drabinke wymaga skladu per etap - dzis sklad
  // jest jeden na turniej, wiec w pozniejszej rundzie dalo by sie wskazac
  // druzyne, ktora juz odpadla. Komponent ma wiec byc tylko do odczytu.
  const kod = zrodlo("web", "src", "components", "PhaseBracket.jsx");

  for (const zakazane of ["onClick", "onChange", "<button", "<input"]) {
    assert.equal(
      kod.includes(zakazane),
      false,
      `drabinka zawiera ${zakazane}, czyli przestala byc tylko do odczytu`,
    );
  }
});

// STAWKA NA POZYCJI

test("pozycja niesie stawke slotu, gdy jest zadeklarowana", async () => {
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM } = await import(MODUL);

  const [kolumna] = zbudujDrabinke({
    sloty: slotyFazy("doubleelim", {
      slots: [
        { klucz: "upperFinalA", limit: 2, punkty: 3 },
        { klucz: "lowerFinalA", limit: 2 },
      ],
    }),
    results: WYNIK,
    prediction: TYP,
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  const wg = Object.fromEntries(kolumna.pozycje.map((p) => [p.klucz, p]));

  assert.equal(wg.upperFinalA.punkty, 3);
  assert.equal(
    wg.lowerFinalA.punkty,
    null,
    "slot bez wlasnej stawki dostal liczbe, a stawke ma podac regulamin",
  );
});
