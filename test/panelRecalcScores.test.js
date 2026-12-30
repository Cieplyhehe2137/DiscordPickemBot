// PRZELICZANIE PUNKTOW Z PANELU: od pozycji w menu do wiadomosci dla admina.
//
// Uchwyt calculateScoresButton istnial i dzialal, ale zaden przycisk nie
// wystawial `calculate_scores`, wiec w bocie nie bylo jak przeliczyc punktow
// inaczej niz przy okazji eksportu klasyfikacji.
//
// PULAPKA, KTORA TU PILNUJE. Panel administratora ODKLADA odpowiedz
// (deferReply), zanim wywola uchwyt. Uchwyt mial wtedy w sobie
// `if (interaction.replied || interaction.deferred) return;` - czyli z panelu
// policzylby punkty i wyszedl po cichu, a panel dopisalby swoje "Akcja
// zostala wykonana". Ostrzezenie o turnieju zarchiwizowanym - jedyne, co broni
// zamknietego rankingu przed przepisaniem - nie doszloby do nikogo. Dlatego
// kazdy przypadek nizej startuje z interakcja JUZ ODLOZONA, tak jak robi to
// panel.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

const buttonMap = require("../maps/buttonMap");
const selectMap = require("../maps/selectMap");

const WARTOSC = "results:recalc";
const IDENTYFIKATOR = "calculate_scores";

function zrodlo(...czesci) {
  return fs.readFileSync(path.join(ROOT, ...czesci), "utf8");
}

// Atrapa interakcji wierna discord.js: editReply wymaga wczesniejszego
// deferReply albo reply, i SAM ustawia `replied` na true - na tym opiera sie
// panel, decydujac, czy dopisac wlasne podsumowanie.
function utworzInterakcje({ odlozona = false, guildId = "111" } = {}) {
  const wyslane = [];

  const interakcja = {
    guildId,
    deferred: odlozona,
    replied: false,
    values: [WARTOSC],
    user: { id: "7", username: "admin" },

    async deferReply(opcje) {
      assert.ok(
        !interakcja.deferred && !interakcja.replied,
        "deferReply na juz odlozonej interakcji - discord.js by to odrzucil",
      );
      interakcja.deferred = true;
      wyslane.push({ rodzaj: "defer", opcje });
    },

    async reply(opcje) {
      assert.ok(
        !interakcja.deferred && !interakcja.replied,
        "reply po deferReply - discord.js by to odrzucil",
      );
      interakcja.replied = true;
      wyslane.push({ rodzaj: "reply", ...opcje });
    },

    async editReply(opcje) {
      assert.ok(
        interakcja.deferred || interakcja.replied,
        "editReply bez odlozonej odpowiedzi - discord.js by to odrzucil",
      );
      interakcja.replied = true;
      wyslane.push({ rodzaj: "editReply", ...opcje });
    },
  };

  return { interakcja, wyslane };
}

// Uchwyt z podmieniona funkcja liczaca - zadne zapytanie nie idzie do bazy.
function utworzUchwyt(wynikLiczenia) {
  const sciezka = require.resolve("../handlers/matches/calculateScoresButton.js");
  const sciezkaLiczenia = require.resolve("../handlers/matches/calculateScores.js");

  delete require.cache[sciezka];
  const poprzednie = require.cache[sciezkaLiczenia];

  const wywolania = [];
  require.cache[sciezkaLiczenia] = {
    id: sciezkaLiczenia,
    filename: sciezkaLiczenia,
    loaded: true,
    exports: async (guildId, eventId) => {
      wywolania.push({ guildId, eventId });
      return wynikLiczenia;
    },
  };

  const uchwyt = require(sciezka);

  if (poprzednie) require.cache[sciezkaLiczenia] = poprzednie;
  else delete require.cache[sciezkaLiczenia];
  delete require.cache[sciezka];

  return { uchwyt, wywolania };
}

test("menu panelu oferuje przeliczanie punktow", () => {
  const kod = zrodlo("handlers", "admin", "panelOpenMenu.js");

  assert.ok(
    kod.includes('value: "' + WARTOSC + '"'),
    "panelOpenMenu nie ma pozycji " + WARTOSC,
  );
  assert.ok(
    /label:\s*"Przelicz punkty"/.test(kod),
    "pozycja nie ma czytelnej etykiety",
  );
});

test("pozycja menu prowadzi do identyfikatora przeliczania", () => {
  const kod = zrodlo("handlers", "admin", "panelSelectAction.js");

  assert.ok(
    new RegExp('"' + WARTOSC + '":\\s*"' + IDENTYFIKATOR + '"').test(kod),
    "panelSelectAction nie tlumaczy " + WARTOSC + " na " + IDENTYFIKATOR,
  );
});

test("identyfikator przeliczania ma trase do uchwytu", () => {
  assert.equal(buttonMap[IDENTYFIKATOR], "calculateScoresButton");
});

test("menu wynikow miesci sie w granicy Discorda", () => {
  const kod = zrodlo("handlers", "admin", "panelOpenMenu.js");
  const sekcja = kod.slice(
    kod.indexOf('"panel:select:results"'),
    kod.indexOf('"panel:select:matches"'),
  );

  const ile = [...sekcja.matchAll(/value:\s*"results:/g)].length;

  assert.ok(ile > 0, "nie udalo sie policzyc pozycji w menu wynikow");
  assert.ok(
    ile <= 25,
    "menu wynikow ma " + ile + " pozycji, a Discord przyjmuje najwyzej 25",
  );
});

test("menu panelu ma trase, wiec wybor w ogole dojedzie", () => {
  assert.equal(selectMap["panel:select:results"], "panelSelectAction");
});

test("ODLOZONA interakcja dostaje wiadomosc, a nie ciche wyjscie", async () => {
  const { uchwyt } = utworzUchwyt({ skipped: false });
  const { interakcja, wyslane } = utworzInterakcje({ odlozona: true });

  await uchwyt(interakcja, null);

  const wiadomosci = wyslane.filter((w) => w.rodzaj !== "defer");

  assert.equal(
    wiadomosci.length,
    1,
    "uchwyt z panelu nie odezwal sie ani razu - to wlasnie bylo ciche wyjscie",
  );
  assert.equal(wiadomosci[0].rodzaj, "editReply");
  assert.match(wiadomosci[0].content, /przeliczone/);
});

test("ZARCHIWIZOWANY turniej: ostrzezenie dociera mimo odlozonej odpowiedzi", async () => {
  const { uchwyt } = utworzUchwyt({
    skipped: true,
    eventName: "IEM Cologne Major 2026",
  });
  const { interakcja, wyslane } = utworzInterakcje({ odlozona: true });

  await uchwyt(interakcja, null);

  const wiadomosci = wyslane.filter((w) => w.rodzaj !== "defer");

  assert.equal(wiadomosci.length, 1, "ostrzezenie nie doszlo do admina");
  assert.match(wiadomosci[0].content, /zarchiwizowany/);
  assert.match(wiadomosci[0].content, /NIE zosta/);
  assert.match(
    wiadomosci[0].content,
    /IEM Cologne Major 2026/,
    "ostrzezenie nie nazywa turnieju, ktorego dotyczy",
  );
});

test("po odpowiedzi uchwytu panel nie dopisze juz swojego podsumowania", async () => {
  // Panel konczy warunkiem `if (!interaction.replied && interaction.deferred)`.
  // Gdyby editReply nie ustawialo `replied`, ostrzezenie zostaloby nadpisane
  // neutralnym "Akcja zostala wykonana".
  const { uchwyt } = utworzUchwyt({ skipped: true, eventName: "Turniej" });
  const { interakcja } = utworzInterakcje({ odlozona: true });

  await uchwyt(interakcja, null);

  assert.equal(interakcja.replied, true);

  const panel = zrodlo("handlers", "admin", "panelSelectAction.js");
  assert.ok(
    /!interaction\.replied\s*&&\s*interaction\.deferred/.test(panel),
    "panel przestal sprawdzac replied - podsumowanie moze nadpisac ostrzezenie",
  );
});

test("NIEODLOZONA interakcja: uchwyt sam odklada, zanim zacznie liczyc", async () => {
  // Przeliczenie turnieju nie miesci sie w trzysekundowym oknie Discorda, wiec
  // przy wejsciu wprost z przycisku odlozenie musi nastapic PRZED liczeniem.
  const { uchwyt, wywolania } = utworzUchwyt({ skipped: false });
  const { interakcja, wyslane } = utworzInterakcje({ odlozona: false });

  await uchwyt(interakcja, null);

  assert.equal(wyslane[0].rodzaj, "defer", "uchwyt nie odlozyl odpowiedzi");
  assert.equal(
    wyslane[0].opcje?.ephemeral,
    true,
    "odpowiedz panelu administratora ma byc widoczna tylko dla niego",
  );
  assert.equal(wywolania.length, 1, "liczenie nie ruszylo");
  assert.equal(wyslane[1].rodzaj, "editReply");
});

test("uchwyt nie zgaduje turnieju - zostawia wybor funkcji liczacej", async () => {
  const { uchwyt, wywolania } = utworzUchwyt({ skipped: false });
  const { interakcja } = utworzInterakcje({ odlozona: true });

  await uchwyt(interakcja, null);

  assert.deepEqual(wywolania, [{ guildId: "111", eventId: null }]);
});

test("brak serwera konczy sie bledem, a nie liczeniem", async () => {
  const { uchwyt, wywolania } = utworzUchwyt({ skipped: false });
  const { interakcja } = utworzInterakcje({ odlozona: true, guildId: null });

  await assert.rejects(() => uchwyt(interakcja, null), /guildId/);
  assert.equal(wywolania.length, 0, "policzyl mimo braku serwera");
});

test("uchwyt nie wrocil do cichego wyjscia", () => {
  const kod = zrodlo("handlers", "matches", "calculateScoresButton.js");

  assert.ok(
    !/if\s*\(\s*interaction\.replied\s*\|\|\s*interaction\.deferred\s*\)\s*return/.test(
      kod,
    ),
    "wrocilo `if (replied || deferred) return` - z panelu znow nic nie powie",
  );
  assert.ok(
    !/interaction\.reply\(/.test(kod),
    "uchwyt musi mowic przez editReply, bo panel odklada odpowiedz za niego",
  );
});
