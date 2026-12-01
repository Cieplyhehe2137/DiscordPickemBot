// Zapis typu meczowego do bazy - sam zapis, bez bramek.
//
// PO CO OSOBNO. Typ meczowy trafia do dwóch tabel naraz (`match_predictions`
// i `match_map_predictions`) i musi iść jedną transakcją, bo seria bez map
// albo mapy bez serii to stan, którego punktowanie nie umie policzyć.
// Ten sam zapis potrzebny jest w dwóch miejscach:
//
//   1. gracz typuje sam        POST /api/public/matches/:id/prediction
//   2. admin wpisuje za gracza POST /api/events/:slug/admin/users/:userId/
//                                   matches/:matchId/prediction
//
// Różnią się WYŁĄCZNIE bramkami przed zapisem: gracz musi być członkiem
// serwera, mieścić się w deadlinie i trafić w otwarty mecz; admin świadomie
// omija wszystkie trzy, bo po to ta druga trasa istnieje. Sam zapis jest co
// do bajtu ten sam i dlatego stoi tutaj, a nie w dwóch kopiach.
//
// CZEGO TU NIE MA, CELOWO:
//
//   - żadnej walidacji wyniku. Robią to validateCs2Score
//     i validateSeriesMapOrder po stronie trasy, zanim tu wejdziemy;
//   - żadnego przeliczania punktów. Po zapisie typu na mecz, który ma już
//     wynik, trzeba osobno wywołać recalculateMatchPoints - ale tylko admin
//     może stworzyć taką sytuację, więc warunek siedzi w jego trasie;
//   - żadnego wpisu do dziennika. Zapis gracza nie jest zdarzeniem
//     administracyjnym, a wpis admina tak - i to jego trasa o tym wie.

/**
 * Zapisuje typ gracza na mecz: serię i mapy, jedną transakcją.
 *
 * @param {object} args
 * @param {object} args.pool             pula połączeń
 * @param {Function} args.runInTransaction
 * @param {object} args.match            { id, guild_id, event_id }
 * @param {string} args.userId           CZYJ to typ - nie kto go zapisuje
 * @param {number} args.bestOf
 * @param {number} args.predA            wynik serii dla drużyny A
 * @param {number} args.predB
 * @param {number|null} args.bo1ExactA   wynik mapy w Bo1 (w Bo3/Bo5: null)
 * @param {number|null} args.bo1ExactB
 * @param {Array} args.mapPicks          [{ map_no, pred_exact_a, pred_exact_b }]
 */
export async function saveMatchPrediction({
  pool,
  runInTransaction,
  match,
  userId,
  bestOf,
  predA,
  predB,
  bo1ExactA = null,
  bo1ExactB = null,
  mapPicks = [],
}) {
  await runInTransaction(pool, async (conn) => {
    await conn.query(
      `
        INSERT INTO match_predictions (
          match_id,
          guild_id,
          event_id,
          user_id,
          pred_a,
          pred_b,
          pred_exact_a,
          pred_exact_b
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)

        ON DUPLICATE KEY UPDATE
          pred_a = VALUES(pred_a),
          pred_b = VALUES(pred_b),
          pred_exact_a = VALUES(pred_exact_a),
          pred_exact_b = VALUES(pred_exact_b),
          updated_at = CURRENT_TIMESTAMP
        `,
      [
        match.id,
        match.guild_id,
        match.event_id,
        userId,
        predA,
        predB,
        bestOf === 1 ? bo1ExactA : null,
        bestOf === 1 ? bo1ExactB : null,
      ],
    );

    // ============================================
    // BO3 / BO5 MAPS
    // ============================================

    if (bestOf > 1) {
      await conn.query(
        `
          DELETE FROM match_map_predictions
          WHERE guild_id = ?
            AND event_id = ?
            AND match_id = ?
            AND user_id = ?
          `,
        [match.guild_id, match.event_id, match.id, userId],
      );

      const values = mapPicks.map((map) => [
        match.id,
        match.guild_id,
        match.event_id,
        userId,
        Number(map.map_no),
        Number(map.pred_exact_a),
        Number(map.pred_exact_b),
      ]);

      if (values.length) {
        await conn.query(
          `
            INSERT INTO match_map_predictions (
              match_id,
              guild_id,
              event_id,
              user_id,
              map_no,
              pred_exact_a,
              pred_exact_b
            )
            VALUES ?
            `,
          [values],
        );
      }
    }

    // ============================================
    // BO1 CLEANUP
    // ============================================

    // Mecz mógł wcześniej być Bo3 i zostawić po sobie wiersze map. Bez tego
    // punktowanie liczyłoby mapy, których w Bo1 nie ma.
    if (bestOf === 1) {
      await conn.query(
        `
          DELETE FROM match_map_predictions
          WHERE guild_id = ?
            AND event_id = ?
            AND match_id = ?
            AND user_id = ?
          `,
        [match.guild_id, match.event_id, match.id, userId],
      );
    }
  });
}
