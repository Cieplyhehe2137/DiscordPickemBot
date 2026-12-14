// Co rozstrzyga remis na szczycie tabeli (server/lib/tieBreak.js)
// i co o tym czyta gracz (web/src/lib/tieBreakNote.js).
//
// SKAD SIE TO WZIELO. Zmierzone na produkcji: w IEM Krakow 2026 miejsce
// pierwsze i drugie maja PO 156 PUNKTOW, a rozdzielil je cichy szczebel
// w sortowaniu serwera (trafieni zwyciezcy, 34 do 32). Strona pokazywala
// 1 i 2 tak samo, jak gdyby dzielilo ich dwadziescia punktow. W PGL Major
// Singapore czolowka skonczyla turniej w odstepach jednego punktu.
//
// CZYM TO MOZE SIE ZEPSUC, a czego nie widac na ekranie:
//
//   zmiana drabiny dotyka STARYCH turniejow -> zarchiwizowany ranking
//       przestawia sie pod ludzmi, ktorzy widzieli go jako ostateczny,
//   skutecznosc porownywana zaokraglonym procentem -> szczebel milczy
//       tam, gdzie ma rozstrzygac (67,4% i 67,0% to dla niego to samo),
//   podpis przepisany do tabeli skutecznosci albo zarobionych -> mowi
//       "rowne punkty z sasiadem", a sasiad jest tam kims innym,
//   podpis na remisie zerowym -> w pierwszych godzinach turnieju cala
//       czolowka czyta "nic ich nie rozdziela", choc nikt nic nie ugral,
//   numer miejsca rosnacy WEWNATRZ remisu -> rozjezdza sie z miejscem
//       liczonym w SQL (profil gracza, kariera, wszech czasy,
//       podsumowanie serwera), bo tam remisu nie rozstrzyga drabina.
//
// Rowne punkty dostaja rowny numer (1, 2, 2, 4) wlasnie z tego powodu -
// cala rzecz opisuje naglowek server/lib/eventRankSql.js.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const MODUL = "../server/lib/tieBreak.js";
const PODPIS = "../web/src/lib/tieBreakNote.js";

const KORZEN = path.join(__dirname, "..");

/** Wiersz rankingu z samymi polami, ktorych dotyka drabina. */
function gracz(user_id, pola = {}) {
  return {
    user_id,
    total_points: 0,
    earned_hits: 0,
    exact_maps: 0,
    correct_winners: 0,
    correct_maps: 0,
    total_predictions: 0,
    ...pola,
  };
}

/** Tresc pliku bez komentarzy - naglowki cytuja stare wersje regul. */
function kodBezKomentarzy(...sciezka) {
  return fs
    .readFileSync(path.join(KORZEN, ...sciezka), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

/* ============================================================
   KOLEJNOSC: KTORY SZCZEBEL ROZSTRZYGA
   ============================================================ */

test("punkty rozstrzygaja przed wszystkim innym", async () => {
  const { rankPlayers } = await import(MODUL);

  const tabela = rankPlayers({
    players: [
      gracz("slabszy-ale-zarobiony", { total_points: 10, earned_hits: 50 }),
      gracz("lepszy", { total_points: 11, earned_hits: 0 }),
    ],
  });

  assert.deepEqual(
    tabela.map((w) => w.user_id),
    ["lepszy", "slabszy-ale-zarobiony"],
    "zarobione trafienia wyprzedzily punkty",
  );
});

test("przy rownych punktach rozstrzygaja ZAROBIONE trafienia", async () => {
  const { rankPlayers } = await import(MODUL);

  // Ten sam remis, ktory byl w Krakowie: rowne punkty, a trafienia
  // zarobione mowia, za co te punkty byly.
  const tabela = rankPlayers({
    players: [
      gracz("tlum", {
        total_points: 156,
        earned_hits: 18,
        exact_maps: 28,
        correct_winners: 32,
        total_predictions: 50,
      }),
      gracz("trudne", {
        total_points: 156,
        earned_hits: 20,
        exact_maps: 22,
        correct_winners: 34,
        total_predictions: 50,
      }),
    ],
  });

  // KOLEJNOSC rozstrzyga drabina, NUMER zostaje wspolny: rowne punkty
  // znacza rowne miejsce po obu stronach serwisu (lib/eventRankSql.js).
  assert.deepEqual(
    tabela.map((w) => w.user_id),
    ["trudne", "tlum"],
    "wyzej stoi ten, kto zarobil trafienia na trudniejszych meczach",
  );

  assert.deepEqual(
    tabela.map((w) => w.rank),
    [1, 1],
  );

  assert.equal(tabela[0].tie_break.step, "earned_hits");
  assert.equal(tabela[0].tie_break.value, 20);
  assert.equal(tabela[0].tie_break.rivalValue, 18);
});

test("exacty rozstrzygaja PO zarobionych, a nie przed", async () => {
  const { rankPlayers } = await import(MODUL);

  const tabela = rankPlayers({
    players: [
      gracz("duzo-exactow", { total_points: 50, earned_hits: 3, exact_maps: 30 }),
      gracz("duzo-zarobionych", { total_points: 50, earned_hits: 4, exact_maps: 0 }),
    ],
  });

  assert.equal(tabela[0].user_id, "duzo-zarobionych");
  assert.equal(tabela[0].tie_break.step, "earned_hits");

  // A gdy zarobione sa rowne - decyduja exacty.
  const drugi = rankPlayers({
    players: [
      gracz("bez-exactow", { total_points: 50, earned_hits: 4, exact_maps: 0 }),
      gracz("z-exactami", { total_points: 50, earned_hits: 4, exact_maps: 2 }),
    ],
  });

  assert.equal(drugi[0].user_id, "z-exactami");
  assert.equal(drugi[0].tie_break.step, "exact_maps");
});

test("skutecznosc jest OSTATNIM szczeblem i liczy sie ulamkiem", async () => {
  const { rankPlayers } = await import(MODUL);

  // 34/50 to 68%, 32/50 to 64% - ale oba zaokraglaja sie do rownych
  // dziesiatek dopiero przy innych liczbach. Tutaj wazne jest co innego:
  // wiersz NIE niesie gotowego `accuracy`, a szczebel i tak dziala.
  const tabela = rankPlayers({
    players: [
      gracz("mniej-celny", {
        total_points: 90,
        correct_winners: 32,
        total_predictions: 50,
      }),
      gracz("celny", {
        total_points: 90,
        correct_winners: 34,
        total_predictions: 50,
      }),
    ],
  });

  assert.equal(tabela[0].user_id, "celny");
  assert.equal(tabela[0].tie_break.step, "accuracy");

  // Mianownik idzie razem z licznikiem - bez niego "34 do 32" nie mowi
  // o skutecznosci niczego.
  assert.equal(tabela[0].tie_break.value, 34);
  assert.equal(tabela[0].tie_break.of, 50);
  assert.equal(tabela[0].tie_break.rivalValue, 32);
  assert.equal(tabela[0].tie_break.rivalOf, 50);
});

test("skutecznosc rozdziela to, czego ZAOKRAGLONY procent nie rozdziela", async () => {
  const { rankPlayers } = await import(MODUL);

  // 27/40 = 67,5% i 67/100 = 67,0% - obie liczby zaokraglaja sie do 68 i 67,
  // ale gdyby szczebel czytal pole `accuracy` z wiersza (tu CELOWO wpisane
  // tak samo), milczalby. Porownanie na krzyz patrzy na same ulamki.
  const tabela = rankPlayers({
    players: [
      gracz("setka", {
        total_points: 70,
        correct_winners: 67,
        total_predictions: 100,
        accuracy: 67,
      }),
      gracz("czterdziestka", {
        total_points: 70,
        correct_winners: 27,
        total_predictions: 40,
        accuracy: 67,
      }),
    ],
  });

  assert.deepEqual(
    tabela.map((w) => w.user_id),
    ["czterdziestka", "setka"],
    "szczebel skutecznosci czyta zaokraglony procent zamiast ulamka",
  );
});

test("zero typow to zero procent, a nie brak wyniku", async () => {
  const { rankPlayers } = await import(MODUL);

  /*
   * Gracz z punktami wylacznie z faz nie ma ani jednego typu meczowego.
   * Ma stac NIZEJ od kogos, kto cokolwiek w meczach trafil - a nie wyzej
   * przez dzielenie przez zero.
   *
   * IDENTYFIKATORY SA DOBRANE PRZECIWNIE do oczekiwanego wyniku. Samo
   * mnozenie na krzyz daje przy zerowym mianowniku 0, czyli remis - a wtedy
   * kolejnosc ustala ostatni szczebel, identyfikator. Z nazwami "tylko-fazy"
   * i "trafial" ten test przechodzilby i BEZ zabezpieczenia, bo litera "t"
   * wypada wczesniej - sprawdzone sabotazem, przespal go.
   */
  const tabela = rankPlayers({
    players: [
      gracz("a-tylko-fazy", { total_points: 30, total_predictions: 0 }),
      gracz("z-trafial", {
        total_points: 30,
        correct_winners: 1,
        total_predictions: 20,
      }),
    ],
  });

  assert.equal(tabela[0].user_id, "z-trafial");

  // Dwa zera nie rozstrzygaja niczego - i to tez nie moze wywrocic sortowania.
  const dwaZera = rankPlayers({
    players: [
      gracz("b", { total_points: 30, total_predictions: 0 }),
      gracz("a", { total_points: 30, total_predictions: 0 }),
    ],
  });

  assert.deepEqual(
    dwaZera.map((w) => w.user_id),
    ["a", "b"],
    "przy calkowitym remisie zostaje powtarzalna kolejnosc po id",
  );
});

/* ============================================================
   STARE TURNIEJE ZOSTAJA TAKIE, JAKIE BYLY
   ============================================================ */

test("zarchiwizowany turniej liczy sie STARA drabina", async () => {
  const { rankPlayers, tieBreakFor, LEGACY_EVENTS } = await import(MODUL);

  const { ladder, explain, legacy } = tieBreakFor("iem-krakow-2026");

  assert.equal(legacy, true);
  assert.equal(explain, false, "stary turniej nie dostaje nowego podpisu");

  // Stara drabina patrzy na trafionych zwyciezcow PRZED czymkolwiek innym.
  // Nowa postawilaby tu kogo innego, a ranking Krakowa jest ostateczny.
  const tabela = rankPlayers({
    players: [
      gracz("wiecej-zarobionych", {
        total_points: 156,
        earned_hits: 20,
        correct_winners: 32,
        total_predictions: 50,
      }),
      gracz("wiecej-trafien", {
        total_points: 156,
        earned_hits: 18,
        correct_winners: 34,
        total_predictions: 50,
      }),
    ],
    ladder,
    explain,
  });

  assert.equal(tabela[0].user_id, "wiecej-trafien");
  assert.equal(tabela[0].tie_break, undefined, "stary turniej dostal podpis");

  // Wszystkie piec turniejow zamknietych przed ta zmiana ma byc na liscie -
  // inaczej ktoremus z nich przestawi sie czolowka.
  assert.deepEqual(
    LEGACY_EVENTS.map((e) => e.slug).sort(),
    [
      "epl-season24",
      "iem-cologne-major-2026",
      "iem-krakow-2026",
      "pgl-major-singapore-2026",
      "starladder-budapest-major-2025",
    ],
  );
});

test("nowy turniej dostaje nowa drabine bez zadnego wpisu", async () => {
  const { tieBreakFor, LADDER } = await import(MODUL);

  const { ladder, explain, legacy } = tieBreakFor("iem-katowice-2027");

  assert.equal(legacy, false);
  assert.equal(explain, true);
  assert.deepEqual(ladder, LADDER);

  // Pierwszym szczeblem maja byc zarobione trafienia, a nie trafienia
  // w ogole - cala rzecz tej zmiany.
  assert.equal(LADDER[0], "earned_hits");
  assert.equal(
    LADDER.includes("correct_winners"),
    false,
    "nowa drabina wrocila do rozstrzygania samymi trafieniami",
  );
});

/* ============================================================
   PODPIS: GDZIE SIE POJAWIA, A GDZIE NIE
   ============================================================ */

test("podpis dostaje TYLKO remis dotykajacy podium", async () => {
  const { rankPlayers } = await import(MODUL);

  const tabela = rankPlayers({
    players: [
      gracz("pierwszy", { total_points: 100, earned_hits: 5 }),
      gracz("drugi-a", { total_points: 90, earned_hits: 4 }),
      gracz("drugi-b", { total_points: 90, earned_hits: 3 }),
      gracz("daleki-a", { total_points: 10, earned_hits: 2 }),
      gracz("daleki-b", { total_points: 10, earned_hits: 1 }),
    ],
  });

  const podpisy = new Map(tabela.map((w) => [w.user_id, Boolean(w.tie_break)]));

  assert.equal(podpisy.get("pierwszy"), false, "bez remisu nie ma czego tlumaczyc");
  assert.equal(podpisy.get("drugi-a"), true);
  assert.equal(podpisy.get("drugi-b"), true);
  assert.equal(
    podpisy.get("daleki-a"),
    false,
    "remis poza czolowka nie potrzebuje wyjasnienia - dzieli punkty 68-98% stawki",
  );
});

test("remis o TRZECIE miejsce tlumaczy sie obu stronom", async () => {
  const { rankPlayers } = await import(MODUL);

  // Grupa na miejscach 3 i 4 dotyka podium: jeden z nich wszedl na podium,
  // drugi z niego wypadl. Obaj maja prawo wiedziec, czym.
  const tabela = rankPlayers({
    players: [
      gracz("a", { total_points: 100 }),
      gracz("b", { total_points: 90 }),
      gracz("c", { total_points: 80, earned_hits: 2 }),
      gracz("d", { total_points: 80, earned_hits: 1 }),
    ],
  });

  // OBAJ stoja na trzecim miejscu - rowne punkty, rowny numer. Drabina
  // ustala, ktory z nich jest wyzej na liscie, a nie jaki ma numer.
  assert.equal(tabela[2].rank, 3);
  assert.equal(tabela[2].tie_break.ahead, true);
  assert.equal(tabela[3].rank, 3);
  assert.equal(tabela[3].tie_break.ahead, false);

  // Obaj czytaja to samo porownanie, tylko z wlasnej strony.
  assert.deepEqual(
    [tabela[2].tie_break.value, tabela[2].tie_break.rivalValue],
    [2, 1],
  );
  assert.deepEqual(
    [tabela[3].tie_break.value, tabela[3].tie_break.rivalValue],
    [1, 2],
  );
});

test("remis na ZERZE punktow nie dostaje podpisu", async () => {
  const { rankPlayers } = await import(MODUL);

  // Do rankingu wchodzi takze ten, kto jeszcze nic nie ugral, wiec
  // w pierwszych godzinach turnieju cala tabela stoi na zerze.
  const tabela = rankPlayers({
    players: [
      gracz("a", { total_points: 0 }),
      gracz("b", { total_points: 0 }),
      gracz("c", { total_points: 0 }),
    ],
  });

  for (const wiersz of tabela) {
    assert.equal(
      wiersz.tie_break,
      undefined,
      "nikt nie ma punktow, wiec nie ma o czym mowic",
    );
  }
});

test("ex aequo nazywa sie wprost, a miejsce jest WSPOLNE", async () => {
  const { rankPlayers } = await import(MODUL);

  // Dwie osoby nie do rozdzielenia zadna liczba, ktora turniej o nich wie.
  const tabela = rankPlayers({
    players: [
      gracz("blizniak-b", {
        total_points: 40,
        earned_hits: 3,
        exact_maps: 1,
        correct_winners: 10,
        total_predictions: 20,
      }),
      gracz("blizniak-a", {
        total_points: 40,
        earned_hits: 3,
        exact_maps: 1,
        correct_winners: 10,
        total_predictions: 20,
      }),
      gracz("trzeci", { total_points: 5 }),
    ],
  });

  assert.equal(tabela[0].tie_break.step, null, "brak szczebla to ex aequo");
  assert.equal(tabela[1].tie_break.step, null);
  assert.equal(tabela[0].tie_break.players, 2, "ilu ludzi dzieli te punkty");

  // ROWNE PUNKTY, ROWNY NUMER - i kolejne miejsce PRZESKAKUJE, bo drugie
  // jest zajete przez dwie osoby. Dokladnie to samo liczy RANK() w SQL-u,
  // czym zyje profil gracza, kariera, wszech czasy i podsumowanie serwera.
  assert.deepEqual(
    tabela.map((w) => w.rank),
    [1, 1, 3],
  );
});

test("trojka na tych samych punktach porownuje sie z sasiadem", async () => {
  const { rankPlayers } = await import(MODUL);

  const tabela = rankPlayers({
    players: [
      gracz("a", { total_points: 60, earned_hits: 3 }),
      gracz("b", { total_points: 60, earned_hits: 2 }),
      gracz("c", { total_points: 60, earned_hits: 1 }),
    ],
  });

  assert.deepEqual(
    tabela.map((w) => [
      w.user_id,
      w.tie_break.players,
      w.tie_break.value,
      w.tie_break.rivalValue,
    ]),
    [
      ["a", 3, 3, 2],
      ["b", 3, 2, 1],
      // Ostatni porownuje sie z poprzednim - to on go wyprzedzil.
      ["c", 3, 1, 2],
    ],
  );
});

/* ============================================================
   PODPIS NIE WEDRUJE DO POZOSTALYCH OSI TABELI
   ============================================================ */

test("tabela skutecznosci i zarobionych GASI wyjasnienie remisu", async () => {
  const { buildAccuracyRanking } = await import(
    "../server/lib/accuracyRanking.js"
  );
  const { buildEarnedRanking } = await import("../server/lib/earnedRanking.js");

  // Wiersz wchodzi tam z podpisem policzonym dla kolejnosci PUNKTOWEJ.
  // W tamtych tabelach sasiad jest kims innym, wiec zdanie "rowne punkty
  // z sasiadem" opisywaloby porownanie, ktorego tam nie ma.
  const wiersz = {
    user_id: "ktos",
    total_points: 90,
    total_predictions: 20,
    correct_winners: 14,
    accuracy: 70,
    rank: 2,
    tie_break: { step: "earned_hits", value: 5, rivalValue: 4 },
  };

  const skutecznosc = buildAccuracyRanking({ players: [wiersz], matches: 20 });
  assert.equal(skutecznosc.rows[0].tie_break, null);

  const zarobione = buildEarnedRanking({
    players: [wiersz],
    earnedByUser: new Map([["ktos", 5]]),
    pointsPerHit: 2,
  });
  assert.equal(zarobione.rows[0].tie_break, null);
});

/* ============================================================
   RANKING WOLA TE REGULE, A NIE WLASNA KOPIE
   ============================================================ */

test("leaderboardData nie ma juz wlasnej drabiny w sortowaniu", async () => {
  const kod = kodBezKomentarzy("server", "lib", "leaderboardData.js");

  assert.match(
    kod,
    /rankPlayers\(\{[\s\S]{0,200}?ladder,/,
    "ranking przestal wolac wspolna regule kolejnosci",
  );

  assert.match(kod, /tieBreakFor\(slug\)/, "nie ma bramki starych turniejow");

  // Wpisana z powrotem drabina znaczylaby dwa zrodla kolejnosci: to w module
  // i to w sortowaniu. Rozjechalyby sie przy pierwszej poprawce jednego.
  assert.doesNotMatch(
    kod,
    /b\.correct_winners\s*-\s*a\.correct_winners/,
    "stara drabina wrocila wprost do sortowania",
  );
});

test("zarobione trafienia ida do wiersza z TEJ SAMEJ mapy co trzecia os", async () => {
  const kod = kodBezKomentarzy("server", "lib", "leaderboardData.js");

  // Dwie mapy z tego samego zapytania znaczylyby, ze da sie poprawic jedna
  // i zostawic druga - a wtedy wiersz ma inna liczbe w podpisie niz
  // w sortowaniu.
  assert.match(kod, /earned_hits:\s*zarobioneByUser\.get/);
  assert.match(kod, /earnedByUser:\s*zarobioneByUser/);

  const ileMap = (kod.match(/zarobioneByUser\s*=\s*new Map/g) || []).length;

  assert.equal(ileMap, 1, "zarobione trafienia liczy sie w dwoch miejscach");
});

/* ============================================================
   CO CZYTA GRACZ
   ============================================================ */

test("podpis sklada sie dla kazdego szczebla, ktory serwer przysyla", async () => {
  const { tieBreakNote } = await import(PODPIS);
  const { LADDER } = await import(MODUL);

  const t = (klucz, zmienne) =>
    `${klucz}|${zmienne?.value ?? ""}|${zmienne?.rival ?? ""}`;

  for (const step of LADDER) {
    const napis = tieBreakNote(
      { tie_break: { step, value: 5, rivalValue: 4 } },
      t,
    );

    assert.ok(
      napis && napis.startsWith("leaderboard.tie."),
      `szczebel ${step} nie ma zdania w podpisie`,
    );
  }
});

test("skutecznosc czyta sie z mianownikiem, reszta bez", async () => {
  const { tieBreakNote } = await import(PODPIS);

  const t = (klucz, zmienne) =>
    `${klucz}|${zmienne?.value ?? ""}|${zmienne?.rival ?? ""}`;

  assert.equal(
    tieBreakNote(
      {
        tie_break: {
          step: "accuracy",
          value: 34,
          of: 50,
          rivalValue: 32,
          rivalOf: 48,
        },
      },
      t,
    ),
    "leaderboard.tie.accuracy|34/50|32/48",
  );

  assert.equal(
    tieBreakNote({ tie_break: { step: "earned_hits", value: 8, rivalValue: 6 } }, t),
    "leaderboard.tie.earnedHits|8|6",
  );
});

test("podpisu nie ma, gdy nie ma czego powiedziec", async () => {
  const { tieBreakNote } = await import(PODPIS);

  const t = (klucz) => klucz;

  assert.equal(tieBreakNote({}, t), null, "wiersz bez remisu");
  assert.equal(tieBreakNote(null, t), null, "brak wiersza");

  // Nieznany szczebel: lepiej nic niz surowy klucz tlumaczenia w wierszu
  // podium. `t` oddaje klucz, gdy zdania nie ma nigdzie.
  assert.equal(
    tieBreakNote({ tie_break: { step: "cos_nowego", value: 1, rivalValue: 0 } }, t),
    null,
  );

  assert.equal(
    tieBreakNote({ tie_break: { step: null } }, t),
    "leaderboard.tie.exAequo",
  );
});

test("kazde zdanie o remisie stoi we WSZYSTKICH pieciu slownikach", async () => {
  // test/language.test.js pilnuje, zeby zestawy kluczy byly takie same -
  // ale brak klucza we wszystkich pieciu naraz przeszedlby mu przez palce.
  const { LADDER } = await import(MODUL);

  const KLUCZE = [
    ...LADDER.map(
      (step) =>
        "leaderboard.tie." +
        step.replace(/_(.)/g, (c, l) => l.toUpperCase()),
    ),
    "leaderboard.tie.exAequo",
  ];

  for (const jezyk of ["pl", "en", "de", "ru", "uk"]) {
    const tresc = fs.readFileSync(
      path.join(KORZEN, "web", "src", "i18n", `${jezyk}.js`),
      "utf8",
    );

    for (const klucz of KLUCZE) {
      assert.ok(
        tresc.includes(`"${klucz}"`),
        `${jezyk}.js nie ma zdania ${klucz}`,
      );
    }
  }
});

test("ranking rysuje podpis pod nickiem", async () => {
  const kod = kodBezKomentarzy("web", "src", "pages", "LeaderboardPage.jsx");

  assert.match(kod, /tieBreakNote\(player, t\)/, "strona nie liczy podpisu");
  assert.match(kod, /\{remis && \(/, "strona nie rysuje podpisu");
});

/* ============================================================
   OGLOSZENIE NA DISCORDZIE MOWI TO SAMO
   ============================================================ */

test("podsumowanie turnieju przepisuje remis z API", async () => {
  const { fetchTournamentStandings } = require("../utils/fetchTournamentStandings");

  const odpowiedz = {
    uczestnicy: 210,
    meczow: 106,
    leaderboard: [
      {
        rank: 1,
        user_id: "1",
        displayname: "Ala",
        total_points: 156,
        tie_break: { step: "earned_hits", value: 20, rivalValue: 18, ahead: true },
      },
      {
        rank: 2,
        user_id: "2",
        displayname: "Ola",
        total_points: 156,
        tie_break: { step: "earned_hits", value: 18, rivalValue: 20, ahead: false },
      },
    ],
  };

  const standings = await fetchTournamentStandings({
    apiBaseUrl: "https://api.example.test",
    eventSlug: "turniej",
    top: 2,
    fetchImpl: async () => ({ ok: true, json: async () => odpowiedz }),
  });

  assert.equal(standings.podium[0].tieBreak.step, "earned_hits");
  assert.equal(standings.podium[1].tieBreak.rivalValue, 20);
});

test("ogloszenie zwyciezcy mowi, czym rozstrzygnieto remis", () => {
  const {
    buildTournamentRecapEmbed,
  } = require("../utils/tournamentRecapEmbed");

  const embed = buildTournamentRecapEmbed({
    eventName: "IEM Katowice 2027",
    standings: {
      players: 210,
      matches: 106,
      podium: [
        {
          rank: 1,
          name: "Ala",
          userId: "1",
          points: 156,
          tieBreak: { step: "earned_hits", value: 20, rivalValue: 18 },
        },
        {
          rank: 2,
          name: "Ola",
          userId: "2",
          points: 156,
          tieBreak: { step: "earned_hits", value: 18, rivalValue: 20 },
        },
      ],
    },
    links: null,
  });

  const opis = embed.data.description;

  assert.match(opis, /remis punktowy: zarobione trafienia 20 do 18/);
  assert.match(opis, /remis punktowy: zarobione trafienia 18 do 20/);
});

test("ogloszenie milczy, gdy remisu nie bylo albo szczebla nie zna", () => {
  const {
    buildTournamentRecapEmbed,
  } = require("../utils/tournamentRecapEmbed");

  const opis = buildTournamentRecapEmbed({
    eventName: "Turniej",
    standings: {
      players: 10,
      matches: 5,
      podium: [
        { rank: 1, name: "Ala", userId: "1", points: 50, tieBreak: null },
        {
          rank: 2,
          name: "Ola",
          userId: "2",
          points: 40,
          tieBreak: { step: "cos_nowego", value: 1, rivalValue: 0 },
        },
        {
          rank: 3,
          name: "Ela",
          userId: "3",
          points: 30,
          tieBreak: { step: null },
        },
      ],
    },
    links: null,
  }).data.description;

  assert.doesNotMatch(opis, /cos_nowego/, "surowa nazwa szczebla w ogloszeniu");
  assert.match(opis, /ex aequo/, "ex aequo ma byc nazwane wprost");

  /*
   * LICZYMY DOPISKI, nie szukamy samej nazwy szczebla.
   *
   * Pierwsza wersja patrzyla tylko, czy w tekscie nie ma "cos_nowego" -
   * i przespala sabotaz, w ktorym nieznany szczebel wchodzil do zdania jako
   * "undefined". Dopisek jest dokladnie jeden (ten o ex aequo), bo pierwszy
   * wiersz remisu nie ma, a drugiego nie da sie opisac.
   */
  assert.equal(
    (opis.match(/↳/g) || []).length,
    1,
    "nieznany szczebel dopisal do ogloszenia zdanie, ktorego nie umie napisac",
  );
});
