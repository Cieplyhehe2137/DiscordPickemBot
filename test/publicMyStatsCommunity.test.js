// Stawka i srednia spolecznosci na stronie "Moje statystyki"
// (server/routes/publicMyStats.js).
//
// CZEGO PILNUJE TEN PLIK. Zeby wszystkie trzy liczby opisujace STAWKE -
// miejsce gracza, liczba uczestnikow i srednia punktow - szly z JEDNEGO
// zrodla: tabeli `leaderboard`. To ona jest klasyfikacja turnieju, bo
// rebuildEventLeaderboard sumuje do niej szesc zrodel (match_points oraz
// swiss_scores, playoffs_scores, playin_scores, doubleelim_scores
// i mvp_scores).
//
// CO BYLO ZLE. Miejsce czytalo juz z `leaderboard`, ale stawka szla
// z countParticipants (odrebni gracze w szesciu tabelach TYPOW), a srednia
// z samych match_points. Bot liczyl oba z klasyfikacji, wiec ten sam gracz
// widzial dwie rozne srednie - na Singapurze 70,06 u siebie na stronie
// i 61,68 u bota, na Kolonii 35,43 wobec 40,47.
//
// DLACZEGO LICZBY W ATRAPIE SA ROZBIEZNE. Suma w `leaderboard` (200) jest
// inna niz suma match_points (120), a liczba wierszy klasyfikacji (4) inna
// niz liczba typujacych mecze. Dzieki temu kazdy powrot do starego zrodla
// daje INNA liczbe, a nie przypadkiem te sama.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../server/routes/publicMyStats.js";

const EVENT = { id: 7, guild_id: "G1", name: "Test Major", slug: "test-major" };
const GRACZ = "461851082570596352";

// Klasyfikacja: cztery osoby, razem 200 punktow -> srednia calosci 50.
const KLASYFIKACJA = [
  { user_id: GRACZ, total_points: 100 },
  { user_id: "222", total_points: 50 },
  { user_id: "333", total_points: 30 },
  { user_id: "444", total_points: 20 },
];

// Punkty MECZOWE calej stawki: 120 przy 5 rozliczonych typach spolecznosci
// -> srednia na mecz 24. Celowo inna liczba niz 200/4.
//
// Wszystkie cztery liczby w tej atrapie sa rozne: 4 uczestnikow, 5 typow
// spolecznosci, 200 punktow w klasyfikacji, 120 punktow meczowych. Gdyby
// ktoras sie powtarzala, test przespalby podmiane jednego mianownika
// na drugi - tak wlasnie przespal pierwszy wariant tego pliku.
const PUNKTY_MECZOWE_STAWKI = 120;

function mecz(id, nr) {
  return {
    match_id: id,
    match_no: nr,
    team_a: "NAVI",
    team_b: "G2",
    best_of: 3,
    pred_a: 2,
    pred_b: 1,
    pred_exact_a: null,
    pred_exact_b: null,
    res_a: 2,
    res_b: 1,
    exact_a: null,
    exact_b: null,
    finished_at: "2026-01-01 12:00:00",
  };
}

async function wywolaj({ countParticipants } = {}) {
  const { registerPublicMyStatsRoutes } = await import(MODUL);

  const slad = { sql: [] };

  const pool = {
    async query(sql, params = []) {
      slad.sql.push(sql);

      if (sql.includes("FROM events")) return [[EVENT]];

      if (sql.includes("COUNT(*) AS total")) return [[{ total: 2 }]];

      if (sql.includes("FROM leaderboard")) return [KLASYFIKACJA];

      if (sql.includes("AS punkty")) {
        return [[{ punkty: PUNKTY_MECZOWE_STAWKI }]];
      }

      if (sql.includes("source = 'series'")) {
        return [[{ series_points: 10, map_points: 5, total_points: 15 }]];
      }

      if (sql.includes("FROM match_map_predictions")) return [[]];

      // Typy spolecznosci i typy gracza chodza po tej samej tabeli; rozni je
      // liczba parametrow - gracz ma dodatkowo user_id.
      if (sql.includes("FROM match_predictions mp")) {
        if (params.length === 2) {
          return [
            [
              { ...mecz(1, 1), user_id: GRACZ },
              { ...mecz(1, 1), user_id: "222" },
              { ...mecz(1, 1), user_id: "333" },
              { ...mecz(2, 2), user_id: "333" },
              { ...mecz(2, 2), user_id: "444" },
            ],
          ];
        }

        return [[mecz(1, 1), mecz(2, 2)]];
      }

      return [[]];
    },
  };

  let uchwyt = null;

  const stats = require("../utils/playerStats");

  // PRAWDZIWY potok, nie atrapa. Trasa sama juz nic nie liczy - gdyby
  // wstrzyknac tu wlasna funkcje, test sprawdzalby wlasne wyobrazenie
  // o statystykach zamiast kodu, ktory widzi gracz.
  const { loadPlayerEventStats } = require("../utils/playerEventStats");

  registerPublicMyStatsRoutes(
    { get: (_sciezka, handler) => { uchwyt = handler; } },
    {
      ...stats,
      loadPlayerEventStats,
      pool,
      isGuildMember: () => true,

      // Trasa NIE MA juz prawa pytac o stawke osobno. Gdyby ktos przywrocil
      // to wywolanie, test padnie tutaj, a nie na samej liczbie.
      countParticipants:
        countParticipants ??
        (() => {
          throw new Error(
            "trasa znowu liczy stawke poza klasyfikacja (countParticipants)",
          );
        }),
    },
  );

  let odp = null;

  await uchwyt(
    { params: { slug: EVENT.slug }, session: { user: { id: GRACZ } } },
    {
      json: (d) => { odp = d; },
      status: () => ({ json: (d) => { odp = { _status: d }; } }),
    },
  );

  return { odp, slad };
}

test("stawka to liczba wierszy klasyfikacji, nie typujacych", async () => {
  const { odp } = await wywolaj();

  assert.equal(odp.comparison.participant_count, KLASYFIKACJA.length);
  assert.equal(odp.general.participant_count, KLASYFIKACJA.length);
});

test("srednia calosci liczy sie z klasyfikacji, nie z match_points", async () => {
  const { odp } = await wywolaj();

  // 200 / 4. Ze starego zrodla wyszloby 120 / (liczba typujacych).
  assert.equal(odp.comparison.community.average_total_points, 50);
});

test("srednia NA MECZ zostaje na punktach meczowych", async () => {
  const { odp } = await wywolaj();

  // Punkty fazowe nie naleza do zadnego meczu, wiec ta srednia MUSI isc
  // z match_points: 120 / 5 rozliczonych typow spolecznosci.
  assert.equal(odp.comparison.community.average_points, 24);
});

test("trasa nie pyta juz o stawke poza klasyfikacja", async () => {
  let wolane = 0;

  const { odp } = await wywolaj({
    countParticipants: async () => {
      wolane += 1;
      return 999;
    },
  });

  assert.equal(wolane, 0, "countParticipants zostalo wywolane");
  assert.notEqual(odp.comparison.participant_count, 999);
});

test("miejsce i stawka czytaja z tego samego zapytania", async () => {
  const { odp, slad } = await wywolaj();

  const zapytanDoKlasyfikacji = slad.sql.filter((s) =>
    s.includes("FROM leaderboard"),
  ).length;

  assert.equal(
    zapytanDoKlasyfikacji,
    1,
    "klasyfikacja powinna byc pobrana raz i uzyta do obu liczb",
  );

  // Gracz ma najwiecej punktow w atrapie, wiec jest pierwszy z czterech.
  assert.equal(odp.general.rank, 1);
  assert.equal(odp.general.participant_count, 4);
});
