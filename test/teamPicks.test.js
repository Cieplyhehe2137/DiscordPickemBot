// Typy druzyn gracza w fazach turnieju (server/lib/teamPicks.js).
//
// Listy druzyn leza w bazie jako tekst - "B8, BetBoom" - i to samo pole raz
// bywa CSV, raz tablica JSON, zaleznie od tego, ktora wersja bota je zapisala.
// Do tego wynik fazy potrafi miec myslnik zamiast danych: prawdziwy wiersz
// z produkcji ma correct_third_place_winner = "—", bo ten turniej nie mial
// meczu o trzecie miejsce.
//
// Testy pilnuja tego, co przy takich danych konczy sie kafelkiem z myslnikiem
// udajacym nazwe druzyny albo pustym naglowkiem kategorii.

const test = require("node:test");
const assert = require("node:assert/strict");

const TEAM_PICKS = "../server/lib/teamPicks.js";

test("rozbija liste zapisana po przecinku", async () => {
  const { splitTeamList } = await import(TEAM_PICKS);

  assert.deepEqual(splitTeamList("B8, BetBoom"), ["B8", "BetBoom"]);
});

test("rozbija liste zapisana jako tablica JSON", async () => {
  const { splitTeamList } = await import(TEAM_PICKS);

  assert.deepEqual(splitTeamList('["FURIA","Falcons"]'), ["FURIA", "Falcons"]);
});

test("myslnik to brak danych, nie nazwa druzyny", async () => {
  // Prawdziwy wiersz z produkcji: turniej bez meczu o trzecie miejsce.
  const { splitTeamList } = await import(TEAM_PICKS);

  assert.deepEqual(splitTeamList("—"), []);
  assert.deepEqual(splitTeamList("-"), []);
  assert.deepEqual(splitTeamList(" – "), []);
});

test("puste i brakujace wartosci daja pusta liste", async () => {
  const { splitTeamList } = await import(TEAM_PICKS);

  assert.deepEqual(splitTeamList(null), []);
  assert.deepEqual(splitTeamList(""), []);
  assert.deepEqual(splitTeamList(",,, ,"), []);
});

test("nadmiarowe spacje i srednik tez sie licza", async () => {
  const { splitTeamList } = await import(TEAM_PICKS);

  assert.deepEqual(splitTeamList("  MOUZ ;  G2 ,Vitality "), [
    "MOUZ",
    "G2",
    "Vitality",
  ]);
});

test("DOUBLE ELIM: cztery grupy z wiersza SPRZED migracji", async () => {
  // Wiersz sprzed 0018 ma `picks` puste, a typ w czterech kolumnach. Tak
  // wyglada kazdy z 67 typow Krakowa 2026 i tak ma sie dalej czytac.
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "doubleelim",
    {
      picks: null,
      upper_final_a: "Spirit, G2",
      lower_final_a: "FURIA, Astralis",
      upper_final_b: "Aurora, Vitality",
      lower_final_b: "MOUZ, Falcons",
    },
    {
      picks: null,
      upper_final_a: "Spirit, G2",
      lower_final_a: "FURIA, NAVI",
      upper_final_b: null,
      lower_final_b: null,
    },
  );

  assert.deepEqual(
    grupy.map((g) => g.key),
    ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
  );

  assert.deepEqual(grupy[0].label, "Upper Final A");
  assert.deepEqual(grupy[0].picked, ["Spirit", "G2"]);
  assert.deepEqual(grupy[0].correct, ["Spirit", "G2"]);
  assert.deepEqual(grupy[1].correct, ["FURIA", "NAVI"]);
  assert.deepEqual(grupy[2].correct, []);
});

test("DOUBLE ELIM: typ z kolumny picks wygrywa z kolumnami", async () => {
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "doubleelim",
    { picks: '{"upperFinalA":["Spirit"]}', upper_final_a: "StareDane" },
    { picks: '{"upperFinalA":["Spirit"]}' },
  );

  assert.deepEqual(grupy[0].picked, ["Spirit"]);
  assert.deepEqual(grupy[0].correct, ["Spirit"]);
});

test("DOUBLE ELIM: SLOT SPOZA CZWORKI nie znika z widoku", async () => {
  // To jest powod tej zmiany. Stala tu lista czterech par po nazwach kolumn;
  // slot o nowym kluczu nie mial swojej pary i znikal bez sladu, mimo ze typ
  // na niego sie zapisuje i sie liczy.
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "doubleelim",
    { picks: '{"upperFinalA":["Spirit"],"lb_advancing":["MOUZ","B8"]}' },
    { picks: '{"lb_advancing":["MOUZ"]}' },
    [{ klucz: "lb_advancing", etykieta: "Awans z dolnej" }],
  );

  const nowy = grupy.find((g) => g.key === "lb_advancing");

  assert.ok(nowy, "slot spoza czworki znikl z widoku");
  assert.equal(nowy.label, "Awans z dolnej");
  assert.deepEqual(nowy.picked, ["MOUZ", "B8"]);
  assert.deepEqual(nowy.correct, ["MOUZ"]);
});

test("DOUBLE ELIM: grupa bez typu wypada, tak jak w pozostalych fazach", async () => {
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "doubleelim",
    { picks: '{"upperFinalA":["Spirit"],"lowerFinalA":[]}' },
    null,
  );

  assert.deepEqual(
    grupy.map((g) => g.key),
    ["upperFinalA"],
  );
});

test("DOUBLE ELIM: myslnik w wyniku nie trafia na ekran jako druzyna", async () => {
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "doubleelim",
    { picks: '{"upperFinalA":["Spirit"]}' },
    { picks: '{"upperFinalA":["—"]}' },
  );

  assert.deepEqual(grupy[0].correct, []);
});

test("buduje trzy kategorie Swiss z typem i wynikiem", async () => {
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "swiss",
    {
      pick_3_0: "B8, BetBoom",
      pick_0_3: "THUNDER dOWNUNDER, Gaimin Gladiators",
      advancing: "GamerLegion, BIG",
    },
    {
      correct_3_0: "B8, BetBoom",
      correct_0_3: "Gaimin Gladiators, SINNERS",
      correct_advancing: "GamerLegion, MIBR",
    },
  );

  assert.deepEqual(
    grupy.map((g) => g.key),
    ["three_zero", "zero_three", "advancing"],
  );

  assert.deepEqual(grupy[0].picked, ["B8", "BetBoom"]);
  assert.deepEqual(grupy[0].correct, ["B8", "BetBoom"]);
  // Etykieta jest KLUCZEM slownika, bo serwer nie wie, w jakim jezyku
  // oglada strone ten, kto pyta. Sprawdzamy przez prawdziwy tlumacz:
  // z atrapa test przeszedlby takze wtedy, gdyby klucza nie bylo
  // w slowniku i na profilu stalo "phaseResults.advancing".
  const { createTranslator, SLOWNIKI } = await import(
    "../web/src/i18n/index.js"
  );

  const t = createTranslator("pl", SLOWNIKI);

  assert.equal(
    t(grupy[2].label),
    "Awansujące",
    "etykieta jak na stronie fazy",
  );
});

test("kategoria bez ani jednego typu wypada z listy", async () => {
  // Pusty naglowek "Finalisci" bez niczego pod spodem wyglada jak awaria,
  // a nie jak informacja, ze ktos tego nie obstawial.
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "playoffs",
    {
      semifinalists: "FURIA, Aurora",
      finalists: "",
      winner: "Falcons",
      third_place_winner: null,
    },
    null,
  );

  assert.deepEqual(
    grupy.map((g) => g.key),
    ["semifinalists", "winner"],
  );
});

test("faza bez opublikowanego wyniku nadal pokazuje typy", async () => {
  // Wynik moze przyjsc pozniej niz typ. Brak wyniku ma znaczyc "jeszcze nie
  // wiadomo", a nie "wszystko nietrafione".
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups("swiss", { pick_3_0: "B8", advancing: "BIG" }, null);

  assert.equal(grupy.length, 2);

  for (const g of grupy) {
    assert.deepEqual(g.correct, [], "brak wyniku to pusta lista poprawnych");
    assert.ok(g.picked.length > 0);
  }
});

test("brak typu w ogole daje pusta liste grup", async () => {
  const { buildGroups } = await import(TEAM_PICKS);

  assert.deepEqual(buildGroups("swiss", null, { correct_3_0: "B8" }), []);
});

test("nieznany rodzaj fazy nie wywraca sie", async () => {
  const { buildGroups } = await import(TEAM_PICKS);

  assert.deepEqual(buildGroups("cos-nowego", { pick_3_0: "B8" }, null), []);
});

test("pojedyncza nazwa zwyciezcy tez jest lista", async () => {
  // Zwyciezca i trzecie miejsce to w bazie pojedyncze wartosci, ale widok
  // renderuje wszystkie kategorie tak samo.
  const { buildGroups } = await import(TEAM_PICKS);

  const grupy = buildGroups(
    "playoffs",
    { winner: "Falcons" },
    { correct_winner: "Falcons" },
  );

  assert.deepEqual(grupy[0].picked, ["Falcons"]);
  assert.deepEqual(grupy[0].correct, ["Falcons"]);
});

test("kazdy etap Swiss ma swoj rodzaj tabel", async () => {
  const { PHASE_KINDS } = await import(TEAM_PICKS);

  assert.equal(PHASE_KINDS.stage1, "swiss");
  assert.equal(PHASE_KINDS.stage3, "swiss");
  assert.equal(PHASE_KINDS.playoffs, "playoffs");
  assert.equal(PHASE_KINDS.doubleelim, "doubleelim");
});
