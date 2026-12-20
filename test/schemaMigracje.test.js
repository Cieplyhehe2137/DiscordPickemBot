// Czy schema.sql nadaza za migracjami.
//
// SKAD SIE TO WZIELO. 2026-12-20 okazalo sie, ze w schema.sql brakuje DWOCH
// tabel: match_boosters (migracja 0016, wykonana dzien wczesniej) i
// team_logos (migracja 0009, wykonana TRZY MIESIACE wczesniej). Poza tym
// trzy tabele mialy nieaktualne definicje: events nie mialo czterech kolumn
// autostartu, matches nie mialo lock_override, a match_maps nie mialo
// kolumny source z migracji 0012.
//
// Nikt tego nie zauwazyl, bo plik jest dokumentacja - nic nie przestaje
// dzialac, gdy sie zdezaktualizuje. Zauwaza sie dopiero wtedy, gdy ktos
// zaprojektuje zapis pod ograniczenie, ktorego juz nie ma, albo przeoczy
// kolumne, ktora istnieje. Test phaseResultsWrite.test.js pilnuje dokladnie
// jednego takiego przypadku (klucz playin_results po migracji 0015); ten
// test uogolnia to na wszystkie migracje.
//
// CZEGO TEN TEST NIE ROBI. Nie laczy sie z baza, wiec nie powie, czy plik
// zgadza sie z PRODUKCJA - powie tylko, czy zgadza sie z trescia migracji
// lezacych w repozytorium. To wystarcza, by zlapac blad, ktory sie zdarzyl
// (migracja wykonana, dokumentacja nietknieta), i nie wymaga sekretow ani
// sieci. Pelna zgodnosc z produkcja sprawdza sie recznie, przez
// SHOW CREATE TABLE - tak powstal ten plik i tak nalezy go odswiezac.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

const schema = fs
  .readFileSync(path.join(KORZEN, "schema.sql"), "utf8")
  .replace(/\r\n/g, "\n");

/** Tresc migracji bez linii komentarza - zeby proza nie liczyla sie jak SQL. */
function sqlMigracji(plik) {
  return fs
    .readFileSync(path.join(KORZEN, "migrations", plik), "utf8")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n");
}

function migracje() {
  return fs
    .readdirSync(path.join(KORZEN, "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

/** Blok CREATE TABLE danej tabeli, wyciety ze schema.sql. */
function blok(tabela) {
  const od = schema.indexOf("CREATE TABLE `" + tabela + "`");
  if (od === -1) return null;
  return schema.slice(od, schema.indexOf(";", od));
}

const wSchemacie = new Set(
  [...schema.matchAll(/CREATE TABLE `([^`]+)`/g)].map((m) => m[1]),
);

test("kazda tabela tworzona przez migracje jest w schema.sql", () => {
  // Migracje pisza nazwe raz z backtickami, raz bez (0003, 0007, 0009), wiec
  // wzorzec musi przyjac obie formy - inaczej test przegapilby dokladnie te
  // trzy, ktore zawinily.
  const brakuje = [];

  for (const plik of migracje()) {
    const sql = sqlMigracji(plik);

    for (const m of sql.matchAll(
      /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?`?([a-z_]+)`?/gi,
    )) {
      if (!wSchemacie.has(m[1])) brakuje.push(`${plik} -> ${m[1]}`);
    }
  }

  assert.deepEqual(
    brakuje,
    [],
    "migracja tworzy tabele, ktorej nie ma w schema.sql - odswiez plik przez SHOW CREATE TABLE",
  );
});

test("kazda kolumna dodana przez migracje jest w schema.sql", () => {
  const brakuje = [];

  for (const plik of migracje()) {
    const sql = sqlMigracji(plik);

    for (const alter of sql.matchAll(/ALTER TABLE\s+`?([a-z_]+)`?([\s\S]*?);/gi)) {
      const tabela = alter[1];
      const tresc = alter[2];

      // Backticki opcjonalne: 0006 pisze `ADD COLUMN event_id` bez nich.
      for (const kol of tresc.matchAll(/ADD COLUMN\s+`?([a-z_]+)`?/gi)) {
        const b = blok(tabela);

        if (b === null) {
          brakuje.push(`${plik} -> brak calej tabeli ${tabela}`);
          continue;
        }

        // Szukamy DEFINICJI kolumny, czyli linii zaczynajacej sie od jej
        // nazwy - nie samego wystapienia nazwy w bloku. Inaczej wystarczy
        // indeks, ktory kolumne wymienia: `idx_match_maps_source` zawiera
        // slowo `source`, wiec podmiana samej definicji przeszlaby bez echa.
        // Sprawdzone sabotazem: tak wlasnie przechodzila.
        const definicja = new RegExp("^\\s*`" + kol[1] + "`\\s", "m");

        if (!definicja.test(b)) {
          brakuje.push(`${plik} -> ${tabela}.${kol[1]}`);
        }
      }
    }
  }

  assert.deepEqual(
    brakuje,
    [],
    "migracja dodaje kolumne, ktorej nie ma w schema.sql",
  );
});

test("schema.sql nie trzyma licznika AUTO_INCREMENT", () => {
  // Licznik wierszy to STAN, nie schemat: dezaktualizuje sie przy kazdym
  // zapisie. Gdy plik go niosl, klamal w 39 tabelach na 46 - a wtedy diff
  // tego pliku przestaje cokolwiek znaczyc i nikt go nie czyta. Atrybut
  // kolumny (`id` int NOT NULL AUTO_INCREMENT) zostaje, bo to juz schemat.
  const opcje = schema.match(/ AUTO_INCREMENT=\d+/g) || [];

  assert.deepEqual(
    opcje,
    [],
    "wrocil licznik wierszy w opcjach tabeli - zdejmij go przy odswiezaniu",
  );
  assert.ok(
    schema.includes("NOT NULL AUTO_INCREMENT"),
    "zniknal atrybut kolumny AUTO_INCREMENT - to juz schemat, ma zostac",
  );
});

test("sekcja tabeli z migracji mowi, ktora migracja ja stworzyla", () => {
  // Konwencja pliku: tabela dopisana po migracji trafia na koniec, a jej
  // sekcja niesie odnosnik do migracji - dzieki temu z samego schema.sql
  // widac, skad sie wziela.
  //
  // Zapis NIE jest jednolity i test tego nie prostuje: sessions, site_visits,
  // team_logos i match_boosters maja sciezke w naglowku
  // ("-- sessions (migrations/0001_...)"), a match_result_proposals ma to w
  // prozie, slownie ("(migracja 0002)"). Obie formy mowia to samo, wiec test
  // pilnuje TRESCI, nie pisowni - zawezanie go zmuszaloby do przepisywania
  // dzialajacej dokumentacji pod wzorzec.
  const zMigracji = [
    "sessions",
    "match_result_proposals",
    "site_visits",
    "team_logos",
    "match_boosters",
  ];

  for (const tabela of zMigracji) {
    const doCreate = schema.indexOf("CREATE TABLE `" + tabela + "`");
    assert.notEqual(doCreate, -1, `brak tabeli ${tabela} w schema.sql`);

    // Sekcja to: separator, naglowek, ewentualna proza, separator. Trzeba
    // wiec cofnac sie o DWA separatory, nie o jeden - inaczej okno obejmuje
    // sam separator tuz nad CREATE TABLE i naglowek zostaje poza nim.
    const KRESKA = "-- " + "=".repeat(10);
    const przed = schema.slice(0, doCreate);
    const ostatni = przed.lastIndexOf(KRESKA);
    const wczesniejszy = przed.lastIndexOf(KRESKA, ostatni - 1);
    const sekcja = przed.slice(wczesniejszy === -1 ? ostatni : wczesniejszy);

    assert.match(
      sekcja,
      /migrations\/\d{4}_|migracja \d{4}/,
      `sekcja tabeli ${tabela} nie mowi, z ktorej migracji pochodzi`,
    );
  }
});
