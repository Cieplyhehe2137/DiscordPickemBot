// Cztery pomocniki wyjete z kopii do wspolnych modulow w utils/.
//
// SKAD SIE TO WZIELO. Kazdy z nich stal w kilku plikach naraz:
//
//   requireGuild        3 kopie  handlers/matches/*
//   toArr               3 kopie  utils/*Repository.js   -> splitCsvList
//   formatDateForInput  2 kopie  handlers/matches/edit*
//   makeSlug            2 kopie  commands/startPickem + utils/pickemAutoStart
//
// Ciala byly identyczne, wiec scalenie nie zmienilo niczego w dzialaniu -
// ale dwa z tych czterech maja kontrakt, ktorego nie widac z wywolania
// i ktory latwo zepsuc "upraszczajac" implementacje. Stad ten plik.
//
// makeSlug: wynik LADUJE W ADRESIE URL. Zmiana jego regul zmienia adresy
// istniejacych turniejow, wiec testy pinuja go na PRAWDZIWYCH nazwach
// z produkcji i na ich prawdziwych slugach.
//
// formatDateForInput: baza oddaje czas bez strefy, a to jest UTC; pole
// modala pokazuje czas warszawski. Testy sprawdzaja oba stany czasu letni
// i zimowy, bo pomylka o godzine wychodzi tylko w jednym z nich.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const makeSlug = require("../utils/makeSlug");
const splitCsvList = require("../utils/splitCsvList");
const formatDateForInput = require("../utils/formatDateForInput");
const requireGuild = require("../utils/requireGuild");

const KORZEN = path.join(__dirname, "..");

/* ============================================================
   makeSlug
   ============================================================ */

test("makeSlug odtwarza slugi, ktore stoja na produkcji", () => {
  // Pary nazwa -> slug wziete z tabeli events, nie wymyslone.
  const PRAWDZIWE = [
    ["IEM Cologne Major 2026", "iem-cologne-major-2026"],
    ["StarLadder Budapest Major 2025", "starladder-budapest-major-2025"],
    ["IEM Krakow 2026", "iem-krakow-2026"],
    ["PGL Major Singapore 2026", "pgl-major-singapore-2026"],
  ];

  for (const [nazwa, slug] of PRAWDZIWE) {
    assert.equal(
      makeSlug(nazwa),
      slug,
      `zmiana regul makeSlug zmienilaby adres turnieju "${nazwa}"`,
    );
  }
});

test("makeSlug radzi sobie z polskimi znakami", () => {
  // `l` z kreska jest tu osobnym przypadkiem, bo NFD go NIE rozklada.
  // Bez wlasnej linii w implementacji wpada do `[^a-z0-9]+` i staje sie
  // myslnikiem: "wis-a-krakow". Sprawdzone sabotazem - tak wlasnie wyszlo.
  assert.equal(makeSlug("Wisła Kraków"), "wisla-krakow");
  assert.equal(makeSlug("Łódź"), "lodz");
  assert.equal(makeSlug("Zażółć gęślą jaźń"), "zazolc-gesla-jazn");
});

test("makeSlug: brzegi", () => {
  // Pusty wynik jest dozwolony - wolajacy podstawiaja wtedy event-<czas>.
  assert.equal(makeSlug("---"), "");
  assert.equal(makeSlug(""), "");
  assert.equal(makeSlug(null), "");
  assert.equal(makeSlug(undefined), "");

  // Bez myslnikow na brzegach i bez podwojnych w srodku.
  assert.equal(makeSlug("  a  b  "), "a-b");
  assert.equal(makeSlug("!!!a!!!b!!!"), "a-b");

  // 80 znakow, bo tyle miesci kolumna.
  assert.equal(makeSlug("a".repeat(200)).length, 80);
});

/* ============================================================
   splitCsvList
   ============================================================ */

test("splitCsvList: puste odcinki wypadaja", () => {
  // To jest caly powod, dla ktorego ta funkcja istnieje: stare wiersze
  // maja w kolumnie "A, , B" i ma to znaczyc to samo co "A,B".
  assert.deepEqual(splitCsvList("A, , B"), ["A", "B"]);
  assert.deepEqual(splitCsvList("A,B"), ["A", "B"]);
  assert.deepEqual(splitCsvList("A,,,B"), ["A", "B"]);
});

test("splitCsvList: biale znaki obcinane, brak danych to pusta tablica", () => {
  assert.deepEqual(splitCsvList("  x  "), ["x"]);
  assert.deepEqual(splitCsvList("  x  ,  y "), ["x", "y"]);

  // Nigdy null i nigdy [""] - wolajacy iteruja po wyniku bez sprawdzania.
  for (const puste of ["", null, undefined, 0]) {
    assert.deepEqual(splitCsvList(puste), []);
  }
});

/* ============================================================
   formatDateForInput
   ============================================================ */

test("formatDateForInput: czas z bazy czytany jako UTC", () => {
  // Lipiec: Warszawa jest UTC+2.
  assert.equal(formatDateForInput("2026-07-15 12:00:00"), "2026-07-15 14:00");

  // Styczen: Warszawa jest UTC+1. Gdyby funkcja czytala napis jako czas
  // lokalny, oba te testy pokazalyby 12:00 - i tylko porownanie dwoch por
  // roku to wylapuje.
  assert.equal(formatDateForInput("2026-01-15 12:00:00"), "2026-01-15 13:00");
});

test("formatDateForInput: doby zmiany czasu", () => {
  // Noc przejscia na czas letni (ostatnia niedziela marca).
  assert.equal(formatDateForInput("2026-03-29 00:30:00"), "2026-03-29 01:30");

  // Noc powrotu na zimowy (ostatnia niedziela pazdziernika).
  assert.equal(formatDateForInput("2026-10-25 00:30:00"), "2026-10-25 02:30");
});

test("formatDateForInput: brak i bzdura daja pusty napis", () => {
  // Pole modala ma byc puste, a nie zawierac "Invalid Date".
  for (const zle of ["", null, undefined, "bzdura", "2026-13-45 99:99:99"]) {
    assert.equal(formatDateForInput(zle), "");
  }
});

/* ============================================================
   requireGuild
   ============================================================ */

test("requireGuild przepuszcza akcje na serwerze", () => {
  let wolane = false;

  const wynik = requireGuild({
    guildId: "123",
    reply: () => {
      wolane = true;

      return Promise.resolve();
    },
  });

  assert.equal(wynik, true);
  assert.equal(wolane, false, "na serwerze nie ma po co odpowiadac");
});

test("requireGuild zatrzymuje akcje w rozmowie prywatnej", () => {
  let tresc = null;

  const wynik = requireGuild({
    guildId: null,
    reply: (opcje) => {
      tresc = opcje;

      return Promise.resolve();
    },
  });

  assert.equal(wynik, false);
  assert.ok(tresc, "ma wyslac odpowiedz");
  assert.equal(tresc.ephemeral, true, "odpowiedz tylko dla wolajacego");
  assert.match(String(tresc.content), /tylko na serwerze/);
});

test("requireGuild nie wywala sie, gdy odpowiedz nie przechodzi", async () => {
  // Interakcja moze byc wygasla albo juz odpowiedziana. Odpowiedz jest tu
  // uprzejmoscia, a nie warunkiem zatrzymania akcji - stad .catch() przy
  // reply. Bez niego poleciałoby nieobsluzone odrzucenie promisy.
  const wynik = requireGuild({
    guildId: null,
    reply: () => Promise.reject(new Error("Unknown interaction")),
  });

  assert.equal(wynik, false);

  // Daj mikrozadaniom dojsc - gdyby .catch() zniknal, ten test konczylby
  // sie nieobsluzonym odrzuceniem.
  await new Promise((gotowe) => setImmediate(gotowe));
});

/* ============================================================
   kopie nie wrocily
   ============================================================ */

test("zadna lokalna kopia nie wrocila", () => {
  const SZUKANE = [
    "requireGuild",
    "toArr",
    "formatDateForInput",
    "makeSlug",
    "splitCsvList",
  ];

  const WOLNE = new Set(
    [
      "utils/requireGuild.js",
      "utils/splitCsvList.js",
      "utils/formatDateForInput.js",
      "utils/makeSlug.js",
    ].map((p) => path.join(KORZEN, p)),
  );

  function pliki(katalog) {
    const wynik = [];

    if (!fs.existsSync(katalog)) return wynik;

    for (const wpis of fs.readdirSync(katalog, { withFileTypes: true })) {
      const sciezka = path.join(katalog, wpis.name);

      if (wpis.isDirectory()) wynik.push(...pliki(sciezka));
      else if (wpis.name.endsWith(".js")) wynik.push(sciezka);
    }

    return wynik;
  }

  const winowajcy = [];

  for (const katalog of ["handlers", "commands", "utils", "rules", "services"]) {
    for (const plik of pliki(path.join(KORZEN, katalog))) {
      if (WOLNE.has(plik)) continue;

      const tresc = fs.readFileSync(plik, "utf8");

      for (const nazwa of SZUKANE) {
        if (new RegExp("function\\s+" + nazwa + "\\s*\\(").test(tresc)) {
          winowajcy.push(
            path.relative(KORZEN, plik).replace(/\\/g, "/") + ":" + nazwa,
          );
        }
      }
    }
  }

  assert.deepEqual(
    winowajcy,
    [],
    "lokalna kopia wspolnego pomocnika wrocila w: " + winowajcy.join(", "),
  );
});
