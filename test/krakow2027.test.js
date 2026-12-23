// Kraków 2027 jako konfiguracja - etap 5 planu (PLAN_DOUBLE_ELIM_BRACKET.md).
//
// CO PLAN OBIECYWAŁ, A CZEGO NIE DA SIĘ DOTRZYMAĆ
//
// Etap 5 brzmiał: "sam wiersz konfiguracji dla turnieju, ZERO ZMIAN W KODZIE",
// a tabelka w sekcji 1 nazywała sloty `ub_winner`, `ub_final_loser`
// i `lb_advancing`. Sprawdzone: na tych kluczach format nie działa, bo typy
// fazy siedzą w CZTERECH STAŁYCH KOLUMNACH (upper_final_a, lower_final_a,
// upper_final_b, lower_final_b), po jednej na klucz domyślny.
//
//   - gracz: sprawdzTyp pyta o grupę, której formularz nie przysyła, więc
//     każdy zapis leci błędem i fazy nie da się wytypować,
//   - administrator: savePhasePrediction iteruje po kolumnach, więc typ
//     wpisany za gracza wchodzi jako puste napisy i PRZEPADA BEZ BŁĘDU.
//
// Dlatego etap 5 przywraca niezmiennik z sekcji 3 planu ("konfiguracja nie
// może wprowadzić grupy, której dana faza nie zna") i wyraża Kraków 2027 na
// kluczach, które faza zna. Klucz jest nazwą MIEJSCA W BAZIE; nazwą dla
// człowieka jest `etykieta`, i to ona stoi na ekranie.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  slotyFazy,
  sprawdzTyp,
  sprawdzWynik,
  stawkaSlotu,
} = require("../utils/eventPickemConfig");

const MODUL_DRABINKI = "../web/src/lib/bracket.js";
const MODUL_SLOTOW = "../web/src/lib/phaseSlots.js";

// WIERSZ KONFIGURACJI DLA KRAKOWA 2027
//
// Dokładnie to, co trafia do event_pickem_phases.config dla fazy doubleelim.
// Trzy sloty zamiast czterech: czwarty nie jest wymieniony, więc go nie ma.
const KRAKOW_2027 = {
  slots: [
    {
      klucz: "upperFinalA",
      etykieta: "Zwycięzca Upper Bracket",
      limit: 1,
      punkty: 12,
      unikalnosc: "awans",
      wchodzi_do: "Półfinał",
    },
    {
      klucz: "lowerFinalA",
      etykieta: "Przegrany finału Upper Bracket",
      limit: 1,
      punkty: 8,
      unikalnosc: "awans",
      wchodzi_do: "Ćwierćfinał",
    },
    {
      klucz: "upperFinalB",
      etykieta: "Awansujące z Lower Bracket",
      limit: 4,
      punkty: 4,
      unikalnosc: "awans",
      wchodzi_do: "Ćwierćfinał",
    },
  ],
};

const SLOTY = slotyFazy("doubleelim", KRAKOW_2027);

const LIMITY = Object.fromEntries(SLOTY.map((s) => [s.klucz, s.limit]));

const TYP_POPRAWNY = {
  upperFinalA: ["Spirit"],
  lowerFinalA: ["G2"],
  upperFinalB: ["FURIA", "Astralis", "MOUZ", "Falcons"],
};

// FORMAT WCHODZI W CAŁOŚCI

test("deklaracja Krakowa 2027 jest przyjmowana", () => {
  assert.deepEqual(
    SLOTY.map((s) => s.klucz),
    ["upperFinalA", "lowerFinalA", "upperFinalB"],
    "deklaracja odpadla i wrocily sloty domyslne",
  );

  assert.deepEqual(
    SLOTY.map((s) => s.limit),
    [1, 1, 4],
  );

  assert.deepEqual(SLOTY.map((s) => s.etykieta), [
    "Zwycięzca Upper Bracket",
    "Przegrany finału Upper Bracket",
    "Awansujące z Lower Bracket",
  ]);

  assert.ok(
    SLOTY.every((s) => s.zadeklarowany),
    "sloty nie sa oznaczone jako pochodzace z deklaracji",
  );
});

test("czwarty slot domyslny ZNIKA, skoro deklaracja go nie wymienia", () => {
  // Bez tego formularz pokazywalby czwarte pole z limitem 2 (bo `?? 2`),
  // zadal dwoch druzyn do zapisu i jeszcze liczyl za nie punkty.
  assert.equal(LIMITY.lowerFinalB, undefined);
  assert.equal(SLOTY.length, 3);
});

test("TEN SAM format na kluczach z planu jest ODRZUCANY", () => {
  // Tabelka z sekcji 1 planu, co do znaku. Zadna z tych kolumn nie istnieje.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "ub_winner", etykieta: "Zwycięzca UB", limit: 1 },
      { klucz: "ub_final_loser", etykieta: "Przegrany finału UB", limit: 1 },
      { klucz: "lb_advancing", etykieta: "Awans z LB", limit: 4 },
    ],
  });

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
    "format bez miejsca w bazie zostal przyjety",
  );
});

// TYPOWANIE

test("typ zgodny z formatem przechodzi", () => {
  const wynik = sprawdzTyp("doubleelim", LIMITY, TYP_POPRAWNY, SLOTY);

  assert.equal(wynik.ok, true, wynik.blad);
});

test("zla liczba druzyn jest odrzucana NAZWA Z DEKLARACJI", () => {
  const wynik = sprawdzTyp(
    "doubleelim",
    LIMITY,
    { ...TYP_POPRAWNY, upperFinalA: ["Spirit", "G2"] },
    SLOTY,
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /Zwycięzca Upper Bracket/);
  assert.match(wynik.blad, /1/);
});

test("ta sama druzyna dwa razy jest odrzucana", () => {
  // Wszystkie trzy sloty sa w grupie "awans", wiec druzyna moze wejsc
  // tylko raz w calej fazie.
  const wynik = sprawdzTyp(
    "doubleelim",
    LIMITY,
    { ...TYP_POPRAWNY, lowerFinalA: ["Spirit"] },
    SLOTY,
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /więcej niż jednej kategorii/);
});

test("sciezka admina czyta ten sam format", () => {
  assert.equal(sprawdzWynik("doubleelim", LIMITY, TYP_POPRAWNY, SLOTY).ok, true);
});

// PUNKTY

test("stawki ida z deklaracji, nie z regulaminu", () => {
  assert.equal(stawkaSlotu(SLOTY, "upperFinalA", 99), 12);
  assert.equal(stawkaSlotu(SLOTY, "lowerFinalA", 99), 8);
  assert.equal(stawkaSlotu(SLOTY, "upperFinalB", 99), 4);
});

test("slot spoza deklaracji spada do stawki z regulaminu", () => {
  assert.equal(stawkaSlotu(SLOTY, "lowerFinalB", 99), 99);
});

// DRABINKA

test("drabinka rysuje dwie rundy w kolejnosci z deklaracji", async () => {
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM, maPozycjeWejscia } =
    await import(MODUL_DRABINKI);

  assert.equal(maPozycjeWejscia(SLOTY), true);

  const kolumny = zbudujDrabinke({
    sloty: SLOTY,
    results: {
      upper_final_a: ["Spirit"],
      lower_final_a: ["G2"],
      upper_final_b: ["FURIA", "Astralis", "MOUZ", "Falcons"],
    },
    prediction: {
      upper_final_a: ["Spirit"],
      lower_final_a: ["Vitality"],
      upper_final_b: ["FURIA", "Astralis", "MOUZ", "Falcons"],
    },
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.deepEqual(
    kolumny.map((k) => k.wchodzi_do),
    ["Półfinał", "Ćwierćfinał"],
    "kolumny poszly alfabetycznie zamiast za deklaracja",
  );

  assert.deepEqual(kolumny.map((k) => k.pozycje.length), [1, 2]);

  // Trafione: Spirit + cztery z Lower Bracket. Nietrafione: Vitality.
  assert.equal(kolumny[0].trafienia, 1);
  assert.equal(kolumny[1].trafienia, 4);

  assert.ok(
    kolumny.every((k) => k.pozycje.every((p) => p.zapisywalny)),
    "ktorys slot nie ma gdzie trzymac typu",
  );
});

// FORMULARZ: TA SAMA REGUŁA ROZŁĄCZNOŚCI, CO NA SERWERZE
//
// Formularz blokuje drużyny sam, bo musi to zrobić ZANIM gracz kliknie
// zapis. To druga implementacja reguły serwera i właśnie dlatego jest tu
// zestawiona z serwerową: gdyby się rozjechały, formularz przepuszczałby
// typ, który serwer odrzuca, albo blokował wybór, który serwer przyjmie.

test("blokada formularza zgadza sie z sprawdzTyp, druzyna po druzynie", async () => {
  const { zajetaWTejSamejGrupie } = await import(MODUL_SLOTOW);

  const druzyny = ["Spirit", "G2", "FURIA", "Astralis", "MOUZ", "Falcons", "Vitality"];

  let zablokowanych = 0;
  let sprawdzonych = 0;

  // Gracz ma juz czesc typu; pytamy o kazda wolna pozycje w kazdym slocie.
  const wybory = {
    upperFinalA: ["Spirit"],
    lowerFinalA: [],
    upperFinalB: ["FURIA"],
  };

  for (const slot of SLOTY) {
    for (const team of druzyny) {
      if ((wybory[slot.klucz] || []).includes(team)) continue;

      sprawdzonych++;

      const blokuje = zajetaWTejSamejGrupie(SLOTY, wybory, slot, team);

      if (blokuje) zablokowanych++;

      // Co powiedzialby serwer, gdyby gracz dolozyl te druzyne i dopelnil
      // reszte? Budujemy komplet i patrzymy, czy odpada na ROZLACZNOSCI.
      const proba = {
        upperFinalA: [...wybory.upperFinalA],
        lowerFinalA: [...wybory.lowerFinalA],
        upperFinalB: [...wybory.upperFinalB],
      };

      // Slot pod probe dostaje DOKLADNIE tyle druzyn, ile wynosi limit,
      // z `team` w srodku. Zwykle dolozenie przepelnialoby slot o limicie 1
      // i serwer odrzucalby probe na LICZBIE, nigdy nie dochodzac do
      // rozlacznosci - a to ja tu porownujemy.
      proba[slot.klucz] = [...proba[slot.klucz], team].slice(-slot.limit);

      // Dopelniacze nie moga same tworzyc powtorki, bo wtedy test mierzylby
      // wlasny zapas zamiast odpowiedzi na pytanie o `team`.
      const uzyte = new Set(Object.values(proba).flat());

      const zapas = ["3DMAX", "Aurora", "B8", "FaZe", "Heroic", "Liquid"].filter(
        (nazwa) => !uzyte.has(nazwa),
      );

      for (const s of SLOTY) {
        while (proba[s.klucz].length < s.limit) proba[s.klucz].push(zapas.pop());
      }

      const wynik = sprawdzTyp("doubleelim", LIMITY, proba, SLOTY);

      const serwerOdrzuca =
        !wynik.ok && /więcej niż jednej kategorii/.test(wynik.blad);

      assert.equal(
        blokuje,
        serwerOdrzuca,
        `rozjazd na ${slot.klucz} / ${team}: formularz ${
          blokuje ? "blokuje" : "przepuszcza"
        }, serwer ${serwerOdrzuca ? "odrzuca" : "przyjmuje"}`,
      );
    }
  }

  assert.ok(sprawdzonych >= 18, `za malo przypadkow: ${sprawdzonych}`);
  assert.ok(zablokowanych > 0, "zadna druzyna nie byla blokowana - test nic nie sprawdzil");
});

test("slot BEZ grupy nie jest blokowany przez zadna druzyne", async () => {
  const { zajetaWTejSamejGrupie } = await import(MODUL_SLOTOW);

  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 1, unikalnosc: "awans" },
      { klucz: "lowerFinalA", limit: 1, unikalnosc: null },
    ],
  });

  const wybory = { upperFinalA: ["Spirit"], lowerFinalA: [] };

  assert.equal(
    zajetaWTejSamejGrupie(sloty, wybory, sloty[1], "Spirit"),
    false,
    "slot bez grupy zostal objety rozlacznoscia",
  );
});

test("komplet slotu: opcjonalny moze byc pusty, zwykly nie", async () => {
  const { slotGotowy } = await import(MODUL_SLOTOW);

  assert.equal(slotGotowy(SLOTY[0], { upperFinalA: [] }), false);
  assert.equal(slotGotowy(SLOTY[0], { upperFinalA: ["Spirit"] }), true);
  assert.equal(slotGotowy(SLOTY[2], { upperFinalB: ["A", "B"] }), false);

  const opcjonalny = { klucz: "x", limit: 2, opcjonalny: true };

  assert.equal(slotGotowy(opcjonalny, { x: [] }), true);
  assert.equal(slotGotowy(opcjonalny, { x: ["A"] }), false);
  assert.equal(slotGotowy(opcjonalny, { x: ["A", "B"] }), true);
});

// PUNKTACJA NIE ZALEŻY OD POZYCJI WEJŚCIA

test("wynik punktowy jest identyczny z wchodzi_do i bez niego", () => {
  const bez = slotyFazy("doubleelim", {
    slots: KRAKOW_2027.slots.map(({ wchodzi_do, ...reszta }) => reszta),
  });

  for (const klucz of ["upperFinalA", "lowerFinalA", "upperFinalB"]) {
    assert.equal(stawkaSlotu(SLOTY, klucz, 99), stawkaSlotu(bez, klucz, 99));
  }

  assert.equal(
    sprawdzTyp("doubleelim", LIMITY, TYP_POPRAWNY, bez).ok,
    sprawdzTyp("doubleelim", LIMITY, TYP_POPRAWNY, SLOTY).ok,
  );
});
