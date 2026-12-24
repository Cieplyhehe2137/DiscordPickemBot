/**
 * FORMULARZE BOTA CZYTAJA SLOTY - I NADAL TRAFIAJA W TE SAME POLA.
 *
 * Cztery uchwyty `open*Dropdown` mialy wypisane na sztywno: ile list, pod
 * jakimi kluczami, z jakimi limitami i w jakiej kolejnosci. Format, ktory
 * nazywa sloty inaczej, dostawal formularz z cudzymi nazwami - a zadnego
 * testu nad tym nie bylo.
 *
 * NAJWAZNIEJSZY TEST W TYM PLIKU to ten o identyfikatorach. `customId` jest
 * JEDYNYM tropem, po ktorym uchwyt zapisu poznaje, do ktorego pola trafil
 * wybor. Gdyby formularz zaczal wystawiac inny identyfikator, niz zapis
 * czyta, lista dzialalaby normalnie, a typ przepadalby po cichu - u kazdego
 * i w kazdym turnieju. Dlatego obie strony sa tu zderzone ze soba, kazda
 * czytana ze ZRODLA, a nie przepisana do testu.
 *
 * GRANICA PLATFORMY. Discord przyjmuje 5 wierszy na wiadomosc, jeden zabiera
 * przycisk, wiec listy sa najwyzej CZTERY. Formatu z pieciona slotami bot nie
 * obsluzy i ma o tym POWIEDZIEC.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  MAX_SELECT_ROWS,
  SLOT_CUSTOM_IDS,
  slotCustomId,
  phaseFormSlots,
  unsupportedNote,
} = require("../utils/phaseFormRows");

const { slotyFazy } = require("../utils/eventPickemConfig");

const HANDLERS = path.join(__dirname, "..", "handlers");

function czytaj(...czesci) {
  return fs.readFileSync(path.join(HANDLERS, ...czesci), "utf8");
}

const OTWIERAJACE = {
  doubleelim: "openDoubleElimDropdown.js",
  playin: "openPlayinDropdown.js",
  playoffs: "openPlayoffsDropdown.js",
  swiss: "openSwissDropdown.js",
};

const KATALOGI = {
  doubleelim: "doubleelim",
  playin: "playin",
  playoffs: "playoffs",
  swiss: "swiss",
};

test("IDENTYFIKATOR Z FORMULARZA JEST TYM, KTOREGO SZUKA ZAPIS", () => {
  // Double Elimination i Play-In: zapis porownuje wprost, wiec identyfikator
  // musi stac w jego zrodle doslownie.
  const deSubmit = czytaj("doubleelim", "submitDoubleElimDropdown.js");

  for (const id of Object.values(SLOT_CUSTOM_IDS.doubleelim)) {
    assert.ok(
      deSubmit.includes(id),
      `zapis Double Elim nie zna identyfikatora ${id}`,
    );
  }

  const playinSubmit = czytaj("playin", "submitPlayinDropdown.js");

  for (const id of Object.values(SLOT_CUSTOM_IDS.playin)) {
    assert.ok(playinSubmit.includes(id), `zapis Play-In nie zna ${id}`);
  }

  // Swiss: zapis dopasowuje WYRAZENIEM. Wyciagamy je ze zrodla i puszczamy
  // przez nie kazdy identyfikator z mapy, razem z doklejonym etapem - bo
  // tak samo sklada go formularz.
  const swissSubmit = czytaj("swiss", "submitSwissDropdown.js");

  const wzorzec = swissSubmit.match(/\/\^swiss_\([^)]+\):\(stage\[123\]\)\$\//);

  assert.ok(wzorzec, "nie znalazlem wyrazenia, ktorym zapis Swissa dopasowuje");

  const regexZapisu = new RegExp(wzorzec[0].slice(1, -1));

  for (const id of Object.values(SLOT_CUSTOM_IDS.swiss)) {
    assert.match(
      `${id}:stage2`,
      regexZapisu,
      `zapis Swissa odrzuci identyfikator ${id}:stage2`,
    );
  }

  // Playoffs: zapis OBCINA przedrostek i tak powstaje nazwa pola. Czyli
  // identyfikator musi dawac po obcieciu dokladnie klucz slotu - z jedynym
  // wyjatkiem, ktory jego zrodlo wymienia z nazwy.
  const playoffsSubmit = czytaj("playoffs", "submitPlayoffsDropdown.js");

  assert.match(
    playoffsSubmit,
    /customId\.slice\("playoffs_"\.length\)/,
    "zapis Playoffs przestal wyprowadzac pole z identyfikatora",
  );

  assert.match(
    playoffsSubmit,
    /if \(type === "third_place"\) \{\s*\n\s*type = "third";/,
    "znikl jedyny wyjatek w mapowaniu Playoffs (third_place -> third)",
  );

  for (const [klucz, id] of Object.entries(SLOT_CUSTOM_IDS.playoffs)) {
    const poObcieciu = id.slice("playoffs_".length);
    const oczekiwane = poObcieciu === "third_place" ? "third" : poObcieciu;

    assert.equal(
      oczekiwane,
      klucz,
      `identyfikator ${id} daje pole "${oczekiwane}", a slot nazywa sie "${klucz}"`,
    );
  }
});

test("KAZDY SLOT DOMYSLNY ma swoj identyfikator", () => {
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
        slotCustomId(przestrzen, slot.klucz),
        `${faza}: slot ${slot.klucz} nie ma identyfikatora, wiec bot ogłosi go nieobsługiwanym`,
      );
    }
  }
});

test("ZADNA FAZA nie ma w mapie wiecej list, niz Discord przyjmie", () => {
  assert.equal(MAX_SELECT_ROWS, 4, "piaty wiersz zabiera przycisk");

  // To jest wlasciwa granica, i dlatego sprawdzamy JA, a nie odsiewanie
  // w petli: slot bez identyfikatora nie ma kolumny, wiec do formularza
  // trafia najwyzej tyle slotow, ile mapa ma wpisow. Dopoki zadna faza nie
  // przekracza czterech, galaz "za duzo list" nie ma jak sie wykonac - wiec
  // jej tam nie ma, a pilnuje tego ten warunek.
  for (const [faza, mapa] of Object.entries(SLOT_CUSTOM_IDS)) {
    assert.ok(
      Object.keys(mapa).length <= MAX_SELECT_ROWS,
      `${faza}: ${Object.keys(mapa).length} list, a miesci sie ${MAX_SELECT_ROWS}`,
    );
  }

  // Identyfikatory musza byc ROZNE takze miedzy fazami w obrebie jednej
  // mapy - dwa sloty pod jednym identyfikatorem to dwa pola zapisane na
  // siebie nawzajem.
  for (const [faza, mapa] of Object.entries(SLOT_CUSTOM_IDS)) {
    const id = Object.values(mapa);

    assert.equal(
      new Set(id).size,
      id.length,
      `${faza}: ten sam identyfikator pod dwoma slotami`,
    );
  }
});

test("SLOT SPOZA SCHEMATU idzie do ostrzezenia, nie do kosza", () => {
  const sloty = [
    ...slotyFazy("doubleelim"),
    { klucz: "grandFinal", etykieta: "Wielki finał", limit: 1 },
  ];

  const { doFormularza, bezObslugi } = phaseFormSlots(sloty, "doubleelim");

  assert.equal(doFormularza.length, 4);
  assert.deepEqual(bezObslugi.map((s) => s.klucz), ["grandFinal"]);

  // I MOWI O TYM. Cisza w tym miejscu to typ, ktory da sie wypelnic i ktory
  // przepada.
  const zdanie = unsupportedNote(bezObslugi);

  assert.match(zdanie, /Wielki finał/);
  assert.match(zdanie, /na stronie/);

  assert.equal(unsupportedNote([]), null, "bez powodu nie ma ostrzezenia");
});

test("SLOT Z LIMITEM 0 ZNIKA, i nie jest zgłaszany jako nieobsługiwany", () => {
  // Tak turniej mowi "tego meczu nie ma" - np. brak meczu o 3. miejsce.
  // Discord odrzuca liste z maxValues: 0, wiec wiersza MUSI nie byc.
  const sloty = slotyFazy("playoffs").map((slot) =>
    slot.klucz === "third" ? { ...slot, limit: 0 } : slot,
  );

  const { doFormularza, bezObslugi } = phaseFormSlots(sloty, "playoffs");

  assert.deepEqual(doFormularza.map((s) => s.klucz), [
    "semifinalists",
    "finalists",
    "winner",
  ]);

  assert.deepEqual(
    bezObslugi,
    [],
    "brak meczu o 3. miejsce to poprawny format, nie brak obslugi",
  );
});

test("KOLEJNOSC BIERZE SIE Z DEKLARACJI, nie z mapy identyfikatorow", () => {
  const odwrocone = slotyFazy("playoffs").slice().reverse();

  const { doFormularza } = phaseFormSlots(odwrocone, "playoffs");

  assert.deepEqual(doFormularza.map((s) => s.klucz), [
    "third",
    "winner",
    "finalists",
    "semifinalists",
  ]);
});

test("CZTERY FORMULARZE rysuja sie z petli po slotach", () => {
  for (const [przestrzen, plik] of Object.entries(OTWIERAJACE)) {
    const kod = czytaj(KATALOGI[przestrzen], plik);

    assert.match(
      kod,
      /phaseFormSlots\(/,
      `${plik}: nie pyta o sloty, ktore zmieszcza sie w formularzu`,
    );

    assert.match(
      kod,
      new RegExp('slotCustomId\\("' + przestrzen + '"'),
      `${plik}: identyfikator nie idzie z jednego miejsca`,
    );

    assert.match(
      kod,
      /unsupportedNote\(bezObslugi\)/,
      `${plik}: milczy o slotach, ktorych nie uniesie`,
    );

    // Limity bral z osobnego zapytania o to samo.
    assert.equal(
      /getPhaseLimits/.test(kod),
      false,
      `${plik}: znow pyta baze o limity, ktore niosa sloty`,
    );

    // PELNA lista, nie jej kawalek. `.slice(0, 2)` przechodziloby kazda
    // asercje powyzej, a ucinaloby pola bez slowa wyjasnienia.
    assert.equal(
      /doFormularza\.(slice|filter|splice)\(/.test(kod),
      false,
      `${plik}: formularz rysuje tylko czesc slotow, ktore mial unies\u0107`,
    );

    // Ostrzezenie ma DOJSC DO WIADOMOSCI, a nie tylko zostac policzone.
    // Samo wywolanie `unsupportedNote` niczego nie pokazuje.
    const wOpisie =
      /\.\.\.\(unsupportedNote\(bezObslugi\)/.test(kod) ||
      /\n\s*ostrzezenie,/.test(kod);

    assert.ok(
      wOpisie,
      `${plik}: liczy ostrzezenie, ale nie wstawia go do wiadomosci`,
    );
  }
});

test("PLAY-IN bierze limit ZE SLOTU, nie spod wpisanej liczby", () => {
  const kod = czytaj("playin", "openPlayinDropdown.js");

  assert.match(
    kod,
    /const limitDruzyn = Number\(slotDruzyn\.limit\);/,
    "limit przestal pochodzic ze slotu",
  );

  // Ta faza ma dokladnie jeden slot, wiec latwo tu o powrot do liczby
  // wpisanej w kod - osiem bylo domyslna wartoscia Play-In od zawsze.
  assert.equal(
    /Number\(8\)|= 8;|\?\? 8/.test(kod),
    false,
    "osemka wrocila do kodu formularza",
  );
});

test("ZADEN FORMULARZ nie trzyma juz limitow pod wpisanym kluczem", () => {
  const zaszyte = {
    doubleelim: ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
    playin: ["teams"],
    playoffs: ["semifinalists", "finalists", "winner", "third"],
    swiss: ["x3_0", "x0_3", "advancing"],
  };

  for (const [przestrzen, klucze] of Object.entries(zaszyte)) {
    const kod = czytaj(KATALOGI[przestrzen], OTWIERAJACE[przestrzen]);

    for (const klucz of klucze) {
      // Boolean, a nie doesNotMatch na calym pliku: przy bledzie assert
      // wypisuje `actual`, a tutaj `actual` to kilkaset linii zrodla.
      assert.equal(
        new RegExp("limity\\." + klucz + "\\b").test(kod),
        false,
        `${OTWIERAJACE[przestrzen]}: limity.${klucz} wrocilo`,
      );
    }
  }
});
