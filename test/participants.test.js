// Licznik uczestnikow turnieju - czy obejmuje KAZDA tabele typow.
//
// SKAD SIE TO WZIELO. countParticipants() sumowalo piec tabel typow
// i pomijalo szosta, mvp_predictions, choc naglowek strony turnieju
// opisuje te liczbe jako "Uczestnicy" - czyli wszystkich, ktorzy oddali
// jakikolwiek typ. Zmierzone na produkcji 2026-11-28: ESL Pro League
// Season 24 pokazywal 55 zamiast 57, bo dwie osoby wytypowaly wylacznie
// MVP. Tabela istniala od dawna; nikt po prostu nie dopisal jej do UNION-a.
//
// Ten blad nie ma zadnego objawu poza zla liczba: zapytanie jest poprawne,
// zwraca wynik, tylko za maly. Nastepna tabela typow dopisana do schematu
// zniknie tak samo - stad ten test.
//
// Testy nie dotykaja bazy. Podstawiaja pule, ktora zapamietuje SQL
// i oddaje pusty wynik: sprawdzane jest to, O CO pytamy, a nie co wroci.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const MODUL = pathToFileURL(
  path.join(__dirname, "..", "server", "lib", "participants.js"),
).href;

/** Pula, ktora niczego nie pyta - tylko zapisuje, o co ja poproszono. */
function atrapaPuli() {
  const zapytania = [];

  return {
    zapytania,
    async query(sql, params) {
      zapytania.push({ sql, params });

      // Ksztalt odpowiedzi [wiersze, pola]; pierwszy wiersz pusty obiekt,
      // zeby destrukturyzacja [[row]] w module nie wywalila sie.
      return [[{}], []];
    },
  };
}

/* ===============================
   LICZNIK UCZESTNIKOW
   =============================== */

// Kazda tabela, w ktorej gracz zostawia typ. Dopisanie nowej do schematu
// bez dopisania jej tutaj ORAZ w module ma skonczyc sie czerwonym testem.
const TABELE_TYPOW = [
  "match_predictions",
  "swiss_predictions",
  "playoffs_predictions",
  "playin_predictions",
  "doubleelim_predictions",
  "mvp_predictions",
];

test("licznik uczestnikow pyta o kazda tabele typow", async () => {
  const { createParticipantQueries } = await import(MODUL);

  const pula = atrapaPuli();

  await createParticipantQueries(pula).countParticipants(102);

  assert.equal(pula.zapytania.length, 1, "spodziewam sie jednego zapytania");

  const { sql } = pula.zapytania[0];

  for (const tabela of TABELE_TYPOW) {
    assert.ok(
      new RegExp(`FROM\\s+${tabela}\\b`).test(sql),
      `countParticipants pomija ${tabela} - gracz, ktory wytypowal TYLKO ` +
        "tam, nie policzy sie jako uczestnik",
    );
  }
});

test("liczba parametrow zgadza sie z liczba galezi", async () => {
  // Dopisanie galezi bez dopisania parametru daje blad dopiero przy
  // wywolaniu na zywej bazie, a nie przy czytaniu kodu.
  const { createParticipantQueries } = await import(MODUL);

  const pula = atrapaPuli();

  await createParticipantQueries(pula).countParticipants(102);

  const { sql, params } = pula.zapytania[0];

  const znakow = (sql.match(/\?/g) || []).length;

  assert.equal(
    params.length,
    znakow,
    `zapytanie ma ${znakow} znakow zapytania, a dostaje ${params.length} ` +
      "parametrow",
  );
});

test("wariant { slug } nie dokleja sluga do SQL-a", async () => {
  // Slug ma isc parametrem. Gdyby kiedys wladowal sie do tekstu zapytania,
  // adres turnieju stalby sie wejsciem do SQL-a.
  const { createParticipantQueries } = await import(MODUL);

  const pula = atrapaPuli();

  await createParticipantQueries(pula).countParticipants({
    slug: "pgl-major-singapore-2026",
  });

  const { sql, params } = pula.zapytania[0];

  assert.ok(
    !sql.includes("pgl-major-singapore-2026"),
    "slug trafil do tekstu zapytania zamiast do parametrow",
  );

  assert.ok(
    params.every((p) => p === "pgl-major-singapore-2026"),
    "parametry nie sa slugiem",
  );

  assert.equal(
    (sql.match(/\?/g) || []).length,
    params.length,
    "znaki zapytania nie zgadzaja sie z parametrami w wariancie { slug }",
  );
});

/* ===============================
   SZUKANIE NAZWY GRACZA
   =============================== */

test("nazwa gracza szukana jest tez w tabelach MVP", async () => {
  // mvp_scores wchodzi do klasyfikacji (server/lib/leaderboardData.js),
  // wiec typujacy wylacznie MVP moze stanac w rankingu. Bez tych galezi
  // pokazalby sie surowym identyfikatorem Discorda.
  const { createParticipantQueries } = await import(MODUL);

  const pula = atrapaPuli();

  await createParticipantQueries(pula).findNameFromPicks(102, "123");

  const { sql } = pula.zapytania[0];

  for (const tabela of ["mvp_scores", "mvp_predictions"]) {
    assert.ok(
      sql.includes(tabela),
      `findNameFromPicks nie zaglada do ${tabela}`,
    );
  }
});

test("kazda tabela pytana jest o kolumne, ktora naprawde ma", async () => {
  // Sprawdzone w information_schema na produkcji 2026-11-28:
  //   mvp_predictions ma TYLKO username
  //   mvp_scores      ma TYLKO displayname
  // Jednolity COALESCE(displayname, username) wywala na obu bledem
  // o nieznanej kolumnie - czyli cale szukanie nazwy przestaje dzialac,
  // nie tylko dla MVP.
  const { createParticipantQueries } = await import(MODUL);

  const pula = atrapaPuli();

  await createParticipantQueries(pula).findNameFromPicks(102, "123");

  const { sql } = pula.zapytania[0];

  // Galaz to fragment od nazwy tabeli do konca jej podzapytania.
  const galaz = (tabela) => {
    const i = sql.indexOf(tabela);

    assert.ok(i > -1, `brak galezi dla ${tabela}`);

    // Wyrazenie nazwy stoi PRZED nazwa tabeli, w SELECT CAST(...).
    const poczatek = sql.lastIndexOf("(SELECT", i);

    return sql.slice(poczatek, i);
  };

  assert.ok(
    !galaz("mvp_predictions").includes("displayname"),
    "mvp_predictions nie ma kolumny displayname",
  );

  assert.ok(
    !galaz("mvp_scores").includes("username"),
    "mvp_scores nie ma kolumny username",
  );

  // Kontrola odwrotna: tabele faz maja obie kolumny i maja z nich korzystac.
  assert.ok(
    galaz("swiss_predictions").includes("COALESCE(displayname, username)"),
    "tabele faz straciły COALESCE - nick z typu przestanie byc zapasem",
  );
});
