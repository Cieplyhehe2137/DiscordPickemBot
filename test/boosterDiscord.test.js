// Przycisk "⚡ Postaw Boostera" na Discordzie.
//
// CO TU WLASCIWIE MOZE PEKNAC. Bot i strona to dwa wejscia do tej samej
// tabeli, wiec grozi im rozjazd: jedno puszcza to, czego drugie nie. Trzy
// rzeczy musza byc wspolne i kazda ma tu swoj test:
//
//   1. ten sam zapis          - oba wolaja server/lib/boosterStore.js,
//   2. ta sama doba           - oba wolaja server/lib/boosterDay.js,
//   3. te same dwie odmowy    - "juz masz dzisiejszego" i "ten mecz juz go ma".
//
// Czwarta rzecz jest WLASNA dla bota i wlasnie dlatego ma osobny test:
// pula bota nie ustawia `timezone`, wiec czas startu musi przyjsc napisem
// z bazy, a nie obiektem Date z wiersza meczu.
//
// Atrapa interakcji i atrapa puli - nic nie laczy sie z Discordem ani z baza.

const test = require("node:test");
const { mock } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const db = require("../db.js");
const userState = require("../utils/matchUserState");

const GILDIA = "1221762685595553834";
const GRACZ = "461851082570596352";
const EVENT = 120;
const MECZ = 700;

const PLIK = path.join(
  __dirname,
  "..",
  "handlers",
  "matches",
  "matchBoosterActivate.js",
);

function kodHandlera() {
  return fs.readFileSync(PLIK, "utf8").replace(/\r\n/g, "\n");
}

// ZEGAR ZAMROZONY, i to nie dla wygody.
//
// Handler wola PRAWDZIWY isMatchLocked i PRAWDZIWE liczenie doby, czyli oba
// patrza na systemowy czas. Pierwsza wersja tego pliku ustawiala start meczu
// na "dzis o 11:00 UTC" i przechodzila - dopoki testy szly przed poludniem.
// Po poludniu ten sam mecz jest juz rozpoczety i komplet sie sypal, bez
// zadnej zmiany w kodzie. Test zalezny od pory doby jest gorszy niz brak
// testu, bo uczy ignorowania czerwonego wyniku.
//
// Chwila wybrana tak, zeby mecz byl PRZED startem i tego samego dnia:
// 15 grudnia 2026, 9:00 UTC (10:00 w Polsce), mecz o 14:00 UTC.
const TERAZ = new Date("2026-12-15T09:00:00Z").getTime();
const START_MECZU = "2026-12-15T14:00:00Z";
const DZIEN_MECZU = "2026-12-15";

function fakeInteraction() {
  const odpowiedzi = [];

  return {
    odpowiedzi,
    guildId: GILDIA,
    user: { id: GRACZ },
    replied: false,
    deferred: false,
    reply(tresc) {
      odpowiedzi.push(tresc);
      this.replied = true;
      return Promise.resolve();
    },
  };
}

async function kliknij(zmiany = {}) {
  const zapisane = [];
  const zapytania = [];

  const mecz =
    "mecz" in zmiany
      ? zmiany.mecz
      : {
          id: MECZ,
          guild_id: GILDIA,
          event_id: EVENT,
          team_a: "Natus Vincere",
          team_b: "FURIA",
          best_of: 3,
          is_locked: 0,
          lock_override: null,
          // Obiekt Date, dokladnie tak jak oddaje go pula bota - handler NIE
          // MOZE z niego korzystac przy liczeniu doby.
          start_time_utc: new Date(START_MECZU),
        };

  const pool = {
    query(sql, params) {
      const t = String(sql);
      zapytania.push(t);

      if (/DATE_FORMAT\(start_time_utc/i.test(t)) {
        return Promise.resolve([
          // `in`, a nie `??`: null znaczy tu "mecz nie ma godziny startu"
          // i jest osobnym przypadkiem od "test nie podal godziny".
          [
            {
              start_iso_utc:
                "startIso" in zmiany ? zmiany.startIso : START_MECZU,
            },
          ],
          [],
        ]);
      }

      if (/FROM matches/i.test(t))
        return Promise.resolve([[mecz].filter(Boolean), []]);

      if (/FROM match_results/i.test(t))
        return Promise.resolve([
          [zmiany.wynik || undefined].filter(Boolean),
          [],
        ]);

      if (/INSERT INTO match_boosters/i.test(t)) {
        if (zmiany.bladZapisu) return Promise.reject(zmiany.bladZapisu);
        zapisane.push(params);
        return Promise.resolve([{ affectedRows: 1 }, []]);
      }

      return Promise.resolve([[], []]);
    },
  };

  const oryginalny = db.getPoolForGuild;
  db.getPoolForGuild = () => pool;

  userState.set(GILDIA, GRACZ, "kontekst" in zmiany ? zmiany.kontekst : {
    matchId: MECZ,
    teamA: mecz?.team_a,
    teamB: mecz?.team_b,
    bestOf: 3,
    phase: "swiss_stage1",
  });

  const interaction = fakeInteraction();

  mock.timers.enable({ apis: ["Date"], now: TERAZ });

  try {
    const handler = require("../handlers/matches/matchBoosterActivate.js");
    await handler(interaction);
  } finally {
    mock.timers.reset();
    db.getPoolForGuild = oryginalny;
    userState.clear(GILDIA, GRACZ);
  }

  return {
    tresc: interaction.odpowiedzi.map((o) => o.content).join(" | "),
    odpowiedzi: interaction.odpowiedzi,
    zapisane,
    zapytania,
  };
}

// --- droga przechodzaca ----------------------------------------------------

test("mecz dzisiejszy i otwarty - Booster wchodzi", async () => {
  const wynik = await kliknij();

  assert.equal(wynik.zapisane.length, 1, wynik.tresc);
  assert.match(wynik.tresc, /Booster postawiony/);
  assert.match(wynik.tresc, /Natus Vincere/, "odpowiedz nie mowi, na ktory mecz");

  const [guild, event, user, match, dzien] = wynik.zapisane[0];

  assert.equal(guild, GILDIA);
  assert.equal(event, EVENT);
  assert.equal(user, GRACZ);
  assert.equal(match, MECZ);
  assert.equal(dzien, DZIEN_MECZU);
});

test("odpowiedz jest EFEMERYCZNA - Booster to tajna informacja", async () => {
  // Gdyby odpowiedz byla publiczna, caly kanal widzialby, na ktory mecz
  // kto postawil mnoznik, zanim mecze sie zaczna. To odbiera mechanice sens:
  // Booster ma byc wlasnym, niejawnym zakladem.
  const wynik = await kliknij();

  for (const o of wynik.odpowiedzi) {
    assert.equal(o.ephemeral, true, "odpowiedz Boostera widoczna publicznie");
  }
});

// --- bramki -----------------------------------------------------------------

test("brak kontekstu meczu", async () => {
  const wynik = await kliknij({ kontekst: {} });

  assert.match(wynik.tresc, /Brak kontekstu/);
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz juz trwa", async () => {
  const wynik = await kliknij({
    mecz: {
      id: MECZ,
      guild_id: GILDIA,
      event_id: EVENT,
      team_a: "A",
      team_b: "B",
      best_of: 3,
      is_locked: 1,
      lock_override: null,
      start_time_utc: new Date(START_MECZU),
    },
  });

  assert.match(wynik.tresc, /rozpocz/);
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz ma juz oficjalny wynik", async () => {
  const wynik = await kliknij({ wynik: { 1: 1 } });

  assert.match(wynik.tresc, /oficjalny wynik/);
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz bez godziny startu", async () => {
  const wynik = await kliknij({ startIso: null });

  assert.match(wynik.tresc, /godziny startu/);
  assert.equal(wynik.zapisane.length, 0);
});

test("mecz z innego dnia", async () => {
  const wynik = await kliknij({ startIso: "2027-03-01T11:00:00Z" });

  assert.match(wynik.tresc, /dzisiejszego dnia/);
  assert.equal(wynik.zapisane.length, 0);
});

test("drugi Booster tego samego dnia", async () => {
  const wynik = await kliknij({
    bladZapisu: new Error("Duplicate entry 'x' for key 'match_boosters.uniq_booster_dzien'"),
  });

  assert.match(wynik.tresc, /wykorzystany/);
});

test("drugi Booster na ten sam mecz", async () => {
  const wynik = await kliknij({
    bladZapisu: new Error("Duplicate entry 'x' for key 'match_boosters.uniq_booster_mecz'"),
  });

  assert.match(wynik.tresc, /ten mecz ju\u017c ma/i);
});

// --- strefa czasowa puli bota -----------------------------------------------

test("czas startu czytany NAPISEM z bazy, nie z wiersza meczu", async () => {
  // NAJWAZNIEJSZY test po stronie bota. Pula bota nie ustawia `timezone`,
  // wiec mysql2 parsuje DATETIME wedlug strefy MASZYNY - ta sama kolumna
  // daje w bocie inna chwile niz w API (zima o godzine, latem o dwie).
  // Gdyby handler policzyl dobe z match.start_time_utc, mecz grany tuz po
  // polnocy albo tuz przed nia trafialby na Discordzie do innej doby niz
  // na stronie, i tylko w niektorych strefach serwera.
  const wynik = await kliknij();

  const pytaONapis = wynik.zapytania.some((q) =>
    /DATE_FORMAT\(start_time_utc/i.test(q),
  );

  assert.ok(pytaONapis, "handler nie pyta bazy o jednoznaczny czas startu");

  const kod = kodHandlera();

  assert.equal(
    /oknoBoostera\(\{\s*startIsoUtc:\s*match\.start_time_utc/.test(kod),
    false,
    "doba liczona z obiektu Date zamiast z napisu",
  );
});

// --- wspolne zrodlo z trasa webowa ------------------------------------------

test("bot i strona wolaja TEN SAM zapis", async () => {
  // Druga kopia INSERT-a po stronie bota rozjechalaby sie przy pierwszej
  // zmianie regul - dokladnie to stalo sie wczesniej z zapisem wynikow faz
  // (patrz test/phaseResultsWrite.test.js).
  const kod = kodHandlera();

  assert.match(
    kod,
    /server\/lib\/boosterStore\.js/,
    "handler nie siega po wspolny zapis",
  );
  assert.match(
    kod,
    /server\/lib\/boosterDay\.js/,
    "handler nie siega po wspolne liczenie doby",
  );
  assert.equal(
    /INSERT\s+INTO\s+match_boosters/i.test(kod),
    false,
    "handler ma wlasna kopie INSERT-a",
  );
});

test("przycisk jest zarejestrowany i prowadzi do tego handlera", async () => {
  // Handler bez wpisu w buttonMap nie uruchomi sie nigdy, a przycisk bez
  // handlera konczy sie bledem interakcji na oczach gracza.
  const buttonMap = require("../maps/buttonMap.js");

  assert.equal(
    buttonMap.match_booster_activate,
    "matchBoosterActivate",
    "przycisk Boostera nie prowadzi do handlera",
  );

  const panel = fs
    .readFileSync(
      path.join(__dirname, "..", "handlers", "matches", "matchPickSelect.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(
    panel,
    /setCustomId\("match_booster_activate"\)/,
    "panel typowania nie pokazuje przycisku Boostera",
  );
});

test("przycisk NIE pokazuje sie przy zablokowanym meczu", async () => {
  // Inaczej gracz klikalby w przycisk, ktory zawsze odmawia - a panel
  // mowilby, ze Boostera da sie jeszcze postawic.
  const panel = fs
    .readFileSync(
      path.join(__dirname, "..", "handlers", "matches", "matchPickSelect.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  const od = panel.indexOf('setCustomId("match_booster_activate")');
  assert.notEqual(od, -1);

  // Warunek stojacy NAD przyciskiem, w tym samym bloku.
  const przed = panel.slice(0, od);
  const ostatniIf = przed.lastIndexOf("if (");

  assert.match(
    przed.slice(ostatniIf, ostatniIf + 60),
    /mode === "pred" && !locked/,
    "przycisk Boostera nie jest schowany przy zablokowanym meczu",
  );
});

test("panel NIE pyta bazy o Boostery przy kazdym renderze", async () => {
  // Panel renderuje sie przy kazdym klikniecu w liste meczow. Zapytanie
  // o match_boosters na tej sciezce wywrociloby CALY panel typowania, gdyby
  // migracja 0016 nie byla jeszcze uruchomiona - zamiast samego przycisku.
  const panel = fs
    .readFileSync(
      path.join(__dirname, "..", "handlers", "matches", "matchPickSelect.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.equal(
    /match_boosters/i.test(panel),
    false,
    "panel typowania pyta baze o Boostery",
  );
});
