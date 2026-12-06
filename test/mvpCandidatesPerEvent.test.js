// Kandydaci MVP naleza do TURNIEJU, nie do serwera.
//
// SKAD SIE TO WZIELO. utils/mvpRepository.js filtrowal po samym guild_id,
// wiec rozwijana lista w bocie skladala kandydatow ze wszystkich turniejow
// serwera naraz. Zmierzone na produkcji 2026-12-06:
//
//   event  37 (IEM Cologne Major)    30 aktywnych
//   event  99 (ESL Pro League S24)   40 aktywnych
//   event 102 (PGL Major Singapore)  40 aktywnych
//   ---------------------------------------------
//   lista w bocie                   110 pozycji, 5 stron
//
// Obok siebie stali "apEX", "apex" i "apEX (Vitality)" - ten sam gracz
// z trzech turniejow. 29 nickow zdublowanych, 43 nadmiarowe pozycje.
//
// DLACZEGO TO NIE BYLA TYLKO BRZYDKA LISTA. Punkty licza sie porownaniem
// candidate_id, a kazdy turniej ma wlasne wiersze dla tego samego gracza.
// Na evencie 99 zwyciezca byl ZywOo (wiersz 136), a SIEDMIU graczy wskazalo
// ZywOo wierszem 112 - tym z Cologne - i dostalo zero punktow. Z 19 typow
// czternascie wskazywalo kandydata z cudzego turnieju.
//
// Panel na stronie nie mial tego bledu i to jest wskazowka, czego pilnowac:
// GET /api/events/:slug/mvp od poczatku filtrowal po guild_id ORAZ event_id.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

const {
  getActiveMvpCandidates,
  candidateBelongsToEvent,
  resolveMvpResultEventId,
} = require("../utils/mvpRepository");

/** Pool, ktory zapamietuje zapytania i oddaje podane wiersze. */
function pool(wiersze = []) {
  const zapytania = [];

  return {
    zapytania,
    async query(sql, params) {
      zapytania.push({ sql, params });
      return [wiersze];
    },
  };
}

/* ============================================================
   REPOZYTORIUM
   ============================================================ */

test("getActiveMvpCandidates filtruje po turnieju, nie po samym serwerze", async () => {
  const p = pool([{ id: 1, nickname: "donk", team_name: null }]);

  await getActiveMvpCandidates(p, "g1", 102);

  const { sql, params } = p.zapytania[0];

  assert.match(
    sql,
    /event_id\s*=\s*\?/,
    "zapytanie przestalo filtrowac po event_id - lista znowu sklei turnieje",
  );

  assert.ok(
    params.includes(102),
    "event_id nie trafil do parametrow zapytania",
  );
});

test("brak eventId jest bledem, a nie cicha lista wszystkiego", async () => {
  // Gdyby brak eventu dawal pusta liste, pomylka w nowym miejscu wygladalaby
  // jak "brak kandydatow". Gdyby dawal wszystko - wracalby dokladnie ten blad.
  for (const zly of [undefined, null, 0, -1, "abc", NaN]) {
    await assert.rejects(
      () => getActiveMvpCandidates(pool(), "g1", zly),
      /eventId/,
      `getActiveMvpCandidates przepuscilo eventId = ${String(zly)}`,
    );
  }
});

test("candidateBelongsToEvent pyta o turniej, nie tylko o serwer", async () => {
  const p = pool([]);

  const wynik = await candidateBelongsToEvent(p, "g1", 102, 112);

  assert.equal(wynik, false, "kandydat spoza turnieju ma byc odrzucony");

  const { sql, params } = p.zapytania[0];

  assert.match(sql, /event_id\s*=\s*\?/);
  assert.ok(params.includes(102) && params.includes(112));
});

test("candidateBelongsToEvent potwierdza swojego kandydata", async () => {
  const znaleziony = await candidateBelongsToEvent(
    pool([{ id: 136 }]),
    "g1",
    99,
    136,
  );

  assert.equal(znaleziony, true);
});

test("resolveMvpResultEventId pomija zarchiwizowane turnieje", async () => {
  const p = pool([{ id: 102 }]);

  const id = await resolveMvpResultEventId(p, "g1");

  assert.equal(id, 102);

  const { sql } = p.zapytania[0];

  assert.match(sql, /is_archived\s*=\s*0/, "wrocilo wskazywanie archiwum");
  assert.match(sql, /is_active\s*=\s*1/);
});

test("resolveMvpResultEventId oddaje null, gdy nie ma turnieju", async () => {
  assert.equal(await resolveMvpResultEventId(pool([undefined]), "g1"), null);
});

/* ============================================================
   KAZDE MIEJSCE, KTORE CZYTA KANDYDATOW, PODAJE TURNIEJ
   ============================================================ */

/** Tresc pliku bez komentarzy - naglowki opisuja wlasnie zly wariant. */
function kodBezKomentarzy(sciezka) {
  return fs
    .readFileSync(sciezka, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

test("wszystkie wywolania w bocie podaja turniej", () => {
  const miejsca = [
    ["handlers", "playoffs", "openPlayoffsDropdown.js"],
    ["handlers", "mvp", "playoffsMvpPagination.js"],
    ["handlers", "mvp", "openAdminMvpResultEntry.js"],
  ];

  for (const czesci of miejsca) {
    const kod = kodBezKomentarzy(path.join(KORZEN, ...czesci));

    // Dwa argumenty = stara, zepsuta wersja. Trzeci musi byc.
    const dwaArgumenty =
      /(getActiveMvpCandidates|loadMvpCandidates)\(\s*pool\s*,\s*guildId\s*\)/.test(
        kod,
      );

    assert.equal(
      dwaArgumenty,
      false,
      czesci.join("/") +
        " znowu czyta kandydatow bez turnieju - lista sklei wszystkie majory",
    );
  }
});

test("bramka typu gracza sprawdza turniej", () => {
  // Tedy weszly zle typy do bazy: lista pokazywala cudzych kandydatow,
  // a zapis ich nie odrzucal.
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "mvp", "playoffsMvpSelect.js"),
  );

  const zapytanie = kod.match(
    /FROM mvp_candidates[\s\S]{0,320}?LIMIT 1/,
  );

  assert.ok(zapytanie, "nie znalazlem bramki kandydata w playoffsMvpSelect");

  assert.match(
    zapytanie[0],
    /event_id\s*=\s*\?/,
    "typ gracza znowu przechodzi bez sprawdzenia turnieju",
  );
});

test("wpisywanie typu przez admina sprawdza turniej", () => {
  // Komentarz w tym miejscu obiecywal, ze blokuje glos na kogos z innego
  // turnieju, a zapytanie sprawdzalo wylacznie guild_id.
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "server", "routes", "adminUserPhasePicks.js"),
  );

  const zapytanie = kod.match(/FROM mvp_candidates[\s\S]{0,320}?LIMIT 1/);

  assert.ok(zapytanie, "nie znalazlem bramki kandydata w adminUserPhasePicks");

  assert.match(
    zapytanie[0],
    /event_id\s*=\s*\?/,
    "admin znowu moze wpisac graczowi kandydata z innego turnieju",
  );
});

/* ============================================================
   ZAPIS ZWYCIEZCY - TEST ZACHOWANIA, NIE OBECNOSCI NAZWY
   ============================================================ */

// Pierwsza wersja tego testu sprawdzala, czy w pliku wystepuje nazwa
// candidateBelongsToEvent. Przespala sabotaz: wystarczylo napisac
// "true || (await candidateBelongsToEvent(...))" i nazwa dalej tam byla,
// a bramka juz nic nie blokowala. Dlatego handler jest tu URUCHAMIANY.

/** Podmienia modul w cache'u require, zeby handler dostal atrape. */
function podmienModul(sciezka, exports) {
  const pelna = require.resolve(sciezka);

  require.cache[pelna] = {
    id: pelna,
    filename: pelna,
    loaded: true,
    exports,
  };
}

function zaladujHandlerZapisu({ kandydatNalezy }) {
  const zapytania = [];

  const atrapaPool = {
    async query(sql, params) {
      zapytania.push({ sql, params });

      if (/FROM events/.test(sql)) {
        return [[{ id: 102 }]];
      }

      if (/FROM mvp_candidates/.test(sql)) {
        return [kandydatNalezy ? [{ id: 500 }] : []];
      }

      return [[]];
    },
  };

  for (const modul of [
    "../utils/guildContext",
    "../utils/logger",
    "../utils/mvpRepository",
    "../handlers/mvp/adminMvpResultSelect",
  ]) {
    delete require.cache[require.resolve(modul)];
  }

  podmienModul("../utils/guildContext", {
    withGuild: async (_interaction, cb) =>
      cb({ pool: atrapaPool, guildId: "g1" }),
  });

  podmienModul("../utils/logger", {
    logError: () => {},
    logInfo: () => {},
    logDebug: () => {},
  });

  // mvpRepository celowo PRAWDZIWE - to jego bramke sprawdzamy.
  const handler = require("../handlers/mvp/adminMvpResultSelect");

  return { handler, zapytania };
}

function atrapaInterakcji() {
  const odpowiedzi = [];

  return {
    odpowiedzi,
    guildId: "g1",
    replied: false,
    deferred: false,
    customId: "admin_mvp_result_select",
    values: ["500"],
    isStringSelectMenu: () => true,
    async reply(x) {
      odpowiedzi.push({ typ: "reply", ...x });
    },
    async update(x) {
      odpowiedzi.push({ typ: "update", ...x });
    },
    async followUp(x) {
      odpowiedzi.push({ typ: "followUp", ...x });
    },
  };
}

test("kandydat z innego turnieju NIE zostaje zapisany jako zwyciezca", async () => {
  const { handler, zapytania } = zaladujHandlerZapisu({
    kandydatNalezy: false,
  });

  const interakcja = atrapaInterakcji();

  await handler(interakcja);

  const zapisy = zapytania.filter((z) => /INSERT INTO mvp_results/.test(z.sql));

  assert.equal(
    zapisy.length,
    0,
    "zapisano zwyciezce z cudzego turnieju - wszyscy dostana zero punktow",
  );

  const tresc = interakcja.odpowiedzi.map((o) => o.content || "").join(" ");

  assert.match(
    tresc,
    /nie należy do bieżącego turnieju/,
    "admin nie dowiedzial sie, dlaczego wybor nie przeszedl",
  );
});

test("kandydat z tego turnieju zostaje zapisany normalnie", async () => {
  // Druga strona bramki: bez tego "nie zapisuj nigdy" tez by przeszlo.
  const { handler, zapytania } = zaladujHandlerZapisu({ kandydatNalezy: true });

  const interakcja = atrapaInterakcji();

  await handler(interakcja);

  const zapisy = zapytania.filter((z) => /INSERT INTO mvp_results/.test(z.sql));

  assert.equal(zapisy.length, 1, "poprawny wybor nie zostal zapisany");

  assert.ok(
    zapisy[0].params.includes(102),
    "zwyciezca zapisany na innym turnieju niz rozwiazany",
  );

  const tresc = interakcja.odpowiedzi.map((o) => o.content || "").join(" ");

  assert.match(tresc, /zapisany/, "brak potwierdzenia zapisu");
});

test("lista wyboru zwyciezcy i jego zapis biora ten sam turniej", () => {
  // Gdy kazdy rozwiazywal event po swojemu, nic nie gwarantowalo, ze
  // pokazana lista i zapisany wiersz dotycza tego samego turnieju.
  for (const plik of ["openAdminMvpResultEntry.js", "adminMvpResultSelect.js"]) {
    const kod = kodBezKomentarzy(
      path.join(KORZEN, "handlers", "mvp", plik),
    );

    assert.match(
      kod,
      /resolveMvpResultEventId\s*\(/,
      plik + " rozwiazuje turniej po swojemu zamiast wspolna funkcja",
    );
  }
});
