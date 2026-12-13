// Wspolny potok statystyk gracza (utils/playerEventStats.js).
//
// Liczy to, co pokazuja DWA ekrany: przycisk "Moje statystyki" na Discordzie
// i strona /api/public/events/:slug/my-stats. Wczesniej kazdy z nich mial
// wlasna kopie tych samych dziesieciu zapytan.
//
// CZEGO PILNUJE TEN PLIK. Nie wzorow - te maja swoje testy
// w playerStats.test.js. Tutaj chodzi o KONTRAKT potoku:
//
//   1. brak typow ucina reszte - zadne z pozostalych nnapytan nie leci
//      do bazy, bo oba ekrany i tak pokazuja wtedy komunikat;
//   2. BO1 dostaje swoja mape doliczona, bo wynik serii JEST wynikiem mapy;
//   3. ale tylko wtedy, gdy ten wynik w ogole jest zapisany;
//   4. mapy bez zapisanego wyniku odpadaja, takze te prosto z bazy.
//
// Punkty 2-4 to jedna regula widziana z czterech stron: do statystyk map
// wchodzi mapa, ktora NAPRAWDE sie odbyla.

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadPlayerEventStats } = require("../utils/playerEventStats");

const WEJSCIE = { guildId: "G1", eventId: 7, userId: "123" };

// Atrapa puli: oddaje przygotowane wiersze i zapisuje, o co ja pytano.
function pula({ typow = 1, mecze = [], mapy = [] } = {}) {
  const zapytania = [];

  return {
    zapytania,

    async query(sql, params = []) {
      zapytania.push(sql.replace(/\s+/g, " ").trim());

      if (sql.includes("COUNT(*) AS total")) return [[{ total: typow }]];

      if (sql.includes("FROM match_map_predictions")) return [mapy];

      if (sql.includes("FROM leaderboard")) return [[]];

      if (sql.includes("AS punkty")) return [[{ punkty: 0 }]];

      if (sql.includes("source = 'series'")) {
        return [[{ series_points: 0, map_points: 0, total_points: 0 }]];
      }

      if (sql.includes("FROM match_predictions mp")) {
        // Typy spolecznosci (dwa parametry) kontra typy gracza (trzy).
        return [params.length === 2 ? [] : mecze];
      }

      return [[]];
    },
  };
}

function mecz({ id = 1, bo = 3, typ = [2, 1], wynik = [2, 1], exact = null }) {
  return {
    match_id: id,
    match_no: id,
    team_a: "NAVI",
    team_b: "G2",
    best_of: bo,
    pred_a: typ[0],
    pred_b: typ[1],
    pred_exact_a: exact ? exact[0][0] : null,
    pred_exact_b: exact ? exact[0][1] : null,
    res_a: wynik ? wynik[0] : null,
    res_b: wynik ? wynik[1] : null,
    exact_a: exact ? exact[1][0] : null,
    exact_b: exact ? exact[1][1] : null,
    finished_at: "2026-01-01 12:00:00",
  };
}

test("brak typow ucina potok i nie pyta bazy o nic wiecej", async () => {
  const p = pula({ typow: 0 });

  const wynik = await loadPlayerEventStats(p, WEJSCIE);

  assert.equal(wynik.hasData, false);
  assert.equal(wynik.totalPredictions, 0);

  assert.equal(
    p.zapytania.length,
    1,
    "po stwierdzeniu braku typow poleciało wiecej zapytan: " +
      p.zapytania.length,
  );
});

test("BO1 dostaje mape doliczona z wyniku serii", async () => {
  // Seria "na jedna mape" nie ma wiersza w tabeli map, bo wynik serii JEST
  // wynikiem mapy. Bez doliczania gracz typujacy same BO1 widzialby zero map.
  const p = pula({
    mecze: [mecz({ id: 1, bo: 1, typ: [1, 0], exact: [[13, 7], [13, 7]] })],
    mapy: [],
  });

  const wynik = await loadPlayerEventStats(p, WEJSCIE);

  assert.equal(wynik.settledMaps, 1);
  assert.equal(wynik.exactMaps, 1, "doliczona mapa powinna byc trafiona co do rund");
});

test("BO1 bez zapisanego wyniku nie dokłada mapy", async () => {
  const p = pula({
    mecze: [mecz({ id: 1, bo: 1, typ: [1, 0], exact: null })],
    mapy: [],
  });

  const wynik = await loadPlayerEventStats(p, WEJSCIE);

  assert.equal(wynik.settledMaps, 0);
});

test("mapa bez zapisanego wyniku odpada juz przy zrodle", async () => {
  // Trzecia mapa BO3 zakonczonego 2:0 ma wiersz w match_map_results,
  // ale z pustymi exact_a i exact_b - nikt jej nie zagral.
  const p = pula({
    mecze: [mecz({ id: 1, bo: 3 })],
    mapy: [
      { match_id: 1, map_no: 1, pred_exact_a: 13, pred_exact_b: 7, exact_a: 13, exact_b: 7 },
      { match_id: 1, map_no: 2, pred_exact_a: 13, pred_exact_b: 9, exact_a: 11, exact_b: 13 },
      { match_id: 1, map_no: 3, pred_exact_a: 13, pred_exact_b: 8, exact_a: null, exact_b: null },
    ],
  });

  const wynik = await loadPlayerEventStats(p, WEJSCIE);

  assert.equal(wynik.settledMaps, 2, "niezagrana mapa weszla do mianownika");
  assert.equal(wynik.mapAccuracy.total, 2);
});

test("potok pyta baze raz o kazda rzecz, bez powtorek", async () => {
  // Obie kopie tego potoku pytaly o klasyfikacje raz; po scaleniu latwo
  // o przypadkowe drugie zapytanie przy dokladaniu pola do wyniku.
  const p = pula({ mecze: [mecz({ id: 1 })] });

  await loadPlayerEventStats(p, WEJSCIE);

  const ileRazy = (fragment) =>
    p.zapytania.filter((s) => s.includes(fragment)).length;

  assert.equal(ileRazy("FROM leaderboard"), 1);
  assert.equal(ileRazy("FROM match_map_predictions"), 1);
  assert.equal(ileRazy("COUNT(*) AS total"), 1);
});

test("wynik zawiera surowe wiersze, z ktorych ekrany skladaja swoje", async () => {
  // Bot rozbija punkty na meczowe i fazowe, strona podaje percentyl -
  // jedno i drugie liczy sie z `klasyfikacja`, a forma z `settledRows`.
  const p = pula({ mecze: [mecz({ id: 1 })] });

  const wynik = await loadPlayerEventStats(p, WEJSCIE);

  assert.ok(Array.isArray(wynik.settledRows));
  assert.ok(Array.isArray(wynik.mapRows));
  assert.ok(Array.isArray(wynik.communityRows));
  assert.ok(Array.isArray(wynik.klasyfikacja));
});
