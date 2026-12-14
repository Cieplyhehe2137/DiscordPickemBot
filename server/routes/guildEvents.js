// Zakladanie eventow i meczow w gildii.
//
// Cztery trasy: metadane gildii, utworzenie eventu oraz dodawanie meczow -
// pojedynczo i hurtem.
//
// FAZA MECZU JEST TU SPRAWDZANA, a nie przepisywana z żądania. Do tej pory
// `phase` szło prosto z ciała POST-a do INSERT-a, więc o tym, czy mecz
// będzie w ogóle widoczny, decydowała wyłącznie lista <option> na froncie.
// Ta lista była błędna: formularz pojedynczego meczu oferował SWISS,
// PLAY_IN i DOUBLE_ELIM, a panel Discorda pyta `WHERE m.phase = ?`
// wartościami swiss_stage1..3 / playin / playoffs / doubleelim. Zmierzone
// na produkcji: z czterech pozycji tamtego formularza trzy trafiały
// w ZERO meczów, a mecz założony jako „SWISS" nie pokazywał się w żadnym
// panelu - ani na Stage 1, ani nigdzie indziej.
//
// To jest dokładnie ta sama pomyłka, którą opisuje komentarz przy
// MATCH_PANEL_PHASE w server/app.js. Tam poprawiono odczyt; tutaj zapis.

/**
 * Fazy, w których mecz jest OSIĄGALNY.
 *
 * Nie jest to lista „ładnych nazw", tylko zbiór kluczy, dla których
 * utils/pickemPanelBuilder.js potrafi wystawić panel z przyciskiem
 * „Typuj mecze". Mecz zapisany poza tym zbiorem istnieje w bazie i nie
 * da się go wytypować - ani z Discorda, ani ze strony.
 *
 * Wartości po normalizePhase(), bo to ona jest w tym projekcie jedynym
 * źródłem prawdy o zapisie nazw faz (utils/phaseNames.js).
 */
import { parseStartTimeInput } from "../lib/startTime.js";
import { brakTurnieju } from "../lib/adminEvent.js";

const FAZY_MECZOW = new Set([
  "SWISS_STAGE1",
  "SWISS_STAGE2",
  "SWISS_STAGE3",
  "PLAYIN",
  "PLAYOFFS",
  "DOUBLEELIM",
]);

export function registerGuildEventRoutes(
  app,
  {
    getOpenEventId,
    io,
    loadEventTeamNames,
    logInfo,
    nextMatchNumber,
    normalizePhase,
    parseMatchList,
    pool,
    recalculateMatchPoints,
    requireGuildAdmin,
    runInTransaction,
  },
) {
  /**
   * Faza sprowadzona do postaci kanonicznej albo null.
   *
   * Przyjmujemy każdy wariant zapisu, który rozumie reszta systemu
   * ('swiss_stage1', 'SWISS_STAGE_1', 'stage1', 'play-in'), i odrzucamy
   * wszystko, czego nie da się potem wytypować - łącznie z gołym „SWISS",
   * bo panel Swiss bez numeru etapu nie istnieje.
   */
  function fazaMeczu(surowa) {
    const znormalizowana = normalizePhase(surowa);

    return FAZY_MECZOW.has(znormalizowana) ? znormalizowana : null;
  }

  /** Jedna odpowiedź na złą fazę, żeby obie trasy mówiły to samo. */
  function zlaFaza(res, surowa) {
    return res.status(400).json({
      error:
        `Nieznana faza meczu: „${surowa}". Mecz w takiej fazie nie pojawiłby ` +
        `się w żadnym panelu typowania. Dozwolone: ` +
        `${[...FAZY_MECZOW].join(", ")}.`,
      code: "server.badMatchPhase",
      allowed: [...FAZY_MECZOW],
      // Treść klamer dla tłumaczenia: `allowed` zostaje tablicą, bo to
      // kontrakt tej odpowiedzi, a zdanie potrzebuje gotowego napisu.
      phase: String(surowa),
      allowedText: [...FAZY_MECZOW].join(", "),
    });
  }

  app.get("/api/guilds/:guildId/meta", async (req, res) => {
    try {
      const { guildId } = req.params;

      res.json({
        guild: {
          id: guildId,
          name: "Hyperland",
          icon: null,
          description: "Competitive CS Pick'Em Community",
        },
      });
    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "Błąd bazy danych.",
        code: "server.dbError",
      });
    }
  });

  app.post(
    "/api/guilds/:guildId/events",
    requireGuildAdmin((req) => req.params.guildId),
    async (req, res) => {
      try {
        const { guildId } = req.params;
        const { name, slug } = req.body;

        if (!name || !slug) {
          return res.status(400).json({
            error: "Name and slug are required",
          });
        }

        // Nowy event powstaje jako UPCOMING / is_open = 0 / is_active = 0 -
        // dokładnie tak jak w /start_pickem na Discordzie, gdzie event staje
        // się aktywny dopiero po opublikowaniu panelu. Świadomie NIE otwieramy
        // go od razu: getOpenEventId() bierze najnowszy otwarty event, więc
        // utworzenie kolejnego przejęłoby trwający turniej.
        //
        // Wcześniej ten INSERT w ogóle nie wymieniał is_open / is_active
        // (kolumna is_open ma DEFAULT 0), ale odpowiadał status: "OPEN".
        // Panel pokazywał więc event jako otwarty, podczas gdy dla całego
        // typowania - i na Discordzie, i na WWW - on nie istniał, i nic nie
        // wskazywało przyczyny. Teraz stan jest jawny i zwracany zgodnie z
        // prawdą; otwarcie eventu robi się przyciskiem (POST .../status).
        const [result] = await pool.query(
          `
        INSERT INTO events (
          guild_id,
          name,
          slug,
          phase,
          status,
          is_open,
          is_active,
          is_archived
        )
        VALUES (?, ?, ?, 'NOT_STARTED', 'UPCOMING', 0, 0, 0)
        `,
          [guildId, name, slug],
        );

        res.json({
          ok: true,
          event: {
            id: result.insertId,
            guild_id: guildId,
            name,
            slug,
            phase: "NOT_STARTED",
            status: "UPCOMING",
            is_open: 0,
            is_active: 0,
          },
          // Dla UI: event trzeba jeszcze otworzyć, żeby przyjmował typy.
          wymagaOtwarcia: true,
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

  // Hurtowe tworzenie meczów z wklejonej listy. Pojedynczy modal to najdroższa
  // czynność przy stawianiu turnieju - IEM Cologne 2026 ma 106 meczów.
  //
  // dryRun pozwala zobaczyć, co się utworzy i co zostanie odrzucone, ZANIM
  // cokolwiek trafi do bazy. Sam zapis idzie w transakcji: albo powstają
  // wszystkie mecze, albo żaden - połowicznie utworzona faza byłaby gorsza od
  // braku, bo trzeba by ją rozpoznawać ręcznie.
  app.post(
    "/api/guilds/:guildId/events/:slug/matches/bulk",
    requireGuildAdmin((req) => req.params.guildId),
    async (req, res) => {
      try {
        const { guildId, slug } = req.params;
        const { phase, text, defaultBestOf = 3, dryRun = false } = req.body || {};

        if (!phase || !String(text || "").trim()) {
          return res
            .status(400)
            .json({
              error: "Wymagane: faza i lista meczów.",
              code: "server.phaseAndMatchesRequired",
            });
        }

        const fazaDoZapisu = fazaMeczu(phase);

        if (!fazaDoZapisu) return zlaFaza(res, phase);

        if (![1, 3, 5].includes(Number(defaultBestOf))) {
          return res
            .status(400)
            .json({
              error: "Domyślne BO musi wynosić 1, 3 albo 5.",
              code: "server.badDefaultBo",
            });
        }

        const [[event]] = await pool.query(
          "SELECT id FROM events WHERE guild_id = ? AND slug = ? LIMIT 1",
          [guildId, slug],
        );

        if (!event) return res.status(404).json({
          error: "Nie znaleziono turnieju.",
          code: "server.eventNotFound",
        });

        const { mecze, bledy, duplikaty } = parseMatchList(text, {
          domyslneBo: Number(defaultBestOf),
        });

        // Ta sama walidacja co przy pojedynczym meczu: drużyna musi należeć
        // do TEGO TURNIEJU. Nie luzujemy jej dla wygody, bo matches.team_a to
        // zwykły varchar - literówka przeszłaby do bazy i rozjechała
        // dopasowywanie wyników oraz typy graczy.
        //
        // Roster turnieju, a nie roster serwera: turniej, który ma własną
        // listę drużyn, przyjmuje je także wtedy, gdy są na serwerze
        // wyłączone. Bez tego nie dało się poprawić meczu w turnieju, który
        // się skończył, bo jego drużyny dawno wyłączono - a dokładnie po to
        // `event_teams` powstało. Turniej bez własnej listy schodzi na
        // `active = 1`, czyli zachowuje się jak przed tą zmianą
        // (utils/loadEventTeams.js).
        const aktywne = await loadEventTeamNames(pool, {
          eventId: event.id,
          guildId,
        });

        const znane = new Map(aktywne.map((name) => [name.toLowerCase(), name]));
        const nieznane = new Set();
        const doUtworzenia = [];

        for (const m of mecze) {
          const a = znane.get(m.teamA.toLowerCase());
          const b = znane.get(m.teamB.toLowerCase());

          if (!a) nieznane.add(m.teamA);
          if (!b) nieznane.add(m.teamB);

          if (a && b) {
            // Zapisujemy nazwę w brzmieniu z tabeli teams, a nie tak, jak
            // admin ją wkleił - inaczej "navi" i "NAVI" żyłyby obok siebie.
            doUtworzenia.push({ ...m, teamA: a, teamB: b });
          }
        }

        const podsumowanie = {
          rozpoznanych: mecze.length,
          doUtworzenia: doUtworzenia.length,
          bledy,
          duplikaty,
          nieznaneDruzyny: [...nieznane],
          podglad: doUtworzenia.slice(0, 200),
        };

        if (nieznane.size) {
          podsumowanie.wskazowka =
            aktywne.length === 0
              ? "Ten turniej nie ma ani jednej drużyny do wyboru. Dodaj je na stronie Drużyny (jest tam import z JSON) albo wskaż roster turnieju w sekcji Roster."
              : "Drużyny muszą należeć do tego turnieju. Popraw nazwy w liście, dodaj brakujące na stronie Drużyny albo dopisz je do rostera turnieju w sekcji Roster.";
        }

        if (dryRun) {
          return res.json({ ok: true, dryRun: true, ...podsumowanie });
        }

        if (!doUtworzenia.length) {
          return res.status(400).json({
            error: "Nie ma czego utworzyć — żadna linia nie przeszła walidacji.",
            code: "server.nothingToCreate",
            ...podsumowanie,
          });
        }

        // Numer ciagly w calym evencie - patrz utils/matchNumbers.js.
        let numer = await nextMatchNumber(pool, guildId, event.id);

        const utworzone = await runInTransaction(pool, async (conn) => {
          const lista = [];

          for (const m of doUtworzenia) {
            const [wynik] = await conn.query(
              `INSERT INTO matches
                          (guild_id, event_id, phase, match_no, team_a, team_b, best_of, is_locked)
                       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
              [guildId, event.id, fazaDoZapisu, numer, m.teamA, m.teamB, m.bestOf],
            );

            lista.push({ id: wynik.insertId, matchNo: numer, ...m });
            numer++;
          }

          return lista;
        });

        logInfo("matches", "Bulk match creation", {
          guildId,
          slug,
          phase: fazaDoZapisu,
          utworzonych: utworzone.length,
          odrzuconych: bledy.length,
          by: req.session?.user?.id,
        });

        io.emit("dashboard:refresh", { slug });

        res.json({ ok: true, utworzone, ...podsumowanie });
      } catch (err) {
        console.error(err);
        res.status(500).json({
          error: "Nie udało się utworzyć meczów.",
          code: "server.matchesCreateFailed",
        });
      }
    },
  );

  /*
   * HURTOWA ZMIANA FORMATU CAŁEJ FAZY.
   *
   * Format wpisuje się przy zakładaniu meczów, czyli zanim ktokolwiek
   * zobaczy drabinkę - i wtedy najłatwiej się pomylić. Poprawka po meczu
   * istniała od dawna (PATCH /api/matches/:matchId), ale jeden mecz na raz:
   * ośmioma kliknięciami na Swiss Stage 1, trzydziestoma trzema na pełnym
   * Majorze.
   *
   * ROZLICZONE MECZE ZOSTAJĄ NIETKNIĘTE. Zmiana BO meczowi, który ma już
   * wynik, przestawia sposób liczenia punktów za mapy pod ludźmi, którzy
   * dostali je wcześniej: przy BO1 mapy liczą się z pred_exact w typie,
   * przy BO3 i BO5 z osobnych typów na każdą mapę. Ta sama reguła stoi
   * w edycji meczu z Discorda, która mówi wprost „najpierw cofnij wynik".
   * Hurt tego nie łagodzi - wypisuje takie mecze i je omija.
   *
   * TYPY ZOSTAJĄ. Punkty za serię porównują tylko zwycięzcę, więc typ
   * 1:0 oddany na BO1 dalej liczy się po zmianie na BO3. Przepadają
   * punkty za mapy, bo przy BO3 biorą się z innego miejsca - i to jest
   * powód, dla którego podgląd pokazuje, ilu typów to dotknie, ZANIM
   * cokolwiek zapisze.
   */
  app.post(
    "/api/guilds/:guildId/events/:slug/matches/best-of",
    requireGuildAdmin((req) => req.params.guildId),
    async (req, res) => {
      try {
        const { guildId, slug } = req.params;
        const { phase, bestOf, dryRun = false } = req.body || {};

        const fazaDoZmiany = fazaMeczu(phase);

        if (!fazaDoZmiany) return zlaFaza(res, phase);

        const noweBo = Number(bestOf);

        if (![1, 3, 5].includes(noweBo)) {
          return res.status(400).json({
            error: "BO musi wynosić 1, 3 albo 5.",
            code: "server.badBo",
          });
        }

        const [[event]] = await pool.query(
          "SELECT id, name FROM events WHERE guild_id = ? AND slug = ? LIMIT 1",
          [guildId, slug],
        );

        // Zapytanie wyzej ZOSTAJE: ta trasa bierze gildie z req.params.guildId,
        // a nie z wiersza turnieju, wiec slug naprawde moze do niej nie pasowac
        // i to sprawdzenie jest jedynym, ktore to lapie.
        if (!event) {
          return brakTurnieju(res);
        }

        // Jedno zapytanie na wszystko, czego potrzebuje i podglad, i zapis:
        // ktore mecze, ile typow kazdy ma, czy jest rozliczony i czy wisza
        // przy nim punkty.
        const [mecze] = await pool.query(
          `
          SELECT
            m.id,
            m.match_no,
            m.team_a,
            m.team_b,
            m.best_of,

            (SELECT COUNT(*) FROM match_predictions p
              WHERE p.match_id = m.id) AS typow,

            (SELECT COUNT(*) FROM match_results r
              WHERE r.match_id = m.id) AS wynikow,

            (SELECT COUNT(*) FROM match_points mp
              WHERE mp.match_id = m.id) AS punktow

          FROM matches m

          WHERE m.guild_id = ?
            AND m.event_id = ?
            AND m.phase = ?

          ORDER BY COALESCE(m.match_no, 999999), m.id
          `,
          [guildId, event.id, fazaDoZmiany],
        );

        const rozliczone = mecze.filter((m) => Number(m.wynikow) > 0);
        const juzWFormacie = mecze.filter(
          (m) => Number(m.wynikow) === 0 && Number(m.best_of) === noweBo,
        );
        const doZmiany = mecze.filter(
          (m) => Number(m.wynikow) === 0 && Number(m.best_of) !== noweBo,
        );

        const opis = (m) =>
          `#${m.match_no ?? m.id} ${m.team_a} vs ${m.team_b} (BO${m.best_of})`;

        const podsumowanie = {
          phase: fazaDoZmiany,
          bestOf: noweBo,

          wszystkich: mecze.length,
          doZmiany: doZmiany.length,
          juzWFormacie: juzWFormacie.length,
          rozliczonych: rozliczone.length,

          // Ile typow przestawi sie na inne liczenie map. To jest liczba,
          // ktora admin ma zobaczyc przed zapisem.
          typow: doZmiany.reduce((suma, m) => suma + Number(m.typow), 0),

          podglad: doZmiany.map(opis),
          pominieteRozliczone: rozliczone.map(opis),
        };

        if (dryRun) {
          return res.json({ ok: true, dryRun: true, ...podsumowanie });
        }

        if (!doZmiany.length) {
          return res.status(400).json({
            // DWA ZDANIA, WIĘC DWA KODY. Jeden kod na oba znaczyłby, że
            // w obcym języku ginie informacja o meczach rozliczonych -
            // a to ona mówi, dlaczego formatu nie da się już zmienić.
            error:
              rozliczone.length > 0
                ? "Nie ma czego zmienić - wszystkie mecze tej fazy są już w tym formacie albo rozliczone."
                : "Nie ma czego zmienić - wszystkie mecze tej fazy są już w tym formacie.",
            code:
              rozliczone.length > 0
                ? "server.nothingToChangeOrSettled"
                : "server.nothingToChange",
            ...podsumowanie,
          });
        }

        const identyfikatory = doZmiany.map((m) => m.id);

        await runInTransaction(pool, async (conn) => {
          await conn.query(
            `
            UPDATE matches
               SET best_of = ?
             WHERE guild_id = ?
               AND event_id = ?
               AND phase = ?
               AND id IN (?)
            `,
            [noweBo, guildId, event.id, fazaDoZmiany, identyfikatory],
          );
        });

        /*
         * Przeliczamy TYLKO te mecze, przy ktorych wisza punkty.
         *
         * Rozliczone omijamy, wiec w normalnym biegu rzeczy punktow tu nie
         * ma i petla nie wykonuje ani jednego obrotu. Zostaja przypadki po
         * cofnietym wyniku: wtedy recalculateMatchPoints kasuje wiersze
         * policzone dla poprzedniego formatu. Kazde takie wywolanie
         * przebudowuje klasyfikacje eventu, wiec wolanie go dla wszystkich
         * meczow kosztowaloby tyle przebudow, ile meczow w fazie.
         */
        const doPrzeliczenia = doZmiany.filter((m) => Number(m.punktow) > 0);

        for (const mecz of doPrzeliczenia) {
          await recalculateMatchPoints(
            pool,
            guildId,
            event.id,
            mecz.id,
            noweBo,
          );
        }

        logInfo("matches", "Bulk best-of change", {
          guildId,
          eventId: event.id,
          slug,
          phase: fazaDoZmiany,
          bestOf: noweBo,
          zmienionych: doZmiany.length,
          pominietychRozliczonych: rozliczone.length,
          przeliczonych: doPrzeliczenia.length,
          typow: podsumowanie.typow,
          by: req.session?.user?.id,
        });

        io.emit("dashboard:refresh", { slug });

        res.json({
          ok: true,
          zmienione: doZmiany.length,
          przeliczone: doPrzeliczenia.length,
          ...podsumowanie,
        });
      } catch (err) {
        console.error(err);

        res.status(500).json({
          error: "Nie udało się zmienić formatu meczów.",
          code: "server.bestOfChangeFailed",
        });
      }
    },
  );

  app.post(
    "/api/guilds/:guildId/events/:slug/matches",
    requireGuildAdmin((req) => req.params.guildId),
    async (req, res) => {
      try {
        const { guildId, slug } = req.params;
        const { phase, teamA, teamB, bestOf, startTimeUtc } = req.body;

        if (!phase || !teamA || !teamB || ![1, 3, 5].includes(Number(bestOf))) {
          return res.status(400).json({
            error:
              "phase, teamA, teamB and a valid bestOf (1, 3 or 5) are required",
          });
        }

        const fazaDoZapisu = fazaMeczu(phase);

        if (!fazaDoZapisu) return zlaFaza(res, phase);

        // Godzina startu idzie przez jedna regule dla calego API -
        // patrz lib/startTime.js. Formularz "dodaj mecz" wysylal tu sciane
        // zegara z przegladarki i mecz blokowal sie dwie godziny za pozno.
        const start = parseStartTimeInput(startTimeUtc);

        if (!start.ok) {
          return res.status(400).json({
            error: start.reason,
            code: start.code,
          });
        }

        if (teamA === teamB) {
          return res.status(400).json({
            error: "Drużyny muszą być różne.",
            code: "server.teamsMustDiffer",
          });
        }

        const [[event]] = await pool.query(
          "SELECT id FROM events WHERE guild_id = ? AND slug = ? LIMIT 1",
          [guildId, slug],
        );

        // Zapytanie wyzej ZOSTAJE: ta trasa bierze gildie z req.params.guildId,
        // a nie z wiersza turnieju, wiec slug naprawde moze do niej nie pasowac
        // i to sprawdzenie jest jedynym, ktore to lapie.
        if (!event) {
          return brakTurnieju(res);
        }

        // Drużyny TEGO TURNIEJU, z zapasem w rosterze serwera - patrz
        // utils/loadEventTeams.js i uwaga przy walidacji hurtowej wyżej.
        const dopuszczone = await loadEventTeamNames(pool, {
          eventId: event.id,
          guildId,
        });

        const znane = new Set(dopuszczone);

        if (!znane.has(teamA) || !znane.has(teamB)) {
          return res.status(400).json({
            error: "Obie drużyny muszą należeć do tego turnieju.",
            code: "server.bothTeamsInEvent",
          });
        }

        const numerMeczu = await nextMatchNumber(pool, guildId, event.id);

        const [result] = await pool.query(
          `
              INSERT INTO matches (
                  guild_id, event_id, phase, match_no, team_a, team_b, best_of, start_time_utc, is_locked
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
              `,
          [
            guildId,
            event.id,
            fazaDoZapisu,
            numerMeczu,
            teamA,
            teamB,
            Number(bestOf),
            start.utc,
          ],
        );

        res.json({
          ok: true,
          match: {
            id: result.insertId,
            guild_id: guildId,
            event_id: event.id,

            // To, co NAPRAWDĘ stoi w bazie, a nie to, co przysłał front -
            // inaczej panel pokazywałby po dodaniu fazę, której tam nie ma.
            phase: fazaDoZapisu,

            match_no: numerMeczu,
            team_a: teamA,
            team_b: teamB,
            best_of: Number(bestOf),
            start_time_utc: start.utc,
            is_locked: 0,
          },
        });

        io.emit("dashboard:refresh", { slug });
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
