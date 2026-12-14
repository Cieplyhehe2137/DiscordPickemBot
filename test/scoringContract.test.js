// Umowa miedzy rules/scoring.js a frontem.
//
// rules/scoring.js opisuje sam siebie jako jedyne zrodlo stalych punktowych.
// Przez dluzszy czas nim nie byl: te same jedenascie liczb stalo wpisanych
// wprost w web/src/components/PhaseResults.jsx. Naglowek rules/scoring.js
// opisuje, jak konczy sie taki uklad - plik pokazywal regulamin, ktorego bot
// nie stosowal (Swiss 4/4/2 zamiast 3/3/1, Playoffs 1/2/3/2 zamiast 2/3/5/2).
//
// Rozjazd stawek nie daje bledu ani wpisu w logach. Daje ekran z inna liczba
// punktow niz ranking, wiec wychodzi dopiero z reklamacji gracza. Te testy sa
// jedynym miejscem, ktore go widzi.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SCORING = require("../rules/scoring");

const MODUL = "../web/src/lib/scoring.js";

const PHASE_RESULTS = path.join(
  __dirname,
  "..",
  "web",
  "src",
  "components",
  "PhaseResults.jsx",
);

// Wszystkie stawki z regulaminu jako plaskie sciezki "KATEGORIA.KLUCZ".
function sciezkiRegulaminu() {
  const wynik = [];

  for (const [kategoria, stawki] of Object.entries(SCORING)) {
    for (const klucz of Object.keys(stawki)) {
      wynik.push(`${kategoria}.${klucz}`);
    }
  }

  return wynik;
}

// --- pointsAt --------------------------------------------------------------

test("pointsAt odroznia zero od braku stawki", async () => {
  // To jest cala trudnosc tej funkcji. MAP.MISS wynosi zero i jest prawdziwa
  // pozycja regulaminu, wiec "nie znalazlem" nie moze zwrocic tej samej
  // wartosci - inaczej literowka w nazwie klucza wyswietla sie na stronie
  // jako regulaminowe 0 pkt, czyli jako informacja zamiast jako brak.
  const { pointsAt } = await import(MODUL);

  assert.equal(pointsAt(SCORING, "MAP.MISS"), 0);
  assert.equal(pointsAt(SCORING, "MAP.NIE_MA_TAKIEGO"), null);
  assert.equal(pointsAt(SCORING, "NIE_MA.WCALE"), null);
});

test("pointsAt znosi brak calej punktacji", async () => {
  // Strona wola ta funkcje zanim odpowiedz z serwera dojdzie, a PhaseResults
  // takze wtedy, gdy strzal po punktacje sie nie udal. Wyjatek w tym miejscu
  // wywalilby caly widok wyniku fazy.
  const { pointsAt } = await import(MODUL);

  assert.equal(pointsAt(null, "MAP.EXACT"), null);
  assert.equal(pointsAt(undefined, "MAP.EXACT"), null);
  assert.equal(pointsAt({}, "MAP.EXACT"), null);
});

// --- tabela na stronie -----------------------------------------------------

test("kazda pozycja tabeli wskazuje na istniejaca stawke", async () => {
  const { SECTIONS, pointsAt } = await import(MODUL);

  for (const sekcja of SECTIONS) {
    for (const zasada of sekcja.rows) {
      assert.notEqual(
        pointsAt(SCORING, zasada.path),
        null,
        `sekcja "${sekcja.key}": ${zasada.path} nie istnieje w rules/scoring.js`,
      );
    }
  }
});

test("zadna stawka z regulaminu nie zostaje poza strona", async () => {
  // Kierunek odwrotny do poprzedniego testu. Bez niego stawka dopisana do
  // rules/scoring.js po prostu nie pojawia sie na stronie z zasadami i nic
  // tego nie zglasza - regulamin znowu zaczyna byc niepelny, tylko inaczej.
  const { SECTIONS } = await import(MODUL);

  const pokazane = new Set(
    SECTIONS.flatMap((sekcja) => sekcja.rows.map((zasada) => zasada.path)),
  );

  for (const sciezka of sciezkiRegulaminu()) {
    assert.ok(
      pokazane.has(sciezka),
      `${sciezka} jest w rules/scoring.js, ale nie ma go w SECTIONS`,
    );
  }
});

// --- wyniki fazy -----------------------------------------------------------

test("wyniki fazy nie maja wpisanej ani jednej stawki", async () => {
  // Dokladnie ten zapis stal tu wczesniej: punktyZa={4}, punktyZa={2},
  // punktyZa={3}, punktyZa={1} - jedenascie liczb bedacych druga kopia
  // regulaminu. Ten test jest jedynym, co powstrzymuje powrot takiej kopii.
  const kod = fs.readFileSync(PHASE_RESULTS, "utf8");

  const wpisane = kod.match(/punktyZa=\{\d+\}/g);

  assert.equal(
    wpisane,
    null,
    `stawki wpisane wprost zamiast z serwera: ${(wpisane || []).join(", ")}`,
  );
});

test("kazda stawka w wynikach fazy wskazuje na istniejaca pozycje", async () => {
  // Nazwa klucza jest tu zwyklym napisem, wiec literowka nie daje bledu -
  // daje wiersz bez dopisku o punktach, ktory wyglada jak faza bez punktacji.
  const { pointsAt } = await import(MODUL);

  const kod = fs.readFileSync(PHASE_RESULTS, "utf8");

  const uzyte = [...kod.matchAll(/punkty\("([^"]+)"\)/g)].map((m) => m[1]);

  assert.ok(uzyte.length > 0, "nie znalazlem ani jednego odczytu stawki");

  for (const sciezka of uzyte) {
    assert.notEqual(
      pointsAt(SCORING, sciezka),
      null,
      `${sciezka} nie istnieje w rules/scoring.js`,
    );
  }
});

// --- Regulaminy juz nieobowiazujace ----------------------------------------

test("kazda zmiana w historii wskazuje na istniejaca pozycje tabeli", async () => {
  // Literowka w sciezce nie daje bledu - daje wiersz, ktory po cichu znika
  // z sekcji "co obowiazywalo wczesniej". Czyli dokladnie ten sam rodzaj
  // milczacej straty, ktorego pilnuje ten plik przy biezacych stawkach.
  const HISTORIA = require("../rules/scoringHistory");
  const { SECTIONS } = await import(MODUL);

  const znane = new Set(SECTIONS.flatMap((s) => s.rows.map((r) => r.path)));

  for (const regulamin of HISTORIA) {
    for (const zmiana of regulamin.changes) {
      assert.ok(
        znane.has(zmiana.path),
        `${regulamin.id}: sciezka "${zmiana.path}" nie ma odpowiednika w SECTIONS`,
      );
    }
  }
});

test("historia opisuje ZMIANY, a nie powtarza dzisiejszych stawek", async () => {
  // Wpis, ktory mowi to samo co dzisiejsza tabela, nie jest historia -
  // jest druga kopia biezacych stawek i to on rozjedzie sie jako pierwszy.
  //
  // Wyjatek: MAP.EXACT zostaje w liscie mimo tej samej wartosci, bo bez
  // niego sekcja mowilaby, ze mapy dawaly 0 pkt za wszystko. Dlatego test
  // wymaga, zeby CO NAJMNIEJ JEDNA pozycja regulaminu byla inna.
  const HISTORIA = require("../rules/scoringHistory");
  const { pointsAt } = await import(MODUL);

  for (const regulamin of HISTORIA) {
    const rozne = regulamin.changes.filter(
      (z) => z.was !== pointsAt(SCORING, z.path),
    );

    assert.ok(
      rozne.length > 0,
      `${regulamin.id}: zaden wiersz nie rozni sie od dzisiejszych stawek`,
    );
  }
});

test("kazdy regulamin mowi, ktorych turniejow dotyczy", async () => {
  // Bez tego sekcja brzmi "kiedys bylo inaczej" i nie da sie sprawdzic
  // wlasnego wyniku - a po to ona jest.
  const HISTORIA = require("../rules/scoringHistory");

  for (const regulamin of HISTORIA) {
    assert.ok(regulamin.id, "regulamin bez identyfikatora");
    assert.ok(regulamin.events?.length > 0, `${regulamin.id}: pusta lista turniejow`);

    for (const e of regulamin.events) {
      assert.ok(e.slug, `${regulamin.id}: turniej bez sluga`);
      assert.ok(e.name, `${regulamin.id}: turniej bez nazwy`);
    }
  }
});

test("buildScoringHistory sklada dawna stawke z dzisiejsza", async () => {
  const { buildScoringHistory } = await import(MODUL);

  const [regulamin] = buildScoringHistory(
    [
      {
        id: "x",
        events: [{ slug: "e", name: "E" }],
        changes: [{ path: "MATCH.WINNER", was: 4 }],
      },
    ],
    { MATCH: { WINNER: 2 } },
  );

  assert.equal(regulamin.changes[0].was, 4);
  assert.equal(regulamin.changes[0].now, 2);
  assert.equal(regulamin.changes[0].labelKey, "scoring.matchWinner.label");
});

test("zmiana bez odpowiednika w tabeli jest pomijana, a nie pokazywana bez nazwy", async () => {
  const { buildScoringHistory } = await import(MODUL);

  const wynik = buildScoringHistory(
    [{ id: "x", events: [{ slug: "e", name: "E" }], changes: [{ path: "NIE.MA", was: 9 }] }],
    SCORING,
  );

  assert.deepEqual(wynik, [], "regulamin bez czytelnych wierszy nie jest sekcja");
});

test("brak historii to pusta lista, a nie wywrotka", async () => {
  const { buildScoringHistory } = await import(MODUL);

  for (const wejscie of [[], null, undefined]) {
    assert.deepEqual(buildScoringHistory(wejscie, SCORING), []);
  }

  // Brak stawek biezacych tez nie moze wywrocic strony - "dzis" jest
  // wtedy nieznane, ale "wtedy" nadal ma sens.
  const [r] = buildScoringHistory(
    [{ id: "x", events: [{ slug: "e", name: "E" }], changes: [{ path: "MATCH.WINNER", was: 4 }] }],
    null,
  );

  assert.equal(r.changes[0].was, 4);
  assert.equal(r.changes[0].now, null);
});

test("druga stawka tej samej pozycji przechodzi razem z opisem", async () => {
  // W Cologne sam trafiony zwyciezca dawal co innego niz zwyciezca
  // z dokladnym wynikiem - jedna liczba nie opisuje tamtej reguly.
  const { buildScoringHistory } = await import(MODUL);

  const [r] = buildScoringHistory(
    [
      {
        id: "x",
        events: [{ slug: "e", name: "E" }],
        changes: [
          {
            path: "MATCH.WINNER",
            was: 4,
            alsoKey: "scoringHistory.cologne.seriesWinnerOnly",
            alsoValue: 1,
          },
        ],
      },
    ],
    SCORING,
  );

  assert.equal(r.changes[0].alsoValue, 1);
  assert.equal(r.changes[0].alsoKey, "scoringHistory.cologne.seriesWinnerOnly");
});

test("kazdy klucz napisu z historii istnieje w slowniku", async () => {
  // alsoKey trafia prosto do t(). Literowka pokazalaby graczowi goly klucz -
  // dokladnie to, co wyszlo przy chart.empty.
  const HISTORIA = require("../rules/scoringHistory");
  const { SLOWNIKI } = await import("../web/src/i18n/index.js");

  for (const regulamin of HISTORIA) {
    for (const zmiana of regulamin.changes) {
      if (!zmiana.alsoKey) continue;

      assert.ok(
        zmiana.alsoKey in SLOWNIKI.pl,
        `brak napisu "${zmiana.alsoKey}" w slowniku`,
      );
    }
  }
});

test("kazdy klucz napisu z tabeli istnieje w slowniku", async () => {
  // Test wyzej pilnuje kluczy z HISTORII, a tabela na dzis nie byla pilnowana
  // wcale - mimo ze jej klucze ida do t() dokladnie tak samo. Literowka w
  // labelKey nie daje bledu: wiersz regulaminu pokazuje wtedy goly
  // "scoring.mapOrder.labl" obok prawdziwej stawki, czyli wyglada na
  // zepsuta nazwe zasady, a nie na brak tlumaczenia.
  const { SECTIONS } = await import(MODUL);
  const { SLOWNIKI } = await import("../web/src/i18n/index.js");

  const klucze = SECTIONS.flatMap((sekcja) => [
    sekcja.titleKey,
    sekcja.leadKey,
    ...sekcja.rows.flatMap((zasada) => [
      zasada.labelKey,
      zasada.hintKey,
      zasada.noteKey,
    ]),
  ]);

  // null i undefined sa dozwolone: wiersz bez podpowiedzi i bez przypisu to
  // stan normalny, patrz MAP.DIFF_2.
  for (const klucz of klucze.filter(Boolean)) {
    assert.ok(klucz in SLOWNIKI.pl, `brak napisu "${klucz}" w slowniku`);
  }
});

test("cena nieobecnosci bierze stawke z rules, a nie z wlasnej kopii", () => {
  // server/lib/absence.js mnozy trafienia tlumu przez stawke za zwyciezce
  // serii. Wpisanie jej tam na sztywno dawaloby DRUGIE miejsce, w ktorym
  // trzeba pamietac o zmianie regulaminu - a rozjazd stawek nie daje bledu
  // ani wpisu w logach, tylko ekran z inna liczba punktow niz ranking.
  const modul = fs.readFileSync(
    path.join(__dirname, "..", "server", "lib", "absence.js"),
    "utf8",
  );

  // Stawka wchodzi wylacznie parametrem.
  assert.ok(
    modul.includes("pointsPerWinner"),
    "absence.js nie przyjmuje juz stawki z zewnatrz",
  );

  // I nie ma w nim zadnej liczby mnozacej trafienia.
  const podejrzane = modul.match(/tlumTrafil\s*\*\s*\d/);

  assert.equal(
    podejrzane,
    null,
    `absence.js mnozy przez liczbe wpisana wprost: ${podejrzane && podejrzane[0]}`,
  );

  const trasa = fs.readFileSync(
    path.join(__dirname, "..", "server", "routes", "playerProfile.js"),
    "utf8",
  );

  assert.ok(
    trasa.includes("scoring?.MATCH?.WINNER"),
    "trasa profilu nie podaje juz stawki z rules/scoring.js",
  );
});

test("trudnosc trafien bierze stawke z rules, a nie z wlasnej kopii", () => {
  // To samo, co przy cenie nieobecnosci: server/lib/matchDifficulty.js
  // wycenia trafienia zarobione stawka za zwyciezce serii.
  const modul = fs.readFileSync(
    path.join(__dirname, "..", "server", "lib", "matchDifficulty.js"),
    "utf8",
  );

  assert.ok(
    modul.includes("pointsPerWinner"),
    "matchDifficulty.js nie przyjmuje juz stawki z zewnatrz",
  );

  const podejrzane = modul.match(/zarobione\s*\*\s*\d/);

  assert.equal(
    podejrzane,
    null,
    `matchDifficulty.js mnozy przez liczbe wpisana wprost: ${
      podejrzane && podejrzane[0]
    }`,
  );
});

test("prog oczywistego ma JEDNO zrodlo - modul, nie zapytanie", () => {
  // Profil gracza liczy miejsce w polu osobnym zapytaniem, ktore musi
  // klasyfikowac mecze DOKLADNIE tak samo, co kafelek obok. Wpisanie progow
  // do SQL-a dawaloby dwie reguly, ktore rozjada sie bez zadnego bledu:
  // ekran pokazywalby "39 oczywistych" i miejsce policzone wedlug innych
  // trzydziestu dziewieciu.
  //
  // Czytana jest lib/playerProfileQueries.js, a nie routes/playerProfile.js:
  // cala fala zapytan profilu wyszla z pliku tras, bo z odpowiedzia HTTP nie
  // miala nic wspolnego. Warunek jest ten sam, zmienil sie tylko plik.
  const zapytania = fs.readFileSync(
    path.join(__dirname, "..", "server", "lib", "playerProfileQueries.js"),
    "utf8",
  );

  assert.ok(
    zapytania.includes("[MIN_GLOSUJACYCH, PROG_OCZYWISTEGO, slug, slug]"),
    "zapytanie o pole nie bierze juz progow z lib/matchDifficulty.js",
  );

  // Zadnej z tych liczb nie ma w SQL-u wprost. Koniec szukamy OD poczatku
  // tego zapytania, bo "GROUP BY user_id" stoi w tym pliku takze wyzej.
  const poczatek = zapytania.indexOf("TRAFIENIA CAŁEGO POLA");
  const zapytanie = zapytania.slice(
    poczatek,
    zapytania.indexOf("GROUP BY user_id", poczatek),
  );

  assert.ok(zapytanie.length > 0, "nie znalazlem zapytania o trafienia pola");

  for (const liczba of ["20", "85"]) {
    assert.equal(
      zapytanie.includes(`>= ${liczba}`),
      false,
      `prog ${liczba} wpisany wprost w zapytaniu`,
    );
  }
});

/* ============================================================
   SKAD ZNAMY DAWNE STAWKI
   ============================================================ */

// ZGLOSZONE: strona nie mowila ani slowa o tym, ze Singapur, EPL i Krakow
// rozliczyly sie BEZ trzech bonusow - punktu za dokladny wynik serii, punktu
// za zwyciezce mapy i dwoch za kolejnosc map. Tabela na stronie obiecywala je
// kazdemu, kto patrzyl na wynik tamtych turniejow.
//
// CZYM TO MOZE SIE ZEPSUC, a czego nie widac na ekranie:
//
//   nowy turniej dopisany do tej listy -> regulamin klamie o turnieju, ktory
//       bonusy DOSTAL (prog stoi w rules/scoring.js, nie tutaj),
//   wspolny przypis pod kazdym wpisem -> drugi regulamin mowi, ze jego
//       stawki sa "odtworzone z naliczonych punktow", a one wynikaja
//       z przelacznika w kodzie,
//   Budapeszt dopisany do listy -> tam nie ma ANI JEDNEGO wiersza
//       w match_points, wiec zadna z tych stawek nigdy sie tam nie policzyla.

test("kazdy dawny regulamin mowi, skad znamy jego stawki", async () => {
  const HISTORIA = require("../rules/scoringHistory");
  const { SLOWNIKI } = await import("../web/src/i18n/index.js");

  for (const regulamin of HISTORIA) {
    assert.ok(
      regulamin.noteKey,
      `${regulamin.id}: brak przypisu, skad znamy te stawki`,
    );

    assert.ok(
      regulamin.noteKey in SLOWNIKI.pl,
      `brak napisu "${regulamin.noteKey}" w slowniku`,
    );
  }
});

test("przypisy dawnych regulaminow SIE NIE POWTARZAJA", () => {
  // Jeden napis pod dwoma roznymi regulaminami znaczy, ze ktoremus
  // przypisano nie to pochodzenie stawek.
  const HISTORIA = require("../rules/scoringHistory");

  const klucze = HISTORIA.map((r) => r.noteKey);

  assert.equal(
    new Set(klucze).size,
    klucze.length,
    "dwa regulaminy maja ten sam przypis o pochodzeniu stawek",
  );
});

test("regulamin sprzed bonusow zeruje DOKLADNIE trzy stawki", () => {
  const HISTORIA = require("../rules/scoringHistory");

  const wpis = HISTORIA.find((r) => r.id === "przed-bonusami");

  assert.ok(wpis, "zniknal wpis o turniejach sprzed bonusow");

  assert.deepEqual(
    wpis.changes.map((z) => [z.path, z.was]).sort(),
    [
      ["MAP.ORDER", 0],
      ["MAP.WINNER", 0],
      ["MATCH.EXACT_SERIES", 0],
    ],
    "to sa dokladnie te trzy nagrody, ktore dodano pozniej",
  );
});

test("lista turniejow sprzed bonusow zgadza sie z progiem w kodzie", () => {
  // Prog stoi w rules/scoring.js (OSTATNI_TURNIEJ_STARYCH_ZASAD) i to on
  // decyduje o punktach. Ta lista tylko OPOWIADA o tym samym - rozjazd
  // znaczy, ze strona mowi co innego, niz policzyl bot.
  const HISTORIA = require("../rules/scoringHistory");
  const { zasadyDlaTurnieju } = require("../rules/scoring");

  const wpis = HISTORIA.find((r) => r.id === "przed-bonusami");
  const slugi = wpis.events.map((e) => e.slug).sort();

  assert.deepEqual(slugi, [
    "epl-season24",
    "iem-krakow-2026",
    "pgl-major-singapore-2026",
  ]);

  // Id 102 to PGL Major Singapore - ostatni turniej starych zasad.
  // Turniej o tym id i starszy nie ma bonusow, nastepny juz je ma.
  assert.equal(zasadyDlaTurnieju(102).MATCH.EXACT_SERIES, 0);
  assert.equal(zasadyDlaTurnieju(103).MATCH.EXACT_SERIES, 1);
});

test("buildScoringHistory przepuszcza przypis regulaminu", async () => {
  const { buildScoringHistory } = await import(MODUL);

  const [regulamin] = buildScoringHistory(
    [
      {
        id: "x",
        events: [{ slug: "a", name: "A" }],
        noteKey: "scoringHistory.beforeBonuses.note",
        changes: [{ path: "MATCH.EXACT_SERIES", was: 0 }],
      },
    ],
    SCORING,
  );

  assert.equal(regulamin.noteKey, "scoringHistory.beforeBonuses.note");
});

test("strona bierze przypis Z REGULAMINU, a nie jeden na wszystkie", () => {
  const kod = fs
    .readFileSync(
      path.join(__dirname, "..", "web", "src", "pages", "ScoringPage.jsx"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(
    kod,
    /t\(regulamin\.noteKey\)/,
    "przypis znowu jest jeden na wszystkie dawne regulaminy",
  );

  // Naglowek sekcji ma stac RAZ, a nie przy kazdym regulaminie - przy dwoch
  // wpisach strona powtarzalaby ten sam tytul i wstep dwa razy pod rzad.
  assert.match(kod, /historia\.length > 0 && \(/);
});
