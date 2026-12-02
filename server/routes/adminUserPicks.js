// Administrator wpisuje typ ZA GRACZA.
//
// PO CO TO ISTNIEJE. Mecze bywają opóźnione: w systemie stoi godzina
// z harmonogramu, a poprzednie spotkanie się przeciąga. Typowanie zamyka
// się o godzinie z harmonogramu, więc gracz, który czeka na faktyczny
// początek, zastaje zamknięte okno. Zwykle wystarczy odblokować mecz
// (`POST /api/matches/:id/lock` z trybem `unlock`) i ludzie typują sami.
//
// Ta trasa jest na przypadek, w którym tamto nie wystarcza: gracz podał
// swój typ na Discordzie, okno się zamknęło, a otwarcie go wszystkim
// dałoby przewagę tym, którzy wiedzą już więcej.
//
// CZYM RÓŻNI SIĘ OD TRASY GRACZA. Wyłącznie bramkami. Reguły poprawności
// (matchPredictionInput.js) i sam zapis (matchPredictionStore.js) są te
// same co do bajtu - dlatego stoją we wspólnych modułach. Admin świadomie
// omija trzy rzeczy, których gracz ominąć nie może:
//
//   - blokadę meczu i deadline fazy - po to ta trasa jest;
//   - sprawdzenie członkostwa w serwerze przez sesję - bo sesja jest
//     admina, a typ jest czyjś.
//
// CZEGO NIE OMIJA, CELOWO:
//
//   - mecz MUSI należeć do turnieju z adresu. Bez tego administrator
//     jednego serwera wpisywałby typy w meczach drugiego, podając sam
//     identyfikator meczu. Serwis obsługuje dwie społeczności i to nie
//     jest teoretyczne;
//   - gracz MUSI być w tym serwisie znany. Literówka w identyfikatorze
//     stworzyłaby w klasyfikacji ducha, którego nikt nie potrafi nazwać;
//   - typ musi być poprawny tak samo jak typ gracza - admin nie może
//     zapisać wyniku, którego punktowanie nie umie policzyć.
//
// KAŻDE UŻYCIE ZOSTAWIA ŚLAD w `tournament_audit_log`: kto wpisał, komu,
// na którym meczu, co było przedtem i co jest teraz. To jest jedyna trasa
// w serwisie, którą da się zmienić czyjąś pozycję w klasyfikacji bez jego
// wiedzy, więc dziennik nie jest tu ozdobą.
//
// PRZELICZENIE PUNKTÓW. Typ wpisany na mecz, który ma już wynik, nie
// punktuje sam z siebie - punkty powstają przy wpisywaniu wyniku. Dlatego
// po takim zapisie wołamy recalculateMatchPoints, które przelicza mecz
// i przebudowuje klasyfikację. Przy meczu bez wyniku nie ma czego liczyć
// i zostaje to pominięte.

import { parseMatchPredictionBody } from "../lib/matchPredictionInput.js";
import { saveMatchPrediction } from "../lib/matchPredictionStore.js";
import { wygladaJakDiscordId, znajdzNazweGracza } from "../lib/knownUser.js";

/** Krótki opis typu do dziennika - mieści się w kolumnie na 64 znaki. */
function doDziennika(matchId, userId, opis) {
  return `m${matchId} u${userId} ${opis}`;
}

export function registerAdminUserPickRoutes(
  app,
  {
    pool,
    requireGuildAdmin,
    guildIdFromEventSlug,
    runInTransaction,
    recalculateMatchPoints,
    logTournamentAction,
    findNameFromPicks,
  },
) {
  app.post(
    "/api/events/:slug/admin/users/:userId/matches/:matchId/prediction",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { slug, userId, matchId } = req.params;

        if (!wygladaJakDiscordId(userId)) {
          return res.status(400).json({
            error: "Nieprawidłowy identyfikator gracza.",
            code: "server.badUserId",
          });
        }

        // ============================================
        // MECZ Z TEGO TURNIEJU
        // ============================================
        //
        // Złączenie po slugu, a nie samo `WHERE m.id = ?`: uprawnienia są
        // rozstrzygane z turnieju w adresie, więc mecz musi do niego należeć.
        //
        // CAST NA guild_id NIE JEST OZDOBĄ. Ta kolumna ma w bazie TRZY różne
        // kolacje, zależnie od tabeli (utf8mb4_0900_ai_ci, _general_ci,
        // _unicode_ci). Porównanie `e.guild_id = m.guild_id` wprost kończy
        // się błędem 1267 "Illegal mix of collations" - sprawdzone na żywym
        // serwerze: trasa oddawała 500 na KAŻDE żądanie, a testy na atrapach
        // tego nie widziały, bo atrapa nie ma kolacji. Ten sam zabieg stoi
        // w server/lib/participants.js i wszędzie, gdzie guild_id albo
        // user_id spotykają się z innej tabeli.

        const [[match]] = await pool.query(
          `
          SELECT
            m.id,
            m.guild_id,
            m.event_id,
            m.best_of,
            m.team_a,
            m.team_b,
            m.match_no,
            e.is_archived
          FROM matches m
          JOIN events e
            ON e.id = m.event_id
           AND CAST(e.guild_id AS CHAR CHARACTER SET utf8mb4)
                 COLLATE utf8mb4_unicode_ci
             = CAST(m.guild_id AS CHAR CHARACTER SET utf8mb4)
                 COLLATE utf8mb4_unicode_ci
          WHERE m.id = ?
            AND e.slug = ?
          LIMIT 1
          `,
          [matchId, slug],
        );

        if (!match) {
          return res.status(404).json({
            error: "Nie znaleziono meczu w tym turnieju.",
            code: "server.matchNotFound",
          });
        }

        // ============================================
        // CZY ZNAMY TEGO GRACZA
        // ============================================

        const nazwa = await znajdzNazweGracza({
          pool,
          findNameFromPicks,
          eventId: match.event_id,
          userId,
        });

        if (!nazwa) {
          return res.status(404).json({
            error:
              "Nie znam tego gracza - nie ma ani jednego typu, ani profilu " +
              "na stronie. Sprawdź identyfikator.",
            code: "server.unknownUser",
          });
        }

        // ============================================
        // CO BYŁO PRZEDTEM
        // ============================================
        //
        // Czytane PRZED zapisem, dla dziennika. Bez tego wpis mówiłby tylko,
        // co jest teraz - a przy sporze liczy się właśnie to, co zniknęło.

        const [[poprzedni]] = await pool.query(
          `
          SELECT pred_a, pred_b
          FROM match_predictions
          WHERE guild_id = ?
            AND event_id = ?
            AND match_id = ?
            AND user_id = ?
          LIMIT 1
          `,
          [match.guild_id, match.event_id, match.id, userId],
        );

        // ============================================
        // POPRAWNOŚĆ TYPU - te same reguły co u gracza
        // ============================================

        const bestOf = Number(match.best_of || 1);

        const wejscie = parseMatchPredictionBody({ body: req.body, bestOf });

        if (!wejscie.ok) {
          return res.status(wejscie.status).json(wejscie.odpowiedz);
        }

        const { predA, predB, bo1ExactA, bo1ExactB, mapPicks } = wejscie;

        // ============================================
        // ZAPIS
        // ============================================

        await saveMatchPrediction({
          pool,
          runInTransaction,
          match,
          userId,
          bestOf,
          predA,
          predB,
          bo1ExactA,
          bo1ExactB,
          mapPicks,
        });

        // ============================================
        // DZIENNIK
        // ============================================

        const przedtem = poprzedni
          ? `${poprzedni.pred_a}:${poprzedni.pred_b}`
          : "brak";

        await logTournamentAction({
          guildId: match.guild_id,
          actorId: req.session?.user?.id,
          action: "pick_for_user",
          oldValue: doDziennika(match.id, userId, przedtem),
          newValue: doDziennika(match.id, userId, `${predA}:${predB}`),
        });

        // ============================================
        // PUNKTY
        // ============================================
        //
        // Mecz z wynikiem ma już policzone punkty wszystkich, którzy typowali
        // przed zamknięciem. Nowy typ nie dołoży się do nich sam - punkty
        // powstają przy wpisywaniu wyniku, nie przy typowaniu.
        //
        // ALE NIE NA TURNIEJU ZARCHIWIZOWANYM. recalculateMatchPoints woła
        // rebuildEventLeaderboard, czyli przelicza CAŁĄ klasyfikację turnieju
        // od nowa - a klasyfikacje zakończonych turniejów nie odtwarzają się
        // dziś ze swoich źródeł. Zmierzone na IEM Cologne: zapisana tabela
        // różni się od przeliczonej o 108 punktów. Przeliczenie przy okazji
        // wpisania jednego typu podmieniłoby zapisane wyniki wyliczonymi
        // i ruszyło miejsca ludziom, których ten typ w ogóle nie dotyczy.
        //
        // Typ zapisuje się normalnie - zmienia się tylko to, że nikt nie
        // dostaje za niego punktów. Odpowiedź mówi o tym wprost, żeby panel
        // mógł to pokazać, a nie żeby admin się domyślał.

        const [[wynik]] = await pool.query(
          `
          SELECT match_id
          FROM match_results
          WHERE guild_id = ?
            AND event_id = ?
            AND match_id = ?
          LIMIT 1
          `,
          [match.guild_id, match.event_id, match.id],
        );

        const zarchiwizowany = Number(match.is_archived) === 1;

        const przeliczone = Boolean(wynik) && !zarchiwizowany;

        if (przeliczone) {
          await recalculateMatchPoints(
            pool,
            match.guild_id,
            match.event_id,
            match.id,
            bestOf,
          );
        }

        return res.json({
          ok: true,

          // Panel pokazuje to w potwierdzeniu, żeby admin widział, komu
          // i co zapisał - przy wpisywaniu z listy łatwo kliknąć obok.
          gracz: { user_id: String(userId), nazwa },

          mecz: {
            id: Number(match.id),
            match_no: match.match_no,
            team_a: match.team_a,
            team_b: match.team_b,
            best_of: bestOf,
          },

          prediction: {
            series: { pred_a: predA, pred_b: predB },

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

          poprzedni: przedtem,

          // Mówi panelowi, czy klasyfikacja właśnie się zmieniła.
          punktyPrzeliczone: przeliczone,

          // ...i czy NIE zmieniła się dlatego, że turniej jest zamknięty.
          zarchiwizowany,
        });
      } catch (err) {
        console.error("ADMIN PICK FOR USER ERROR:", err);

        return res.status(500).json({
          error: "Nie udało się zapisać typu.",
          code: "server.pickSaveFailed",
        });
      }
    },
  );
}
