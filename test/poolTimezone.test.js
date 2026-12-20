// Strefa kolumn czasowych w obu pulach polaczen.
//
// SKAD SIE TO WZIELO. Pula API (server/db.js) od dawna ustawia
// timezone: "Z", a pula bota (db.js) nie ustawiala niczego - czyli brala
// strefe maszyny, na ktorej stoi proces. Kolumny DATETIME to gole cyfry
// bez strefy, wiec TA SAMA kolumna znaczyla co innego w kazdym z procesow:
// na hoscie w Warszawie obiekt Date z zapytania bota opisywal chwile o
// godzine (zima) albo dwie (lato) inna niz ten sam wiersz czytany przez API.
//
// CZTERY RZECZY, KTORE SIE PRZEZ TO ROZJEZDZALY:
//
//   1. utils/matchLock.js                      - zamykanie typowania meczu,
//   2. handlers/matches/deadlineReminder.js    - przypomnienia o deadlinie,
//   3. handlers/admin/autoStartCancelOpen.js   - podglad autostartu,
//   4. handlers/matches/matchAdminStartSubmit.js - ZAPIS godziny startu.
//
// Czwarty jest najciekawszy: to JEDYNE miejsce w bocie, ktore wiaze obiekt
// Date jako parametr zapytania, zamiast sformatowanego napisu. mysql2
// uzywa `timezone` takze przy zapisie, wiec ta sciezka zapisywala inne
// cyfry niz handlers/matches/submitSetMatchTime.js, ktory formatuje napis
// jawnie przez luxona - dwa wejscia do tej samej kolumny, dwa wyniki.
//
// DLACZEGO TEST, A NIE SAMA POPRAWKA. Parametr jest jedna linia w pliku,
// ktory dotyka sie raz na rok, i nic nie krzyczy, gdy zniknie: wszystko
// dziala dalej, tylko godziny sa przesuniete. Dokladnie taki blad siedzial
// tu juz raz, przez pol roku (patrz naglowek server/lib/startTime.js).
//
// Testy czytaja ZRODLO, bo stworzenie puli laczy sie z baza.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

function zrodlo(...czesci) {
  return fs
    .readFileSync(path.join(KORZEN, ...czesci), "utf8")
    .replace(/\r\n/g, "\n");
}

/** Wartosc `timezone` przekazana do createPool w tym pliku. */
function strefaPuli(kod) {
  const od = kod.indexOf("createPool(");
  if (od === -1) return { jest: false, wartosc: null };

  // Komentarze precz - inaczej opis parametru liczy sie jak parametr.
  const blok = kod
    .slice(od)
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

  const m = blok.match(/timezone:\s*"([^"]*)"/);

  return { jest: Boolean(m), wartosc: m ? m[1] : null };
}

test("pula bota ustawia strefe kolumn czasowych", () => {
  const { jest, wartosc } = strefaPuli(zrodlo("db.js"));

  assert.ok(jest, "pula bota nie ustawia `timezone` - wroci strefa maszyny");
  assert.equal(wartosc, "Z", "pula bota czyta kolumny czasowe inaczej niz UTC");
});

test("pula API ustawia strefe kolumn czasowych", () => {
  const { jest, wartosc } = strefaPuli(zrodlo("server", "db.js"));

  assert.ok(jest, "pula API nie ustawia `timezone`");
  assert.equal(wartosc, "Z");
});

test("obie pule czytaja kolumny czasowe TAK SAMO", () => {
  // Wlasciwy straznik. Same wartosci moga sie kiedys zmienic, byle razem -
  // rozjazd miedzy nimi jest bledem niezaleznie od tego, co wybrano.
  const bot = strefaPuli(zrodlo("db.js"));
  const api = strefaPuli(zrodlo("server", "db.js"));

  assert.equal(
    bot.wartosc,
    api.wartosc,
    `bot czyta kolumny czasowe jako ${bot.wartosc}, a API jako ${api.wartosc}`,
  );
});

// Kolumny, ktorych znaczenie zalezy od `timezone`. Lista swiadomie krotka:
// to te, ktore kod zamienia na chwile albo zapisuje obiektem Date.
const KOLUMNY_CZASOWE = [
  "start_time_utc",
  "auto_start_at",
  "deadline",
  "match_deadline",
];

test("skrypt, ktory siega po czas, deklaruje strefe", () => {
  // Skrypty z scripts/ chodza po tych samych kolumnach co bot, wiec ten sam
  // blad moze wejsc tyłem. Ale wymaganie `timezone` od KAZDEGO skryptu
  // byloby halasem - skrypt od logo druzyn nie ma z czasem nic wspolnego.
  // Regula brzmi wiec tak, jak naprawde brzmi: kto czyta czas, ten mowi,
  // w jakiej strefie go czyta.
  const katalog = path.join(KORZEN, "scripts");

  if (!fs.existsSync(katalog)) return;

  const winni = [];

  for (const plik of fs.readdirSync(katalog)) {
    if (!/\.(js|mjs|cjs)$/.test(plik)) continue;

    const kod = zrodlo("scripts", plik);
    if (!kod.includes("createPool(")) continue;

    const czas = KOLUMNY_CZASOWE.filter((k) => kod.includes(k));
    if (czas.length === 0) continue;

    if (!strefaPuli(kod).jest) winni.push(`${plik} (${czas.join(", ")})`);
  }

  assert.deepEqual(
    winni,
    [],
    "skrypt czyta kolumne czasowa z puli bez `timezone`, wiec wedlug strefy maszyny",
  );
});

// --- dlaczego to w ogole ma znaczenie --------------------------------------

test("start_time_utc ma w bocie dwa wejscia o roznym ksztalcie", () => {
  // Ten test nie pilnuje poprawki, tylko UZASADNIENIA. Gdyby ktos kiedys
  // ujednolicil oba zapisy do sformatowanego napisu, `timezone` przestalby
  // byc potrzebny PRZY ZAPISIE - i warto wtedy wiedziec, ze powod zniknal,
  // zamiast przepisywac komentarz w nieskonczonosc.
  //
  // Przy ODCZYCIE parametr zostaje potrzebny tak czy inaczej.
  const przezDate = zrodlo("handlers", "matches", "matchAdminStartSubmit.js");
  const przezNapis = zrodlo("handlers", "matches", "submitSetMatchTime.js");

  assert.match(
    przezDate,
    /start_time_utc = \?[\s\S]{0,200}utcJs/,
    "matchAdminStartSubmit przestal wiazac obiekt Date - zaktualizuj naglowek db.js",
  );
  assert.match(
    przezNapis,
    /toFormat\("yyyy-MM-dd HH:mm:ss"\)/,
    "submitSetMatchTime przestal formatowac napis jawnie",
  );
});

test("matchLock zamienia kolumne na chwile, wiec zalezy od strefy puli", () => {
  // Zrodlo problemu w jednym miejscu: to tutaj gole cyfry staja sie
  // konkretna chwila. Gdyby ten krok kiedys zniknal, `timezone` nadal
  // byloby potrzebne - ale juz nie z tego powodu.
  const kod = zrodlo("utils", "matchLock.js");

  assert.match(
    kod,
    /start_time_utc instanceof Date/,
    "matchLock nie przyjmuje juz obiektu Date z zapytania",
  );
  assert.match(kod, /fromJSDate\(start_time_utc\)/);
});
