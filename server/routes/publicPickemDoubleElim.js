// Formularz fazy Double Elimination: odczyt i zapis typu.
//
// Cztery sloty po dwie druzyny (upper/lower final A i B). Nazwy meczow
// drabinki zostaja po angielsku we wszystkich jezykach - tak stoja
// w formularzu i tak mowi o nich spolecznosc.
//
// Wydzielone z publicPickem.js - tam stoi wywolanie i tam opisana jest
// umowa o kolejnosci rejestracji.

import { parametryZapisu } from "../lib/doubleElimPicks.js";
import {
  preparePhaseSave,
  readPhaseForm,
  sendRejection,
} from "../lib/phaseForms.js";

export function registerPublicPickemDoubleElimRoutes(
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
    pickableSlots,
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

  app.get("/api/public/events/:slug/doubleelim-pickem", async (req, res) => {
    try {
      const form = await readPhaseForm(req, phaseDeps, {
        phase: "doubleelim",

        readPrediction: async ({ pool, event, userId }) => {
          const [[row]] = await pool.query(
            `
            SELECT
              upper_final_a,
              lower_final_a,
              upper_final_b,
              lower_final_b
            FROM doubleelim_predictions
            WHERE guild_id = ?
              AND event_id = ?
              AND user_id = ?
              AND active = 1
            LIMIT 1
            `,
            [event.guild_id, event.id, userId],
          );

          if (!row) return null;

          const prediction = {
            upper_final_a: parseCsvPick(row.upper_final_a),
            lower_final_a: parseCsvPick(row.lower_final_a),
            upper_final_b: parseCsvPick(row.upper_final_b),
            lower_final_b: parseCsvPick(row.lower_final_b),
          };

          return {
            prediction,
            picked: [
              prediction.upper_final_a,
              prediction.lower_final_a,
              prediction.upper_final_b,
              prediction.lower_final_b,
            ],
          };
        },
      });

      if (form.rejected) return sendRejection(res, form.rejected);

      res.json(form.body);
    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "Nie udało się wczytać typów Double Elimination.",
        code: "server.dePicksLoadFailed",
      });
    }
  });

  app.post("/api/public/events/:slug/doubleelim-pickem", async (req, res) => {
    try {
      // DWA KSZTALTY ZADANIA, celowo.
      //
      // `wybory` jest po KLUCZU SLOTU i tylko ono uniesie format o innych
      // slotach niz cztery. Cztery stare pola zostaja, bo front wdraza sie
      // niezalezne od API: przez chwile dziala nowe API ze stara strona.
      const {
        upper_final_a,
        lower_final_a,
        upper_final_b,
        lower_final_b,
        wybory,
      } = req.body;

      const prepared = await preparePhaseSave(req, phaseDeps, {
        phase: "doubleelim",
      });

      if (prepared.rejected) return sendRejection(res, prepared.rejected);

      const { userId, event, currentEventId } = prepared;

      // NORMALIZACJA

      const normalizeTeams = (value) =>
        Array.isArray(value)
          ? value.map((team) => String(team).trim()).filter(Boolean)
          : [];

      // Typ pod kluczem slotu - jedna postac dla calej dalszej trasy.
      const typy =
        wybory && typeof wybory === "object" && !Array.isArray(wybory)
          ? Object.fromEntries(
              Object.entries(wybory).map(([klucz, lista]) => [
                klucz,
                normalizeTeams(lista),
              ]),
            )
          : {
              upperFinalA: normalizeTeams(upper_final_a),
              lowerFinalA: normalizeTeams(lower_final_a),
              upperFinalB: normalizeTeams(upper_final_b),
              lowerFinalB: normalizeTeams(lower_final_b),
            };

      // KAŻDY SLOT = DOKŁADNIE 2 DRUŻYNY

      // Limity z konfiguracji TEGO eventu (brak konfiguracji = domyślne,
      // czyli zachowanie sprzed tej zmiany).
      const limity = await getPhaseLimits(
        pool,
        event.guild_id,
        currentEventId,
        "doubleelim",
      );

      // SLOTY POCHODNE ODPADAJA JESZCZE PRZED WALIDACJA.
      //
      // Typ w takim slocie wynika z typow gracza w slotach zrodlowych, wiec
      // nie niesie wlasnej informacji - przyjecie go byloby policzeniem tego
      // samego trafienia dwa razy. Formularz ich nie pokazuje, ale zadanie
      // moze je niesc: ze starej, zapamietanej strony albo wprost z curla.
      const sloty = await getPhaseSlots(
        pool,
        event.guild_id,
        currentEventId,
        "doubleelim",
      );

      const doTypowania = pickableSlots(sloty).map((slot) => slot.klucz);

      const pominiete = Array.isArray(sloty)
        ? Object.keys(typy).filter(
            (klucz) =>
              !doTypowania.includes(klucz) &&
              sloty.some((slot) => slot.klucz === klucz),
          )
        : [];

      for (const klucz of pominiete) delete typy[klucz];

      // Sloty ida do walidacji, inaczej zadeklarowana `unikalnosc`, wlasna
      // etykieta slotu i jego opcjonalnosc sa na tej sciezce MARTWE - a slot
      // pochodny bylby WYMAGANY, czyniac cala faze niemozliwa do wyslania.
      const walidacja = sprawdzTyp(limity && "doubleelim", limity, typy, sloty);

      if (!walidacja.ok) {
        return res.status(400).json({ error: walidacja.blad });
      }

      const allTeams = Object.values(typy).flat();

      // TYLKO AKTYWNE DRUŻYNY

      const teamNames = await loadEventTeamNames(pool, {
        eventId: currentEventId,
        guildId: event.guild_id,
      });

      const validTeams = new Set(teamNames);

      const invalidTeams = [
        ...new Set(allTeams.filter((team) => !validTeams.has(team))),
      ];

      if (invalidTeams.length > 0) {
        return res.status(400).json({
          error: `Te drużyny nie należą do tego turnieju: ${invalidTeams.join(", ")}.`,
          code: "server.teamsNotInEvent",
          teams: invalidTeams.join(", "),
        });
      }

      // SAVE

      await pool.query(
        `
        INSERT INTO doubleelim_predictions (
          guild_id,
          event_id,
          user_id,
          username,
          displayname,
          picks,
          upper_final_a,
          lower_final_a,
          upper_final_b,
          lower_final_b,
          active,
          submitted_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)

        ON DUPLICATE KEY UPDATE
          event_id = VALUES(event_id),
          username = VALUES(username),
          displayname = VALUES(displayname),
          picks = VALUES(picks),
          upper_final_a = VALUES(upper_final_a),
          lower_final_a = VALUES(lower_final_a),
          upper_final_b = VALUES(upper_final_b),
          lower_final_b = VALUES(lower_final_b),
          active = 1,
          submitted_at = CURRENT_TIMESTAMP
        `,
        [
          event.guild_id,
          currentEventId,
          userId,
          req.session.user?.username || userId,
          req.session.user?.global_name || req.session.user?.username || userId,
          // Typ idzie do `picks` pod kluczem slotu; cztery stare kolumny
          // sa wypelniane dalej - patrz utils/doubleElimPicks.js.
          ...parametryZapisu(typy),
        ],
      );

      res.json({
        ok: true,

        // Po kluczu slotu - komplet tego, co zapisano.
        wybory: typy,

        // Czego NIE zapisano, mimo ze przyszlo w zadaniu. Bez tego stara,
        // zapamietana strona pokazywalaby typ w slocie pochodnym jako
        // przyjety - a jego tam nie ma i nigdy nie bedzie.
        pominiete,

        // Po nazwach kolumn - dla strony sprzed tej zmiany.
        prediction: {
          upper_final_a: typy.upperFinalA || [],
          lower_final_a: typy.lowerFinalA || [],
          upper_final_b: typy.upperFinalB || [],
          lower_final_b: typy.lowerFinalB || [],
        },
      });
    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "Nie udało się zapisać typów Double Elimination.",
        code: "server.dePicksSaveFailed",
      });
    }
  });
}
