// Sprawdzanie typu meczowego przyslanego przez klienta
// (server/lib/matchPredictionInput.js).
//
// SKAD SIE TO WZIELO. Te reguly staly w ciele trasy POST
// /api/public/matches/:id/prediction i byly przez to nieosiagalne dla
// testow - zeby je uruchomic, trzeba bylo postawic serwer i baze. Jedyne,
// co je pokrywalo, to testy DWOCH pomocnikow, ktorych uzywaja
// (serverValidation.test.js: validateCs2Score i validateSeriesMapOrder).
//
// Niepokryte bylo wszystko pozostale: rozgalezienie Bo1/Bo3/Bo5, liczba
// map, numeracja map, zgodnosc map z wynikiem serii i kolejnosc map
// w serii. Czyli najwazniejsza walidacja w serwisie - przepuszczony blad
// zapisuje graczowi typ, ktorego punktowanie nie umie policzyc.
//
// Wydzielenie bylo potrzebne, zeby te same reguly mogla wolac trasa
// admina wpisujacego typ za gracza. Dwa wejscia do tej samej tabeli nie
// moga miec dwoch definicji poprawnego typu - rozjazd wyszedlby dopiero
// przy liczeniu punktow.
//
// KODY BLEDOW SA CZESCIA UMOWY z frontem, wiec testy sprawdzaja `code`,
// a nie tresc komunikatu.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../server/lib/matchPredictionInput.js";

/** Mapa o poprawnym wyniku CS2. */
const mapa = (map_no, a, b) => ({
  map_no,
  pred_exact_a: a,
  pred_exact_b: b,
});

/* ============================================================
   BO1
   ============================================================ */

test("Bo1: poprawny typ", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: { winner: "team_a", score_a: 13, score_b: 7 },
    bestOf: 1,
  });

  assert.equal(w.ok, true);
  assert.equal(w.predA, 1);
  assert.equal(w.predB, 0);
  assert.equal(w.bo1ExactA, 13);
  assert.equal(w.bo1ExactB, 7);
  assert.deepEqual(w.mapPicks, []);
});

test("Bo1: zwyciezca musi zgadzac sie z wynikiem", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  // Wskazana druzyna A, ale to B ma wiecej rund.
  const w = parseMatchPredictionBody({
    body: { winner: "team_a", score_a: 7, score_b: 13 },
    bestOf: 1,
  });

  assert.equal(w.ok, false);
  assert.equal(w.status, 400);
  assert.equal(w.odpowiedz.code, "server.winnerMismatch");
});

test("Bo1: wynik musi byc mozliwy w CS2", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  // 13:12 nie istnieje - przy 12:12 wchodzi dogrywka.
  const w = parseMatchPredictionBody({
    body: { winner: "team_a", score_a: 13, score_b: 12 },
    bestOf: 1,
  });

  assert.equal(w.ok, false);
  assert.equal(w.odpowiedz.code, "server.badCs2Score");
});

test("Bo1: dogrywka jest poprawna", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: { winner: "team_b", score_a: 14, score_b: 16 },
    bestOf: 1,
  });

  assert.equal(w.ok, true);
  assert.equal(w.predA, 0);
  assert.equal(w.predB, 1);
});

test("Bo1: brak zwyciezcy albo nazwa z kosmosu", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  for (const winner of [undefined, null, "", "team_c", "A"]) {
    const w = parseMatchPredictionBody({
      body: { winner, score_a: 13, score_b: 7 },
      bestOf: 1,
    });

    assert.equal(w.ok, false, `winner=${JSON.stringify(winner)}`);
    assert.equal(w.odpowiedz.code, "server.badWinner");
  }
});

test("Bo1 nie przyjmuje payloadu serii", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: { series: { pred_a: 1, pred_b: 0 } },
    bestOf: 1,
  });

  assert.equal(w.ok, false);
  assert.match(w.odpowiedz.error, /BO1 nie przyjmuje/);
});

/* ============================================================
   BO3 / BO5
   ============================================================ */

test("Bo3: poprawny typ 2:0", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 0 },
      maps: [mapa(1, 13, 5), mapa(2, 16, 14)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, true);
  assert.equal(w.predA, 2);
  assert.equal(w.predB, 0);
  assert.equal(w.bo1ExactA, null, "w Bo3 nie ma wyniku pojedynczej mapy");
  assert.equal(w.mapPicks.length, 2);
});

test("Bo3: wynik serii musi byc jednym z czterech mozliwych", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  for (const [a, b] of [
    [1, 1],
    [3, 0],
    [2, 2],
    [0, 1],
  ]) {
    const w = parseMatchPredictionBody({
      body: { series: { pred_a: a, pred_b: b }, maps: [] },
      bestOf: 3,
    });

    assert.equal(w.ok, false, `${a}:${b} powinno zostac odrzucone`);
  }
});

test("Bo3 wymaga payloadu serii", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({ body: { maps: [] }, bestOf: 3 });

  assert.equal(w.ok, false);
  assert.match(w.odpowiedz.error, /BO3 wymaga/);
});

test("liczba map musi zgadzac sie z wynikiem serii", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  // 2:1 to trzy mapy, a przyszly dwie.
  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 1 },
      maps: [mapa(1, 13, 5), mapa(2, 13, 6)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, false);
  assert.match(w.odpowiedz.error, /wymagane są 3 mapy/);
});

test("numery map nie moga sie powtarzac", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 0 },
      maps: [mapa(1, 13, 5), mapa(1, 13, 6)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, false);
  assert.equal(w.odpowiedz.code, "server.mapNumbersUnique");
});

test("numery map musza byc kolejne od jedynki", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 0 },
      maps: [mapa(2, 13, 5), mapa(3, 13, 6)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, false);
  assert.equal(w.odpowiedz.code, "server.mapNumbersSequential");
});

test("kazda mapa musi miec mozliwy wynik CS2", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 0 },
      maps: [mapa(1, 13, 5), mapa(2, 13, 13)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, false);
  assert.match(w.odpowiedz.error, /wynik mapy 2/);
});

test("zwyciezcy map musza zgadzac sie z wynikiem serii", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  // Seria 2:0, ale mapy mowia 1:1.
  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 0 },
      maps: [mapa(1, 13, 5), mapa(2, 5, 13)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, false);
  assert.equal(w.odpowiedz.code, "server.mapsMismatch");
});

test("seria nie moze konczyc sie przed ostatnia mapa", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  // Seria 2:1 i trzy mapy, liczby sie zgadzaja - ale A wygrywa dwie
  // PIERWSZE, wiec trzecia mapa nie zostalaby rozegrana.
  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 1 },
      maps: [mapa(1, 13, 5), mapa(2, 13, 6), mapa(3, 5, 13)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, false);
  assert.equal(w.odpowiedz.code, "server.seriesEndsEarly");
});

test("ta sama seria w poprawnej kolejnosci przechodzi", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  // Kontrola odwrotna do poprzedniego testu: te same trzy mapy, tylko
  // przegrana A stoi w srodku.
  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 2, pred_b: 1 },
      maps: [mapa(1, 13, 5), mapa(2, 5, 13), mapa(3, 13, 6)],
    },
    bestOf: 3,
  });

  assert.equal(w.ok, true);
});

test("Bo5: poprawny typ 3:2", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: {
      series: { pred_a: 3, pred_b: 2 },
      maps: [
        mapa(1, 13, 5),
        mapa(2, 5, 13),
        mapa(3, 13, 6),
        mapa(4, 7, 13),
        mapa(5, 16, 14),
      ],
    },
    bestOf: 5,
  });

  assert.equal(w.ok, true);
  assert.equal(w.mapPicks.length, 5);
});

test("Bo5: wynik serii musi miec trojke", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const w = parseMatchPredictionBody({
    body: { series: { pred_a: 2, pred_b: 1 }, maps: [] },
    bestOf: 5,
  });

  assert.equal(w.ok, false);
  assert.match(w.odpowiedz.error, /BO5/);
});

/* ============================================================
   BRZEGI
   ============================================================ */

test("format inny niz 1, 3, 5 jest odrzucany", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  for (const bestOf of [0, 2, 4, 7, NaN]) {
    const w = parseMatchPredictionBody({ body: {}, bestOf });

    assert.equal(w.ok, false, `BO${bestOf}`);
    assert.match(w.odpowiedz.error, /Nieobsługiwany format/);
  }
});

test("puste cialo zadania nie wywala funkcji", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  for (const body of [undefined, null, {}]) {
    const w = parseMatchPredictionBody({ body, bestOf: 1 });

    assert.equal(w.ok, false);
    assert.equal(w.odpowiedz.code, "server.badWinner");
  }
});

test("odrzucenie zawsze niesie status 400", async () => {
  const { parseMatchPredictionBody } = await import(MODUL);

  const odrzucone = [
    parseMatchPredictionBody({ body: {}, bestOf: 2 }),
    parseMatchPredictionBody({ body: {}, bestOf: 1 }),
    parseMatchPredictionBody({ body: { maps: [] }, bestOf: 3 }),
  ];

  for (const w of odrzucone) {
    assert.equal(w.ok, false);
    assert.equal(w.status, 400);
    assert.ok(w.odpowiedz.error, "odrzucenie bez komunikatu");
  }
});
