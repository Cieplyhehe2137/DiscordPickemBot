// utils/doubleelimRepository.js
//
// Data access for doubleelim_results. Discord's submit handler
// (handlers/doubleelim/submitDoubleElimResultsDropdown.js) never needed to
// read the current active row - the admin fills all 4 slots in one sitting
// via the draft cache before confirming. The web panel needs a "current
// results" read to display already-saved state, same as
// utils/swissRepository.js / utils/playoffsRepository.js.

const {
  POLA_ODCZYTU,
  czytajTypy,
  parametryZapisu,
} = require("./doubleElimPicks");

async function getCurrentDoubleElimResults(pool, guildId, eventId) {
  const [rows] = await pool.query(
    `SELECT ${POLA_ODCZYTU}
     FROM doubleelim_results
     WHERE guild_id = ?
       AND event_id = ?
       AND active = 1
     ORDER BY id DESC
     LIMIT 1`,
    [guildId, eventId],
  );

  // CZTERY KLUCZE SA ZAWSZE OBECNE, takze gdy wiersza nie ma i gdy format
  // ich nie uzywa. Kilkanascie wywolan destrukturyzuje je wprost i zadne
  // nie sprawdza, czy pole istnieje - brak klucza dawalby `undefined` tam,
  // gdzie dzis stoi pusta tablica.
  const puste = {
    upperFinalA: [],
    lowerFinalA: [],
    upperFinalB: [],
    lowerFinalB: [],
  };

  if (!rows.length) return puste;

  // Slot o nowym kluczu dochodzi obok tych czterech - stad rozwiniecie,
  // a nie wypisanie pol po kolei.
  return { ...puste, ...czytajTypy(rows[0]) };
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
async function saveDoubleElimResults(pool, { guildId, eventId, ...reszta }) {
  // WYBORY PO KLUCZU SLOTU. Cztery nazwane pola zostaja przyjmowane, bo tak
  // wola to panel na Discordzie - ale format o innych slotach podaje po
  // prostu swoje klucze i tez przechodzi.
  const wybory = reszta.wybory || reszta;

  await pool.query(
    `INSERT INTO doubleelim_results
       (guild_id, event_id,
        picks, upper_final_a, lower_final_a, upper_final_b, lower_final_b,
        active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, NOW())
     ON DUPLICATE KEY UPDATE
       picks = VALUES(picks),
       upper_final_a = VALUES(upper_final_a),
       lower_final_a = VALUES(lower_final_a),
       upper_final_b = VALUES(upper_final_b),
       lower_final_b = VALUES(lower_final_b),
       active = 1,
       created_at = NOW()`,
    [guildId, eventId, ...parametryZapisu(wybory)],
  );
}

module.exports = { getCurrentDoubleElimResults, saveDoubleElimResults };
