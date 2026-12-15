// Pobieranie danych do strony ma JEDNO zrodlo.
//
// ZASTANE: ten sam blok stal w siedmiu stronach, co do bajtu ten sam poza
// nazwa funkcji z lib/api.js i etykieta w console.error - trzy useState,
// useEffect, flaga `anulowane`, try/catch/finally i sprzatanie.
//
// CZEGO PILNUJE TEN PLIK, a czego NIE WIDAC NA EKRANIE:
//
//   znikniecie flagi `anulowane` -> odpowiedz, ktora wroci po zamknieciu
//       strony, wola setState na odmontowanym komponencie; gorzej, przy
//       szybkim przeskakiwaniu po turniejach wraca odpowiedz POPRZEDNIEJ
//       strony i nadpisuje dane biezacej. Nic sie nie wysypie - dane beda
//       tylko czasem cudze,
//   znikniecie sprzatania (return () => ...) -> flaga nigdy nie zostanie
//       podniesiona, wiec istnieje tylko z nazwy,
//   `pobierz` w tablicy zaleznosci -> strony podaja funkcje tworzona na nowo
//       przy kazdym renderze, wiec efekt chodzilby w kolko i bil w API,
//   powrot recznie pisanego bloku do strony -> znowu siedem kopii i znowu
//       ktos zapomni o fladze w osmej.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const STRONY = path.join(KORZEN, "web", "src", "pages");
const HOOK = path.join(KORZEN, "web", "src", "lib", "useApiData.js");

function czytaj(...czesci) {
  return fs.readFileSync(path.join(...czesci), "utf8").replace(/\r\n/g, "\n");
}

function pliki(katalog, rozszerzenie) {
  return fs
    .readdirSync(katalog)
    .filter((p) => p.endsWith(rozszerzenie))
    .map((p) => ({ nazwa: p, kod: czytaj(katalog, p) }));
}

/* ============================================================
   SAM HOOK
   ============================================================ */

test("hook anuluje odpowiedz po odmontowaniu", () => {
  const kod = czytaj(HOOK);

  assert.match(kod, /let anulowane = false;/, "brak flagi anulowania");

  assert.match(
    kod,
    /return \(\) => \{\s*anulowane = true;\s*\};/,
    "brak sprzatania - flaga nigdy nie zostanie podniesiona",
  );

  // Kazdy zapis do stanu musi byc za sprawdzeniem flagi.
  const zapisy = [...kod.matchAll(/^\s*(if \(!anulowane\) )?set(Dane|Error|Loading)\(/gm)];
  const bezOslony = zapisy.filter((m) => !m[1]).map((m) => "set" + m[2]);

  // setLoading(true) i setError("") na starcie sa PRZED await, wiec nie moga
  // trafic w odmontowany komponent - reszta musi byc oslonieta.
  assert.deepEqual(
    bezOslony,
    ["setLoading", "setError"],
    "zapis do stanu po await bez sprawdzenia flagi: " + bezOslony.join(", "),
  );
});

test("hook nie trzyma pobierania w zaleznosciach", () => {
  const kod = czytaj(HOOK);

  const deps = kod.match(/\}, ([^)]*)\);/);

  assert.ok(deps, "nie znalazlem tablicy zaleznosci efektu");

  assert.equal(
    deps[1].trim(),
    "zaleznosci",
    "zaleznosci maja przychodzic od strony w calosci",
  );

  assert.doesNotMatch(
    deps[1],
    /pobierz/,
    "pobierz w zaleznosciach zapetli efekt - strony tworza te funkcje co render",
  );
});

test("hook nie oddaje nic, czego nikt nie czyta", () => {
  const kod = czytaj(HOOK);
  const zwrot = kod.match(/return \{([^}]*)\};/);

  assert.ok(zwrot, "hook nic nie oddaje");

  const oddane = zwrot[1].split(",").map((s) => s.trim()).filter(Boolean).sort();
  const czytane = new Set();

  for (const { kod: strona } of pliki(STRONY, ".jsx")) {
    if (!strona.includes("useApiData(")) continue;

    const rozpakowanie = strona.match(/const \{([^}]*)\} = useApiData\(/);

    if (rozpakowanie) {
      for (const n of rozpakowanie[1].split(",")) {
        if (n.trim()) czytane.add(n.trim());
      }
    }
  }

  assert.deepEqual(
    oddane,
    [...czytane].sort(),
    "hook oddaje cos, czego zadna strona nie czyta (albo odwrotnie)",
  );
});

/* ============================================================
   STRONY
   ============================================================ */

test("zadna strona nie pisze tego bloku sama", () => {
  // Dokladnie ten ksztalt, ktory hook zastapil. Pozostale miejsca z flaga
  // `anulowane` (AdminPage, LeaderboardPage, HomePage, panele) pobieraja po
  // kilka rzeczy naraz albo warunkowo - to NIE sa kopie tego bloku i ten
  // test ich nie dotyczy.
  const KANONICZNY = new RegExp(
    [
      "const \\[dane, setDane\\] = useState\\(null\\);",
      "\\s*const \\[loading, setLoading\\] = useState\\(true\\);",
      '\\s*const \\[error, setError\\] = useState\\(""\\);',
    ].join(""),
  );

  const winne = pliki(STRONY, ".jsx")
    .filter(({ kod }) => KANONICZNY.test(kod))
    .map(({ nazwa }) => nazwa);

  assert.deepEqual(
    winne,
    [],
    "strona pisze blok pobierania z palca zamiast useApiData: " + winne.join(", "),
  );
});

test("kto uzywa hooka, ten go importuje", () => {
  const winne = [];

  for (const { nazwa, kod } of pliki(STRONY, ".jsx")) {
    const uzywa = /\buseApiData\(/.test(kod);
    const importuje = /import \{ useApiData \} from "\.\.\/lib\/useApiData\.js";/.test(kod);

    if (uzywa && !importuje) winne.push(nazwa);
  }

  assert.deepEqual(winne, [], "uzycie bez importu: " + winne.join(", "));
});

test("strony na hooku nie trzymaja martwego stanu po starym bloku", () => {
  const winne = [];

  for (const { nazwa, kod } of pliki(STRONY, ".jsx")) {
    if (!kod.includes("useApiData(")) continue;

    for (const martwy of ["setDane(", "setLoading(", "setError("]) {
      if (kod.includes(martwy)) winne.push(nazwa + ": " + martwy);
    }
  }

  assert.deepEqual(
    winne,
    [],
    "zostal stan, ktorym juz nikt nie steruje: " + winne.join(", "),
  );
});

test("kazda strona na hooku podaje zaleznosci jako tablice", () => {
  // Pominieta tablica znaczy "pobierz raz" - na stronie, ktora czyta slug
  // albo userId z adresu, to cicha awaria: wejscie na innego gracza
  // pokazaloby dane poprzedniego.
  const winne = [];

  for (const { nazwa, kod } of pliki(STRONY, ".jsx")) {
    for (const m of kod.matchAll(/useApiData\(([\s\S]*?)\n  \);/g)) {
      if (!/\n\s*\[[^\]]*\],/.test(m[1])) {
        winne.push(nazwa);
      }
    }
  }

  assert.deepEqual(winne, [], "brak tablicy zaleznosci w: " + winne.join(", "));
});
