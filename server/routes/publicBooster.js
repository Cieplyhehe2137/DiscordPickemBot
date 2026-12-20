// Pick'Em Booster gracza - dwie trasy wokol jednego zasobu:
//
//   POST /api/public/matches/:matchId/booster     postawienie Boostera
//   GET  /api/public/events/:eventId/my-boosters   wlasne Boostery w turnieju
//
// BRAMKI. Postawienie Boostera przechodzi DOKLADNIE te same bramki co zapis
// typu (patrz publicPredictions.js): zalogowany, czlonek serwera, mecz bez
// wyniku, typowanie otwarte, mecz niezablokowany, deadline fazy nieminiony.
// Inaczej istnialyby mecze, na ktore da sie postawic Boostera, choc typowac
// juz nie mozna.
//
// Do tego trzy bramki wlasne Boostera:
//
//   1. mecz musi miec godzine startu  - bez niej nie wiadomo, do ktorej doby
//      nalezy ani czy juz sie zaczal (server/lib/boosterDay.js),
//   2. mecz musi wypadac DZIS         - inaczej "przepada z koncem dnia" nie
//      znaczy nic,
//   3. jeden na dobe i jeden na mecz  - pilnuja tego dwa klucze UNIQUE
//      w bazie, nie kod (server/lib/boosterStore.js).
//
// CZEGO TU NIE MA, CELOWO: trasy kasujacej. "Po aktywacji nie mozna go
// przeniesc na inny mecz" to zasada, wiec nie istnieje czasownik, ktory by
// to robil - ani dla gracza, ani dla admina.
//
// CZEGO TEZ NIE SPRAWDZAMY, SWIADOMIE: czy gracz wytypowal juz ten mecz.
// Booster na niewytypowany mecz nic nie da (zero razy dwa to zero), ale typ
// wolno wpisac i zmienic az do blokady - wymaganie typu NAJPIERW odwracaloby
// kolejnosc, ktorej zasada nie narzuca.

import { dzisiajWarszawa, oknoBoostera } from "../lib/boosterDay.js";
import { brakTurnieju } from "../lib/eventResponses.js";
import { aktywujBooster, boosteryGracza } from "../lib/boosterStore.js";

export function registerPublicBoosterRoutes(
  app,
  {
    assertPredictionsAllowed,
    isGuildMember,
    isMatchDeadlinePassed,
    isMatchLocked,
    matchPanelPhaseFor,
    pool,
    toWebMessage,
  },
) {
  app.post("/api/public/matches/:matchId/booster", async (req, res) => {
    try {
      const { matchId } = req.params;
      const user_id = req.session?.user?.id;

      if (!user_id) {
        return res.status(401).json({
          error: "Musisz być zalogowany.",
          code: "server.mustLogin",
        });
      }

      // ============================================
      // MATCH
      // ============================================
      //
      // start_time_utc leci NAPISEM z dopisanym "Z", a nie obiektem Date.
      // Kolumna jest typu DATETIME, czyli gole cyfry bez strefy, a mysql2
      // nadaje im strefe z konfiguracji puli - API ustawia "Z", bot nie
      // ustawia nic. Ta sama kolumna dalaby wiec w obu procesach inna
      // chwile. Napis ze strefa konczy te dwuznacznosc na wejsciu.

      const [[match]] = await pool.query(
        `
        SELECT
          id,
          guild_id,
          event_id,
          phase,
          is_locked,
          lock_override,
          DATE_FORMAT(start_time_utc, '%Y-%m-%dT%H:%i:%sZ') AS start_iso_utc,
          start_time_utc
        FROM matches
        WHERE id = ?
        LIMIT 1
        `,
        [matchId],
      );

      if (!match) {
        return res.status(404).json({
          error: "Nie znaleziono meczu.",
          code: "server.matchNotFound",
        });
      }

      // ============================================
      // GUILD ACCESS
      // ============================================

      if (!isGuildMember(req.session.user, match.guild_id)) {
        return res.status(403).json({
          error: "Nie należysz do tego serwera.",
          code: "server.notMember",
        });
      }

      // ============================================
      // FINAL RESULT
      // ============================================

      const [[existingResult]] = await pool.query(
        `
        SELECT 1
        FROM match_results
        WHERE guild_id = ?
          AND event_id = ?
          AND match_id = ?
        LIMIT 1
        `,
        [match.guild_id, match.event_id, match.id],
      );

      if (existingResult) {
        return res.status(403).json({
          error: "Mecz został już zakończony.",
          code: "server.matchAlreadyFinished",
        });
      }

      // ============================================
      // GLOBAL PREDICTION GATE
      // ============================================

      const gate = await assertPredictionsAllowed({
        guildId: match.guild_id,
        kind: "MATCHES",
      });

      if (!gate.allowed) {
        return res.status(403).json({
          error: toWebMessage(
            gate.message,
            "Typowanie meczów jest aktualnie zamknięte.",
          ),
        });
      }

      // ============================================
      // MATCH LOCK
      // ============================================
      //
      // "Booster trzeba aktywowac przed rozpoczeciem spotkania" - czyli ta
      // sama bramka, ktora zamyka typowanie, bo zamyka sie przed startem.

      if (isMatchLocked(match)) {
        return res.status(403).json({
          error: "Mecz już się rozpoczął - Boostera trzeba postawić wcześniej.",
          code: "server.boosterMatchStarted",
        });
      }

      // ============================================
      // PHASE DEADLINE
      // ============================================

      const matchPanelPhase = matchPanelPhaseFor(match.phase);

      if (matchPanelPhase) {
        const { passed } = await isMatchDeadlinePassed(
          pool,
          match.guild_id,
          matchPanelPhase,
        );

        if (passed) {
          return res.status(403).json({
            error: "Deadline typowania wyników meczów dla tej fazy minął.",
            code: "server.matchDeadlinePassed",
          });
        }
      }

      // ============================================
      // DOBA BOOSTERA
      // ============================================

      const okno = oknoBoostera({ startIsoUtc: match.start_iso_utc });

      if (!okno.ok) {
        const odmowa =
          okno.powod === "BRAK_CZASU"
            ? {
                error:
                  "Ten mecz nie ma ustawionej godziny startu, więc nie da się na niego postawić Boostera.",
                code: "server.boosterNoStartTime",
              }
            : {
                error: "Boostera można postawić tylko na mecz z dzisiejszego dnia.",
                code: "server.boosterOtherDay",
              };

        return res.status(403).json(odmowa);
      }

      // ============================================
      // SAVE
      // ============================================

      const zapis = await aktywujBooster({
        pool,
        guildId: match.guild_id,
        eventId: match.event_id,
        userId: user_id,
        matchId: match.id,
        dzien: okno.dzien,
      });

      if (!zapis.ok) {
        return res.status(409).json(
          zapis.powod === "JUZ_TEN_MECZ"
            ? {
                error: "Ten mecz już ma Twojego Boostera.",
                code: "server.boosterAlreadyOnMatch",
              }
            : {
                error:
                  "Dzisiejszy Booster jest już wykorzystany - nie można go przenieść.",
                code: "server.boosterAlreadyUsedToday",
              },
        );
      }

      return res.json({
        success: true,
        matchId: match.id,
        dzien: okno.dzien,
      });
    } catch (err) {
      console.error("POST /api/public/matches/:matchId/booster", err);
      return res.status(500).json({ error: "Błąd serwera." });
    }
  });

  // ============================================
  // WLASNE BOOSTERY W TURNIEJU
  // ============================================
  //
  // Oddaje TAKZE te z minionych dni: znaczek ⚡ przy rozliczonym meczu mowi,
  // skad wzielo sie podwojenie punktow, wiec zostaje widoczny na zawsze.

  app.get("/api/public/events/:eventId/my-boosters", async (req, res) => {
    try {
      const user_id = req.session?.user?.id;

      if (!user_id) {
        return res.status(401).json({
          error: "Musisz być zalogowany.",
          code: "server.mustLogin",
        });
      }

      const [[event]] = await pool.query(
        `
        SELECT id, guild_id
        FROM events
        WHERE id = ?
        LIMIT 1
        `,
        [req.params.eventId],
      );

      if (!event) {
        return brakTurnieju(res);
      }

      if (!isGuildMember(req.session.user, event.guild_id)) {
        return res.status(403).json({
          error: "Nie należysz do tego serwera.",
          code: "server.notMember",
        });
      }

      const wiersze = await boosteryGracza({
        pool,
        guildId: event.guild_id,
        eventId: event.id,
        userId: user_id,
      });

      // DZISIEJSZA DATA LECI Z SERWERA, a nie jest liczona w przegladarce.
      // Doba Boostera to Europe/Warsaw, a przegladarka stoi w strefie
      // uzytkownika - gracz z innej strefy widzialby inny dzien niz ten,
      // ktorym mierzy go serwer. Przy okazji nie ma drugiej kopii liczenia
      // doby: jest jedna, w server/lib/boosterDay.js.
      return res.json({
        boosters: wiersze.map((w) => ({
          matchId: w.match_id,
          dzien: w.dzien,
        })),
        dzisiaj: dzisiajWarszawa(),
      });
    } catch (err) {
      console.error("GET /api/public/events/:eventId/my-boosters", err);
      return res.status(500).json({ error: "Błąd serwera." });
    }
  });
}
