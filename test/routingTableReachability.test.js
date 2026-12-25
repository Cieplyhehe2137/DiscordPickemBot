// PRZEDAWNIONY KLUCZ W TABLICY PRZEKIEROWAN: stoi w maps/*.js i nic nie
// wystawia identyfikatora, ktory by go zlapal.
//
// Sam w sobie niczego nie psuje - i wlasnie dlatego rosnie. Kazdy taki klucz
// udaje dzialajaca sciezke: szukajac, czemu przycisk nie odpowiada, czyta sie
// wpis, ktorego Discord nigdy nie wywola. Przed tym testem w czterech
// tablicach stalo 38 takich kluczy, w tym komplet Swissa z etapem w nazwie
// (`swiss_3_0_stage1`), porzucony, gdy formularze przeszly na `swiss_3_0:stage1`.
//
// TEN TEST POWSTAL PO DWOCH POMIARACH, KTORE SKLAMALY. Obie pulapki sa tu
// obsluzone, bo kazda daje falszywy wynik w INNA strone:
//
//   1. FALSZYWE "martwy": szukanie samych wywolan setCustomId. Identyfikator
//      powstaje tez posrednio - handlers/admin/panelSelectAction.js mapuje
//      wybor z menu na customId przycisku i dopiero wtedy szuka uchwytu, a
//      utils/phaseFormRows.js trzyma identyfikatory slotow w tablicy. Dlatego
//      zbieram KAZDY napis w zrodlach, nie tylko argumenty setCustomId.
//   2. FALSZYWE "zywy": sprawdzanie dopasowania w zla strone. Router robi
//      najpierw `map[customId]`, a gdy nie trafi, szuka klucza, OD KTOREGO
//      customId sie zaczyna. Zywy jest wiec klucz, dla ktorego istnieje
//      identyfikator rowny mu albo zaczynajacy sie od niego - nie odwrotnie.
//      Przy odwrotnym warunku napis `swiss_3_0` uznawal za zywy klucz
//      `swiss_3_0_stage1`, choc wystawiane `swiss_3_0:stage1` nigdy sie od
//      niego nie zaczyna.
//
// Gdy test zglosi klucz, ktorego naprawde uzywasz, to znaczy, ze kod sklada
// identyfikator sposobem, ktorego ten test nie widzi - dopisz katalog albo
// wzorzec skladania, a nie klucz do wyjatkow.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

const MAPS = ["buttonMap.js", "selectMap.js", "dropdownMap.js", "modalMap.js"];

// Katalogi z kodem, ktory moze wystawiac identyfikatory. Pliki w KORZENIU tez:
// bot startuje z index.js i interactionRouter.js.
const CODE_DIRS = [
  "handlers",
  "utils",
  "services",
  "rules",
  "commands",
  "scripts",
  "maps",
];

const SKIP_DIRS = new Set(["node_modules", "dist", "coverage", ".git"]);

// KLUCZE BEZ DRZWI: nic ich nie wystawia, ale zostaja swiadomie, bo za kazdym
// stoi dzialajacy uchwyt, ktorego zadna inna sciezka nie zastepuje. To nie jest
// lista wyjatkow do powiekszania - to spis funkcji, do ktorych w bocie BRAKUJE
// PRZYCISKU. Usuniecie uchwytu skasowaloby zdolnosc, a nie smiec; dorobienie
// przycisku jest tu wlasciwa naprawa.
const DOORLESS_KEYS = {
  // Przelicza punkty turnieju wraz z blokada na turnieju zarchiwizowanym.
  // Panel administratora nie ma dla niego pozycji w menu.
  calculate_scores: "buttonMap.js",

  // Zasiew rostera z pliku teams.json. Inne od `teams:import` (tam wkleja sie
  // nazwy w oknie), wiec nie ma zamiennika.
  "teams:seed_from_file": "buttonMap.js",

  // Godzina startu meczu: uchwyt otwiera okno `match_admin_start_submit`,
  // ktore ma trase i ktorego pilnuje test/poolTimezone.test.js. Strona ani
  // API nie maja odpowiednika - to jedyna droga do zapisu tej godziny.
  "match_admin_start_open:": "buttonMap.js",
  "match_admin_lock_toggle:": "buttonMap.js",

  // Wybor etapu przed formularzem wyniku Swissa. Uchwyt wystawia
  // `admin_select_swiss_stage`, ktory ma trase, ale jego samego nikt nie
  // otwiera; panel wchodzi od razu w `set_results_swiss_stage<N>`.
  select_swiss_results_stage: "selectMap.js",

  // Reczne wprowadzanie wyniku meczu z menu - uchwyt pisze do bazy.
  match_admin_result_select: "selectMap.js, dropdownMap.js",

  // Wybor mapy w meczu, po stronie gracza i administratora.
  match_user_map_select: "selectMap.js",
  match_admin_map_select: "selectMap.js",

  // Uchwyt dojezdza, bo panelOpenMenu wywoluje go wprost; te dwa wpisy sa
  // dla identyfikatora, ktorego nic nie wystawia.
  open_doubleelim_results: "selectMap.js, dropdownMap.js",
};

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else if (/\.(js|mjs|cjs)$/.test(entry.name)) out.push(full);
  }

  return out;
}

const sourceFiles = [
  ...CODE_DIRS.flatMap((dir) => collectFiles(path.join(ROOT, dir))),
  ...fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(js|mjs|cjs)$/.test(e.name))
    .map((e) => path.join(ROOT, e.name)),
];

// Kazdy napis w zrodlach POZA tablicami. Z szablonu biore czesc przed
// pierwszym ${}, bo do oceny dopasowania po prefiksie tyle wystarczy.
const literals = new Set();

for (const file of sourceFiles) {
  if (MAPS.includes(path.basename(file))) continue;

  const code = fs.readFileSync(file, "utf8");

  for (const m of code.matchAll(/"([^"\n]{2,80})"/g)) literals.add(m[1]);
  for (const m of code.matchAll(/'([^'\n]{2,80})'/g)) literals.add(m[1]);

  for (const m of code.matchAll(/`([^`]{0,120})`/g)) {
    const prefix = m[1].split("${")[0];
    if (prefix.length >= 2) literals.add(prefix);
  }
}

const allLiterals = [...literals];

const router = fs.readFileSync(path.join(ROOT, "interactionRouter.js"), "utf8");

function readMap(name) {
  const file = path.join(ROOT, "maps", name);
  if (!fs.existsSync(file)) return [];

  const code = fs.readFileSync(file, "utf8");
  const entries = [];

  for (const m of code.matchAll(/^\s*"?([\w:.-]+)"?\s*:\s*"(\w+)",?\s*$/gm)) {
    entries.push({ key: m[1], handler: m[2] });
  }

  return entries;
}

// Zywy jest klucz, ktory zlapie jakis wystawiany identyfikator. Kierunek jak
// w routerze: identyfikator rowny kluczowi albo zaczynajacy sie od niego.
function hasDoor(key) {
  if (router.includes(key)) return true;
  return allLiterals.some((s) => s === key || s.startsWith(key));
}

const allEntries = MAPS.flatMap((name) =>
  readMap(name).map((e) => ({ ...e, map: name })),
);

test("kazda tablica przekierowan zostala wczytana", () => {
  for (const name of MAPS) {
    assert.ok(
      readMap(name).length > 0,
      `maps/${name} nie dalo sie odczytac - zmienil sie format zapisu tablicy`,
    );
  }
});

test("kazdy klucz tablicy ma zrodlo, ktore go wystawia", () => {
  const dead = allEntries
    .filter((e) => !hasDoor(e.key) && !(e.key in DOORLESS_KEYS))
    .map((e) => `${e.map}: ${e.key} -> ${e.handler}`);

  assert.deepEqual(
    dead,
    [],
    "Te klucze stoja w tablicy, a zaden kod nie wystawia identyfikatora, " +
      "ktory by je zlapal. Jesli sciezka dziala, kod sklada identyfikator " +
      "sposobem, ktorego test nie widzi - rozszerz zbieranie napisow. Jesli " +
      "nie dziala, usun klucz albo dopisz go do DOORLESS_KEYS z powodem.",
  );
});

test("spis kluczy bez drzwi nie zawiera kluczy, ktore cos jednak wystawia", () => {
  const withDoor = Object.keys(DOORLESS_KEYS).filter((key) => hasDoor(key));

  assert.deepEqual(
    withDoor,
    [],
    "Te klucze maja juz zrodlo - usun je z DOORLESS_KEYS, inaczej spis " +
      "przestaje byc lista brakujacych przyciskow",
  );
});

test("spis kluczy bez drzwi nie zawiera kluczy spoza tablic", () => {
  const keys = new Set(allEntries.map((e) => e.key));
  const stale = Object.keys(DOORLESS_KEYS).filter((key) => !keys.has(key));

  assert.deepEqual(
    stale,
    [],
    "Tych kluczy nie ma juz w zadnej tablicy - usun je z DOORLESS_KEYS",
  );
});

test("kazdy klucz wskazuje na istniejacy plik uchwytu", () => {
  const handlerFiles = new Set(
    collectFiles(path.join(ROOT, "handlers")).map((p) =>
      path.basename(p, ".js"),
    ),
  );

  const missing = allEntries
    .filter((e) => !handlerFiles.has(e.handler))
    .map((e) => `${e.map}: ${e.key} -> ${e.handler}`);

  assert.deepEqual(missing, [], "Klucze wskazuja na nieistniejace uchwyty");
});

test("Swiss nie wraca do identyfikatorow z etapem w nazwie", () => {
  // Formularze doklejaja etap po dwukropku (`swiss_3_0:stage2`), wiec klucz
  // z etapem w nazwie nie ma jak sie wykonac. Caly taki komplet - 24 klucze -
  // stal w dropdownMap i nie robil nic.
  const keys = allEntries.map((e) => e.key);

  const withStage = keys.filter((key) =>
    /^(official_)?swiss_[\w]+_stage[123]$|^confirm(_swiss_results)?_stage[123]$/.test(
      key,
    ),
  );

  assert.deepEqual(
    withStage,
    [],
    "Etap nalezy do identyfikatora po dwukropku, nie do klucza tablicy",
  );
});
