import { topPercent } from "../lib/topPercent.js";

// Statystyki gracza w turnieju: GET /api/public/events/:slug/my-stats.
//
// Jedna trasa, a najdluzsza w calym publicznym API - stad osobny plik.
// Sklada kilkanascie roznych ujec tego samego zestawu typow: forme,
// serie, styl typowania, trafnosc map, porownanie z tlumem. Kazde liczy
// osobny kalkulator z server/lib, ta trasa je tylko zbiera i podaje
// frontowi w jednej odpowiedzi.
//
// Siedemnascie zaleznosci bierze sie wlasnie z tego: szesnascie to
// kalkulatory i predykaty punktowania, nie zrodla danych.
//
// Wydzielone z publicPickem.js - tam stoi wywolanie i tam opisana jest
// umowa o kolejnosci rejestracji.

export function registerPublicMyStatsRoutes(
  app,
  {
    isGuildMember,
    loadPlayerEventStats,
    percentageNumber,
    pool,
  },
) {
  app.get("/api/public/events/:slug/my-stats", async (req, res) => {
    try {
      const userId = req.session?.user?.id;

      if (!userId) {
        return res.status(401).json({
          error: "Musisz być zalogowany.",
          code: "server.mustLogin",
        });
      }

      const { slug } = req.params;

      const [[event]] = await pool.query(
        `
        SELECT
          id,
          guild_id,
          name,
          slug
        FROM events
        WHERE slug = ?
        LIMIT 1
        `,
        [slug],
      );

      if (!event) {
        return res.status(404).json({
          error: "Nie znaleziono turnieju.",
          code: "server.eventNotFound",
        });
      }

      if (!isGuildMember(req.session.user, event.guild_id)) {
        return res.status(403).json({
          error: "Nie należysz do tego serwera.",
          code: "server.notMember",
        });
      }

      const guildId = event.guild_id;
      const eventId = event.id;

      // ============================================
      // LICZBA WSZYSTKICH TYPÓW
      // ============================================

      const stats = await loadPlayerEventStats(pool, {
        guildId,
        eventId,
        userId,
      });

      if (!stats.hasData) {
        return res.json({
          event: {
            id: event.id,
            name: event.name,
            slug: event.slug,
          },
          has_data: false,
        });
      }

      const {
        totalPredictions,

        settledMatches,
        winnerHits,
        seriesExacts,
        currentStreak,
        bestStreak,
        bo1,
        bo3,
        bo5,
        teamStats,
        last5,
        last10,
        recentForm,

        settledMaps,
        mapWinnerHits,
        exactMaps,
        mapAccuracy,

        seriesPoints,
        mapPoints,
        matchPoints,
        averagePoints,
        trends,

        communitySettledMatches,
        communityWinnerHits,
        communitySeriesExacts,
        contrarianStats,
        communityAnalysis,
        style,

        klasyfikacja,
        participantCount,
        communityAverageTotalPoints,
        communityAveragePoints,

        bestMatch,
      } = stats;

      // Punkty na tym ekranie to punkty MECZOWE - cala reszta odpowiedzi
      // (skutecznosc, punkty na mecz, porownanie ze stawka) tez mowi
      // o meczach. Calosc razem z fazami widac w klasyfikacji nizej.
      const totalPoints = matchPoints;

      // ============================================
      // MIEJSCE W KLASYFIKACJI
      // ============================================

      // Brak wiersza znaczy, ze dla tego gracza nic jeszcze nie zostalo
      // rozliczone. Wtedy nie ma miejsca w klasyfikacji - front pokaze "-"
      // zamiast zmyslac pozycje.
      const mojWiersz = klasyfikacja.find(
        (row) => String(row.user_id) === String(userId),
      );

      const rank = mojWiersz
        ? klasyfikacja.filter(
          (row) => Number(row.total_points) > Number(mojWiersz.total_points),
        ).length + 1
        : null;

      // TO BYLO JEDYNE MIEJSCE LICZACE INACZEJ. Stalo tu
      // Math.max(0.1, (rank / stawka) * 100), a wiec bez zaokraglenia
      // w gore i z podloga 0,1 zamiast 1 - potem jeszcze toFixed(1) przy
      // skladaniu odpowiedzi. Pozostalych piec ekranow zaokraglalo w gore
      // do liczby calkowitej, wiec ten sam gracz widzial "TOP 5,4%" tutaj
      // i "TOP 6%" na profilu.
      const topPercentGracza = topPercent(rank, klasyfikacja.length);

      // ============================================
      // RESPONSE
      // ============================================

      res.json({
        event: {
          id: event.id,
          name: event.name,
          slug: event.slug,
        },

        has_data: true,

        general: {
          total_predictions: totalPredictions,
          settled_matches: settledMatches,

          winner_hits: winnerHits,
          series_exacts: seriesExacts,

          settled_maps: settledMaps,
          map_winner_hits: mapWinnerHits,
          exact_maps: exactMaps,

          total_points: totalPoints,
          series_points: seriesPoints,
          map_points: mapPoints,
          average_points: Number(averagePoints.toFixed(2)),

          rank,
          participant_count: participantCount,
          top_percent: topPercentGracza,

          style,
          trends,
        },

        accuracy: {
          winner_hits: winnerHits,
          settled_matches: settledMatches,

          series_exacts: seriesExacts,

          map_winner_hits: mapWinnerHits,
          settled_maps: settledMaps,
          exact_maps: exactMaps,

          bo1,
          bo3,
          bo5,
        },

        form: {
          recent: recentForm,

          last5,
          last10,

          current_streak: currentStreak,
          best_streak: bestStreak,

          best_match: bestMatch
            ? {
              match_id: Number(bestMatch.match_id),
              match_no:
                bestMatch.match_no !== null ? Number(bestMatch.match_no) : null,
              team_a: bestMatch.team_a,
              team_b: bestMatch.team_b,
              points: Number(bestMatch.points || 0),
            }
            : null,
        },

        comparison: {
          rank,
          participant_count: participantCount,
          top_percent: topPercentGracza,

          user: {
            winner_accuracy: percentageNumber(winnerHits, settledMatches),

            exact_accuracy: percentageNumber(seriesExacts, settledMatches),

            average_points: Number(averagePoints.toFixed(2)),

            total_points: totalPoints,
          },

          community: {
            winner_accuracy: percentageNumber(
              communityWinnerHits,
              communitySettledMatches,
            ),

            exact_accuracy: percentageNumber(
              communitySeriesExacts,
              communitySettledMatches,
            ),

            average_points: Number(communityAveragePoints.toFixed(2)),

            average_total_points: Number(communityAverageTotalPoints.toFixed(2)),

            settled_predictions: communitySettledMatches,
          },
        },

        analysis: {
          team_stats: teamStats,
          map_accuracy: mapAccuracy,
          community: communityAnalysis,
        },

        style: {
          profile: style,
          contrarian: contrarianStats,
          settled_matches: settledMatches,
        },

        trends,
      });
    } catch (err) {
      console.error("MY STATS ERROR:", err);

      res.status(500).json({
        error: "My stats load failed",
      });
    }
  });
}
