// Formularz fazy Play-In: odczyt i zapis typu.
//
// Typ to jedna lista druzyn, ktore awansuja - najprostsza ze czterech
// faz. Playoffs i Double Elim maja po kilka osobnych slotow.
//
// Wydzielone z publicPickem.js - tam stoi wywolanie i tam opisana jest
// umowa o kolejnosci rejestracji.

import {
  preparePhaseSave,
  readPhaseForm,
  sendRejection,
} from "../lib/phaseForms.js";
import { pickStoreForFamily } from "../lib/slotPicks.js";

// Typ idzie do `picks` pod kluczem slotu, a stara kolumna `teams` jest dalej
// wypelniana dla zgodnosci - dlaczego, mowi naglowek utils/slotPicks.js.
const { parametryZapisu } = pickStoreForFamily("playin");

export function registerPublicPickemPlayinRoutes(
  app,
  {
    checkPickemGate,
    getOpenEventId,
    getPhaseLimits,
    getPhaseSlots,
    isGuildMember,
    loadEventTeamNames,
    loadEventTeamRows,
    parseCsvPick,
    pool,
    sprawdzTyp,
    toWebMessage,
  },
) {
  // Zaleznosci wspolnych sciezek formularza fazy, zebrane raz. Same sciezki
  // stoja w server/lib/phaseForms.js i kazda bierze z tego worka tylko to,
  // czego potrzebuje.
  const phaseDeps = {
    pool,
    getPhaseLimits,
    getPhaseSlots,
    isGuildMember,
    checkPickemGate,
    getOpenEventId,
    toWebMessage,

    // Dla readPhaseForm: lista druzyn do formularza. Roster TURNIEJU,
    // z zapasem w rosterze serwera - patrz utils/loadEventTeams.js.
    loadEventTeamRows,
  };

  app.get("/api/public/events/:slug/playin-pickem", async (req, res) => {
    try {
      const form = await readPhaseForm(req, phaseDeps, {
        phase: "playin",

        readPrediction: async ({ pool, event, userId }) => {
          const [[row]] = await pool.query(
            `
            SELECT teams
            FROM playin_predictions
            WHERE guild_id = ?
              AND event_id = ?
              AND user_id = ?
              AND active = 1
            LIMIT 1
            `,
            [event.guild_id, event.id, userId],
          );

          if (!row) return null;

          const prediction = { teams: parseCsvPick(row.teams) };

          return { prediction, picked: [prediction.teams] };
        },
      });

      if (form.rejected) return sendRejection(res, form.rejected);

      res.json(form.body);
    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "Nie udało się wczytać typów Play-In.",
        code: "server.playinPicksLoadFailed",
      });
    }
  });

  app.post("/api/public/events/:slug/playin-pickem", async (req, res) => {
    try {
      const { teams } = req.body;

      const prepared = await preparePhaseSave(req, phaseDeps, {
        phase: "playin",
      });

      if (prepared.rejected) return sendRejection(res, prepared.rejected);

      const { userId, event, currentEventId } = prepared;

      // WYBÓR DRUŻYN

      const selectedTeams = Array.isArray(teams)
        ? teams
          .map((team) => String(team).trim())
          .filter(Boolean)
        : [];

      // Limity z konfiguracji TEGO eventu (brak konfiguracji = domyślne,
      // czyli zachowanie sprzed tej zmiany).
      const limity = await getPhaseLimits(
        pool,
        event.guild_id,
        currentEventId,
        "playin",
      );

      // Sloty do walidacji. Na tej sciezce zadeklarowana `unikalnosc`, wlasna
      // etykieta slotu i jego opcjonalnosc byly MARTWE, a zadeklarowany slot
      // pochodny bylby WYMAGANY - czyli cala faza nie dalaby sie wyslac.
      const sloty = await getPhaseSlots(
        pool,
        event.guild_id,
        currentEventId,
        "playin",
      );

      const walidacja = sprawdzTyp(
        limity && "playin",
        limity,
        { teams: selectedTeams },
        sloty,
      );

      if (!walidacja.ok) {
        return res.status(400).json({ error: walidacja.blad });
      }

      // AKTYWNE DRUŻYNY

      const validTeamNames = await loadEventTeamNames(pool, {
        eventId: currentEventId,
        guildId: event.guild_id,
      });

      const validTeams = new Set(validTeamNames);

      const invalidTeams = selectedTeams.filter((team) => !validTeams.has(team));

      if (invalidTeams.length > 0) {
        return res.status(400).json({
          error: `Te drużyny nie należą do tego turnieju: ${invalidTeams.join(", ")}.`,
          code: "server.teamsNotInEvent",
          teams: invalidTeams.join(", "),
        });
      }

      // ZAPIS

      await pool.query(
        `
        INSERT INTO playin_predictions (
          guild_id,
          event_id,
          user_id,
          username,
          displayname,
          picks,
          teams,
          active,
          submitted_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)

        ON DUPLICATE KEY UPDATE
          event_id = VALUES(event_id),
          username = VALUES(username),
          displayname = VALUES(displayname),
          picks = VALUES(picks),
          teams = VALUES(teams),
          active = 1,
          submitted_at = CURRENT_TIMESTAMP
        `,
        [
          event.guild_id,
          currentEventId,
          userId,
          req.session.user?.username || userId,
          req.session.user?.global_name || req.session.user?.username || userId,
          ...parametryZapisu({ teams: selectedTeams }),
        ],
      );

      res.json({
        ok: true,

        prediction: {
          teams: selectedTeams,
        },
      });
    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "Nie udało się zapisać typów Play-In.",
        code: "server.playinPicksSaveFailed",
      });
    }
  });
}
