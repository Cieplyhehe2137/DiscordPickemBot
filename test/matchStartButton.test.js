// GODZINA STARTU MECZU: od przycisku w panelu blokady do okna zapisu.
//
// Uchwyty matchAdminStartOpen i matchAdminStartSubmit dzialaly i mialy trase,
// ale NIC nie wystawialo identyfikatora `match_admin_start_open:<mecz>`. Panel
// blokady pokazywal "Start: brak" i nie dawal zadnego sposobu, zeby te godzine
// ustawic - a to od niej liczy sie tryb AUTO. Ani strona, ani API nie maja
// odpowiednika, wiec byla to jedyna droga do zapisu, zamknieta na glucho.
//
// PULAPKA, KTORA TU PILNUJE. Okno (modal) musi byc PIERWSZA odpowiedzia na
// klikniecie - po deferReply albo reply Discord odrzuca showModal. Dlatego
// przycisk nie moze isc przez panelSelectAction (ten odklada odpowiedz za
// kazdym razem), a w samym uchwycie nie wolno dopisac odlozenia. Oba warunki
// sa nizej sprawdzone.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { PermissionFlagsBits } = require("discord.js");

const ROOT = path.join(__dirname, "..");

const db = require("../db.js");
const buttonMap = require("../maps/buttonMap");
const modalMap = require("../maps/modalMap");
const matchLockSelect = require("../handlers/matches/matchLockSelect.js");
const matchAdminStartOpen = require("../handlers/matches/matchAdminStartOpen.js");
const adminState = require("../utils/matchAdminState");

const GUILD_ID = "1161660208951607397";
const MATCH_ID = 57;

function zrodlo(...czesci) {
  return fs.readFileSync(path.join(ROOT, ...czesci), "utf8");
}

// Trasowanie dokladnie jak w interactionRouter.js dla przycisku: najpierw
// trafienie wprost, potem PIERWSZY klucz, od ktorego customId sie zaczyna.
function uchwytPrzycisku(customId) {
  if (buttonMap[customId]) return buttonMap[customId];

  const klucz = Object.keys(buttonMap).find((k) => customId.startsWith(k));
  return klucz ? buttonMap[klucz] : null;
}

function utworzPule(mecz) {
  return {
    async query() {
      return [mecz ? [mecz] : []];
    },
  };
}

function utworzInterakcje() {
  const zmiany = [];
  const odpowiedzi = [];

  return {
    zmiany,
    odpowiedzi,
    interakcja: {
      guildId: GUILD_ID,
      customId: "match_lock_select",
      values: [String(MATCH_ID)],
      user: { id: "7", username: "admin" },
      memberPermissions: {
        has: (flaga) => flaga === PermissionFlagsBits.Administrator,
      },
      deferred: false,
      replied: false,
      async update(dane) {
        zmiany.push(dane);
      },
      async reply(dane) {
        odpowiedzi.push(dane);
      },
    },
  };
}

async function narysujPanel(mecz) {
  const oryginalny = db.getPoolForGuild;
  db.getPoolForGuild = () => utworzPule(mecz);

  try {
    const { interakcja, zmiany, odpowiedzi } = utworzInterakcje();
    await matchLockSelect(interakcja);
    return { zmiany, odpowiedzi };
  } finally {
    db.getPoolForGuild = oryginalny;
  }
}

async function otworzOkno(customId, mecz, { uprawniony = true } = {}) {
  const oryginalny = db.getPoolForGuild;
  db.getPoolForGuild = () => utworzPule(mecz);

  const okna = [];
  const odpowiedzi = [];

  try {
    await matchAdminStartOpen({
      guildId: GUILD_ID,
      customId,
      user: { id: "7", username: "admin" },
      memberPermissions: {
        has: (flaga) => uprawniony && flaga === PermissionFlagsBits.Administrator,
      },
      deferred: false,
      replied: false,
      async showModal(modal) {
        okna.push(modal);
      },
      async reply(dane) {
        odpowiedzi.push(dane);
      },
    });
  } finally {
    db.getPoolForGuild = oryginalny;
  }

  return { okna, odpowiedzi };
}

const MECZ_BEZ_STARTU = {
  id: MATCH_ID,
  match_no: 3,
  guild_id: GUILD_ID,
  team_a: "Natus Vincere",
  team_b: "FaZe",
  best_of: 3,
  start_time_utc: null,
  lock_override: null,
  is_locked: 0,
};

const MECZ_ZE_STARTEM = {
  ...MECZ_BEZ_STARTU,
  start_time_utc: new Date("2027-01-15T19:30:00Z"),
};

function przyciski(zmiana) {
  return (zmiana.components || []).map((rzad) =>
    rzad.components.map((p) => ({
      customId: p.data.custom_id,
      label: p.data.label,
    })),
  );
}

test("panel blokady wystawia przycisk godziny startu", async () => {
  const { zmiany } = await narysujPanel(MECZ_BEZ_STARTU);

  assert.equal(zmiany.length, 1, "panel sie nie narysowal");

  const wszystkie = przyciski(zmiany[0]).flat();
  const startowy = wszystkie.find((p) =>
    String(p.customId).startsWith("match_admin_start_open:"),
  );

  assert.ok(startowy, "nie ma przycisku do ustawienia godziny startu");
  assert.equal(startowy.customId, `match_admin_start_open:${MATCH_ID}`);
});

test("identyfikator niesie numer meczu, bo uchwyt czyta go z customId", async () => {
  // Panel blokady nie zapisuje kontekstu admina (matchAdminState), wiec numer
  // meczu musi jechac w samym identyfikatorze.
  const { zmiany } = await narysujPanel(MECZ_BEZ_STARTU);
  const startowy = przyciski(zmiany[0])
    .flat()
    .find((p) => String(p.customId).startsWith("match_admin_start_open:"));

  const zIdentyfikatora = Number(String(startowy.customId).split(":")[1]);
  assert.equal(zIdentyfikatora, MATCH_ID);

  const kod = zrodlo("handlers", "matches", "matchLockSelect.js");
  assert.ok(
    !/match_admin_start_open:"\s*\+|match_admin_start_open:`\s*$/.test(kod),
    "identyfikator sklejany dziwnie - sprawdz, czy numer meczu w ogole doklejono",
  );
});

test("przycisk ma wlasny rzad, a nie dolacza do trybow blokady", async () => {
  const { zmiany } = await narysujPanel(MECZ_BEZ_STARTU);
  const rzedy = przyciski(zmiany[0]);

  assert.equal(rzedy.length, 2, "spodziewam sie dwoch rzedow przyciskow");

  const rzadBlokady = rzedy[0].map((p) => p.customId);
  assert.ok(
    rzadBlokady.every((id) => id.startsWith("match_lock_set:")),
    "do rzedu trybow blokady wpadlo cos innego - czytaloby sie jak czwarty tryb",
  );

  assert.equal(rzedy[1].length, 1);
  assert.ok(rzedy[1][0].customId.startsWith("match_admin_start_open:"));
});

test("etykieta mowi, czy start dopiero powstanie, czy sie zmienia", async () => {
  const bez = await narysujPanel(MECZ_BEZ_STARTU);
  const ze = await narysujPanel(MECZ_ZE_STARTEM);

  const etykieta = (w) =>
    przyciski(w.zmiany[0])
      .flat()
      .find((p) => String(p.customId).startsWith("match_admin_start_open:"))
      .label;

  assert.equal(etykieta(bez), "Ustaw start");
  assert.equal(etykieta(ze), "Zmień start");
});

test("brak godziny startu jest nazwany wprost, bo AUTO nie ma z czego liczyc", async () => {
  const bez = await narysujPanel(MECZ_BEZ_STARTU);
  const ze = await narysujPanel(MECZ_ZE_STARTEM);

  const opis = (w) => w.zmiany[0].embeds[0].data.description;

  assert.match(opis(bez), /\*\*nie ma godziny startu\*\*/);
  assert.match(opis(bez), /AUTO/);
  assert.doesNotMatch(
    opis(ze),
    /\*\*nie ma godziny startu\*\*/,
    "ostrzezenie wisi takze przy meczu, ktory godzine ma",
  );
});

test("panel nadal pokazuje godzine startu w polu embeda", async () => {
  const ze = await narysujPanel(MECZ_ZE_STARTEM);
  const pola = ze.zmiany[0].embeds[0].data.fields || [];
  const start = pola.find((p) => p.name.includes("Start") && !p.name.includes("Start meczu"));

  assert.ok(start, "zniklo pole z godzina startu");
  assert.notEqual(start.value, "brak");
});

test("identyfikator przycisku dojezdza do uchwytu okna", () => {
  assert.equal(
    uchwytPrzycisku(`match_admin_start_open:${MATCH_ID}`),
    "matchAdminStartOpen",
    "router nie trafi w matchAdminStartOpen - sprawdz kolejnosc kluczy w buttonMap",
  );
});

test("okno, ktore uchwyt wystawia, ma trase do zapisu", () => {
  const kod = zrodlo("handlers", "matches", "matchAdminStartOpen.js");
  const m = kod.match(/setCustomId\("([^"]+)"\)\s*\n\s*\.setTitle/);

  assert.ok(m, "nie udalo sie odczytac identyfikatora okna");
  assert.equal(modalMap[m[1]], "matchAdminStartSubmit");
});

test("uchwyt nie odklada odpowiedzi - inaczej Discord odrzuci okno", () => {
  const kod = zrodlo("handlers", "matches", "matchAdminStartOpen.js");

  assert.ok(
    !/deferReply|deferUpdate/.test(kod),
    "doszlo odlozenie odpowiedzi - po nim showModal juz nie przejdzie",
  );
  assert.ok(
    /showModal/.test(kod),
    "uchwyt przestal wystawiac okno",
  );
});

test("przycisk nie idzie przez panelSelectAction, ktory zawsze odklada", () => {
  const panel = zrodlo("handlers", "admin", "panelSelectAction.js");

  assert.ok(
    !panel.includes("match_admin_start_open"),
    "identyfikator trafil do panelu - stamtad okno nie ma prawa sie otworzyc",
  );
  assert.ok(
    /deferReply/.test(panel),
    "panel przestal odkladac odpowiedz - zalozenie tego testu wymaga przegladu",
  );
});

test("panel blokady nadal pilnuje uprawnien", async () => {
  const oryginalny = db.getPoolForGuild;
  db.getPoolForGuild = () => utworzPule(MECZ_BEZ_STARTU);

  try {
    const { interakcja, zmiany, odpowiedzi } = utworzInterakcje();
    interakcja.memberPermissions = { has: () => false };

    await matchLockSelect(interakcja);

    assert.equal(zmiany.length, 0, "panel narysowal sie bez uprawnien");
    assert.equal(odpowiedzi.length, 1, "brak odmowy dla osoby bez uprawnien");
  } finally {
    db.getPoolForGuild = oryginalny;
  }
});

test("rzedy i przyciski mieszcza sie w granicach Discorda", async () => {
  const { zmiany } = await narysujPanel(MECZ_BEZ_STARTU);
  const rzedy = przyciski(zmiany[0]);

  assert.ok(rzedy.length <= 5, "Discord przyjmuje najwyzej 5 rzedow");
  for (const rzad of rzedy) {
    assert.ok(rzad.length <= 5, "Discord przyjmuje najwyzej 5 przyciskow w rzedzie");
  }
});

test("URUCHOMIONY uchwyt wystawia okno, nie odpowiedz tekstowa", async () => {
  const { okna, odpowiedzi } = await otworzOkno(
    `match_admin_start_open:${MATCH_ID}`,
    MECZ_ZE_STARTEM,
  );

  assert.equal(odpowiedzi.length, 0, "uchwyt odpowiedzial zamiast otworzyc okno");
  assert.equal(okna.length, 1, "okno sie nie otworzylo");
  assert.equal(okna[0].data.custom_id, "match_admin_start_submit");
  assert.equal(modalMap[okna[0].data.custom_id], "matchAdminStartSubmit");
});

test("okno przychodzi z wpisana obecna godzina, zeby nie wklepywac jej od nowa", async () => {
  const { okna } = await otworzOkno(
    `match_admin_start_open:${MATCH_ID}`,
    MECZ_ZE_STARTEM,
  );

  const pole = okna[0].components[0].components[0].data;

  assert.equal(pole.custom_id, "start_time");
  assert.ok(pole.value, "pole jest puste mimo ustawionej godziny");
  assert.match(pole.value, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

test("mecz bez godziny daje puste pole, a nie zero ani 'null'", async () => {
  const { okna } = await otworzOkno(
    `match_admin_start_open:${MATCH_ID}`,
    MECZ_BEZ_STARTU,
  );

  const pole = okna[0].components[0].components[0].data;
  assert.ok(
    pole.value === undefined || pole.value === "",
    "w pustym polu siedzi " + JSON.stringify(pole.value),
  );
});

test("uchwyt zapisuje mecz z customId, zeby zapis trafil we wlasciwy", async () => {
  // matchAdminStartSubmit czyta matchId wylacznie z matchAdminState, wiec bez
  // tego zapisu zapisalby godzine do meczu wybranego kiedy indziej.
  adminState.clear(GUILD_ID, "7");

  await otworzOkno(`match_admin_start_open:${MATCH_ID}`, MECZ_ZE_STARTEM);

  const ctx = adminState.get(GUILD_ID, "7");
  assert.equal(Number(ctx?.matchId), MATCH_ID);
  assert.equal(ctx.teamA, MECZ_ZE_STARTEM.team_a);
  assert.equal(ctx.teamB, MECZ_ZE_STARTEM.team_b);

  adminState.clear(GUILD_ID, "7");
});

test("podrobiony numer meczu nie otwiera okna", async () => {
  const { okna, odpowiedzi } = await otworzOkno(
    "match_admin_start_open:abc",
    MECZ_ZE_STARTEM,
  );

  assert.equal(okna.length, 0, "okno otworzylo sie dla bzdurnego numeru");
  assert.equal(odpowiedzi.length, 1);
  assert.match(odpowiedzi[0].content, /matchId/i);
});

test("mecz z innego serwera nie otwiera okna", async () => {
  const { okna, odpowiedzi } = await otworzOkno(
    `match_admin_start_open:${MATCH_ID}`,
    null,
  );

  assert.equal(okna.length, 0, "okno otworzylo sie dla cudzego meczu");
  assert.equal(odpowiedzi.length, 1);
  assert.match(odpowiedzi[0].content, /Nie znaleziono/);
});

test("osoba bez uprawnien nie otworzy okna", async () => {
  const { okna, odpowiedzi } = await otworzOkno(
    `match_admin_start_open:${MATCH_ID}`,
    MECZ_ZE_STARTEM,
    { uprawniony: false },
  );

  assert.equal(okna.length, 0, "okno otworzylo sie bez uprawnien");
  assert.equal(odpowiedzi.length, 1);
});

test("klucz godziny startu zniknal ze spisu funkcji bez przycisku", () => {
  const kod = zrodlo("test", "routingTableReachability.test.js");
  const spis = kod.slice(
    kod.indexOf("const DOORLESS_KEYS"),
    kod.indexOf("function collectFiles"),
  );

  assert.ok(
    !spis.includes("match_admin_start_open"),
    "klucz ma juz drzwi, a wciaz stoi w DOORLESS_KEYS",
  );
});
