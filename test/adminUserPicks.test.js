// Administrator wpisuje typ za gracza (server/routes/adminUserPicks.js).
//
// PO CO TA TRASA. Mecze bywaja opoznione: w systemie stoi godzina
// z harmonogramu, a poprzednie spotkanie sie przeciaga. Typowanie zamyka
// sie o godzinie z harmonogramu, wiec gracz czekajacy na faktyczny poczatek
// zastaje zamkniete okno. Zwykle wystarczy odblokowac mecz, ale gdy gracz
// podal typ na Discordzie, a otwarcie wszystkim daloby przewage tym, ktorzy
// wiedza juz wiecej - admin wpisuje typ za niego.
//
// CZEGO PILNUJE TEN PLIK. To jest JEDYNA trasa w serwisie, ktora zmienia
// czyjas pozycje w klasyfikacji bez jego udzialu, wiec sprawdzane sa tu
// nie tylko zapisy, ale przede wszystkim odmowy:
//
//   1. mecz musi nalezec do turnieju z adresu - inaczej administrator
//      jednego serwera wpisywalby typy w meczach drugiego, podajac sam
//      identyfikator meczu (serwis obsluguje dwie spolecznosci);
//   2. gracz musi byc znany - literowka w identyfikatorze stworzylaby
//      w klasyfikacji ducha, ktorego nikt nie potrafi nazwac;
//   3. typ musi przejsc TE SAME reguly co typ gracza;
//   4. kazde uzycie zostawia wpis w dzienniku;
//   5. przy meczu, ktory ma juz wynik, punkty musza zostac przeliczone -
//      inaczej typ wpisany po fakcie nie daje graczowi ani punktu i cala
//      funkcja jest pozorna.
//
// Baza nie jest tu potrzebna: trasa dostaje pule i wszystkie zaleznosci
// z zewnatrz, wiec podstawiam atrapy i sprawdzam, CO zostalo zawolane.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../server/routes/adminUserPicks.js";

const MECZ = {
  id: 604,
  guild_id: "1161660208951607397",
  event_id: 102,
  best_of: 3,
  team_a: "Heroic",
  team_b: "Imperial",
  match_no: 64,
  is_archived: 0,
};

const GRACZ = "461851082570596352";

/** Poprawny typ Bo3 2:0. */
const TYP_BO3 = {
  series: { pred_a: 2, pred_b: 0 },
  maps: [
    { map_no: 1, pred_exact_a: 13, pred_exact_b: 5 },
    { map_no: 2, pred_exact_a: 16, pred_exact_b: 14 },
  ],
};

/**
 * Stawia trase na atrapach i oddaje uchwyt do niej plus zapis tego,
 * co sie zdarzylo.
 */
async function postaw({
  mecz = MECZ,
  nazwaZTypow = "cieplyhehe",
  profil = null,
  poprzedniTyp = null,
  jestWynik = false,
} = {}) {
  const { registerAdminUserPickRoutes } = await import(MODUL);

  const slad = {
    zapisy: [],
    dziennik: [],
    przeliczenia: [],
    sql: [],
  };

  const pool = {
    async query(sql, params) {
      slad.sql.push({ sql, params });

      if (sql.includes("FROM matches m")) return [mecz ? [mecz] : []];

      if (sql.includes("FROM user_profiles")) {
        return [profil ? [{ nazwa: profil }] : []];
      }

      if (sql.includes("FROM match_predictions")) {
        return [poprzedniTyp ? [poprzedniTyp] : []];
      }

      if (sql.includes("FROM match_results")) {
        return [jestWynik ? [{ match_id: mecz.id }] : []];
      }

      return [[]];
    },
  };

  // runInTransaction dostaje polaczenie, ktore tylko zapamietuje zapytania.
  const runInTransaction = async (_pool, praca) => {
    const conn = {
      async query(sql, params) {
        slad.zapisy.push({ sql, params });

        return [{}];
      },
    };

    return praca(conn);
  };

  let uchwyt = null;

  const app = {
    post(sciezka, _straznik, handler) {
      uchwyt = { sciezka, handler };
    },
  };

  registerAdminUserPickRoutes(app, {
    pool,
    requireGuildAdmin: () => (req, res, next) => next(),
    guildIdFromEventSlug: () => null,
    runInTransaction,
    recalculateMatchPoints: async (...args) => {
      slad.przeliczenia.push(args);
    },
    logTournamentAction: async (wpis) => {
      slad.dziennik.push(wpis);
    },
    findNameFromPicks: async () => nazwaZTypow,
  });

  return { uchwyt, slad };
}

/** Udaje req/res i oddaje to, co trasa odeslala. */
async function wywolaj(uchwyt, { params, body, actorId = "999000111222333444" }) {
  let odpowiedz = null;

  const res = {
    status(kod) {
      odpowiedz = { ...(odpowiedz || {}), status: kod };

      return res;
    },
    json(dane) {
      odpowiedz = { status: odpowiedz?.status ?? 200, dane };

      return res;
    },
  };

  await uchwyt.handler(
    { params, body, session: { user: { id: actorId } } },
    res,
  );

  return odpowiedz;
}

/* ============================================================
   ODMOWY
   ============================================================ */

test("trasa stoi pod adresem z turniejem, graczem i meczem", async () => {
  const { uchwyt } = await postaw();

  assert.equal(
    uchwyt.sciezka,
    "/api/events/:slug/admin/users/:userId/matches/:matchId/prediction",
  );
});

test("odmawia przy identyfikatorze, ktory nie jest Discordowy", async () => {
  const { uchwyt, slad } = await postaw();

  for (const userId of ["abc", "123", "", "461851082570596352x"]) {
    const w = await wywolaj(uchwyt, {
      params: { slug: "pgl", userId, matchId: "604" },
      body: TYP_BO3,
    });

    assert.equal(w.status, 400, `userId=${userId}`);
    assert.equal(w.dane.code, "server.badUserId");
  }

  assert.deepEqual(slad.zapisy, [], "nie wolno niczego zapisac");
});

test("odmawia, gdy mecz nie nalezy do turnieju z adresu", async () => {
  // Zapytanie laczy mecz z turniejem po slugu, wiec brak wiersza znaczy
  // "ten mecz nie jest z tego turnieju" - i wlasnie to chroni drugi serwer.
  const { uchwyt, slad } = await postaw({ mecz: null });

  const w = await wywolaj(uchwyt, {
    params: { slug: "inny-turniej", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.status, 404);
  assert.equal(w.dane.code, "server.matchNotFound");
  assert.deepEqual(slad.zapisy, []);
});

test("zapytanie o mecz wiaze go ze slugiem, nie bierze samego id", async () => {
  // Kontrola na poziomie SQL-a: gdyby ktos kiedys uproscil to do
  // `WHERE m.id = ?`, powyzszy test nadal by przechodzil, bo atrapa i tak
  // oddaje null. Dlatego sprawdzam sama tresc zapytania.
  const { uchwyt, slad } = await postaw();

  await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  const pytanie = slad.sql.find((q) => q.sql.includes("FROM matches m"));

  assert.ok(pytanie, "nie bylo zapytania o mecz");
  assert.match(pytanie.sql, /JOIN events/);
  assert.match(pytanie.sql, /e\.slug = \?/);
  assert.deepEqual(pytanie.params, ["604", "pgl"]);
});

test("guild_id w zlaczeniu jest rzutowany na jedna kolacje", () => {
  // TO NIE JEST OZDOBA. Kolumna guild_id ma w tej bazie TRZY rozne kolacje,
  // zaleznie od tabeli: utf8mb4_0900_ai_ci, _general_ci i _unicode_ci.
  // Porownanie `e.guild_id = m.guild_id` wprost konczy sie bledem MySQL
  // 1267 "Illegal mix of collations" i trasa oddaje 500 na KAZDE zadanie.
  //
  // Zmierzone na zywym serwerze 2026-12-01: pierwsza wersja tej trasy
  // odpowiadala 500 na wszystko poza sprawdzeniem formatu identyfikatora.
  // Testy na atrapach tego nie zobaczyly - atrapa nie ma kolacji - i wyszlo
  // to dopiero przy sprawdzaniu w przegladarce.
  //
  // Dlatego ten test czyta SAM TEKST zapytania. Nie da sie tego sprawdzic
  // inaczej bez prawdziwej bazy z rozjechanymi kolacjami.
  const fs = require("node:fs");
  const path = require("node:path");

  const tresc = fs.readFileSync(
    path.join(__dirname, "..", "server", "routes", "adminUserPicks.js"),
    "utf8",
  );

  // Komentarze precz - naglowek CYTUJE zle porownanie, zeby wyjasnic,
  // czego nie wolno, i bez tego test wywracalby sie o wlasne wyjasnienie.
  // (Tak wlasnie wywrocil sie za pierwszym razem.)
  const kod = tresc
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

  const gole = /\b[a-z]\.guild_id\s*=\s*[a-z]\.guild_id\b/.test(kod);

  assert.equal(
    gole,
    false,
    "guild_id porownany wprost z kolumna innej tabeli - MySQL odrzuci to " +
      "bledem 1267 i trasa odda 500 na kazde zadanie",
  );

  assert.ok(
    kod.includes("CAST(e.guild_id AS CHAR CHARACTER SET utf8mb4)"),
    "zlaczenie po guild_id musi rzutowac obie strony na utf8mb4_unicode_ci",
  );

  assert.ok(kod.includes("CAST(m.guild_id AS CHAR CHARACTER SET utf8mb4)"));
});

test("odmawia, gdy gracz jest nieznany", async () => {
  const { uchwyt, slad } = await postaw({ nazwaZTypow: null, profil: null });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: "123456789012345678", matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.status, 404);
  assert.equal(w.dane.code, "server.unknownUser");
  assert.deepEqual(slad.zapisy, []);
});

test("gracz z samym profilem na stronie wystarczy", async () => {
  // Ktos, kto sie logowal, ale nigdy nie typowal - findNameFromPicks go
  // nie zna, a mimo to jest prawdziwy.
  const { uchwyt, slad } = await postaw({
    nazwaZTypow: null,
    profil: "nowy_gracz",
  });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.status, 200);
  assert.equal(w.dane.gracz.nazwa, "nowy_gracz");
  assert.ok(slad.zapisy.length > 0);
});

test("typ admina przechodzi te same reguly co typ gracza", async () => {
  const { uchwyt, slad } = await postaw();

  // Seria 2:0, a mapy mowia 1:1 - odrzucane tym samym kodem, co u gracza.
  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: {
      series: { pred_a: 2, pred_b: 0 },
      maps: [
        { map_no: 1, pred_exact_a: 13, pred_exact_b: 5 },
        { map_no: 2, pred_exact_a: 5, pred_exact_b: 13 },
      ],
    },
  });

  assert.equal(w.status, 400);
  assert.equal(w.dane.code, "server.mapsMismatch");
  assert.deepEqual(slad.zapisy, [], "odrzucony typ nie moze trafic do bazy");
});

/* ============================================================
   ZAPIS
   ============================================================ */

test("zapisuje typ na konto GRACZA, nie admina", async () => {
  const { uchwyt, slad } = await postaw();

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
    actorId: "999000111222333444",
  });

  assert.equal(w.status, 200);

  const upsert = slad.zapisy.find((z) =>
    z.sql.includes("INSERT INTO match_predictions"),
  );

  assert.ok(upsert, "nie bylo zapisu typu");

  assert.ok(
    upsert.params.includes(GRACZ),
    "typ ma byc zapisany na identyfikator gracza",
  );

  assert.ok(
    !upsert.params.includes("999000111222333444"),
    "identyfikator admina nie moze trafic do typu",
  );
});

test("zostawia slad w dzienniku: kto, komu, co bylo i co jest", async () => {
  const { uchwyt, slad } = await postaw({
    poprzedniTyp: { pred_a: 1, pred_b: 2 },
  });

  await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
    actorId: "999000111222333444",
  });

  assert.equal(slad.dziennik.length, 1);

  const wpis = slad.dziennik[0];

  assert.equal(wpis.actorId, "999000111222333444", "kto wpisal");
  assert.equal(wpis.action, "pick_for_user");
  assert.equal(wpis.guildId, MECZ.guild_id);

  assert.match(wpis.oldValue, /1:2/, "co bylo przedtem");
  assert.match(wpis.newValue, /2:0/, "co jest teraz");

  // Oba musza niesc mecz i gracza, bo inaczej wpis nie mowi, czego dotyczy.
  for (const wartosc of [wpis.oldValue, wpis.newValue]) {
    assert.match(wartosc, /m604/);
    assert.match(wartosc, new RegExp(`u${GRACZ}`));

    // Kolumna w bazie ma 64 znaki.
    assert.ok(
      wartosc.length <= 64,
      `wpis dluzszy niz kolumna: ${wartosc.length} znakow`,
    );
  }
});

test("brak wczesniejszego typu zapisuje sie w dzienniku jako 'brak'", async () => {
  const { uchwyt, slad } = await postaw({ poprzedniTyp: null });

  await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.match(slad.dziennik[0].oldValue, /brak/);
});

/* ============================================================
   PUNKTY
   ============================================================ */

test("mecz z wynikiem: punkty sa przeliczane", async () => {
  // To jest serce tej funkcji. Punkty powstaja przy wpisywaniu WYNIKU,
  // nie przy typowaniu - wiec typ dopisany po fakcie nie dalby graczowi
  // ani punktu, gdyby nie to przeliczenie.
  const { uchwyt, slad } = await postaw({ jestWynik: true });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.dane.punktyPrzeliczone, true);
  assert.equal(slad.przeliczenia.length, 1);

  const [, guildId, eventId, matchId, bestOf] = slad.przeliczenia[0];

  assert.equal(guildId, MECZ.guild_id);
  assert.equal(eventId, MECZ.event_id);
  assert.equal(matchId, MECZ.id);
  assert.equal(bestOf, 3);
});

test("turniej zarchiwizowany: typ zapisany, punkty NIE przeliczone", async () => {
  // recalculateMatchPoints wola rebuildEventLeaderboard, czyli przelicza
  // CALA klasyfikacje turnieju od nowa - a klasyfikacje turniejow
  // zakonczonych nie odtwarzaja sie dzis ze swoich zrodel. Zmierzone na
  // IEM Cologne: zapisana tabela rozni sie od przeliczonej o 108 punktow.
  //
  // Przeliczenie przy okazji jednego typu podmieniloby zapisane wyniki
  // wyliczonymi i ruszylo miejsca ludziom, ktorych ten typ nie dotyczy.
  const { uchwyt, slad } = await postaw({
    mecz: { ...MECZ, is_archived: 1 },
    jestWynik: true,
  });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.status, 200, "typ ma sie zapisac mimo archiwum");

  assert.ok(
    slad.zapisy.some((z) => z.sql.includes("INSERT INTO match_predictions")),
    "typ nie zostal zapisany",
  );

  assert.deepEqual(slad.przeliczenia, [], "klasyfikacja ruszona mimo archiwum");

  assert.equal(w.dane.punktyPrzeliczone, false);
  assert.equal(w.dane.zarchiwizowany, true, "panel ma o tym powiedziec");
});

test("mecz bez wyniku: nie ma czego przeliczac", async () => {
  const { uchwyt, slad } = await postaw({ jestWynik: false });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.dane.punktyPrzeliczone, false);
  assert.deepEqual(slad.przeliczenia, []);
});

test("odpowiedz mowi, komu i co zapisano", async () => {
  const { uchwyt } = await postaw({ poprzedniTyp: { pred_a: 0, pred_b: 2 } });

  const w = await wywolaj(uchwyt, {
    params: { slug: "pgl", userId: GRACZ, matchId: "604" },
    body: TYP_BO3,
  });

  assert.equal(w.dane.gracz.user_id, GRACZ);
  assert.equal(w.dane.gracz.nazwa, "cieplyhehe");
  assert.equal(w.dane.mecz.id, 604);
  assert.equal(w.dane.mecz.team_a, "Heroic");
  assert.deepEqual(w.dane.prediction.series, { pred_a: 2, pred_b: 0 });
  assert.equal(w.dane.prediction.maps.length, 2);
  assert.equal(w.dane.poprzedni, "0:2");
});
