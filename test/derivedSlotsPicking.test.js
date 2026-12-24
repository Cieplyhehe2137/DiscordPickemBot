// SLOTU POCHODNEGO SIE NIE TYPUJE.
//
// Jego wartosc wynika z typow gracza w slotach zrodlowych, wiec wlasnej
// informacji nie niesie - przyjecie go byloby policzeniem tego samego
// trafienia dwa razy.
//
// NAJWAZNIEJSZE, CZEGO TU PILNUJEMY: zadeklarowanie slotu pochodnego
// czynilo cala faze NIEMOZLIWA DO WYSLANIA. Limity biora sie ze slotow,
// a walidacja zadala kompletu dla kazdego limitu - wiec gracz dostawal
// "wybierz dokladnie 2" dla pola, ktorego formularz nie pokazuje i ktorego
// z definicji nie wypelnia. To nie jest usterka kosmetyczna: blokuje caly
// format, nie jedno pole.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  isDerivedSlot,
  pickableSlots,
  slotyFazy,
  sprawdzTyp,
  FAZY,
} = require("../utils/eventPickemConfig");

const MODUL = "../web/src/lib/phaseSlots.js";

const POCHODNY = {
  klucz: "semifinalA",
  etykieta: "Polfinal A",
  limit: 2,
  opcjonalny: false,
  unikalnosc: null,
  wchodzi_do: null,
  zrodla: [
    { z: "upperFinalA", bierze: "zwyciezca" },
    { z: "lowerFinalB", bierze: "przegrany" },
  ],
  zadeklarowany: true,
};

const DRABINKA = [...slotyFazy("doubleelim"), POCHODNY];

const LIMITY = Object.fromEntries(DRABINKA.map((s) => [s.klucz, s.limit]));

const KOMPLET = {
  upperFinalA: ["A", "B"],
  lowerFinalA: ["C", "D"],
  upperFinalB: ["E", "F"],
  lowerFinalB: ["G", "H"],
};

test("BEZ SLOTOW walidacja WYMAGA slotu pochodnego - tak bylo i tak byc nie moze", () => {
  // Ten przypadek opisuje BLAD, zeby bylo widac, co dokladnie naprawia
  // przekazanie slotow. Gdyby kiedys ktos przestal je przekazywac, test
  // nizej padnie, a ten zostanie - i powie dlaczego.
  const wynik = sprawdzTyp("doubleelim", LIMITY, KOMPLET);

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /semifinalA/);
});

test("ZE SLOTAMI komplet czterech slotow wystarcza do wyslania", () => {
  assert.deepEqual(sprawdzTyp("doubleelim", LIMITY, KOMPLET, DRABINKA), {
    ok: true,
  });
});

test("SLOT ZADEKLAROWANY, ALE NIE POCHODNY, dalej jest WYMAGANY", () => {
  // Odsiew ma dotyczyc wylacznie pol wyliczanych. Zwykly piaty slot
  // formatu musi byc nadal wymagany, inaczej odsiew zjadlby za duzo.
  const zwykly = { ...POCHODNY, zrodla: [] };

  const wynik = sprawdzTyp(
    "doubleelim",
    LIMITY,
    KOMPLET,
    [...slotyFazy("doubleelim"), zwykly],
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /Polfinal A/);
});

test("TYP W SLOCIE POCHODNYM nie podnosi bledu, ale tez nic nie wnosi", () => {
  // Walidacja ma go PRZEOCZYC, nie odrzucic - odrzucanie zamienialoby stara,
  // zapamietana strone w sciane bledow. Z zapisu wycina go trasa.
  assert.deepEqual(
    sprawdzTyp(
      "doubleelim",
      LIMITY,
      { ...KOMPLET, semifinalA: ["A", "H"] },
      DRABINKA,
    ),
    { ok: true },
  );
});

test("pickableSlots zostawia tylko pola do wpisania", () => {
  assert.deepEqual(
    pickableSlots(DRABINKA).map((s) => s.klucz),
    ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
  );

  assert.deepEqual(pickableSlots(null), []);
  assert.deepEqual(pickableSlots([null, undefined]), []);
});

test("ZADNA DZISIEJSZA FAZA nie traci pola przez ten odsiew", () => {
  for (const faza of FAZY) {
    const sloty = slotyFazy(faza);

    assert.deepEqual(
      pickableSlots(sloty).map((s) => s.klucz),
      sloty.map((s) => s.klucz),
      `${faza}: odsiew zabral pole, ktore gracz ma wypelnic`,
    );
  }
});

test("STRONA I SERWER rozpoznaja slot pochodny TAK SAMO", async () => {
  // Dwie kopie regulu: CommonJS dla bota i API, modul dla strony. Gdyby sie
  // rozjechaly, formularz pokazalby pole, ktorego zapis i tak nie przyjmie.
  const web = await import(MODUL);

  for (const slot of [
    ...DRABINKA,
    { klucz: "x", zrodla: [] },
    { klucz: "y" },
    {},
  ]) {
    assert.equal(
      web.isDerivedSlot(slot),
      isDerivedSlot(slot),
      `${slot.klucz || "(bez klucza)"}: strona i serwer sie nie zgadzaja`,
    );
  }

  assert.deepEqual(
    web.pickableSlots(DRABINKA).map((s) => s.klucz),
    pickableSlots(DRABINKA).map((s) => s.klucz),
  );
});

test("OPIS POCHODNEGO nazywa pole i jego zrodla", async () => {
  const { describeDerivedSlot } = await import(MODUL);

  assert.deepEqual(describeDerivedSlot(POCHODNY, DRABINKA), {
    nazwa: "Polfinal A",
    zrodla: ["Upper Final A", "Lower Final B"],
  });

  // Zrodlo spoza deklaracji: zostaje sam klucz, zeby bylo czego szukac.
  assert.deepEqual(
    describeDerivedSlot(
      { klucz: "k", zrodla: [{ z: "nie-ma", bierze: "zwyciezca" }] },
      DRABINKA,
    ),
    { nazwa: "k", zrodla: ["nie-ma"] },
  );
});

test("FORMULARZ bierze liste pol Z JEDNEGO MIEJSCA", () => {
  // Gdyby warunek gotowosci liczyl wszystkie sloty, a formularz rysowal
  // tylko te do wpisania, przycisk "Zapisz typy" nie odblokowalby sie
  // NIGDY - gracz nie ma jak wypelnic pola, ktorego nie widzi. Tego nie
  // sprawdzi zaden test jednostkowy, bo to JSX, wiec patrzymy na kod.
  const fs = require("node:fs");
  const path = require("node:path");

  const kod = fs
    .readFileSync(
      path.join(__dirname, "..", "web", "src", "pages", "DoubleElimPickemPage.jsx"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(kod, /\{doTypowania\.map\(\(slot\) => \(/, "formularz rysuje inna liste");

  assert.match(
    kod,
    /!doTypowania\.every\(\(slot\) => slotGotowy\(slot, wybory\)\)/,
    "warunek gotowosci liczy sloty, ktorych formularz nie pokazuje",
  );

  assert.doesNotMatch(
    kod,
    /!sloty\.every\(\(slot\) => slotGotowy/,
    "warunek gotowosci wrocil do wszystkich slotow",
  );

  assert.match(kod, /for \(const slot of doTypowania\)/, "zapis sklada inna liste");
});

test("KAZDA SCIEZKA ZAPISU TYPOW przekazuje sloty do walidacji", () => {
  // Bot nie ma zadnego harnessu testowego - jego uchwyty to kod interakcji
  // Discorda. Sabotaz pokazal, ze zabranie `sloty` z wywolania w bocie nie
  // psuje NICZEGO w testach, wiec patrzymy na kod: inaczej ta sciezka
  // cicho wrocilaby do stanu, w ktorym zadeklarowany slot pochodny blokuje
  // wyslanie typow przez Discorda.
  const fs = require("node:fs");
  const path = require("node:path");

  const SCIEZKI = [
    ["handlers", "doubleelim", "submitDoubleElimDropdown.js"],
    ["handlers", "playin", "submitPlayinDropdown.js"],
    ["handlers", "playoffs", "submitPlayoffsDropdown.js"],
    ["handlers", "swiss", "submitSwissDropdown.js"],
    ["server", "routes", "publicPickemDoubleElim.js"],
    ["server", "routes", "publicPickemPlayin.js"],
    ["server", "routes", "publicPickemPlayoffs.js"],
    ["server", "routes", "publicPickemSwiss.js"],
    ["server", "routes", "adminUserPhasePicks.js"],
  ];

  for (const czesci of SCIEZKI) {
    const nazwa = czesci[czesci.length - 1];

    const kod = fs
      .readFileSync(path.join(__dirname, "..", ...czesci), "utf8")
      .replace(/\r\n/g, "\n");

    assert.match(
      kod,
      /await getPhaseSlots\(/,
      `${nazwa} nie czyta slotow fazy`,
    );

    // Wywolanie sprawdzTyp, od nawiasu do domkniecia - zeby sprawdzic
    // ARGUMENTY, a nie samo wystapienie nazwy gdziekolwiek w pliku.
    const start = kod.indexOf("sprawdzTyp(");

    assert.notEqual(start, -1, `${nazwa} nie wola sprawdzTyp`);

    let glebokosc = 0;
    let koniec = start;

    for (let i = kod.indexOf("(", start); i < kod.length; i += 1) {
      if (kod[i] === "(") glebokosc += 1;

      if (kod[i] === ")") {
        glebokosc -= 1;

        if (glebokosc === 0) {
          koniec = i;
          break;
        }
      }
    }

    assert.match(
      kod.slice(start, koniec + 1),
      /\bsloty\b/,
      `${nazwa}: sprawdzTyp bez slotow - slot pochodny bylby WYMAGANY`,
    );
  }
});

test("PUNKTACJA nie liczy slotow pochodnych", () => {
  // Trzecia sciezka tej samej reguly: formularz go nie pokazuje, zapis go
  // nie przyjmuje, a punktacja go nie liczy. Punktow by to nikomu nie dalo
  // (typu w slocie pochodnym nie ma), ale robiloby dwie szkody:
  //
  //   1. ostrzezenie "slot bez stawki" leci w PETLI PO GRACZACH - przy 67
  //      typujacych 67 wpisow w logu na jedno przeliczenie,
  //   2. stawka zadeklarowana slotowi pochodnemu nigdy by sie nie wyplacila,
  //      bo nikt nie ma jak tam trafic - i nic by o tym nie powiedzialo.
  //
  // calculateScores nie ma harnessu testowego (to przebieg po bazie), wiec
  // tak jak doubleElimRates patrzymy na kod.
  const fs = require("node:fs");
  const path = require("node:path");

  const kod = fs
    .readFileSync(
      path.join(__dirname, "..", "handlers", "matches", "calculateScores.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(
    kod,
    /const sloty = pickableSlots\(zadeklarowane\);/,
    "punktacja liczy wszystkie sloty, pochodne takze",
  );

  // Petla po graczach musi chodzic po liscie JUZ ODSIANEJ.
  assert.match(
    kod,
    /for \(const slot of sloty\) \{/,
    "petla punktujaca chodzi po innej liscie niz odsiana",
  );

  assert.doesNotMatch(
    kod,
    /for \(const slot of zadeklarowane\)/,
    "petla punktujaca wrocila do pelnej listy slotow",
  );

  // Stawka tez czytana z odsianej listy - inaczej slot pochodny wrocilby
  // tylna furtka przy wycenie.
  assert.match(
    kod,
    /stawkaSlotu\(sloty, slot\.klucz/,
    "stawka czytana z pelnej listy slotow",
  );
});

test("OSTRZEZENIE O BRAKU STAWKI nie moze dotyczyc slotu pochodnego", () => {
  // Regula wyrazona liczbami, nie tekstem kodu: slot pochodny nie przechodzi
  // przez odsiew, wiec nie ma jak trafic do petli, ktora to ostrzezenie
  // wypisuje. Gdyby odsiew przestal dzialac, padnie to, a nie dopiero log
  // na produkcji.
  const STAWKI_Z_REGULAMINU = [
    "upperFinalA",
    "lowerFinalA",
    "upperFinalB",
    "lowerFinalB",
  ];

  const liczone = pickableSlots(DRABINKA);

  const bezStawki = liczone.filter(
    (slot) =>
      !STAWKI_Z_REGULAMINU.includes(slot.klucz) &&
      !Number.isFinite(slot.punkty),
  );

  assert.deepEqual(
    bezStawki.map((s) => s.klucz),
    [],
    "slot bez stawki w regulaminie trafil do punktacji",
  );
});
