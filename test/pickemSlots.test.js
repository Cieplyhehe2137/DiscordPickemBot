// Sloty faz: definicja pol wyboru przeniesiona z kodu do konfiguracji.
//
// ETAP 1 PLANU (PLAN_DOUBLE_ELIM_BRACKET.md) i jego cala teza brzmi: ZERO
// ZMIAN W ZACHOWANIU. Zaden turniej nie ma dzis `slots` w konfiguracji, wiec
// kazda sciezka musi dac dokladnie to, co dawala wczesniej. Pierwsza polowa
// tego pliku pilnuje wlasnie tego - nie nowej funkcji, tylko tego, ze stara
// sie nie ruszyla.
//
// DRUGA RZECZ, KTOREJ TU PILNUJEMY, to niezmiennik sprzed zmiany: konfiguracja
// nie moze przemycic slotu, o ktorym kod nic nie wie. Wczesniej klucz musial
// istniec w DOMYSLNE. Teraz slot musi byc zadeklarowany i przejsc walidacje
// ksztaltu, a deklaracja z JEDNYM bledem jest odrzucana W CALOSCI. Polowicznie
// przyjety format bylby gorszy od odrzuconego, bo wygladalby na dzialajacy.
//
// TRZECIA: zapis z panelu NIE MOZE skasowac deklaracji. Panel wysyla tylko
// {phase, enabled, limity} - o slotach nie wie nic. Bez przenoszenia ich
// z bazy pierwsze klikniecie "zapisz" skasowaloby format turnieju bez bledu
// i bez sladu.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DOMYSLNE,
  FAZY,
  getPhaseLimits,
  setEventPickemConfig,
  slotyFazy,
  sprawdzTyp,
  sprawdzWynik,
} = require("../utils/eventPickemConfig");

// Grupy opcjonalne wedlug stanu sprzed zmiany - trzymane tu osobno, zeby test
// nie czytal tej samej stalej, ktorej pilnuje.
const OPCJONALNE_PRZED_ZMIANA = { playoffs: ["third"] };

function atrapaPuli(wiersze = []) {
  const zapytania = [];

  return {
    zapytania,
    async query(sql, params) {
      zapytania.push({ sql, params });

      if (/^\s*SELECT/i.test(sql)) return [wiersze, []];

      return [{ affectedRows: wiersze.length }, []];
    },
  };
}

// ZERO ZMIAN: SZESC ISTNIEJACYCH FAZ

test("kazda faza wyprowadza DOKLADNIE te sloty, co stala DOMYSLNE", () => {
  for (const faza of FAZY) {
    const klucze = slotyFazy(faza).map((s) => s.klucz);

    assert.deepEqual(
      klucze,
      Object.keys(DOMYSLNE[faza]),
      `faza ${faza}: zestaw slotow rozjechal sie z DOMYSLNE`,
    );
  }
});

test("limity slotow zgadzaja sie z DOMYSLNE co do liczby", () => {
  for (const faza of FAZY) {
    for (const slot of slotyFazy(faza)) {
      assert.equal(
        slot.limit,
        DOMYSLNE[faza][slot.klucz],
        `faza ${faza}, slot ${slot.klucz}: inny limit niz domyslny`,
      );
    }
  }
});

test("opcjonalnosc zgadza sie ze stanem sprzed zmiany", () => {
  for (const faza of FAZY) {
    const opcjonalne = slotyFazy(faza)
      .filter((s) => s.opcjonalny)
      .map((s) => s.klucz);

    assert.deepEqual(
      opcjonalne,
      OPCJONALNE_PRZED_ZMIANA[faza] || [],
      `faza ${faza}: inna lista grup opcjonalnych`,
    );
  }
});

test("nieznana faza nadal nie ma slotow", () => {
  assert.deepEqual(slotyFazy("nie_ma_takiej"), []);
  assert.deepEqual(slotyFazy(null), []);
  assert.deepEqual(slotyFazy(undefined), []);
});

test("plaski limit z bazy nadal nadpisuje domyslny", async () => {
  const pula = atrapaPuli([{ config: { advancing: 4 } }]);
  const limity = await getPhaseLimits(pula, "1", 1, "stage1");

  assert.equal(limity.advancing, 4, "nadpisanie plaskim kluczem przestalo dzialac");
  assert.equal(limity.x3_0, 2, "nietkniety klucz zmienil wartosc");
});

test("plaskie nadpisanie limitu wchodzi TAKZE do slotow, nie tylko do limitow", () => {
  // ZNALEZIONE POROWNANIEM ROZNICOWYM, nie testem. Pierwsza wersja tego etapu
  // czytala limity slotow wprost z DOMYSLNE i pomijala plaskie nadpisania
  // z bazy. Dla turnieju z {advancing: 4} wychodzilo wiec `limity.advancing`
  // rowne 4, ale `slot.limit` rowne 6 - dwie rozne odpowiedzi na to samo
  // pytanie. Komplet testow to przepuscil, bo slotow nic jeszcze nie czyta;
  // etap 4 oparlby na tym rysowanie drabinki.
  const sloty = slotyFazy("stage1", { advancing: 4 });
  const advancing = sloty.find((s) => s.klucz === "advancing");

  assert.equal(advancing.limit, 4, "slot nie zobaczyl nadpisania z bazy");

  const x3_0 = sloty.find((s) => s.klucz === "x3_0");

  assert.equal(x3_0.limit, 2, "nietkniety slot zmienil limit");
});

test("limity i sloty NIGDY nie moga podac innej liczby dla tego samego klucza", async () => {
  const konfiguracje = [
    null,
    { advancing: 4 },
    { advancing: 0 },
    { advancing: 65 },
    { x3_0: 3, x0_3: 3, advancing: 8 },
    { slots: SLOTY_KRAKOW },
  ];

  for (const faza of FAZY) {
    for (const config of konfiguracje) {
      const pula = atrapaPuli([{ config }]);
      const limity = await getPhaseLimits(pula, "1", 1, faza);
      const sloty = slotyFazy(faza, config);

      for (const slot of sloty) {
        assert.equal(
          slot.limit,
          limity[slot.klucz],
          `faza ${faza}, config ${JSON.stringify(config)}, slot ${slot.klucz}: ` +
            "limity i sloty podaja rozne liczby",
        );
      }

      assert.deepEqual(
        Object.keys(limity).sort(),
        sloty.map((s) => s.klucz).sort(),
        `faza ${faza}, config ${JSON.stringify(config)}: inny zestaw kluczy`,
      );
    }
  }
});

test("nieznany plaski klucz z bazy nadal jest ignorowany", async () => {
  const pula = atrapaPuli([{ config: { wymyslona_grupa: 9, advancing: 5 } }]);
  const limity = await getPhaseLimits(pula, "1", 1, "stage1");

  assert.equal(limity.wymyslona_grupa, undefined, "przemycil sie nieznany klucz");
  assert.equal(limity.advancing, 5);
});

test("sprawdzTyp bez slotow zachowuje sie jak przed zmiana", () => {
  const limity = { ...DOMYSLNE.stage1 };

  assert.equal(
    sprawdzTyp("stage1", limity, {
      x3_0: ["A", "B"],
      x0_3: ["C", "D"],
      advancing: ["E", "F", "G", "H", "I", "J"],
    }).ok,
    true,
    "poprawny typ Swiss przestal przechodzic",
  );

  assert.equal(
    sprawdzTyp("stage1", limity, { x3_0: ["A"], x0_3: [], advancing: [] }).ok,
    false,
    "niepelny typ zaczal przechodzic",
  );

  // Playoffs sa hierarchia: ta sama druzyna MUSI moc wystapic w kilku grupach.
  assert.equal(
    sprawdzTyp("playoffs", { ...DOMYSLNE.playoffs }, {
      semifinalists: ["A", "B", "C", "D"],
      finalists: ["A", "B"],
      winner: ["A"],
      third: ["C"],
    }).ok,
    true,
    "hierarchia Playoffs przestala byc dozwolona",
  );

  // Double Elim ma sloty rozlaczne.
  assert.equal(
    sprawdzTyp("doubleelim", { ...DOMYSLNE.doubleelim }, {
      upperFinalA: ["A", "B"],
      lowerFinalA: ["A", "C"],
      upperFinalB: ["D", "E"],
      lowerFinalB: ["F", "G"],
    }).ok,
    false,
    "powtorzona druzyna miedzy slotami Double Elim zaczela przechodzic",
  );
});

test("nieznana faza i brak limitow nadal daja ten sam komunikat", () => {
  assert.deepEqual(sprawdzTyp(null, null, {}), {
    ok: false,
    blad: "Nieznana faza typowania.",
  });

  assert.deepEqual(sprawdzWynik("nie_ma_takiej", null, {}), {
    ok: false,
    blad: "Nieznana faza typowania.",
  });
});

// NOWE: DEKLARACJA SLOTOW

const SLOTY_KRAKOW = [
  { klucz: "ub_winner", etykieta: "Zwyciezca Upper Bracket", limit: 1 },
  { klucz: "ub_final_loser", etykieta: "Przegrany finalu UB", limit: 1 },
  { klucz: "lb_advancing", etykieta: "Awansujace z Lower Bracket", limit: 4 },
];

test("zadeklarowane sloty zastepuja domyslne", () => {
  const sloty = slotyFazy("doubleelim", { slots: SLOTY_KRAKOW });

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    ["ub_winner", "ub_final_loser", "lb_advancing"],
  );
  assert.equal(sloty[2].limit, 4);
  assert.equal(sloty[0].etykieta, "Zwyciezca Upper Bracket");
});

test("limity ida z deklaracji, plaskie klucze obok niej sa pomijane", async () => {
  const pula = atrapaPuli([
    { config: { slots: SLOTY_KRAKOW, upperFinalA: 2, lb_advancing: 99 } },
  ]);

  const limity = await getPhaseLimits(pula, "1", 1, "doubleelim");

  assert.deepEqual(limity, {
    ub_winner: 1,
    ub_final_loser: 1,
    lb_advancing: 4,
  });
  assert.equal(limity.upperFinalA, undefined, "stary slot przetrwal deklaracje");
});

test("sprawdzTyp widzi zadeklarowane sloty BEZ zmiany sygnatury", () => {
  // To jest sedno etapu 1: grupy biora sie z kluczy `limity`, a te zawsze
  // pochodza ze scalLimity. Dzieki temu 21 plikow wolajacych sprawdzTyp
  // nie wymaga zadnej zmiany.
  const limity = { ub_winner: 1, ub_final_loser: 1, lb_advancing: 4 };

  assert.equal(
    sprawdzTyp("doubleelim", limity, {
      ub_winner: ["A"],
      ub_final_loser: ["B"],
      lb_advancing: ["C", "D", "E", "F"],
    }).ok,
    true,
  );

  assert.equal(
    sprawdzTyp("doubleelim", limity, {
      ub_winner: ["A"],
      ub_final_loser: ["A"],
      lb_advancing: ["C", "D", "E", "F"],
    }).ok,
    false,
    "powtorzona druzyna miedzy zadeklarowanymi slotami przeszla",
  );
});

test("podane sloty daja etykiete z deklaracji w komunikacie bledu", () => {
  const sloty = slotyFazy("doubleelim", { slots: SLOTY_KRAKOW });
  const limity = { ub_winner: 1, ub_final_loser: 1, lb_advancing: 4 };

  const wynik = sprawdzTyp(
    "doubleelim",
    limity,
    { ub_winner: [], ub_final_loser: ["B"], lb_advancing: ["C", "D", "E", "F"] },
    sloty,
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /Zwyciezca Upper Bracket/);
});

test("slot opcjonalny z deklaracji przepuszcza pusta liste", () => {
  const sloty = slotyFazy("doubleelim", {
    slots: [{ klucz: "bonus", limit: 2, opcjonalny: true }],
  });

  const wynik = sprawdzTyp("doubleelim", { bonus: 2 }, { bonus: [] }, sloty);

  assert.equal(wynik.ok, true, "opcjonalnosc z deklaracji nie zadzialala");
});

test("punkty, wchodzi_do i unikalnosc sa przenoszone dalej", () => {
  const sloty = slotyFazy("doubleelim", {
    slots: [
      {
        klucz: "ub_winner",
        limit: 1,
        punkty: 4,
        wchodzi_do: "sf",
        unikalnosc: "wejscia",
      },
    ],
  });

  assert.equal(sloty[0].punkty, 4);
  assert.equal(sloty[0].wchodzi_do, "sf");
  assert.equal(sloty[0].unikalnosc, "wejscia");
});

// NIEZMIENNIK: BLEDNA DEKLARACJA ODPADA W CALOSCI

const ZLE_DEKLARACJE = [
  ["pusta tablica", []],
  ["nie tablica", { slots: "duzo" }],
  ["slot nie jest obiektem", [{ klucz: "a", limit: 1 }, "druga"]],
  ["brak klucza", [{ limit: 1 }]],
  ["klucz nie jest napisem", [{ klucz: 7, limit: 1 }]],
  ["klucz zaczyna sie od cyfry", [{ klucz: "1slot", limit: 1 }]],
  ["klucz ma spacje", [{ klucz: "ub winner", limit: 1 }]],
  ["klucz powtorzony", [{ klucz: "a", limit: 1 }, { klucz: "a", limit: 2 }]],
  ["klucz o nazwie slots", [{ klucz: "slots", limit: 1 }]],
  ["limit ujemny", [{ klucz: "a", limit: -1 }]],
  ["limit ponad 64", [{ klucz: "a", limit: 65 }]],
  ["limit ulamkowy", [{ klucz: "a", limit: 1.5 }]],
  ["limit nieliczbowy", [{ klucz: "a", limit: "dwa" }]],
  ["brak limitu", [{ klucz: "a" }]],
  ["etykieta nie jest napisem", [{ klucz: "a", limit: 1, etykieta: 5 }]],
  ["opcjonalny nie jest logiczny", [{ klucz: "a", limit: 1, opcjonalny: "tak" }]],
  ["punkty nieliczbowe", [{ klucz: "a", limit: 1, punkty: "duzo" }]],
  ["wchodzi_do nie jest napisem", [{ klucz: "a", limit: 1, wchodzi_do: 3 }]],
  ["unikalnosc nie jest napisem", [{ klucz: "a", limit: 1, unikalnosc: true }]],
];

test("kazda bledna deklaracja wraca do slotow domyslnych", () => {
  for (const [opis, slots] of ZLE_DEKLARACJE) {
    const klucze = slotyFazy("doubleelim", { slots }).map((s) => s.klucz);

    assert.deepEqual(
      klucze,
      Object.keys(DOMYSLNE.doubleelim),
      `${opis}: deklaracja zostala przyjeta, a nie powinna`,
    );
  }
});

test("jeden zly slot uniewaznia CALA deklaracje, nie tylko siebie", () => {
  const klucze = slotyFazy("doubleelim", {
    slots: [
      { klucz: "dobry_a", limit: 1 },
      { klucz: "dobry_b", limit: 1 },
      { klucz: "zly", limit: 999 },
    ],
  }).map((s) => s.klucz);

  assert.deepEqual(
    klucze,
    Object.keys(DOMYSLNE.doubleelim),
    "deklaracja zostala przyjeta po kawalku",
  );
});

test("klucz `slots` nie jest traktowany jak grupa do sprawdzenia", () => {
  // scalLimity nigdy nie wstawi `slots` do limitow, ale gdyby kiedys trafil
  // tam inna droga, nie moze udawac grupy wyboru.
  const wynik = sprawdzTyp(
    "doubleelim",
    { ub_winner: 1, slots: [{ klucz: "ub_winner", limit: 1 }] },
    { ub_winner: ["A"] },
  );

  assert.equal(wynik.ok, true, "`slots` zostal policzony jako grupa");
});

// ZAPIS Z PANELU NIE KASUJE DEKLARACJI

test("zapis z panelu zachowuje sloty, o ktorych panel nie wie", async () => {
  const pula = atrapaPuli([
    { phase: "doubleelim", config: { slots: SLOTY_KRAKOW } },
  ]);

  await setEventPickemConfig(pula, "1", 1, [
    { phase: "doubleelim", enabled: true, limity: { upperFinalA: 2 } },
  ]);

  const insert = pula.zapytania.find((z) => /INSERT/i.test(z.sql));

  assert.ok(insert, "zapis nie doszedl do skutku");

  const config = JSON.parse(insert.params[0][0][4]);

  assert.ok(Array.isArray(config.slots), "deklaracja slotow zniknela przy zapisie");
  assert.deepEqual(
    config.slots.map((s) => s.klucz),
    ["ub_winner", "ub_final_loser", "lb_advancing"],
  );
  assert.equal(config.lb_advancing, 4, "limity nie poszly za deklaracja");
});

test("zapis bez slotow w bazie nadal zapisuje same limity", async () => {
  const pula = atrapaPuli([]);

  await setEventPickemConfig(pula, "1", 1, [
    { phase: "stage1", enabled: true, limity: { advancing: 4 } },
  ]);

  const insert = pula.zapytania.find((z) => /INSERT/i.test(z.sql));
  const config = JSON.parse(insert.params[0][0][4]);

  assert.equal(config.slots, undefined, "doszedl klucz slots, choc nikt go nie podal");
  assert.equal(config.advancing, 4);
  assert.equal(config.x3_0, 2);
});

test("wywolujacy moze podac sloty wprost", async () => {
  const pula = atrapaPuli([]);

  await setEventPickemConfig(pula, "1", 1, [
    { phase: "doubleelim", enabled: true, sloty: SLOTY_KRAKOW },
  ]);

  const insert = pula.zapytania.find((z) => /INSERT/i.test(z.sql));
  const config = JSON.parse(insert.params[0][0][4]);

  assert.deepEqual(
    config.slots.map((s) => s.klucz),
    ["ub_winner", "ub_final_loser", "lb_advancing"],
  );
});

test("bledna deklaracja podana przez wywolujacego nie trafia do bazy", async () => {
  const pula = atrapaPuli([]);

  await setEventPickemConfig(pula, "1", 1, [
    { phase: "doubleelim", enabled: true, sloty: [{ klucz: "a", limit: 999 }] },
  ]);

  const insert = pula.zapytania.find((z) => /INSERT/i.test(z.sql));
  const config = JSON.parse(insert.params[0][0][4]);

  assert.equal(config.slots, undefined, "bledna deklaracja zostala zapisana");
  assert.equal(config.upperFinalA, 2, "nie wrocily limity domyslne");
});
