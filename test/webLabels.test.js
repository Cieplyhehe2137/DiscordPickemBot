// Etykiety faz i map na froncie.
//
// Kolumny events.phase i matches.phase trzymaja surowe identyfikatory w kilku
// wariantach zapisu naraz (SWISS_STAGE_1, swiss_stage1, DOUBLE_ELIM), bo
// pochodza z roznych czesci bota i z roznych okresow. Bez tej normalizacji
// trafialy na ekran w tej postaci.
//
// Nieznana faza ma pokazac SWOJA surowa wartosc, a nie myslnik czy pustke -
// wtedy przynajmniej wiadomo, czego szukac w bazie.

const test = require("node:test");
const assert = require("node:assert/strict");

const PHASE = "../web/src/lib/phaseLabels.js";
const I18N = "../web/src/i18n/index.js";

// Tlumacz PRAWDZIWY, zbudowany na prawdziwych slownikach - nie atrapa
// oddajaca klucz. Etykiety faz sa dzis kluczami, wiec z atrapa te testy
// przechodzilyby, pokazujac "phase.playin" tam, gdzie ma byc "Play-In",
// czyli dokladnie w tym bledzie, ktory mialy lapac.
async function polski() {
  const { createTranslator, SLOWNIKI } = await import(I18N);

  return createTranslator("pl", SLOWNIKI);
}
const MAPS = "../web/src/lib/mapLabels.js";

test("warianty zapisu tej samej fazy daja te sama etykiete", async () => {
  const { humanPhase } = await import(PHASE);
  const t = await polski();

  for (const zapis of ["swiss_stage1", "SWISS_STAGE_1", "Swiss Stage 1", "stage1"]) {
    assert.equal(humanPhase(zapis, t), "Swiss Stage 1", zapis);
  }

  for (const zapis of ["doubleelim", "DOUBLE_ELIM", "double elimination"]) {
    assert.equal(humanPhase(zapis, t), "Double Elimination", zapis);
  }

  for (const zapis of ["playin", "PLAY_IN", "play-in"]) {
    assert.equal(humanPhase(zapis, t), "Play-In", zapis);
  }
});

test("brak fazy to myslnik, nieznana faza zostaje surowa", async () => {
  const { humanPhase } = await import(PHASE);
  const t = await polski();

  assert.equal(humanPhase(null, t), "—");
  assert.equal(humanPhase("", t), "—");

  // Lepiej pokazac NOWA_FAZA_2027 niz pusto - widac, czego szukac.
  assert.equal(humanPhase("NOWA_FAZA_2027", t), "NOWA_FAZA_2027");
});

test("stany turnieju tez maja czytelne nazwy", async () => {
  const { humanPhase } = await import(PHASE);
  const t = await polski();

  assert.equal(humanPhase("NOT_STARTED", t), "Nie rozpoczęty");
  assert.equal(humanPhase("FINISHED", t), "Zakończony");
});

test("etykieta fazy z adresu dziala na malych literach", async () => {
  const { phaseRouteLabel } = await import(PHASE);
  const t = await polski();

  assert.equal(phaseRouteLabel("stage2", t), "Swiss Stage 2");
  assert.equal(phaseRouteLabel("playoffs", t), "Playoffs");
  assert.equal(
    phaseRouteLabel("cokolwiek", t),
    "cokolwiek",
    "nieznane zostaje",
  );
});

test("liczba map wynika z formatu serii", async () => {
  const { maxMapsFromBo } = await import(MAPS);

  assert.equal(maxMapsFromBo(1), 1);
  assert.equal(maxMapsFromBo(3), 3);
  assert.equal(maxMapsFromBo(5), 5);

  // Nieznany format traktowany jak BO5 - lepiej pokazac za duzo pol niz
  // uciac mape, ktora faktycznie sie odbyla.
  assert.equal(maxMapsFromBo(7), 5);
  assert.equal(maxMapsFromBo(null), 5);
});
