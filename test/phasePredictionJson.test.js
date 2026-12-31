// Zapis typu przez panel administratora a kolumna `picks` (migracja 0018).
//
// Panel buduje formularz z `opis.kolumny`, czyli z czterech starych kluczy
// fazy doubleelim. Kolumna `picks` trzyma typ pod kluczem slotu i unosi
// także slot, którego te cztery nie obejmują - więc zapis z panelu musi
// umieć poprawić to, o co formularz pytał, NIE kasując reszty.

const test = require("node:test");
const assert = require("node:assert");

const MODUL = "../server/lib/phasePredictionStore.js";

const CZWORKA = {
  upperFinalA: ["Spirit"],
  lowerFinalA: ["G2"],
  upperFinalB: ["FURIA"],
  lowerFinalB: [],
};

/** Atrapa puli: SELECT oddaje podane wiersze, INSERT nic. */
function pulaNaSucho(wiersze = []) {
  const zapytania = [];

  return {
    zapytania,
    query: async (sql, args) => {
      zapytania.push({ sql, args });

      return [sql.trim().startsWith("SELECT") ? wiersze : []];
    },
  };
}

const wstawienie = (pula) =>
  pula.zapytania.find((z) => z.sql.includes("INSERT INTO"));

/** Wartość kolumny `picks` z zapisanego wiersza. */
function zapisanePicks(pula) {
  const { sql, args } = wstawienie(pula);

  const naglowek = sql.slice(sql.indexOf("(") + 1, sql.indexOf(")"));
  const i = naglowek.split(", ").indexOf("picks");

  assert.notEqual(i, -1, "INSERT nie ma kolumny picks");

  return JSON.parse(args[i]);
}

async function zapisz(pula, wybory, faza = "doubleelim") {
  const { savePhasePrediction } = await import(MODUL);

  await savePhasePrediction({
    pool: pula,
    guildId: "1",
    faza,
    eventId: 9,
    userId: "7",
    username: "u",
    displayname: "u",
    wybory,
  });
}

test("zapis z panelu wypelnia picks obok czterech kolumn", async () => {
  const pula = pulaNaSucho();

  await zapisz(pula, CZWORKA);

  assert.deepEqual(zapisanePicks(pula), CZWORKA);
});

test("TYP SLOTU SPOZA FORMULARZA PRZETRWA poprawke administratora", async () => {
  // To jest cala usterka, ktorej pilnuje ten plik. Formularz pyta o cztery
  // stare klucze; gdyby zapis bral tylko je, zastepowalby calego `picks`
  // i kasowal slot, o ktory nie pytal - cicho, bo w kolumnach go nie ma.
  const pula = pulaNaSucho([
    { picks: '{"upperFinalA":["Stare"],"lb_advancing":["MOUZ","B8"]}' },
  ]);

  await zapisz(pula, CZWORKA);

  const zapis = zapisanePicks(pula);

  assert.deepEqual(zapis.lb_advancing, ["MOUZ", "B8"], "slot spoza formularza przepadl");
  assert.deepEqual(zapis.upperFinalA, ["Spirit"], "poprawka z formularza nie weszla");
});

test("poprawka na PUSTO tez przechodzi, a nie wraca do starej wartosci", async () => {
  // Wyczyszczenie slotu to normalna praca panelu. Gdyby scalanie szlo
  // odwrotnie, stary typ wracalby po kazdej probie usuniecia.
  const pula = pulaNaSucho([{ picks: '{"upperFinalA":["Stare"]}' }]);

  await zapisz(pula, { ...CZWORKA, upperFinalA: [] });

  assert.deepEqual(zapisanePicks(pula).upperFinalA, []);
});

test("USZKODZONY picks nie blokuje zapisu", async () => {
  // Odczyt spada wtedy na kolumny (ktorych tu nie wybieramy), wiec scalanie
  // dostaje puste listy - a zapis ma po prostu przejsc.
  const pula = pulaNaSucho([{ picks: "{to nie JSON" }]);

  await zapisz(pula, CZWORKA);

  assert.deepEqual(zapisanePicks(pula).upperFinalA, ["Spirit"]);
});

test("KAZDA faza scala przez jeden dodatkowy odczyt", async () => {
  // Przedtem stal tu strażnik odwrotny: "faza BEZ kolumny JSON nie dostaje
  // dodatkowego odczytu". Migracja 0019 dala kolumne `picks` pozostalym
  // szesciu tabelom, wiec fazy bez niej juz nie ma i nie ma czego pilnowac
  // od tamtej strony. Pilnujemy wiec ceny: scalanie to DOKLADNIE jedno
  // zapytanie wiecej, nie jedno na slot.
  const pula = pulaNaSucho();

  await zapisz(
    pula,
    { semifinalists: ["A"], finalists: ["A"], winner: "A", third: "B" },
    "playoffs",
  );

  assert.equal(pula.zapytania.length, 2, "scalanie kosztuje wiecej niz odczyt");
  assert.ok(
    wstawienie(pula).sql.includes("picks"),
    "faza z kolumna JSON nie zapisuje picks",
  );
});

test("kazda faza pisze swoje wlasne klucze slotow", async () => {
  // SEDNO WYDZIELENIA utils/slotPicks.js. Opis zapisu bierze sie dla TEJ
  // fazy, a nie jeden dla wszystkich: z mapa kolumn Double Elim odczyt
  // poprzedniego `picks` Swissa oddawalby `upperFinalA` i spolke - puste, bo
  // tych kolumn w swiss_predictions nie ma - a scalenie wpisaloby je do
  // JSON-a jako obce sloty. Wygladaloby to na typ, ktorego gracz nie
  // postawil, w kazdym wierszu Swissa.
  const pula = pulaNaSucho();

  await zapisz(
    pula,
    { x3_0: ["Spirit"], x0_3: ["G2"], advancing: ["FURIA"] },
    "stage2",
  );

  assert.deepEqual(Object.keys(zapisanePicks(pula)).sort(), [
    "advancing",
    "x0_3",
    "x3_0",
  ]);
});

test("odczyt przed zapisem pyta o TEN SAM wiersz, co zapis", async () => {
  // Gdyby pytanie szlo bez user_id albo bez event_id, scalanie wciagaloby
  // cudzy typ - i to dopiero bylaby szkoda.
  const pula = pulaNaSucho();

  await zapisz(pula, CZWORKA);

  const odczyt = pula.zapytania.find((z) => z.sql.trim().startsWith("SELECT"));

  assert.ok(odczyt, "zapis nie czyta poprzedniego typu");
  assert.match(odczyt.sql, /WHERE guild_id = \?/);
  assert.match(odczyt.sql, /AND event_id = \?/);
  assert.match(odczyt.sql, /AND user_id = \?/);
  assert.deepEqual(odczyt.args, ["1", 9, "7"]);
});
