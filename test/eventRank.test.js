// Miejsce gracza w turnieju: JEDNA regula po obu stronach.
//
// SKAD SIE TO WZIELO. Tabela turnieju ustawia sie w JS (server/lib/tieBreak.js),
// a profil gracza, kariera, klasyfikacja wszech czasow i podsumowanie serwera
// licza miejsce w SQL. Te dwie strony rozstrzygaly remis INACZEJ: tabela
// drabina (zarobione trafienia, exacty, skutecznosc), SQL po `user_id`.
// Zmierzone na produkcji - w Kolonii 388 z 523 graczy widzialo na profilu
// inne miejsce niz w tabeli, roznica do 36 miejsc.
//
// CZYM TO MOZE SIE ZEPSUC, a czego nie widac na ekranie:
//
//   `user_id` wraca do ORDER BY -> RANK() zachowuje sie jak ROW_NUMBER
//       i rozjazd wraca w calosci, chociaz w kodzie stoi RANK,
//   ktorys z pieciu ekranow znow pisze sobie wlasne okno -> jedna kopia
//       zyje wlasnym zyciem i nikt tego nie zauwaza,
//   numer miejsca znow rosnie wewnatrz remisu -> SQL i JS rozchodza sie,
//       mimo ze oba wygladaja na poprawne,
//   kolejne miejsce po remisie NIE przeskakuje -> numery przestaja znaczyc
//       to, co znacza w kazdej tabeli wynikow.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const MODUL = "../server/lib/tieBreak.js";
const FRAGMENT = "../server/lib/eventRankSql.js";

/** Ekrany, ktore licza miejsce w SQL. */
const EKRANY = [
  ["server", "lib", "playerProfileQueries.js"],
  ["server", "routes", "allTime.js"],
  ["server", "routes", "playerCareer.js"],
  ["server", "routes", "publicOverview.js"],
];

function kod(...sciezka) {
  return fs
    .readFileSync(path.join(KORZEN, ...sciezka), "utf8")
    .replace(/\r\n/g, "\n");
}

/** Tresc bez komentarzy - naglowki cytuja stare wersje regul. */
function kodBezKomentarzy(...sciezka) {
  return kod(...sciezka)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

function gracz(user_id, total_points) {
  return {
    user_id,
    total_points,
    earned_hits: 0,
    exact_maps: 0,
    correct_winners: 0,
    correct_maps: 0,
    total_predictions: 0,
  };
}

/* ============================================================
   FRAGMENT SQL
   ============================================================ */

test("miejsce liczy RANK(), a nie ROW_NUMBER", async () => {
  const { rankedLeaderboardSql } = await import(FRAGMENT);
  const sql = rankedLeaderboardSql();

  assert.match(sql, /RANK\(\) OVER \(/);
  assert.doesNotMatch(
    sql,
    /ROW_NUMBER/,
    "ROW_NUMBER numeruje wiersze, a nie miejsca - remis dostalby dwa numery",
  );
  assert.match(sql, /PARTITION BY event_id/);
  assert.match(sql, /COUNT\(\*\) OVER \(PARTITION BY event_id\)/);
});

test("sortowanie idzie TYLKO po punktach", async () => {
  const { rankedLeaderboardSql } = await import(FRAGMENT);

  // To jest cala sztuczka tej zmiany i najlatwiejsza rzecz do cofniecia
  // przez przypadek: RANK() nadaje wspolny numer wierszom, ktorych ORDER BY
  // nie rozroznia. Z `user_id` w sortowaniu kazdy wiersz jest rozroznialny,
  // wiec RANK() daje dokladnie to samo, co ROW_NUMBER - i rozjazd wraca,
  // chociaz w kodzie stoi juz RANK.
  // Od "RANK() OVER (" do konca tego okna, czyli do nawiasu zamykajacego
  // przed "AS rank_position" - samo [\s\S]*? zatrzymaloby sie na pierwszym
  // nawiasie, a ten stoi w srodku COALESCE(total_points, 0).
  const okno = rankedLeaderboardSql().match(
    /RANK\(\) OVER \(([\s\S]*?)\)\s*AS rank_position/,
  )[1];

  assert.match(okno, /ORDER BY COALESCE\(total_points, 0\) DESC/);
  assert.doesNotMatch(
    okno,
    /user_id/,
    "user_id w ORDER BY zamienia RANK() z powrotem w ROW_NUMBER",
  );
});

test("filtr po turnieju wchodzi do srodka, a stawka liczy sie po nim", async () => {
  const { rankedLeaderboardSql } = await import(FRAGMENT);

  const sql = rankedLeaderboardSql({
    where: "WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)",
  });

  assert.match(sql, /FROM leaderboard\s+WHERE event_id = \(SELECT id FROM events/);

  // Stawka ("TOP x%") musi liczyc sie z tego samego rankingu, co miejsce.
  assert.ok(
    sql.indexOf("COUNT(*) OVER") < sql.indexOf("FROM leaderboard"),
    "stawka liczy sie w tym samym oknie, co miejsce",
  );
});

/* ============================================================
   JEDNA KOPIA
   ============================================================ */

test("zadne z pieciu miejsc nie pisze sobie wlasnego okna", () => {
  for (const ekran of EKRANY) {
    const tresc = kodBezKomentarzy(...ekran);

    assert.match(
      tresc,
      /rankedLeaderboardSql\(/,
      ekran.join("/") + " nie uzywa wspolnego fragmentu",
    );

    assert.doesNotMatch(
      tresc,
      /ROW_NUMBER\(\) OVER|RANK\(\) OVER/,
      ekran.join("/") + " ma z powrotem wlasne okno zamiast wspolnego",
    );
  }
});

/* ============================================================
   TA SAMA REGULA W JS
   ============================================================ */

test("rowne punkty dostaja rowne miejsce", async () => {
  const { rankPlayers } = await import(MODUL);

  const tabela = rankPlayers({
    players: [
      gracz("a", 100),
      gracz("b", 80),
      gracz("c", 80),
      gracz("d", 80),
      gracz("e", 10),
    ],
    explain: false,
  });

  assert.deepEqual(
    tabela.map((w) => w.rank),
    [1, 2, 2, 2, 5],
    "trzy osoby na drugim miejscu, a kolejne jest PIATE",
  );
});

test("wspolny numer dziala takze bez wyjasniania remisu", async () => {
  const { rankPlayers } = await import(MODUL);

  // Stare turnieje nie dostaja podpisu (`explain: false`), ale numer
  // miejsca musi byc ten sam - to on idzie na profil gracza.
  const zPodpisem = rankPlayers({
    players: [gracz("a", 50), gracz("b", 50), gracz("c", 1)],
    explain: true,
  });

  const bezPodpisu = rankPlayers({
    players: [gracz("a", 50), gracz("b", 50), gracz("c", 1)],
    explain: false,
  });

  assert.deepEqual(
    zPodpisem.map((w) => w.rank),
    bezPodpisu.map((w) => w.rank),
  );
  assert.deepEqual(
    bezPodpisu.map((w) => w.rank),
    [1, 1, 3],
  );
});

test("JS i SQL nadaja te same numery na tych samych punktach", async () => {
  const { rankPlayers } = await import(MODUL);

  /*
   * Odpowiednik RANK() OVER (ORDER BY total_points DESC) w JS, napisany
   * wprost z definicji: miejsce wiersza to liczba graczy z WIEKSZA liczba
   * punktow, plus jeden. Nie uzywa niczego z tieBreak.js, wiec zgodnosc
   * tych dwoch list nie jest tautologia.
   */
  function miejscaJakSql(punkty) {
    return punkty.map((p) => punkty.filter((inny) => inny > p).length + 1);
  }

  // Ukladanki, w ktorych remisy stoja w roznych miejscach tabeli.
  const przypadki = [
    [10, 9, 8, 7],
    [10, 10, 10],
    [5, 5, 3, 3, 1],
    [0, 0, 0, 0],
    [100, 50, 50, 50, 50, 1],
    [7],
  ];

  for (const punkty of przypadki) {
    const tabela = rankPlayers({
      players: punkty.map((p, i) => gracz("gracz-" + i, p)),
      explain: false,
    });

    assert.deepEqual(
      tabela.map((w) => w.rank),
      miejscaJakSql([...punkty].sort((a, b) => b - a)),
      "rozjazd na ukladzie " + JSON.stringify(punkty),
    );
  }
});

test("drabina nadal ustala KOLEJNOSC wewnatrz remisu", async () => {
  const { rankPlayers } = await import(MODUL);

  // Wspolny numer nie znaczy, ze drabina przestala cokolwiek robic:
  // nadal decyduje, kto stoi wyzej na liscie i czym go wyprzedzil.
  const tabela = rankPlayers({
    players: [
      { ...gracz("slabszy", 80), earned_hits: 1 },
      { ...gracz("mocniejszy", 80), earned_hits: 9 },
    ],
  });

  assert.deepEqual(
    tabela.map((w) => w.user_id),
    ["mocniejszy", "slabszy"],
    "wyzej stoi ten z zarobionymi trafieniami",
  );

  assert.deepEqual(
    tabela.map((w) => w.rank),
    [1, 1],
    "ale numer maja ten sam",
  );

  assert.equal(tabela[0].tie_break.step, "earned_hits");
});
