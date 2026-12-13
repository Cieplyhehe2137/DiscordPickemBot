// Kontrakt wspolnych zapytan o slady faz (server/lib/phaseDataQueries.js).
//
// PO CO TEN TEST. Te dwa zapytania stoja teraz w jednym miejscu, a czyta je
// dwoch wolajacych o roznych celach: frozenPhases pyta "czy wolno jeszcze
// przestawiac", eventSummary pyta "ktore fazy ten turniej ma". Zapytanie bez
// miejsca na blad: liczba znakow zapytania MUSI zgadzac sie z liczba
// parametrow, ktore podaja wolajacy, a przesuniecie parametrow nie wysypuje
// niczego glosno - po prostu liczy co innego.
//
// Tak samo pilnowany jest szablon w server/lib/matchQueries.js i z tego
// samego powodu.
//
// Nic sie nie laczy z baza: test czyta tresc zapytan i zrodla wolajacych.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");

// Koncowki linii w tym repo sa mieszane: server/ ma CRLF, czesc handlers/
// i utils/ LF. Bez tej normalizacji wzorzec konczacy sie na "\n" nie
// trafialby w plik CRLF - czyli asercja o POWROCIE kopii przechodzilaby
// zawsze, takze wtedy, gdy kopia faktycznie wrocila.
function zrodlo(wzgledna) {
  return fs
    .readFileSync(path.join(ROOT, wzgledna), "utf8")
    .replace(/\r\n/g, "\n");
}

function ileZnakowZapytania(sql) {
  return (String(sql).match(/\?/g) || []).length;
}

test("etapy Swiss pytaja o event_id raz na galaz UNION-a", async () => {
  const { SWISS_STAGES_WITH_DATA_SQL } = await import(
    "../server/lib/phaseDataQueries.js"
  );

  assert.equal(
    ileZnakowZapytania(SWISS_STAGES_WITH_DATA_SQL),
    2,
    "dwa znaki zapytania: po jednym na swiss_predictions i swiss_results",
  );
});

test("etapy Swiss lacza UNION-em, a nie UNION ALL", async () => {
  const { SWISS_STAGES_WITH_DATA_SQL } = await import(
    "../server/lib/phaseDataQueries.js"
  );

  // Pytanie brzmi "KTORE etapy maja slad", nie "ile tego sladu jest".
  // UNION ALL oddalby ten sam etap dwa razy, gdy ma i typy, i wynik -
  // obaj wolajacy wrzucaja wynik do Seta, wiec nie wysypaloby sie to
  // od razu, tylko przy pierwszym liczeniu czegokolwiek z tych wierszy.
  assert.ok(
    SWISS_STAGES_WITH_DATA_SQL.includes("UNION"),
    "brak UNION-a",
  );
  assert.ok(
    !SWISS_STAGES_WITH_DATA_SQL.includes("UNION ALL"),
    "UNION ALL policzylby etap dwa razy",
  );
});

test("liczniki pozostalych faz pytaja o event_id szesc razy", async () => {
  const { OTHER_PHASES_DATA_COUNTS_SQL } = await import(
    "../server/lib/phaseDataQueries.js"
  );

  assert.equal(
    ileZnakowZapytania(OTHER_PHASES_DATA_COUNTS_SQL),
    6,
    "szesc znakow zapytania: para (typy + wyniki) na kazda z trzech faz",
  );
});

test("liczniki obejmuja wszystkie trzy fazy spoza Swissa, typy i wyniki", async () => {
  const { OTHER_PHASES_DATA_COUNTS_SQL, OTHER_PHASES } = await import(
    "../server/lib/phaseDataQueries.js"
  );

  assert.deepEqual(OTHER_PHASES, ["playoffs", "playin", "doubleelim"]);

  for (const faza of OTHER_PHASES) {
    // Brak jednej z tych tabel nie wysypie zapytania - po cichu zgubi faze
    // w obu widokach naraz, bo oba czytaja te sama kolumne.
    assert.ok(
      OTHER_PHASES_DATA_COUNTS_SQL.includes(`FROM ${faza}_predictions`),
      `brak typow fazy ${faza}`,
    );
    assert.ok(
      OTHER_PHASES_DATA_COUNTS_SQL.includes(`FROM ${faza}_results`),
      `brak wynikow fazy ${faza}`,
    );
    assert.ok(
      OTHER_PHASES_DATA_COUNTS_SQL.includes(`AS ${faza}`),
      `kolumna ${faza} nie jest nazwana tak, jak czytaja ja wolajacy`,
    );
  }
});

test("kolejnosc kolumn zgadza sie z kolejnoscia OTHER_PHASES", async () => {
  const { OTHER_PHASES_DATA_COUNTS_SQL, OTHER_PHASES } = await import(
    "../server/lib/phaseDataQueries.js"
  );

  // Wolajacy czytaja wynik po NAZWIE kolumny, wiec sama kolejnosc nie
  // zmienia dzis niczego. Pilnuje jej, bo kontrakt parametrow jest
  // pozycyjny: szesc razy ten sam eventId maskuje kazde przestawienie,
  // dopoki ktos nie zacznie podawac czegos innego niz jedna wartosc.
  const pozycje = OTHER_PHASES.map((faza) =>
    OTHER_PHASES_DATA_COUNTS_SQL.indexOf(`FROM ${faza}_predictions`),
  );

  assert.deepEqual(
    pozycje,
    [...pozycje].sort((a, b) => a - b),
    "kolumny ida w innej kolejnosci niz OTHER_PHASES",
  );
});

test("obaj wolajacy biora zapytania stad, a nie z wlasnej kopii", () => {
  for (const plik of [
    "server/lib/frozenPhases.js",
    "server/routes/eventSummary.js",
  ]) {
    const tresc = zrodlo(plik);

    assert.ok(
      tresc.includes("phaseDataQueries.js"),
      `${plik} nie siega po wspolny modul`,
    );

    // Kopia wrocilaby wlasnie tak: wklejonym SELECT-em po tych tabelach.
    // eventSummary ma wlasne, WEZSZE warianty (z active = 1 i z user_id),
    // wiec nie da sie szukac samej nazwy tabeli - szukamy sumy typow
    // i wynikow, ktora jest wylacznie w tym wspolnym zapytaniu.
    assert.ok(
      !tresc.includes("FROM playoffs_predictions WHERE event_id = ?)\n"),
      `${plik} ma z powrotem wlasna kopie licznikow`,
    );
  }
});
