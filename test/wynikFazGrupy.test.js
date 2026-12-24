// Grupy formularza OFICJALNEGO WYNIKU fazy: ze slotow turnieju, a nie
// z tablicy wpisanej w komponent.
//
// CALA TEZA TEGO PLIKU, tak samo jak przy formularzu typow: dla kazdego
// turnieju, jaki dzis istnieje, formularz ma pokazac DOKLADNIE to, co
// pokazywal. Zaden turniej nie ma w bazie zadeklarowanych slotow, wiec
// konfiguracja oddaje sloty domyslne - i z nich musi wyjsc ta sama lista
// grup, w tej samej kolejnosci, z tymi samymi limitami i tymi samymi
// podpisami.
//
// Z JEDNYM WYJATKIEM, ktory jest NAPRAWA, nie regresja: grupy Double Elim
// nie mialy pola `kluczNapisu`, a render wolal `t(grupa.kluczNapisu)`.
// translate() oddaje klucz, gdy napisu nie zna, wiec wychodzilo `undefined`,
// a React renderuje to jako nic. Formularz oficjalnego wyniku Double Elim
// mial CZTERY GRUPY BEZ PODPISU - i akurat te cztery sa nieodroznialne bez
// nazwy (Upper/Lower Final A/B). Pomylka w nich wpisuje zly wynik oficjalny
// i przelicza punkty calej fazy wszystkim.
//
// Ten formularz jest grozniejszy od formularza typow: bez oficjalnego wyniku
// NIE MA CZEGO PUNKTOWAC, wiec format niewidoczny tutaj nie przyzna ani
// punktu, choc gracze go obstawili.

const test = require("node:test");
const assert = require("node:assert/strict");

const { FAZY, slotyFazy } = require("../utils/eventPickemConfig");

const MODUL = "../web/src/lib/phaseSlots.js";
const NAZWY = "../web/src/lib/phaseLabels.js";
const SLOWNIKI_MODUL = "../web/src/i18n/index.js";

// TABLICA SPRZED ZMIANY, przepisana co do znaku z PhaseResultsAdmin.jsx.
// Trzymana tutaj, a nie czytana z komponentu, bo test ma pilnowac starego
// zachowania takze wtedy, gdy komponentu juz nie da sie o nie zapytac.
const GRUPY_PRZED_ZMIANA = {
  stage1: [
    { klucz: "x3_0", kluczNapisu: "phaseResults.teams30", limit: 2 },
    { klucz: "x0_3", kluczNapisu: "phaseResults.teams03", limit: 2 },
    { klucz: "advancing", kluczNapisu: "phaseResults.advancing", limit: 6 },
  ],
  playin: [
    { klucz: "teams", kluczNapisu: "phaseResults.advancingTeams", limit: 8 },
  ],
  playoffs: [
    {
      klucz: "semifinalists",
      kluczNapisu: "phaseResults.semifinalists",
      limit: 4,
    },
    { klucz: "finalists", kluczNapisu: "phaseResults.finalists", limit: 2 },
    { klucz: "winner", kluczNapisu: "phaseResults.winner", limit: 1 },
    { klucz: "third", kluczNapisu: "admin.group.thirdOptional", limit: 1 },
  ],
  doubleelim: [
    { klucz: "upperFinalA", etykieta: "Upper Final A", limit: 2 },
    { klucz: "lowerFinalA", etykieta: "Lower Final A", limit: 2 },
    { klucz: "upperFinalB", etykieta: "Upper Final B", limit: 2 },
    { klucz: "lowerFinalB", etykieta: "Lower Final B", limit: 2 },
  ],
};

// Swiss 2 i 3 mialy identyczny uklad co Swiss 1 - tak samo jak w komponencie.
GRUPY_PRZED_ZMIANA.stage2 = GRUPY_PRZED_ZMIANA.stage1;
GRUPY_PRZED_ZMIANA.stage3 = GRUPY_PRZED_ZMIANA.stage1;

/** Slot taki, jaki oddaje konfiguracja - z polami, ktorych formularz uzywa. */
function slot(klucz, limit, extra = {}) {
  return {
    klucz,
    etykieta: null,
    limit,
    opcjonalny: false,
    unikalnosc: null,
    wchodzi_do: null,
    zrodla: [],
    zadeklarowany: true,
    ...extra,
  };
}

test("ZAPAS daje te same klucze, kolejnosc i limity, co tablica sprzed zmiany", async () => {
  const { grupyWyniku } = await import(MODUL);

  for (const faza of FAZY) {
    const teraz = grupyWyniku(faza, null);
    const przed = GRUPY_PRZED_ZMIANA[faza];

    assert.deepEqual(
      teraz.map((g) => [g.klucz, g.limit]),
      przed.map((g) => [g.klucz, g.limit]),
      `${faza}: zmienil sie zestaw, kolejnosc albo limit grup`,
    );
  }
});

test("ZAPAS zgadza sie ze slotami domyslnymi z konfiguracji", async () => {
  // Zapas w froncie jest KOPIA tabel z utils/eventPickemConfig.js, bo front
  // nie moze zaimportowac modulu rozmawiajacego z baza. W tescie oba pliki
  // da sie wczytac naraz - i tylko tu rozjazd tej kopii wyjdzie na jaw.
  const { grupyWyniku } = await import(MODUL);

  for (const faza of FAZY) {
    const zKonfiguracji = slotyFazy(faza);

    assert.deepEqual(
      grupyWyniku(faza, null).map((g) => [g.klucz, g.limit, g.opcjonalny]),
      zKonfiguracji.map((s) => [s.klucz, s.limit, s.opcjonalny]),
      `${faza}: kopia w froncie rozjechala sie z konfiguracja`,
    );
  }
});

test("PODPISY POL sa identyczne jak przed zmiana - we wszystkich jezykach", async () => {
  const { grupyWyniku } = await import(MODUL);
  const { etykietaPolaWyniku } = await import(NAZWY);
  const { SLOWNIKI, createTranslator } = await import(SLOWNIKI_MODUL);

  // Prawdziwe slowniki, nie atrapa: przy `third` chodzi o to, ze zlozenie
  // "3. miejsce" + "(opcjonalne)" daje DOKLADNIE ten sam napis, co dawny
  // jeden klucz admin.group.thirdOptional. Atrapa oddajaca klucz by tego
  // nie pokazala.
  for (const jezyk of Object.keys(SLOWNIKI)) {
    const t = createTranslator(jezyk, SLOWNIKI);

    for (const faza of FAZY) {
      // Double Elim ma wlasny test nizej - tam podpisu NIE BYLO.
      if (faza === "doubleelim") continue;

      const przed = GRUPY_PRZED_ZMIANA[faza];

      grupyWyniku(faza, null).forEach((grupa, i) => {
        assert.equal(
          etykietaPolaWyniku(grupa, t),
          t(przed[i].kluczNapisu),
          `${jezyk}/${faza}/${grupa.klucz}: podpis pola sie zmienil`,
        );
      });
    }
  }
});

test("DOUBLE ELIM dostaje podpisy, ktorych wczesniej NIE BYLO", async () => {
  const { grupyWyniku } = await import(MODUL);
  const { etykietaPolaWyniku } = await import(NAZWY);
  const { SLOWNIKI, createTranslator } = await import(SLOWNIKI_MODUL);

  const t = createTranslator("pl", SLOWNIKI);

  // Tak liczyl podpis stary render: t(grupa.kluczNapisu), a tego pola grupy
  // Double Elim nie mialy.
  for (const przed of GRUPY_PRZED_ZMIANA.doubleelim) {
    assert.equal(
      t(przed.kluczNapisu),
      undefined,
      `${przed.klucz}: stary render MIAL podpis, teza tego testu jest zla`,
    );
  }

  assert.deepEqual(
    grupyWyniku("doubleelim", null).map((g) => etykietaPolaWyniku(g, t)),
    ["Upper Final A", "Lower Final A", "Upper Final B", "Lower Final B"],
    "grupy Double Elim nadal nie maja podpisow",
  );
});

test("ZADEKLAROWANE SLOTY decyduja o kolejnosci, nazwach i limitach", async () => {
  const { grupyWyniku } = await import(MODUL);
  const { etykietaPolaWyniku } = await import(NAZWY);
  const { SLOWNIKI, createTranslator } = await import(SLOWNIKI_MODUL);

  const t = createTranslator("pl", SLOWNIKI);

  const sloty = [
    slot("lowerFinalB", 3, { etykieta: "Dolny final B" }),
    slot("upperFinalA", 1, { etykieta: "Gorny final A" }),
  ];

  const grupy = grupyWyniku("doubleelim", sloty);

  assert.deepEqual(
    grupy.map((g) => [g.klucz, g.limit]),
    [
      ["lowerFinalB", 3],
      ["upperFinalA", 1],
    ],
    "kolejnosc albo limit nie poszly za deklaracja",
  );

  // Nazwa ZNANEJ grupy nadal idzie z tlumaczenia, nie z deklaracji - inaczej
  // napis przetlumaczony na piec jezykow zamienilby sie na jednojezyczny.
  assert.deepEqual(
    grupy.map((g) => etykietaPolaWyniku(g, t)),
    ["Lower Final B", "Upper Final A"],
    "deklaracja nadpisala nazwe, ktora kod zna",
  );
});

test("KLUCZ, KTOREGO KOD NIE ZNA, dostaje nazwe z deklaracji", async () => {
  const { grupyWyniku } = await import(MODUL);
  const { etykietaPolaWyniku } = await import(NAZWY);
  const { SLOWNIKI, createTranslator } = await import(SLOWNIKI_MODUL);

  const t = createTranslator("pl", SLOWNIKI);

  const grupy = grupyWyniku("doubleelim", [
    slot("semifinalA", 2, { etykieta: "Polfinal A" }),
    slot("lowerQuarter", 4),
  ]);

  assert.equal(
    etykietaPolaWyniku(grupy[0], t),
    "Polfinal A",
    "nazwa z deklaracji nie trafila do podpisu",
  );

  // Slot bez etykiety: zostaje sam klucz. Brzydko, ale widac, ktore to pole -
  // a konfiguracja i tak etykiete zawsze wypelnia.
  assert.equal(etykietaPolaWyniku(grupy[1], t), "lowerQuarter");
});

test("KLUCZ WYSYLANY DO ZAPISU to klucz slotu, nie nazwa z audytu", async () => {
  const { grupyWyniku } = await import(MODUL);

  // `third` jest jedyna grupa, ktorej nazwa w audycie (third_place) rozni sie
  // od klucza zapisu (third), wiec tylko na niej te pomylke widac. Zapis
  // przyjmuje `third`; wyslanie `third_place` to oficjalny wynik BEZ trzeciego
  // miejsca - cicho, bo reszta grup zapisze sie normalnie.
  //
  // Ta sama pomylka w druga strone (szukanie dotychczasowej wartosci po
  // kluczu zamiast po nazwie audytu) otwieralaby pole puste - patrz
  // panelGrupyFormularza.test.js.
  const [grupa] = grupyWyniku("playoffs", [slot("third", 1)]);

  assert.equal(grupa.klucz, "third", "do zapisu poszlaby nazwa z audytu");
  assert.equal(grupa.kind, "third_place", "nazwa z audytu przepadla");
});

test("OPCJONALNOSC idzie za slotem, nie za jedna wpisana grupa", async () => {
  const { grupyWyniku } = await import(MODUL);
  const { etykietaPolaWyniku } = await import(NAZWY);
  const { SLOWNIKI, createTranslator } = await import(SLOWNIKI_MODUL);

  const t = createTranslator("pl", SLOWNIKI);
  const dopisek = t("admin.group.optionalSuffix");

  // Grupa INNA niz `third` oznaczona jako opcjonalna tez dostaje dopisek.
  const [zwyciezca] = grupyWyniku("playoffs", [
    slot("winner", 1, { opcjonalny: true }),
  ]);

  assert.ok(
    etykietaPolaWyniku(zwyciezca, t).endsWith(dopisek),
    "opcjonalna grupa spoza playoffs/third nie dostala dopisku",
  );

  // I odwrotnie: `third` zadeklarowany jako obowiazkowy dopisku NIE dostaje.
  const [trzecie] = grupyWyniku("playoffs", [
    slot("third", 1, { opcjonalny: false }),
  ]);

  assert.ok(
    !etykietaPolaWyniku(trzecie, t).includes(dopisek),
    "obowiazkowa grupa dostala dopisek (opcjonalne)",
  );
});

test("NIEZNANA FAZA nie wywraca formularza", async () => {
  const { grupyWyniku } = await import(MODUL);

  // Komponent robi `grupyWyniku(...) || []`, wiec null jest tu w porzadku -
  // chodzi o to, zeby nie polecial wyjatek.
  assert.equal(grupyWyniku("nie-ma-takiej", null), null);
  assert.equal(grupyWyniku("nie-ma-takiej", undefined), null);
});
