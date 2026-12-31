// utils/playinRepository.js
//
// Data access for playin_results. Discord's submit handler
// (handlers/playin/submitPlayinResultsDropdown.js) never needed to read
// the current active row - the admin picks all 8 teams in one sitting via
// the draft cache before confirming. The web panel needs a "current
// results" read to display already-saved state, same as
// utils/swissRepository.js / utils/playoffsRepository.js /
// utils/doubleelimRepository.js.

const toArr = require("./splitCsvList");
const { pickStoreForFamily } = require("./slotPicks");

const { parametryZapisu } = pickStoreForFamily("playin", "results");

async function getCurrentPlayinResults(pool, guildId, eventId) {
  const [rows] = await pool.query(
    `SELECT correct_teams
     FROM playin_results
     WHERE guild_id = ?
       AND event_id = ?
       AND active = 1
     ORDER BY id DESC
     LIMIT 1`,
    [guildId, eventId],
  );

  if (!rows.length) {
    return { teams: [] };
  }

  return { teams: toArr(rows[0].correct_teams) };
}

// ZAPIS. Jedno miejsce dla obu wywołujących: panelu na Discordzie
// (handlers/playin/submitPlayinResultsDropdown.js) i trasy API
// (server/routes/phaseResults.js). Wcześniej każdy z nich miał własny SQL
// i każdy inny - bot "dezaktywuj stary wiersz, wstaw nowy", API "spróbuj
// UPDATE, wstaw dopiero gdy nic nie zmieniłeś".
//
// Wersja bota nie mogła działać. Tabela ma UNIQUE (guild_id, event_id),
// a dezaktywacja ZOSTAWIA stary wiersz - zmienia mu tylko active na 0.
// Kolejny INSERT wstawiał więc drugi wiersz tej samej pary, czyli trafiał
// w klucz unikalny. Całość siedzi w transakcji, więc nic się nie psuło
// w danych: zapis po prostu cofał się i wracał jako "❌ Błąd zapisu
// wyników.". Poprawienie raz wpisanego wyniku z Discorda było nieosiągalne.
//
// Widać to było w bazie: ani jeden wiersz z active = 0 w ŻADNEJ z czterech
// tabel wyników, mimo że ten kod pisze tę zerówkę od początku. Nigdy nie
// przeszedł INSERT, który miał po niej nastąpić.
//
// ON DUPLICATE KEY UPDATE to ten sam wzorzec, którego używa już
// swiss_results i obie poprawione trasy API. Nadpisuje wiersz w miejscu,
// więc klucz unikalny jest spełnieniem reguły, a nie przeszkodą.
//
// PUSTA LISTA ZAPISUJE SIĘ JAKO NULL, nie jako pusty napis. Czytelnicy
// (splitCsvList) traktują oba tak samo, ale w bazie leżały dotąd oba
// naraz, zależnie od tego, która ścieżka zapisywała. Jedna reprezentacja
// braku jest tańsza w czytaniu niż dwie.
// Wynik idzie do `picks` pod kluczem slotu, a stare kolumny sa dalej
// wypelniane dla zgodnosci - patrz naglowek utils/slotPicks.js. Pusta lista
// zapisuje sie w kolumnie jako NULL i tym zajmuje sie `parametryZapisu`.
async function savePlayinResults(pool, { guildId, eventId, teams }) {
  await pool.query(
    `INSERT INTO playin_results
       (guild_id, event_id, picks, correct_teams, active)
     VALUES (?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       picks = VALUES(picks),
       correct_teams = VALUES(correct_teams),
       active = 1`,
    [guildId, eventId, ...parametryZapisu({ teams })],
  );
}

module.exports = { getCurrentPlayinResults, savePlayinResults };
