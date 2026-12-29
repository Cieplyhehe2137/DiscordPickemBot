// Cudze typy przed zamknieciem typowania (server/lib/pickVisibility.js).
//
// Trzy publiczne trasy oddawaly typy innych graczy na mecze, na ktore dalo
// sie jeszcze typowac. Kazdy test tutaj pilnuje jednego miejsca, z ktorego
// dalo sie je przepisac - i tego, ze wlasne typy nadal widac.
//
// Atrapa puli i atrapa app - nic nie laczy sie z baza.

const test = require("node:test");
const assert = require("node:assert/strict");

const { isMatchLocked } = require("../utils/matchLock");

const JUTRO = new Date(Date.now() + 24 * 60 * 60 * 1000);
const WCZORAJ = new Date(Date.now() - 24 * 60 * 60 * 1000);

const GRACZ = "u1";

function mecz(id, zmiany = {}) {
  return {
    match_id: id,
    user_id: GRACZ,
    team_a: "FaZe",
    team_b: "Vitality",
    best_of: 1,
    pred_a: 1,
    pred_b: 0,
    pred_exact_a: 13,
    pred_exact_b: 7,
    a_pred_a: 1,
    a_pred_b: 0,
    b_pred_a: 1,
    b_pred_b: 0,
    res_a: null,
    res_b: null,
    start_time_utc: JUTRO,
    is_locked: 0,
    lock_override: null,
    ...zmiany,
  };
}

const OTWARTY = mecz(1);
const BEZ_GODZINY = mecz(2, { start_time_utc: null });
const ODBLOKOWANY = mecz(3, { start_time_utc: WCZORAJ, is_locked: 1, lock_override: 0 });
const TRWA = mecz(4, { start_time_utc: WCZORAJ });
const ZABLOKOWANY = mecz(5, { lock_override: 1 });
const ZAKONCZONY = mecz(6, { res_a: 1, res_b: 0 });

const WSZYSTKIE = [OTWARTY, BEZ_GODZINY, ODBLOKOWANY, TRWA, ZABLOKOWANY, ZAKONCZONY];
const JAWNE = [4, 5, 6];

const TURNIEJ = {
  id: 7,
  guild_id: "g1",
  name: "IEM",
  slug: "iem",
  status: "OPEN",
  is_open: 1,
  is_active: 1,
};

async function wywolaj(rejestruj, sciezka, { odpowiedz, params, widz, zaleznosci = {} }) {
  const trasy = new Map();
  const app = {
    get: (adres, uchwyt) => trasy.set(adres, uchwyt),
    post: () => {},
  };

  rejestruj(app, {
    findNameFromPicks: async () => null,
    isMatchLocked,
    pool: { query: async (sql) => [odpowiedz(String(sql)) ?? [], []] },
    ...zaleznosci,
  });

  let kod = 200;
  let tresc = null;

  const res = {
    status(k) {
      kod = k;
      return res;
    },
    json(t) {
      tresc = t;
      return res;
    },
  };

  await trasy.get(sciezka)(
    { params, session: widz ? { user: { id: widz } } : {} },
    res,
  );

  assert.equal(kod, 200, JSON.stringify(tresc));

  return tresc;
}

const idMeczow = (lista) => lista.map((m) => m.match_id).sort();

// --- lista typow gracza ---------------------------------------------------

async function listaTypow(widz) {
  const { registerPublicPredictionRoutes } = await import(
    "../server/routes/publicPredictions.js"
  );

  const tresc = await wywolaj(
    registerPublicPredictionRoutes,
    "/api/public/events/:eventId/predictions/:userId",
    {
      widz,
      params: { eventId: "7", userId: GRACZ },
      odpowiedz: (sql) => (sql.includes("FROM match_predictions") ? WSZYSTKIE : []),
    },
  );

  return idMeczow(tresc.predictions);
}

test("lista typow: niezalogowany widzi tylko mecze z zamknietym typowaniem", async () => {
  assert.deepEqual(await listaTypow(null), JAWNE);
});

test("lista typow: inny gracz tez", async () => {
  assert.deepEqual(await listaTypow("u2"), JAWNE);
});

test("lista typow: wlasne typy widac wszystkie", async () => {
  assert.deepEqual(await listaTypow(GRACZ), [1, 2, 3, 4, 5, 6]);
});

// --- porownanie dwoch graczy ----------------------------------------------

test("porownanie nie pokazuje otwartych meczow nikomu, takze jego uczestnikom", async () => {
  const { registerHeadToHeadRoutes } = await import("../server/routes/headToHead.js");

  for (const widz of [null, GRACZ, "u2"]) {
    const tresc = await wywolaj(
      registerHeadToHeadRoutes,
      "/api/public/events/:slug/head-to-head/:userA/:userB",
      {
        widz,
        params: { slug: "iem", userA: GRACZ, userB: "u2" },
        odpowiedz: (sql) =>
          sql.includes("FROM match_predictions") ? WSZYSTKIE : [TURNIEJ],
      },
    );

    assert.deepEqual(idMeczow(tresc.matches), JAWNE);
    assert.equal(tresc.summary.common, JAWNE.length);
  }
});

// --- profil gracza --------------------------------------------------------

async function profil({
  widz = null,
  mecze = WSZYSTKIE,
  turniej = TURNIEJ,
  otwartaFaza = "stage2",
} = {}) {
  const { registerPlayerProfileRoutes } = await import(
    "../server/routes/playerProfile.js"
  );

  const pytania = [];

  const tresc = await wywolaj(
    registerPlayerProfileRoutes,
    "/api/public/events/:slug/players/:userId",
    {
      widz,
      params: { slug: "iem", userId: GRACZ },
      odpowiedz: (sql) => {
        if (/^\s*SELECT\s*\n\s*id,/.test(sql)) return [turniej];

        // Tylko lista ostatnich typow grupuje po blokadzie meczu.
        if (/GROUP BY[\s\S]*m\.lock_override/.test(sql)) return mecze;

        if (sql.includes("FROM swiss_predictions") && sql.includes("LIMIT 1"))
          return [{ pick_3_0: "FaZe", pick_0_3: "9z", advancing: "Vitality" }];

        return [];
      },
      zaleznosci: {
        checkPickemGate: async (guildId, rodzaj, etap) => {
          pytania.push([guildId, rodzaj, etap]);
          return { allowed: etap === otwartaFaza };
        },
      },
    },
  );

  return {
    mecze: idMeczow(tresc.profile.recent_predictions),
    fazy: tresc.team_picks.map((f) => f.phase),
    pytania,
  };
}

test("profil: ostatnie typy bez otwartych meczow", async () => {
  assert.deepEqual((await profil()).mecze, JAWNE);
  assert.deepEqual((await profil({ widz: "u2" })).mecze, JAWNE);
});

test("profil: otwarte mecze nie zjadaja miejsca na liscie dziesieciu", async () => {
  // Zapytanie oddaje najnowsze najpierw, a najnowsze to wlasnie te otwarte.
  const otwarte = Array.from({ length: 15 }, (_, i) => mecz(100 - i));
  const zamkniete = Array.from({ length: 15 }, (_, i) =>
    mecz(50 - i, { res_a: 1, res_b: 0 }),
  );

  const { mecze } = await profil({ mecze: [...otwarte, ...zamkniete] });

  assert.equal(mecze.length, 10);
  assert.ok(mecze.every((id) => id <= 50));
});

test("profil: typy na faze, ktora przyjmuje typy, sa ukryte", async () => {
  const { fazy, pytania } = await profil();

  assert.deepEqual(fazy, ["stage1", "stage3"]);
  assert.ok(pytania.some((p) => p.join() === "g1,SWISS,stage2"));
});

test("profil: wlasny widac caly", async () => {
  const { mecze, fazy } = await profil({ widz: GRACZ });

  assert.deepEqual(mecze, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(fazy, ["stage1", "stage2", "stage3"]);
});

test("profil: trwajacy turniej nie ukrywa faz zamknietego", async () => {
  const { fazy, pytania } = await profil({
    turniej: { ...TURNIEJ, status: "FINISHED", is_open: 0, is_active: 0 },
  });

  assert.deepEqual(fazy, ["stage1", "stage2", "stage3"]);
  assert.equal(pytania.length, 0);
});
