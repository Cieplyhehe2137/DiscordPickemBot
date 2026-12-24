// MARTWY KLUCZ TLUMACZENIA: stoi w pieciu slownikach i nie uzywa go nikt.
//
// Sam w sobie niczego nie psuje - i wlasnie dlatego rosnie. Kazdy taki klucz
// to piec linii, ktore tlumacz musi przeczytac i przetlumaczyc, zeby nikt
// ich nigdy nie zobaczyl, oraz jedna rzecz wiecej do przeoczenia, gdy szuka
// sie napisu naprawde uzywanego.
//
// TEN TEST POWSTAL PO POMIARZE, KTORY TRZY RAZY SKLAMAL. Kazda z trzech
// pulapek jest tu obsluzona, bo kazda daje FALSZYWE "martwy":
//
//   1. KOD POZA KATALOGAMI, KTORE PRZYSZLY DO GLOWY. Pierwszy przebieg
//      pominal rules/ i uznal cztery zyjace klucze scoringHistory.* za
//      martwe - klucz moze stac w DANYCH regulaminu (`noteKey`), a nie
//      w wywolaniu t(). Pominiecie plikow z katalogu glownego (index.js,
//      onReady.js) dawalo to samo przy eksportach.
//   2. KLUCZ SKLADANY ZE ZMIENNEJ. `t("eventState." + stan)` nie zawiera
//      w kodzie zadnego pelnego klucza, wiec wyszukiwanie tekstu nie
//      znajdzie ani jednego z nich.
//   3. (przy eksportach, nie tu) uzycie WEWNATRZ wlasnego modulu.
//
// Gdy test zglosi klucz, ktorego naprawde uzywasz, to znaczy, ze kod siega
// po niego sposobem, ktorego ten test nie widzi - dopisz katalog albo wzorzec
// skladania, a nie klucz do wyjatkow.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

// Katalogi z kodem, ktory moze siegac po klucze. Pliki w KORZENIU tez -
// bot startuje z index.js i onReady.js.
const CODE_DIRS = [
  path.join("web", "src"),
  "server",
  "handlers",
  "utils",
  "rules",
  "services",
  "commands",
  "maps",
  "scripts",
];

const SKIP_DIRS = new Set(["node_modules", "dist", "coverage"]);

// Klucz nieuzywany, ale celowo zostawiony. Pusto - i niech tak zostanie:
// kazdy wpis tutaj to pieciokrotna praca tlumacza dla napisu, ktorego nikt
// nie zobaczy. Dopisujac, zostaw powod i date.
const ALLOWED_UNUSED = [];

function collectFiles(dir, found = []) {
  if (!fs.existsSync(dir)) return found;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectFiles(full, found);
    } else if (/\.(js|jsx|mjs|cjs)$/.test(entry.name)) {
      found.push(full);
    }
  }

  return found;
}

function collectCodeFiles() {
  const files = CODE_DIRS.flatMap((d) => collectFiles(path.join(ROOT, d)));

  // Pliki w korzeniu, bez schodzenia nizej.
  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (entry.isFile() && /\.(js|mjs|cjs)$/.test(entry.name)) {
      files.push(path.join(ROOT, entry.name));
    }
  }

  const i18n = path.join(ROOT, "web", "src", "i18n");

  return files.filter((p) => !p.startsWith(i18n));
}

function readCode() {
  return collectCodeFiles()
    .map((p) => fs.readFileSync(p, "utf8"))
    .join("\n");
}

function dictionaryKeys() {
  const dir = path.join(ROOT, "web", "src", "i18n");
  const keys = new Map();

  for (const name of fs.readdirSync(dir)) {
    // Polskie slowniki jako wzorzec - pozostale jezyki musza miec te same
    // klucze i pilnuja tego language.test.js oraz adminDictionary.test.js.
    if (!name.startsWith("pl") || !name.endsWith(".js")) continue;

    const text = fs.readFileSync(path.join(dir, name), "utf8");

    for (const m of text.matchAll(/^\s*"([a-zA-Z0-9_.]+)":/gm)) {
      keys.set(m[1], name);
    }
  }

  return keys;
}

/** Prefiksy kluczy skladanych ze zmiennej: `"eventState." + stan`. */
function dynamicPrefixes(code) {
  const prefixes = new Set();

  const wzory = [
    /["'`]([a-zA-Z0-9_.]*\.)["'`]?\s*\+/g, // "prefix." + zmienna
    /`([a-zA-Z0-9_.]*\.)\$\{/g, // `prefix.${zmienna}`
    /\[\s*`([a-zA-Z0-9_.]*\.)\$\{/g, // obiekt["prefix.${x}"]
  ];

  for (const wzor of wzory) {
    for (const m of code.matchAll(wzor)) {
      const pre = m[1];

      if (pre && pre.includes(".")) prefixes.add(pre);
    }
  }

  return [...prefixes];
}

test("ZADEN KLUCZ TLUMACZENIA nie jest martwy", () => {
  const code = readCode();
  const keys = dictionaryKeys();
  const prefixes = dynamicPrefixes(code);

  assert.ok(keys.size > 1000, `slowniki wczytaly sie w calosci? ${keys.size}`);
  assert.ok(code.length > 500000, `kod wczytal sie w calosci? ${code.length}`);

  const dead = [];

  for (const [key, plik] of keys) {
    const uzyty =
      code.includes(`"${key}"`) ||
      code.includes(`'${key}'`) ||
      code.includes(`\`${key}\``) ||
      prefixes.some((pre) => key.startsWith(pre));

    if (!uzyty && !ALLOWED_UNUSED.includes(key)) dead.push(`${key} (${plik})`);
  }

  assert.deepEqual(
    dead,
    [],
    "klucze bez ani jednego uzycia w kodzie:\n  " + dead.join("\n  "),
  );
});

test("WYKAZ WYJATKOW nie trzyma kluczy, ktorych juz nie ma", () => {
  // Wpis o nieistniejacym kluczu to instrukcja do czegos, czego nie ma -
  // i tyle samo myli, co martwy klucz. Tak bylo z "admin.maps.pick"
  // w wykazie celowo nieprzetlumaczonych w language.test.js.
  const keys = dictionaryKeys();

  for (const key of ALLOWED_UNUSED) {
    assert.ok(keys.has(key), `wyjatek dla nieistniejacego klucza: ${key}`);
  }
});

test("WYKAZ CELOWO NIEPRZETLUMACZONYCH tez nie trzyma nieistniejacych", () => {
  // Ten sam niezmiennik dla drugiego wykazu w repozytorium:
  // TAKIE_SAME_NAPRAWDE w language.test.js wymienia klucze, ktore maja
  // brzmiec tak samo we wszystkich jezykach. Wpis o kluczu, ktorego juz nie
  // ma, to instrukcja do czegos nieistniejacego - tak bylo z "admin.maps.pick".
  const kod = fs
    .readFileSync(path.join(ROOT, "test", "language.test.js"), "utf8")
    .replace(/\r\n/g, "\n");

  const wykaz = kod.match(
    /const TAKIE_SAME_NAPRAWDE = new Set\(\[([\s\S]*?)\n\]\);/,
  );

  assert.ok(wykaz, "nie znalazlem TAKIE_SAME_NAPRAWDE w language.test.js");

  // Tylko linie BEDACE samym kluczem. Komentarze w tym wykazie cytuja
  // napisy ("Swiss", "von", "Z"), wiec zbieranie kazdego ciagu w cudzyslowie
  // bralo je za klucze i test zglaszal wlasne nieporozumienie jako blad.
  const wymienione = [...wykaz[1].matchAll(/^\s*"([a-zA-Z0-9_.]+)",?\s*$/gm)].map(
    (m) => m[1],
  );

  assert.ok(wymienione.length > 10, `wykaz wczytal sie? ${wymienione.length}`);

  const keys = dictionaryKeys();
  const nieistniejace = wymienione.filter((k) => !keys.has(k));

  assert.deepEqual(
    nieistniejace,
    [],
    "wykaz wymienia klucze, ktorych nie ma w slownikach:\n  " +
      nieistniejace.join("\n  "),
  );
});

test("SKAN OBEJMUJE PLIKI Z KORZENIA, nie tylko katalogi", () => {
  // Dzis zaden klucz nie jest uzywany WYLACZNIE z pliku w korzeniu, wiec
  // wyciecie ich ze skanu niczego by nie zepsulo - i wlasnie dlatego dalo
  // by sie to zrobic po cichu, a nastepny klucz uzyty z onReady.js zostalby
  // ogloszony martwym. Ten test pilnuje samej zdolnosci patrzenia tam.
  //
  // Przy eksportach ta sama pulapka juz zadziala naprawde: cztery funkcje
  // startowane z index.js i onReady.js wyszly w pomiarze jako nieuzywane.
  const pliki = collectCodeFiles().map((p) => path.basename(p));

  for (const wymagany of ["index.js", "onReady.js", "interactionRouter.js"]) {
    assert.ok(
      pliki.includes(wymagany),
      `skan nie obejmuje ${wymagany} z korzenia repozytorium`,
    );
  }

  // I nadal nie zaglada do samych slownikow - inaczej kazdy klucz bylby
  // "uzywany", bo stoi we wlasnej definicji.
  assert.equal(
    collectCodeFiles().some((p) => p.includes(path.join("src", "i18n"))),
    false,
    "skan czyta slowniki, wiec kazdy klucz wyjdzie jako uzywany",
  );
});
