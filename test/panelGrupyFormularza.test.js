// Grupy formularza wpisania typu za gracza: ze SLOTOW TURNIEJU, a nie
// z tablicy wpisanej w komponent.
//
// CALA TEZA TEGO PLIKU: dla kazdego turnieju, jaki dzis istnieje, formularz
// ma pokazac DOKLADNIE to, co pokazywal. Zaden turniej nie ma w bazie
// zadeklarowanych slotow (szesc wierszy konfiguracji, zero z `slots`), wiec
// konfiguracja oddaje sloty domyslne - i z nich musi wyjsc ta sama lista pol,
// pod tymi samymi nazwami i w tej samej kolejnosci.
//
// Dopiero turniej, ktory format zadeklaruje, zobaczy roznice - i o to chodzi.

const test = require("node:test");
const assert = require("node:assert/strict");

const { FAZY, slotyFazy } = require("../utils/eventPickemConfig");

// Atrapa tlumacza: oddaje sam klucz, zeby bylo widac, KTORY klucz poszedl
// do tlumaczenia, a nie jak brzmi po polsku.
const tlumacz = (klucz) => `<<${klucz}>>`;

const NAZWY = "../web/src/lib/phaseLabels.js";

const MODUL = "../web/src/lib/phaseSlots.js";

// TABLICA SPRZED ZMIANY, przepisana co do znaku z AdminPhasePickForm.jsx.
// Trzymana tutaj, a nie czytana z komponentu, bo test ma pilnowac starego
// zachowania takze wtedy, gdy komponentu juz nie da sie o nie zapytac.
const GRUPY_PRZED_ZMIANA = {
  stage1: [
    { klucz: "x3_0", etykieta: "three_zero" },
    { klucz: "x0_3", etykieta: "zero_three" },
    { klucz: "advancing", etykieta: "advancing" },
  ],
  playin: [{ klucz: "teams", etykieta: "teams" }],
  playoffs: [
    { klucz: "semifinalists", etykieta: "semifinalists" },
    { klucz: "finalists", etykieta: "finalists" },
    { klucz: "winner", etykieta: "winner" },
    { klucz: "third", etykieta: "third_place" },
  ],
  doubleelim: [
    { klucz: "upperFinalA", etykieta: "upperFinalA" },
    { klucz: "lowerFinalA", etykieta: "lowerFinalA" },
    { klucz: "upperFinalB", etykieta: "upperFinalB" },
    { klucz: "lowerFinalB", etykieta: "lowerFinalB" },
  ],
};

GRUPY_PRZED_ZMIANA.stage2 = GRUPY_PRZED_ZMIANA.stage1;
GRUPY_PRZED_ZMIANA.stage3 = GRUPY_PRZED_ZMIANA.stage1;

// ZERO ZMIAN DLA DZISIEJSZYCH TURNIEJOW

test("kazda faza daje TE SAME pola, co tablica sprzed zmiany", async () => {
  const { grupyPanelu } = await import(MODUL);
  const { etykietaGrupy, groupLabel } = await import(NAZWY);

  for (const faza of FAZY) {
    const przed = GRUPY_PRZED_ZMIANA[faza];
    const teraz = grupyPanelu(faza, slotyFazy(faza));

    assert.ok(przed, `brak odniesienia dla fazy ${faza}`);

    // `klucz` jedzie do serwera - rozjazd znaczy zapis nie tam, gdzie trzeba.
    assert.deepEqual(
      teraz.map((g) => g.klucz),
      przed.map((g) => g.klucz),
      `${faza}: klucze wysylane do serwera sie rozjechaly`,
    );

    // `kind` sluzy do DWOCH rzeczy naraz: wyszukania dotychczasowego typu
    // w audycie i do tlumaczenia etykiety. Stara wersja trzymala go w polu
    // `etykieta`, wiec to jest ta sama wartosc pod nowa nazwa.
    assert.deepEqual(
      teraz.map((g) => g.kind),
      przed.map((g) => g.etykieta),
      `${faza}: nazwy grup z audytu sie rozjechaly`,
    );

    // Nazwa POLA ma zostac ta sama. Konfiguracja niesie swoja etykiete
    // zawsze, wiec o wyborze decyduje etykietaGrupy - i dla kazdego klucza,
    // ktory kod zna, musi wygrac tlumaczenie, bo ETYKIETY_GRUP jest tylko
    // po polsku.
    for (const g of teraz) {
      assert.equal(
        etykietaGrupy(g.kind, g.etykieta, tlumacz),
        groupLabel(g.kind, tlumacz),
        `${faza}/${g.klucz}: nazwa pola przestala byc tlumaczona`,
      );
    }
  }
});

test("MVP nie ma grup - obsluguje je osobna sciezka", async () => {
  const { grupyPanelu } = await import(MODUL);

  assert.equal(grupyPanelu("mvp", null), null);
  assert.equal(grupyPanelu("mvp", []), null);
});

test("nieznana faza nie daje pol, zamiast zgadywac", async () => {
  const { grupyPanelu } = await import(MODUL);

  assert.equal(grupyPanelu("zupelnie_nowa_faza", null), null);
});

// ZAPAS: BRAK KONFIGURACJI NIE ZABIERA FORMULARZA

test("bez slotow formularz dostaje klucze domyslne", async () => {
  const { grupyPanelu } = await import(MODUL);

  // Panel ustawia `null` na "jeszcze nie wiadomo", a `{}` na "nie udalo sie
  // pobrac". W obu przypadkach administrator ma miec czym wpisac typ -
  // inaczej awaria jednego zapytania zabiera funkcje panelu.
  for (const brak of [null, undefined, []]) {
    assert.deepEqual(
      grupyPanelu("playoffs", brak).map((g) => g.klucz),
      ["semifinalists", "finalists", "winner", "third"],
      `${JSON.stringify(brak)}: zapas nie zadzialal`,
    );
  }
});

// FORMAT ZADEKLAROWANY

test("deklaracja decyduje o LICZBIE i KOLEJNOSCI pol", async () => {
  const { grupyPanelu } = await import(MODUL);

  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "lowerFinalB", limit: 2 },
      { klucz: "upperFinalA", limit: 1 },
    ],
  });

  assert.deepEqual(
    grupyPanelu("doubleelim", sloty).map((g) => g.klucz),
    ["lowerFinalB", "upperFinalA"],
    "panel nie poszedl za deklaracja",
  );
});

test("NAZWA POLA: tlumaczenie przed konfiguracja, gdy kod zna grupe", async () => {
  const { etykietaGrupy, groupLabel } = await import(NAZWY);

  // Swiadomy kompromis, opisany przy etykietaGrupy. Konfiguracja niesie
  // etykiete ZAWSZE (slot bez wlasnej dostaje ja z ETYKIETY_GRUP, po
  // polsku), wiec oddanie jej pierwszenstwa zamienialoby nazwe
  // przetlumaczona na piec jezykow na jednojezyczna.
  assert.equal(
    etykietaGrupy("three_zero", "Drużyny 3-0", tlumacz),
    groupLabel("three_zero", tlumacz),
    "tlumaczenie przegralo z nazwa z konfiguracji",
  );

  // To samo dla grupy z tablicy nazw stalych.
  assert.equal(
    etykietaGrupy("upperFinalA", "Zwycięzca Upper Bracket", tlumacz),
    "Upper Final A",
  );
});

test("NAZWA POLA: konfiguracja, gdy kod grupy NIE zna", async () => {
  const { etykietaGrupy } = await import(NAZWY);

  // Tu konfiguracja jest jedynym zrodlem nazwy - i to jest zysk tej zmiany,
  // bo wczesniej panel pokazalby w tym miejscu surowy klucz.
  assert.equal(
    etykietaGrupy("upperFinal", "Final Upper Bracket", tlumacz),
    "Final Upper Bracket",
  );

  // Nowy klucz BEZ nazwy w konfiguracji: zostaje surowy klucz. Brzydkie,
  // ale uczciwe - i widoczne od razu, a nie jako puste pole.
  assert.equal(etykietaGrupy("upperFinal", null, tlumacz), "upperFinal");
});

test("NOWY KLUCZ dostaje pole, a nie znika", async () => {
  const { grupyPanelu } = await import(MODUL);

  // To jest powod calej zmiany. Przed nia slot spoza tablicy byl w panelu
  // niewidoczny, choc gracz mogl go juz obstawic w swoim formularzu.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinal", etykieta: "Final Upper Bracket", limit: 2 },
      { klucz: "semifinalA", limit: 2 },
    ],
  });

  const grupy = grupyPanelu("doubleelim", sloty);

  assert.deepEqual(
    grupy.map((g) => g.klucz),
    ["upperFinal", "semifinalA"],
  );

  // Audyt nazywa taka grupe kluczem slotu, wiec `kind` to ten sam napis -
  // i po nim formularz znajdzie dotychczasowy typ gracza.
  assert.deepEqual(
    grupy.map((g) => g.kind),
    ["upperFinal", "semifinalA"],
  );

  assert.equal(grupy[0].etykieta, "Final Upper Bracket");

  // Slot bez wlasnej nazwy dostal ja z ETYKIETY_GRUP w konfiguracji -
  // ale ten klucz jest nowy, wiec tam go nie ma i zostaje sam klucz.
  assert.equal(grupy[1].etykieta, "semifinalA");
});

// WYPELNIENIE POLA DOTYCHCZASOWYM TYPEM

test("pole startuje od tego, co gracz ma TERAZ", async () => {
  const { grupyPanelu, typZAudytu } = await import(MODUL);

  // Audyt Swiss nazywa grupe `three_zero`, a konfiguracja `x3_0`. Gdyby
  // wypelnianie szlo po kluczu slotu, formularz otwieralby sie PUSTY tam,
  // gdzie gracz cos wpisal - a administrator, ktory tego nie zauwazy,
  // zapisze puste pole i skasuje mu typ.
  const faza = {
    phase: "swiss",
    stage: "stage1",
    groups: [
      {
        kind: "three_zero",
        picked: [{ name: "B8" }, { name: "GamerLegion" }],
      },
    ],
  };

  const [grupa] = grupyPanelu("stage1", null);

  assert.equal(grupa.klucz, "x3_0");
  assert.equal(typZAudytu(faza, grupa.kind), "B8, GamerLegion");

  // Dowod wprost: po kluczu slotu nie ma tam nic.
  assert.equal(typZAudytu(faza, grupa.klucz), "");
});

test("grupa bez typu daje puste pole, a nie bledu", async () => {
  const { typZAudytu } = await import(MODUL);

  assert.equal(typZAudytu(null, "three_zero"), "");
  assert.equal(typZAudytu({}, "three_zero"), "");
  assert.equal(typZAudytu({ groups: [] }, "three_zero"), "");
  assert.equal(
    typZAudytu({ groups: [{ kind: "three_zero" }] }, "three_zero"),
    "",
  );
});

test("NOWY KLUCZ tez sie wypelnia - audyt nazywa go kluczem slotu", async () => {
  const { typZAudytu } = await import(MODUL);

  const faza = {
    groups: [{ kind: "upperFinal", picked: [{ name: "Spirit" }] }],
  };

  assert.equal(typZAudytu(faza, "upperFinal"), "Spirit");
});

test("MOSTEK NAZW dotyczy tylko trzech par, ktore sie roznia", async () => {
  const { grupaZKlucza } = await import(MODUL);

  assert.equal(grupaZKlucza("x3_0").kind, "three_zero");
  assert.equal(grupaZKlucza("x0_3").kind, "zero_three");
  assert.equal(grupaZKlucza("third").kind, "third_place");

  // Reszta, i kazdy nowy klucz, jest w obu miejscach tym samym napisem.
  for (const klucz of ["advancing", "teams", "winner", "upperFinalA", "lb_x"]) {
    assert.equal(
      grupaZKlucza(klucz).kind,
      klucz,
      `${klucz}: niepotrzebne tlumaczenie klucza`,
    );
  }
});
