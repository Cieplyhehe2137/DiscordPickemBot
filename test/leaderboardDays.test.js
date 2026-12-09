// Ranking turnieju dzien po dniu.
//
// SKAD SIE TO WZIELO. Zglosil to gracz: suma punktow mowi, kto wygral, ale
// nie mowi, jak sie to robilo. Pomiary na produkcji 2026-12-09 pokazaly, ze
// da sie to odtworzyc WSTECZ, bez nowej tabeli i bez zadania w tle - punkty
// wisza przy meczach, a mecze maja godzine startu.
//
// NAJWAZNIEJSZY TEST W TYM PLIKU to "ostatni dzien zgadza sie z suma
// wszystkich zrodel". Widok ma wbudowane sprawdzenie: ostatni dzien MUSI
// dac te sama tabele, ktora gracze widza dzis. Zmierzone na produkcji -
// Singapur 10 052 pkt z meczow + 2 734 z faz = 12 786, czyli co do punktu
// suma z tabeli `leaderboard`; ESL 1 121 + 310 + 45 = 1 476, tez co do
// punktu. Jesli ten test padnie, widok klamie o czyims miejscu.
//
// DLA KTORYCH TURNIEJOW TO NIE DZIALA i dlaczego to nie jest usterka:
// Cologne, Krakow i Budapest byly IMPORTOWANE i maja start_time_utc puste
// we wszystkich meczach. Nie ma do czego przypiac dnia - tej informacji
// nigdy nie bylo. Widok oddaje wtedy dostepne: false, a strona nie pokazuje
// przelacznika.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../server/lib/leaderboardDays.js";
const TRASY = "../server/routes/events.js";

/* ============================================================
   SKLADANIE DNI (bez bazy)
   ============================================================ */

// Trzy dni Swissa, etap konczy sie trzeciego dnia.
function daneTestowe() {
  return {
    meczeDni: [
      { dzien: "2026-11-24", faza: "swiss_stage1", meczow: 2 },
      { dzien: "2026-11-25", faza: "swiss_stage1", meczow: 3 },
      { dzien: "2026-11-26", faza: "swiss_stage1", meczow: 1 },
    ],

    punktyMeczowe: [
      { user_id: "a", dzien: "2026-11-24", punkty: 10, trafione: 3 },
      { user_id: "b", dzien: "2026-11-24", punkty: 4, trafione: 1 },
      { user_id: "a", dzien: "2026-11-25", punkty: 2, trafione: 1 },
      { user_id: "b", dzien: "2026-11-25", punkty: 12, trafione: 4 },
      { user_id: "c", dzien: "2026-11-26", punkty: 5, trafione: 2 },
    ],

    punktySwiss: [{ user_id: "b", etap: "stage1", punkty: 6 }],

    punktyFaz: [],

    nazwy: [
      { user_id: "a", nazwa: "Ala" },
      { user_id: "b", nazwa: "Bartek" },
    ],
  };
}

test("dni biora sie z meczow i stoja po kolei", async () => {
  const { buildDays } = await import(MODUL);

  const wynik = buildDays(daneTestowe());

  assert.equal(wynik.dostepne, true);
  assert.deepEqual(
    wynik.dni.map((d) => d.dzien),
    ["2026-11-24", "2026-11-25", "2026-11-26"],
  );
});

test("punkty narastaja, a nie liczą się od nowa każdego dnia", async () => {
  const { buildDays } = await import(MODUL);

  const { tabele } = buildDays(daneTestowe());

  const pierwszy = tabele.get("2026-11-24");
  const drugi = tabele.get("2026-11-25");

  assert.equal(pierwszy.find((w) => w.user_id === "a").total_points, 10);

  // Dzien drugi to dzien pierwszy PLUS przyrost: 10 + 2, a nie samo 2.
  assert.equal(drugi.find((w) => w.user_id === "a").total_points, 12);
});

test("punkty za etap Swissa ladują w dniu, w ktorym etap sie skonczyl", async () => {
  const { buildDays } = await import(MODUL);

  const { tabele } = buildDays(daneTestowe());

  // Etap konczy sie 26.11, wiec 6 pkt gracza "b" nie moze pojawic sie
  // wczesniej - inaczej tabela z 24.11 pokazywalaby punkty za cos, czego
  // wtedy jeszcze nie bylo wiadomo.
  assert.equal(
    tabele.get("2026-11-24").find((w) => w.user_id === "b").total_points,
    4,
  );

  assert.equal(
    tabele.get("2026-11-25").find((w) => w.user_id === "b").total_points,
    16,
  );

  assert.equal(
    tabele.get("2026-11-26").find((w) => w.user_id === "b").total_points,
    22,
  );
});

test("MVP laduje w ostatnim dniu turnieju", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  dane.punktyFaz = [{ user_id: "a", zrodlo: "mvp", punkty: 5 }];

  const { tabele, pktBezDaty } = buildDays(dane);

  assert.equal(
    tabele.get("2026-11-25").find((w) => w.user_id === "a").total_points,
    12,
  );

  assert.equal(
    tabele.get("2026-11-26").find((w) => w.user_id === "a").total_points,
    17,
  );

  // MVP oglasza sie po finale, wiec jego dzien to REGULA, a nie brak danych.
  assert.equal(pktBezDaty, 0);
});

test("OSTATNI DZIEN ZGADZA SIE Z SUMA WSZYSTKICH ZRODEL", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  dane.punktyFaz = [
    { user_id: "a", zrodlo: "mvp", punkty: 5 },
    { user_id: "c", zrodlo: "playoffs", punkty: 7 },
  ];

  const { dni, tabele } = buildDays(dane);

  const zZrodel =
    dane.punktyMeczowe.reduce((s, r) => s + r.punkty, 0) +
    dane.punktySwiss.reduce((s, r) => s + r.punkty, 0) +
    dane.punktyFaz.reduce((s, r) => s + r.punkty, 0);

  const ostatni = tabele.get(dni[dni.length - 1].dzien);
  const zWidoku = ostatni.reduce((s, w) => s + w.total_points, 0);

  assert.equal(
    zWidoku,
    zZrodel,
    "ostatni dzien musi dac te sama sume co tabela leaderboard",
  );
});

test("punkty fazy bez ani jednego meczu z godzina ladują w ostatnim dniu", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  // Playoffy bez meczow w `matches` - nie ma dnia, ktory mozna by wskazac.
  // Zgubienie tych punktow byloby gorsze niz przesuniecie ich na koniec:
  // ostatni dzien przestalby zgadzac sie z klasyfikacja i widok wygladalby
  // na zepsuty. Dlatego ladują na koncu, ale zglaszamy to osobno.
  dane.punktyFaz = [{ user_id: "a", zrodlo: "playoffs", punkty: 9 }];

  const { dni, tabele, pktBezDaty } = buildDays(dane);

  assert.equal(pktBezDaty, 9);

  const ostatni = tabele.get(dni[dni.length - 1].dzien);

  assert.equal(ostatni.find((w) => w.user_id === "a").total_points, 21);
});

test("dni, ktore sie jeszcze nie odbyly, wypadaja z konca", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  // Playoffy wpisane z gory, tak jak w trwajacym Singapurze: mecze stoja
  // w bazie z godzina od razu po dodaniu turnieju.
  dane.meczeDni.push(
    { dzien: "2026-12-10", faza: "playoffs", meczow: 2 },
    { dzien: "2026-12-11", faza: "playoffs", meczow: 2 },
  );

  const { dni, tabele } = buildDays(dane);

  assert.deepEqual(
    dni.map((d) => d.dzien),
    ["2026-11-24", "2026-11-25", "2026-11-26"],
    "dzien bez ani jednego punktu na koncu listy to dzien, ktory bedzie",
  );

  assert.equal(tabele.has("2026-12-10"), false);
});

test("dzien bez punktow W SRODKU turnieju zostaje", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  // Przerwa miedzy etapami: mecze sa, wynikow nie ma. To prawdziwy dzien
  // turnieju i gracz ma prawo zobaczyc, ze wtedy nic sie nie zmienilo.
  dane.meczeDni.splice(2, 0, {
    dzien: "2026-11-25b",
    faza: "swiss_stage1",
    meczow: 0,
  });

  const { dni } = buildDays(dane);

  assert.ok(
    dni.some((d) => d.dzien === "2026-11-25b"),
    "dzien w srodku nie moze zniknac tylko dlatego, ze nic nie dal",
  );
});

test("turniej importowany, bez godzin meczow, nie ma dni", async () => {
  const { buildDays } = await import(MODUL);

  // Tak wyglada Cologne i Krakow: punkty sa, godzin nie ma. Zapytanie
  // filtruje start_time_utc IS NOT NULL, wiec wierszy dni po prostu nie ma.
  const wynik = buildDays({
    meczeDni: [],
    punktyMeczowe: [],
    punktySwiss: [{ user_id: "a", etap: "stage1", punkty: 40 }],
  });

  assert.equal(wynik.dostepne, false);
  assert.equal(wynik.powod, "BRAK_CZASOW");
  assert.deepEqual(wynik.dni, []);
});

test("turniej z meczami, ale bez rozliczonych punktow, tez nie ma dni", async () => {
  const { buildDays } = await import(MODUL);

  const wynik = buildDays({
    meczeDni: [{ dzien: "2026-12-20", faza: "swiss_stage1", meczow: 8 }],
    punktyMeczowe: [],
  });

  assert.equal(wynik.dostepne, false);
  assert.equal(wynik.powod, "BRAK_PUNKTOW");
});

test("kto nie ma ani punktu, tego w tabeli dnia nie ma", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  dane.nazwy.push({ user_id: "z", nazwa: "Zenek" });

  const { tabele } = buildDays(dane);

  // Gracz "c" punktuje dopiero trzeciego dnia.
  assert.equal(tabele.get("2026-11-24").some((w) => w.user_id === "c"), false);
  assert.equal(tabele.get("2026-11-26").some((w) => w.user_id === "c"), true);

  // "z" ma nazwe, ale nigdy ani punktu - nie pojawia sie w zadnym dniu.
  for (const tabela of tabele.values()) {
    assert.equal(tabela.some((w) => w.user_id === "z"), false);
  }
});

test("ruch wzgledem poprzedniego dnia: null, zero i liczba to trzy rozne rzeczy", async () => {
  const { buildDays } = await import(MODUL);

  const { tabele } = buildDays(daneTestowe());

  // Pierwszy dzien: nie bylo "wczoraj", wiec nie ma ruchu.
  for (const wiersz of tabele.get("2026-11-24")) {
    assert.equal(wiersz.zmiana, null, "pierwszy dzien nie ma z czym porownac");
  }

  // Drugi dzien: "b" przeskakuje "a" (16 kontra 12), wiec +1 i -1.
  const drugi = tabele.get("2026-11-25");

  assert.equal(drugi.find((w) => w.user_id === "b").rank, 1);
  assert.equal(drugi.find((w) => w.user_id === "b").zmiana, 1);
  assert.equal(drugi.find((w) => w.user_id === "a").zmiana, -1);

  // Trzeci dzien: "c" wchodzi do tabeli pierwszy raz - null, nie zero.
  // Zero znaczy "bez zmian", a to nieprawda o kims, kogo wczoraj nie bylo.
  assert.equal(
    tabele.get("2026-11-26").find((w) => w.user_id === "c").zmiana,
    null,
  );
});

test("remis rozstrzyga sie powtarzalnie, a nie kolejnoscia z bazy", async () => {
  const { buildDays } = await import(MODUL);

  const wspolne = {
    meczeDni: [{ dzien: "2026-11-24", faza: "swiss_stage1", meczow: 2 }],
    punktySwiss: [],
    punktyFaz: [],
    nazwy: [],
  };

  const jedno = buildDays({
    ...wspolne,
    punktyMeczowe: [
      { user_id: "aaa", dzien: "2026-11-24", punkty: 5, trafione: 1 },
      { user_id: "bbb", dzien: "2026-11-24", punkty: 5, trafione: 2 },
    ],
  });

  const drugie = buildDays({
    ...wspolne,
    punktyMeczowe: [
      { user_id: "bbb", dzien: "2026-11-24", punkty: 5, trafione: 2 },
      { user_id: "aaa", dzien: "2026-11-24", punkty: 5, trafione: 1 },
    ],
  });

  // Przy rownych punktach wyzej stoi ten, kto trafil wiecej zwyciezcow -
  // ta sama regula, co w biezacym rankingu. Kolejnosc wierszy z bazy nie
  // moze na to wplywac, bo baza nie obiecuje zadnej.
  for (const wynik of [jedno, drugie]) {
    assert.deepEqual(
      wynik.tabele.get("2026-11-24").map((w) => w.user_id),
      ["bbb", "aaa"],
    );
  }
});

test("nazwa gracza bez wiersza w nazwach wraca jako jego id", async () => {
  const { buildDays } = await import(MODUL);

  const { tabele } = buildDays(daneTestowe());

  // "c" typowal tylko mecze, a nazwy biora sie z tabel FAZOWYCH - taki
  // gracz nie ma tam wiersza. Id jest jedyna prawda, jaka o nim mamy.
  assert.equal(
    tabele.get("2026-11-26").find((w) => w.user_id === "c").displayname,
    "c",
  );

  assert.equal(
    tabele.get("2026-11-24").find((w) => w.user_id === "a").displayname,
    "Ala",
  );
});

test("etap Swissa bez ani jednego meczu z godzina tez laduje na koncu", async () => {
  const { buildDays } = await import(MODUL);

  const dane = daneTestowe();

  // Etap, ktorego meczow nie ma w `matches` - w tej bazie zdarza sie to
  // w turniejach importowanych. Punkty NIE MOGA zniknac: ostatni dzien
  // przestalby sie wtedy zgadzac z klasyfikacja i widok wygladalby na
  // zepsuty, zamiast powiedziec wprost, ze tych punktow nie dalo sie
  // umiescic w czasie.
  dane.punktySwiss = [
    { user_id: "a", etap: "stage1", punkty: 6 },
    { user_id: "a", etap: "stage9", punkty: 11 },
  ];

  const { dni, tabele, pktBezDaty } = buildDays(dane);

  assert.equal(pktBezDaty, 11, "punkty etapu bez dnia musza byc zgloszone");

  const ostatni = tabele.get(dni[dni.length - 1].dzien);

  // 10 + 2 z meczow, 6 za etap z dniem, 11 za etap bez dnia.
  assert.equal(ostatni.find((w) => w.user_id === "a").total_points, 29);
});

test("gracz z zerem punktow nie wchodzi do tabeli, nawet z trafieniem", async () => {
  const { buildDays } = await import(MODUL);

  // Wiersz z trafieniem i zerem punktow nie powstaje z dzisiejszej
  // punktacji - trafiony zwyciezca zawsze daje co najmniej stawke za
  // zwyciezce. Ten test pilnuje jednak SAMEJ REGULY: w tabeli dnia stoja
  // ci, ktorzy maja punkty. Gdyby kiedys pojawilo sie zrodlo punktujace
  // zerem, dwustu graczy po zero punktow zalalo by czolowke pierwszego dnia.
  const { tabele } = buildDays({
    meczeDni: [{ dzien: "2026-11-24", faza: "swiss_stage1", meczow: 2 }],
    punktyMeczowe: [
      { user_id: "a", dzien: "2026-11-24", punkty: 7, trafione: 2 },
      { user_id: "zero", dzien: "2026-11-24", punkty: 0, trafione: 1 },
    ],
  });

  assert.deepEqual(
    tabele.get("2026-11-24").map((w) => w.user_id),
    ["a"],
  );
});

test("sumy przychodzace z bazy jako napisy licza sie jak liczby", async () => {
  const { buildDays } = await import(MODUL);

  // SUM() w MySQL wraca jako DECIMAL, a sterownik oddaje DECIMAL napisem.
  // Bez konwersji "10" + "2" dalo by "102" i gracz skonczylby dzien
  // z dziesieciokrotnoscia swoich punktow.
  const { tabele } = buildDays({
    meczeDni: [
      { dzien: "2026-11-24", faza: "swiss_stage1", meczow: "2" },
      { dzien: "2026-11-25", faza: "swiss_stage1", meczow: "1" },
    ],
    punktyMeczowe: [
      { user_id: "a", dzien: "2026-11-24", punkty: "10", trafione: "3" },
      { user_id: "a", dzien: "2026-11-25", punkty: "2", trafione: "1" },
    ],
  });

  assert.equal(
    tabele.get("2026-11-25").find((w) => w.user_id === "a").total_points,
    12,
  );
});

/* ============================================================
   TRASY
   ============================================================ */

function fakeApp() {
  const trasy = new Map();
  const nic = () => {};

  return {
    trasy,
    get(sciezka, handler) {
      trasy.set(`GET ${sciezka}`, handler);
    },
    post: nic,
    put: nic,
    patch: nic,
    delete: nic,
    use: nic,
  };
}

// Atrapa puli liczaca FALE. Fala to zestaw zapytan wystrzelonych, zanim
// ktorekolwiek z nich zdazylo wrocic - tak samo jak w leaderboardRoute.
function fakePool(odpowiedz) {
  const wywolania = [];

  let falaNr = 0;
  let wLocie = 0;

  return {
    wywolania,

    get fal() {
      return falaNr;
    },

    query(sql) {
      if (wLocie === 0) falaNr += 1;

      wLocie += 1;

      wywolania.push({ sql: String(sql), fala: falaNr });

      return new Promise((resolve) => {
        setTimeout(() => {
          wLocie -= 1;
          resolve([odpowiedz(String(sql)) ?? [], []]);
        }, 0);
      });
    },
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

const nic = () => {};
const nicAsync = async () => {};

async function zarejestruj(pool) {
  const { registerEventRoutes } = await import(TRASY);

  const app = fakeApp();

  registerEventRoutes(app, {
    pool,
    countParticipants: nicAsync,
    VALID_PHASES: [],
    assertPredictionsAllowed: async () => ({ allowed: true }),
    emitDashboardRefresh: nic,
    findPanelForDeadline: nicAsync,
    findPanelForMatchDeadline: nicAsync,
    getEventPickemConfig: nicAsync,
    getOpenEventId: nicAsync,
    guildIdFromEventSlug: nicAsync,
    guildRegistry: {},
    hasAdminPermission: () => true,
    io: { emit: nic },
    normalizePhase: (p) => p,
    parseDeadlineInput: nic,
    checkPickemGate: async () => ({ allowed: true }),
    registerGuildRoutes: nic,
    requireGuildAdmin: () => nic,
    buildMatchesWithPickSql: () => "",
    scoring: {},
    resolveMatchPredictionState: nic,
    teamsStore: {},
  });

  return app;
}

// Rozpoznawanie zapytan po tresci. Kazde z nich zawiera "FROM events"
// w podzapytaniu po slugu, wiec rozpoznajemy je po tym, co jest w nich
// WYLACZNE - ta pulapka stoi opisana w leaderboardRoute.test.js.
//
// DRUGA PULAPKA, w ktora ten test juz wpadl: zapytanie o NAZWY to UNION po
// osmiu tabelach faz, wiec zawiera takze "FROM swiss_scores" i
// "playoffs_scores". Rozpoznawane po nich, oddawalo puste nazwy i tabela
// dnia pokazywala id graczy zamiast nickow - przy przechodzacym tescie,
// bo id tez jest poprawna nazwa zapasowa. Dlatego nazwy ida PIERWSZE:
// kolejnosc tych warunkow jest tu zachowaniem, nie stylem.
function odpowiedzNaZapytanie(sql, { turniejIstnieje = true } = {}) {
  if (/^\s*SELECT id FROM events/.test(sql)) {
    return turniejIstnieje ? [{ id: 102 }] : [];
  }

  if (sql.includes("MAX(zrodla.nazwa)")) return [{ user_id: "a", nazwa: "Ala" }];

  if (sql.includes("FROM match_points mp")) {
    return [
      { user_id: "a", dzien: "2026-11-24", punkty: 10, trafione: 3 },
      { user_id: "b", dzien: "2026-11-25", punkty: 4, trafione: 1 },
    ];
  }

  if (sql.includes("LOWER(phase) AS faza")) {
    return [
      { dzien: "2026-11-24", faza: "swiss_stage1", meczow: 2 },
      { dzien: "2026-11-25", faza: "swiss_stage1", meczow: 3 },
    ];
  }

  if (sql.includes("FROM swiss_scores")) return [];
  if (sql.includes("'playoffs' AS zrodlo")) return [];

  return [];
}

test("obie trasy dni sa zarejestrowane", async () => {
  const app = await zarejestruj(fakePool(() => []));

  assert.ok(
    app.trasy.get("GET /api/events/:slug/leaderboard/days"),
    "brak trasy ze spisem dni",
  );

  assert.ok(
    app.trasy.get("GET /api/events/:slug/leaderboard/days/:dzien"),
    "brak trasy z tabela jednego dnia",
  );
});

test("spis dni idzie JEDNA fala zapytan", async () => {
  // Podroz do tej bazy kosztuje okolo 175 ms (zmierzone, zerowy rozrzut).
  // Szesc zapytan po kolei to byla by sekunda samego czekania, a zadne
  // z nich nie potrzebuje wyniku pozostalych.
  const pool = fakePool((sql) => odpowiedzNaZapytanie(sql));
  const app = await zarejestruj(pool);

  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days")(
    { params: { slug: "pgl" }, query: {} },
    res,
  );

  assert.equal(res.zapis.kod, 200);
  assert.equal(pool.fal, 1, "zapytania dni rozjechaly sie na kilka fal");
  assert.equal(res.zapis.tresc.dostepne, true);
  assert.deepEqual(
    res.zapis.tresc.dni.map((d) => d.dzien),
    ["2026-11-24", "2026-11-25"],
  );
});

test("nieznany turniej to 404, a nie puste dni", async () => {
  // Literowka w slugu i turniej importowany bez godzin to DWIE rozne
  // odpowiedzi. Bez odczytu turnieju obie wygladalyby jak "brak dni".
  const pool = fakePool((sql) =>
    odpowiedzNaZapytanie(sql, { turniejIstnieje: false }),
  );

  const app = await zarejestruj(pool);
  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days")(
    { params: { slug: "nie-ma" }, query: {} },
    res,
  );

  assert.equal(res.zapis.kod, 404);
  assert.equal(res.zapis.tresc.code, "server.eventNotFound");
});

test("turniej bez godzin meczow oddaje 200 i dostepne: false", async () => {
  // To nie jest blad - strona ma wtedy nie pokazywac przelacznika, a nie
  // pokazywac komunikatu o awarii.
  const pool = fakePool((sql) => {
    if (/^\s*SELECT id FROM events/.test(sql)) return [{ id: 37 }];

    return [];
  });

  const app = await zarejestruj(pool);
  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days")(
    { params: { slug: "iem-cologne-major-2026" }, query: {} },
    res,
  );

  assert.equal(res.zapis.kod, 200);
  assert.equal(res.zapis.tresc.dostepne, false);
  assert.equal(res.zapis.tresc.powod, "BRAK_CZASOW");
});

test("dzien w zlym formacie to 400", async () => {
  const pool = fakePool((sql) => odpowiedzNaZapytanie(sql));
  const app = await zarejestruj(pool);

  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days/:dzien")(
    { params: { slug: "pgl", dzien: "wczoraj" }, query: {} },
    res,
  );

  assert.equal(res.zapis.kod, 400);
  assert.equal(res.zapis.tresc.code, "server.leaderboardDayFormat");

  // Zly format nie dotyka bazy.
  assert.equal(pool.wywolania.length, 0);
});

test("dzien, ktorego turniej nie ma, to 404", async () => {
  const pool = fakePool((sql) => odpowiedzNaZapytanie(sql));
  const app = await zarejestruj(pool);

  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days/:dzien")(
    { params: { slug: "pgl", dzien: "2019-01-01" }, query: {} },
    res,
  );

  assert.equal(res.zapis.kod, 404);
  assert.equal(res.zapis.tresc.code, "server.leaderboardDayNotFound");
});

test("tabela dnia niesie numer dnia i cala liste", async () => {
  const pool = fakePool((sql) => odpowiedzNaZapytanie(sql));
  const app = await zarejestruj(pool);

  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days/:dzien")(
    { params: { slug: "pgl", dzien: "2026-11-25" }, query: {} },
    res,
  );

  const tresc = res.zapis.tresc;

  assert.equal(res.zapis.kod, 200);
  assert.equal(tresc.dzien, "2026-11-25");

  // Numer dnia idzie razem z tabela, zeby naglowek mogl napisac
  // "dzien 2 z 2" bez drugiego zadania o spis.
  assert.equal(tresc.numer, 2);
  assert.equal(tresc.dniRazem, 2);
  assert.equal(tresc.ostatni, true);
  assert.equal(tresc.meczow, 3);

  // CALA tabela, nie strona: front stronicuje ja u siebie.
  assert.equal(tresc.ranking.length, 2);
  assert.equal(tresc.ranking[0].rank, 1);
  assert.equal(tresc.ranking[0].displayname, "Ala");
});

test("trasa dnia oddaje CALA tabele, a nie pierwsza strone", async () => {
  // Front stronicuje dzien u siebie, bo ma cala liste. Gdyby trasa zaczela
  // ja ucinac, gracz z miejsca 51 zniknalby z historii turnieju - i to bez
  // zadnego bledu, bo tabela wygladalaby normalnie.
  const ilu = 60;

  const pool = fakePool((sql) => {
    if (/^\s*SELECT id FROM events/.test(sql)) return [{ id: 102 }];
    if (sql.includes("MAX(zrodla.nazwa)")) return [];

    if (sql.includes("FROM match_points mp")) {
      return Array.from({ length: ilu }, (_, i) => ({
        user_id: `gracz${String(i).padStart(3, "0")}`,
        dzien: "2026-11-24",
        punkty: ilu - i,
        trafione: 1,
      }));
    }

    if (sql.includes("LOWER(phase) AS faza")) {
      return [{ dzien: "2026-11-24", faza: "swiss_stage1", meczow: 8 }];
    }

    return [];
  });

  const app = await zarejestruj(pool);
  const res = fakeRes();

  await app.trasy.get("GET /api/events/:slug/leaderboard/days/:dzien")(
    { params: { slug: "pgl", dzien: "2026-11-24" }, query: {} },
    res,
  );

  assert.equal(res.zapis.tresc.ranking.length, ilu);
  assert.equal(res.zapis.tresc.ranking[ilu - 1].rank, ilu);
});

/* ============================================================
   SKAD BIERZE SIE DZIEN
   ============================================================ */

function kodBezKomentarzy(sciezka) {
  const fs = require("node:fs");

  return fs
    .readFileSync(sciezka, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

test("dzien punktu bierze sie z godziny MECZU, nie z czasu przeliczenia", () => {
  // CALA ta funkcja stoi na tym jednym wyborze, a testy na atrapie puli go
  // nie widza: atrapa oddaje gotowe wiersze niezaleznie od zapytania.
  //
  // match_points ma kolumne computed_at, ktora wyglada na idealna i jest
  // pulapka: to czas OSTATNIEGO przeliczenia punktow. Po wpisaniu wyniku
  // dowolnego meczu przesuwa sie calej tabeli naraz, wiec historia dni
  // splaszczylaby sie do jednego dnia - tego, w ktorym ktos ostatni raz
  // kliknal "Przelicz punkty".
  const path = require("node:path");

  const kod = kodBezKomentarzy(
    path.join(__dirname, "..", "server", "lib", "leaderboardDays.js"),
  );

  assert.match(
    kod,
    /DATE_FORMAT\(m\.start_time_utc, '%Y-%m-%d'\) AS dzien/,
    "dzien punktu przestal brac sie z godziny meczu",
  );

  assert.doesNotMatch(
    kod,
    /computed_at/,
    "dzien punktu liczy sie z czasu przeliczenia, nie z godziny meczu",
  );

  // DATE_FORMAT, a nie DATE: sterownik oddaje DATE jako obiekt Date
  // w czasie lokalnym procesu, wiec dzien potrafi przeskoczyc o jeden.
  // Ten blad trafil sie w tej samej pracy przy pierwszym pomiarze.
  assert.doesNotMatch(
    kod,
    /DATE\(m?\.?start_time_utc\)/,
    "DATE() zamiast DATE_FORMAT() przesuwa dzien o strefe czasowa",
  );
});

/* ============================================================
   JEDNO ZRODLO NAZW
   ============================================================ */

test("nazwy graczy maja JEDNO zapytanie, wspolne z biezacym rankingiem", async () => {
  // Zapytanie o nazwy stalo wklejone w leaderboardData.js. Druga kopia
  // tego UNION-a znaczylaby te sama osobe pod dwiema nazwami, zaleznie od
  // tego, ktora kopia dostala nowsza galaz - w tym projekcie dokladnie tak
  // rozjechaly sie kiedys stawki punktowe (patrz naglowek rules/scoring.js).
  const fs = require("node:fs");
  const path = require("node:path");

  const dane = fs.readFileSync(
    path.join(__dirname, "..", "server", "lib", "leaderboardData.js"),
    "utf8",
  );

  assert.match(
    dane,
    /from "\.\/participantNames\.js"/,
    "leaderboardData przestal brac nazwy ze wspolnego modulu",
  );

  assert.doesNotMatch(
    dane,
    /MAX\((zrodla\.)?nazwa\)/,
    "leaderboardData znowu ma wlasna kopie zapytania o nazwy",
  );

  const dni = fs.readFileSync(
    path.join(__dirname, "..", "server", "lib", "leaderboardDays.js"),
    "utf8",
  );

  assert.doesNotMatch(
    dni,
    /MAX\((zrodla\.)?nazwa\)/,
    "leaderboardDays ma wlasna kopie zapytania o nazwy",
  );
});

test("nazwy siegaja po profil ze strony, nie tylko po tabele faz", async () => {
  // ESL Pro League S24, miejsce 3: Sikor96 typowal WYLACZNIE mecze.
  // match_points i match_predictions nie maja kolumny z nazwa, wiec jego
  // nick lezy tylko w user_profiles. Bez tego zlaczenia biezacy ranking
  // pokazywal "Sikor96", a ranking dnia "529315982007861258" - ta sama
  // osoba pod dwiema nazwami, w dwoch tabelach obok siebie.
  const { NAZWY_SQL } = await import("../server/lib/participantNames.js");

  assert.match(
    NAZWY_SQL,
    /LEFT JOIN user_profiles/,
    "nazwy przestaly siegac po profil ze strony",
  );

  assert.match(
    NAZWY_SQL,
    /FROM match_points/,
    "typujacy wylacznie mecze wypadl z zapytania o nazwy",
  );

  // Kolejnosc zapasow musi byc TA SAMA, co w glownym zapytaniu rankingu
  // (leaderboardData.js: row.profile_name || nazwa z faz || id). Odwrocenie
  // jej nie wywala niczego - po prostu dwie tabele zaczynaja pokazywac
  // rozne nazwy tej samej osoby, czyli dokladnie to, czemu ten wspolny
  // modul ma zapobiegac.
  assert.match(
    NAZWY_SQL,
    /COALESCE\(\s*MAX\(profil\.displayname\),\s*MAX\(profil\.username\),\s*MAX\(zrodla\.nazwa\)\s*\)/,
    "zmieniona kolejnosc zapasow nazwy",
  );
});

test("liczba znakow zapytania o nazwy zgadza sie z liczba galezi", async () => {
  // Dopisanie tabeli do listy zrodel bez poprawienia liczby znakow dalo by
  // ER_WRONG_ARGUMENTS dopiero przy zapytaniu - czyli na produkcji.
  const { NAZWY_SQL, nazwyParams } = await import(
    "../server/lib/participantNames.js"
  );

  const znakow = (NAZWY_SQL.match(/\?/g) ?? []).length;

  assert.equal(nazwyParams("slug").length, znakow);
  assert.ok(znakow > 0, "zapytanie o nazwy przestalo brac slug");
});
