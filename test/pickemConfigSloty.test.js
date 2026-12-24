// Trasa konfiguracji typowania oddaje SLOTY, nie tylko limity.
//
// Panel buduje z nich pola formularza wpisania typu za gracza: ile grup,
// w jakiej kolejnosci i pod jaka nazwa. Z samych limitow nie da sie tego
// wyczytac - limity sa mapa klucz-liczba, wiec slot o nowym kluczu wyglada
// w nich jak kazdy inny, a kolejnosci i etykiet nie ma tam wcale.
//
// OBA KIERUNKI, I TO JEST SEDNO TEGO PLIKU. Panel ustawia stan takze
// z odpowiedzi na ZAPIS, wiec gdyby sloty byly tylko w GET, formularz po
// kliknieciu "zapisz" wiedzialby o formacie turnieju mniej niz przed nim -
// i to bez bledu, po prostu wracajac do kluczy domyslnych.
//
// Atrapa puli i atrapa app - nic nie laczy sie z baza i nie wstaje serwer.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  FAZY,
  getEventPickemConfig,
  setEventPickemConfig,
} = require("../utils/eventPickemConfig");

const GILDIA = "1221762685595553834";
const EVENT = 88;
const SLUG = "iem-krakow-2027";

// Format o WLASNYCH kluczach - zaden z nich nie jest kluczem domyslnym,
// wiec tablica wpisana w komponent nie pokazalaby ani jednego z tych pol.
const SLOTY_WLASNE = [
  { klucz: "upperFinal", etykieta: "Finał Upper Bracket", limit: 2 },
  { klucz: "semifinalA", etykieta: "Półfinał A", limit: 2 },
];

function fakeApp() {
  const trasy = new Map();

  // Trasa ma middleware przed uchwytem, wiec uchwytem jest OSTATNI argument.
  const zapamietaj = (metoda) => (sciezka, ...reszta) => {
    trasy.set(`${metoda} ${sciezka}`, reszta[reszta.length - 1]);
  };

  return {
    trasy,
    get: zapamietaj("GET"),
    put: zapamietaj("PUT"),
    post: zapamietaj("POST"),
    delete: zapamietaj("DELETE"),
  };
}

function fakeRes() {
  const zapis = { kod: 200, tresc: null };

  return {
    zapis,
    status(kod) {
      zapis.kod = kod;
      return this;
    },
    json(tresc) {
      zapis.tresc = tresc;
      return this;
    },
  };
}

/**
 * Atrapa puli: turniej istnieje, a konfiguracja faz jest taka, jaka podasz.
 *
 * Trzyma stan miedzy zapytaniami, zeby dalo sie zapisac i odczytac tym
 * samym obiektem - inaczej test zapisu nie mialby czego sprawdzic.
 */
function atrapaPuli(wierszeFaz = []) {
  const fazy = [...wierszeFaz];

  return {
    fazy,
    async query(sql, params) {
      if (/FROM events/i.test(sql)) {
        return [[{ id: EVENT, name: "IEM Kraków 2027", guild_id: GILDIA }], []];
      }

      if (/FROM event_pickem_phases/i.test(sql)) {
        return [fazy, []];
      }

      if (/INSERT INTO event_pickem_phases/i.test(sql)) {
        // Zapis idzie wsadem: [guildId, eventId, phase, enabled, config] x N.
        for (let i = 0; i < params.length; i += 5) {
          const phase = params[i + 2];
          const istniejacy = fazy.find((f) => f.phase === phase);
          const wiersz = {
            phase,
            enabled: params[i + 3],
            config: params[i + 4],
          };

          if (istniejacy) Object.assign(istniejacy, wiersz);
          else fazy.push(wiersz);
        }
      }

      return [{ affectedRows: 1 }, []];
    },
  };
}

function zaleznosci(pula) {
  return {
    pool: pula,
    FAZY_PICKEM: FAZY,
    getEventPickemConfig,
    setEventPickemConfig,
    getFrozenPhases: async () => ({}),
    guildIdFromEventSlug: async () => GILDIA,

    // Middleware wpuszcza i dokleja guildId, tak jak robi to prawdziwe.
    requireGuildAdmin: () => (req, _res, next) => {
      req.guildId = GILDIA;
      if (next) next();
    },

    runInTransaction: async (fn) => fn(pula),
    registerGuildEventRoutes: () => {},
    registerPublicOverviewRoutes: () => {},
    logInfo: () => {},
    emitDashboardRefresh: () => {},
    buildPublicMatch: () => ({}),
    getOpenEventId: async () => EVENT,
    guildRegistry: { get: () => null },
    io: { emit: () => {} },
    loadEventTeamNames: async () => [],
    normalizePhase: (x) => x,
    parseMatchList: () => [],
    nextMatchNumber: async () => 1,
    recalculateMatchPoints: async () => {},
  };
}

async function zarejestruj(pula) {
  const { registerPickemConfigRoutes } = await import(
    "../server/routes/pickemConfig.js"
  );

  const app = fakeApp();

  registerPickemConfigRoutes(app, zaleznosci(pula));

  return app;
}

async function wywolaj(app, klucz, req) {
  const uchwyt = app.trasy.get(klucz);

  assert.ok(uchwyt, `brak trasy ${klucz}`);

  const res = fakeRes();

  // `guildId` i `eventId` zostawia na req bramka requireGuildAdmin - trasa
  // PUT czyta stamtad id turnieju, zeby nie pobierac tego samego wiersza
  // drugi raz. Test wola uchwyt wprost, wiec musi je dolozyc sam.
  await uchwyt(
    {
      guildId: GILDIA,
      eventId: EVENT,
      params: { slug: SLUG },
      body: {},
      ...req,
    },
    res,
  );

  return res.zapis;
}

const SCIEZKA = "/api/events/:slug/pickem-config";

test("GET oddaje sloty kazdej fazy obok limitow", async () => {
  const app = await zarejestruj(atrapaPuli());

  const { kod, tresc } = await wywolaj(app, `GET ${SCIEZKA}`, {});

  assert.equal(kod, 200);

  for (const faza of tresc.fazy) {
    assert.ok(
      Array.isArray(faza.sloty) && faza.sloty.length > 0,
      `faza ${faza.faza}: brak slotow w odpowiedzi`,
    );

    // Klucze slotow i klucze limitow musza opisywac TO SAMO - inaczej panel
    // pokazalby pole, ktorego serwer nie przyjmie, albo odwrotnie.
    assert.deepEqual(
      faza.sloty.map((s) => s.klucz).sort(),
      Object.keys(faza.limity).sort(),
      `faza ${faza.faza}: sloty rozjechaly sie z limitami`,
    );
  }
});

test("GET niesie KOLEJNOSC i ETYKIETY z deklaracji", async () => {
  const pula = atrapaPuli([
    {
      phase: "doubleelim",
      enabled: 1,
      config: { slots: SLOTY_WLASNE },
    },
  ]);

  const app = await zarejestruj(pula);

  const { tresc } = await wywolaj(app, `GET ${SCIEZKA}`, {});
  const de = tresc.fazy.find((f) => f.faza === "doubleelim");

  assert.deepEqual(
    de.sloty.map((s) => s.klucz),
    ["upperFinal", "semifinalA"],
    "kolejnosc z deklaracji nie dojechala",
  );

  assert.deepEqual(
    de.sloty.map((s) => s.etykieta),
    ["Finał Upper Bracket", "Półfinał A"],
    "etykiety z deklaracji nie dojechaly",
  );

  assert.ok(
    de.sloty.every((s) => s.zadeklarowany),
    "sloty nie sa oznaczone jako pochodzace z deklaracji",
  );
});

test("PUT oddaje TEN SAM ksztalt, co GET", async () => {
  // Panel ustawia stan z odpowiedzi na zapis. Brak slotow tutaj znaczylby,
  // ze formularz po kliknieciu "zapisz" wie o formacie mniej niz przed nim.
  const pula = atrapaPuli([
    { phase: "doubleelim", enabled: 1, config: { slots: SLOTY_WLASNE } },
  ]);

  const app = await zarejestruj(pula);

  const { kod, tresc } = await wywolaj(app, `PUT ${SCIEZKA}`, {
    body: { fazy: [{ phase: "doubleelim", enabled: true }] },
  });

  assert.equal(kod, 200, JSON.stringify(tresc));

  const poGet = await wywolaj(app, `GET ${SCIEZKA}`, {});

  assert.deepEqual(
    tresc.fazy.map((f) => Object.keys(f).sort()),
    poGet.tresc.fazy.map((f) => Object.keys(f).sort()),
    "odpowiedzi GET i PUT maja rozne pola",
  );

  const de = tresc.fazy.find((f) => f.faza === "doubleelim");

  assert.deepEqual(
    de.sloty.map((s) => s.klucz),
    ["upperFinal", "semifinalA"],
    "zapis zgubil sloty z deklaracji",
  );
});
