// Id turnieju przychodzi Z BRAMKI, nie z drugiego zapytania.
//
// ZASTANE: bramka requireGuildAdmin(guildIdFromEventSlug) pobierala wiersz
// turnieju, zeby poznac jego gildie, a potem KAZDA trasa pod ta bramka
// pobierala ten sam wiersz jeszcze raz - w 19 miejscach to samo
// "SELECT id FROM events WHERE guild_id = ? AND slug = ? LIMIT 1".
//
// Blok 404 pod tamtym zapytaniem byl nieosiagalny: guild_id bralo sie
// z tego samego wiersza, wiec warunek zawsze trafial.
//
// CZEGO PILNUJE TEN PLIK, a czego nie widac na ekranie:
//
//   req.eventId bez bramki -> handler policzylby zapytania z event_id
//       undefined i oddal 200 z pustymi danymi zamiast 404 (dlatego kazda
//       taka trasa musi miec te bramke I sprawdzenie),
//   bramka bez req.eventId -> wszystkie te trasy naraz zaczynaja pisac
//       po undefined,
//   powrot drugiego zapytania -> cicha regresja wydajnosci, ktorej nie
//       widac w zadnej odpowiedzi.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const TRASY = path.join(KORZEN, "server", "routes");

function czytaj(...czesci) {
  return fs.readFileSync(path.join(...czesci), "utf8").replace(/\r\n/g, "\n");
}

/** Dzieli plik trasy na bloki: jeden blok = jedna rejestracja app.<metoda>(). */
function bloki(kod) {
  const granice = [...kod.matchAll(/app\.(get|post|put|patch|delete)\(/g)];

  return granice.map((m, i) => ({
    metoda: m[1],
    kod: kod.slice(m.index, granice[i + 1]?.index ?? kod.length),
  }));
}

function plikiTras() {
  return fs
    .readdirSync(TRASY)
    .filter((p) => p.endsWith(".js"))
    .map((p) => ({ nazwa: p, kod: czytaj(TRASY, p) }));
}

test("bramka zostawia eventId na req", () => {
  const app = czytaj(KORZEN, "server", "app.js");

  const funkcja = app.slice(
    app.indexOf("async function guildIdFromEventSlug"),
    app.indexOf("async function guildIdFromMatchId"),
  );

  assert.ok(funkcja, "zniknela guildIdFromEventSlug");

  assert.match(
    funkcja,
    /SELECT id, guild_id FROM events WHERE slug = \?/,
    "bramka nie pobiera juz id turnieju - trasy pod nia dostana undefined",
  );

  assert.match(
    funkcja,
    /req\.eventId\s*=/,
    "bramka nie zostawia eventId na req",
  );
});

test("kazda trasa czytajaca req.eventId stoi pod ta bramka", () => {
  const winne = [];

  for (const { nazwa, kod } of plikiTras()) {
    for (const blok of bloki(kod)) {
      if (!blok.kod.includes("req.eventId")) continue;

      if (!/requireGuildAdmin\(\s*guildIdFromEventSlug\s*\)/.test(blok.kod)) {
        winne.push(nazwa + " (" + blok.metoda + ")");
      }
    }
  }

  assert.deepEqual(
    winne,
    [],
    "trasa czyta req.eventId bez bramki, ktora je ustawia: " + winne.join(", "),
  );
});

test("kazda trasa czytajaca req.eventId sprawdza, czy cos przyszlo", () => {
  // Samo eventId nie wystarczy: bez tej jednej linijki trasa zarejestrowana
  // kiedys bez bramki oddalaby puste dane z kodem 200.
  const winne = [];

  for (const { nazwa, kod } of plikiTras()) {
    for (const blok of bloki(kod)) {
      if (!blok.kod.includes("req.eventId")) continue;

      if (!blok.kod.includes("brakTurnieju(res)")) {
        winne.push(nazwa + " (" + blok.metoda + ")");
      }
    }
  }

  assert.deepEqual(
    winne,
    [],
    "trasa bierze req.eventId i nie sprawdza go: " + winne.join(", "),
  );
});

test("drugie zapytanie o ten sam wiersz nie wraca", () => {
  // Jedyne dozwolone miejsce to guildEvents.js: tamte dwie trasy biora gildie
  // z req.params.guildId, a nie z wiersza turnieju, wiec slug naprawde moze
  // do niej nie pasowac i tylko to zapytanie to lapie.
  const ZAPYTANIE = "SELECT id FROM events WHERE guild_id = ? AND slug = ?";

  const zWinnych = plikiTras()
    .filter(({ kod }) => kod.includes(ZAPYTANIE))
    .map(({ nazwa }) => nazwa)
    .sort();

  assert.deepEqual(
    zWinnych,
    ["guildEvents.js"],
    "wrocilo drugie zapytanie o wiersz, ktory pobrala juz bramka",
  );
});

test("odpowiedz 'nie znaleziono turnieju' ma jedno zrodlo", () => {
  // Wczesniej ten sam obiekt bledu byl wpisany recznie przy kazdym zapytaniu.
  const lib = czytaj(KORZEN, "server", "lib", "adminEvent.js");

  assert.match(lib, /code: "server\.eventNotFound"/);

  for (const { nazwa, kod } of plikiTras()) {
    if (!kod.includes("brakTurnieju(res)")) continue;

    assert.match(
      kod,
      /import \{ brakTurnieju \} from "\.\.\/lib\/adminEvent\.js";/,
      nazwa + " wola brakTurnieju bez importu - to blad dopiero w zadaniu",
    );
  }
});
