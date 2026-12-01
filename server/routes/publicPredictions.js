// Typy MECZOWE gracza - trzy trasy wokol jednego zasobu:
//
//   POST /api/public/matches/:matchId/prediction          zapis typu
//   GET  /api/public/matches/:matchId/prediction          wlasny typ
//   GET  /api/public/events/:eventId/predictions/:userId  typy w turnieju
//
// To typowanie POJEDYNCZYCH MECZOW - kto wygra, jakim wynikiem, na
// ktorych mapach. Typowanie FAZ (kto awansuje, kto wygra turniej) to
// zupelnie inny zasob i inne tabele; siedzi w publicPickem*.js.
//
// Zapis idzie przez runInTransaction, bo dotyka typu i jego map naraz.
//
// Wydzielone z publicPickem.js - tam stoi wywolanie i tam opisana jest
// umowa o kolejnosci rejestracji.

import { parseMatchPredictionBody } from "../lib/matchPredictionInput.js";
import { saveMatchPrediction } from "../lib/matchPredictionStore.js";

export function registerPublicPredictionRoutes(
  app,
  {
    assertPredictionsAllowed,
    isGuildMember,
    isMatchDeadlinePassed,
    isMatchLocked,
    matchPanelPhaseFor,
    pool,
    runInTransaction,
    toWebMessage,
    validateCs2Score,
    validateSeriesMapOrder,
  },
) {
  app.post("/api/public/matches/:matchId/prediction", async (req, res) => {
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

      const [[match]] = await pool.query(
        `
        SELECT
          id,
          guild_id,
          event_id,
          phase,
          team_a,
          team_b,
          best_of,
          is_locked,
          lock_override,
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
          error: toWebMessage(gate.message, "Typowanie meczów jest aktualnie zamknięte."),
        });
      }

      // ============================================
      // MATCH LOCK
      // ============================================

      if (isMatchLocked(match)) {
        return res.status(403).json({
          error: "Typowanie tego meczu jest już zamknięte.",
          code: "server.matchPickingClosed",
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
      // CO PRZYSZŁO W ŻĄDANIU
      // ============================================
      //
      // Komplet reguł poprawności stoi w server/lib/matchPredictionInput.js
      // - czysta funkcja, bez req i res, więc da się ją testować bez
      // serwera i bazy. Tę samą funkcję woła trasa admina wpisującego typ
      // za gracza, żeby oba wejścia do tej samej tabeli miały jedną
      // definicję poprawnego typu.

      const bestOf = Number(match.best_of || 1);

      const wejscie = parseMatchPredictionBody({ body: req.body, bestOf });

      if (!wejscie.ok) {
        return res.status(wejscie.status).json(wejscie.odpowiedz);
      }

      const { predA, predB, bo1ExactA, bo1ExactB, mapPicks } = wejscie;

      // ============================================
      // SAVE
      // ============================================

      await saveMatchPrediction({
        pool,
        runInTransaction,
        match,
        userId: user_id,
        bestOf,
        predA,
        predB,
        bo1ExactA,
        bo1ExactB,
        mapPicks,
      });

      // ============================================
      // RESPONSE
      // ============================================

      return res.json({
        ok: true,

        prediction: {
          match_id: Number(match.id),

          user_id,

          series: {
            pred_a: predA,
            pred_b: predB,
          },

          maps:
            bestOf === 1
              ? [
                {
                  map_no: 1,
                  pred_exact_a: bo1ExactA,
                  pred_exact_b: bo1ExactB,
                },
              ]
              : mapPicks.map((map) => ({
                map_no: Number(map.map_no),

                pred_exact_a: Number(map.pred_exact_a),

                pred_exact_b: Number(map.pred_exact_b),
              })),
        },
      });
    } catch (err) {
      console.error("MATCH PREDICTION SAVE ERROR:", err);

      return res.status(500).json({
        error: "Nie udało się zapisać typu.",
        code: "server.pickSaveFailed",
      });
    }
  });

  app.get("/api/public/matches/:matchId/prediction", async (req, res) => {
    try {
      const { matchId } = req.params;
      const userId = req.session?.user?.id;

      // ============================================
      // AUTH
      // ============================================

      if (!userId) {
        return res.status(401).json({
          error: "Musisz być zalogowany.",
          code: "server.mustLogin",
        });
      }

      // ============================================
      // MATCH
      // ============================================

      const [[match]] = await pool.query(
        `
        SELECT
          id,
          guild_id,
          event_id,
          best_of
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
      // SERIES PREDICTION
      // ============================================

      const [[prediction]] = await pool.query(
        `
        SELECT
          match_id,
          user_id,
          pred_a,
          pred_b,
          pred_exact_a,
          pred_exact_b
        FROM match_predictions
        WHERE guild_id = ?
          AND event_id = ?
          AND match_id = ?
          AND user_id = ?
        LIMIT 1
        `,
        [match.guild_id, match.event_id, match.id, userId],
      );

      if (!prediction) {
        return res.json({
          prediction: null,
        });
      }

      // ============================================
      // MAPS
      // ============================================

      let maps = [];

      if (Number(match.best_of) === 1) {
        maps = [
          {
            map_no: 1,
            pred_exact_a: prediction.pred_exact_a,
            pred_exact_b: prediction.pred_exact_b,
          },
        ];
      } else {
        const [mapRows] = await pool.query(
          `
          SELECT
            map_no,
            pred_exact_a,
            pred_exact_b
          FROM match_map_predictions
          WHERE guild_id = ?
            AND event_id = ?
            AND match_id = ?
            AND user_id = ?
          ORDER BY map_no ASC
          `,
          [match.guild_id, match.event_id, match.id, userId],
        );

        maps = mapRows.map((row) => ({
          map_no: Number(row.map_no),
          pred_exact_a: row.pred_exact_a,
          pred_exact_b: row.pred_exact_b,
        }));
      }

      // ============================================
      // RESPONSE
      // ============================================

      return res.json({
        prediction: {
          match_id: Number(prediction.match_id),

          user_id: prediction.user_id,

          winner:
            Number(prediction.pred_a) > Number(prediction.pred_b)
              ? "team_a"
              : "team_b",

          score_a: prediction.pred_exact_a,

          score_b: prediction.pred_exact_b,

          series: {
            pred_a: Number(prediction.pred_a),

            pred_b: Number(prediction.pred_b),
          },

          maps,
        },
      });
    } catch (err) {
      console.error("MATCH PREDICTION LOAD ERROR:", err);

      return res.status(500).json({
        error: "Nie udało się wczytać typu.",
        code: "server.pickLoadFailed",
      });
    }
  });

  app.get("/api/public/events/:eventId/predictions/:userId", async (req, res) => {
    try {
      const { eventId, userId } = req.params;

      const [rows] = await pool.query(
        `
              SELECT
                  mp.match_id,
                  mp.user_id,
                  mp.pred_a,
                  mp.pred_b,
                  mp.pred_exact_a,
                  mp.pred_exact_b,
                  m.best_of
              FROM match_predictions mp
              JOIN matches m
                ON m.id = mp.match_id
              WHERE mp.event_id = ?
                AND mp.user_id = ?
              `,
        [eventId, userId],
      );

      const [mapRows] = await pool.query(
        `
              SELECT
                  match_id,
                  map_no,
                  pred_exact_a,
                  pred_exact_b
              FROM match_map_predictions
              WHERE event_id = ?
                AND user_id = ?
              ORDER BY match_id ASC, map_no ASC
              `,
        [eventId, userId],
      );

      const mapsByMatch = new Map();

      for (const row of mapRows) {
        const matchId = Number(row.match_id);

        if (!mapsByMatch.has(matchId)) {
          mapsByMatch.set(matchId, []);
        }

        mapsByMatch.get(matchId).push({
          map_no: Number(row.map_no),
          pred_exact_a: row.pred_exact_a,
          pred_exact_b: row.pred_exact_b,
        });
      }

      res.json({
        predictions: rows.map((row) => {
          const bestOf = Number(row.best_of || 1);

          const maps =
            bestOf === 1
              ? [
                {
                  map_no: 1,
                  pred_exact_a: row.pred_exact_a,
                  pred_exact_b: row.pred_exact_b,
                },
              ]
              : mapsByMatch.get(Number(row.match_id)) || [];

          return {
            match_id: row.match_id,
            user_id: row.user_id,

            winner: Number(row.pred_a) > Number(row.pred_b) ? "team_a" : "team_b",

            score_a: row.pred_exact_a,
            score_b: row.pred_exact_b,

            series: {
              pred_a: Number(row.pred_a),
              pred_b: Number(row.pred_b),
            },

            maps,
          };
        }),
      });
    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "Predictions load failed",
      });
    }
  });
}
