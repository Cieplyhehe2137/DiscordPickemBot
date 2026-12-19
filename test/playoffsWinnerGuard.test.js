// Punkt za zwyciezce playoffow nie moze isc za NIEWYTYPOWANIE.
//
// calculateScores porownywalo zwyciezce WPROST:
//
//   if (p.winner === correct.correct_winner)
//
// Obie strony sa NULL-owalne, wiec gdy oficjalnego zwyciezcy nie ma,
// porownanie NULL === NULL wypada prawdziwe i punkt dostaje kazdy, kto
// zwyciezcy NIE wytypowal. Trzy linie nizej, przy 3. miejscu, dokladnie
// ten sam blad byl juz raz naprawiony - razem z komentarzem, ktory go
// opisuje. Przy zwyciezcy strazanika nie dolozono.
//
// DLACZEGO OFICJALNY ZWYCIEZCA MOZE BYC PUSTY. sprawdzWynik pilnuje przy
// zapisie wyniku TYLKO maksimum:
//
//   if (lista.length > limit)                  <- wynik oficjalny
//   } else if (lista.length !== limit) {       <- typ gracza
//
// Pierwsze to sprawdzWynik, drugie sprawdzTyp. Admin moze wiec zapisac same
// polfinalistki i wrocic po zwyciezce pozniej - panel jest zrobiony wlasnie
// do wpisywania wyniku etapami, a trasa API ma to opisane wprost.
//
// DLACZEGO DZIS NIKT NA TYM NIE ZYSKIWAL. Drugie ogniwo trzymalo: typy
// graczy przechodza przez sprawdzTyp, ktore wymaga DOKLADNIE limitu, wiec
// p.winner nigdy nie jest puste. Zmierzone na produkcji 2026-12-18: 0 z 438
// typow ma puste pole zwyciezcy, przy czterech oficjalnych wynikach, ktore
// wszystkie zwyciezce maja. Usterka byla utajona, nie czynna - ten test
// pilnuje, zeby taka pozostala takze wtedy, gdy zwyciezca kiedys stanie sie
// opcjonalny tak jak 3. miejsce.
//
// Test jedzie na atrapie puli - zadne zapytanie nie trafia do bazy.

const test = require("node:test");
const assert = require("node:assert/strict");

const db = require("../db.js");
const SCORING = require("../rules/scoring.js");

const GUILD_ID = "111";
const EVENT_ID = 42;

/**
 * Atrapa puli ustawiona pod JEDEN turniej playoffow. Wszystko poza
 * playoffami odpowiada pustka, wiec pozostale fazy sie pomijaja.
 */
function utworzPule({ oficjalny, typy }) {
  const zapisane = [];

  const pool = {
    query(sql, params) {
      const tekst = String(sql);

      if (/FROM\s+playoffs_results/i.test(tekst)) {
        return Promise.resolve([[oficjalny], []]);
      }

      if (/FROM\s+playoffs_predictions/i.test(tekst)) {
        return Promise.resolve([typy, []]);
      }

      if (/INSERT\s+INTO\s+playoffs_scores/i.test(tekst)) {
        // params[0] to tablica wierszy: [guild, event, user, nick, punkty]
        for (const w of params[0]) zapisane.push({ user: w[2], punkty: w[4] });
        return Promise.resolve([{ affectedRows: params[0].length }, []]);
      }

      return Promise.resolve([[], []]);
    },
    getConnection() {
      return Promise.resolve({
        query: pool.query,
        release() {},
        beginTransaction: () => Promise.resolve(),
        commit: () => Promise.resolve(),
        rollback: () => Promise.resolve(),
      });
    },
  };

  return { pool, zapisane };
}

async function policz(ustawienie) {
  const { pool, zapisane } = utworzPule(ustawienie);
  const oryginalny = db.getPoolForGuild;

  db.getPoolForGuild = () => pool;

  try {
    const calculateScores = require("../handlers/matches/calculateScores.js");
    await calculateScores(GUILD_ID, EVENT_ID);
  } finally {
    db.getPoolForGuild = oryginalny;
  }

  return zapisane;
}

const PELNY_WYNIK = {
  correct_semifinalists: "A, B, C, D",
  correct_finalists: "A, B",
  correct_winner: "A",
  correct_third_place_winner: "C",
};

/** Typ bez niczego trafionego - zeby w punktach zostal sam zwyciezca. */
const pustyTyp = (user_id, nadpisz = {}) => ({
  user_id,
  displayname: user_id,
  semifinalists: null,
  finalists: null,
  winner: null,
  third_place_winner: null,
  ...nadpisz,
});

test("brak oficjalnego zwyciezcy nie daje punktu nikomu", async () => {
  // SEDNO. Oficjalnego zwyciezcy nie ma, typ gracza tez pusty. Bez
  // straznika NULL === NULL wypada prawdziwe i ten gracz dostaje
  // SCORING.PLAYOFFS.WINNER za nic.
  const zapisane = await policz({
    oficjalny: { ...PELNY_WYNIK, correct_winner: null },
    typy: [pustyTyp("gracz-bez-typu")],
  });

  assert.equal(zapisane.length, 1);
  assert.equal(
    zapisane[0].punkty,
    0,
    `punkt za zwyciezce poszedl za NIEWYTYPOWANIE (${SCORING.PLAYOFFS.WINNER} pkt)`,
  );
});

test("pusty napis zamiast NULL-a tez nie daje punktu", async () => {
  // W bazie lezaly dotad obie postaci braku, zaleznie od tego, ktora
  // sciezka zapisywala wynik: bot wstawial pusty napis, API NULL-a.
  const zapisane = await policz({
    oficjalny: { ...PELNY_WYNIK, correct_winner: "" },
    typy: [pustyTyp("gracz", { winner: "" })],
  });

  assert.equal(zapisane[0].punkty, 0, "pusty napis przeszedl jako trafienie");
});

test("trafiony zwyciezca nadal daje swoje punkty", async () => {
  // Strazanik nie moze zabrac punktu tym, ktorzy trafili - to jest cala
  // reszta turnieju.
  const zapisane = await policz({
    oficjalny: PELNY_WYNIK,
    typy: [pustyTyp("trafil", { winner: "A" })],
  });

  assert.equal(
    zapisane[0].punkty,
    SCORING.PLAYOFFS.WINNER,
    "trafiony zwyciezca przestal byc punktowany",
  );
});

test("nietrafiony zwyciezca nadal nie daje punktow", async () => {
  const zapisane = await policz({
    oficjalny: PELNY_WYNIK,
    typy: [pustyTyp("pudlo", { winner: "B" })],
  });

  assert.equal(zapisane[0].punkty, 0);
});

test("brak oficjalnego zwyciezcy nie rusza pozostalych pozycji", async () => {
  // Turniej wpisywany etapami: polfinalisci juz sa, zwyciezcy jeszcze nie.
  // Punkty za polfinalistow i finalistow maja sie naliczyc normalnie.
  const zapisane = await policz({
    oficjalny: { ...PELNY_WYNIK, correct_winner: null },
    typy: [
      pustyTyp("etapowy", {
        semifinalists: "A, B, C, D",
        finalists: "A, B",
        winner: null,
      }),
    ],
  });

  const oczekiwane =
    4 * SCORING.PLAYOFFS.SEMIFINALIST + 2 * SCORING.PLAYOFFS.FINALIST;

  assert.equal(
    zapisane[0].punkty,
    oczekiwane,
    "strazanik zjadl punkty za polfinalistow albo finalistow",
  );
});

test("kazdy gracz liczony osobno, gdy zwyciezcy brak", async () => {
  // Gdyby straznik byl postawiony na zlym poziomie (np. przerywal cala
  // petle), reszta graczy wypadlaby z tabeli.
  const zapisane = await policz({
    oficjalny: { ...PELNY_WYNIK, correct_winner: null },
    typy: [
      pustyTyp("a"),
      pustyTyp("b", { finalists: "A, B" }),
      pustyTyp("c"),
    ],
  });

  assert.equal(zapisane.length, 3, "ktorys gracz wypadl z punktacji");
  assert.deepEqual(
    zapisane.map((w) => w.punkty),
    [0, 2 * SCORING.PLAYOFFS.FINALIST, 0],
  );
});

test("straznik stoi przy OBU porownaniach, nie tylko przy 3. miejscu", () => {
  // Straznik przy 3. miejscu byl od dawna, przy zwyciezcy go nie bylo -
  // mimo ze komentarz obok opisywal dokladnie ten sam blad. Ten test
  // pilnuje, zeby nie zniknal zaden z nich.
  const fs = require("node:fs");
  const path = require("node:path");

  const kod = fs
    .readFileSync(
      path.join(__dirname, "..", "handlers", "matches", "calculateScores.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(
    kod,
    /correct\.correct_winner &&\s*p\.winner === correct\.correct_winner/,
    "zniknal straznik przy zwyciezcy",
  );
  assert.match(
    kod,
    /correct\.correct_third_place_winner &&/,
    "zniknal straznik przy 3. miejscu",
  );
});

test("MVP nie potrzebuje straznika, bo baza go wyrecza", () => {
  // Numer kandydata porownuje sie przez Number(), a Number(null) to 0,
  // wiec dwa NULL-e tez wypadlyby rowne. Tutaj jednak OBIE kolumny sa
  // zadeklarowane jako NOT NULL - sprawdzone w schema.sql - wiec pusta
  // wartosc nie ma jak tam trafic. Gdyby ktos kiedys ja odnullowal, ten
  // test o tym powie, zamiast cicho rozdac SCORING.MVP.CORRECT.
  const fs = require("node:fs");
  const path = require("node:path");

  const schema = fs
    .readFileSync(path.join(__dirname, "..", "schema.sql"), "utf8")
    .replace(/\r\n/g, "\n");

  for (const tabela of ["mvp_results", "mvp_predictions"]) {
    const od = schema.indexOf("CREATE TABLE `" + tabela + "`");
    assert.notEqual(od, -1, `${tabela} zniknela ze schematu`);

    const blok = schema.slice(od, schema.indexOf(";", od));
    assert.match(
      blok,
      /`candidate_id` int NOT NULL/,
      `${tabela}.candidate_id przestal byc NOT NULL - porownanie przez ` +
        `Number() zaczyna zrownywac dwa braki`,
    );
  }
});
