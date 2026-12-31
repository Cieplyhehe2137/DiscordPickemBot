// Zapis wynikow fazy DRUGI raz.
//
// Panel jest zrobiony do wpisywania wyniku etapami: najpierw polfinalisci,
// potem finalisci, na koncu zwyciezca i trzecie miejsce. Kazdy taki krok to
// osobny zapis tej samej fazy.
//
// Trasy playoffow i double elim robily wtedy "UPDATE ... active = 0" i zwykly
// INSERT - zapis wersjonowany. Tyle ze obie tabele maja UNIQUE
// (guild_id, event_id) i drugiego wiersza dla tego samego turnieju nigdy nie
// przyjma. Pierwszy zapis przechodzil, kazdy nastepny wywalal sie na
// ER_DUP_ENTRY, a poniewaz trasa ma try/catch, wracalo to jako zwykle
// "Blad bazy danych." Zlapane na zywo w PGL Major Singapore 2026.
//
// DLATEGO ATRAPA PULI PILNUJE KLUCZA UNIKALNEGO. Atrapa, ktora przyjmuje
// kazdy INSERT, przepuscilaby te usterke bez mrugniecia - obie wersje kodu
// wygladalyby w niej tak samo.

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  saveDoubleElimResults,
} = require("../utils/doubleelimRepository");

const TRASY = "../server/routes/phaseResults.js";

const { runInTransaction } = require("../utils/runInTransaction");

// PRAWDZIWE sloty i PRAWDZIWE wyliczanie, nie atrapy: trasa czyta zadanie po
// kluczach slotow, wiec atrapa oddajaca pusta liste slotow kazalaby jej
// zapisac pusty wynik i test przechodzilby, nie zapisujac nic.
const {
  deriveSlotResults,
  isDerivedSlot,
  slotyFazy,
} = require("../utils/eventPickemConfig");

const GUILD = "1161660208951607397";

// ATRAPA BAZY Z KLUCZEM UNIKALNYM

// Klucze unikalne tabel wynikow, przepisane ze schema.sql. playin_results
// ODSTAJE - ma klucz po samym guild_id, czyli jeden wiersz na serwer przez
// wszystkie turnieje. Migracja 0015 to zawęża; test sprawdza obie wersje.
const KLUCZE = {
  playoffs_results: ["guild_id", "event_id"],
  doubleelim_results: ["guild_id", "event_id"],
  playin_results: ["guild_id"],
  playin_results_po_migracji: ["guild_id", "event_id"],
};

function fakeDb({ playinKlucz = KLUCZE.playin_results } = {}) {
  const tabele = {
    playoffs_results: [],
    doubleelim_results: [],
    playin_results: [],
  };

  const kluczTabeli = (tabela) =>
    tabela === "playin_results" ? playinKlucz : KLUCZE[tabela];

  const klucz = (tabela, wiersz) =>
    kluczTabeli(tabela)
      .map((k) => String(wiersz[k]))
      .join("|");

  function nazwaTabeli(sql) {
    const m = sql.match(/(?:INTO|UPDATE)\s+`?(\w+_results)`?/);

    return m ? m[1] : null;
  }

  // Ktore kolumny naprawde rusza ON DUPLICATE KEY UPDATE. Atrapa, ktora po
  // prostu nadpisuje caly wiersz, przespalaby kolumne wypadnieta z tej
  // klauzuli: odznaczony zwyciezca zostawalby w bazie, a panel pokazywalby
  // cos, czego admin wlasnie nie zaznaczyl.
  function kolumnyKlauzuli(sql) {
    const znacznik = /ON DUPLICATE KEY UPDATE/i;
    const i = sql.search(znacznik);

    if (i < 0) return null;

    const klauzula = sql.slice(i + "ON DUPLICATE KEY UPDATE".length);

    return [...klauzula.matchAll(/(\w+)\s*=/g)].map((m) => m[1]);
  }

  function wstaw(tabela, wiersz, kolumnyDoNadpisania) {
    const zNadpisaniem = kolumnyDoNadpisania !== null;

    const istniejacy = tabele[tabela].find(
      (w) => klucz(tabela, w) === klucz(tabela, wiersz),
    );

    if (istniejacy) {
      if (!zNadpisaniem) {
        const err = new Error(
          `Duplicate entry '${klucz(tabela, wiersz)}' for key 'uniq_${tabela}'`,
        );

        err.code = "ER_DUP_ENTRY";
        err.errno = 1062;

        throw err;
      }

      for (const kolumna of kolumnyDoNadpisania) {
        istniejacy[kolumna] = kolumna in wiersz ? wiersz[kolumna] : 1;
      }

      return { affectedRows: 2, insertId: istniejacy.id };
    }

    const id = tabele[tabela].length + 1;

    tabele[tabela].push({ id, ...wiersz, active: 1 });

    return { affectedRows: 1, insertId: id };
  }

  async function query(sql, params = []) {
    const tekst = String(sql);

    if (/^\s*SELECT id FROM events/.test(tekst)) return [[{ id: 102 }], []];

    const tabela = nazwaTabeli(tekst);

    if (tabela && /^\s*INSERT/.test(tekst)) {
      const kolumny = tekst
        .slice(tekst.indexOf("(") + 1, tekst.indexOf(")"))
        .split(",")
        .map((k) => k.trim());

      const wiersz = {};

      // Kolumny domyslne (active = 1, created_at = NOW()) nie maja znaku
      // zapytania, wiec biora sie z kolejnosci parametrow, a nie z nazw.
      let i = 0;

      for (const kolumna of kolumny) {
        wiersz[kolumna] = ["active", "created_at"].includes(kolumna)
          ? 1
          : params[i++];
      }

      return [wstaw(tabela, wiersz, kolumnyKlauzuli(tekst)), []];
    }

    if (tabela && /^\s*UPDATE/.test(tekst)) {
      // Jedyne UPDATE w tych trasach to zapis Play-In po parze
      // (guild_id, event_id): korekta wyniku tego samego turnieju.
      //
      // KOLUMNY CZYTAMY Z `SET`, NIE Z POZYCJI PARAMETRU. Stalo tu
      // `const [teams, guildId, eventId] = params` i migracja 0019, ktora
      // dolozyla przed `correct_teams` kolumne `picks`, przesunela te
      // trojke o jedno pole: atrapa brala JSON za liste druzyn, a liste
      // druzyn za guild_id, nie trafiala w zaden wiersz i poprawka wyniku
      // wygladala na blad bazy.
      // Wycinek konczy sie na WHERE: `guild_id = ?` tez pasuje do wzorca
      // nizej i bez tego wszedlby na liste nadpisywanych kolumn.
      const odSet = tekst.slice(
        tekst.search(/SET/i),
        tekst.search(/WHERE/i),
      );

      const kolumnySet = [...odSet.matchAll(/(\w+)\s*=\s*\?/g)].map(
        (m) => m[1],
      );

      const [guildId, eventId] = params.slice(kolumnySet.length);

      const pasujace = tabele[tabela].filter(
        (w) => String(w.guild_id) === String(guildId) &&
               String(w.event_id) === String(eventId),
      );

      for (const w of pasujace) {
        kolumnySet.forEach((kolumna, i) => {
          w[kolumna] = params[i];
        });

        w.active = 1;
      }

      return [{ affectedRows: pasujace.length }, []];
    }

    return [[], []];
  }

  return {
    tabele,
    query,
    async getConnection() {
      return {
        query,
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {},
      };
    },
  };
}

// REJESTRACJA TRAS

function fakeApp() {
  const trasy = new Map();
  const nic = () => {};

  const zapamietaj = (metoda) => (sciezka, ...reszta) => {
    // Ostatni argument to wlasciwy handler; przed nim stoi requireGuildAdmin.
    trasy.set(`${metoda} ${sciezka}`, reszta[reszta.length - 1]);
  };

  return {
    trasy,
    get: zapamietaj("GET"),
    post: zapamietaj("POST"),
    put: zapamietaj("PUT"),
    patch: zapamietaj("PATCH"),
    delete: zapamietaj("DELETE"),
    use: nic,
  };
}

const DRUZYNY = [
  "Vitality",
  "Spirit",
  "FURIA",
  "G2",
  "Natus Vincere",
  "1win",
  "Ninjas in Pyjamas",
  "FUT",
];

async function zarejestruj(pool, opcje = {}) {
  const { registerPhaseResultRoutes } = await import(TRASY);

  const app = fakeApp();
  const nic = () => {};

  registerPhaseResultRoutes(app, {
    calculateScores: async () => ({}),
    getCurrentDoubleElimResults: async () => null,
    // PRAWDZIWY zapis, nie atrapa. Ten test sprawdza, czy drugi zapis
    // nadpisuje wiersz zamiast dokladac - atrapa nie zapisywalaby niczego
    // i test przechodzilby na pustej tabeli.
    saveDoubleElimResults,
    getCurrentPlayinResults: async () => null,
    getCurrentPlayoffs: async () => null,
    getCurrentSwissResults: async () => null,
    // Limity LICZONE ZE SLOTOW, tak jak robi to scalLimity w prawdziwym
    // module. Atrapa oddajaca `{}` kazala walidacji uznac kazdy limit za
    // zero - test drabinki z prawdziwym sprawdzWynik padal wtedy na
    // "maksymalnie 0", choc trasa byla w porzadku.
    getPhaseLimits: async (_pool, _guildId, _eventId, faza) =>
      Object.fromEntries(
        (opcje.sloty || slotyFazy(faza)).map((s) => [s.klucz, s.limit]),
      ),
    getPhaseSlots: async (_pool, _guildId, _eventId, faza) =>
      opcje.sloty || slotyFazy(faza),
    deriveSlotResults,
    isDerivedSlot,
    guildIdFromEventSlug: async () => GUILD,
    io: { emit: nic },
    loadEventTeamNames: async () => DRUZYNY,
    pool,
    requireGuildAdmin: () => nic,
    runInTransaction,
    // Domyslnie walidacja nie przeszkadza - te testy patrza na przeplyw
    // danych. Test drabinki podaje PRAWDZIWA, bo wlasnie o nia tam chodzi.
    sprawdzWynik: opcje.sprawdzWynik || (() => ({ ok: true })),
  });

  return app;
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

// eventId stoi na zadaniu, bo tak dostaje je handler w produkcji: zostawia je
// bramka requireGuildAdmin(guildIdFromEventSlug), ktora i tak pobrala wiersz
// turnieju (patrz server/lib/eventResponses.js). Trasa nie pyta juz bazy o ten
// sam wiersz, wiec podmiana odpowiedzi "SELECT id FROM events" niczego by tu
// nie zmienila - inny turniej wyraza sie innym eventId.
async function zapisz(
  app,
  sciezka,
  body,
  slug = "pgl-major-singapore-2026",
  eventId = 102,
) {
  const res = fakeRes();

  await app.trasy.get(`POST ${sciezka}`)(
    { params: { slug }, body, guildId: GUILD, eventId, query: {} },
    res,
  );

  return res.zapis;
}

const SCIEZKA = {
  playoffs: "/api/events/:slug/playoffs-results",
  doubleelim: "/api/events/:slug/doubleelim-results",
  playin: "/api/events/:slug/playin-results",
};

// PLAYOFFS

test("wynik playoffow da sie POPRAWIC, nie tylko zapisac raz", async () => {
  const pool = fakeDb();
  const app = await zarejestruj(pool);

  // Tak to wygladalo na zywo: najpierw dwoch polfinalistow...
  const pierwszy = await zapisz(app, SCIEZKA.playoffs, {
    semifinalists: ["G2", "Natus Vincere"],
    finalists: [],
  });

  assert.equal(pierwszy.kod, 200);
  assert.equal(pierwszy.tresc.ok, true);

  // ...a potem dopisanie dwoch pozostalych. To wlasnie tu wychodzil
  // "Blad bazy danych.".
  const drugi = await zapisz(app, SCIEZKA.playoffs, {
    semifinalists: ["FURIA", "G2", "Natus Vincere", "1win"],
    finalists: [],
  });

  assert.equal(drugi.kod, 200, "drugi zapis tej samej fazy musi przejsc");
  assert.equal(drugi.tresc.ok, true);
});

test("poprawka NADPISUJE wiersz turnieju, nie dokłada drugiego", async () => {
  const pool = fakeDb();
  const app = await zarejestruj(pool);

  await zapisz(app, SCIEZKA.playoffs, {
    semifinalists: ["G2", "Natus Vincere"],
    finalists: [],
  });

  await zapisz(app, SCIEZKA.playoffs, {
    semifinalists: ["FURIA", "G2", "Natus Vincere", "1win"],
    finalists: ["FURIA", "G2"],
    winner: "FURIA",
  });

  const wiersze = pool.tabele.playoffs_results;

  assert.equal(wiersze.length, 1, "turniej ma miec JEDEN wiersz wyniku");
  assert.equal(wiersze[0].active, 1);
  assert.equal(
    wiersze[0].correct_semifinalists,
    "FURIA, G2, Natus Vincere, 1win",
  );
  assert.equal(wiersze[0].correct_finalists, "FURIA, G2");
  assert.equal(wiersze[0].correct_winner, "FURIA");
});

test("wyczyszczenie pola zapisuje sie tak samo jak wpisanie", async () => {
  // Zwyciezca wpisany pomylkowo i odznaczony musi ZNIKNAC z wiersza.
  // ON DUPLICATE KEY UPDATE bez tej kolumny zostawilby stara wartosc,
  // a panel pokazywalby cos, czego admin wlasnie nie zaznaczyl.
  const pool = fakeDb();
  const app = await zarejestruj(pool);

  await zapisz(app, SCIEZKA.playoffs, {
    semifinalists: ["FURIA", "G2", "Natus Vincere", "1win"],
    finalists: ["FURIA", "G2"],
    winner: "FURIA",
    third: "G2",
  });

  await zapisz(app, SCIEZKA.playoffs, {
    semifinalists: ["FURIA", "G2", "Natus Vincere", "1win"],
    finalists: ["FURIA", "G2"],
  });

  const wiersz = pool.tabele.playoffs_results[0];

  assert.equal(wiersz.correct_winner, null);
  assert.equal(wiersz.correct_third_place_winner, null);
});

test("wynik double elim tez da sie poprawic", async () => {
  // Ta sama usterka, ten sam ksztalt klucza. Nikt jej nie zglosil tylko
  // dlatego, ze double elim ma w bazie jeden jedyny wiersz.
  const pool = fakeDb();
  const app = await zarejestruj(pool);

  const pierwszy = await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Vitality"],
    lowerFinalA: ["Spirit"],
  });

  assert.equal(pierwszy.kod, 200);

  const drugi = await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Vitality"],
    lowerFinalA: ["Spirit"],
    upperFinalB: ["FURIA"],
    lowerFinalB: ["G2"],
  });

  assert.equal(drugi.kod, 200, "drugi zapis double elim musi przejsc");
  assert.equal(pool.tabele.doubleelim_results.length, 1);
  assert.equal(pool.tabele.doubleelim_results[0].upper_final_b, "FURIA");
});

// PLAY-IN: klucz tylko po guild_id

test("wynik Play-In tego samego turnieju da sie poprawic", async () => {
  const pool = fakeDb();
  const app = await zarejestruj(pool);

  const pierwszy = await zapisz(app, SCIEZKA.playin, {
    teams: ["Vitality", "Spirit"],
  });

  assert.equal(pierwszy.kod, 200);

  const drugi = await zapisz(app, SCIEZKA.playin, {
    teams: ["Vitality", "Spirit", "FURIA"],
  });

  assert.equal(drugi.kod, 200, "poprawka Play-In musi przejsc");
  assert.equal(pool.tabele.playin_results.length, 1);
  assert.equal(
    pool.tabele.playin_results[0].correct_teams,
    "Vitality, Spirit, FURIA",
  );
});

test("Play-In na starym kluczu ODMAWIA, zamiast skasowac wynik poprzedniego turnieju", async () => {
  // Dopoki migracja 0015 nie pojdzie, klucz jest po samym guild_id i drugi
  // turniej tego serwera nie ma gdzie sie zapisac. Blad jest tu zachowaniem
  // POZADANYM: ON DUPLICATE KEY UPDATE "naprawilby" zapis, podmieniajac
  // event_id cudzego wiersza - czyli po cichu odbierajac poprzedniemu
  // turniejowi jego wynik.
  const pool = fakeDb();
  const app = await zarejestruj(pool);

  await zapisz(app, SCIEZKA.playin, { teams: ["Vitality"] });

  // Drugi turniej tego samego serwera - czyli inne eventId na zadaniu.
  // Trasa nie pyta juz bazy o wiersz turnieju, wiec podmiana odpowiedzi
  // "SELECT id FROM events" niczego by tu nie zmienila.
  const drugi = await zapisz(
    app,
    SCIEZKA.playin,
    { teams: ["FURIA"] },
    "inny-turniej",
    103,
  );

  assert.equal(drugi.kod, 500);
  assert.equal(drugi.tresc.code, "server.dbError");

  // Najwazniejsze: wiersz pierwszego turnieju stoi nietkniety.
  assert.equal(pool.tabele.playin_results.length, 1);
  assert.equal(pool.tabele.playin_results[0].event_id, 102);
  assert.equal(pool.tabele.playin_results[0].correct_teams, "Vitality");
});

test("po migracji 0015 drugi turniej Play-In zapisuje sie normalnie", async () => {
  const pool = fakeDb({ playinKlucz: KLUCZE.playin_results_po_migracji });
  const app = await zarejestruj(pool);

  await zapisz(app, SCIEZKA.playin, { teams: ["Vitality"] });

  // Drugi turniej tego samego serwera - czyli inne eventId na zadaniu.
  // Trasa nie pyta juz bazy o wiersz turnieju, wiec podmiana odpowiedzi
  // "SELECT id FROM events" niczego by tu nie zmienila.
  const drugi = await zapisz(
    app,
    SCIEZKA.playin,
    { teams: ["FURIA"] },
    "inny-turniej",
    103,
  );

  assert.equal(drugi.kod, 200);
  assert.equal(pool.tabele.playin_results.length, 2);
});

// KSZTALT ZAPYTAN

test("tabele z kluczem na pare uzywaja ON DUPLICATE KEY UPDATE", async () => {
  // Pilnuje samego ksztaltu zapisu, bo "UPDATE active = 0 + INSERT" wyglada
  // sensownie - jak wersjonowanie - i latwo tu wroci. Przy kluczu
  // (guild_id, event_id) drugiej wersji po prostu nie da sie zapisac.
  const fs = require("node:fs");
  const path = require("node:path");

  // GDZIE SZUKAC ZAPISU. Double elim pisze przez repozytorium, nie wlasnym
  // zapytaniem - stal tu drugi, co do znaku taki sam zapis, i przy migracji
  // 0018 trzeba bylo poprawic oba. Reszta faz nadal pisze w trasie.
  const zrodla = {
    swiss_results: ["server", "routes", "phaseResults.js"],
    playoffs_results: ["server", "routes", "phaseResults.js"],
    doubleelim_results: ["utils", "doubleelimRepository.js"],
  };

  for (const [tabela, sciezka] of Object.entries(zrodla)) {
    const kod = fs.readFileSync(path.join(__dirname, "..", ...sciezka), "utf8");

    const i = kod.indexOf(`INSERT INTO ${tabela}`);

    assert.notEqual(i, -1, `${tabela}: nie znalazlem zapisu w ${sciezka.join("/")}`);

    assert.match(
      kod.slice(i, i + 1200),
      /ON DUPLICATE KEY UPDATE/,
      `${tabela}: zapis znowu dokłada wiersz zamiast nadpisywać`,
    );
  }

  const kod = fs.readFileSync(
    path.join(__dirname, "..", "server", "routes", "phaseResults.js"),
    "utf8",
  );

  assert.doesNotMatch(
    kod,
    /UPDATE playoffs_results SET active = 0/,
    "wrocil zapis wersjonowany w playoffach",
  );

  assert.doesNotMatch(
    kod,
    /UPDATE doubleelim_results SET active = 0/,
    "wrocil zapis wersjonowany w double elim",
  );
});

// SLOTY ZADEKLAROWANE I POCHODNE

// Drabinka: gorny final + dolny final -> polfinal liczony z ich wynikow.
const DRABINKA = [
  ...slotyFazy("doubleelim"),
  {
    klucz: "semifinalA",
    etykieta: "Polfinal A",
    limit: 2,
    opcjonalny: false,
    unikalnosc: null,
    wchodzi_do: null,
    zrodla: [
      { z: "upperFinalA", bierze: "zwyciezca" },
      { z: "lowerFinalB", bierze: "przegrany" },
    ],
    zadeklarowany: true,
  },
];

test("ZADEKLAROWANY SLOT dojezdza do bazy, nie gubi sie po drodze", async () => {
  // Dopoki trasa czytala z zadania cztery wpisane w nia klucze, piaty slot
  // formatu byl w panelu widoczny, dawal sie wypelnic - i przepadal w zapisie
  // bez sladu i bez bledu.
  const pool = fakeDb();
  const app = await zarejestruj(pool, { sloty: DRABINKA });

  const odp = await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Vitality", "Spirit"],
    lowerFinalB: ["FURIA", "G2"],
  });

  assert.equal(odp.kod, 200);

  const wiersz = pool.tabele.doubleelim_results[0];
  const picks = typeof wiersz.picks === "string" ? JSON.parse(wiersz.picks) : wiersz.picks;

  assert.deepEqual(picks.semifinalA, ["Vitality", "G2"]);
});

test("SLOT POCHODNY liczy SERWER, nawet gdy klient przysle swoje", async () => {
  const pool = fakeDb();
  const app = await zarejestruj(pool, { sloty: DRABINKA });

  const odp = await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Vitality", "Spirit"],
    lowerFinalB: ["FURIA", "G2"],
    // Klient probuje wpisac polfinal sprzeczny z wynikami wyzej.
    semifinalA: ["Astralis", "FaZe"],
  });

  assert.equal(odp.kod, 200);
  assert.deepEqual(odp.tresc.semifinalA, ["Vitality", "G2"]);
  assert.deepEqual(odp.tresc.wyliczone, ["semifinalA"]);
});

test("POPRAWKA W SLOCIE ZRODLOWYM przechodzi na pochodny", async () => {
  // Bez ponownego liczenia przy kazdym zapisie polfinal zostalby z druzyna,
  // ktora juz nie wygrala gornego finalu.
  const pool = fakeDb();
  const app = await zarejestruj(pool, { sloty: DRABINKA });

  await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Vitality", "Spirit"],
    lowerFinalB: ["FURIA", "G2"],
  });

  const poprawka = await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Spirit", "Vitality"],
    lowerFinalB: ["FURIA", "G2"],
  });

  assert.equal(poprawka.kod, 200);
  assert.deepEqual(poprawka.tresc.semifinalA, ["Spirit", "G2"]);
  assert.equal(pool.tabele.doubleelim_results.length, 1);
});

test("DRABINKA PRZECHODZI PRAWDZIWA WALIDACJE mimo powtorzonej druzyny", async () => {
  // Zwyciezca gornego finalu stoi tez w polfinale, wiec ta sama druzyna jest
  // w dwoch slotach. Dopoki trasa wymagala rozlacznosci WSZYSTKICH slotow,
  // zaden poprawny wynik drabinki nie dawal sie zapisac.
  const { sprawdzWynik } = require("../utils/eventPickemConfig");

  const pool = fakeDb();
  const app = await zarejestruj(pool, { sloty: DRABINKA, sprawdzWynik });

  const odp = await zapisz(app, SCIEZKA.doubleelim, {
    upperFinalA: ["Vitality", "Spirit"],
    lowerFinalB: ["FURIA", "G2"],
  });

  assert.equal(odp.kod, 200, odp.tresc?.error);
});
