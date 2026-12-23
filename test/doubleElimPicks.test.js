// Składowanie typów Double Elimination - kolumna `picks` i cztery stare
// kolumny obok niej (migracja 0018).
//
// DLACZEGO OBIE POSTACI NARAZ. Bot i API stoją na osobnych hostach i wdrażają
// się osobno: API ręcznym `git pull` plus restartem w Plesku, bot restartem
// kontenera. Przez chwilę jeden z nich pisze już JSON, a drugi czyta jeszcze
// kolumny - i gdyby zapis przestał je wypełniać, ta chwila kosztowałaby typy.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const {
  KOLUMNY_ZGODNOSCI,
  KOLUMNY_SQL,
  POLA_ODCZYTU,
  czytajTypy,
  grupyTypow,
  wartosciZapisu,
  parametryZapisu,
} = require("../utils/doubleElimPicks");

// --- odczyt ----------------------------------------------------------------

test("czyta typ z kolumny picks", () => {
  const typ = czytajTypy({
    picks: '{"upperFinalA":["Spirit","G2"],"lowerFinalB":["FURIA"]}',
  });

  assert.deepEqual(typ.upperFinalA, ["Spirit", "G2"]);
  assert.deepEqual(typ.lowerFinalB, ["FURIA"]);
});

test("czyta typ, gdy sterownik oddal picks juz rozpakowane", () => {
  // Kolumna JSON wraca z mysql2 raz napisem, raz obiektem - zaleznie od
  // ustawien polaczenia. Odczyt musi uniesc obie postaci, bo inaczej dziala
  // tylko na jednym srodowisku.
  const typ = czytajTypy({ picks: { upperFinalA: ["Spirit"] } });

  assert.deepEqual(typ.upperFinalA, ["Spirit"]);
});

test("PRZY BRAKU picks czyta cztery stare kolumny", () => {
  // Tak wyglada kazdy wiersz sprzed migracji - a migracja 0018 celowo nie
  // przepisuje zadnego z nich.
  const typ = czytajTypy({
    picks: null,
    upper_final_a: "Spirit, G2",
    lower_final_a: "FURIA",
    upper_final_b: null,
    lower_final_b: "",
  });

  assert.deepEqual(typ.upperFinalA, ["Spirit", "G2"]);
  assert.deepEqual(typ.lowerFinalA, ["FURIA"]);
  assert.deepEqual(typ.upperFinalB, []);
  assert.deepEqual(typ.lowerFinalB, []);
});

test("USZKODZONY JSON spada na kolumny, a nie wywraca odczytu", () => {
  // Gdyby `picks` rzucalo, jeden popsuty wiersz zabralby cala strone
  // wyniku - a obok lezy komplet danych w kolumnach.
  const typ = czytajTypy({
    picks: "{to nie jest JSON",
    upper_final_a: "Spirit",
  });

  assert.deepEqual(typ.upperFinalA, ["Spirit"]);
});

test("PUSTY OBIEKT w picks tez spada na kolumny", () => {
  // `{}` nie jest typem, tylko sladem po nieudanym zapisie. Gdyby wygralo
  // z kolumnami, wiersz czytalby sie jak brak typu.
  const typ = czytajTypy({ picks: "{}", upper_final_a: "Spirit" });

  assert.deepEqual(typ.upperFinalA, ["Spirit"]);
});

test("picks WYGRYWA z kolumnami, gdy sa obie postaci", () => {
  // Obie sa w kazdym nowym wierszu. Gdyby wygrywaly kolumny, slot bez
  // wlasnej kolumny nigdy by sie nie doczytal.
  const typ = czytajTypy({
    picks: '{"upperFinalA":["Spirit"]}',
    upper_final_a: "StareDane",
  });

  assert.deepEqual(typ.upperFinalA, ["Spirit"]);
});

test("czyta slot, ktory wlasnej kolumny NIE MA", () => {
  // To jest cel calej migracji.
  const typ = czytajTypy({
    picks: '{"lb_advancing":["FURIA","MOUZ","B8","FaZe"]}',
  });

  assert.deepEqual(typ.lb_advancing, ["FURIA", "MOUZ", "B8", "FaZe"]);
});

test("pusty wiersz oddaje cztery stare klucze jako puste listy", () => {
  // NIE jest to pusty obiekt, i tak ma byc: kilkunastu wywolujacych
  // rozpakowuje `upperFinalA` i reszte wprost, wiec brak klucza bylby u nich
  // `undefined` - i dopiero na nim pekaloby `.length` albo `.map`.
  const puste = {
    upperFinalA: [],
    lowerFinalA: [],
    upperFinalB: [],
    lowerFinalB: [],
  };

  assert.deepEqual(czytajTypy({}), puste);
  assert.deepEqual(czytajTypy(null), puste);
});

// --- zapis -----------------------------------------------------------------

test("zapis wypelnia OBIE postaci naraz", () => {
  const wartosci = wartosciZapisu({
    upperFinalA: ["Spirit", "G2"],
    lowerFinalA: ["FURIA"],
    upperFinalB: [],
    lowerFinalB: [],
  });

  assert.deepEqual(JSON.parse(wartosci.picks), {
    upperFinalA: ["Spirit", "G2"],
    lowerFinalA: ["FURIA"],
    upperFinalB: [],
    lowerFinalB: [],
  });

  assert.equal(wartosci.upper_final_a, "Spirit, G2");
  assert.equal(wartosci.lower_final_a, "FURIA");
});

test("pusta lista idzie do kolumny NULL-em, nie pustym napisem", () => {
  // handlers/matches/calculateScores.js porownuje correct_winner WPROST,
  // a nie przez splitCsvList - pusty napis nie jest tam tym samym, co NULL.
  const wartosci = wartosciZapisu({ upperFinalA: [], lowerFinalA: [] });

  assert.equal(wartosci.upper_final_a, null);
  assert.equal(wartosci.lower_final_a, null);
});

test("slot bez kolumny idzie do picks i NICZEGO nie nadpisuje", () => {
  const wartosci = wartosciZapisu({
    upperFinalA: ["Spirit"],
    lb_advancing: ["FURIA", "MOUZ"],
  });

  assert.deepEqual(JSON.parse(wartosci.picks).lb_advancing, ["FURIA", "MOUZ"]);

  // Kolumny, ktorych typ nie dotyczy, zostaja puste - a nie dostaja
  // przypadkiem zawartosci innego slotu.
  assert.equal(wartosci.lower_final_a, null);
  assert.equal(wartosci.upper_final_b, null);
});

test("parametry zapisu ida w kolejnosci: picks, potem cztery kolumny", () => {
  // Kolejnosc musi zgadzac sie z naglowkiem kazdego INSERT-a, ktory z tego
  // korzysta. Pomylka nie daje bledu - wpisuje typ w zla kolumne.
  const parametry = parametryZapisu({
    upperFinalA: ["A"],
    lowerFinalA: ["B"],
    upperFinalB: ["C"],
    lowerFinalB: ["D"],
  });

  assert.equal(parametry.length, 5);
  assert.deepEqual(JSON.parse(parametry[0]).upperFinalA, ["A"]);
  assert.deepEqual(parametry.slice(1), ["A", "B", "C", "D"]);
});

test("zapis przyjmuje liste tez jako napis po przecinkach", () => {
  const wartosci = wartosciZapisu({ upperFinalA: "Spirit, G2" });

  assert.deepEqual(JSON.parse(wartosci.picks).upperFinalA, ["Spirit", "G2"]);
  assert.equal(wartosci.upper_final_a, "Spirit, G2");
});

// --- zapis i odczyt razem --------------------------------------------------

test("co zapisane, to odczytane - takze dla nowego slotu", () => {
  const typ = {
    upperFinalA: ["Spirit", "G2"],
    lowerFinalA: [],
    lb_advancing: ["FURIA", "MOUZ", "B8"],
  };

  const odczytane = czytajTypy(wartosciZapisu(typ));

  for (const [klucz, lista] of Object.entries(typ)) {
    assert.deepEqual(odczytane[klucz], lista, `slot ${klucz} wrocil inny`);
  }
});

test("stary wiersz po odczycie i ponownym zapisie zachowuje typ", () => {
  // Tak wyglada kazda poprawka wyniku sprzed migracji: odczyt spada na
  // kolumny, zapis zaklada juz obie postaci.
  const stary = { picks: null, upper_final_a: "Spirit, G2", lower_final_a: "FURIA" };

  const ponownie = czytajTypy(wartosciZapisu(czytajTypy(stary)));

  assert.deepEqual(ponownie.upperFinalA, ["Spirit", "G2"]);
  assert.deepEqual(ponownie.lowerFinalA, ["FURIA"]);
});

// --- grupy z podpisami -----------------------------------------------------

const ZNANE = [
  { klucz: "upperFinalA", label: "Gorna A" },
  { klucz: "lowerFinalA", label: "Dolna A" },
];

test("grupy ida w KOLEJNOSCI I Z PODPISAMI wolajacego", () => {
  // Podpisy sa rozne w roznych miejscach ("Gorna drabinka - A" na Discordzie,
  // "Upper Final A" na stronie) i maja takie zostac.
  const grupy = grupyTypow(
    { picks: '{"lowerFinalA":["FURIA"],"upperFinalA":["Spirit"]}' },
    ZNANE,
  );

  assert.deepEqual(
    grupy.map((g) => [g.label, g.teams]),
    [
      ["Gorna A", ["Spirit"]],
      ["Dolna A", ["FURIA"]],
    ],
  );
});

test("SLOT SPOZA CZWORKI doklada sie z podpisem z deklaracji", () => {
  // To jest cel tej funkcji. Bez niej slot o nowym kluczu nie mialby skad
  // wziac podpisu i po cichu by znikal - a typ na niego juz sie zapisuje
  // i juz sie liczy.
  const grupy = grupyTypow(
    { picks: '{"upperFinalA":["Spirit"],"lb_advancing":["MOUZ","B8"]}' },
    ZNANE,
    [{ klucz: "lb_advancing", etykieta: "Awans z dolnej" }],
  );

  assert.deepEqual(grupy.at(-1), {
    klucz: "lb_advancing",
    label: "Awans z dolnej",
    teams: ["MOUZ", "B8"],
  });
});

test("slot spoza czworki BEZ deklaracji dostaje podpis z klucza", () => {
  // Gorsze niz podpis, lepsze niz zniknac bez sladu.
  const grupy = grupyTypow(
    { picks: '{"lb_advancing":["MOUZ"]}' },
    ZNANE,
  );

  assert.equal(grupy.at(-1).label, "lb_advancing");
});

test("STARA CZWORKA POMINIETA przez wolajacego NIE doklada sie sama", () => {
  // Odczyt wiersza sprzed migracji oddaje wszystkie cztery klucze, takze
  // puste. Doklejanie ich dopisywaloby grupy, o ktore nikt nie prosil -
  // z surowym kluczem zamiast podpisu.
  const grupy = grupyTypow(
    { picks: null, upper_final_a: "Spirit, G2", lower_final_a: "FURIA" },
    ZNANE,
  );

  assert.deepEqual(grupy.map((g) => g.klucz), ["upperFinalA", "lowerFinalA"]);
});

test("grupa, ktorej w wierszu nie ma, jest pusta - nie znika", () => {
  // Wolajacy sam decyduje, czy puste pokazac: userPhasePicks je odsiewa,
  // widok typow na stronie pokazuje myslnik.
  const grupy = grupyTypow({ picks: '{"upperFinalA":["Spirit"]}' }, ZNANE);

  assert.deepEqual(grupy[1], { klucz: "lowerFinalA", label: "Dolna A", teams: [] });
});

test("pusty wiersz oddaje same grupy wolajacego, wszystkie puste", () => {
  const grupy = grupyTypow(null, ZNANE);

  assert.deepEqual(grupy.map((g) => g.teams), [[], []]);
});

// --- ksztalt modulu --------------------------------------------------------

test("odwzorowanie klucz -> kolumna zgadza sie z kolumnami w schema.sql", () => {
  // Literowka w nazwie kolumny nie daje bledu w testach z atrapa puli -
  // dopiero prawdziwa baza odrzuca INSERT-a.
  const schema = fs.readFileSync(
    path.join(__dirname, "..", "schema.sql"),
    "utf8",
  );

  const i = schema.indexOf("CREATE TABLE `doubleelim_predictions`");

  assert.notEqual(i, -1, "nie znalazlem tabeli typow w schema.sql");

  const definicja = schema.slice(i, schema.indexOf(";", i));

  for (const kolumna of [...KOLUMNY_SQL, "picks"]) {
    assert.ok(
      definicja.includes("`" + kolumna + "`"),
      `kolumny ${kolumna} nie ma w doubleelim_predictions`,
    );
  }
});

test("POLA_ODCZYTU wymienia picks PRZED kolumnami zgodnosci", () => {
  assert.equal(POLA_ODCZYTU.split(", ")[0], "picks");
  assert.deepEqual(POLA_ODCZYTU.split(", ").slice(1), KOLUMNY_SQL);
});

test("cztery klucze zgodnosci to te same, ktore zna faza doubleelim", () => {
  // Gdyby sie rozjechaly, zapis wypelnialby kolumne nie tego slotu -
  // cicho i tylko dla tych czterech.
  const { slotyFazy } = require("../utils/eventPickemConfig");

  assert.deepEqual(
    slotyFazy("doubleelim").map((s) => s.klucz),
    Object.keys(KOLUMNY_ZGODNOSCI),
  );
});
