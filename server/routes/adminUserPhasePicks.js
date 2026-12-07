// Administrator wpisuje typ FAZOWY za gracza.
//
// POST /api/events/:slug/admin/users/:userId/phases/:phase/prediction
//
// `:phase` to stage1 | stage2 | stage3 | playin | playoffs | doubleelim | mvp
//
// Bliźniacza do adminUserPicks.js, tylko dla drugiego rodzaju typów.
// Typ meczowy to wynik jednego spotkania; typ fazowy to lista drużyn -
// kto pójdzie 3-0, kto awansuje, kto wygra turniej - i te dwie rzeczy
// żyją w zupełnie innych tabelach.
//
// CZYM RÓŻNI SIĘ OD TRASY GRACZA. Tym samym, czym tamta: wyłącznie
// bramkami. Reguły liczebności (sprawdzTyp), reguły drabinki playoffów
// i kontrola rosteru obowiązują TAK SAMO - admin nie może zapisać typu,
// którego punktowanie nie umie policzyć. Omija jedynie deadline fazy
// i sprawdzenie członkostwa przez sesję, bo sesja jest admina, a typ
// jest czyjś.
//
// NAZWY GRUP SĄ TE SAME, CO W KONFIGURACJI TURNIEJU, bo to one jadą do
// sprawdzTyp:
//
//   stage1/2/3   x3_0, x0_3, advancing
//   playin       teams
//   playoffs     semifinalists, finalists, winner, third
//   doubleelim   upperFinalA, lowerFinalA, upperFinalB, lowerFinalB
//   mvp          candidate_id (liczba, nie lista)
//
// PUNKTY. Tak jak przy meczach: typ dopisany po ogłoszeniu wyniku fazy nie
// punktuje sam z siebie. Jeśli wynik tej fazy jest już w bazie, wołamy
// calculateScores, które przelicza punkty faz całego turnieju. Różnica
// wobec meczów jest taka, że tam dało się przeliczyć JEDEN mecz, a tu
// przeliczany jest cały turniej - bo tak właśnie robi to trasa ogłaszająca
// wynik fazy i nie ma sensu mieć na to drugiej, własnej drogi.
//
// KAŻDE UŻYCIE ZOSTAWIA ŚLAD w tournament_audit_log.

import {
  FAZY_TYPOW,
  savePhasePrediction,
  saveMvpPrediction,
  sprawdzDrabinke,
  znanaFaza,
} from "../lib/phasePredictionStore.js";

import { wygladaJakDiscordId, znajdzNazweGracza } from "../lib/knownUser.js";

/** Lista nazw drużyn z tego, co przyszło - zawsze tablica napisów. */
function listaNazw(wartosc) {
  if (Array.isArray(wartosc)) {
    return wartosc.map((x) => String(x).trim()).filter(Boolean);
  }

  if (typeof wartosc === "string" && wartosc.trim()) {
    return [wartosc.trim()];
  }

  return [];
}

/** Krótki opis do dziennika - kolumna ma 64 znaki. */
function doDziennika(faza, userId, opis) {
  return `${faza} u${userId} ${opis}`.slice(0, 64);
}

export function registerAdminUserPhasePickRoutes(
  app,
  {
    pool,
    requireGuildAdmin,
    guildIdFromEventSlug,
    getPhaseLimits,
    sprawdzTyp,
    loadAllGuildTeamNames,
    calculateScores,
    logTournamentAction,
    findNameFromPicks,
  },
) {
  app.post(
    "/api/events/:slug/admin/users/:userId/phases/:phase/prediction",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { slug, userId, phase } = req.params;

        if (!wygladaJakDiscordId(userId)) {
          return res.status(400).json({
            error: "Nieprawidłowy identyfikator gracza.",
            code: "server.badUserId",
          });
        }

        if (phase !== "mvp" && !znanaFaza(phase)) {
          return res.status(400).json({
            error: "Nieznana faza typowania.",
            code: "server.unknownPhase",
          });
        }

        // ============================================
        // TURNIEJ ZE SLUGA
        // ============================================

        const [[event]] = await pool.query(
          "SELECT id, guild_id, name, is_archived FROM events WHERE slug = ? LIMIT 1",
          [slug],
        );

        if (!event) {
          return res.status(404).json({
            error: "Nie znaleziono turnieju.",
            code: "server.eventNotFound",
          });
        }

        // ============================================
        // CZY ZNAMY TEGO GRACZA
        // ============================================

        const nazwa = await znajdzNazweGracza({
          pool,
          findNameFromPicks,
          eventId: event.id,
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
        // MVP - inny kształt niż reszta
        // ============================================

        if (phase === "mvp") {
          const candidateId = Number(req.body?.candidate_id);

          if (!Number.isInteger(candidateId) || candidateId <= 0) {
            return res.status(400).json({
              error: "Nieprawidłowy kandydat MVP.",
              code: "server.badMvpCandidate",
            });
          }

          // Kandydat musi należeć do TEGO TURNIEJU i być aktywny.
          //
          // Wcześniej stało tu samo guild_id, a komentarz obiecywał, że to
          // blokuje głos na kogoś z innego turnieju - nie blokowało.
          // Serwer ma wiele turniejów, a każdy ma własne wiersze dla tego
          // samego gracza, więc sprawdzenie po serwerze przepuszczało
          // dokładnie ten przypadek, przed którym miało chronić.
          const [[kandydat]] = await pool.query(
            `
            SELECT id, nickname
            FROM mvp_candidates
            WHERE id = ?
              AND guild_id = ?
              AND event_id = ?
              AND is_active = 1
            LIMIT 1
            `,
            [candidateId, event.guild_id, event.id],
          );

          if (!kandydat) {
            return res.status(404).json({
              error: "Nie znaleziono aktywnego kandydata MVP.",
              code: "server.mvpCandidateNotFound",
            });
          }

          const [[poprzedniMvp]] = await pool.query(
            `
            SELECT candidate_id
            FROM mvp_predictions
            WHERE guild_id = ? AND event_id = ? AND user_id = ?
            LIMIT 1
            `,
            [event.guild_id, event.id, userId],
          );

          await saveMvpPrediction({
            pool,
            guildId: event.guild_id,
            eventId: event.id,
            userId,
            username: nazwa,
            candidateId,
          });

          await logTournamentAction({
            guildId: event.guild_id,
            actorId: req.session?.user?.id,
            action: "phase_pick_for_user",
            oldValue: doDziennika(
              "mvp",
              userId,
              poprzedniMvp ? `k${poprzedniMvp.candidate_id}` : "brak",
            ),
            newValue: doDziennika("mvp", userId, `k${candidateId}`),
          });

          return res.json({
            ok: true,
            gracz: { user_id: String(userId), nazwa },
            faza: "mvp",
            prediction: { candidate_id: candidateId, nickname: kandydat.nickname },

            // MVP punktuje sie przy oglaszaniu wyniku MVP, nie tutaj.
            punktyPrzeliczone: false,
            zarchiwizowany: Number(event.is_archived) === 1,
          });
        }

        // ============================================
        // FAZY DRUŻYNOWE
        // ============================================

        const opis = FAZY_TYPOW[phase];

        const grupy = Object.keys(opis.kolumny);

        const wybory = {};

        for (const grupa of grupy) {
          wybory[grupa] = listaNazw(req.body?.[grupa]);
        }

        // --- liczebność grup, z konfiguracji TEGO turnieju ---

        const limity = await getPhaseLimits(
          pool,
          event.guild_id,
          event.id,
          phase,
        );

        const walidacja = sprawdzTyp(phase, limity, wybory);

        if (!walidacja.ok) {
          return res.status(400).json({
            error: walidacja.blad,
            code: "server.badPhasePick",
          });
        }

        // --- hierarchia drabinki, tylko playoffy ---

        if (phase === "playoffs") {
          const blad = sprawdzDrabinke({
            semifinalists: wybory.semifinalists,
            finalists: wybory.finalists,
            winner: wybory.winner[0] ?? null,
            third: wybory.third[0] ?? null,
          });

          if (blad) return res.status(400).json(blad);
        }

        // --- czy serwer w ogóle zna te drużyny ---
        //
        // SŁOWNIK CAŁEGO SERWERA, nie roster turnieju - inaczej niż u gracza.
        //
        // Gracz typuje bieżący etap, więc jego lista jest słusznie wąska.
        // Admin poprawia także etapy zamknięte, a typ na pierwszy etap Swiss
        // z natury zawiera drużyny, których w turnieju już nie ma.
        //
        // Zmierzone na PGL Major Singapore 2026 (2026-12-02): roster
        // turnieju w `event_teams` ma 16 drużyn, bo jest PRZYCINANY w miarę
        // odpadania; typ gracza na Stage 1 ma 10 drużyn, z czego OSIEM jest
        // poza tym rosterem - a wszystkie dziesięć siedzi w słowniku
        // serwera. Zapis tego samego typu z powrotem kończył się więc
        // odmową, choć gracz wpisał go legalnie przy otwartym etapie.
        //
        // Literówkę ta kontrola nadal łapie - i to jest jedyny błąd, który
        // lista nazw może złapać.

        const wszystkie = grupy.flatMap((g) => wybory[g]);

        const dozwolone = await loadAllGuildTeamNames(pool, event.guild_id);

        const obce = [...new Set(wszystkie)].filter(
          (team) => !dozwolone.includes(team),
        );

        if (obce.length) {
          return res.status(400).json({
            error: `Te drużyny nie należą do tego turnieju: ${obce.join(", ")}.`,
            code: "server.teamsNotInEvent",
            teams: obce.join(", "),
          });
        }

        // --- co było przedtem, dla dziennika ---

        const [[poprzedni]] = await pool.query(
          `
          SELECT ${Object.values(opis.kolumny)
            .map((k) => `\`${k}\``)
            .join(", ")}
          FROM \`${opis.tabela}\`
          WHERE guild_id = ?
            AND event_id = ?
            AND user_id = ?
            ${opis.stage ? "AND stage = ?" : ""}
          LIMIT 1
          `,
          [
            event.guild_id,
            event.id,
            userId,
            ...(opis.stage ? [opis.stage] : []),
          ],
        );

        // --- zapis ---

        await savePhasePrediction({
          pool,
          faza: phase,
          guildId: event.guild_id,
          eventId: event.id,
          userId,
          username: nazwa,
          displayname: nazwa,
          wybory,
        });

        await logTournamentAction({
          guildId: event.guild_id,
          actorId: req.session?.user?.id,
          action: "phase_pick_for_user",
          oldValue: doDziennika(phase, userId, poprzedni ? "zmiana" : "brak"),
          newValue: doDziennika(phase, userId, `${wszystkie.length} druzyn`),
        });

        // ============================================
        // PUNKTY
        // ============================================
        //
        // Tylko gdy wynik tej fazy jest już ogłoszony - inaczej nie ma
        // z czym porównywać i calculateScores zapisałoby zera.

        const [[wynikFazy]] = await pool.query(
          `
          SELECT 1 AS jest
          FROM \`${opis.tabelaWynikow}\`
          WHERE event_id = ?
            ${opis.stage ? "AND stage = ?" : ""}
          LIMIT 1
          `,
          [event.id, ...(opis.stage ? [opis.stage] : [])],
        );

        // NIE NA TURNIEJU ZARCHIWIZOWANYM. calculateScores przelicza punkty
        // faz CAŁEGO turnieju i przebudowuje klasyfikację - a klasyfikacje
        // zakończonych turniejów nie odtwarzają się dziś ze swoich źródeł.
        // Zmierzone na IEM Cologne: zapisana tabela różni się od przeliczonej
        // o 108 punktów. Przeliczenie przy okazji jednego typu podmieniłoby
        // zapisane wyniki wyliczonymi i ruszyło miejsca ludziom, których ten
        // typ w ogóle nie dotyczy.
        //
        // Typ zapisuje się normalnie - nikt po prostu nie dostaje za niego
        // punktów, a odpowiedź mówi o tym wprost.
        const zarchiwizowany = Number(event.is_archived) === 1;

        const przeliczone = Boolean(wynikFazy) && !zarchiwizowany;

        if (przeliczone) {
          await calculateScores(event.guild_id, event.id);
        }

        return res.json({
          ok: true,
          gracz: { user_id: String(userId), nazwa },
          faza: phase,
          prediction: wybory,
          punktyPrzeliczone: przeliczone,
          zarchiwizowany,
        });
      } catch (err) {
        console.error("ADMIN PHASE PICK FOR USER ERROR:", err);

        return res.status(500).json({
          error: "Nie udało się zapisać typu.",
          code: "server.pickSaveFailed",
        });
      }
    },
  );
}
