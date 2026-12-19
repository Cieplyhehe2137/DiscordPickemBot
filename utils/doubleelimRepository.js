// utils/doubleelimRepository.js
//
// Data access for doubleelim_results. Discord's submit handler
// (handlers/doubleelim/submitDoubleElimResultsDropdown.js) never needed to
// read the current active row - the admin fills all 4 slots in one sitting
// via the draft cache before confirming. The web panel needs a "current
// results" read to display already-saved state, same as
// utils/swissRepository.js / utils/playoffsRepository.js.

const toArr = require("./splitCsvList");

async function getCurrentDoubleElimResults(pool, guildId, eventId) {
  const [rows] = await pool.query(
    `SELECT upper_final_a, lower_final_a, upper_final_b, lower_final_b
     FROM doubleelim_results
     WHERE guild_id = ?
       AND event_id = ?
       AND active = 1
     ORDER BY id DESC
     LIMIT 1`,
    [guildId, eventId],
  );

  if (!rows.length) {
    return {
      upperFinalA: [],
      lowerFinalA: [],
      upperFinalB: [],
      lowerFinalB: [],
    };
  }

  const r = rows[0];
  return {
    upperFinalA: toArr(r.upper_final_a),
    lowerFinalA: toArr(r.lower_final_a),
    upperFinalB: toArr(r.upper_final_b),
    lowerFinalB: toArr(r.lower_final_b),
  };
}

// ZAPIS. Jedno miejsce dla panelu na Discordzie
// (handlers/doubleelim/submitDoubleElimResultsDropdown.js) i trasy API
// (server/routes/phaseResults.js) - po co, mówi nagłówek zapisu
// w utils/playinRepository.js.
//
// Tutaj usterki nikt nie zgłosił tylko dlatego, że ta tabela ma w bazie
// jeden jedyny wiersz - IEM Kraków 2026. Przy drugim turnieju z tą fazą
// albo pierwszej próbie poprawienia wyniku wyszłaby tak samo.
//
// created_at odświeża się przy nadpisaniu, bo opisuje chwilę WPISANIA
// obowiązującego wyniku, a nie moment, w którym admin pierwszy raz otworzył
// formularz.
async function saveDoubleElimResults(
  pool,
  { guildId, eventId, upperFinalA, lowerFinalA, upperFinalB, lowerFinalB },
) {
  await pool.query(
    `INSERT INTO doubleelim_results
       (guild_id, event_id,
        upper_final_a, lower_final_a, upper_final_b, lower_final_b,
        active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, NOW())
     ON DUPLICATE KEY UPDATE
       upper_final_a = VALUES(upper_final_a),
       lower_final_a = VALUES(lower_final_a),
       upper_final_b = VALUES(upper_final_b),
       lower_final_b = VALUES(lower_final_b),
       active = 1,
       created_at = NOW()`,
    [
      guildId,
      eventId,
      upperFinalA.join(", ") || null,
      lowerFinalA.join(", ") || null,
      upperFinalB.join(", ") || null,
      lowerFinalB.join(", ") || null,
    ],
  );
}

module.exports = { getCurrentDoubleElimResults, saveDoubleElimResults };
