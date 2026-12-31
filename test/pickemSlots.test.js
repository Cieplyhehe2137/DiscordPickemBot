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
  FAZY_PO_KLUCZU,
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
  { klucz: "upperFinalA", etykieta: "Zwyciezca Upper Bracket", limit: 1 },
  { klucz: "lowerFinalA", etykieta: "Przegrany finalu UB", limit: 1 },
  { klucz: "upperFinalB", etykieta: "Awansujace z Lower Bracket", limit: 4 },
];

test("zadeklarowane sloty zastepuja domyslne", () => {
  const sloty = slotyFazy("doubleelim", { slots: SLOTY_KRAKOW });

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    ["upperFinalA", "lowerFinalA", "upperFinalB"],
  );
  assert.equal(sloty[2].limit, 4);
  assert.equal(sloty[0].etykieta, "Zwyciezca Upper Bracket");
});

test("limity ida z deklaracji, plaskie klucze obok niej sa pomijane", async () => {
  const pula = atrapaPuli([
    { config: { slots: SLOTY_KRAKOW, upperFinalA: 2, upperFinalB: 99 } },
  ]);

  const limity = await getPhaseLimits(pula, "1", 1, "doubleelim");

  assert.deepEqual(limity, {
    upperFinalA: 1,
    lowerFinalA: 1,
    upperFinalB: 4,
  });
  // Slot domyslny, ktorego deklaracja NIE wymienia, ma zniknac - inaczej
  // formularz pokazalby czwarte pole, ktorego format Krakowa 2027 nie ma.
  assert.equal(
    limity.lowerFinalB,
    undefined,
    "slot domyslny przetrwal deklaracje, ktora go nie wymienia",
  );
});

test("sprawdzTyp widzi zadeklarowane sloty BEZ zmiany sygnatury", () => {
  // To jest sedno etapu 1: grupy biora sie z kluczy `limity`, a te zawsze
  // pochodza ze scalLimity. Dzieki temu 21 plikow wolajacych sprawdzTyp
  // nie wymaga zadnej zmiany.
  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 4 };

  assert.equal(
    sprawdzTyp("doubleelim", limity, {
      upperFinalA: ["A"],
      lowerFinalA: ["B"],
      upperFinalB: ["C", "D", "E", "F"],
    }).ok,
    true,
  );

  assert.equal(
    sprawdzTyp("doubleelim", limity, {
      upperFinalA: ["A"],
      lowerFinalA: ["A"],
      upperFinalB: ["C", "D", "E", "F"],
    }).ok,
    false,
    "powtorzona druzyna miedzy zadeklarowanymi slotami przeszla",
  );
});

test("podane sloty daja etykiete z deklaracji w komunikacie bledu", () => {
  const sloty = slotyFazy("doubleelim", { slots: SLOTY_KRAKOW });
  const limity = { upperFinalA: 1, lowerFinalA: 1, upperFinalB: 4 };

  const wynik = sprawdzTyp(
    "doubleelim",
    limity,
    { upperFinalA: [], lowerFinalA: ["B"], upperFinalB: ["C", "D", "E", "F"] },
    sloty,
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /Zwyciezca Upper Bracket/);
});

test("slot opcjonalny z deklaracji przepuszcza pusta liste", () => {
  const sloty = slotyFazy("doubleelim", {
    slots: [{ klucz: "lowerFinalB", limit: 2, opcjonalny: true }],
  });

  const wynik = sprawdzTyp("doubleelim", { lowerFinalB: 2 }, { lowerFinalB: [] }, sloty);

  assert.equal(wynik.ok, true, "opcjonalnosc z deklaracji nie zadzialala");
});

test("punkty, wchodzi_do i unikalnosc sa przenoszone dalej", () => {
  const sloty = slotyFazy("doubleelim", {
    slots: [
      {
        klucz: "upperFinalA",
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

// ZRODLA SLOTU: SKAD BIERZE DRUZYNY, KTORYCH NIKT NIE TYPUJE
//
// ETAP 1 NICZEGO NIE WYLICZA. Te testy pilnuja DEKLARACJI - tego, ze da sie
// zapisac poprawny przeplyw, a kazdy ksztalt, ktorego nie da sie sensownie
// wyliczyc, odpada zanim ktokolwiek sprobuje.

test("slot bez zrodel ma pusta liste, nie brak pola", () => {
  // Ksztalt slotu nie moze zalezec od tego, skad slot pochodzi - inaczej
  // kazdy czytajacy musialby pytac, czy pole w ogole istnieje.
  const zDeklaracji = slotyFazy("doubleelim", {
    slots: [{ klucz: "upperFinalA", limit: 2 }],
  });

  assert.deepEqual(zDeklaracji[0].zrodla, []);

  for (const faza of FAZY) {
    for (const slot of slotyFazy(faza)) {
      assert.deepEqual(
        slot.zrodla,
        [],
        `${faza}/${slot.klucz}: slot domyslny ma zrodla`,
      );
    }
  }
});

test("SLOT Z WALIDACJI WRACA DO WALIDACJI bez zmian", () => {
  // Zapis z panelu przepuszcza gotowe sloty przez te sama walidacje drugi
  // raz (scalLimity), wiec to, co z niej wychodzi, MUSI do niej wchodzic.
  // Pierwsza wersja tego etapu odrzucala `zrodla: []` jako podejrzana pustke
  // i kasowalaby format turnieju przy pierwszym "zapisz" - bez bledu, bo
  // deklaracja po prostu wracala do slotow domyslnych.
  const pierwsze = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2 },
      { klucz: "lowerFinalA", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "przegrany" }] },
    ],
  });

  const drugie = slotyFazy("doubleelim", { slots: pierwsze });

  assert.deepEqual(drugie, pierwsze, "drugie przejscie zmienilo sloty");
});

test("zrodla przechodza do slotu, pole po polu", () => {
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2 },
      {
        klucz: "lowerFinalA",
        limit: 2,
        zrodla: [{ z: "upperFinalA", bierze: "przegrany", nieznane: "x" }],
      },
    ],
  });

  assert.equal(sloty.length, 2, "deklaracja ze zrodlami zostala odrzucona");

  // Przepisane pole po polu: literowka obok `z` i `bierze` nie ma jechac
  // dalej jako ustawienie, ktore ktos kiedys zacznie czytac.
  assert.deepEqual(sloty[1].zrodla, [{ z: "upperFinalA", bierze: "przegrany" }]);
});

test("SLOT W CALOSCI WYLICZONY jest poprawny", () => {
  // To jest ten przypadek, o ktory chodzi przy zwyciezcy Upper Bracketu:
  // tyle zrodel, ile miejsc, wiec nie ma w slocie nic do wybrania.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2 },
      {
        klucz: "lowerFinalA",
        limit: 1,
        zrodla: [{ z: "upperFinalA", bierze: "zwyciezca" }],
      },
    ],
  });

  assert.equal(sloty.length, 2, "slot bez miejsca na typ zostal odrzucony");
  assert.equal(sloty[1].zrodla.length, sloty[1].limit);
});

test("ODWOLANIE W PRZOD jest poprawne", () => {
  // Slot wolno wymienic przed tym, z ktorego bierze. Gdyby graf byl
  // sprawdzany w trakcie petli, kolejnosc wpisow w konfiguracji decydowalaby
  // o tym, czy format turnieju w ogole wchodzi.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      {
        klucz: "lowerFinalA",
        limit: 2,
        zrodla: [{ z: "upperFinalA", bierze: "przegrany" }],
      },
      { klucz: "upperFinalA", limit: 2 },
    ],
  });

  assert.equal(sloty.length, 2, "odwolanie w przod zostalo odrzucone");
  assert.deepEqual(
    sloty.map((s) => s.klucz),
    ["lowerFinalA", "upperFinalA"],
    "kolejnosc z deklaracji nie zostala zachowana",
  );
});

test("WIECEJ ZRODEL NIZ MIEJSC odpada", () => {
  // Przepuszczone, dalo by slot, w ktorym ostatnia druzyna nie ma sie gdzie
  // zmiescic - i nie da sie powiedziec, ktora wypada, bo zrodla nie maja
  // pierwszenstwa.
  const klucze = slotyFazy("doubleelim", {
    slots: [
      {
        klucz: "upperFinalA",
        limit: 1,
        zrodla: [
          { z: "lowerFinalA", bierze: "zwyciezca" },
          { z: "lowerFinalB", bierze: "zwyciezca" },
        ],
      },
      { klucz: "lowerFinalA", limit: 2 },
      { klucz: "lowerFinalB", limit: 2 },
    ],
  }).map((s) => s.klucz);

  assert.deepEqual(klucze, Object.keys(DOMYSLNE.doubleelim));
});

test("TO SAMO ZRODLO DWA RAZY odpada", () => {
  // Wpisaloby te sama druzyne dwa razy do jednego slotu.
  const klucze = slotyFazy("doubleelim", {
    slots: [
      {
        klucz: "upperFinalA",
        limit: 2,
        zrodla: [
          { z: "lowerFinalA", bierze: "zwyciezca" },
          { z: "lowerFinalA", bierze: "zwyciezca" },
        ],
      },
      { klucz: "lowerFinalA", limit: 2 },
    ],
  }).map((s) => s.klucz);

  assert.deepEqual(klucze, Object.keys(DOMYSLNE.doubleelim));
});

// CYKLE. Wyliczanie musi zaczac od slotu bez zrodel i isc w gore, a w cyklu
// takiego slotu nie ma. Skonczyloby sie zapetleniem albo czyms gorszym: slot
// zostalby pusty i wygladal na nieobstawiony, choc nikt niczego nie pominal.

const CYKLE = [
  [
    "slot bierze z samego siebie",
    [{ klucz: "upperFinalA", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "zwyciezca" }] }],
  ],
  [
    "dwa sloty biora z siebie nawzajem",
    [
      { klucz: "upperFinalA", limit: 2, zrodla: [{ z: "lowerFinalA", bierze: "zwyciezca" }] },
      { klucz: "lowerFinalA", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "zwyciezca" }] },
    ],
  ],
  [
    "cykl przez trzeci slot",
    [
      { klucz: "upperFinalA", limit: 2, zrodla: [{ z: "lowerFinalA", bierze: "zwyciezca" }] },
      { klucz: "lowerFinalA", limit: 2, zrodla: [{ z: "upperFinalB", bierze: "zwyciezca" }] },
      { klucz: "upperFinalB", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "zwyciezca" }] },
    ],
  ],
];

test("KAZDY CYKL odpada, a sprawdzenie nie wisi", () => {
  for (const [opis, slots] of CYKLE) {
    const klucze = slotyFazy("doubleelim", { slots }).map((s) => s.klucz);

    assert.deepEqual(
      klucze,
      Object.keys(DOMYSLNE.doubleelim),
      `${opis}: cykl zostal przyjety`,
    );
  }
});

test("laniuch zrodel BEZ cyklu przechodzi", () => {
  // Ten sam ksztalt co cykl, tylko bez zamkniecia - sprawdzenie nie moze
  // odrzucac kazdego dluzszego przeplywu przy okazji.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2 },
      { klucz: "lowerFinalA", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "przegrany" }] },
      { klucz: "upperFinalB", limit: 2, zrodla: [{ z: "lowerFinalA", bierze: "zwyciezca" }] },
      { klucz: "lowerFinalB", limit: 2, zrodla: [{ z: "upperFinalB", bierze: "przegrany" }] },
    ],
  });

  assert.equal(sloty.length, 4, "lancuch zrodel zostal odrzucony");
});

test("DWA SLOTY Z TEGO SAMEGO ZRODLA przechodza", () => {
  // Zwyciezca idzie w jedno miejsce, przegrany w drugie - to jest zwykly
  // przeplyw drabinki, nie blad.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 2 },
      { klucz: "lowerFinalA", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "zwyciezca" }] },
      { klucz: "lowerFinalB", limit: 2, zrodla: [{ z: "upperFinalA", bierze: "przegrany" }] },
    ],
  });

  assert.equal(sloty.length, 3, "rozejscie sie zwyciezcy i przegranego odpadlo");
});

// Deklaracja, w ktorej slot zrodlowy ISTNIEJE, wiec jedynym bledem jest
// ksztalt samego wpisu.
//
// BEZ TEGO TESTY BYLY NIECELNE: wskazywaly slot spoza deklaracji, wiec
// odrzucalo je sprawdzenie grafu ("nie znam takiego klucza"), a nie to, co
// glosila ich nazwa. Wylaczenie sprawdzen ksztaltu niczego wtedy nie psulo -
// pokazal to dopiero sabotaz.
const zeZrodlem = (zrodla) => [
  { klucz: "upperFinalA", limit: 2, zrodla },
  { klucz: "lowerFinalA", limit: 2 },
];

// NIEZMIENNIK: BLEDNA DEKLARACJA ODPADA W CALOSCI

const ZLE_DEKLARACJE = [
  ["pusta tablica", []],
  ["nie tablica", { slots: "duzo" }],
  ["slot nie jest obiektem", [{ klucz: "upperFinalA", limit: 1 }, "druga"]],
  ["brak klucza", [{ limit: 1 }]],
  ["klucz nie jest napisem", [{ klucz: 7, limit: 1 }]],
  ["klucz zaczyna sie od cyfry", [{ klucz: "1slot", limit: 1 }]],
  ["klucz ma spacje", [{ klucz: "ub winner", limit: 1 }]],
  ["klucz powtorzony", [{ klucz: "upperFinalA", limit: 1 }, { klucz: "upperFinalA", limit: 2 }]],
  ["klucz o nazwie slots", [{ klucz: "slots", limit: 1 }]],
  ["limit ujemny", [{ klucz: "upperFinalA", limit: -1 }]],
  ["limit ponad 64", [{ klucz: "upperFinalA", limit: 65 }]],
  ["limit ulamkowy", [{ klucz: "upperFinalA", limit: 1.5 }]],
  ["limit nieliczbowy", [{ klucz: "upperFinalA", limit: "dwa" }]],
  ["brak limitu", [{ klucz: "upperFinalA" }]],
  ["etykieta nie jest napisem", [{ klucz: "upperFinalA", limit: 1, etykieta: 5 }]],
  ["opcjonalny nie jest logiczny", [{ klucz: "upperFinalA", limit: 1, opcjonalny: "tak" }]],
  ["punkty nieliczbowe", [{ klucz: "upperFinalA", limit: 1, punkty: "duzo" }]],
  ["wchodzi_do nie jest napisem", [{ klucz: "upperFinalA", limit: 1, wchodzi_do: 3 }]],
  ["unikalnosc nie jest napisem", [{ klucz: "upperFinalA", limit: 1, unikalnosc: true }]],
  ["zrodla nie sa tablica", [{ klucz: "upperFinalA", limit: 2, zrodla: {} }]],
  ["zrodlo jest null", zeZrodlem([null])],
  ["zrodlo nie jest obiektem", zeZrodlem(["lowerFinalA"])],
  ["zrodlo jest tablica", zeZrodlem([[]])],
  ["zrodlo bez z", zeZrodlem([{ bierze: "zwyciezca" }])],
  ["z nie jest napisem", zeZrodlem([{ z: 7, bierze: "zwyciezca" }])],
  ["zrodlo bez bierze", zeZrodlem([{ z: "lowerFinalA" }])],
  ["bierze spoza dwoch znanych", zeZrodlem([{ z: "lowerFinalA", bierze: "trzeci" }])],
  ["bierze pustym napisem", zeZrodlem([{ z: "lowerFinalA", bierze: "" }])],
  [
    "zrodlo spoza fazy",
    [{ klucz: "upperFinalA", limit: 2, zrodla: [{ z: "semifinalA", bierze: "zwyciezca" }] }],
  ],
  [
    "zrodlo spoza TEJ deklaracji",
    [{ klucz: "upperFinalA", limit: 2, zrodla: [{ z: "lowerFinalB", bierze: "zwyciezca" }] }],
  ],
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
      { klucz: "upperFinalA", limit: 1 },
      { klucz: "lowerFinalA", limit: 1 },
      { klucz: "upperFinalB", limit: 999 },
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
    { upperFinalA: 1, slots: [{ klucz: "upperFinalA", limit: 1 }] },
    { upperFinalA: ["A"] },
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
    ["upperFinalA", "lowerFinalA", "upperFinalB"],
  );
  assert.equal(config.upperFinalB, 4, "limity nie poszly za deklaracja");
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
    ["upperFinalA", "lowerFinalA", "upperFinalB"],
  );
});

test("bledna deklaracja podana przez wywolujacego nie trafia do bazy", async () => {
  const pula = atrapaPuli([]);

  await setEventPickemConfig(pula, "1", 1, [
    { phase: "doubleelim", enabled: true, sloty: [{ klucz: "upperFinalA", limit: 999 }] },
  ]);

  const insert = pula.zapytania.find((z) => /INSERT/i.test(z.sql));
  const config = JSON.parse(insert.params[0][0][4]);

  assert.equal(config.slots, undefined, "bledna deklaracja zostala zapisana");
  assert.equal(config.upperFinalA, 2, "nie wrocily limity domyslne");
});

// KLUCZ SLOTU MUSI MIEC GDZIE ZAPISAC TYP
//
// Niezmiennik przywrocony w etapie 5 planu drabinki. Przed etapem 1 pilnowalo
// go scalLimity, ktore iterowalo po `Object.keys(domyslne)` i nieznane klucze
// ignorowalo. Etap 1 zrobil z limitow pochodna slotow i ochrona zniknela -
// a byla nosna, bo typy faz siedza w stalych kolumnach.
//
// ETAP 2 ZDJAL GO WYBIORCZO. Dla double elimination powod zniknal przy
// migracji 0018: typ lezy w kolumnie `picks` jako JSON pod kluczem slotu,
// wiec slot o nowym kluczu MA gdzie trzymac typ. Dla pozostalych pieciu faz
// niezmiennik stoi dokladnie tak, jak stal.

test("FAZA PO KLUCZU przyjmuje slot o nowym kluczu", () => {
  // Tabelka z planu (ub_winner / ub_final_loser / lb_advancing) wlasnie tu
  // przestaje sie zatrzymywac.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "ub_winner", limit: 1 },
      { klucz: "lb_advancing", limit: 4 },
    ],
  });

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    ["ub_winner", "lb_advancing"],
    "nowy klucz zostal odrzucony mimo zapisu po kluczu",
  );
  assert.ok(sloty.every((s) => s.zadeklarowany));
});

test("FAZA NA KOLUMNACH nadal odrzuca nowy klucz, W CALOSCI", () => {
  for (const faza of FAZY) {
    if (FAZY_PO_KLUCZU.includes(faza)) continue;

    const sloty = slotyFazy(faza, {
      slots: [
        { klucz: Object.keys(DOMYSLNE[faza])[0], limit: 1 },
        { klucz: "ub_winner", limit: 1 },
      ],
    });

    assert.deepEqual(
      sloty.map((s) => s.klucz),
      Object.keys(DOMYSLNE[faza]),
      `${faza}: nieznany klucz nie cofnal deklaracji do slotow domyslnych`,
    );
  }
});

test("KAZDA FAZA PO KLUCZU ma gdzie ten klucz trzymac", async () => {
  // To jest podstawa zwolnienia: faza moze przyjac nowy klucz tylko wtedy,
  // gdy jej zapis ma kolumne `picks`. Faza dopisana do FAZY_PO_KLUCZU bez
  // takiej kolumny traci typ PO CICHU - dokladnie ten blad, przed ktorym
  // straznik chroni.
  //
  // DO MIGRACJI 0019 STALA TU ROWNOSC, bo `picks` miala jedna faza i obie
  // listy znaczyly to samo. Teraz kolumne ma kazda z szesciu, a to warunek
  // KONIECZNY, nie wystarczajacy: trasy gracza przyjmuja nadal trzy stale
  // pola (`three_zero`, `zero_three`, `advancing` i odpowiedniki), a bot
  // sklada formularz z tych samych kluczy, wiec slot o NOWYM kluczu nie ma
  // jak do zapisu dojechac. Zwolnienie kolejnej fazy to zmiana kontraktu
  // zadania i formularzy - juz bez migracji.
  const { FAZY_TYPOW } = await import(
    "../server/lib/phasePredictionStore.js"
  );

  const bezJsona = FAZY_PO_KLUCZU.filter(
    (faza) => !FAZY_TYPOW[faza]?.kolumnaJson,
  );

  assert.deepEqual(
    bezJsona,
    [],
    "faza przyjmuje nowy klucz, a nie ma kolumny picks",
  );
});

test("nowy klucz WCHODZI w limity fazy po kluczu", async () => {
  const pula = atrapaPuli([
    { config: { slots: [{ klucz: "lb_advancing", limit: 4 }] } },
  ]);

  const limity = await getPhaseLimits(pula, "1", 1, "doubleelim");

  assert.equal(limity.lb_advancing, 4, "nowa grupa nie weszla w limity");
  assert.deepEqual(Object.keys(limity), ["lb_advancing"]);
});

test("nieznany klucz nie przeciska sie przez limity fazy na kolumnach", async () => {
  const pula = atrapaPuli([
    { config: { slots: [{ klucz: "lb_advancing", limit: 4 }] } },
  ]);

  const limity = await getPhaseLimits(pula, "1", 1, "playoffs");

  assert.equal(limity.lb_advancing, undefined, "nieznana grupa weszla w limity");
  assert.deepEqual(
    Object.keys(limity).sort(),
    Object.keys(DOMYSLNE.playoffs).sort(),
  );
});

test("zrodlo moze wskazywac NOWY klucz", () => {
  // Bez tego etap 2 nie dawalby nic nowego: caly przeplyw z pytania
  // (zwyciezca finalu UB -> polfinal) stoi na slotach, ktorych dzis nie ma.
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinal", limit: 2 },
      {
        klucz: "semifinalA",
        limit: 2,
        zrodla: [{ z: "upperFinal", bierze: "zwyciezca" }],
      },
    ],
  });

  assert.equal(sloty.length, 2, "deklaracja nowego przeplywu zostala odrzucona");
  assert.deepEqual(sloty[1].zrodla, [{ z: "upperFinal", bierze: "zwyciezca" }]);
});

test("nowy klucz NIE omija pozostalych sprawdzen", () => {
  // Zwolnienie dotyczy wylacznie tego, czy kod zna klucz. Reszta walidacji
  // ma dzialac tak samo, inaczej "nowy klucz" bylby furtka na wszystko.
  const zle = [
    ["klucz ze spacja", [{ klucz: "ub winner", limit: 1 }]],
    ["klucz o nazwie slots", [{ klucz: "slots", limit: 1 }]],
    ["brak limitu", [{ klucz: "ub_winner" }]],
    ["limit ponad 64", [{ klucz: "ub_winner", limit: 65 }]],
    ["punkty ujemne", [{ klucz: "ub_winner", limit: 1, punkty: -5 }]],
    [
      "zrodlo do nieistniejacego slotu",
      [{ klucz: "ub_winner", limit: 1, zrodla: [{ z: "ub_loser", bierze: "zwyciezca" }] }],
    ],
    [
      "cykl na nowych kluczach",
      [
        { klucz: "ub_winner", limit: 1, zrodla: [{ z: "lb_winner", bierze: "zwyciezca" }] },
        { klucz: "lb_winner", limit: 1, zrodla: [{ z: "ub_winner", bierze: "zwyciezca" }] },
      ],
    ],
  ];

  for (const [opis, slots] of zle) {
    assert.deepEqual(
      slotyFazy("doubleelim", { slots }).map((s) => s.klucz),
      Object.keys(DOMYSLNE.doubleelim),
      `${opis}: deklaracja zostala przyjeta, a nie powinna`,
    );
  }
});

test("kazdy klucz domyslny ma kolumne w bazie, i odwrotnie", async () => {
  // Na tej rownowaznosci stoi caly niezmiennik: "klucz, ktory faza zna"
  // znaczy to samo, co "klucz, ktory ma gdzie trzymac typ" - ale tylko
  // dopoki obie listy sa identyczne. Gdyby ktos dolozyl slot domyslny bez
  // kolumny, sprawdzenie klucza przestaloby chronic przed utrata typu,
  // nie dajac po sobie znac.
  const { FAZY_TYPOW } = await import(
    "../server/lib/phasePredictionStore.js"
  );

  for (const faza of FAZY) {
    const opis = FAZY_TYPOW[faza];

    assert.ok(opis, `faza ${faza} nie ma gdzie zapisac typu`);

    assert.deepEqual(
      Object.keys(DOMYSLNE[faza]).sort(),
      Object.keys(opis.kolumny).sort(),
      `faza ${faza}: klucze slotow rozjechaly sie z kolumnami zapisu`,
    );
  }
});
