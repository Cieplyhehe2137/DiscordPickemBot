/**
 * FORMULARZE WYNIKU FAZY CZYTAJA SLOTY - I NADAL TRAFIAJA W TE SAME POLA.
 *
 * Cztery uchwyty `open*ResultsDropdown` mialy wypisane w kodzie: ile list,
 * pod jakimi kluczami i w jakiej kolejnosci. Slot, ktorego kod nie zna, nie
 * dostawal pola i nie byl nigdzie wspomniany - admin nie mial jak wpisac
 * wyniku, ktory turniej ma w konfiguracji.
 *
 * DRUGI ZESTAW IDENTYFIKATOROW. Listy wyniku maja WLASNE `customId`, inne niz
 * listy typowania, i nie wynikaja z nich zadna regula (typ: `playin_select`,
 * wynik: `official_playin_teams`). Dlatego mapy sa dwie - a ten plik zderza
 * KAZDY identyfikator z mapy wyniku z dwoma miejscami, ktore musza go znac:
 * z tablica tras (maps/selectMap.js) i z uchwytem zapisu. Oba czytane ze
 * ZRODLA, nie przepisane tutaj. Gdyby formularz zaczal wystawiac identyfikator
 * nieznany ktoremukolwiek z nich, lista wygladalaby normalnie, a wpisany wynik
 * przepadalby po cichu - czyli dokladnie tak, jak dzialo sie z Upper Final B,
 * zanim ktos to zauwazyl.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  MAX_SELECT_ROWS,
  RESULT_SLOT_CUSTOM_IDS,
  resultSlotCustomId,
  resultFormSlots,
  resultUnsupportedNote,
  slotLabel,
  slotWording,
} = require("../utils/phaseFormRows");

const { slotyFazy } = require("../utils/eventPickemConfig");

const {
  buildSwissComponents,
} = require("../handlers/swiss/openSwissResultsDropdown");

const KORZEN = path.join(__dirname, "..");

function czytaj(...czesci) {
  return fs.readFileSync(path.join(KORZEN, ...czesci), "utf8");
}

const OTWIERAJACE = {
  doubleelim: ["doubleelim", "openDoubleElimResultsDropdown.js"],
  playin: ["playin", "openPlayinResultsDropdown.js"],
  playoffs: ["playoffs", "openPlayoffsResultsDropdown.js"],
  swiss: ["swiss", "openSwissResultsDropdown.js"],
};

const ZAPISUJACE = {
  doubleelim: ["doubleelim", "submitDoubleElimResultsDropdown.js"],
  playin: ["playin", "submitPlayinResultsDropdown.js"],
  playoffs: ["playoffs", "submitPlayoffsResultsDropdown.js"],
  swiss: ["swiss", "submitSwissResultsDropdown.js"],
};

function wszystkieIdentyfikatory() {
  return Object.entries(RESULT_SLOT_CUSTOM_IDS).flatMap(([faza, mapa]) =>
    Object.entries(mapa).map(([klucz, id]) => ({ faza, klucz, id })),
  );
}

test("KAZDY IDENTYFIKATOR WYNIKU MA TRASE w tablicy przekierowan", () => {
  // Router dopasowuje najpierw WPROST, potem po PREFIKSIE - wiec klucz
  // tablicy albo rowna sie identyfikatorowi, albo jest jego poczatkiem
  // (tak jedzie Swiss, ktory dokleja etap i numer strony).
  const selectMap = require("../maps/selectMap");

  const klucze = Object.keys(selectMap);

  for (const { faza, id } of wszystkieIdentyfikatory()) {
    const trafia = klucze.some((k) => id === k || id.startsWith(k));

    assert.ok(
      trafia,
      `${faza}: identyfikator ${id} nie ma trasy - lista zadziala, a wynik przepadnie`,
    );
  }
});

test("IDENTYFIKATOR Z FORMULARZA JEST TYM, KTOREGO SZUKA ZAPIS WYNIKU", () => {
  // DOUBLE ELIM: zapis ma mape identyfikator -> kolumna, wiec identyfikator
  // musi stac w jego zrodle doslownie.
  const de = czytaj("handlers", ...ZAPISUJACE.doubleelim);

  for (const id of Object.values(RESULT_SLOT_CUSTOM_IDS.doubleelim)) {
    assert.ok(de.includes(id), `zapis Double Elim nie zna ${id}`);
  }

  // PLAY-IN: zapis porownuje wprost.
  const playin = czytaj("handlers", ...ZAPISUJACE.playin);

  for (const id of Object.values(RESULT_SLOT_CUSTOM_IDS.playin)) {
    assert.ok(playin.includes(id), `zapis Play-In nie zna ${id}`);
  }

  // PLAYOFFS: zapis OBCINA przedrostek `results_playoffs_` i tym, co zostaje,
  // nazywa pole w podreczym stanie (`local.<pole>`). Czyli identyfikator musi
  // dawac po obcieciu nazwe, ktora zapis potem CZYTA - a nie dowolna.
  const playoffs = czytaj("handlers", ...ZAPISUJACE.playoffs);

  assert.ok(
    playoffs.includes('customId.replace("results_playoffs_", "")'),
    "zapis Playoffs przestal wyprowadzac nazwe pola z identyfikatora",
  );

  for (const [klucz, id] of Object.entries(RESULT_SLOT_CUSTOM_IDS.playoffs)) {
    const pole = id.replace("results_playoffs_", "");

    assert.ok(
      new RegExp("local\\." + pole + "\\b").test(playoffs),
      `slot ${klucz} wystawia ${id}, czyli pole "${pole}" - a zapis go nie czyta`,
    );
  }

  // SWISS: zapis rozpoznaje liste po POCZATKU identyfikatora, bo formularz
  // dokleja etap i numer strony.
  const swiss = czytaj("handlers", ...ZAPISUJACE.swiss);

  for (const id of Object.values(RESULT_SLOT_CUSTOM_IDS.swiss)) {
    assert.ok(
      swiss.includes(`startsWith("${id}")`),
      `zapis Swissa nie rozpoznaje ${id}`,
    );
  }
});

test("KAZDY SLOT DOMYSLNY ma identyfikator takze po stronie WYNIKU", () => {
  const pary = [
    ["doubleelim", "doubleelim"],
    ["playin", "playin"],
    ["playoffs", "playoffs"],
    ["stage1", "swiss"],
    ["stage2", "swiss"],
    ["stage3", "swiss"],
  ];

  for (const [faza, przestrzen] of pary) {
    for (const slot of slotyFazy(faza)) {
      assert.ok(
        resultSlotCustomId(przestrzen, slot.klucz),
        `${faza}: slot ${slot.klucz} nie ma pola w formularzu wyniku`,
      );
    }
  }
});

test("ZADNA FAZA nie ma w mapie wyniku wiecej list, niz Discord przyjmie", () => {
  for (const [faza, mapa] of Object.entries(RESULT_SLOT_CUSTOM_IDS)) {
    const id = Object.values(mapa);

    assert.ok(
      id.length <= MAX_SELECT_ROWS,
      `${faza}: ${id.length} list, a miesci sie ${MAX_SELECT_ROWS}`,
    );

    assert.equal(
      new Set(id).size,
      id.length,
      `${faza}: ten sam identyfikator pod dwoma slotami`,
    );
  }

  // Identyfikator wyniku nie moze byc rowny identyfikatorowi typowania -
  // inaczej wybor gracza i wpis admina trafialyby do jednego uchwytu.
  const { SLOT_CUSTOM_IDS } = require("../utils/phaseFormRows");

  const typy = new Set(
    Object.values(SLOT_CUSTOM_IDS).flatMap((m) => Object.values(m)),
  );

  for (const { id } of wszystkieIdentyfikatory()) {
    assert.equal(
      typy.has(id),
      false,
      `${id} jest jednoczesnie identyfikatorem typu i wyniku`,
    );
  }
});

test("SLOT SPOZA SCHEMATU idzie do ostrzezenia, nie do kosza", () => {
  const sloty = [
    ...slotyFazy("playoffs"),
    { klucz: "grandFinal", etykieta: "Wielki finał", limit: 1 },
  ];

  const { doFormularza, bezObslugi } = resultFormSlots(sloty, "playoffs");

  assert.equal(doFormularza.length, 4);
  assert.deepEqual(
    bezObslugi.map((s) => s.klucz),
    ["grandFinal"],
  );

  const zdanie = resultUnsupportedNote(bezObslugi);

  assert.match(zdanie, /Wielki finał/);

  // ODSYLKA IDZIE W INNE MIEJSCE NIZ W FORMULARZU TYPOW. Admin nie typuje -
  // wynik wpisuje sie w panelu, ktory sklada pola ze slotow i dlatego
  // uniesie kazdy z nich.
  assert.match(zdanie, /panelu administratora/);

  assert.equal(resultUnsupportedNote([]), null, "bez powodu nie ma ostrzezenia");
});

test("SLOT Z LIMITEM 0 ZNIKA, i nie jest zglaszany jako nieobslugiwany", () => {
  // Tak turniej mowi "nie ma meczu o 3. miejsce". Discord odrzuca liste
  // z maxValues: 0, wiec wiersza MUSI nie byc. Dawny warunek `limity.third > 0`
  // w uchwycie Playoffs robil dokladnie to - i dlatego go juz tam nie ma.
  const sloty = slotyFazy("playoffs").map((slot) =>
    slot.klucz === "third" ? { ...slot, limit: 0 } : slot,
  );

  const { doFormularza, bezObslugi } = resultFormSlots(sloty, "playoffs");

  assert.deepEqual(
    doFormularza.map((s) => s.klucz),
    ["semifinalists", "finalists", "winner"],
  );

  assert.deepEqual(bezObslugi, []);
});

test("CZTERY FORMULARZE WYNIKU rysuja sie z petli po slotach", () => {
  for (const [przestrzen, [katalog, plik]] of Object.entries(OTWIERAJACE)) {
    const kod = czytaj("handlers", katalog, plik);

    assert.match(
      kod,
      /resultFormSlots\(/,
      `${plik}: nie pyta o sloty tej fazy`,
    );

    assert.match(
      kod,
      new RegExp('resultSlotCustomId\\("' + przestrzen + '"'),
      `${plik}: identyfikator nie idzie z jednego miejsca`,
    );

    assert.match(
      kod,
      /resultUnsupportedNote\(bezObslugi\)/,
      `${plik}: milczy o slotach, ktorych nie uniesie`,
    );

    // Limity bral z osobnego zapytania o to samo - sloty niosa te liczby.
    assert.equal(
      /getPhaseLimits/.test(kod),
      false,
      `${plik}: znow pyta baze o limity, ktore niosa sloty`,
    );

    // PELNA lista, nie jej kawalek.
    assert.equal(
      /doFormularza\.(slice|splice)\(/.test(kod),
      false,
      `${plik}: rysuje tylko czesc slotow, ktore mial uniesc`,
    );

    // Ostrzezenie ma DOJSC DO WIADOMOSCI, a nie tylko zostac policzone.
    assert.ok(
      /\$\{ostrzezenie\}/.test(kod) || /ostrzezenie \? \[/.test(kod),
      `${plik}: liczy ostrzezenie, ale nie wstawia go do wiadomosci`,
    );
  }
});

test("ZADEN FORMULARZ WYNIKU nie trzyma limitow pod wpisanym kluczem", () => {
  const zaszyte = {
    doubleelim: ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
    playin: ["teams"],
    playoffs: ["semifinalists", "finalists", "winner", "third"],
    swiss: ["x3_0", "x0_3", "advancing"],
  };

  for (const [przestrzen, klucze] of Object.entries(zaszyte)) {
    const [katalog, plik] = OTWIERAJACE[przestrzen];
    const kod = czytaj("handlers", katalog, plik);

    for (const klucz of klucze) {
      // Boolean, a nie doesNotMatch: przy bledzie assert wypisuje `actual`,
      // a tutaj `actual` to kilkaset linii zrodla.
      assert.equal(
        new RegExp("limity\\." + klucz + "\\b").test(kod),
        false,
        `${plik}: limity.${klucz} wrocilo`,
      );
    }
  }
});

test("SWISS: stan slotu ma gdzie leżeć - STATE_FIELDS pokrywa cala mape", () => {
  // getCurrentSwissResults oddaje `adv`, a slot nazywa sie `advancing`, wiec
  // klucza nie da sie uzyc wprost. Gdyby mapa przestala pokrywac ktorys slot,
  // formularz policzylby "0 z N" przy wpisanym juz wyniku i pozwolil dopisac
  // drugi raz tyle samo druzyn.
  const kod = czytaj("handlers", ...OTWIERAJACE.swiss);

  const wykaz = kod.match(/const STATE_FIELDS = \{([^}]+)\}/);

  assert.ok(wykaz, "znikla mapa STATE_FIELDS");

  const pokryte = [...wykaz[1].matchAll(/^\s*(\w+):/gm)].map((m) => m[1]);

  for (const klucz of Object.keys(RESULT_SLOT_CUSTOM_IDS.swiss)) {
    assert.ok(
      pokryte.includes(klucz),
      `slot ${klucz} ma pole w formularzu, ale nie ma gdzie trzymac stanu`,
    );
  }
});

test("SWISS: identyfikator niesie etap i numer strony, a napisy sa te same", () => {
  const teams = Array.from({ length: 16 }, (_, i) => "Team " + (i + 1));

  const { embed, components } = buildSwissComponents(
    "stage2",
    "stage2",
    teams,
    { x3_0: [], x0_3: [], adv: [] },
    slotyFazy("stage2"),
  );

  const id = components.map((r) => r.components[0].data.custom_id);

  assert.deepEqual(id, [
    "official_admin_swiss_3_0:stage2:p0",
    "official_admin_swiss_0_3:stage2:p0",
    "official_admin_swiss_advancing:stage2:p0",
    "confirm_official_swiss_results:stage2",
  ]);

  const napisy = components
    .slice(0, 3)
    .map((r) => r.components[0].data.placeholder);

  assert.deepEqual(napisy, [
    "3-0 (część 1)",
    "0-3 (część 1)",
    "Awans (część 1)",
  ]);

  // Limity ida ze slotow: awans ma 6, a nie liczbe wpisana w kod.
  assert.deepEqual(
    components.slice(0, 3).map((r) => r.components[0].data.max_values),
    [2, 2, 6],
  );

  assert.match(embed.data.description, /🔥 3-0: 0\/2/);
  assert.match(embed.data.description, /🚀 Awans: 0\/6/);
});

test("SWISS: wiersz uzupelnionego slotu jest wygaszony, a nie zniknięty", () => {
  const teams = Array.from({ length: 16 }, (_, i) => "Team " + (i + 1));

  // AWANS WYPELNIONY DO KONCA, 3-0 DO POLOWY - oba naraz, bo stan awansu
  // lezy w `cur` pod skrocona nazwa (`adv`) i to jedyne miejsce, w ktorym
  // nazwa pola rozjezdza sie z kluczem slotu. Przypadek wypelniajacy samo
  // 3-0 przepuszczal pomylke w tej jednej nazwie: formularz pokazywalby
  // "0/6" przy wpisanym juz komplecie i pozwolil dopisac drugie tyle.
  const awans = ["Team 5", "Team 6", "Team 7", "Team 8", "Team 9", "Team 10"];

  const { embed, components } = buildSwissComponents(
    "stage2",
    "stage2",
    teams,
    { x3_0: ["Team 1"], x0_3: [], adv: awans },
    slotyFazy("stage2"),
  );

  const listy = components.slice(0, 3).map((r) => r.components[0]);

  assert.equal(listy[0].data.disabled, false, "3-0 ma jeszcze jedno miejsce");
  assert.equal(listy[0].data.max_values, 1, "zostalo jedno miejsce, nie dwa");

  assert.equal(
    listy[2].data.disabled,
    true,
    "awans jest komplet, wiersz ma byc wygaszony",
  );

  assert.equal(listy[2].data.placeholder, "Awans uzupełnione");

  assert.match(
    embed.data.description,
    /Awans: 6\/6 – Team 5, Team 6/,
    "opis nie pokazuje wpisanego awansu - stan czytany spod zlego pola",
  );

  // Druzyny juz wpisane znikaja z opcji - w kazdej liscie.
  for (const lista of listy) {
    const wartosci = lista.options.map((o) => o.data.value);

    assert.equal(wartosci.includes("Team 1"), false);
    assert.equal(wartosci.includes("Team 5"), false);
    assert.equal(wartosci.length, 16 - 1 - awans.length);
  }
});

test("SWISS: ROSTER PONAD 25 DRUZYN mowi, czemu sie nie miesci", () => {
  // Ten formularz jako jedyny stronicuje opcje, wiec wierszy jest tyle, co
  // slotow RAZY strony. Przy 26 druzynach stara wersja budowala 3x2+1 = 7
  // wierszy, Discord odrzucal cala wiadomosc, a admin widzial tylko "Blad
  // podczas otwierania wynikow Swiss".
  const teams = Array.from({ length: 26 }, (_, i) => "Team " + (i + 1));

  const { embed, components } = buildSwissComponents(
    "stage2",
    "stage2",
    teams,
    { x3_0: [], x0_3: [], adv: [] },
    slotyFazy("stage2"),
  );

  assert.deepEqual(components, [], "nie da sie tego wyslac, wiec nie wysylamy");

  assert.match(embed.data.description, /26/);
  assert.match(embed.data.description, /panelu administratora/);

  // A 25 druzyn to jedna strona i formularz ma stanac normalnie.
  const graniczne = buildSwissComponents(
    "stage2",
    "stage2",
    Array.from({ length: 25 }, (_, i) => "Team " + (i + 1)),
    { x3_0: [], x0_3: [], adv: [] },
    slotyFazy("stage2"),
  );

  assert.equal(graniczne.components.length, 4);

  // DOKLADNIE CZTERY LISTY MAJA SIE ZMIESCIC, bo piaty wiersz zabiera
  // przycisk. Trzy sloty na jednej stronie nigdy nie dochodza do tej liczby,
  // wiec bez tego przypadku granica moglaby byc o jeden za ciasna i nikt by
  // tego nie zauwazyl az do pierwszego wiekszego rostera.
  const dwaSloty = slotyFazy("stage2").filter((s) => s.klucz !== "x0_3");

  const pelne = buildSwissComponents(
    "stage2",
    "stage2",
    teams,
    { x3_0: [], x0_3: [], adv: [] },
    dwaSloty,
  );

  assert.equal(
    pelne.components.length,
    5,
    "dwa sloty na dwoch stronach to 4 listy i przycisk - to sie jeszcze miesci",
  );
});

test("SLOT Z DEKLARACJI MOWI WLASNA NAZWA, takze gdy nosi znany klucz", () => {
  // TO JEST CALY SENS ROZROZNIENIA. Turniej, ktory nazwal pole "Komplet
  // zwyciestw", opisuje nim slot o kluczu `x3_0` - bo tam ma trafic wynik.
  // Gdyby napis szedl spod klucza, bot pokazywalby "3-0", a strona "Komplet
  // zwyciestw": jedna rzecz pod dwiema nazwami, zaleznie od tego, przez co
  // sie na nia patrzy.
  const NAPISY = { x3_0: "3-0" };

  const domyslny = {
    klucz: "x3_0",
    etykieta: "Drużyny 3-0",
    limit: 2,
    zadeklarowany: false,
  };

  const zDeklaracji = {
    klucz: "x3_0",
    etykieta: "Komplet zwycięstw",
    limit: 2,
    zadeklarowany: true,
  };

  assert.equal(slotWording(domyslny, NAPISY, 2), "3-0");
  assert.equal(slotWording(zDeklaracji, NAPISY, 2), null);
  assert.equal(slotLabel(zDeklaracji), "Komplet zwycięstw");

  // I tak samo w zbudowanym formularzu Swissa.
  const sloty = slotyFazy("stage2").map((slot) =>
    slot.klucz === "x3_0" ? zDeklaracji : slot,
  );

  const { embed, components } = buildSwissComponents(
    "stage2",
    "stage2",
    ["Team 1", "Team 2", "Team 3"],
    { x3_0: [], x0_3: [], adv: [] },
    sloty,
  );

  assert.equal(
    components[0].components[0].data.placeholder,
    "Komplet zwycięstw (część 1)",
  );

  assert.match(embed.data.description, /Komplet zwycięstw: 0\/2/);
});

test("SZESC FORMULARZY pyta o nazwe slotu w jednym miejscu", () => {
  // Formularze typow i wyniku rozstrzygaja nazwe tak samo - inaczej ta sama
  // deklaracja czytalaby sie inaczej po obu stronach.
  const pliki = [
    ["doubleelim", "openDoubleElimDropdown.js"],
    ["playoffs", "openPlayoffsDropdown.js"],
    ["swiss", "openSwissDropdown.js"],
    ["doubleelim", "openDoubleElimResultsDropdown.js"],
    ["playoffs", "openPlayoffsResultsDropdown.js"],
    ["swiss", "openSwissResultsDropdown.js"],
  ];

  for (const [katalog, plik] of pliki) {
    const kod = czytaj("handlers", katalog, plik);

    assert.match(
      kod,
      /slotLabel\(/,
      `${plik}: sklada nazwe slotu po swojemu`,
    );

    // Wlasny zapas `slot.etykieta || slot.klucz` to ta sama regula napisana
    // drugi raz - i miejsce, w ktorym kolejnosc "deklaracja przed kodem"
    // moze cicho zniknac.
    assert.equal(
      /slot\.etykieta \|\|/.test(kod),
      false,
      `${plik}: wrocil wlasny zapas nazwy slotu`,
    );
  }
});

test("PLAY-IN: wynik bierze limit ZE SLOTU i MOWI, gdy slotu nie ma", () => {
  const kod = czytaj("handlers", ...OTWIERAJACE.playin);

  assert.ok(
    /const limitDruzyn = Number\(slotDruzyn\.limit\);/.test(kod),
    "limit przestal pochodzic ze slotu",
  );

  // Ta faza ma dokladnie jeden slot, wiec latwo tu o powrot do liczby
  // wpisanej w kod - osemka byla domyslna wartoscia Play-In od zawsze.
  assert.equal(
    /= 8;|\?\? 8|Number\(8\)/.test(kod),
    false,
    "osemka wrocila do formularza wyniku",
  );

  // A gdy turniej opisze Play-In formatem, ktorego formularz nie uniesie,
  // uchwyt ma to POWIEDZIEC. Bez tej oslony `slotDruzyn` jest undefined,
  // odczyt limitu rzuca wyjatkiem i admin widzi goly komunikat o bledzie
  // zamiast informacji, gdzie wynik wpisac.
  assert.ok(
    /if \(!slotDruzyn\) \{/.test(kod),
    "znikla oslona na format bez obslugiwanego slotu",
  );

  assert.ok(
    /nie obsługuje[\s\S]{0,200}panelu administratora/.test(kod),
    "oslona nie mowi, gdzie wpisac wynik",
  );
});

test("ZAPIS WYNIKU SWISSA bierze sufity ze slotow, nie z osobnego odczytu", () => {
  // Ten uchwyt sprawdza, czy dopisanie nie przekroczy limitu, i PRZERYSOWUJE
  // formularz po zapisie. Oba potrzebuja tych samych liczb, wiec oba maja je
  // brac z JEDNEGO odczytu - inaczej sufit i formularz moga pochodzic
  // z dwoch roznych chwil. Zerwanie tego nie psuje zadnej listy: wynik po
  // prostu przestaje sie miescic przy trzeciej druzynie awansujacej.
  const kod = czytaj("handlers", ...ZAPISUJACE.swiss);

  assert.equal(
    /getPhaseLimits/.test(kod),
    false,
    "zapis Swissa znow pyta baze osobno o limity",
  );

  assert.ok(
    /const limitSlotu = \(klucz\) =>\s*Number\(sloty\.find\(/.test(kod),
    "sufity przestaly pochodzic ze slotow",
  );

  for (const klucz of Object.keys(RESULT_SLOT_CUSTOM_IDS.swiss)) {
    assert.ok(
      kod.includes(`limitSlotu("${klucz}")`),
      `sufit slotu ${klucz} nie idzie juz ze slotu`,
    );
  }

  // I formularz przerysowywany po zapisie dostaje TE SAME sloty.
  assert.ok(
    /buildSwissComponents\([\s\S]{0,160}\s+sloty,\s+\);/.test(kod),
    "przerysowany formularz nie dostaje slotow z tego odczytu",
  );
});
