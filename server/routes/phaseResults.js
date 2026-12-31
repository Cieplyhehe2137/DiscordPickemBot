// Wyniki faz turnieju: odczyt i zapis dla Swiss, Playoffs, Double Elim i
// Play-In, plus reczne przeliczenie klasyfikacji.
//
// Dziewiec tras, wszystkie chronione przez requireGuildAdmin. To tutaj siedzial
// brak importu sprawdzWynik - cztery trasy zapisu wywalaly sie na
// ReferenceError, a poniewaz kazda ma try/catch, wygladalo to jak zwykle 500.
//
// Jak w pozostalych modulach tras: rejestracja na `app` (a nie przez Router),
// zeby ksztalt tablicy tras sie nie zmienil, i zaleznosci argumentem pod tymi
// samymi nazwami, ktorych uzywal app.js - przeniesiony kod jest niezmieniony
// poza wcieciem.

import { brakTurnieju } from "../lib/eventResponses.js";
import { pickStoreForFamily } from "../lib/slotPicks.js";

// Wynik fazy idzie do `picks` pod kluczem slotu, a kolumny `correct_*` sa
// dalej wypelniane dla zgodnosci - tak samo jak typ gracza i z tego samego
// powodu, co opisuje naglowek utils/slotPicks.js. Double Elim zapisuje swoj
// wynik przez utils/doubleelimRepository.js i tych opisow nie potrzebuje.
const WYNIKI_SWISS = pickStoreForFamily("swiss", "results");
const WYNIKI_PLAYOFFS = pickStoreForFamily("playoffs", "results");
const WYNIKI_PLAYIN = pickStoreForFamily("playin", "results");

export function registerPhaseResultRoutes(
  app,
  {
    calculateScores,
    getCurrentDoubleElimResults,
    saveDoubleElimResults,
    getCurrentPlayinResults,
    getCurrentPlayoffs,
    getCurrentSwissResults,
    deriveSlotResults,
    getPhaseLimits,
    getPhaseSlots,
    isDerivedSlot,
    guildIdFromEventSlug,
    io,
    loadEventTeamNames,
    pool,
    requireGuildAdmin,
    runInTransaction,
    sprawdzWynik,
  },
) {
  app.post(
    "/api/events/:slug/recalculate",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { slug } = req.params;

        const [[event]] = await pool.query(
          `
        SELECT *
        FROM events
        WHERE slug = ?
        LIMIT 1
        `,
          [slug],
        );

        if (!event) {
          return brakTurnieju(res);
        }

        const wynik = await calculateScores(event.guild_id, event.id);

        // Zarchiwizowany turniej nie jest przeliczany - zasady punktacji map
        // zmieniły się po IEM Cologne 2026, więc przeliczenie zamkniętego
        // eventu przepisałoby jego ranking nowymi regułami.
        if (wynik?.skipped) {
          return res.status(409).json({
            error:
              `Turniej "${wynik.eventName}" jest zarchiwizowany, więc punkty nie zostały przeliczone. ` +
              "Zasady punktacji map zmieniły się po jego zakończeniu - przeliczenie zmieniłoby " +
              "zamknięty ranking. Jeśli naprawdę tego chcesz, najpierw cofnij archiwizację.",
            code: "server.archivedScoring",
            skipped: true,
            reason: wynik.reason,
          });
        }

        io.emit("dashboard:refresh", {
          slug,
        });

        res.json({
          success: true,
          guild_id: event.guild_id,
          event_id: event.id,
        });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Failed to recalculate scores",
        });
      }
    },
  );

  const SWISS_STAGES = ["stage1", "stage2", "stage3"];

  app.get(
    "/api/events/:slug/swiss-results/:stage",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { stage } = req.params;
        const { guildId } = req;

        if (!SWISS_STAGES.includes(stage)) {
          return res.status(400).json({
            error: "Nieprawidłowy etap.",
            code: "server.badStage",
          });
        }

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        const current = await getCurrentSwissResults(
          pool,
          guildId,
          event.id,
          stage,
        );

        res.json({
          x3_0: current.x3_0,
          x0_3: current.x0_3,
          advancing: current.adv,
        });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.post(
    "/api/events/:slug/swiss-results/:stage",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { stage } = req.params;
        const { guildId } = req;

        if (!SWISS_STAGES.includes(stage)) {
          return res.status(400).json({
            error: "Nieprawidłowy etap.",
            code: "server.badStage",
          });
        }

        const x3_0 = Array.isArray(req.body.x3_0)
          ? req.body.x3_0.map(String)
          : [];
        const x0_3 = Array.isArray(req.body.x0_3)
          ? req.body.x0_3.map(String)
          : [];
        const advancing = Array.isArray(req.body.advancing)
          ? req.body.advancing.map(String)
          : [];

        const all = [...x3_0, ...x0_3, ...advancing];

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        // Limity wyniku biorą się z konfiguracji tego eventu (maksimum,
        // nie liczba wymagana - wynik wpisuje się etapami).
        const limityWyniku = await getPhaseLimits(pool, guildId, event.id, stage);

        // SLOTY, a nie same limity: bez nich sprawdzWynik bierze domyslna
        // rozlacznosc calej fazy i ogolne nazwy grup, wiec zadeklarowana
        // `unikalnosc` i wlasna etykieta slotu byly na tej sciezce martwe.
        const slotyWyniku = await getPhaseSlots(pool, guildId, event.id, stage);

        const walidacjaWyniku = sprawdzWynik(
          stage,
          limityWyniku,
          { x3_0, x0_3, advancing },
          slotyWyniku,
        );

        if (!walidacjaWyniku.ok) {
          return res.status(400).json({
            error: walidacjaWyniku.blad,
            code: walidacjaWyniku.kod,
          });
        }

        const teams = await loadEventTeamNames(pool, {
          eventId: event.id,
          guildId,
        });
        const validTeams = new Set(teams.map((t) => t.toLowerCase()));
        const invalid = all.filter((t) => !validTeams.has(t.toLowerCase()));

        if (invalid.length) {
          return res.status(400).json({
            error: `Te drużyny nie należą do tego turnieju: ${invalid.join(", ")}.`,
            code: "server.teamsNotInEvent",
            // Same nazwy - strona wstawia je w swoje zdanie.
            teams: invalid.join(", "),
          });
        }

        await pool.query(
          `
              INSERT INTO swiss_results
                (guild_id, event_id, stage, picks, correct_3_0, correct_0_3, correct_advancing, active)
              VALUES (?, ?, ?, ?, ?, ?, ?, 1)
              ON DUPLICATE KEY UPDATE
                event_id = VALUES(event_id),
                picks = VALUES(picks),
                correct_3_0 = VALUES(correct_3_0),
                correct_0_3 = VALUES(correct_0_3),
                correct_advancing = VALUES(correct_advancing),
                active = 1
              `,
          [
            guildId,
            event.id,
            stage,
            ...WYNIKI_SWISS.parametryZapisu({ x3_0, x0_3, advancing }),
          ],
        );

        res.json({ ok: true, stage, x3_0, x0_3, advancing });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.get(
    "/api/events/:slug/playoffs-results",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { guildId } = req;

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        const current = await getCurrentPlayoffs(pool, guildId, event.id);

        res.json({
          semifinalists: current.semifinalists,
          finalists: current.finalists,
          winner: current.winner[0] || null,
          third: current.third[0] || null,
        });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.post(
    "/api/events/:slug/playoffs-results",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { guildId } = req;

        const semifinalists = Array.isArray(req.body.semifinalists)
          ? req.body.semifinalists.map(String)
          : [];
        const finalists = Array.isArray(req.body.finalists)
          ? req.body.finalists.map(String)
          : [];
        const winner = req.body.winner ? String(req.body.winner) : null;
        const third = req.body.third ? String(req.body.third) : null;

        if (finalists.some((t) => !semifinalists.includes(t))) {
          return res
            .status(400)
            .json({
              error: "Finalists must be semifinalists",
              code: "server.finalistsMustBeSemis",
            });
        }

        if (winner && !finalists.includes(winner)) {
          return res.status(400).json({
            error: "Zwycięzca musi być finalistą.",
            code: "server.winnerIsFinalist",
          });
        }

        if (third && (third === winner || !semifinalists.includes(third))) {
          return res.status(400).json({
            error: "Invalid third place",
            code: "server.badThirdPlace",
          });
        }

        const all = [
          ...semifinalists,
          ...finalists,
          ...(winner ? [winner] : []),
          ...(third ? [third] : []),
        ];

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        // Limity wyniku z konfiguracji tego eventu (maksimum, bo wynik
        // wpisuje sie etapami - czesciowy tez musi sie zapisac).
        const limityWyniku = await getPhaseLimits(pool, guildId, event.id, "playoffs");

        const slotyWyniku = await getPhaseSlots(pool, guildId, event.id, "playoffs");

        const walidacjaWyniku = sprawdzWynik(
          "playoffs",
          limityWyniku,
          {
            semifinalists,
            finalists,
            winner: winner ? [winner] : [],
            third: third ? [third] : [],
          },
          slotyWyniku,
        );

        if (!walidacjaWyniku.ok) {
          return res.status(400).json({
            error: walidacjaWyniku.blad,
            code: walidacjaWyniku.kod,
          });
        }

        const teams = await loadEventTeamNames(pool, {
          eventId: event.id,
          guildId,
        });
        const invalid = all.filter((t) => !teams.includes(t));

        if (invalid.length) {
          return res.status(400).json({
            error: `Te drużyny nie należą do tego turnieju: ${invalid.join(", ")}.`,
            code: "server.teamsNotInEvent",
            // Same nazwy - strona wstawia je w swoje zdanie.
            teams: invalid.join(", "),
          });
        }

        // Jeden INSERT z ON DUPLICATE KEY UPDATE, tak samo jak w Swissie.
        //
        // Wczesniej bylo to "UPDATE ... active = 0" i zwykly INSERT, czyli
        // zapis wersjonowany - tyle ze tabela ma UNIQUE (guild_id, event_id)
        // i drugiego wiersza dla tego samego turnieju nigdy nie przyjmie.
        // Pierwszy zapis przechodzil, a KAZDY nastepny wywalal sie na
        // ER_DUP_ENTRY i wracal jako "Blad bazy danych." - mimo ze panel jest
        // zrobiony wlasnie do wpisywania wyniku etapami (najpierw
        // polfinalisci, potem finalisci, na koncu zwyciezca).
        //
        // Zlapane na zywo w PGL Major Singapore 2026: w bazie lezal wiersz
        // z dwoma polfinalistami, a dopisanie dwoch pozostalych juz nie
        // przechodzilo.
        await pool.query(
          `
              INSERT INTO playoffs_results
                (guild_id, event_id, picks, correct_semifinalists, correct_finalists, correct_winner, correct_third_place_winner, active)
              VALUES (?, ?, ?, ?, ?, ?, ?, 1)
              ON DUPLICATE KEY UPDATE
                picks = VALUES(picks),
                correct_semifinalists = VALUES(correct_semifinalists),
                correct_finalists = VALUES(correct_finalists),
                correct_winner = VALUES(correct_winner),
                correct_third_place_winner = VALUES(correct_third_place_winner),
                active = 1
              `,
          [
            guildId,
            event.id,
            ...WYNIKI_PLAYOFFS.parametryZapisu({
              semifinalists,
              finalists,

              // Pojedyncze opakowane w liste tutaj, zeby nazwa z przecinkiem
              // nie rozpadla sie na dwie druzyny.
              winner: winner ? [winner] : [],
              third: third ? [third] : [],
            }),
          ],
        );

        res.json({ ok: true, semifinalists, finalists, winner, third });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.get(
    "/api/events/:slug/doubleelim-results",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { guildId } = req;

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        const current = await getCurrentDoubleElimResults(
          pool,
          guildId,
          event.id,
        );

        res.json(current);
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.post(
    "/api/events/:slug/doubleelim-results",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { guildId } = req;

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        const sloty = await getPhaseSlots(pool, guildId, event.id, "doubleelim");

        // Limity wyniku z konfiguracji tego eventu (maksimum, bo wynik
        // wpisuje sie etapami - czesciowy tez musi sie zapisac).
        const limityWyniku = await getPhaseLimits(pool, guildId, event.id, "doubleelim");

        // WYBORY PO KLUCZU SLOTU, nie po czterech nazwach wpisanych w ten
        // plik. Dopoki staly tu te cztery, piaty slot formatu nie mial jak
        // dojechac do bazy: panel go pokazywal, admin wypelnial, a zapis go
        // po cichu gubil.
        const wybory = {};

        for (const slot of sloty) {
          wybory[slot.klucz] = Array.isArray(req.body[slot.klucz])
            ? req.body[slot.klucz].map(String)
            : [];
        }

        // SLOTY POCHODNE liczone z ich zrodel - i NADPISUJACE to, co przyszlo
        // w zadaniu. Slot pochodny nie ma wlasnej wartosci, wiec przyjmowanie
        // jej od klienta pozwalaloby wpisac zwyciezce sprzecznego z wynikiem
        // slotu zrodlowego. Liczone przy KAZDYM zapisie, zeby poprawka
        // w slocie zrodlowym przeszla przez cala drabinke.
        const pelne = deriveSlotResults(sloty, wybory);

        const all = sloty.flatMap((slot) => pelne[slot.klucz] || []);

        if (!all.length) {
          return res.status(400).json({
            error: "No teams selected",
            code: "server.noTeamsSelected",
          });
        }

        // POWTORKI W SLOCIE I MIEDZY SLOTAMI SPRAWDZA sprawdzWynik. Staly tu
        // wczesniej dwie wlasne kontrole, ktore robily to samo, tyle ze
        // ZAWSZE wymagaly rozlacznosci wszystkich slotow. Drabinka z definicji
        // powtarza druzyne: zwyciezca gornego finalu wchodzi do polfinalu,
        // wiec stoi w dwoch slotach naraz i zaden taki wynik nie dalby sie
        // zapisac. Teraz decyduje `unikalnosc` ze slotu - sprawdzWynik dostaje
        // `sloty`, bez ktorych brala sie domyslna rozlacznosc calej fazy.
        const walidacjaWyniku = sprawdzWynik(
          "doubleelim",
          limityWyniku,
          pelne,
          sloty,
        );

        if (!walidacjaWyniku.ok) {
          return res.status(400).json({
            error: walidacjaWyniku.blad,
            code: walidacjaWyniku.kod,
          });
        }

        const teams = await loadEventTeamNames(pool, {
          eventId: event.id,
          guildId,
        });

        // Unikalne nazwy, bo drabinka powtarza druzyne w slocie pochodnym -
        // bez tego ta sama nieznana nazwa trafialaby do komunikatu dwa razy.
        const invalid = [...new Set(all)].filter((t) => !teams.includes(t));

        if (invalid.length) {
          return res.status(400).json({
            error: `Te drużyny nie należą do tego turnieju: ${invalid.join(", ")}.`,
            code: "server.teamsNotInEvent",
            // Same nazwy - strona wstawia je w swoje zdanie.
            teams: invalid.join(", "),
          });
        }

        // ZAPIS IDZIE PRZEZ REPOZYTORIUM, nie przez wlasny INSERT.
        //
        // Stal tu drugi, co do znaku taki sam zapis do doubleelim_results
        // jak w utils/doubleelimRepository.js - a to repozytorium powstalo
        // wlasnie po to, zeby zapis byl w jednym miejscu (mowi to jego
        // naglowek). Dwie kopie jednego zapisu rozjezdzaja sie po cichu
        // i wlasnie zaczely: od migracji 0018 typ idzie takze do kolumny
        // `picks`, a kopia, ktorej ktos nie poprawi, zapisywalaby wiersz
        // bez niej.
        await saveDoubleElimResults(pool, {
          guildId,
          eventId: event.id,
          wybory: pelne,
        });

        // `wyliczone` mowi panelowi, ktorych pol NIE WOLNO dac do edycji.
        // Bez tego admin klikalby w slot pochodny, widzial zmiane na ekranie,
        // a po zapisie dostawal z powrotem wartosc wyliczona - bez slowa
        // wyjasnienia.
        res.json({
          ok: true,
          ...pelne,
          wyliczone: sloty.filter(isDerivedSlot).map((slot) => slot.klucz),
        });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.get(
    "/api/events/:slug/playin-results",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { guildId } = req;

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        const current = await getCurrentPlayinResults(pool, guildId, event.id);

        res.json(current);
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );

  app.post(
    "/api/events/:slug/playin-results",
    requireGuildAdmin(guildIdFromEventSlug),
    async (req, res) => {
      try {
        const { guildId } = req;

        const teams = Array.isArray(req.body.teams)
          ? Array.from(new Set(req.body.teams.map(String)))
          : [];

        // Id turnieju zostawila bramka requireGuildAdmin(guildIdFromEventSlug),
        // ktora i tak pobrala ten wiersz - patrz server/lib/eventResponses.js.
        const event = { id: req.eventId };

        if (!event.id) {
          return brakTurnieju(res);
        }

        // Limity wyniku z konfiguracji tego eventu (maksimum, bo wynik
        // wpisuje sie etapami - czesciowy tez musi sie zapisac).
        const limityWyniku = await getPhaseLimits(pool, guildId, event.id, "playin");

        const slotyWyniku = await getPhaseSlots(pool, guildId, event.id, "playin");

        const walidacjaWyniku = sprawdzWynik(
          "playin",
          limityWyniku,
          { teams },
          slotyWyniku,
        );

        if (!walidacjaWyniku.ok) {
          return res.status(400).json({
            error: walidacjaWyniku.blad,
            code: walidacjaWyniku.kod,
          });
        }

        const activeTeams = await loadEventTeamNames(pool, {
          eventId: event.id,
          guildId,
        });
        const invalid = teams.filter((t) => !activeTeams.includes(t));

        if (invalid.length) {
          return res.status(400).json({
            error: `Te drużyny nie należą do tego turnieju: ${invalid.join(", ")}.`,
            code: "server.teamsNotInEvent",
            // Same nazwy - strona wstawia je w swoje zdanie.
            teams: invalid.join(", "),
          });
        }

        // Play-In dostaje UPDATE, a dopiero jak nie bylo czego poprawic -
        // INSERT. Nie ON DUPLICATE KEY UPDATE jak w pozostalych fazach,
        // bo ta tabela ma klucz unikalny TYLKO po guild_id (patrz
        // migracja 0015): dopoki ona nie pojdzie na bazie, ON DUPLICATE
        // nadpisalby wiersz INNEGO turnieju tego serwera, podmieniajac mu
        // event_id. Tak napisany zapis zachowuje sie poprawnie i przed
        // migracja, i po niej - poprawka tego samego turnieju przechodzi
        // zawsze, a proba zapisania drugiego turnieju na starym kluczu
        // konczy sie bledem zamiast po cichu skasowac stary wynik.
        await runInTransaction(pool, async (conn) => {
          const [wynik] = await conn.query(
            `UPDATE playin_results
                SET picks = ?, correct_teams = ?, active = 1
              WHERE guild_id = ? AND event_id = ?`,
            [...WYNIKI_PLAYIN.parametryZapisu({ teams }), guildId, event.id],
          );

          if (wynik.affectedRows === 0) {
            await conn.query(
              `INSERT INTO playin_results (guild_id, event_id, picks, correct_teams, active)
                   VALUES (?, ?, ?, ?, 1)`,
              [guildId, event.id, ...WYNIKI_PLAYIN.parametryZapisu({ teams })],
            );
          }
        });

        res.json({ ok: true, teams });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Błąd bazy danych.",
          code: "server.dbError",
        });
      }
    },
  );
}
