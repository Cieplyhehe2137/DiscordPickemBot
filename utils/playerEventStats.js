// JEDEN POTOK STATYSTYK GRACZA W TURNIEJU
//
// Czyta i liczy wszystko, co o graczu pokazuja dwa ekrany:
//
//   - Discord: handlers/matches/showMyStats.js (przycisk "Moje statystyki")
//   - strona:  server/routes/publicMyStats.js (/api/public/events/:slug/my-stats)
//
// DLACZEGO TO TU LEZY. Oba ekrany mialy wlasna kopie tego samego potoku:
// dziesiec zapytan i okolo dwustu linii skladania wynikow. Szesc zapytan bylo
// identycznych CO DO ZNAKU, a mimo to kopie zdazyly sie rozjechac w liczbach,
// ktore gracz widzi:
//
//   - srednia punktow stawki: bot liczyl ja z `leaderboard` (z punktami
//     fazowymi), strona z samych match_points - na Kolonii 40,47 wobec 35,43;
//   - mapy bez zapisanego wyniku (trzecia mapa BO3 po 2:0) wchodzily do
//     mianownika "na ilu mapach" po obu stronach, bo brakowalo bramki
//     na puste exact_a/exact_b.
//
// Obie usterki byly naprawiane OSOBNO, w dwoch plikach, bo nic nie wymuszalo
// jednej odpowiedzi. Teraz liczy to jedna funkcja i rozjazd wymagalby
// swiadomej zmiany w jednym miejscu.
//
// CZEGO TA FUNKCJA NIE ROBI. Nie formatuje i nie decyduje o prezentacji.
// Zwraca liczby oraz surowe wiersze, a kazdy ekran sklada z nich swoje:
// bot rozbija punkty na meczowe i fazowe i zaokragla "TOP %" w gore, strona
// podaje pozycje i percentyl z ulamkiem. To sa swiadome roznice, opisane
// w obu plikach, i nie naleza do wspolnego potoku.

const {
  isWinnerCorrect,
  isSeriesExact,
  isMapWinnerCorrect,
  isMapExact,
  calculateStreaks,
  calculateRecentForm,
  getBoStats,
  calculateMapAccuracy,
  calculateTeamStats,
  calculateContrarianStats,
  calculateCommunityAnalysis,
  calculateTrendStats,
  calculatePlayerStyle,
} = require("./playerStats");

const LICZBA_TYPOW_SQL = `
        SELECT COUNT(*) AS total
        FROM match_predictions
        WHERE guild_id = ?
          AND event_id = ?
          AND user_id = ?
        `;

const ROZLICZONE_MECZE_SQL = `
        SELECT
          m.id AS match_id,
          m.match_no,
          m.team_a,
          m.team_b,
          m.best_of,

          mp.pred_a,
          mp.pred_b,
          mp.pred_exact_a,
          mp.pred_exact_b,

          mr.res_a,
          mr.res_b,
          mr.exact_a,
          mr.exact_b,
          mr.finished_at

        FROM match_predictions mp

        INNER JOIN matches m
          ON m.id = mp.match_id
         AND m.guild_id = mp.guild_id
         AND m.event_id = mp.event_id

        INNER JOIN match_results mr
          ON mr.match_id = mp.match_id
         AND mr.guild_id = mp.guild_id
         AND mr.event_id = mp.event_id

        WHERE mp.guild_id = ?
          AND mp.event_id = ?
          AND mp.user_id = ?

        ORDER BY
          mr.finished_at ASC,
          m.id ASC
        `;

const TYPY_MAP_SQL = `
        SELECT
          p.match_id,
          p.map_no,
          p.pred_exact_a,
          p.pred_exact_b,
          r.exact_a,
          r.exact_b

        FROM match_map_predictions p

        INNER JOIN match_map_results r
          ON r.guild_id = p.guild_id
         AND r.event_id = p.event_id
         AND r.match_id = p.match_id
         AND r.map_no = p.map_no

        WHERE p.guild_id = ?
          AND p.event_id = ?
          AND p.user_id = ?
        `;

const PUNKTY_GRACZA_SQL = `
        SELECT
          COALESCE(
            SUM(
              CASE
                WHEN source = 'series'
                THEN points
                ELSE 0
              END
            ),
            0
          ) AS series_points,

          COALESCE(
            SUM(
              CASE
                WHEN source = 'map'
                THEN points
                ELSE 0
              END
            ),
            0
          ) AS map_points,

          COALESCE(
            SUM(points),
            0
          ) AS total_points

        FROM match_points

        WHERE guild_id = ?
          AND event_id = ?
          AND user_id = ?
        `;

const PUNKTY_PER_MECZ_SQL = `
        SELECT
          match_id,
          COALESCE(SUM(points), 0) AS total_points
        FROM match_points
        WHERE guild_id = ?
          AND event_id = ?
          AND user_id = ?
        GROUP BY match_id
        `;

const TYPY_SPOLECZNOSCI_SQL = `
        SELECT
          mp.user_id,

          m.id AS match_id,
          m.match_no,
          m.team_a,
          m.team_b,
          m.best_of,

          mp.pred_a,
          mp.pred_b,
          mp.pred_exact_a,
          mp.pred_exact_b,

          mr.res_a,
          mr.res_b,
          mr.exact_a,
          mr.exact_b

        FROM match_predictions mp

        INNER JOIN matches m
          ON m.id = mp.match_id
         AND m.guild_id = mp.guild_id
         AND m.event_id = mp.event_id

        INNER JOIN match_results mr
          ON mr.match_id = mp.match_id
         AND mr.guild_id = mp.guild_id
         AND mr.event_id = mp.event_id

        WHERE mp.guild_id = ?
          AND mp.event_id = ?
        `;

// Klasyfikacja turnieju. Z tabeli `leaderboard`, bo to do NIEJ
// rebuildEventLeaderboard sumuje szesc zrodel: match_points oraz
// swiss_scores, playoffs_scores, playin_scores, doubleelim_scores
// i mvp_scores. Wlasne zapytanie po match_points pomijaloby punkty
// za typy fazowe i stawialoby gracza nizej, niz stoi naprawde.
//
// CAST na utf8mb4_unicode_ci, bo user_id ma w tej bazie rozne kolacje
// w roznych tabelach. Porownujemy juz w JS, wiec cast sluzy jednej,
// przewidywalnej postaci napisu.
//
// guild_id zostaje w warunku, choc jest nadmiarowy: event_id wyznacza
// serwer jednoznacznie (sprawdzone - zaden turniej nie ma wierszy w dwoch
// serwerach, a events.id jest kluczem glownym). Trasa strony pytala bez
// niego, bot z nim; zostawiam wersje WEZSZA, bo ten sam bot obsluguje dwie
// spolecznosci i tansza pomylka to taka, ktora niczego nie dolicza.
const KLASYFIKACJA_SQL = `
        SELECT
          CAST(user_id AS CHAR CHARACTER SET utf8mb4)
            COLLATE utf8mb4_unicode_ci AS user_id,
          COALESCE(total_points, 0) AS total_points
        FROM leaderboard
        WHERE guild_id = ?
          AND event_id = ?
        `;

const PUNKTY_MECZOWE_STAWKI_SQL = `
        SELECT COALESCE(SUM(points), 0) AS punkty
        FROM match_points
        WHERE guild_id = ?
          AND event_id = ?
        `;

const NAJLEPSZY_MECZ_SQL = `
        SELECT
          m.id AS match_id,
          m.match_no,
          m.team_a,
          m.team_b,

          SUM(mp.points) AS points

        FROM match_points mp

        INNER JOIN matches m
          ON m.id = mp.match_id
         AND m.guild_id = mp.guild_id
         AND m.event_id = mp.event_id

        WHERE mp.guild_id = ?
          AND mp.event_id = ?
          AND mp.user_id = ?

        GROUP BY
          m.id,
          m.match_no,
          m.team_a,
          m.team_b

        ORDER BY
          points DESC,
          m.match_no ASC,
          m.id ASC

        LIMIT 1
        `;

// Mapa bez zapisanego wyniku to mapa, ktora sie NIE ODBYLA: trzecia mapa
// BO3 zakonczonego 2:0 dostaje wiersz w match_map_results, ale z pustymi
// exact_a i exact_b. Typ na nia nie moze liczyc sie ani jako trafienie,
// ani - co wazniejsze - do mianownika "na ilu mapach": porownanie wypadaloby
// wobec 0:0, bo Number(null) daje 0.
function maZapisanyWynik(row) {
  return (
    row.pred_exact_a != null &&
    row.pred_exact_b != null &&
    row.exact_a != null &&
    row.exact_b != null
  );
}

// BO1 = JEDNA MAPA. Serie "na jedna mape" nie maja wiersza w tabeli map,
// bo wynik serii JEST wynikiem mapy. Bez tego gracz typujacy same BO1
// widzialby zero map.
function dolozMapyZBo1(mapRows, settledRows) {
  const klucze = new Set(mapRows.map((row) => `${row.match_id}:${row.map_no}`));

  for (const row of settledRows) {
    if (Number(row.best_of) !== 1) {
      continue;
    }

    const klucz = `${row.match_id}:1`;

    if (klucze.has(klucz)) {
      continue;
    }

    if (!maZapisanyWynik(row)) {
      continue;
    }

    mapRows.push({
      match_id: row.match_id,
      map_no: 1,
      pred_exact_a: row.pred_exact_a,
      pred_exact_b: row.pred_exact_b,
      exact_a: row.exact_a,
      exact_b: row.exact_b,
    });

    klucze.add(klucz);
  }

  return mapRows;
}

/**
 * Liczy komplet statystyk gracza w jednym turnieju.
 *
 * @param {object} pool - pula mysql2/promise.
 * @param {object} wejscie
 * @param {string} wejscie.guildId - serwer Discorda.
 * @param {number} wejscie.eventId - turniej.
 * @param {string} wejscie.userId - gracz.
 *
 * @returns {Promise<object>} Przy braku typow: `{ hasData: false }` i nic
 *   wiecej - oba ekrany i tak pokazuja wtedy komunikat zamiast liczb, wiec
 *   dalsze nie ma po co pytac bazy. Inaczej komplet liczb i surowe wiersze
 *   (`settledRows`, `mapRows`, `communityRows`, `klasyfikacja`), z ktorych
 *   kazdy ekran sklada swoja prezentacje.
 */
async function loadPlayerEventStats(pool, { guildId, eventId, userId }) {
  const [[predictionCount]] = await pool.query(LICZBA_TYPOW_SQL, [
    guildId,
    eventId,
    userId,
  ]);

  const totalPredictions = Number(predictionCount?.total || 0);

  if (!totalPredictions) {
    return { hasData: false, totalPredictions: 0 };
  }

  // ==================================================
  // ROZLICZONE MECZE
  // ==================================================

  const [settledRows] = await pool.query(ROZLICZONE_MECZE_SQL, [
    guildId,
    eventId,
    userId,
  ]);

  const settledMatches = settledRows.length;

  const winnerHits = settledRows.filter(isWinnerCorrect).length;

  const seriesExacts = settledRows.filter(isSeriesExact).length;

  const { current: currentStreak, best: bestStreak } =
    calculateStreaks(settledRows);

  const bo1 = getBoStats(settledRows, 1);
  const bo3 = getBoStats(settledRows, 3);
  const bo5 = getBoStats(settledRows, 5);

  const teamStats = calculateTeamStats(settledRows);

  const last5 = calculateRecentForm(settledRows, 5);
  const last10 = calculateRecentForm(settledRows, 10);

  const recentForm = settledRows
    .slice(-10)
    .map((row) => (isWinnerCorrect(row) ? "W" : "L"));

  // ==================================================
  // MAPY
  // ==================================================

  const [mapRowsRaw] = await pool.query(TYPY_MAP_SQL, [
    guildId,
    eventId,
    userId,
  ]);

  const mapRows = dolozMapyZBo1(mapRowsRaw.filter(maZapisanyWynik), settledRows);

  const settledMaps = mapRows.length;

  const mapWinnerHits = mapRows.filter(isMapWinnerCorrect).length;

  const exactMaps = mapRows.filter(isMapExact).length;

  const mapAccuracy = calculateMapAccuracy(mapRows);

  // ==================================================
  // PUNKTY GRACZA
  // ==================================================

  const [[points]] = await pool.query(PUNKTY_GRACZA_SQL, [
    guildId,
    eventId,
    userId,
  ]);

  const seriesPoints = Number(points?.series_points || 0);

  const mapPoints = Number(points?.map_points || 0);

  // Punkty z samych MECZOW. Calosc, razem z fazami, siedzi w klasyfikacji.
  const matchPoints = Number(points?.total_points || 0);

  // Punkty NA MECZ licza sie z punktow meczowych, nie z calosci - punkty
  // za typy fazowe nie naleza do zadnego meczu.
  const averagePoints = settledMatches ? matchPoints / settledMatches : 0;

  const [pointsPerMatchRows] = await pool.query(PUNKTY_PER_MECZ_SQL, [
    guildId,
    eventId,
    userId,
  ]);

  const pointsByMatch = new Map(
    pointsPerMatchRows.map((row) => [
      String(row.match_id),
      Number(row.total_points || 0),
    ]),
  );

  const trends = calculateTrendStats({ settledRows, mapRows, pointsByMatch });

  // ==================================================
  // SPOLECZNOSC
  // ==================================================

  const [communityRows] = await pool.query(TYPY_SPOLECZNOSCI_SQL, [
    guildId,
    eventId,
  ]);

  const communitySettledMatches = communityRows.length;

  const communityWinnerHits = communityRows.filter(isWinnerCorrect).length;

  const communitySeriesExacts = communityRows.filter(isSeriesExact).length;

  const contrarianStats = calculateContrarianStats(settledRows, communityRows);

  const communityAnalysis = calculateCommunityAnalysis(communityRows);

  const style = calculatePlayerStyle({
    settledMatches,
    winnerHits,
    seriesExacts,

    settledMaps,
    mapWinnerHits,
    exactMaps,

    contrarianPicks: contrarianStats.contrarianPicks,
    contrarianHits: contrarianStats.contrarianHits,
    majorityPicks: contrarianStats.majorityPicks,
    majorityHits: contrarianStats.majorityHits,
  });

  // ==================================================
  // KLASYFIKACJA I SREDNIE STAWKI
  // ==================================================

  const [klasyfikacja] = await pool.query(KLASYFIKACJA_SQL, [guildId, eventId]);

  const participantCount = klasyfikacja.length;

  // Srednia CALOSCI idzie z klasyfikacji - tej samej, z ktorej bierze sie
  // miejsce i stawka. Obejmuje punkty fazowe, wiec zestawia sie z calymi
  // punktami gracza, a nie z samymi meczowymi.
  const communityTotalPoints = klasyfikacja.reduce(
    (suma, row) => suma + Number(row.total_points || 0),
    0,
  );

  const communityAverageTotalPoints = participantCount
    ? communityTotalPoints / participantCount
    : 0;

  // Srednia NA MECZ zostaje za to na punktach meczowych: punkty fazowe nie
  // naleza do zadnego meczu. Jedna suma zamiast sum per gracz - i tak
  // bylyby zaraz zsumowane, a baza robi to taniej.
  const [[spolecznoscMecze]] = await pool.query(PUNKTY_MECZOWE_STAWKI_SQL, [
    guildId,
    eventId,
  ]);

  const communityAveragePoints = communitySettledMatches
    ? Number(spolecznoscMecze?.punkty || 0) / communitySettledMatches
    : 0;

  // ==================================================
  // NAJLEPSZY MECZ
  // ==================================================

  const [[bestMatch]] = await pool.query(NAJLEPSZY_MECZ_SQL, [
    guildId,
    eventId,
    userId,
  ]);

  return {
    hasData: true,

    totalPredictions,

    settledRows,
    settledMatches,
    winnerHits,
    seriesExacts,
    currentStreak,
    bestStreak,
    bo1,
    bo3,
    bo5,
    teamStats,
    last5,
    last10,
    recentForm,

    mapRows,
    settledMaps,
    mapWinnerHits,
    exactMaps,
    mapAccuracy,

    seriesPoints,
    mapPoints,
    matchPoints,
    averagePoints,
    pointsByMatch,
    trends,

    communityRows,
    communitySettledMatches,
    communityWinnerHits,
    communitySeriesExacts,
    contrarianStats,
    communityAnalysis,
    style,

    klasyfikacja,
    participantCount,
    communityTotalPoints,
    communityAverageTotalPoints,
    communityAveragePoints,

    bestMatch: bestMatch || null,
  };
}

// Cztery stale z zapytaniami byly tu wystawione "na potrzeby testow
// pilnujacych, ze obie sciezki czytaja te same zapytania" - a nie siegal po
// nie zaden test. Tej wlasnosci pilnuja inne: playerStats.test.js czyta ten
// plik, a rankingOneSource.test.js wymaga, zeby trasy wolaly
// loadPlayerEventStats. Jedna funkcja wystarczy, zeby obie sciezki czytaly
// to samo - bo obie wolaja wlasnie ja.
module.exports = {
  loadPlayerEventStats,
};
