// utils/mvpRepository.js
//
// Kandydaci MVP NALEZA DO TURNIEJU, nie do serwera.
//
// SKAD SIE TO WZIELO. Ta funkcja filtrowala po samym guild_id, wiec
// zwracala kandydatow ze WSZYSTKICH turniejow danego serwera naraz.
// Zmierzone na produkcji 2026-12-06, serwer 1161660208951607397:
//
//   event  37 (IEM Cologne Major)   30 aktywnych
//   event  99 (ESL Pro League S24)  40 aktywnych
//   event 102 (PGL Major Singapore) 40 aktywnych
//   -------------------------------------------
//   dropdown w bocie               110 pozycji, 5 stron
//
// Na liscie stalo obok siebie "apEX", "apex" i "apEX (Vitality)" - ten
// sam gracz z trzech roznych turniejow. 29 nickow bylo zdublowanych,
// lacznie 43 nadmiarowe pozycje.
//
// DLACZEGO TO NIE BYLA TYLKO BRZYDKA LISTA. Punkty za MVP licza sie
// przez porownanie candidate_id (patrz handlers/matches/calculateScores.js),
// a kazdy turniej ma WLASNE wiersze dla tego samego gracza. Kto wybral
// ZywOo z wiersza innego turnieju, trafil gracza i dostal zero.
//
// Zmierzone na evencie 99: zwyciezca to ZywOo, wiersz 136. Siedmiu
// graczy wskazalo ZywOo wierszem 112 - tym z Cologne - i dostalo 0 pkt.
// Z 19 typow az 14 wskazywalo kandydata z cudzego turnieju.
//
// Panel na stronie nie mial tego bledu: GET /api/events/:slug/mvp od
// poczatku filtruje po guild_id ORAZ event_id. Rozjechal sie wylacznie bot.

/**
 * Aktywni kandydaci MVP JEDNEGO turnieju.
 *
 * eventId jest wymagany celowo. Gdyby brak eventu dawal ciche zwrocenie
 * wszystkiego albo pustej listy, pomylka w nowym miejscu wygladalaby jak
 * "brak kandydatow" albo wracalaby dokladnie ten blad, ktory tu naprawiamy.
 */
async function getActiveMvpCandidates(pool, guildId, eventId) {
  const event = Number(eventId);

  if (!Number.isInteger(event) || event <= 0) {
    throw new Error(
      "getActiveMvpCandidates wymaga eventId - kandydaci MVP naleza do turnieju, nie do serwera",
    );
  }

  const [rows] = await pool.query(
    `
    SELECT id, nickname, team_name
    FROM mvp_candidates
    WHERE guild_id = ?
      AND event_id = ?
      AND is_active = 1
    ORDER BY nickname ASC
    `,
    [guildId, event],
  );

  return rows;
}

/**
 * Czy kandydat nalezy do tego turnieju.
 *
 * Wiadomosci Discorda nie znikaja. Rozwijana lista opublikowana przed
 * poprawka albo przed ponownym zapisem listy dalej da sie kliknac, a
 * niesie stare id. Zapis wyniku musi to sprawdzic sam, bo mvp_results
 * nie ma klucza obcego do mvp_candidates.
 */
async function candidateBelongsToEvent(pool, guildId, eventId, candidateId) {
  const [[row]] = await pool.query(
    `
    SELECT id
    FROM mvp_candidates
    WHERE id = ?
      AND guild_id = ?
      AND event_id = ?
    LIMIT 1
    `,
    [candidateId, guildId, eventId],
  );

  return Boolean(row);
}

/**
 * Turniej, dla ktorego admin ustawia oficjalnego MVP.
 *
 * Stoi tutaj, bo MUSZA go uzywac oba kroki: ten, ktory buduje liste wyboru
 * (openAdminMvpResultEntry) i ten, ktory zapisuje wynik (adminMvpResultSelect).
 * Gdy kazdy rozwiazywal event po swojemu, nic nie gwarantowalo, ze pokazana
 * lista i zapisany wiersz dotycza tego samego turnieju.
 *
 * To NIE jest to samo co getOpenEventId i taka ma byc roznica: liste
 * kandydatow zapisuje sie przy otwartym typowaniu, a zwyciezce wskazuje sie
 * PO jego zamknieciu, gdy is_open jest juz 0.
 */
async function resolveMvpResultEventId(pool, guildId) {
  const [[event]] = await pool.query(
    `
    SELECT id
    FROM events
    WHERE guild_id = ?
      AND is_active = 1
      AND is_archived = 0
    ORDER BY id DESC
    LIMIT 1
    `,
    [guildId],
  );

  return event?.id || null;
}

module.exports = {
  getActiveMvpCandidates,
  candidateBelongsToEvent,
  resolveMvpResultEventId,
};
