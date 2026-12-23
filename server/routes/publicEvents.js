import { createArchiveCache } from "../lib/archiveCache.js";
import { buildOutcomeByEvent } from "../lib/outcome.js";
import { POLA_ODCZYTU, czytajTypy } from "../lib/doubleElimPicks.js";
import { brakTurnieju } from "../lib/eventResponses.js";

// Publiczna lista eventow i wyniki pojedynczej fazy.
//
// Lista NIE filtruje po stanie turnieju: zwraca wszystko, oznaczajac tylko,
// czy event jest otwarty na typowanie. Wczesniej strona miala jedyna liste
// filtrowana przez is_active = 1, wiec zamkniety turniej z niej wypadal -
// jego podstrony dzialaly dalej, ale nie bylo do nich z UI zadnego linku.
// Podzial na sekcje robi frontend.

export function registerPublicEventRoutes(
  app,
  {
    getKnownGuildInfo,
    calculateScores,
    exportClassification,
    isGuildMember,
    pool,
    requireGuildAdmin,
    getPhaseSlots,
  },
) {
  // Gotowe archiwa trzymane w pamięci procesu - patrz lib/archiveCache.js.
  // Klucz to identyfikator turnieju, bo slug da się zmienić, a plik dotyczy
  // konkretnego wiersza w events.
  const archiwa = createArchiveCache({
    generate: (klucz) => {
      const [guildId, eventId] = String(klucz).split(":");

      return exportClassification({ guildId, eventId: Number(eventId) });
    },
  });

  app.get("/api/public/events", async (req, res) => {
    try {
      // TRZY ZAPYTANIA, JEDNA FALA. Wynik i typy playoffów dochodzą po to,
      // żeby zakończony turniej mógł powiedzieć o sobie jedno zdanie:
      // kto wygrał i ilu to przewidziało. Lista pokazywała dotąd same nazwy.
      //
      // Bez WHERE po turnieju - wierszy wyników są trzy, a typów playoffów
      // 366 w całej bazie. Filtrowanie per event znaczyłoby tyle zapytań,
      // ile turniejów, czyli tyle podróży do bazy po dane, które mieszczą
      // się w jednej.
      const [[rows], [wyniki], [typyPlayoffow], [logotypy]] = await Promise.all([
        pool.query(
        `
        SELECT
          e.id,
          e.guild_id,
          e.name,
          e.slug,
          e.phase,
          e.status,
          e.is_open,
          e.is_active,
          e.is_archived,
          e.created_at,

          (e.status = 'OPEN' AND e.is_open = 1 AND e.is_active = 1) AS is_live,

          (
            SELECT COUNT(*)
            FROM matches m
            WHERE m.event_id = e.id
          ) AS matches_count,

          (
            SELECT COUNT(DISTINCT lb.user_id)
            FROM leaderboard lb
            WHERE lb.event_id = e.id
          ) AS participants

        FROM events e
        ORDER BY e.id DESC
        `,
        ),

        pool.query(
          `SELECT event_id, correct_semifinalists, correct_finalists,
                  correct_winner, correct_third_place_winner
             FROM playoffs_results
            WHERE active = 1`,
        ),

        pool.query(
          `SELECT event_id, winner, finalists, semifinalists
             FROM playoffs_predictions`,
        ),

        pool.query(
          `SELECT name_key, logo_url FROM team_logos WHERE logo_url IS NOT NULL`,
        ),
      ]);

      const skroty = buildOutcomeByEvent(wyniki, typyPlayoffow, {
        logos: logotypy,
      });

      return res.json({
        events: rows.map((row) => ({
          id: Number(row.id),
          guild_id: row.guild_id,
          name: row.name,
          slug: row.slug,
          phase: row.phase,
          status: row.status,
          is_live: Boolean(Number(row.is_live)),
          is_archived: Boolean(Number(row.is_archived)),
          matches_count: Number(row.matches_count || 0),
          participants: Number(row.participants || 0),
          created_at: row.created_at,
          guild: getKnownGuildInfo(row.guild_id),

          // null dla turnieju bez rozstrzygniętych playoffów - kafelek
          // pokazuje wtedy to, co dotąd, bez pustego miejsca po mistrzu.
          outcome: skroty.get(Number(row.id)) ?? null,
        })),
      });
    } catch (err) {
      console.error("PUBLIC EVENTS ERROR:", err);

      return res.status(500).json({
        error: "Nie udalo sie pobrac listy turniejow.",
      });
    }
  });

  // PUBLICZNE WYNIKI FAZY + TYP GRACZA
  //
  // Wszystkie GET-y z wynikami faz (/api/events/:slug/{swiss,playoffs,playin,
  // doubleelim}-results) sa za requireGuildAdmin, wiec po zamknieciu fazy gracz
  // nie mial gdzie zobaczyc oficjalnego wyniku ani tego, czy trafil. Widzial
  // wylacznie swoj zapisany typ.
  //
  // Jeden endpoint na wszystkie fazy zamiast czterech blizniaczych - ksztalt
  // odpowiedzi jest wspolny: oficjalny wynik, typ gracza, punkty.
  const PHASE_RESULT_KINDS = {
    stage1: "swiss",
    stage2: "swiss",
    stage3: "swiss",
    playoffs: "playoffs",
    playin: "playin",
    doubleelim: "doubleelim",
  };

  // Typy trzymane sa jako tekst "A, B, C" - ta sama normalizacja co w
  // calculateScores (cleanList), zeby trafienia liczyly sie identycznie.
  function splitTeamList(value) {
    if (!value) return [];

    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      // zwykly CSV
    }

    return String(value)
      .replace(/[[\]"]+/g, "")
      .split(/[;,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  app.get("/api/public/events/:slug/phase-results/:phase", async (req, res) => {
    try {
      const { slug, phase } = req.params;
      const userId = req.session?.user?.id || null;

      const kind = PHASE_RESULT_KINDS[phase];

      if (!kind) {
        return res.status(400).json({
          error: "Nieznana faza turnieju.",
        });
      }

      const [[event]] = await pool.query(
        "SELECT id, guild_id, name, slug FROM events WHERE slug = ? LIMIT 1",
        [slug],
      );

      if (!event) {
        return brakTurnieju(res);
      }

      // Typ i punkty sa prywatne - pokazujemy je wylacznie zalogowanemu
      // czlonkowi tej gildii. Sam oficjalny wynik jest publiczny.
      const czlonek = Boolean(
        userId && isGuildMember(req.session.user, event.guild_id),
      );

      let results = null;
      let prediction = null;

      // Te same dane po KLUCZU SLOTU - jedyna postac, ktora uniesie slot
      // bez wlasnej kolumny w bazie. Puste dla faz innych niz doubleelim.
      let resultsSloty = null;
      let predictionSloty = null;
      let points = null;

      if (kind === "swiss") {
        const [[row]] = await pool.query(
          `SELECT correct_3_0, correct_0_3, correct_advancing
             FROM swiss_results
            WHERE guild_id = ? AND event_id = ? AND stage = ? AND active = 1
            ORDER BY id DESC LIMIT 1`,
          [event.guild_id, event.id, phase],
        );

        if (row) {
          results = {
            three_zero: splitTeamList(row.correct_3_0),
            zero_three: splitTeamList(row.correct_0_3),
            advancing: splitTeamList(row.correct_advancing),
          };
        }

        if (czlonek) {
          const [[pred]] = await pool.query(
            `SELECT pick_3_0, pick_0_3, advancing
               FROM swiss_predictions
              WHERE guild_id = ? AND event_id = ? AND user_id = ? AND stage = ?
              LIMIT 1`,
            [event.guild_id, event.id, userId, phase],
          );

          if (pred) {
            prediction = {
              three_zero: splitTeamList(pred.pick_3_0),
              zero_three: splitTeamList(pred.pick_0_3),
              advancing: splitTeamList(pred.advancing),
            };
          }

          const [[score]] = await pool.query(
            `SELECT points FROM swiss_scores
              WHERE guild_id = ? AND event_id = ? AND user_id = ? AND stage = ?
              LIMIT 1`,
            [event.guild_id, event.id, userId, phase],
          );

          if (score) points = Number(score.points || 0);
        }
      }

      if (kind === "playoffs") {
        const [[row]] = await pool.query(
          `SELECT correct_semifinalists, correct_finalists, correct_winner,
                  correct_third_place_winner
             FROM playoffs_results
            WHERE guild_id = ? AND event_id = ? AND active = 1
            ORDER BY id DESC LIMIT 1`,
          [event.guild_id, event.id],
        );

        if (row) {
          results = {
            semifinalists: splitTeamList(row.correct_semifinalists),
            finalists: splitTeamList(row.correct_finalists),
            winner: row.correct_winner || null,
            third_place_winner: row.correct_third_place_winner || null,
          };
        }

        if (czlonek) {
          const [[pred]] = await pool.query(
            `SELECT semifinalists, finalists, winner, third_place_winner
               FROM playoffs_predictions
              WHERE guild_id = ? AND event_id = ? AND user_id = ? LIMIT 1`,
            [event.guild_id, event.id, userId],
          );

          if (pred) {
            prediction = {
              semifinalists: splitTeamList(pred.semifinalists),
              finalists: splitTeamList(pred.finalists),
              winner: pred.winner || null,
              third_place_winner: pred.third_place_winner || null,
            };
          }

          const [[score]] = await pool.query(
            `SELECT points FROM playoffs_scores
              WHERE guild_id = ? AND event_id = ? AND user_id = ? LIMIT 1`,
            [event.guild_id, event.id, userId],
          );

          if (score) points = Number(score.points || 0);
        }
      }

      if (kind === "playin") {
        const [[row]] = await pool.query(
          `SELECT correct_teams FROM playin_results
            WHERE guild_id = ? AND event_id = ? AND active = 1
            ORDER BY id DESC LIMIT 1`,
          [event.guild_id, event.id],
        );

        if (row) results = { teams: splitTeamList(row.correct_teams) };

        if (czlonek) {
          const [[pred]] = await pool.query(
            `SELECT teams FROM playin_predictions
              WHERE guild_id = ? AND event_id = ? AND user_id = ? LIMIT 1`,
            [event.guild_id, event.id, userId],
          );

          if (pred) prediction = { teams: splitTeamList(pred.teams) };

          const [[score]] = await pool.query(
            `SELECT points FROM playin_scores
              WHERE guild_id = ? AND event_id = ? AND user_id = ? LIMIT 1`,
            [event.guild_id, event.id, userId],
          );

          if (score) points = Number(score.points || 0);
        }
      }

      if (kind === "doubleelim") {
        const [[row]] = await pool.query(
          `SELECT ${POLA_ODCZYTU}
             FROM doubleelim_results
            WHERE guild_id = ? AND event_id = ? AND active = 1
            ORDER BY id DESC LIMIT 1`,
          [event.guild_id, event.id],
        );

        if (row) {
          // DWIE POSTACI TEJ SAMEJ RZECZY, celowo.
          //
          // `results` jest po NAZWACH KOLUMN i zostaje bez zmian, bo czytaja
          // je plaskie listy na stronie wyniku - kazdy zamkniety turniej ma
          // wygladac tak, jak wygladal. `resultsSloty` jest po KLUCZACH
          // SLOTOW i tylko ono uniesie slot, ktory wlasnej kolumny nie ma.
          resultsSloty = czytajTypy(row);

          results = {
            upper_final_a: resultsSloty.upperFinalA || [],
            lower_final_a: resultsSloty.lowerFinalA || [],
            upper_final_b: resultsSloty.upperFinalB || [],
            lower_final_b: resultsSloty.lowerFinalB || [],
          };
        }

        if (czlonek) {
          const [[pred]] = await pool.query(
            `SELECT ${POLA_ODCZYTU}
               FROM doubleelim_predictions
              WHERE guild_id = ? AND event_id = ? AND user_id = ? LIMIT 1`,
            [event.guild_id, event.id, userId],
          );

          if (pred) {
            predictionSloty = czytajTypy(pred);

            prediction = {
              upper_final_a: predictionSloty.upperFinalA || [],
              lower_final_a: predictionSloty.lowerFinalA || [],
              upper_final_b: predictionSloty.upperFinalB || [],
              lower_final_b: predictionSloty.lowerFinalB || [],
            };
          }

          const [[score]] = await pool.query(
            `SELECT points FROM doubleelim_scores
              WHERE guild_id = ? AND event_id = ? AND user_id = ? LIMIT 1`,
            [event.guild_id, event.id, userId],
          );

          if (score) points = Number(score.points || 0);
        }
      }

      // SLOTY IDA RAZEM Z WYNIKIEM, bo drabinka musi wiedziec, ktory slot
      // wchodzi do ktorej rundy - a tego nie da sie wyczytac z samych
      // czterech list druzyn. Wlasny try/catch: nieudany odczyt konfiguracji
      // ma zostawic plaski widok wyniku, a nie schowac caly oficjalny wynik.
      let sloty = [];

      try {
        if (typeof getPhaseSlots === "function") {
          sloty = await getPhaseSlots(pool, event.guild_id, event.id, phase);
        }
      } catch (err) {
        console.error("PHASE SLOTS ERROR:", err);
      }

      return res.json({
        event: { id: event.id, name: event.name, slug: event.slug },
        phase,
        kind,
        published: Boolean(results),
        results,
        prediction,
        points,
        sloty,

        // Po kluczu slotu - drabinka czyta to, bo slot moze nie miec
        // wlasnej kolumny. `results` i `prediction` zostaja dla plaskich
        // list, ktore czytaja nazwy kolumn.
        resultsSloty,
        predictionSloty,
      });
    } catch (err) {
      console.error("PHASE RESULTS ERROR:", err);

      return res.status(500).json({
        error: "Nie udalo sie pobrac wynikow fazy.",
      });
    }
  });

  // ARCHIWUM TURNIEJU (.xlsx)
  //
  // Ten sam komplet danych, który dotąd admin pobierał z panelu: 14 arkuszy
  // z klasyfikacją, typami graczy w każdej fazie, meczami i mapami.
  //
  // WYŁĄCZNIE dla turniejów zarchiwizowanych, i to nie jest ostrożność na
  // wyrost. exportClassification woła na wejściu calculateScores, a to ma
  // dwanaście zapytań piszących. Dla turnieju zarchiwizowanego liczenie
  // punktów pomija się i nic nie zapisuje (patrz handlers/matches/
  // calculateScores.js) - więc archiwizacja jest tutaj granicą między
  // odczytem a możliwością wywołania przeliczania punktów przez kogokolwiek
  // z internetu, bez logowania.
  //
  // Admin, który chce wyeksportować turniej jeszcze trwający, ma do tego
  // swoją trasę w eventCleanup.js - tam przeliczenie jest zamierzone.
  app.get("/api/public/events/:slug/archive.xlsx", async (req, res) => {
    try {
      const { slug } = req.params;

      const [[event]] = await pool.query(
        `
        SELECT id, guild_id, name, slug, is_archived
        FROM events
        WHERE slug = ?
        LIMIT 1
        `,
        [slug],
      );

      if (!event) {
        return res.status(404).json({
          error: "Nie ma takiego turnieju.",
          code: "server.noSuchEvent",
        });
      }

      if (Number(event.is_archived) !== 1) {
        return res.status(409).json({
          error:
            "Archiwum powstaje po zakończeniu turnieju. Ten jeszcze trwa.",
          code: "server.archiveNotReady",
        });
      }

      const bufor = await archiwa.get(`${event.guild_id}:${event.id}`);

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );

      // Nazwa pliku ze sluga, nie z nazwy turnieju: nazwa ma spacje,
      // polskie znaki i dwukropki, a to wszystko psuje nagłówek.
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="pickem-${event.slug}.xlsx"`,
      );

      return res.send(bufor);
    } catch (err) {
      console.error("PUBLIC ARCHIVE ERROR:", err);

      return res.status(500).json({
        error: "Nie udało się przygotować archiwum.",
        code: "server.archiveFailed",
      });
    }
  });
}
