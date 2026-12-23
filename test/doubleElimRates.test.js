// Stawki fazy double elimination: dwie zamiast jednej.
//
// Do 15 grudnia 2026 oba finały drabinki płaciły po 1 pkt. Zmierzone na IEM
// Kraków 2026 - jedynym turnieju, w którym ta faza w ogóle się rozliczyła,
// 67 typujących, tylko odczyt produkcji:
//
//   Upper Final A   39/134 = 29%        Lower Final A    8/134 =  6%
//   Upper Final B   60/134 = 45%        Lower Final B   50/134 = 37%
//
// Finał dolnej drabinki wymaga typu złożonego - drużyna musi najpierw
// przegrać, a potem odbić się dolną drabinką - i trafiano go nawet
// pięciokrotnie rzadziej przy tej samej stawce.
//
// CZEGO PILNUJE TEN PLIK. Trzy rzeczy psują się tu BEZ ŻADNEGO BŁĘDU:
//
//   1. slot dolny policzony stawką górną (albo odwrotnie) - obie są
//      liczbami, więc zamiana nie wywraca niczego, tylko daje inny ranking,
//   2. liczenie czytające stawki DZISIEJSZE zamiast stawek TEGO turnieju -
//      przepisuje zamknięty wynik Krakowa ze 157 pkt na 215,
//   3. strona mnożąca trafienia Krakowa przez dzisiejsze 2 pkt obok sumy
//      wziętej z bazy, czyli dwie różne liczby na jednym ekranie.
//
// Żadnej z nich nie widać na ekranie jako awarii - widać je jako punkty.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SCORING = require("../rules/scoring");
const HISTORIA = require("../rules/scoringHistory");

const MODUL_FRONTU = "../web/src/lib/scoring.js";

function zrodlo(...czesci) {
  return fs
    .readFileSync(path.join(__dirname, "..", ...czesci), "utf8")
    .replace(/\r\n/g, "\n");
}

// Blok liczący fazę double elimination, wycięty z calculateScores.
// Reszta pliku liczy inne fazy tymi samymi nazwami zmiennych.
function blokDoubleElim() {
  const kod = zrodlo("handlers", "matches", "calculateScores.js");

  const start = kod.indexOf("DELETE FROM doubleelim_scores");
  const koniec = kod.indexOf("INSERT INTO doubleelim_scores");

  assert.ok(start > 0 && koniec > start, "nie znalazlem bloku double elimination");

  return kod.slice(start, koniec);
}

// --- same stawki -----------------------------------------------------------

test("dolny finał jest wart wiecej niz gorny", () => {
  // Cala tresc zmiany. Gdyby ktos zrownal je z powrotem, faza wraca do stanu,
  // w ktorym slot trafiany przez 6% stawki placi tyle samo, co trafiany
  // przez 45%.
  assert.ok(
    SCORING.DOUBLE_ELIM.LOWER_FINAL > SCORING.DOUBLE_ELIM.UPPER_FINAL,
    "finał dolnej drabinki przestal byc wyzej platny",
  );
});

test("stawka za dolny finał nie urosla ponad zmierzone 2 pkt", () => {
  // Nie jest to kosmetyczny limit. Typ fazowy pokrywa sie z punktami tej
  // samej osoby za pojedyncze mecze TEJ SAMEJ fazy tylko w 0,32 (korelacja
  // rang, 79 osob na produkcji). Dokladanie wagi czemus tak slabo
  // powiazanemu z umiejetnoscia robi turniej mniej sprawiedliwym, nie
  // bardziej - warianty 1/3, 2/3 i 2/5 byly policzone i odrzucone wlasnie
  // z tego powodu, a nie dlatego, ze "2 wyglada ladniej".
  assert.equal(SCORING.DOUBLE_ELIM.UPPER_FINAL, 1);
  assert.equal(SCORING.DOUBLE_ELIM.LOWER_FINAL, 2);
});

test("stara nazwa stawki ZNIKNELA, a nie zostala obok nowych", () => {
  // CORRECT_PICK zostawione obok UPPER_FINAL i LOWER_FINAL byloby trzecia
  // stawka tej samej fazy - i to ta, ktora czytalby kod niezaktualizowany.
  assert.equal(
    SCORING.DOUBLE_ELIM.CORRECT_PICK,
    undefined,
    "DOUBLE_ELIM.CORRECT_PICK nadal istnieje",
  );
});

// --- regulamin TEGO turnieju ----------------------------------------------

test("turnieje starych zasad licza oba finały po tyle samo", () => {
  // IEM Krakow 2026 ma id 88 i naliczyl 157 pkt przy obu finalach po 1 pkt.
  // 103 to pierwsze id za progiem.
  for (const id of [88, 102]) {
    const zasady = SCORING.zasadyDlaTurnieju(id);

    assert.equal(
      zasady.DOUBLE_ELIM.LOWER_FINAL,
      zasady.DOUBLE_ELIM.UPPER_FINAL,
      `turniej ${id} dostal nowa stawke za dolny finał`,
    );
    assert.equal(zasady.DOUBLE_ELIM.LOWER_FINAL, 1);
  }

  assert.equal(SCORING.zasadyDlaTurnieju(103).DOUBLE_ELIM.LOWER_FINAL, 2);
});

test("brak id turnieju daje stare zasady, a nie nowa stawke", () => {
  // Ta sama strona bezpieczna, co przy bonusach: pomylka w nowym miejscu
  // nie moze po cichu DODAC nikomu punktow.
  for (const brak of [null, undefined, "nie-liczba", NaN]) {
    assert.equal(
      SCORING.zasadyDlaTurnieju(brak).DOUBLE_ELIM.LOWER_FINAL,
      1,
      `${String(brak)} przepuscilo nowa stawke`,
    );
  }
});

// --- liczenie punktow ------------------------------------------------------

test("liczenie fazy bierze stawki TEGO turnieju, nie dzisiejsze", () => {
  // To jest ten blad, ktory przepisuje zamkniety ranking. Blokada turniejow
  // zarchiwizowanych lapie go dzisiaj jako pierwsza, ale ona odpowiada na
  // pytanie CZY przeliczac - nie CZYM.
  const blok = blokDoubleElim();

  assert.ok(
    blok.includes("SCORING.zasadyDlaTurnieju(eventId)"),
    "blok double elimination nie pyta o regulamin turnieju",
  );

  assert.equal(
    /SCORING\.DOUBLE_ELIM/.test(blok),
    false,
    "blok czyta plaskie SCORING.DOUBLE_ELIM, czyli stawki na dzis",
  );
});

test("kazdy slot liczy sie stawka SWOJEJ polowki drabinki", () => {
  // Zamiana UPPER_FINAL z LOWER_FINAL nie daje bledu - obie sa liczbami.
  // Daje inny ranking i nic wiecej.
  //
  // KSZTALT ZMIENILA MIGRACJA 0018. Liczenie szlo czterema wypisanymi
  // blokami `cleanList(p.upper_final_a)`; od migracji idzie petla po
  // slotach, bo format moze miec inne. Parowanie slotu ze stawka jego
  // polowki przeniosło sie do tablicy domyslnych i tu jest sprawdzane.
  const pary = [...blokDoubleElim().matchAll(
    /(\w+): zasady\.DOUBLE_ELIM\.(\w+),/g,
  )].map((m) => [m[1], m[2]]);

  assert.deepEqual(pary, [
    ["upperFinalA", "UPPER_FINAL"],
    ["lowerFinalA", "LOWER_FINAL"],
    ["upperFinalB", "UPPER_FINAL"],
    ["lowerFinalB", "LOWER_FINAL"],
  ]);
});

test("typ i wynik fazy czytane przez doubleElimPicks, nie z kolumn", () => {
  // Gdyby liczenie dalej czytalo `p.upper_final_a` wprost, slot o nowym
  // kluczu nie mialby skad wziac typu i liczylby sie po zero - bez bledu.
  const blok = blokDoubleElim();

  assert.match(blok, /const typ = czytajTypy\(p\);/);
  assert.match(blok, /const wynikFazy = czytajTypy\(correct\);/);

  for (const kolumna of [
    "p.upper_final_a",
    "p.lower_final_a",
    "correct.upper_final_a",
    "correct.lower_final_b",
  ]) {
    assert.equal(
      blok.includes(kolumna),
      false,
      `liczenie dalej siega po kolumne ${kolumna}`,
    );
  }
});

test("slot bez stawki jest GLOSNY, a nie liczony po cichu po zero", () => {
  // Cicho przyznane zero wyglada dokladnie tak samo, jak uczciwie
  // nietrafiony typ - i nikt by sie nie dowiedzial, ze format ma slot,
  // ktorego nikt nie wycenil.
  const blok = blokDoubleElim();

  assert.match(
    blok,
    /if \(domyslna === undefined && !Number\.isFinite\(slot\.punkty\)\) \{\s*\n\s*logWarn\(/,
    "slot bez stawki nie jest nigdzie zglaszany",
  );
});

test("arytmetyka obu regulaminow na tym samym typie", () => {
  // Trafienie po jednym finale w kazdej polowce: dwa gorne i dwa dolne.
  const zasadyStare = SCORING.zasadyDlaTurnieju(88).DOUBLE_ELIM;
  const zasadyNowe = SCORING.zasadyDlaTurnieju(103).DOUBLE_ELIM;

  const policz = (z, gorne, dolne) =>
    gorne * z.UPPER_FINAL + dolne * z.LOWER_FINAL;

  // Komplet 8 trafien: dawniej 8 pkt, dzis 12.
  assert.equal(policz(zasadyStare, 4, 4), 8);
  assert.equal(policz(zasadyNowe, 4, 4), 12);

  // Najlepszy wynik Krakowa to 5 z 8. Gdyby te piec trafien stalo
  // w samych gornych finalach, nowy regulamin nie dalby ani punktu wiecej -
  // podwyzka dotyczy WYLACZNIE dolnych.
  assert.equal(policz(zasadyNowe, 4, 0), policz(zasadyStare, 4, 0));
});

// --- historia regulaminow --------------------------------------------------

test("Krakow ma wpis o dawnej stawce za dolny finał", () => {
  // Bez tego wpisu pointsForEvent nie ma skad wziac dawnej stawki i po cichu
  // wraca do dzisiejszej - czyli strona Krakowa mnozy tamte trafienia przez 2.
  const wpis = HISTORIA.find((r) =>
    r.changes.some((z) => z.path === "DOUBLE_ELIM.LOWER_FINAL"),
  );

  assert.ok(wpis, "zaden dawny regulamin nie mowi o stawce za dolny finał");

  assert.equal(
    wpis.changes.find((z) => z.path === "DOUBLE_ELIM.LOWER_FINAL").was,
    1,
    "dawna stawka za dolny finał nie zgadza sie z tym, co naliczono",
  );

  assert.deepEqual(
    wpis.events.map((e) => e.slug),
    ["iem-krakow-2026"],
    "na liscie stoi turniej, w ktorym ta faza nigdy sie nie rozliczyla",
  );
});

test("dawna stawka zgadza sie z regulaminem Krakowa w kodzie", () => {
  // Historia tylko OPOWIADA o tym, co liczy zasadyDlaTurnieju. Rozjazd tych
  // dwoch znaczy, ze strona mowi co innego, niz policzyl bot - dokladnie ten
  // sam warunek, ktory scoringContract stawia liscie turniejow sprzed bonusow.
  const wpis = HISTORIA.find((r) =>
    r.changes.some((z) => z.path === "DOUBLE_ELIM.LOWER_FINAL"),
  );

  assert.equal(
    wpis.changes.find((z) => z.path === "DOUBLE_ELIM.LOWER_FINAL").was,
    SCORING.zasadyDlaTurnieju(88).DOUBLE_ELIM.LOWER_FINAL,
  );
});

// --- stawka dla konkretnego turnieju (front) -------------------------------

test("pointsForEvent oddaje dawna stawke turniejowi z historii", async () => {
  const { pointsForEvent } = await import(MODUL_FRONTU);

  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "iem-krakow-2026", "DOUBLE_ELIM.LOWER_FINAL"),
    1,
    "Krakow dostal dzisiejsza stawke zamiast swojej",
  );

  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "jakis-nowy-turniej", "DOUBLE_ELIM.LOWER_FINAL"),
    2,
    "turniej spoza historii nie dostal dzisiejszej stawki",
  );
});

test("pointsForEvent szuka po SCIEZCE, nie po samym turnieju", async () => {
  // Krakow stoi w DWOCH dawnych regulaminach naraz: w tym o bonusach i w tym
  // o stawce za dolny finał. Dopasowanie do pierwszego wpisu z jego slugiem
  // oddawaloby stawke z nie tego regulaminu.
  const { pointsForEvent } = await import(MODUL_FRONTU);

  const wpisy = HISTORIA.filter((r) =>
    r.events.some((e) => e.slug === "iem-krakow-2026"),
  );

  assert.ok(wpisy.length > 1, "Krakow przestal stac w dwoch regulaminach");

  // Stawka z jednego regulaminu i stawka z drugiego - obie wlasne.
  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "iem-krakow-2026", "MATCH.EXACT_SERIES"),
    0,
  );
  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "iem-krakow-2026", "DOUBLE_ELIM.LOWER_FINAL"),
    1,
  );

  // A stawka, ktorej zaden z nich nie zmienial, zostaje dzisiejsza.
  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "iem-krakow-2026", "DOUBLE_ELIM.UPPER_FINAL"),
    SCORING.DOUBLE_ELIM.UPPER_FINAL,
  );
});

test("pointsForEvent znosi brak turnieju i brak historii", async () => {
  // Komponent wola te funkcje, zanim odpowiedz z serwera dojdzie - wtedy nie
  // zna ani sluga, ani historii. Wyjatek wywalilby caly widok wyniku fazy.
  const { pointsForEvent } = await import(MODUL_FRONTU);

  for (const historia of [null, undefined, []]) {
    assert.equal(
      pointsForEvent(SCORING, historia, "iem-krakow-2026", "DOUBLE_ELIM.LOWER_FINAL"),
      2,
    );
  }

  for (const slug of [null, undefined, ""]) {
    assert.equal(
      pointsForEvent(SCORING, HISTORIA, slug, "DOUBLE_ELIM.LOWER_FINAL"),
      2,
    );
  }

  assert.equal(
    pointsForEvent(null, HISTORIA, "jakis-turniej", "DOUBLE_ELIM.LOWER_FINAL"),
    null,
  );
});

test("pointsForEvent odroznia dawne zero od braku stawki", async () => {
  // Zero jest prawdziwa dawna stawka - tak stały bonusy przed zmiana.
  // Potraktowanie go jak "nie znalazlem" pokazaloby na stronie Krakowa
  // dzisiejszy bonus, czyli obietnice punktow, ktorych tam nie naliczono.
  const { pointsForEvent } = await import(MODUL_FRONTU);

  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "iem-krakow-2026", "MAP.ORDER"),
    0,
  );

  assert.equal(
    pointsForEvent(SCORING, HISTORIA, "iem-krakow-2026", "NIE.MA_TAKIEJ"),
    null,
  );
});

// --- strona wyniku fazy ----------------------------------------------------

test("wynik fazy bierze stawke DLA TURNIEJU, a nie dzisiejsza", () => {
  // PhaseResults pokazuje obok siebie dwie liczby: sume z bazy i dopisek
  // "· X pkt" policzony ze stawki. Dopoki stawki faz sie nie zmienialy, obie
  // zawsze sie zgadzaly i pointsAt wystarczal. Od tej zmiany juz nie.
  const kod = zrodlo("web", "src", "components", "PhaseResults.jsx");

  assert.ok(
    kod.includes("pointsForEvent("),
    "wynik fazy nie pyta juz o stawke dla turnieju",
  );

  assert.equal(
    /pointsAt\(/.test(kod),
    false,
    "wynik fazy znowu liczy dopisek dzisiejsza stawka",
  );

  // Slug turnieju MUSI tam trafic - bez niego funkcja zawsze wraca do
  // dzisiejszej stawki i cala zmiana jest dekoracja.
  assert.match(
    kod,
    /pointsForEvent\(\s*stawki,\s*historia,\s*dane\?\.event\?\.slug/,
    "do pointsForEvent nie idzie slug turnieju",
  );
});

test("strona pobiera historie razem ze stawkami", () => {
  // Jedna odpowiedz serwera niesie oba pola. Pobranie samych stawek zostawia
  // historie pusta, czyli znowu dzisiejsza stawke dla kazdego turnieju.
  const kod = zrodlo("web", "src", "components", "PhaseResults.jsx");

  assert.match(kod, /setHistoria\(punktacja\?\.history \?\? \[\]\)/);
});

test("kazdy wiersz na stronie liczy sie stawka swojej polowki", () => {
  // To samo, co w liczeniu punktow, tylko po stronie ekranu. Zamiana nie daje
  // bledu, daje inny dopisek przy tej samej liczbie trafien.
  const kod = zrodlo("web", "src", "components", "PhaseResults.jsx");

  const pary = [...kod.matchAll(
    /poprawne=\{results\.(\w+)\}\s*punktyZa=\{punkty\("DOUBLE_ELIM\.(\w+)"\)\}/g,
  )].map((m) => [m[1], m[2]]);

  assert.deepEqual(pary, [
    ["upper_final_a", "UPPER_FINAL"],
    ["lower_final_a", "LOWER_FINAL"],
    ["upper_final_b", "UPPER_FINAL"],
    ["lower_final_b", "LOWER_FINAL"],
  ]);
});

test("tabela zasad pokazuje OBIE stawki, a nie jedna za wszystko", async () => {
  // Jeden wiersz "kazdy trafiony typ" przy dwoch roznych stawkach pokazuje
  // jedna z nich i milczy o drugiej.
  const { SECTIONS } = await import(MODUL_FRONTU);

  const sekcja = SECTIONS.find((s) => s.key === "doubleelim");

  assert.ok(sekcja, "zniknela sekcja double elimination");

  assert.deepEqual(
    sekcja.rows.map((z) => z.path),
    ["DOUBLE_ELIM.UPPER_FINAL", "DOUBLE_ELIM.LOWER_FINAL"],
  );
});

test("zniknal napis o jednej stawce za kazdy typ", async () => {
  // scoring.anyCorrect.label opisywal stan sprzed podzialu i po nim nie ma
  // juz czego nazywac. Zostawiony w slownikach jest martwym napisem, ktory
  // przy nastepnej zmianie wyglada jak klucz do uzycia.
  const { SLOWNIKI } = await import("../web/src/i18n/index.js");

  for (const [kod, slownik] of Object.entries(SLOWNIKI)) {
    assert.equal(
      "scoring.anyCorrect.label" in slownik,
      false,
      `${kod}: zostal martwy napis scoring.anyCorrect.label`,
    );
  }
});
