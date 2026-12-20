// Migracja 0017 kontra schema.sql.
//
// CO TU SIE SPRAWDZA. Migracja 0017 dogania siedem zmian zrobionych kiedys
// recznie na produkcji. Jej jedyne zadanie to doprowadzic SWIEZA baze do
// tego samego stanu, co produkcyjna - a stan produkcyjny opisuje schema.sql.
// Jesli definicje w migracji rozjada sie z definicjami w zrzucie, baza
// odtworzona z migracji bedzie sie rozniela od produkcji i NIKT tego nie
// zauwazy, bo produkcja ma juz swoje i migracja niczego tam nie zmienia.
//
// Tego nie da sie sprawdzic inaczej niz porownaniem tekstu: zeby wykonac
// migracje na czystej bazie, trzeba by serwera MySQL, ktorego testy nie
// maja (i miec nie powinny - testy nie chodza do sieci).
//
// Walidacja wobec zywej produkcji zrobiona osobno, recznie, 2026-12-20:
// wszystkie cztery warunki daja "nic do zrobienia", a kazda instrukcja
// ALTER przechodzi PREPARE na serwerze 8.0.46. Tego test NIE powtarza.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const PLIK = "0017_dogonienie_recznych_zmian.sql";

const migracja = fs
  .readFileSync(path.join(KORZEN, "migrations", PLIK), "utf8")
  .replace(/\r\n/g, "\n");

const schema = fs
  .readFileSync(path.join(KORZEN, "schema.sql"), "utf8")
  .replace(/\r\n/g, "\n");

/** Tresc migracji bez komentarzy - proza nie ma udawac SQL-a. */
const sql = migracja
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n");

/** Literaly ALTER wyciagniete z IF(...), z odkreconym podwojnym apostrofem. */
function alteryZMigracji() {
  return [...sql.matchAll(/'(ALTER TABLE[\s\S]*?)',\s*\n\s*'DO 0'/g)].map((m) =>
    m[1].replace(/''/g, "'"),
  );
}

/** Blok CREATE TABLE danej tabeli ze zrzutu. */
function blok(tabela) {
  const od = schema.indexOf("CREATE TABLE `" + tabela + "`");
  if (od === -1) return null;
  return schema.slice(od, schema.indexOf(";", od));
}

/** Linia definicji kolumny ze zrzutu, bez przecinka na koncu. */
function definicjaZeZrzutu(tabela, kolumna) {
  const b = blok(tabela);
  if (b === null) return null;

  const m = b.match(new RegExp("^\\s*`" + kolumna + "`\\s+(.*?),?\\s*$", "m"));
  return m ? m[1] : null;
}

/** Porownanie DDL: bialy znak nie ma znaczenia, wielkosc typu ma. */
const rowne = (x, y) =>
  x.replace(/\s+/g, " ").trim() === y.replace(/\s+/g, " ").trim();

// --- 1. Kazda instrukcja jest pod warunkiem --------------------------------

test("kazdy krok migracji 0017 jest osloniety warunkiem", () => {
  // Gdyby ktos "uproscil" te migracje do golego ALTER TABLE, przestalaby sie
  // wykonywac na produkcji (Duplicate column name) - a to jest jedyna
  // migracja w repo, ktora Z ZALOZENIA wchodzi na baze mogaca juz miec
  // wszystko. Warunek nie jest tu ozdoba.
  const altery = alteryZMigracji();
  const warunki = [...sql.matchAll(/SET @trzeba = \(/g)];
  const prepare = [...sql.matchAll(/PREPARE krok FROM @sql;/g)];
  const dealokacje = [...sql.matchAll(/DEALLOCATE PREPARE krok;/g)];

  assert.equal(altery.length, 4, "migracja ma miec cztery kroki");
  assert.equal(warunki.length, 4, "kazdy krok ma miec swoj warunek");
  assert.equal(prepare.length, 4);
  assert.equal(
    dealokacje.length,
    4,
    "kazdy PREPARE ma byc zwolniony, inaczej zostaje w sesji",
  );

  // Pusta galaz musi byc czyms, co MySQL potrafi PREPARE. Sprawdzone na
  // produkcji: DO 0 potrafi.
  assert.equal((sql.match(/'DO 0'/g) || []).length, 4);
});

test("migracja nie uzywa skladni, ktorej MySQL 8.0 nie zna", () => {
  // ADD COLUMN IF NOT EXISTS to MariaDB. Na MySQL 8.0 migracja z taka
  // skladnia nie wykona sie w ogole - stad w ogole caly ten PREPARE.
  assert.doesNotMatch(
    sql,
    /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS/i,
    "ADD COLUMN IF NOT EXISTS nie istnieje w MySQL 8.0",
  );
  assert.doesNotMatch(
    sql,
    /DROP\s+COLUMN\s+IF\s+EXISTS/i,
    "DROP COLUMN IF EXISTS nie istnieje w MySQL 8.0",
  );
  // DELIMITER to polecenie klienta, nie serwera: z nim plik przestaje sie
  // wklejac bez zmian do dowolnego narzedzia.
  assert.doesNotMatch(sql, /^\s*DELIMITER/im);
});

// --- 2. Definicje zgadzaja sie ze zrzutem ----------------------------------

test("kolumny dodawane przez 0017 maja definicje identyczna ze schema.sql", () => {
  const oczekiwane = [
    ["matches", "lock_override"],
    ["events", "auto_start_at"],
    ["events", "auto_start_phase"],
    ["events", "auto_start_channel_id"],
    ["events", "auto_started_at"],
  ];

  const wszystko = alteryZMigracji().join("\n");

  for (const [tabela, kolumna] of oczekiwane) {
    const wMigracji = wszystko.match(
      new RegExp("ADD COLUMN `" + kolumna + "`\\s+([^,]*?)(?:\\s+AFTER `[^`]+`)?(?:,|$)", "m"),
    );

    assert.ok(
      wMigracji,
      `migracja nie dodaje kolumny ${tabela}.${kolumna}`,
    );

    const wZrzucie = definicjaZeZrzutu(tabela, kolumna);
    assert.ok(wZrzucie, `schema.sql nie opisuje ${tabela}.${kolumna}`);

    assert.ok(
      rowne(wMigracji[1], wZrzucie),
      `${tabela}.${kolumna}: migracja mowi "${wMigracji[1].trim()}", a schema.sql "${wZrzucie}"`,
    );
  }
});

test("kolumny laduja w tym samym miejscu, co na produkcji", () => {
  // Klauzula AFTER decyduje o KOLEJNOSCI kolumn. Na produkcji nikt jej juz
  // nie zmieni, ale swieza baza dostanie taka, jaka tu napisano - i gdyby
  // sie roznila, `SELECT *` zwracalby kolumny w innym porzadku niz na
  // produkcji, a `SHOW CREATE TABLE` dawalby inny wynik, przez co kazde
  // nastepne porownanie zrzutu z baza odtworzona z migracji klamaloby.
  //
  // Oczekiwany poprzednik nie jest wpisany z palca, tylko odczytany ze
  // schema.sql - dzieki temu test nie wymaga aktualizacji, gdy kolejnosc
  // kolumn kiedys sie zmieni w sposob zamierzony.
  const wszystko = alteryZMigracji().join("\n");

  const dodawane = [
    ["matches", "lock_override"],
    ["events", "auto_start_at"],
    ["events", "auto_start_phase"],
    ["events", "auto_start_channel_id"],
    ["events", "auto_started_at"],
  ];

  for (const [tabela, kolumna] of dodawane) {
    const m = wszystko.match(
      new RegExp("ADD COLUMN `" + kolumna + "`[^,]*?AFTER `([^`]+)`"),
    );

    assert.ok(
      m,
      `kolumna ${tabela}.${kolumna} dodawana bez AFTER - kolejnosc bedzie przypadkowa`,
    );

    // Kolumna, ktora w zrzucie stoi tuz przed nia.
    const kolejnosc = [...blok(tabela).matchAll(/^\s+`([^`]+)`\s/gm)].map(
      (x) => x[1],
    );
    const i = kolejnosc.indexOf(kolumna);
    assert.ok(i > 0, `schema.sql nie zna kolumny ${tabela}.${kolumna}`);

    assert.equal(
      m[1],
      kolejnosc[i - 1],
      `${tabela}.${kolumna}: migracja wstawia ja za "${m[1]}", a w schema.sql stoi za "${kolejnosc[i - 1]}"`,
    );
  }
});

test("indeks idx_events_auto_start zgadza sie ze schema.sql", () => {
  const wMigracji = alteryZMigracji()
    .join("\n")
    .match(/ADD KEY `idx_events_auto_start`\s*\(([^)]*)\)/);
  assert.ok(wMigracji, "migracja nie dodaje indeksu");

  const wZrzucie = blok("events").match(
    /KEY `idx_events_auto_start`\s*\(([^)]*)\)/,
  );
  assert.ok(wZrzucie, "schema.sql nie opisuje indeksu");

  // Kolejnosc kolumn w indeksie jest nosna: zapytanie harmonogramu filtruje
  // po guild_id i auto_started_at, a dopiero potem porzadkuje po czasie.
  assert.equal(
    wMigracji[1].replace(/[\s`]/g, ""),
    wZrzucie[1].replace(/[\s`]/g, ""),
    "indeks ma inne kolumny albo inna ich kolejnosc niz na produkcji",
  );
});

test("picked_by po migracji wyglada tak, jak w schema.sql", () => {
  // Definicja rozciaga sie na DWIE linie (typ i DEFAULT w pierwszej, COMMENT
  // w drugiej), wiec nie wolno kotwiczyc konca na koncu linii - trzeba wziac
  // wszystko do konca literalu ALTER. Pierwsza wersja tego testu gubila
  // przez to caly COMMENT i porownywala obciete definicje.
  const alterMap = alteryZMigracji().find((s) => s.includes("MODIFY COLUMN"));
  assert.ok(alterMap, "migracja nie zmienia picked_by");

  const wMigracji = alterMap.match(/MODIFY COLUMN `picked_by`\s+([\s\S]*)$/);
  assert.ok(wMigracji, "nie udalo sie wyciac definicji picked_by");

  const wZrzucie = definicjaZeZrzutu("match_maps", "picked_by");
  assert.ok(wZrzucie, "schema.sql nie opisuje picked_by");

  assert.ok(
    rowne(wMigracji[1], wZrzucie),
    `picked_by: migracja mowi "${wMigracji[1].trim()}", a schema.sql "${wZrzucie}"`,
  );

  // Sedno zmiany: kolumna ma DOPUSZCZAC NULL. Gdyby ktos przepisal migracje
  // na NOT NULL, powyzsze porownanie dalej by przeszlo, o ile ktos zmienilby
  // tez zrzut - a wtedy rozjazd przenosi sie na produkcje po cichu.
  assert.doesNotMatch(wMigracji[1], /NOT NULL/);
  assert.match(wZrzucie, /DEFAULT NULL/);
});

// --- 3. Powiazanie z reszta repo -------------------------------------------

test("0017 nie dubluje tego, co robia inne migracje", () => {
  // Gdyby ktos kiedys dopisal te kolumny takze w osobnej migracji, obie
  // probowalyby tego samego. Warunki by to zniosly, ale plik przestalby
  // mowic prawde o tym, dlaczego istnieje.
  const inne = fs
    .readdirSync(path.join(KORZEN, "migrations"))
    .filter((f) => f.endsWith(".sql") && f !== PLIK);

  for (const f of inne) {
    const tresc = fs
      .readFileSync(path.join(KORZEN, "migrations", f), "utf8")
      .split("\n")
      .filter((l) => !l.trim().startsWith("--"))
      .join("\n");

    for (const kol of ["lock_override", "auto_start_at", "auto_started_at"]) {
      assert.doesNotMatch(
        tresc,
        new RegExp("ADD COLUMN\\s+`?" + kol + "`?"),
        `${f} dodaje ${kol}, ktore dodaje juz 0017`,
      );
    }
  }
});
