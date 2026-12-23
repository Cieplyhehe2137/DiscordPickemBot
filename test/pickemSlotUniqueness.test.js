// Unikalnosc jako NAZWA GRUPY zamiast booleana na calej fazie.
//
// ETAP 2 PLANU (PLAN_DOUBLE_ELIM_BRACKET.md) i wedlug samego planu etap
// NAJWYZSZEGO RYZYKA, bo rusza regule, ktora decyduje o przyjeciu albo
// odrzuceniu KAZDEGO typu w kazdej fazie.
//
// PO CO TA ZMIANA. Dotad faza miala jeden boolean: albo kategorie sa
// rozlaczne (Swiss, Play-In, Double Elim), albo jest hierarchia (Playoffs,
// gdzie finalista MUSI byc polfinalista). Obie reguly sa poprawne i obie sa
// potrzebne, ale byly przypisane do CALEJ FAZY, wiec faza musiala wybrac
// jedna. Format IEM Krakow 2027 potrzebuje obu naraz: pozycje wejscia do
// playoffow sa rozlaczne, a dalsze rundy nadal sa hierarchia. Dopoki
// unikalnosc jest booleanem per faza, takiego formatu nie da sie opisac -
// niezaleznie od tego, ile slotow dolozymy.
//
// CZEGO TEN PLIK PILNUJE NAJMOCNIEJ: ze dla szesciu istniejacych faz
// przyjmowanie i odrzucanie typow jest IDENTYCZNE jak przed zmiana. Tabela
// dawnych booleanow jest tu przepisana recznie, zeby test nie czytal tej
// samej stalej, ktorej pilnuje.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DOMYSLNE,
  FAZY,
  slotyFazy,
  sprawdzTyp,
  sprawdzWynik,
} = require("../utils/eventPickemConfig");

// Stan sprzed zmiany, przepisany z UNIKALNE_MIEDZY_GRUPAMI.
const ROZLACZNE_PRZED_ZMIANA = {
  stage1: true,
  stage2: true,
  stage3: true,
  playin: true,
  playoffs: false,
  doubleelim: true,
};

const KOMUNIKAT = "Drużyna nie może wystąpić w więcej niż jednej kategorii.";

// ZERO ZMIAN DLA SZESCIU ISTNIEJACYCH FAZ

test("ta sama druzyna w dwoch kategoriach: werdykt jak przed zmiana", () => {
  for (const faza of FAZY) {
    const grupy = Object.keys(DOMYSLNE[faza]);

    if (grupy.length < 2) continue;

    const wybory = {};

    for (const g of grupy) wybory[g] = [];

    wybory[grupy[0]] = ["FURIA"];
    wybory[grupy[1]] = ["FURIA"];

    const wynik = sprawdzWynik(faza, DOMYSLNE[faza], wybory);

    assert.equal(
      !wynik.ok,
      ROZLACZNE_PRZED_ZMIANA[faza],
      `faza ${faza}: werdykt rozjechal sie ze stanem sprzed zmiany`,
    );
  }
});

test("komunikat o zlamanej rozlacznosci jest co do znaku ten sam", () => {
  const wynik = sprawdzWynik("stage1", DOMYSLNE.stage1, {
    x3_0: ["FURIA"],
    x0_3: ["FURIA"],
    advancing: [],
  });

  assert.equal(wynik.ok, false);
  assert.equal(wynik.blad, KOMUNIKAT);
});

test("domyslna grupa fazy odwzorowuje dawny boolean", () => {
  for (const faza of FAZY) {
    const sloty = slotyFazy(faza);
    const zGrupa = sloty.filter((s) => s.unikalnosc);

    if (ROZLACZNE_PRZED_ZMIANA[faza]) {
      assert.equal(
        zGrupa.length,
        sloty.length,
        `faza ${faza}: nie kazdy slot ma grupe, a byla rozlaczna`,
      );

      assert.equal(
        new Set(sloty.map((s) => s.unikalnosc)).size,
        1,
        `faza ${faza}: sloty rozpadly sie na kilka grup, a byla jedna`,
      );
    } else {
      assert.equal(
        zGrupa.length,
        0,
        `faza ${faza}: sloty dostaly grupe, a faza byla hierarchia`,
      );
    }
  }
});

test("hierarchia Playoffs nadal przechodzi w calosci", () => {
  // Gdyby Playoffy dostaly jakakolwiek grupe unikalnosci, kazdy poprawny
  // typ zostalby odrzucony - finalista jest przeciez polfinalista.
  const wynik = sprawdzTyp("playoffs", DOMYSLNE.playoffs, {
    semifinalists: ["A", "B", "C", "D"],
    finalists: ["A", "B"],
    winner: ["A"],
    third: ["C"],
  });

  assert.equal(wynik.ok, true, wynik.blad);
});

test("duplikat WEWNATRZ jednej kategorii jest bledem zawsze", () => {
  // Niezaleznie od grupy unikalnosci - takze w Playoffach, gdzie miedzy
  // kategoriami powtorka jest dozwolona.
  const wynik = sprawdzTyp("playoffs", DOMYSLNE.playoffs, {
    semifinalists: ["A", "A", "C", "D"],
    finalists: ["A", "C"],
    winner: ["A"],
    third: ["C"],
  });

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /nie mogą się powtarzać/);
});

// SLOT BEZ GRUPY

const BEZ_GRUPY = [
  { klucz: "upperFinalA", limit: 1, unikalnosc: "wejscia" },
  { klucz: "lowerFinalA", limit: 1, unikalnosc: "wejscia" },
  { klucz: "upperFinalB", limit: 1, unikalnosc: null },
];

test("slot bez grupy nie podlega rozlacznosci", () => {
  const sloty = slotyFazy("doubleelim", { slots: BEZ_GRUPY });
  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 1 };

  const wynik = sprawdzTyp(
    "doubleelim",
    limity,
    { upperFinalA: ["A"], lowerFinalA: ["B"], upperFinalB: ["A"] },
    sloty,
  );

  assert.equal(wynik.ok, true, wynik.blad);
});

test("sloty w TEJ SAMEJ grupie nadal musza byc rozlaczne", () => {
  const sloty = slotyFazy("doubleelim", { slots: BEZ_GRUPY });
  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 1 };

  const wynik = sprawdzTyp(
    "doubleelim",
    limity,
    { upperFinalA: ["A"], lowerFinalA: ["A"], upperFinalB: ["C"] },
    sloty,
  );

  assert.equal(wynik.ok, false);
  assert.equal(wynik.blad, KOMUNIKAT);
});

// DWIE GRUPY OBOK SIEBIE

const DWIE_GRUPY = [
  { klucz: "upperFinalA", limit: 1, unikalnosc: "gora" },
  { klucz: "lowerFinalA", limit: 1, unikalnosc: "gora" },
  { klucz: "upperFinalB", limit: 1, unikalnosc: "dol" },
  { klucz: "lowerFinalB", limit: 1, unikalnosc: "dol" },
];

function sprawdzDwieGrupy(wybory) {
  const sloty = slotyFazy("doubleelim", { slots: DWIE_GRUPY });
  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 1, lowerFinalB: 1 };

  return sprawdzTyp("doubleelim", limity, wybory, sloty);
}

test("powtorka MIEDZY dwiema grupami jest dozwolona", () => {
  const wynik = sprawdzDwieGrupy({
    upperFinalA: ["A"],
    lowerFinalA: ["B"],
    upperFinalB: ["A"],
    lowerFinalB: ["B"],
  });

  assert.equal(wynik.ok, true, wynik.blad);
});

test("powtorka WEWNATRZ pierwszej grupy jest bledem", () => {
  const wynik = sprawdzDwieGrupy({
    upperFinalA: ["A"],
    lowerFinalA: ["A"],
    upperFinalB: ["C"],
    lowerFinalB: ["D"],
  });

  assert.equal(wynik.ok, false);
  assert.equal(wynik.blad, KOMUNIKAT);
});

test("powtorka WEWNATRZ drugiej grupy tez jest bledem", () => {
  // Druga grupa nie moze byc sprawdzana slabiej tylko dlatego, ze jest druga.
  const wynik = sprawdzDwieGrupy({
    upperFinalA: ["A"],
    lowerFinalA: ["B"],
    upperFinalB: ["C"],
    lowerFinalB: ["C"],
  });

  assert.equal(wynik.ok, false);
  assert.equal(wynik.blad, KOMUNIKAT);
});

// FORMAT MIESZANY: PO TO BYL CALY ETAP

test("jedna faza moze miec czesc rozlaczna I czesc hierarchiczna", () => {
  // IEM Krakow 2027: pozycje wejscia do playoffow sa rozlaczne (jedna
  // druzyna nie wchodzi dwiema drogami), a dalsze rundy sa hierarchia
  // (finalista musi byc polfinalista). Tego wlasnie NIE DALO SIE opisac
  // booleanem na cala faze.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 1, unikalnosc: "wejscia" },
      { klucz: "lowerFinalA", limit: 1, unikalnosc: "wejscia" },
      { klucz: "upperFinalB", limit: 2, unikalnosc: null },
      { klucz: "lowerFinalB", limit: 1, unikalnosc: null },
    ],
  });

  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 2, lowerFinalB: 1 };

  // Hierarchia dziala: zwyciezca jest jednym z finalistow.
  assert.equal(
    sprawdzTyp(
      "doubleelim",
      limity,
      {
        upperFinalA: ["A"],
        lowerFinalA: ["B"],
        upperFinalB: ["A", "B"],
        lowerFinalB: ["A"],
      },
      sloty,
    ).ok,
    true,
    "hierarchia dalszych rund zostala odrzucona",
  );

  // Rozlacznosc dziala: ta sama druzyna nie wchodzi dwiema drogami.
  const zly = sprawdzTyp(
    "doubleelim",
    limity,
    {
      upperFinalA: ["A"],
      lowerFinalA: ["A"],
      upperFinalB: ["A", "B"],
      lowerFinalB: ["A"],
    },
    sloty,
  );

  assert.equal(zly.ok, false, "dwie drogi wejscia tej samej druzyny przeszly");
  assert.equal(zly.blad, KOMUNIKAT);
});

// POMINIETA UNIKALNOSC DZIEDZICZY, NIE ZNACZY "BEZ GRUPY"

test("slot bez klucza unikalnosc dziedziczy domyslna grupe fazy", () => {
  // Gdyby brak klucza znaczyl brak ograniczenia, literowka w deklaracji
  // po cichu zdejmowalaby kontrole rozlacznosci, a wszystko nadal by sie
  // zapisywalo. Zdjecie trzeba napisac wprost jako `unikalnosc: null`.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 1 },
      { klucz: "lowerFinalA", limit: 1 },
    ],
  });

  assert.equal(sloty[0].unikalnosc, "wszystkie");
  assert.equal(sloty[1].unikalnosc, "wszystkie");

  const wynik = sprawdzTyp(
    "doubleelim",
    { upperFinalA: 1, lowerFinalA: 1 },
    { upperFinalA: ["A"], lowerFinalA: ["A"] },
    sloty,
  );

  assert.equal(wynik.ok, false, "pominieta unikalnosc zdjela rozlacznosc");
});

test("w Playoffach pominieta unikalnosc dziedziczy BRAK grupy", () => {
  const sloty = slotyFazy("playoffs", {
    slots: [
      { klucz: "upperFinalA", limit: 1 },
      { klucz: "lowerFinalA", limit: 1 },
    ],
  });

  assert.equal(sloty[0].unikalnosc, null);

  assert.equal(
    sprawdzTyp("playoffs", { upperFinalA: 1, lowerFinalA: 1 }, { upperFinalA: ["A"], lowerFinalA: ["A"] }, sloty).ok,
    true,
    "Playoffy przestaly byc hierarchia",
  );
});

test("pusty napis jako unikalnosc uniewaznia CALA deklaracje", () => {
  // "" wygladaloby na ustawione, a dzialalo jak brak grupy.
  const klucze = slotyFazy("doubleelim", {
    slots: [{ klucz: "upperFinalA", limit: 1, unikalnosc: "" }],
  }).map((s) => s.klucz);

  assert.deepEqual(klucze, Object.keys(DOMYSLNE.doubleelim));
});

// NIGDY CICHEGO ZDJECIA KONTROLI

test("zadeklarowany format BEZ podanych slotow nadal jest sprawdzany", () => {
  // Wywolujacy moze podac same `limity` z zadeklarowanego formatu i pominac
  // czwarty argument. Gdyby unikalnosc brac wtedy z domyslnych slotow fazy,
  // ich klucze nie pasowalyby do sprawdzanych grup, nic by sie nie zebralo
  // i kontrola rozlacznosci zniknelaby po cichu.
  const limity = { upperFinalA: 1, lowerFinalA: 1 };

  const wynik = sprawdzTyp("doubleelim", limity, {
    upperFinalA: ["A"],
    lowerFinalA: ["A"],
  });

  assert.equal(wynik.ok, false, "kontrola rozlacznosci zniknela po cichu");
  assert.equal(wynik.blad, KOMUNIKAT);
});

test("to samo dla sprawdzWynik, czyli sciezki admina", () => {
  const limity = { upperFinalA: 1, lowerFinalA: 1 };

  const wynik = sprawdzWynik("doubleelim", limity, {
    upperFinalA: ["A"],
    lowerFinalA: ["A"],
  });

  assert.equal(wynik.ok, false);
  assert.equal(wynik.blad, KOMUNIKAT);
});

test("sprawdzWynik respektuje grupy z deklaracji", () => {
  const sloty = slotyFazy("doubleelim", { slots: DWIE_GRUPY });
  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 1, lowerFinalB: 1 };

  assert.equal(
    sprawdzWynik(
      "doubleelim",
      limity,
      { upperFinalA: ["A"], lowerFinalA: ["B"], upperFinalB: ["A"], lowerFinalB: ["B"] },
      sloty,
    ).ok,
    true,
    "powtorka miedzy grupami zostala odrzucona",
  );

  assert.equal(
    sprawdzWynik(
      "doubleelim",
      limity,
      { upperFinalA: ["A"], lowerFinalA: ["A"], upperFinalB: ["C"], lowerFinalB: ["D"] },
      sloty,
    ).ok,
    false,
    "powtorka wewnatrz grupy przeszla",
  );
});

test("czesciowy wynik admina nie wywraca sie na pustych kategoriach", () => {
  // sprawdzWynik przyjmuje wynik etapami, wiec puste kategorie sa norma.
  const sloty = slotyFazy("doubleelim", { slots: DWIE_GRUPY });

  const wynik = sprawdzWynik(
    "doubleelim",
    { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 1, lowerFinalB: 1 },
    { upperFinalA: ["A"] },
    sloty,
  );

  assert.equal(wynik.ok, true, wynik.blad);
});
