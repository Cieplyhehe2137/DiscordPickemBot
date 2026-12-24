const {
  logInfo: baseLogInfo,
  logDebug: baseLogDebug,
  logWarn: baseLogWarn,
  logError: baseLogError,
} = require("../../utils/logger");

const { withGuild } = require("../../utils/guildContext");
const {
  computeSeriesPoints,
  computeMapPoints,
  computeMapOrderBonus,
  isSeriesHit,
} = require("../../utils/matchScoring");
const { getActiveEventId } = require("../../utils/getOpenEventId");
const { parseTeamList } = require("../../utils/teamList");
const rebuildEventLeaderboard = require("../../services/rebuildEventLeaderboard");
const SCORING = require("../../rules/scoring");
const {
  getPhaseSlots,
  pickableSlots,
  stawkaSlotu,
} = require("../../utils/eventPickemConfig");
const { czytajTypy } = require("../../utils/doubleElimPicks");

function logInfo(scope, message, meta = {}) {
  baseLogInfo(message, {
    ...meta,
    extra: {
      ...(meta.extra || {}),
      scope,
    },
  });
}

// Ta sama otoczka co dla logInfo - scope idzie do `extra`, zeby zapis byl
// jednakowy w calym pliku.
function logDebug(scope, message, meta = {}) {
  baseLogDebug(message, {
    ...meta,
    extra: {
      ...(meta.extra || {}),
      scope,
    },
  });
}

function logWarn(scope, message, meta = {}) {
  baseLogWarn(message, {
    ...meta,
    extra: {
      ...(meta.extra || {}),
      scope,
    },
  });
}

function logError(scope, message, meta = {}) {
  baseLogError(message, null, {
    guildId: meta.guildId || null,
    userId: meta.userId || null,
    command: meta.command || null,
    customId: meta.customId || null,
    eventId: meta.eventId || null,
    phase: meta.phase || null,
    stack: meta.stack || null,
    extra: {
      ...(meta.extra || {}),
      scope,
      errorMessage: meta.message || null,
    },
  });
}

// Przeniesione do utils/teamList.js, bo tym samym podzialem widok
// "Moje typy" POKAZUJE to, co ta funkcja PUNKTUJE - dwie kopie rozjechalyby
// sie po cichu.
const cleanList = parseTeamList;

async function resolveEventId(pool, guildId, preferredEventId) {
  if (preferredEventId) return preferredEventId;

  const activeId = await getActiveEventId(pool, guildId);
  if (activeId) return activeId;

  const [matchRows] = await pool.query(
    `
    SELECT event_id
    FROM matches
    WHERE guild_id = ?
      AND event_id IS NOT NULL
    ORDER BY id DESC
    LIMIT 1
    `,
    [guildId],
  );

  return matchRows?.[0]?.event_id || null;
}

module.exports = async function calculateScores(guildId, eventId) {
  if (!guildId) {
    throw new Error("calculateScores requires guildId");
  }

  // Zwracamy wynik z withGuild, żeby wywołujący mógł sprawdzić, czy
  // przeliczanie faktycznie się odbyło, czy zostało pominięte.
  return withGuild({ guildId }, async ({ pool, guildId }) => {
    eventId = await resolveEventId(pool, guildId, eventId).catch(() => null);

    if (!eventId) {
      logWarn(
        "scores",
        "No eventId resolved, score calculation aborted to prevent mixed event data",
        {
          guildId,
          eventId: null,
        },
      );
      return;
    }

    // Zarchiwizowanego turnieju nie przeliczamy. Zasady punktacji map zmieniły
    // się po IEM Cologne 2026 (commit 60008a5: wcześniej "idealnie albo zero",
    // teraz 3/2/1/0 wg odchylenia), więc ponowne przeliczenie starego eventu
    // policzyłoby go NOWYMI regułami i przepisało zamknięty ranking. Na realnych
    // danych Cologne oznaczałoby to zmianę punktów u 221 z 373 graczy i inne
    // podium - zwycięzca spadłby na 5. miejsce.
    //
    // Blokada siedzi tutaj, a nie w endpoincie, bo przeliczanie wołają cztery
    // ścieżki: przycisk w panelu, przycisk na Discordzie, eksport klasyfikacji
    // ORAZ komenda /miejsce, której używają zwykli gracze. Zabezpieczenie
    // wyłącznie endpointu chroniłoby jedną z czterech.
    const [[archiwalny]] = await pool.query(
      "SELECT is_archived, name FROM events WHERE id = ? AND guild_id = ? LIMIT 1",
      [eventId, guildId],
    );

    // Pomijamy, a NIE rzucamy wyjątkiem: przeliczanie wołają też ścieżki tylko
    // do odczytu (eksport klasyfikacji, komenda /miejsce zwykłego gracza),
    // które muszą dalej działać na zarchiwizowanym turnieju - po prostu na
    // zapisanych już punktach. Wywołania świadome (przycisk w panelu, przycisk
    // na Discordzie) sprawdzają zwrócony status i informują admina.
    if (archiwalny && Number(archiwalny.is_archived) === 1) {
      logWarn("scores", "Skipping score calculation for archived event", {
        guildId,
        eventId,
        extra: { eventName: archiwalny.name },
      });

      return {
        skipped: true,
        reason: "EVENT_ARCHIVED",
        eventId,
        eventName: archiwalny.name,
      };
    }

    logInfo("scores", "=== SCORE RUN START ===", {
      guildId,
      eventId,
    });

    // Kasowanie przeniesione do poszczególnych faz.
    //
    // Wcześniej stały tu DELETE na wszystkich sześciu tabelach punktowych
    // i na leaderboard, wykonywane ZANIM cokolwiek zostało policzone. Faza
    // bez aktywnego wyniku była potem pomijana i zostawała pusta, choć miała
    // wcześniej policzone punkty. Tak z IEM Kraków 2026 zniknęło 1450 pkt za
    // fazy - ranking spadł z 7788 na 7706, a jedenastu graczy wypadło
    // z klasyfikacji.
    //
    // Teraz każda faza czyści swoje punkty dopiero wtedy, gdy ma wynik,
    // z którego policzy nowe. Klasyfikację kasuje i odbudowuje w całości
    // rebuildEventLeaderboard na końcu przebiegu.

    // SWISS
    try {
      const [rows] = await pool.query(
        `
  SELECT *
  FROM swiss_results
  WHERE guild_id = ?
    AND event_id = ?
    AND active = 1
  ORDER BY
    CASE stage
      WHEN 'stage1' THEN 1
      WHEN 'stage2' THEN 2
      WHEN 'stage3' THEN 3
      ELSE 99
    END ASC,
    id DESC
  `,
        [guildId, eventId],
      );

      if (!rows.length) {
        logDebug("scores", "No Swiss data, skipping phase", {
          guildId,
          eventId,
        });
      } else {
        await pool.query(
          `
          DELETE FROM swiss_scores
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );
      }

      for (const correct of rows) {
        const stage = correct.stage;

        const correct30 = cleanList(correct.correct_3_0);
        const correct03 = cleanList(correct.correct_0_3);
        const correctAdv = cleanList(correct.correct_advancing);

        const [preds] = await pool.query(
          `
          SELECT *
          FROM swiss_predictions
          WHERE guild_id = ?
            AND event_id = ?
            AND stage = ?
          `,
          [guildId, eventId, stage],
        );

        const scoreRows = [];

        for (const p of preds) {
          let score = 0;

          cleanList(p.pick_3_0).forEach((t) => {
            if (correct30.includes(t)) score += SCORING.SWISS.PICK_3_0;
          });

          cleanList(p.pick_0_3).forEach((t) => {
            if (correct03.includes(t)) score += SCORING.SWISS.PICK_0_3;
          });

          cleanList(p.advancing).forEach((t) => {
            if (correctAdv.includes(t)) score += SCORING.SWISS.ADVANCING;
          });

          scoreRows.push([
            guildId,
            eventId,
            p.user_id,
            stage,
            p.displayname || p.user_id,
            score,
          ]);
        }

        if (scoreRows.length) {
          await pool.query(
            `
            INSERT INTO swiss_scores
              (guild_id, event_id, user_id, stage, displayname, points)
            VALUES ?
            ON DUPLICATE KEY UPDATE
              displayname = VALUES(displayname),
              points = VALUES(points)
            `,
            [scoreRows],
          );
        }
      }

      logInfo("scores", "Swiss done", { guildId, eventId });
    } catch (e) {
      logError("scores", "Swiss failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    // PLAYOFFS
    try {
      const [rows] = await pool.query(
        `
        SELECT *
        FROM playoffs_results
        WHERE guild_id = ?
          AND event_id = ?
          AND active = 1
        ORDER BY id DESC
        LIMIT 1
        `,
        [guildId, eventId],
      );

      if (!rows.length) {
        logDebug("scores", "No Playoffs data, skipping phase", {
          guildId,
          eventId,
        });
      } else {
        await pool.query(
          `
          DELETE FROM playoffs_scores
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const correct = rows[0];

        const [preds] = await pool.query(
          `
          SELECT *
          FROM playoffs_predictions
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const scoreRows = [];

        for (const p of preds) {
          let score = 0;

          cleanList(p.semifinalists).forEach((t) => {
            if (cleanList(correct.correct_semifinalists).includes(t))
              score += SCORING.PLAYOFFS.SEMIFINALIST;
          });

          cleanList(p.finalists).forEach((t) => {
            if (cleanList(correct.correct_finalists).includes(t))
              score += SCORING.PLAYOFFS.FINALIST;
          });

          // Ten sam strażnik, co przy 3. miejscu niżej, i z tego samego
          // powodu: correct_winner jest NULL-owalne, bo sprawdzWynik pilnuje
          // przy zapisie wyniku TYLKO maksimum (lista.length > limit), nigdy
          // minimum. Admin może więc zapisać same półfinalistki i wrócić po
          // zwycięzcę później - panel jest zrobiony właśnie do wpisywania
          // etapami.
          //
          // Dziś nikogo to nie dotyka, bo drugie ogniwo trzyma: typy graczy
          // przechodzą przez sprawdzTyp, które wymaga DOKŁADNIE limitu
          // (lista.length !== limit), więc p.winner nigdy nie jest puste -
          // zmierzone, 0 z 438 typów. Strażnik stoi tu na wypadek, gdyby
          // zwycięzca kiedyś stał się opcjonalny tak jak 3. miejsce albo
          // gdyby w bazie wylądował wiersz sprzed tamtej walidacji. Wtedy
          // NULL === NULL wypadłoby prawdziwe i każdy, kto zwycięzcy NIE
          // wytypował, dostałby 3 pkt w turnieju, w którym zwycięzcy nie ma.
          if (correct.correct_winner && p.winner === correct.correct_winner)
            score += SCORING.PLAYOFFS.WINNER;

          // Obie kolumny są NULL-owalne, a typ na 3. miejsce jest opcjonalny.
          // Bez sprawdzenia oficjalnego wyniku porównanie NULL === NULL wypada
          // prawdziwe i każdy, kto NIE wytypował 3. miejsca, dostawał 2 pkt w
          // turnieju, w którym admin 3. miejsca nie wpisał.
          if (
            correct.correct_third_place_winner &&
            p.third_place_winner === correct.correct_third_place_winner
          )
            score += SCORING.PLAYOFFS.THIRD_PLACE;

          scoreRows.push([
            guildId,
            eventId,
            p.user_id,
            p.displayname || p.user_id,
            score,
          ]);
        }

        if (scoreRows.length) {
          await pool.query(
            `
            INSERT INTO playoffs_scores
              (guild_id, event_id, user_id, displayname, points)
            VALUES ?
            ON DUPLICATE KEY UPDATE
              displayname = VALUES(displayname),
              points = VALUES(points)
            `,
            [scoreRows],
          );
        }

        logInfo("scores", "Playoffs done", { guildId, eventId });
      }
    } catch (e) {
      logError("scores", "Playoffs failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    // DOUBLE ELIM
    try {
      const [rows] = await pool.query(
        `
        SELECT *
        FROM doubleelim_results
        WHERE guild_id = ?
          AND event_id = ?
          AND active = 1
        ORDER BY id DESC
        LIMIT 1
        `,
        [guildId, eventId],
      );

      if (!rows.length) {
        logDebug("scores", "No DoubleElim data, skipping phase", {
          guildId,
          eventId,
        });
      } else {
        await pool.query(
          `
          DELETE FROM doubleelim_scores
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const correct = rows[0];

        const [preds] = await pool.query(
          `
          SELECT *
          FROM doubleelim_predictions
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const scoreRows = [];

        // Stawki TEGO turnieju, nie dzisiejsze.
        //
        // Finał dolnej drabinki kosztuje od pewnego momentu 2 pkt zamiast 1
        // (patrz DOUBLE_ELIM w rules/scoring.js). Czytanie płaskiego
        // SCORING.* przepisałoby tym samym IEM Kraków 2026 ze 157 pkt na 215
        // przy każdym ponownym przeliczeniu - bez błędu, bez wpisu w logach,
        // za to z innym rankingiem niż ten, który gracze widzieli.
        //
        // Blokada turniejów zarchiwizowanych wyżej w tym pliku łapie ten
        // przypadek jako pierwsza, ale ona pilnuje CZY przeliczać, a ta
        // linia - CZYM. To dwie różne odpowiedzi i tylko druga zostaje
        // prawdziwa, gdy ktoś kiedyś poluzuje pierwszą.
        //
        // Pozostałe fazy czytają SCORING.* wprost, bo ich stawki nigdy się
        // nie zmieniły. Gdy któraś się zmieni, pójdzie tą samą drogą.
        const zasady = SCORING.zasadyDlaTurnieju(eventId);

        // STAWKA SLOTU: z konfiguracji turnieju, a w jej braku z regulaminu.
        //
        // Drugi argument każdego wywołania to stawka domyślna i to ona
        // decyduje w KAŻDYM dzisiejszym turnieju - żaden nie deklaruje
        // własnych punktów, więc ta linia niczego nie zmienia, dopóki ktoś
        // czegoś nie zadeklaruje.
        //
        // Wersjonowanie zostaje nietknięte: domyślna nadal idzie z
        // zasadyDlaTurnieju, więc IEM Kraków 2026 dalej liczy się po 1 pkt
        // za oba finały i daje te same 157 pkt. Zadeklarowana stawka jest
        // z natury przypisana do JEDNEGO turnieju, bo siedzi w jego własnej
        // konfiguracji - nie da się nią ruszyć cudzego wyniku.
        const zadeklarowane = await getPhaseSlots(
          pool,
          guildId,
          eventId,
          "doubleelim",
        );

        // SLOT POCHODNY NIE JEST PUNKTOWANY.
        //
        // Jego wartosc wynika z typow gracza w slotach zrodlowych, wiec
        // gracz nie ma go jak wytypowac - formularz go nie pokazuje, a zapis
        // odrzuca. Liczenie go tutaj nie dodaloby nikomu punktu (typu tam
        // nie ma), ale robiloby dwie szkody:
        //
        //   1. KAZDY GRACZ, KAZDE PRZELICZENIE - ostrzezenie "slot bez
        //      stawki" leci w petli po typujacych, wiec przy 67 graczach
        //      daje 67 wpisow w logu na jeden przebieg. Log ostrzezen, ktory
        //      zawsze cos wypisuje, przestaje cokolwiek znaczyc.
        //   2. STAWKA, KTORA NIGDY NIE PLACI - gdyby ktos zadeklarowal
        //      slotowi pochodnemu `punkty`, liczenie wzieloby ja pod uwage
        //      i nie wyplacilo NIGDY, bo nikt nie ma jak tam trafic. Cicho,
        //      bez sladu, ze stawka jest nieosiagalna.
        //
        // Ta sama regula co w formularzu i w zapisie: pickableSlots.
        const sloty = pickableSlots(zadeklarowane);

        // STAWKA DOMYSLNA CZTERECH STARYCH SLOTOW. Regulamin nazywa tylko
        // je - gorne finaly po UPPER_FINAL, dolne po LOWER_FINAL - bo tylko
        // one istnialy, gdy go pisano. Slot o nowym kluczu swojej stawki
        // w regulaminie nie ma i musi ja zadeklarowac.
        const domyslneStawki = {
          upperFinalA: zasady.DOUBLE_ELIM.UPPER_FINAL,
          lowerFinalA: zasady.DOUBLE_ELIM.LOWER_FINAL,
          upperFinalB: zasady.DOUBLE_ELIM.UPPER_FINAL,
          lowerFinalB: zasady.DOUBLE_ELIM.LOWER_FINAL,
        };

        // Oficjalny wynik czytany RAZ, po kluczu slotu - `picks`, gdy jest,
        // a stare kolumny jako zapas (utils/doubleElimPicks.js).
        const wynikFazy = czytajTypy(correct);

        for (const p of preds) {
          let score = 0;

          const typ = czytajTypy(p);

          for (const slot of sloty) {
            const trafione = cleanList(wynikFazy[slot.klucz]);

            // Slot bez stawki w regulaminie i bez zadeklarowanej nie ma jak
            // byc wyceniony. Zero jest tu jedyna uczciwa odpowiedzia, ale
            // MUSI byc glosne: cicho przyznane zero wyglada dokladnie tak
            // samo, jak uczciwie nietrafiony typ.
            const domyslna = domyslneStawki[slot.klucz];

            if (domyslna === undefined && !Number.isFinite(slot.punkty)) {
              logWarn("doubleelim_scores", "slot bez stawki - liczony po 0", {
                eventId,
                slot: slot.klucz,
              });
            }

            const stawka = stawkaSlotu(sloty, slot.klucz, domyslna ?? 0);

            cleanList(typ[slot.klucz]).forEach((t) => {
              if (trafione.includes(t)) score += stawka;
            });
          }

          scoreRows.push([
            guildId,
            eventId,
            p.user_id,
            p.displayname || p.user_id,
            score,
          ]);
        }

        if (scoreRows.length) {
          await pool.query(
            `
            INSERT INTO doubleelim_scores
              (guild_id, event_id, user_id, displayname, points)
            VALUES ?
            ON DUPLICATE KEY UPDATE
              displayname = VALUES(displayname),
              points = VALUES(points)
            `,
            [scoreRows],
          );
        }

        logInfo("scores", "DoubleElim done", { guildId, eventId });
      }
    } catch (e) {
      logError("scores", "DoubleElim failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    // PLAY-IN
    try {
      const [rows] = await pool.query(
        `
        SELECT *
        FROM playin_results
        WHERE guild_id = ?
          AND event_id = ?
          AND active = 1
        ORDER BY id DESC
        LIMIT 1
        `,
        [guildId, eventId],
      );

      if (!rows.length) {
        logDebug("scores", "No Play-In data, skipping phase", {
          guildId,
          eventId,
        });
      } else {
        await pool.query(
          `
          DELETE FROM playin_scores
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const correct = rows[0];

        const official =
          correct.correct_teams ??
          correct.official_playin_teams ??
          correct.teams ??
          "";

        const correctTeams = cleanList(official);

        const [preds] = await pool.query(
          `
          SELECT *
          FROM playin_predictions
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const scoreRows = [];

        for (const p of preds) {
          let score = 0;

          cleanList(p.teams).forEach((t) => {
            if (correctTeams.includes(t)) score += SCORING.PLAY_IN.CORRECT_PICK;
          });

          scoreRows.push([
            guildId,
            eventId,
            p.user_id,
            p.displayname || p.user_id,
            score,
          ]);
        }

        if (scoreRows.length) {
          await pool.query(
            `
            INSERT INTO playin_scores
              (guild_id, event_id, user_id, displayname, points)
            VALUES ?
            ON DUPLICATE KEY UPDATE
              displayname = VALUES(displayname),
              points = VALUES(points)
            `,
            [scoreRows],
          );
        }

        logInfo("scores", "Play-In done", { guildId, eventId });
      }
    } catch (e) {
      logError("scores", "Play-In failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    // MATCHES – SERIES + MAPS
    try {
      await pool.query(
        `
    DELETE FROM match_points
    WHERE guild_id = ?
      AND event_id = ?
    `,
        [guildId, eventId],
      );

      // Regulamin tego turnieju. Bonusy obowiązują dopiero od turniejów
      // założonych po zmianie - patrz OSTATNI_TURNIEJ_STARYCH_ZASAD.
      const zasady = SCORING.zasadyDlaTurnieju(eventId);

      // PICK'EM BOOSTER. Mecze, na które gracze wystawili mnożnik.
      //
      // Czytane ZAWSZE, także dla turniejów na starych zasadach - tam
      // zasady.BOOSTER.MULTIPLIER wynosi 1, więc mnożenie nic nie zmienia.
      // Gałąź `if` sprawdzająca "czy ten turniej zna Boostery" byłaby
      // drugim miejscem, w którym regulamin jest rozstrzygany, a jedno już
      // jest - w rules/scoring.js.
      const [boosterRows] = await pool.query(
        `
    SELECT match_id, user_id
    FROM match_boosters
    WHERE guild_id = ?
      AND event_id = ?
    `,
        [guildId, eventId],
      );

      const boostery = new Set(
        boosterRows.map((b) => `${b.match_id}:${b.user_id}`),
      );

      const [seriesRows] = await pool.query(
        `
    SELECT
      m.id AS match_id,
      m.best_of,
      p.user_id,
      p.pred_a,
      p.pred_b,
      r.res_a,
      r.res_b
    FROM matches m
    JOIN match_predictions p
      ON p.match_id = m.id
     AND p.guild_id = m.guild_id
     AND p.event_id = m.event_id
    JOIN match_results r
      ON r.match_id = m.id
     AND r.guild_id = m.guild_id
     AND r.event_id = m.event_id
    WHERE m.guild_id = ?
      AND m.event_id = ?
    `,
        [guildId, eventId],
      );

      const rows = [];

      // Pary (mecz, gracz), w których Booster FAKTYCZNIE się odpalił:
      // mnożnik jest wystawiony I zwycięzca serii trafiony. Zbierane tutaj,
      // bo punkty za mapy liczą się niżej, a decyduje o nich ten sam warunek
      // - inaczej mecz mógłby mieć podwojoną serię i pojedyncze mapy.
      const odpalone = new Set();

      for (const r of seriesRows) {
        const seriesPts = computeSeriesPoints(
          {
            predA: r.pred_a,
            predB: r.pred_b,
            resA: r.res_a,
            resB: r.res_b,
            bestOf: r.best_of,
          },
          zasady,
        );

        const klucz = `${r.match_id}:${r.user_id}`;

        // Trafienie liczone JAWNIE, nie z `seriesPts > 0` - patrz nagłówek
        // isSeriesHit w utils/matchScoring.js.
        if (
          boostery.has(klucz) &&
          isSeriesHit({
            predA: r.pred_a,
            predB: r.pred_b,
            resA: r.res_a,
            resB: r.res_b,
          })
        ) {
          odpalone.add(klucz);
        }

        rows.push([
          guildId,
          eventId,
          r.match_id,
          r.user_id,
          odpalone.has(klucz)
            ? seriesPts * zasady.BOOSTER.MULTIPLIER
            : seriesPts,
          "series",
        ]);
      }

      const [bo1MapRows] = await pool.query(
        `
    SELECT
      m.id AS match_id,
      p.user_id,
      p.pred_exact_a AS predA,
      p.pred_exact_b AS predB,
      r.exact_a AS resA,
      r.exact_b AS resB
    FROM matches m
    JOIN match_predictions p
      ON p.match_id = m.id
     AND p.guild_id = m.guild_id
     AND p.event_id = m.event_id
    JOIN match_results r
      ON r.match_id = m.id
     AND r.guild_id = m.guild_id
     AND r.event_id = m.event_id
    WHERE m.guild_id = ?
      AND m.event_id = ?
      AND m.best_of = 1
      AND p.pred_exact_a IS NOT NULL
      AND p.pred_exact_b IS NOT NULL
      AND r.exact_a IS NOT NULL
      AND r.exact_b IS NOT NULL
    `,
        [guildId, eventId],
      );

      const [boMapRows] = await pool.query(
        `
    SELECT
      m.id AS match_id,
      p.user_id,
      p.map_no,
      p.pred_exact_a AS predA,
      p.pred_exact_b AS predB,
      r.exact_a AS resA,
      r.exact_b AS resB
    FROM matches m
    JOIN match_map_predictions p
      ON p.match_id = m.id
     AND p.guild_id = m.guild_id
     AND p.event_id = m.event_id
    JOIN match_map_results r
      ON r.match_id = p.match_id
     AND r.guild_id = p.guild_id
     AND r.event_id = p.event_id
     AND r.map_no = p.map_no
    WHERE m.guild_id = ?
      AND m.event_id = ?
      AND m.best_of IN (3, 5)
      AND p.pred_exact_a IS NOT NULL
      AND p.pred_exact_b IS NOT NULL
      AND r.exact_a IS NOT NULL
      AND r.exact_b IS NOT NULL
    `,
        [guildId, eventId],
      );

      const mapPointsByMatchUser = new Map();

      // Mapy jednej pary gracz-mecz, do bonusu za kolejność. Bonus jest
      // własnością CAŁEJ serii, więc nie da się go policzyć mapa po mapie.
      const mapyMeczuGracza = new Map();

      function addMapPoint(row) {
        const key = `${row.match_id}:${row.user_id}`;

        const points = computeMapPoints(
          {
            predExactA: row.predA,
            predExactB: row.predB,
            exactA: row.resA,
            exactB: row.resB,
          },
          zasady,
        );

        mapPointsByMatchUser.set(
          key,
          (mapPointsByMatchUser.get(key) || 0) + points,
        );
      }

      for (const r of bo1MapRows) addMapPoint(r);

      for (const r of boMapRows) {
        addMapPoint(r);

        // Tylko BO3/BO5. W BO1 kolejność map to ta sama informacja co
        // zwycięzca serii, więc bonus byłby drugą zapłatą za jeden typ.
        const key = `${r.match_id}:${r.user_id}`;

        if (!mapyMeczuGracza.has(key)) {
          mapyMeczuGracza.set(key, []);
        }

        mapyMeczuGracza.get(key).push({
          predA: r.predA,
          predB: r.predB,
          resA: r.resA,
          resB: r.resB,
        });
      }

      for (const [key, mapy] of mapyMeczuGracza.entries()) {
        const bonus = computeMapOrderBonus(mapy, zasady);

        if (bonus > 0) {
          mapPointsByMatchUser.set(
            key,
            (mapPointsByMatchUser.get(key) || 0) + bonus,
          );
        }
      }

      for (const [key, points] of mapPointsByMatchUser.entries()) {
        const [matchId, userId] = key.split(":");

        // Ten sam warunek co przy serii. Booster mnoży WSZYSTKIE punkty za
        // mecz, bo tak brzmi zasada ("zdobyte za ten mecz punkty są
        // mnożone ×2"), a punkty za mapy to w tej bazie osobne wiersze -
        // pominięcie ich podwajałoby tylko część nagrody.
        rows.push([
          guildId,
          eventId,
          Number(matchId),
          userId,
          odpalone.has(key) ? points * zasady.BOOSTER.MULTIPLIER : points,
          "map",
        ]);
      }

      if (rows.length) {
        await pool.query(
          `
      INSERT INTO match_points
        (guild_id, event_id, match_id, user_id, points, source)
      VALUES ?
      ON DUPLICATE KEY UPDATE
        points = VALUES(points),
        computed_at = CURRENT_TIMESTAMP
      `,
          [rows],
        );
      }

      logInfo("scores", "Matches score done", {
        guildId,
        eventId,
        rowsInserted: rows.length,
        bo1Maps: bo1MapRows.length,
        boSeriesMaps: boMapRows.length,
      });
    } catch (e) {
      logError("scores", "Matches failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    // MVP
    try {
      const [resultRows] = await pool.query(
        `
        SELECT candidate_id
        FROM mvp_results
        WHERE guild_id = ?
          AND event_id = ?
          AND active = 1
        ORDER BY id DESC
        LIMIT 1
        `,
        [guildId, eventId],
      );

      if (!resultRows.length) {
        logDebug("scores", "No MVP result, skipping phase", {
          guildId,
          eventId,
        });
      } else {
        await pool.query(
          `
          DELETE FROM mvp_scores
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const correctCandidateId = Number(resultRows[0].candidate_id);

        const [preds] = await pool.query(
          `
          SELECT *
          FROM mvp_predictions
          WHERE guild_id = ?
            AND event_id = ?
          `,
          [guildId, eventId],
        );

        const scoreRows = [];

        for (const p of preds) {
          const points =
            Number(p.candidate_id) === correctCandidateId
              ? SCORING.MVP.CORRECT
              : 0;

          scoreRows.push([
            guildId,
            eventId,
            p.user_id,
            p.username || p.user_id,
            points,
          ]);
        }

        if (scoreRows.length) {
          await pool.query(
            `
            INSERT INTO mvp_scores
              (guild_id, event_id, user_id, displayname, points)
            VALUES ?
            ON DUPLICATE KEY UPDATE
              displayname = VALUES(displayname),
              points = VALUES(points)
            `,
            [scoreRows],
          );
        }

        logInfo("scores", "MVP done", {
          guildId,
          eventId,
          correctCandidateId,
        });
      }
    } catch (e) {
      logError("scores", "MVP failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    // GLOBAL LEADERBOARD
    try {
      // Ta sama funkcja, którą po każdym wpisanym wyniku woła
      // recalculateMatchPoints - dzięki temu klasyfikacja po pełnym
      // przeliczeniu i po pojedynczym wyniku powstaje z jednego kodu.
      const wynik = await rebuildEventLeaderboard(pool, guildId, eventId);

      logInfo("scores", "Leaderboard rebuilt", {
        guildId,
        eventId,
        extra: { rows: wynik.rows ?? 0, skipped: wynik.skipped },
      });
    } catch (e) {
      logError("scores", "Leaderboard rebuild failed", {
        guildId,
        eventId,
        message: e.message,
        stack: e.stack,
      });
    }

    logInfo("scores", "Score calculation finished", {
      guildId,
      eventId,
    });

    return { skipped: false, eventId };
  });
};
