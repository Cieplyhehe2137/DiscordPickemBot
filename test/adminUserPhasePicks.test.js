// Administrator wpisuje typ FAZOWY za gracza
// (server/routes/adminUserPhasePicks.js).
//
// Drugi rodzaj typow obok meczowych: nie wynik spotkania, tylko listy
// druzyn - kto pojdzie 3-0, kto awansuje, kto wygra turniej, MVP. Piec
// tabel, piec zestawow regul.
//
// CZEGO PILNUJE TEN PLIK. Tak jak przy meczach, przede wszystkim ODMOW -
// bo to znowu trasa, ktora zmienia czyjas pozycje w klasyfikacji bez jego
// udzialu:
//
//   1. liczebnosc grup musi sie zgadzac z konfiguracja TEGO turnieju;
//   2. w playoffach musi zgadzac sie HIERARCHIA drabinki, czego kontrola
//      liczebnosci nie widzi: zwyciezca z finalistow, finalisci
//      z polfinalistow, trzecie miejsce spoza finalu;
//   3. druzyny musza nalezec do turnieju;
//   4. typ zapisuje sie na nazwe GRACZA, nie admina - przy fazach to nie
//      drobiazg, bo nazwa leci do kolumny razem z typem i to ona pokazuje
//      sie potem w klasyfikacji;
//   5. punkty przeliczaja sie tylko wtedy, gdy wynik fazy JEST juz
//      oglosozny - inaczej calculateScores zapisaloby zera.
//
// WALIDATOR JEST PRAWDZIWY. sprawdzTyp wstrzykuje z utils/eventPickemConfig,
// a nie atrape - inaczej te testy sprawdzalyby wlasne wyobrazenie o regulach
// zamiast regul, ktore obowiazuja gracza.

const test = require("node:test");
const assert = require("node:assert/strict");

const { sprawdzTyp } = require("../utils/eventPickemConfig");

const MODUL = "../server/routes/adminUserPhasePicks.js";

const EVENT = {
  id: 102,
  guild_id: "1161660208951607397",
  name: "PGL",
  is_archived: 0,
};
const GRACZ = "461851082570596352";
const ADMIN = "999000111222333444";

const DRUZYNY = [
  "Heroic", "Imperial", "Vitality", "Spirit",
  "Falcons", "NAVI", "G2", "FaZe",
  "MOUZ", "Liquid", "9z", "Lynn Vision",
];

async function postaw({
  event = EVENT,
  nazwa = "cieplyhehe",
  poprzedni = null,
  jestWynikFazy = false,
  kandydat = { id: 7, nickname: "donk" },
  poprzedniMvp = null,
  limity = null,
} = {}) {
  const { registerAdminUserPhasePickRoutes } = await import(MODUL);

  const slad = { sql: [], dziennik: [], przeliczenia: [] };

  const pool = {
    async query(sql, params) {
      slad.sql.push({ sql, params });

      if (sql.includes("FROM events")) return [event ? [event] : []];
      if (sql.includes("FROM user_profiles")) return [[]];
      if (sql.includes("FROM mvp_candidates")) return [kandydat ? [kandydat] : []];
      if (sql.includes("FROM mvp_predictions")) {
        return [poprzedniMvp ? [{ candidate_id: poprzedniMvp }] : []];
      }
      if (sql.includes("_results")) return [jestWynikFazy ? [{ jest: 1 }] : []];
      if (sql.includes("INSERT INTO")) return [{}];

      // odczyt poprzedniego typu
      return [poprzedni ? [poprzedni] : []];
    },
  };

  let uchwyt = null;

  registerAdminUserPhasePickRoutes(
    { post: (sciezka, _s, handler) => { uchwyt = { sciezka, handler }; } },
    {
      pool,
      requireGuildAdmin: () => (req, res, next) => next(),
      guildIdFromEventSlug: () => null,
      getPhaseLimits: async (_p, _g, _e, faza) =>
        limity ?? {
          stage1: { x3_0: 2, x0_3: 2, advancing: 6 },
          stage2: { x3_0: 2, x0_3: 2, advancing: 6 },
          stage3: { x3_0: 2, x0_3: 2, advancing: 6 },
          playin: { teams: 8 },
          playoffs: { semifinalists: 4, finalists: 2, winner: 1, third: 1 },
          doubleelim: {
            upperFinalA: 2, lowerFinalA: 2, upperFinalB: 2, lowerFinalB: 2,
          },
        }[faza],
      sprawdzTyp,
      loadAllGuildTeamNames: async () => DRUZYNY,

      // Wariant dla GRACZA, ktory odsiewa druzyny nieaktywne. Trasa admina
      // nie ma prawa go dotknac - admin poprawia takze etapy zamkniete,
      // a te z natury zawieraja druzyny, ktore juz odpadly.
      loadEventTeamNames: async () => {
        throw new Error(
          "trasa admina siegnela po liste BEZ nieaktywnych druzyn",
        );
      },
      calculateScores: async (...a) => { slad.przeliczenia.push(a); },
      logTournamentAction: async (w) => { slad.dziennik.push(w); },
      findNameFromPicks: async () => nazwa,
    },
  );

  return { uchwyt, slad };
}

async function wywolaj(uchwyt, { params, body, actorId = ADMIN }) {
  let odp = null;

  const res = {
    status(k) { odp = { ...(odp || {}), status: k }; return res; },
    json(d) { odp = { status: odp?.status ?? 200, dane: d }; return res; },
  };

  await uchwyt.handler(
    { params, body, session: { user: { id: actorId } } },
    res,
  );

  return odp;
}

const SWISS_OK = {
  x3_0: ["Heroic", "Imperial"],
  x0_3: ["Vitality", "Spirit"],
  advancing: ["Falcons", "NAVI", "G2", "FaZe", "MOUZ", "Liquid"],
};

/* ============================================================
   ODMOWY
   ============================================================ */

test("trasa stoi pod adresem z turniejem, graczem i faza", async () => {
  const { uchwyt } = await postaw();

  assert.equal(
    uchwyt.sciezka,
    "/api/events/:slug/admin/users/:userId/phases/:phase/prediction",
  );
});

test("odmawia przy nieznanej fazie", async () => {
  const { uchwyt, slad } = await postaw();

  for (const phase of ["stage9", "finaly", "", "swiss"]) {
    const w = await wywolaj(uchwyt, {
      params: { slug: "pgl", userId: GRACZ, phase },
      body: SWISS_OK,
    });

    assert.equal(w.status, 400, `faza=${phase}`);
    assert.equal(w.dane.code, "server.unknownPhase");
  }

  assert.equal(
    slad.sql.filter((q) => q.sql.includes("INSERT")).length,
    0,
    "nie wolno niczego zapisac",
  );
});

test("odmawia przy identyfikatorze, ktory nie jest Discordowy", async () => {
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: "abc", phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.badUserId");
});

test("odmawia, gdy nie ma takiego turnieju", async () => {
  const { uchwyt } = await postaw({ event: null });

  const w = await wywolaj(uchwyt, {
    params: { slug: "nie-ma", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.status, 404);
  assert.equal(w.dane.code, "server.eventNotFound");
});

test("odmawia, gdy gracz jest nieznany", async () => {
  const { uchwyt } = await postaw({ nazwa: null });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.status, 404);
  assert.equal(w.dane.code, "server.unknownUser");
});

/* ============================================================
   REGULY FAZY
   ============================================================ */

test("liczebnosc grup musi zgadzac sie z konfiguracja turnieju", async () => {
  const { uchwyt, slad } = await postaw();

  // Trzy druzyny 3-0 zamiast dwoch.
  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: { ...SWISS_OK, x3_0: ["Heroic", "Imperial", "G2"] },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.badPhasePick");
  assert.match(w.dane.error, /3-0/);

  assert.equal(slad.sql.filter((q) => q.sql.includes("INSERT")).length, 0);
});

test("limit z konfiguracji turnieju bije wartosc domyslna", async () => {
  // Turniej z innym formatem: po jednej druzynie 3-0 i 0-3, cztery awanse.
  const { uchwyt } = await postaw({
    limity: { x3_0: 1, x0_3: 1, advancing: 4 },
  });

  const dobry = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: {
      x3_0: ["Heroic"],
      x0_3: ["Vitality"],
      advancing: ["Falcons", "NAVI", "G2", "FaZe"],
    },
  });

  assert.equal(dobry.status, 200);

  // A typ pasujacy do DOMYSLNEGO formatu ma zostac odrzucony.
  const zly = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(zly.status, 400);
});

test("playoffy: zwyciezca musi byc finalista", async () => {
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "playoffs" },
    body: {
      semifinalists: ["Heroic", "Imperial", "Vitality", "Spirit"],
      finalists: ["Heroic", "Imperial"],
      winner: ["Vitality"],
      third: ["Spirit"],
    },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.winnerFromFinalists");
});

test("playoffy: finalisci musza pochodzic z polfinalistow", async () => {
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "playoffs" },
    body: {
      semifinalists: ["Heroic", "Imperial", "Vitality", "Spirit"],
      finalists: ["Heroic", "G2"],
      winner: ["Heroic"],
      third: ["Vitality"],
    },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.finalistsFromSemis");
});

test("playoffy: trzecie miejsce nie moze byc finalista", async () => {
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "playoffs" },
    body: {
      semifinalists: ["Heroic", "Imperial", "Vitality", "Spirit"],
      finalists: ["Heroic", "Imperial"],
      winner: ["Heroic"],
      third: ["Imperial"],
    },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.thirdNotFinalist");
});

test("playoffy: poprawna drabinka przechodzi", async () => {
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "playoffs" },
    body: {
      semifinalists: ["Heroic", "Imperial", "Vitality", "Spirit"],
      finalists: ["Heroic", "Imperial"],
      winner: ["Heroic"],
      third: ["Vitality"],
    },
  });

  assert.equal(w.status, 200);
});

test("druzyny spoza turnieju sa odrzucane", async () => {
  const { uchwyt, slad } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: { ...SWISS_OK, x3_0: ["Heroic", "Astralis"] },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.teamsNotInEvent");
  assert.match(w.dane.teams, /Astralis/);

  assert.equal(slad.sql.filter((q) => q.sql.includes("INSERT")).length, 0);
});

/* ============================================================
   ZAPIS
   ============================================================ */

test("swiss trafia do swojej tabeli, kolumn i etapu", async () => {
  const { uchwyt, slad } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage2" },
    body: SWISS_OK,
  });

  assert.equal(w.status, 200);

  const zapis = slad.sql.find((q) => q.sql.includes("INSERT INTO"));

  assert.match(zapis.sql, /swiss_predictions/);
  assert.match(zapis.sql, /pick_3_0/);
  assert.match(zapis.sql, /pick_0_3/);
  assert.match(zapis.sql, /advancing/);

  // Etap bierze sie z nazwy fazy, nie z zadania.
  assert.ok(zapis.params.includes("stage2"), "brak etapu w zapisie");

  // Druzyny sklejone przecinkami, jak u gracza.
  assert.ok(zapis.params.includes("Heroic, Imperial"));
});

test("playoffy: zwyciezca i trzecie miejsce ida jako POJEDYNCZE nazwy", async () => {
  const { uchwyt, slad } = await postaw();

  await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "playoffs" },
    body: {
      semifinalists: ["Heroic", "Imperial", "Vitality", "Spirit"],
      finalists: ["Heroic", "Imperial"],
      winner: ["Heroic"],
      third: ["Vitality"],
    },
  });

  const zapis = slad.sql.find((q) => q.sql.includes("INSERT INTO"));

  assert.match(zapis.sql, /third_place_winner/);

  // Lista idzie sklejona, ale zwyciezca to goła nazwa - inaczej kolumna
  // varchar(255) dostalaby "Heroic" z przecinkiem i porownania przestalyby
  // trafiac.
  assert.ok(zapis.params.includes("Heroic, Imperial"), "finalisci jako lista");
  assert.ok(zapis.params.includes("Heroic"), "zwyciezca jako sama nazwa");
  assert.ok(zapis.params.includes("Vitality"), "trzecie miejsce jako nazwa");
});

test("zapis idzie na nazwe GRACZA, nie admina", async () => {
  // Przy fazach to nie drobiazg: nazwa leci do kolumny razem z typem
  // i to ona pokazuje sie potem w klasyfikacji.
  const { uchwyt, slad } = await postaw({ nazwa: "Sikor96" });

  await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
    actorId: ADMIN,
  });

  const zapis = slad.sql.find((q) => q.sql.includes("INSERT INTO"));

  assert.ok(zapis.params.includes(GRACZ), "identyfikator gracza");
  assert.ok(zapis.params.includes("Sikor96"), "nazwa gracza");
  assert.ok(!zapis.params.includes(ADMIN), "identyfikator admina w typie");
});

test("zostawia slad w dzienniku", async () => {
  const { uchwyt, slad } = await postaw();

  await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(slad.dziennik.length, 1);

  const wpis = slad.dziennik[0];

  assert.equal(wpis.actorId, ADMIN);
  assert.equal(wpis.action, "phase_pick_for_user");
  assert.match(wpis.newValue, /stage1/);

  for (const w of [wpis.oldValue, wpis.newValue]) {
    assert.ok(w.length <= 64, `wpis dluzszy niz kolumna: ${w.length}`);
  }
});

/* ============================================================
   PUNKTY
   ============================================================ */

test("wynik fazy oglosozny: punkty przeliczone", async () => {
  const { uchwyt, slad } = await postaw({ jestWynikFazy: true });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.dane.punktyPrzeliczone, true);
  assert.deepEqual(slad.przeliczenia, [[EVENT.guild_id, EVENT.id]]);
});

test("turniej zarchiwizowany: typ zapisany, punkty NIE przeliczone", async () => {
  // calculateScores przelicza punkty faz CALEGO turnieju i przebudowuje
  // klasyfikacje. Przy turnieju zakonczonym to znaczy: podmien zapisane
  // wyniki wyliczonymi. Zmierzone na IEM Cologne - 108 punktow roznicy -
  // wiec wpisanie jednego typu ruszyloby miejsca calej stawce.
  const { uchwyt, slad } = await postaw({
    event: { ...EVENT, is_archived: 1 },
    jestWynikFazy: true,
  });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.status, 200, "typ ma sie zapisac mimo archiwum");

  assert.ok(
    slad.sql.some((q) => q.sql.includes("INSERT INTO")),
    "typ nie zostal zapisany",
  );

  assert.deepEqual(slad.przeliczenia, [], "klasyfikacja ruszona mimo archiwum");

  assert.equal(w.dane.punktyPrzeliczone, false);
  assert.equal(w.dane.zarchiwizowany, true, "panel ma o tym powiedziec");
});

test("brak wyniku fazy: nie ma czego przeliczac", async () => {
  // calculateScores zapisaloby wtedy zera - a wynik dopiero bedzie.
  const { uchwyt, slad } = await postaw({ jestWynikFazy: false });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.dane.punktyPrzeliczone, false);
  assert.deepEqual(slad.przeliczenia, []);
});

/* ============================================================
   MVP
   ============================================================ */

test("MVP: zapisuje glos na kandydata", async () => {
  const { uchwyt, slad } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "mvp" },
    body: { candidate_id: 7 },
  });

  assert.equal(w.status, 200);
  assert.equal(w.dane.prediction.candidate_id, 7);
  assert.equal(w.dane.prediction.nickname, "donk");

  const zapis = slad.sql.find((q) => q.sql.includes("INSERT INTO"));

  assert.match(zapis.sql, /mvp_predictions/);
  assert.ok(zapis.params.includes(7));
});

test("MVP: kandydat musi istniec i byc aktywny w tym serwerze", async () => {
  const { uchwyt, slad } = await postaw({ kandydat: null });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "mvp" },
    body: { candidate_id: 999 },
  });

  assert.equal(w.status, 404);
  assert.equal(w.dane.code, "server.mvpCandidateNotFound");
  assert.equal(slad.sql.filter((q) => q.sql.includes("INSERT")).length, 0);

  // Zapytanie o kandydata musi wiazac go z serwerem turnieju.
  const pytanie = slad.sql.find((q) => q.sql.includes("FROM mvp_candidates"));

  assert.match(pytanie.sql, /guild_id = \?/);
  assert.match(pytanie.sql, /is_active = 1/);
  assert.ok(pytanie.params.includes(EVENT.guild_id));
});

/* ============================================================
   DRUZYNY, KTORE JUZ ODPADLY
   ============================================================ */

test("lista dozwolonych druzyn OBEJMUJE nieaktywne", async (t) => {
  // Gracz typuje biezacy etap, wiec jemu wystarcza druzyny aktywne.
  // Admin poprawia takze etapy zamkniete - a typ na Swiss Stage 1 z natury
  // zawiera druzyny, ktore dzis sa nieaktywne. Zmierzone na PGL Major
  // Singapore 2026: z DZIESIECIU druzyn w typie gracza na pierwszy etap
  // siedem bylo juz nieaktywnych, wiec zapis tego samego typu z powrotem
  // konczyl sie odmowa.
  //
  // Atrapa `loadEventTeamNames` w postaw() rzuca wyjatkiem, wiec gdyby
  // trasa po nia siegnela, ten test zapalilby sie na 500 zamiast 200.
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: SWISS_OK,
  });

  assert.equal(w.status, 200, "typ z pelnej listy ma przejsc");

  t.diagnostic("trasa uzyla listy z nieaktywnymi");
});

test("literowke nadal lapie", async () => {
  // Rozluznienie dotyczy WYLACZNIE flagi `active`. Nazwa spoza slownika
  // druzyn serwera jest dalej odrzucana - i to jest jedyny blad, ktory ta
  // kontrola moze zlapac.
  const { uchwyt } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, phase: "stage1" },
    body: { ...SWISS_OK, x3_0: ["Heroic", "Hero1c"] },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.teamsNotInEvent");
  assert.match(w.dane.teams, /Hero1c/);
});

test("slownik serwera: bez filtra `active` i bez rosteru turnieju", async () => {
  // Sam pomocnik, bez trasy.
  //
  // DWA ZAWEZENIA, KTORYCH TU BYC NIE MOZE - obu probowalem po kolei
  // i obu nauczyl mnie pomiar na produkcji:
  //
  //   `active = 1`   bo ta flaga gasnie po odpadnieciu druzyny;
  //   `event_teams`  bo roster turnieju jest PRZYCINANY w miare odpadania
  //                  (16 druzyn przy 34 w slowniku serwera), wiec typ
  //                  z pierwszego etapu Swiss w nim nie mieszka.
  //
  // Pierwsza moja poprawka celowala wylacznie w `active` i nic nie dala,
  // bo turniej roster MA i zapas nigdy nie byl wolany.
  const { loadAllGuildTeamNames } = require("../utils/loadEventTeams");

  const zapytania = [];

  const pool = {
    async query(sql, params) {
      zapytania.push({ sql, params });

      return [[{ name: "Heroic" }, { name: "Vitality" }]];
    },
  };

  const nazwy = await loadAllGuildTeamNames(pool, "1161660208951607397");

  assert.deepEqual(nazwy, ["Heroic", "Vitality"]);

  assert.equal(zapytania.length, 1, "jedno zapytanie, bez rosteru turnieju");

  const sql = zapytania[0].sql;

  assert.doesNotMatch(
    sql,
    /active\s*=\s*1/,
    "filtr `active` odsiewa odpadle druzyny - czyli zmiana nic nie daje",
  );

  assert.doesNotMatch(
    sql,
    /event_teams/,
    "roster turnieju jest przyciety - typ z zamknietego etapu w nim nie ma",
  );

  assert.match(sql, /FROM\s+teams/);
  assert.deepEqual(zapytania[0].params, ["1161660208951607397"]);
});

test("slownik serwera wymaga identyfikatora serwera", async () => {
  // Bez guild_id zapytanie oddaloby druzyny WSZYSTKICH spolecznosci -
  // a serwis obsluguje dwie.
  const { loadAllGuildTeamNames } = require("../utils/loadEventTeams");

  await assert.rejects(
    () => loadAllGuildTeamNames({ query: async () => [[]] }, null),
    /guildId/,
  );
});

test("MVP: identyfikator kandydata musi byc liczba", async () => {
  const { uchwyt } = await postaw();

  for (const candidate_id of ["abc", 0, -3, null, undefined, 1.5]) {
    const w = await wywolaj(uchwyt, {
      params: { slug: "pgl", userId: GRACZ, phase: "mvp" },
      body: { candidate_id },
    });

    assert.equal(w.status, 400, `candidate_id=${candidate_id}`);
    assert.equal(w.dane.code, "server.badMvpCandidate");
  }
});
