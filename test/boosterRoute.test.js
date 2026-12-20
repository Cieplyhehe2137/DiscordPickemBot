// Trasa stawiajaca Pick'Em Boostera: same bramki.
//
// Mnoznik ma wlasne testy (test/pickemBooster.test.js) - tutaj chodzi o to,
// KOGO i KIEDY trasa w ogole dopuszcza do postawienia Boostera. Zasada ma
// szesc warunkow i kazdy z nich, pominiety, psuje cos innego:
//
//   niezalogowany        -> Booster bez wlasciciela,
//   nie z tego serwera   -> Booster w cudzym turnieju,
//   mecz juz rozliczony  -> mnoznik dopisany po fakcie, do znanego wyniku,
//   mecz juz trwa        -> "aktywowac przed rozpoczeciem" przestaje znaczyc,
//   mecz bez godziny     -> nie wiadomo, do ktorej doby nalezy,
//   mecz z innego dnia   -> "przepada z koncem dnia" przestaje znaczyc.
//
// Siodmy warunek - jeden na dobe - pilnuje BAZA, nie trasa, wiec testuje go
// test/pickemBoosterStore.test.js po stronie zapisu.
//
// Atrapa puli i atrapa app - nic nie laczy sie z baza i nie wstaje serwer.

const test = require("node:test");
const { mock } = require("node:test");
const assert = require("node:assert/strict");

// ZEGAR ZAMROZONY. Bramka doby pyta o systemowy czas, wiec "dzis" liczone
// w tescie i "dzis" liczone w trasie musialyby trafic w ten sam dzien -
// co przy uruchomieniu dokladnie o polnocy przestaje byc prawda. Siostrzany
// plik boosterDiscord.test.js sypal sie z tego samego powodu w sposob
// znacznie bardziej oczywisty: po poludniu.
const TERAZ = new Date("2026-12-15T09:00:00Z").getTime();
const START_MECZU = "2026-12-15T14:00:00Z";
const DZIEN_MECZU = "2026-12-15";

const GILDIA = "1221762685595553834";
const GRACZ = "461851082570596352";
const EVENT = 120;
const MECZ = 700;

function fakeApp() {
  const trasy = new Map();

  const zapamietaj = (metoda) => (sciezka, uchwyt) => {
    trasy.set(`${metoda} ${sciezka}`, uchwyt);
  };

  return {
    trasy,
    get: zapamietaj("GET"),
    post: zapamietaj("POST"),
  };
}

function fakeRes() {
  const zapis = { kod: 200, tresc: null };

  const res = {
    zapis,
    status(kod) {
      zapis.kod = kod;
      return res;
    },
    json(tresc) {
      zapis.tresc = tresc;
      return res;
    },
  };

  return res;
}

/**
 * Trasa z atrapami. Domyslnie WSZYSTKO jest otwarte i mecz zaczyna sie dzis -
 * kazdy test psuje dokladnie jedna rzecz i sprawdza, ze to ona zamyka droge.
 */
async function utworzTrase(zmiany = {}) {
  const { registerPublicBoosterRoutes } = await import(
    "../server/routes/publicBooster.js"
  );

  const zapisane = [];

  const mecz =
    "mecz" in zmiany
      ? zmiany.mecz
      : {
          id: MECZ,
          guild_id: GILDIA,
          event_id: EVENT,
          phase: "SWISS_STAGE1",
          is_locked: 0,
          lock_override: null,
          start_iso_utc: START_MECZU,
          start_time_utc: "2026-12-15 14:00:00",
        };

  const pool = {
    query(sql, params) {
      const t = String(sql);

      if (/FROM matches/i.test(t)) return Promise.resolve([[mecz], []]);
      if (/FROM match_results/i.test(t))
        return Promise.resolve([[zmiany.wynik || undefined].filter(Boolean), []]);
      if (/FROM events/i.test(t))
        return Promise.resolve([[{ id: EVENT, guild_id: GILDIA }], []]);

      if (/INSERT INTO match_boosters/i.test(t)) {
        if (zmiany.bladZapisu) return Promise.reject(zmiany.bladZapisu);
        zapisane.push(params);
        return Promise.resolve([{ affectedRows: 1 }, []]);
      }

      if (/FROM match_boosters/i.test(t))
        return Promise.resolve([zmiany.boostery || [], []]);

      return Promise.resolve([[], []]);
    },
  };

  const app = fakeApp();

  registerPublicBoosterRoutes(app, {
    assertPredictionsAllowed: async () =>
      zmiany.gate || { allowed: true, message: null },
    isGuildMember: zmiany.isGuildMember || (() => true),
    isMatchDeadlinePassed: async () => ({ passed: Boolean(zmiany.poDeadline) }),
    isMatchLocked: () => Boolean(zmiany.zablokowany),
    matchPanelPhaseFor: () => "swiss_stage1",
    pool,
    toWebMessage: (wiadomosc, zapas) => wiadomosc || zapas,
  });

  return { app, zapisane, mecz };
}

async function postBooster(zmiany = {}, sesja = { user: { id: GRACZ } }) {
  const { app, zapisane } = await utworzTrase(zmiany);
  const uchwyt = app.trasy.get("POST /api/public/matches/:matchId/booster");

  assert.ok(uchwyt, "trasa stawiajaca Boostera zniknela");

  const res = fakeRes();

  mock.timers.enable({ apis: ["Date"], now: TERAZ });

  try {
    await uchwyt({ params: { matchId: String(MECZ) }, session: sesja }, res);
  } finally {
    mock.timers.reset();
  }

  return { ...res.zapis, zapisane };
}

// --- droga przechodzaca ----------------------------------------------------

test("mecz dzisiejszy i otwarty - Booster wchodzi", async () => {
  const wynik = await postBooster();

  assert.equal(wynik.kod, 200, JSON.stringify(wynik.tresc));
  assert.equal(wynik.tresc.success, true);
  assert.equal(wynik.tresc.matchId, MECZ);
  assert.equal(wynik.zapisane.length, 1, "nic nie trafilo do bazy");

  // Kolejnosc kolumn: guild, event, user, match, dzien.
  const [guild, event, user, match, dzien] = wynik.zapisane[0];

  assert.equal(guild, GILDIA);
  assert.equal(event, EVENT);
  assert.equal(user, GRACZ);
  assert.equal(match, MECZ);
  assert.equal(dzien, DZIEN_MECZU, "dzien zapisany z innej doby niz mecz");
});

// --- szesc bramek ----------------------------------------------------------

test("niezalogowany nie postawi Boostera", async () => {
  const wynik = await postBooster({}, {});

  assert.equal(wynik.kod, 401);
  assert.equal(wynik.tresc.code, "server.mustLogin");
  assert.equal(wynik.zapisane.length, 0);
});

test("nieistniejacy mecz", async () => {
  const wynik = await postBooster({ mecz: undefined });

  assert.equal(wynik.kod, 404);
  assert.equal(wynik.tresc.code, "server.matchNotFound");
  assert.equal(wynik.zapisane.length, 0);
});

test("obcy serwer - Booster nie wchodzi do cudzego turnieju", async () => {
  const wynik = await postBooster({ isGuildMember: () => false });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.tresc.code, "server.notMember");
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz z wpisanym wynikiem - za pozno na mnoznik", async () => {
  // Gdyby ta bramka puscila, Booster dalby sie dopisac do meczu o ZNANYM
  // wyniku, czyli bez zadnego ryzyka - a cala mechanika polega na tym, ze
  // obstawia sie w ciemno.
  const wynik = await postBooster({ wynik: { 1: 1 } });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.tresc.code, "server.matchAlreadyFinished");
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz juz trwa - Boostera trzeba bylo postawic wczesniej", async () => {
  const wynik = await postBooster({ zablokowany: true });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.tresc.code, "server.boosterMatchStarted");
  assert.equal(wynik.zapisane.length, 0);
});

test("zamkniete typowanie meczow zamyka takze Boostery", async () => {
  const wynik = await postBooster({
    gate: { allowed: false, message: "Typowanie zamkniete." },
  });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.zapisane.length, 0);
});

test("miniety deadline fazy zamyka takze Boostery", async () => {
  const wynik = await postBooster({ poDeadline: true });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.tresc.code, "server.matchDeadlinePassed");
  assert.equal(wynik.zapisane.length, 0);
});

// --- dwie bramki wlasne Boostera -------------------------------------------

test("mecz bez godziny startu - odmowa, nie zgadywanie", async () => {
  // Turnieje wgrane z importu nie maja czasow w ogole. Mnoznik przyznany
  // tam na slepo trafialby na mecze z dowolnego dnia turnieju naraz.
  const wynik = await postBooster({
    mecz: {
      id: MECZ,
      guild_id: GILDIA,
      event_id: EVENT,
      phase: "SWISS_STAGE1",
      is_locked: 0,
      lock_override: null,
      start_iso_utc: null,
      start_time_utc: null,
    },
  });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.tresc.code, "server.boosterNoStartTime");
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz z innego dnia - inaczej Booster nigdy by nie przepadal", async () => {
  const wynik = await postBooster({
    mecz: {
      id: MECZ,
      guild_id: GILDIA,
      event_id: EVENT,
      phase: "SWISS_STAGE1",
      is_locked: 0,
      lock_override: null,
      start_iso_utc: "2027-03-01T11:00:00Z",
      start_time_utc: "2027-03-01 11:00:00",
    },
  });

  assert.equal(wynik.kod, 403);
  assert.equal(wynik.tresc.code, "server.boosterOtherDay");
  assert.equal(wynik.zapisane.length, 0);
});

// --- odmowy bazy -----------------------------------------------------------

test("drugi Booster tego samego dnia - 409, nie awaria", async () => {
  // POSTAC KOMUNIKATU JAK NA PRODUKCJI. MySQL 8 (tam 8.0.46) nazywa klucz
  // z przedrostkiem tabeli - 'match_boosters.uniq_booster_dzien' - a 5.x
  // bez niego. Rozpoznanie opiera sie na podciagu, wiec lapie obie, ale
  // test ma sprawdzac te, ktora naprawde przychodzi.
  for (const klucz of [
    "match_boosters.uniq_booster_dzien",
    "uniq_booster_dzien",
  ]) {
    const blad = new Error(
      `Duplicate entry '1221762685595553834-120-461851082570596352-2026-12-19' for key '${klucz}'`,
    );

    const wynik = await postBooster({ bladZapisu: blad });

    assert.equal(wynik.kod, 409, klucz);
    assert.equal(wynik.tresc.code, "server.boosterAlreadyUsedToday", klucz);
  }
});

test("drugi Booster na ten sam mecz - wlasny komunikat", async () => {
  // Dwa rozne klucze UNIQUE znacza dwie rozne rzeczy i gracz musi je
  // odroznic: "masz juz dzisiejszego" to co innego niz "ten mecz juz go ma".
  const blad = new Error(
    "Duplicate entry '1221762685595553834-120-461851082570596352-700' for key 'match_boosters.uniq_booster_mecz'",
  );

  const wynik = await postBooster({ bladZapisu: blad });

  assert.equal(wynik.kod, 409);
  assert.equal(wynik.tresc.code, "server.boosterAlreadyOnMatch");
});

test("awaria bazy NIE udaje zuzytego Boostera", async () => {
  // Zamiana kazdego bledu zapisu na "masz juz Boostera" powiedzialaby
  // graczowi nieprawde i schowala awarie: Booster zostalby do wziecia,
  // a strona twierdzilaby, ze poszedl.
  const blad = new Error("ER_NO_SUCH_TABLE: Table 'match_boosters' doesn't exist");

  const wynik = await postBooster({ bladZapisu: blad });

  assert.equal(wynik.kod, 500, "awaria bazy przebrana za zuzyty Booster");
});

// --- brak czasownika kasujacego --------------------------------------------

test("nie istnieje trasa zdejmujaca Boostera", async () => {
  // "Po aktywacji nie mozna go przeniesc na inny mecz" - wiec czasownik,
  // ktory by to robil, nie moze istniec ani dla gracza, ani dla admina.
  const { app } = await utworzTrase();

  const kasujace = [...app.trasy.keys()].filter((k) =>
    /DELETE|PATCH|PUT/.test(k),
  );

  assert.deepEqual(kasujace, [], "ktos dodal sposob na cofniecie Boostera");

  const kod = require("node:fs")
    .readFileSync(
      require("node:path").join(
        __dirname,
        "..",
        "server",
        "routes",
        "publicBooster.js",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.equal(
    /DELETE FROM match_boosters|UPDATE match_boosters/i.test(kod),
    false,
    "trasa kasuje albo przepisuje Boostery",
  );
});

// --- wlasne Boostery -------------------------------------------------------

test("lista oddaje dzisiejsza date Z SERWERA", async () => {
  // Strona nie moze liczyc doby sama: przegladarka stoi w strefie
  // uzytkownika, a doba Boostera biegnie wedlug Europe/Warsaw. Gracz spoza
  // Polski widzialby inny dzien niz ten, ktorym mierzy go serwer - i to
  // akurat o polnocy, gdy Booster sie odnawia.
  const { app } = await utworzTrase({
    boostery: [{ match_id: MECZ, dzien: "2026-12-19" }],
  });

  const uchwyt = app.trasy.get("GET /api/public/events/:eventId/my-boosters");
  const res = fakeRes();

  await uchwyt(
    { params: { eventId: String(EVENT) }, session: { user: { id: GRACZ } } },
    res,
  );

  assert.equal(res.zapis.kod, 200);
  assert.match(
    res.zapis.tresc.dzisiaj,
    /^\d{4}-\d{2}-\d{2}$/,
    "trasa nie mowi stronie, ktory dzis jest dzien",
  );
  assert.deepEqual(res.zapis.tresc.boosters, [
    { matchId: MECZ, dzien: "2026-12-19" },
  ]);
});
