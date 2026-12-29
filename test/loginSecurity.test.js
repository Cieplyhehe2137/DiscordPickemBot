// Zabezpieczenia logowania (server/lib/loginSecurity.js i routes/auth.js).
//
// Discord jest tu atrapa: podmieniony fetch. Nic nie laczy sie z siecia
// ani z baza.

const test = require("node:test");
const assert = require("node:assert/strict");

const LIB = "../server/lib/loginSecurity.js";
const STRONA = "https://pickembot.pl";

test("adres powrotu: wlasne sciezki przechodza bez zmian", async () => {
  const { safeReturnTo } = await import(LIB);

  for (const dobry of [
    "/public",
    "/",
    "/events/iem/matches/12?tab=mapy#typ",
    "/public?q=a%20b",
  ]) {
    assert.equal(safeReturnTo(dobry), dobry);
  }
});

test("adres powrotu: nic nie wyprowadza poza strone", async () => {
  const { safeReturnTo } = await import(LIB);

  for (const zly of [
    "@obca.pl",
    ".obca.pl",
    ":443@obca.pl",
    "//obca.pl",
    "/\\obca.pl",
    "/\t/obca.pl",
    "https://obca.pl",
    "javascript:alert(1)",
    "",
    undefined,
    ["/public", "/x"],
    { a: 1 },
  ]) {
    const wynik = safeReturnTo(zly);

    assert.equal(wynik, "/public", JSON.stringify(zly));
    assert.equal(new URL(`${STRONA}${wynik}`).origin, STRONA);
  }
});

test("sekret sesji: ustawiony jest brany, brakujacy losowany z ostrzezeniem", async () => {
  const { resolveSessionSecret } = await import(LIB);
  const ostrzezenia = [];
  const warn = (t) => ostrzezenia.push(t);

  assert.equal(resolveSessionSecret({ SESSION_SECRET: "abc" }, warn), "abc");
  assert.equal(ostrzezenia.length, 0);

  const a = resolveSessionSecret({}, warn);
  const b = resolveSessionSecret({}, warn);

  assert.notEqual(a, b);
  assert.ok(a.length >= 64);
  assert.equal(ostrzezenia.length, 2);
});

async function trasy() {
  const { registerAuthRoutes } = await import("../server/routes/auth.js");
  const mapa = new Map();

  registerAuthRoutes(
    { get: (p, h) => mapa.set(p, h), post: () => {} },
    {
      pool: { query: async () => [[], []] },
      guildRegistry: { getAllGuildIds: () => [] },
      isProduction: true,
      webOrigin: STRONA,
      administratorPermission: 8n,
      hasAdminPermission: () => false,
    },
  );

  return mapa;
}

function wywolaj(handler, session, query) {
  return new Promise((resolve) => {
    let kod = 200;

    const res = {
      status(k) {
        kod = k;
        return res;
      },
      send: (tresc) => resolve({ kod, tresc }),
      redirect: (adres) => resolve({ kod: 302, adres }),
    };

    session.save = (cb) => cb();
    handler({ session, query }, res);
  });
}

const start = async (session, query = {}) => {
  const odp = await wywolaj((await trasy()).get("/api/auth/discord"), session, query);

  return new URL(odp.adres).searchParams.get("state");
};

// Zwraca odpowiedz i liczbe zapytan do Discorda.
async function powrot(t, session, query) {
  const pytania = [];

  t.mock.method(globalThis, "fetch", async (adres) => {
    pytania.push(adres);

    const tresc = adres.endsWith("/token")
      ? { access_token: "x" }
      : adres.endsWith("/guilds")
        ? []
        : { id: "u1", username: "gracz" };

    return { ok: true, json: async () => tresc, text: async () => "" };
  });

  const handler = (await trasy()).get("/api/auth/discord/callback");
  const odp = await wywolaj(handler, session, query);

  t.mock.restoreAll();

  return { ...odp, pytania: pytania.length };
}

test("logowanie: poprawny state loguje i wraca tam, skad gracz wyszedl", async (t) => {
  const session = {};
  const state = await start(session, { returnTo: "/events/iem" });

  assert.match(state, /^[0-9a-f]{64}$/);

  const odp = await powrot(t, session, { code: "c", state });

  assert.equal(odp.adres, `${STRONA}/events/iem`);
  assert.equal(session.user.id, "u1");
  assert.equal(session.oauthState, undefined, "state jest jednorazowy");
});

test("logowanie: obcy albo brakujacy state nie loguje i nie pyta Discorda", async (t) => {
  for (const state of [undefined, "", "0".repeat(64), ["a"]]) {
    const session = {};
    await start(session);

    const odp = await powrot(t, session, { code: "obcy", state });

    assert.equal(odp.kod, 400);
    assert.equal(odp.pytania, 0);
    assert.equal(session.user, undefined);
  }

  // Link podeslany komus, kto logowania w ogole nie zaczynal.
  const odp = await powrot(t, {}, { code: "obcy", state: undefined });

  assert.equal(odp.kod, 400);
});

test("logowanie: podeslany link nie podmienia konta zalogowanemu", async (t) => {
  const session = { user: { id: "ja" } };

  const odp = await powrot(t, session, { code: "obcy", state: "x" });

  assert.equal(odp.adres, `${STRONA}/public`);
  assert.equal(odp.pytania, 0);
  assert.equal(session.user.id, "ja");
});

test("logowanie: druga karta nie uniewaznia pierwszej", async () => {
  const session = {};

  assert.equal(await start(session), await start(session));
});

test("logowanie: niesprawdzony adres ze starej sesji tez nie wyprowadza", async (t) => {
  const session = { returnTo: "@obca.pl", oauthState: "s" };

  const odp = await powrot(t, session, { code: "c", state: "s" });

  assert.equal(odp.adres, `${STRONA}/public`);
});
