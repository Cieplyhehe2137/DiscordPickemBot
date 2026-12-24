/**
 * FORMULARZ SWISSA CZYTA SLOTY, A NIE WLASNA KOPIE FORMATU.
 *
 * Strona trzymala trzy etykiety, trzy limity i wlasny lancuch blokad:
 * x3_0 nie blokowal nikogo, x0_3 blokowal go, advancing blokowal oba.
 * To byl DRUGI ZAPIS reguly rozlacznosci, ktora stoi w konfiguracji jako
 * `unikalnosc`, i rozjezdzal sie z serwerem: lancuch jest ASYMETRYCZNY,
 * a serwer sprawdza rozlacznosc w obie strony. Dalo sie wiec zlozyc typ,
 * ktory strona przyjmowala, a zapis odrzucal.
 *
 * Czego ten plik NIE sprawdza: zapisu slotu zadeklarowanego ponad schemat.
 * swiss_predictions ma wylacznie pick_3_0, pick_0_3 i advancing - kolumny
 * `picks` dostal w migracji 0018 tylko Double Elimination. Dlatego formularz
 * takiego slotu nie rysuje, tylko o nim MOWI.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { slotyFazy } = require("../utils/eventPickemConfig");

const KORZEN = path.join(__dirname, "..");
const STRONA = path.join(KORZEN, "web", "src", "pages", "SwissPickemPage.jsx");
const TRASA = path.join(
  KORZEN,
  "server",
  "routes",
  "publicPickemSwiss.js",
);

const MODUL_KOLUMN = "../web/src/lib/phaseColumns.js";
const MODUL_SLOTOW = "../web/src/lib/phaseSlots.js";
const MODUL_ETYKIET = "../web/src/lib/phaseLabels.js";

function czytaj(sciezka) {
  return fs.readFileSync(sciezka, "utf8");
}

test("TRASA SWISSA oddaje sloty, nie same limity", () => {
  const kod = czytaj(TRASA);

  // Odpowiedz GET. Bez tego strona sklada sloty awaryjne i caly formularz
  // znow opiera sie na tym, co wpisane w kod.
  assert.match(kod, /sloty: await getPhaseSlots\(/);
});

test("ROZLACZNOSC JEST SYMETRYCZNA, inaczej niz dawny lancuch", async () => {
  const { zajetaWTejSamejGrupie } = await import(MODUL_SLOTOW);

  const sloty = slotyFazy("stage1");

  // Wszystkie trzy sloty Swissa maja `unikalnosc: "wszystkie"`.
  for (const slot of sloty) {
    assert.equal(slot.unikalnosc, "wszystkie", slot.klucz);
  }

  const x3_0 = sloty.find((s) => s.klucz === "x3_0");
  const advancing = sloty.find((s) => s.klucz === "advancing");

  // Druzyna wybrana w `advancing` blokuje teraz kafel w `x3_0`. DAWNA strona
  // na to pozwalala (isBlocked: () => false), a serwer odrzucal zapis - czyli
  // blad bylo widac dopiero po kliknieciu "Zapisz".
  const wybory = { advancing: ["FURIA"] };

  assert.equal(
    zajetaWTejSamejGrupie(sloty, wybory, x3_0, "FURIA"),
    true,
    "x3_0 nadal nie widzi druzyny zajetej w advancing",
  );

  // I w druga strone, tak jak dzialalo wczesniej.
  assert.equal(
    zajetaWTejSamejGrupie(sloty, { x3_0: ["FURIA"] }, advancing, "FURIA"),
    true,
  );

  // Slot nie blokuje SAM SIEBIE - inaczej nie daloby sie odznaczyc wyboru.
  assert.equal(
    zajetaWTejSamejGrupie(sloty, { x3_0: ["FURIA"] }, x3_0, "FURIA"),
    false,
  );
});

test("PODZIAL NA ZAPISYWALNE zostawia sloty bez kolumny osobno", async () => {
  const { splitByStorage, SWISS_COLUMNS } = await import(MODUL_KOLUMN);

  const sloty = [
    ...slotyFazy("stage1"),
    { klucz: "barrage", etykieta: "Baraż", limit: 2, zadeklarowany: true },
  ];

  const { zapisywalne, bezMiejsca } = splitByStorage(sloty, SWISS_COLUMNS);

  assert.deepEqual(
    zapisywalne.map((s) => s.klucz),
    ["x3_0", "x0_3", "advancing"],
  );

  assert.deepEqual(
    bezMiejsca.map((s) => s.klucz),
    ["barrage"],
    "slot bez kolumny musi wyjsc osobno, a nie zniknac",
  );
});

test("KOLEJNOSC BIERZE SIE Z DEKLARACJI, nie z mapy kolumn", async () => {
  const { splitByStorage, SWISS_COLUMNS } = await import(MODUL_KOLUMN);

  // Konfiguracja moze ustawic sloty w innej kolejnosci niz domyslna.
  const odwrocone = slotyFazy("stage1").slice().reverse();

  const { zapisywalne } = splitByStorage(odwrocone, SWISS_COLUMNS);

  assert.deepEqual(
    zapisywalne.map((s) => s.klucz),
    ["advancing", "x0_3", "x3_0"],
  );
});

test("ZAPISANY TYP czyta sie z kolumny, ktora odpowiada slotowi", async () => {
  const { savedPick, SWISS_COLUMNS } = await import(MODUL_KOLUMN);

  const prediction = {
    three_zero: ["FURIA"],
    zero_three: ["MOUZ"],
    advancing: ["Spirit", "Vitality"],
  };

  assert.deepEqual(savedPick(prediction, "x3_0", SWISS_COLUMNS), ["FURIA"]);
  assert.deepEqual(savedPick(prediction, "x0_3", SWISS_COLUMNS), ["MOUZ"]);

  assert.deepEqual(savedPick(prediction, "advancing", SWISS_COLUMNS), [
    "Spirit",
    "Vitality",
  ]);

  // Brak typu i slot spoza mapy daja pusta liste, nie wyjatek.
  assert.deepEqual(savedPick(null, "x3_0", SWISS_COLUMNS), []);
  assert.deepEqual(savedPick(prediction, "barrage", SWISS_COLUMNS), []);
});

test("TYTUL SLOTU: domyslny przez slownik, zadeklarowany doslownie", async () => {
  const { slotTitle } = await import(MODUL_ETYKIET);

  // Udawany `t`: oddaje klucz, zeby bylo widac, ze przeszlo przez slownik.
  const t = (klucz) => "T:" + klucz;

  const domyslny = slotyFazy("stage1").find((s) => s.klucz === "x3_0");

  assert.equal(
    slotTitle(domyslny, t),
    "T:pickem.swiss.group30",
    "slot domyslny ma isc przez slownik - strona chodzi w pieciu jezykach",
  );

  // Slot zadeklarowany niesie slowa organizatora; nie ma ich z czego
  // tlumaczyc, wiec ida na ekran bez zmian.
  assert.equal(
    slotTitle(
      { klucz: "barrage", etykieta: "Baraż", zadeklarowany: true },
      t,
    ),
    "Baraż",
  );

  // I TO JEST WLASCIWY SPRAWDZIAN: slot zadeklarowany pod kluczem, ktory
  // W SLOWNIKU JEST. Przy kluczu spoza slownika obie sciezki daja to samo
  // (`etykieta` jako zapas), wiec tamta asercja przechodzila takze wtedy,
  // gdy warunek `zadeklarowany` w ogole nie dzialal.
  assert.equal(
    slotTitle(
      { klucz: "x3_0", etykieta: "Komplet zwycięstw", zadeklarowany: true },
      t,
    ),
    "Komplet zwycięstw",
    "organizator nazwal slot po swojemu, a strona pokazala slownik",
  );

  // Slot zadeklarowany bez etykiety spada na wlasny klucz, a nie na pustke.
  assert.equal(
    slotTitle({ klucz: "barrage", zadeklarowany: true }, t),
    "barrage",
  );
});

test("STRONA SWISSA nie trzyma juz wlasnego formatu", () => {
  const kod = czytaj(STRONA);

  // Rysuje sie z listy slotow.
  assert.match(kod, /zapisywalne\.map\(\(slot\) => \(/);

  // Rozlacznosc idzie z konfiguracji.
  assert.match(kod, /zajetaWTejSamejGrupie\(zapisywalne, wybory, slot, name\)/);

  // Mowi o slotach, ktorych nie ma gdzie zapisac.
  assert.match(kod, /bezMiejsca\.length > 0/);
  assert.match(kod, /pickem\.slotsWithoutStorage/);

  // I NIE MA JUZ dawnego lancucha ani trzech osobnych stanow.
  assert.doesNotMatch(
    kod,
    /threeZero\.includes|zeroThree\.includes/,
    "lancuch blokad wpisany w strone wrocil",
  );

  assert.doesNotMatch(
    kod,
    /setThreeZero|setZeroThree|setAdvancing/,
    "trzy osobne stany wrocily - formularz znow nie uniesie innej liczby pol",
  );

  for (const zaszyte of ["limit30", "limit03", "limitAwans"]) {
    assert.doesNotMatch(kod, new RegExp("\\b" + zaszyte + "\\b"), zaszyte);
  }
});

test("AWARYJNE SLOTY dzialaja, zanim API odda prawdziwe", () => {
  const kod = czytaj(STRONA);

  // Front wyjezdza z main PRZED restartem API (Cloudflare Pages), wiec przez
  // chwile `data.sloty` nie przychodzi wcale. Bez tej sciezki formularz
  // zniknalby wszystkim az do restartu.
  assert.match(kod, /if \(Array\.isArray\(data\?\.sloty\) && data\.sloty\.length\)/);

  // Awaryjne sloty maja miec te sama rozlacznosc co prawdziwe - inaczej
  // w oknie wdrozenia blokady przestalyby dzialac.
  const awaryjne = kod.slice(
    kod.indexOf("const sloty = useMemo"),
    kod.indexOf("const { zapisywalne"),
  );

  assert.match(awaryjne, /unikalnosc: "wszystkie"/);
  assert.match(awaryjne, /zadeklarowany: false/);
});
