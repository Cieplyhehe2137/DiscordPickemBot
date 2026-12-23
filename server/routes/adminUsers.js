import { buildPhasePicks } from "../lib/phasePicks.js";
import { POLA_ODCZYTU, czytajTypy } from "../lib/doubleElimPicks.js";
import { buildUserAudit } from "../lib/userAudit.js";
import { brakTurnieju } from "../lib/eventResponses.js";

// Wyszukiwarka graczy i audyt jednego gracza — dla panelu administratora.
//
// PO CO, SKORO JEST PUBLICZNY PROFIL. Profil pokazuje prawie wszystko, ale
// dwie rzeczy, bez których audyt sprowadza się do grzebania w bazie, są poza
// jego zasięgiem:
//
//  1. Historia meczów jest tam ucięta do DZIESIĘCIU ostatnich. Czołowy gracz
//     Kolonii ma 106 typów, czyli widać 9% jego wyborów.
//
//  2. Nie da się znaleźć człowieka, nie wiedząc, w którym turnieju grał.
//     Wyszukiwarka rankingu szuka w JEDNYM turnieju i tylko wśród tych,
//     którzy mają wiersz w klasyfikacji.
//
// Reszta - punkty, miejsce, skuteczność, typy na fazy - NIE jest tu liczona
// od nowa. Panel dociąga ją z tej samej trasy, co strona publiczna, żeby
// audyt nie mógł pokazać innej prawdy niż to, co widzi gracz.
//
// ZAKRES UPRAWNIEŃ. Obie trasy stoją za requireGuildAdmin rozwiązywanym
// z turnieju w adresie, więc administrator jednego serwera nie przegląda
// graczy drugiego. Serwis obsługuje dwie społeczności i to nie jest
// teoretyczne.
//
// SZUKANIE PO STRONIE JS, nie w SQL-u. Guild ma dziś rzędu tysiąca graczy,
// więc filtr w pamięci kosztuje tyle co nic, a w zamian jedno zapytanie
// obsługuje wszystkie warianty frazy: fragment nicku, fragment nazwy
// użytkownika i fragment identyfikatora. LIKE po trzech kolumnach z różnymi
// kolacjami dawałby to samo znacznie mniejszym kosztem czytelności.

/** Ile wyników wyszukiwania oddajemy. */
const LIMIT_WYNIKOW = 25;

/** Poniżej tylu znaków nie szukamy - jedna litera to pół listy graczy. */
const MIN_ZNAKOW = 2;

// Nazwy graczy leżą w tabelach faz razem z typem i przeżywają archiwizację
// turnieju. user_profiles ma wiersz tylko dla osób, które logowały się na
// stronie - kto typował wyłącznie z Discorda, tam go nie ma.
const TABELE_NAZW = [
  "swiss_predictions",
  "swiss_scores",
  "playoffs_predictions",
  "playoffs_scores",
  "playin_predictions",
  "playin_scores",
  "doubleelim_predictions",
  "doubleelim_scores",
];

// user_id ma różne kolacje w różnych tabelach (utf8mb4_0900_ai_ci
// w leaderboard, utf8mb4_unicode_ci w tabelach faz) - bez wyrównania MySQL
// wywala ER_CANT_AGGREGATE_NCOLLATIONS.
const UID = "CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci";

// To samo dotyczy guild_id: events.guild_id ma inną kolację niż tabele faz,
// więc gołe `guild_id = (SELECT guild_id FROM events ...)` kończy się
// ER_CANT_AGGREGATE_2COLLATIONS. Wyszło na uruchomieniu zapytania na
// produkcyjnej bazie, nie przy czytaniu kodu.
const GID = "CAST(guild_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci";

/** Serwer, do którego należy turniej z adresu. */
const GUILD_Z_SLUGA = `(SELECT ${GID} FROM events WHERE slug = ? LIMIT 1)`;

/** Turniej z adresu. Jeden znak zapytania na każde wystąpienie. */
const ZDARZENIE = "(SELECT id FROM events WHERE slug = ? LIMIT 1)";

/** Wspólna kolacja dla kolumn sklejanych przez UNION. */
function wspolnaKolacja(wyrazenie) {
  return `CAST(${wyrazenie} AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci`;
}

/**
 * Z czego składa się każda faza PO STRONIE BAZY.
 *
 * Nazwy grup muszą zgadzać się z PHASE_GROUPS w server/lib/phasePicks.js -
 * to one wiążą typ z oficjalną odpowiedzią i z podpisem na stronie. Kolumny
 * wyników mają przedrostek `correct_` wszędzie POZA Double Elim, gdzie
 * nazywają się tak samo jak w typach; stąd dwie osobne mapy, a nie jedna
 * z doklejanym przedrostkiem.
 */
const FAZY = [
  {
    phase: "playin",
    typy: { tabela: "playin_predictions", kolumny: { teams: "teams" } },
    wyniki: { tabela: "playin_results", kolumny: { teams: "correct_teams" } },
  },
  {
    phase: "swiss",

    // Jedyna faza z etapami - pozostałe to jeden wiersz na gracza.
    etap: true,

    typy: {
      tabela: "swiss_predictions",
      kolumny: {
        three_zero: "pick_3_0",
        zero_three: "pick_0_3",
        advancing: "advancing",
      },
    },
    wyniki: {
      tabela: "swiss_results",
      kolumny: {
        three_zero: "correct_3_0",
        zero_three: "correct_0_3",
        advancing: "correct_advancing",
      },
    },
  },
  // DOUBLE ELIM NIE STOI TU, i to jest decyzja, nie przeoczenie. Od
  // migracji 0018 jej typ leży pod kluczem slotu w kolumnie `picks`, a nie
  // w kolumnie na slot. Tablica wyżej umie tylko "grupa = kolumna", więc
  // wyciągnięcie slotu wymagałoby JSON_EXTRACT po nazwie wpisanej w kod -
  // czyli dokładnie tego ograniczenia, które migracja znosiła. Ta faza ma
  // własny odczyt niżej: wierszeDoubleElim().
  {
    phase: "playoffs",
    typy: {
      tabela: "playoffs_predictions",
      kolumny: {
        semifinalists: "semifinalists",
        finalists: "finalists",
        winner: "winner",
        third_place: "third_place_winner",
      },
    },
    wyniki: {
      tabela: "playoffs_results",
      kolumny: {
        semifinalists: "correct_semifinalists",
        finalists: "correct_finalists",
        winner: "correct_winner",
        third_place: "correct_third_place_winner",
      },
    },
  },
];

/**
 * Jedno zapytanie po WSZYSTKIE typy fazowe albo po wszystkie oficjalne
 * odpowiedzi - trzynaście gałęzi sklejonych w jeden wiersz na grupę.
 *
 * Osobne zapytanie na tabelę byłoby czytelniejsze, ale to dziesięć podróży
 * do bazy zamiast jednej, a każda kosztuje na produkcji około 177 ms.
 *
 * BEZ FILTRA `active` NA TYPACH, z filtrem na wynikach - dokładnie tak liczy
 * handlers/matches/calculateScores.js. Gdyby audyt filtrował inaczej niż on,
 * pokazywałby typy, za które nie ma punktów, albo odwrotnie.
 *
 * @param ktore     "typy" albo "wyniki"
 * @param slug      turniej z adresu
 * @param userId    gracz - tylko dla typów, wyniki są wspólne dla turnieju
 */
/**
 * Wiersze audytu dla double elim - po jednym na slot, jak z UNION-a wyżej.
 *
 * Czyta `picks`, a przy jego braku cztery stare kolumny, więc wiersz sprzed
 * migracji czyta się dokładnie tak, jak się czytał. `teams` idzie JSON-em,
 * bo splitTeams w phasePicks.js rozpakowuje i JSON, i CSV - a JSON przechodzi
 * bez zgadywania, czy przecinek dzieli nazwy, czy stoi w nazwie.
 *
 * userId === null znaczy "oficjalny wynik", tak samo jak w zapytanieFaz.
 */
async function wierszeDoubleElim(pool, { slug, userId }) {
  const czyTypy = userId !== null;

  const [wiersze] = await pool.query(
    `
    SELECT ${POLA_ODCZYTU}
      FROM \`${czyTypy ? "doubleelim_predictions" : "doubleelim_results"}\`
     WHERE event_id = ${ZDARZENIE}
       ${czyTypy ? `AND ${UID} = ?` : "AND active = 1"}
     LIMIT 1
    `,
    czyTypy ? [slug, String(userId)] : [slug],
  );

  const row = wiersze?.[0];

  if (!row) return [];

  return Object.entries(czytajTypy(row)).map(([klucz, lista]) => ({
    phase: "doubleelim",
    stage: null,
    kind: klucz,
    teams: JSON.stringify(lista),
  }));
}

function zapytanieFaz(ktore, slug, userId) {
  const galezie = [];
  const parametry = [];

  for (const faza of FAZY) {
    const zrodlo = faza[ktore];

    for (const [grupa, kolumna] of Object.entries(zrodlo.kolumny)) {
      galezie.push(`
        SELECT '${faza.phase}' AS phase,
               ${faza.etap ? wspolnaKolacja("stage") : "NULL"} AS stage,
               '${grupa}' AS kind,
               ${wspolnaKolacja(kolumna)} AS teams
          FROM \`${zrodlo.tabela}\`
         WHERE event_id = ${ZDARZENIE}
           ${ktore === "wyniki" ? "AND active = 1" : `AND ${UID} = ?`}`);

      parametry.push(slug);

      if (ktore === "typy") parametry.push(userId);
    }
  }

  // MVP osobno, bo jako jedyna faza trzyma typ jako identyfikator kandydata,
  // a nie jako nazwę. Bez tego złączenia audyt pokazywałby liczbę.
  const tabela = ktore === "typy" ? "mvp_predictions" : "mvp_results";

  galezie.push(`
    SELECT 'mvp' AS phase,
           NULL AS stage,
           'mvp' AS kind,
           ${wspolnaKolacja("COALESCE(c.nickname, CONCAT('#', m.candidate_id))")} AS teams
      FROM \`${tabela}\` m
      LEFT JOIN mvp_candidates c ON c.id = m.candidate_id
     WHERE m.event_id = ${ZDARZENIE}
       ${
         ktore === "wyniki"
           ? "AND m.active = 1"
           : `AND CAST(m.user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci = ?`
       }`);

  parametry.push(slug);

  if (ktore === "typy") parametry.push(userId);

  return { sql: galezie.join("\n UNION ALL\n"), parametry };
}

function normalizuj(tekst) {
  return String(tekst ?? "").trim().toLowerCase();
}

export function registerAdminUserRoutes(app, { pool, requireGuildAdmin, guildIdFromEventSlug }) {
  /**
   * Wyszukiwarka graczy w obrębie SERWERA, do którego należy turniej.
   *
   * Nie w obrębie turnieju: audyt zaczyna się od „znajdź mi tego człowieka",
   * a pytający zwykle nie wie, w którym turnieju szukać.
   */
  app.get(
    "/api/events/:slug/admin/users",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const fraza = normalizuj(req.query.szukaj);

        if (fraza.length < MIN_ZNAKOW) {
          return res.json({ users: [], fraza: null, minZnakow: MIN_ZNAKOW });
        }

        const { slug } = req.params;

        // Wszystkie znane nazwy w tym serwerze, jedną falą.
        //
        // Gałąź z user_profiles dokłada osoby, które logowały się na stronie,
        // ale nigdy nie typowały - i o nie też ktoś może pytać.
        const galezieFaz = TABELE_NAZW.map(
          (tabela) => `
            SELECT ${UID} AS user_id,
                   CAST(displayname AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS nazwa,
                   CAST(username AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS username
              FROM \`${tabela}\`
             WHERE ${GID} = ${GUILD_Z_SLUGA}`,
        ).join(" UNION ALL ");

        const parametry = TABELE_NAZW.map(() => slug);

        const [wiersze] = await pool.query(
          `
          SELECT user_id, nazwa, username FROM (
            ${galezieFaz}

            UNION ALL

            SELECT ${UID} AS user_id,
                   CAST(up.displayname AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci,
                   CAST(up.username AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
              FROM user_profiles up
             WHERE ${UID} IN (
               SELECT CAST(l.user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
                 FROM leaderboard l
                WHERE CAST(l.guild_id AS CHAR CHARACTER SET utf8mb4)
                        COLLATE utf8mb4_unicode_ci = ${GUILD_Z_SLUGA}
             )
          ) zrodla
          `,
          [...parametry, slug],
        );

        // Jeden wiersz na gracza. Pierwsza napotkana nazwa wygrywa - tak samo
        // jak w findNameFromPicks, żeby panel i profil pokazały to samo.
        const poGraczu = new Map();

        for (const w of wiersze) {
          const id = String(w.user_id ?? "");

          if (!id) continue;

          const wpis = poGraczu.get(id) ?? { user_id: id, displayname: null, username: null };

          if (!wpis.displayname && w.nazwa) wpis.displayname = w.nazwa;
          if (!wpis.username && w.username) wpis.username = w.username;

          poGraczu.set(id, wpis);
        }

        const pasuje = (g) =>
          g.user_id.includes(fraza) ||
          normalizuj(g.displayname).includes(fraza) ||
          normalizuj(g.username).includes(fraza);

        const znalezione = [...poGraczu.values()].filter(pasuje);

        // Kolejność: najpierw dokładne trafienie w identyfikator, potem
        // alfabetycznie. Bez tego wpisanie pełnego ID potrafiło dać ten
        // wiersz na końcu listy.
        znalezione.sort((a, b) => {
          const aId = a.user_id === fraza ? 0 : 1;
          const bId = b.user_id === fraza ? 0 : 1;

          if (aId !== bId) return aId - bId;

          return String(a.displayname || a.user_id).localeCompare(
            String(b.displayname || b.user_id),
          );
        });

        res.json({
          users: znalezione.slice(0, LIMIT_WYNIKOW),
          znalezionych: znalezione.length,
          fraza: req.query.szukaj,
          minZnakow: MIN_ZNAKOW,
        });
      } catch (err) {
        console.error("ADMIN USER SEARCH ERROR:", err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  /**
   * Komplet typów jednego gracza w jednym turnieju.
   *
   * Wszystko idzie JEDNĄ FALĄ - żadne z tych zapytań nie potrzebuje wyniku
   * pozostałych, a każda podróż do bazy kosztuje na produkcji około 177 ms.
   */
  app.get(
    "/api/events/:slug/admin/users/:userId",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { slug, userId } = req.params;

        const typyFaz = zapytanieFaz("typy", slug, String(userId));
        const wynikiFaz = zapytanieFaz("wyniki", slug, null);

        const [
          [[event]],
          [matches],
          [predictions],
          [results],
          [mapPicks],
          [mapResults],
          [points],
          [phasePicks],
          [phaseResults],
          [phaseScores],
          typyDoubleElim,
          wynikiDoubleElim,
        ] = await Promise.all([
          pool.query(
            "SELECT id, name, slug FROM events WHERE slug = ? LIMIT 1",
            [slug],
          ),

          pool.query(
            `SELECT id, match_no, phase, team_a, team_b, best_of
               FROM matches
              WHERE event_id = ${ZDARZENIE}
              ORDER BY match_no, id`,
            [slug],
          ),

          // pred_exact_* / exact_* to DOKLADNY WYNIK MECZU BO1. W BO3 i BO5
          // wyniki poszczegolnych map leza w match_map_*, ale przy jednej
          // mapie zapisuje sie je tutaj - bez tych kolumn audyt pokazywal
          // dla BO1 samo "1:0" i nie bylo widac, ze gracz wpisal 13:7.
          pool.query(
            `SELECT match_id, pred_a, pred_b, pred_exact_a, pred_exact_b
               FROM match_predictions
              WHERE event_id = ${ZDARZENIE} AND ${UID} = ?`,
            [slug, String(userId)],
          ),

          pool.query(
            `SELECT match_id, res_a, res_b, exact_a, exact_b
               FROM match_results
              WHERE event_id = ${ZDARZENIE}`,
            [slug],
          ),

          pool.query(
            `SELECT match_id, map_no, pred_exact_a, pred_exact_b
               FROM match_map_predictions
              WHERE event_id = ${ZDARZENIE} AND ${UID} = ?`,
            [slug, String(userId)],
          ),

          pool.query(
            `SELECT match_id, map_no, exact_a, exact_b
               FROM match_map_results
              WHERE event_id = ${ZDARZENIE}`,
            [slug],
          ),

          pool.query(
            `SELECT match_id, source, points
               FROM match_points
              WHERE event_id = ${ZDARZENIE} AND ${UID} = ?`,
            [slug, String(userId)],
          ),

          pool.query(typyFaz.sql, typyFaz.parametry),

          pool.query(wynikiFaz.sql, wynikiFaz.parametry),

          /*
           * Punkty faz - tym samym zapytaniem, co profil gracza, łącznie
           * z BRAKIEM filtra `active`. Tak liczy klasyfikację
           * services/rebuildEventLeaderboard.js; gdyby audyt filtrował,
           * a tamten nie, sumy w dwóch miejscach na stronie nie zgadzałyby
           * się i nie dałoby się powiedzieć, która kłamie.
           */
          pool.query(
            `
    SELECT 'swiss' AS phase, ${wspolnaKolacja("stage")} AS stage, COALESCE(points, 0) AS points
      FROM swiss_scores
     WHERE event_id = ${ZDARZENIE} AND ${UID} = ?

    UNION ALL
    SELECT 'playin', NULL, COALESCE(points, 0)
      FROM playin_scores
     WHERE event_id = ${ZDARZENIE} AND ${UID} = ?

    UNION ALL
    SELECT 'playoffs', NULL, COALESCE(points, 0)
      FROM playoffs_scores
     WHERE event_id = ${ZDARZENIE} AND ${UID} = ?

    UNION ALL
    SELECT 'doubleelim', NULL, COALESCE(points, 0)
      FROM doubleelim_scores
     WHERE event_id = ${ZDARZENIE} AND ${UID} = ?

    UNION ALL
    SELECT 'mvp', NULL, COALESCE(points, 0)
      FROM mvp_scores
     WHERE event_id = ${ZDARZENIE} AND ${UID} = ?
    `,
            [
              slug,
              String(userId),
              slug,
              String(userId),
              slug,
              String(userId),
              slug,
              String(userId),
              slug,
              String(userId),
            ],
          ),

          wierszeDoubleElim(pool, { slug, userId: String(userId) }),

          wierszeDoubleElim(pool, { slug, userId: null }),
        ]);

        if (!event) {
          return brakTurnieju(res);
        }

        const audyt = buildUserAudit({
          matches,
          predictions,
          results,
          mapPicks,
          mapResults,
          points,
        });

        const fazy = buildPhasePicks({
          // Double elim dochodzi osobno - jej typ nie mieści się w UNION-ie
          // "grupa = kolumna" (patrz komentarz przy FAZY).
          picks: [...phasePicks, ...typyDoubleElim],
          results: [...phaseResults, ...wynikiDoubleElim],
          scores: phaseScores,
        });

        res.json({
          event: { id: event.id, name: event.name, slug: event.slug },
          user_id: String(userId),
          ...audyt,

          phases: fazy.phases,
          phase_summary: fazy.summary,
        });
      } catch (err) {
        console.error("ADMIN USER AUDIT ERROR:", err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );
}
