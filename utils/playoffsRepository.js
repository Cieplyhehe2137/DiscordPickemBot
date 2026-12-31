// utils/playoffsRepository.js
//
// Data access for playoffs_results. Extracted from
// handlers/playoffs/submitPlayoffsResultsDropdown.js so the web admin
// panel (server/index.js) can reuse the exact same "current results" read
// instead of duplicating it, matching the pattern already used for Swiss
// (utils/swissRepository.js).

const toArr = require("./splitCsvList");
const { pickStoreForFamily } = require("./slotPicks");

const { parametryZapisu } = pickStoreForFamily("playoffs", "results");

async function getCurrentPlayoffs(pool, guildId, eventId) {
  const [rows] = await pool.query(
    `SELECT correct_semifinalists,
            correct_finalists,
            correct_winner,
            correct_third_place_winner
     FROM playoffs_results
     WHERE guild_id = ?
       AND event_id = ?
       AND active = 1
     ORDER BY id DESC
     LIMIT 1`,
    [guildId, eventId],
  );

  if (!rows.length) {
    return { semifinalists: [], finalists: [], winner: [], third: [] };
  }

  const r = rows[0];
  return {
    semifinalists: toArr(r.correct_semifinalists),
    finalists: toArr(r.correct_finalists),
    winner: toArr(r.correct_winner),
    third: toArr(r.correct_third_place_winner),
  };
}

// ZAPIS. Jedno miejsce dla panelu na Discordzie
// (handlers/playoffs/submitPlayoffsResultsDropdown.js) i trasy API
// (server/routes/phaseResults.js) - po co, mówi nagłówek zapisu
// w utils/playinRepository.js. Tutaj ta sama usterka kosztowała podwójnie:
// trasę API poprawiono po zgłoszeniu z PGL Major Singapore 2026 (w bazie
// leżał wiersz z dwoma półfinalistami, a dopisanie pozostałych dwóch już
// nie przechodziło), handler bota został ze starym kodem. Dopóki SQL stoi
// w dwóch plikach, poprawka w jednym nie dociera do drugiego.
//
// Panel jest zrobiony do wpisywania wyniku ETAPAMI - najpierw
// półfinaliści, potem finaliści, na końcu zwycięzca - więc nadpisanie
// wiersza w miejscu jest tu normalną pracą, a nie wyjątkiem.
//
// ZWYCIĘZCA I 3. MIEJSCE SĄ OPCJONALNE i zapisują się jako NULL, gdy nikt
// ich nie wpisał. Bot wstawiał w tym miejscu pusty napis, API NULL-a - ta
// sama wartość w dwóch postaciach. Ma znaczenie, bo
// handlers/matches/calculateScores.js porównuje te dwie kolumny WPROST
// (p.winner === correct.correct_winner), a nie przez splitCsvList.
// Wynik idzie do `picks` pod kluczem slotu, a stare kolumny sa dalej
// wypelniane dla zgodnosci - patrz naglowek utils/slotPicks.js.
async function savePlayoffsResults(
  pool,
  { guildId, eventId, semifinalists, finalists, winner, third },
) {
  await pool.query(
    `INSERT INTO playoffs_results
       (guild_id, event_id, picks,
        correct_semifinalists, correct_finalists,
        correct_winner, correct_third_place_winner,
        active)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       picks = VALUES(picks),
       correct_semifinalists = VALUES(correct_semifinalists),
       correct_finalists = VALUES(correct_finalists),
       correct_winner = VALUES(correct_winner),
       correct_third_place_winner = VALUES(correct_third_place_winner),
       active = 1`,
    [
      guildId,
      eventId,
      ...parametryZapisu({
        semifinalists,
        finalists,

        // Pojedyncze opakowane w liste, zeby nazwa z przecinkiem nie
        // rozpadla sie na dwie druzyny.
        winner: winner ? [winner] : [],
        third: third ? [third] : [],
      }),
    ],
  );
}

module.exports = { getCurrentPlayoffs, savePlayoffsResults };
