// Ruch pozycji w arkuszu z wynikami.
//
// Arkusz nie mial ani strzalek, ani kolumny z miejscem - strona miala to od
// dawna w widoku "dzien po dniu". Zgloszone: te same strzalki maja byc
// w pliku xlsx.
//
// CZEGO PILNUJE TEN PLIK. Trzy rzeczy psuja sie tu BEZ ZADNEGO BLEDU:
//
//   1. drugie liczenie "dnia po dniu" w bocie - rozjedzie sie z tabela na
//      stronie i nikt tego nie zglosi, bo obie beda wygladac sensownie,
//   2. brak danych pokazany jako zero - "=" znaczy "stal w miejscu",
//      a kreska "nie wiemy"; sklejenie ich klamie o 262 wierszach Krakowa,
//   3. wlasna kolumna z miejscem - czyli DRUGI ranking obok tego z
//      lib/tieBreak.js, dokladnie ten blad, ktory opisuje rankingOneSource.
//
// ZMIERZONE NA PRODUKCJI (2026-12-17, tylko odczyt): ruch da sie policzyc
// dla 2 z 5 turniejow - Singapur (106/106 meczow z godzina, 17 dni) i ESL
// (41/41, 8 dni). Krakow, Cologne i Budapeszt importowano i maja
// start_time_utc puste we WSZYSTKICH meczach.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  formatMovement,
  movementColor,
  loadDayMovement,
  KOLOR_GORA,
  KOLOR_DOL,
  BRAK,
  NOWY,
} = require("../utils/rankMovement");

const EKSPORT = path.join(
  __dirname,
  "..",
  "handlers",
  "admin",
  "exportClassification.js",
);

function zrodloEksportu() {
  return fs.readFileSync(EKSPORT, "utf8").replace(/\r\n/g, "\n");
}

/** Tresc bez komentarzy - naglowki cytuja zla wersje. */
function bezKomentarzy(kod) {
  return kod
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

// --- zamiana liczby na komorke --------------------------------------------

test("awans i spadek maja strzalke i liczbe miejsc", () => {
  assert.equal(formatMovement(1), "▲ 1");
  assert.equal(formatMovement(7), "▲ 7");
  assert.equal(formatMovement(-1), "▼ 1");
  assert.equal(formatMovement(-4), "▼ 4");
});

test("spadek pokazuje liczbe BEZ minusa", () => {
  // Minus obok strzalki w dol czyta sie jak podwojne zaprzeczenie, a przy
  // sortowaniu kolumny jako tekst "-4" i "4" trafiaja w inne miejsca.
  assert.equal(formatMovement(-4).includes("-"), false);
});

test("zero to BEZRUCH, a nie brak danych", () => {
  // "=" jest informacja: gracz byl wczoraj w rankingu i stoi tam, gdzie stal.
  assert.equal(formatMovement(0), "=");
  assert.notEqual(formatMovement(0), BRAK);
});

test("TRZY rodzaje braku znacza co innego", () => {
  // To jest cale sedno tego modulu. Sklejenie dwoch ostatnich dawaloby plik,
  // w ktorym kreska raz znaczy "wszedl dzis", a raz "tego turnieju nie da
  // sie policzyc".
  assert.equal(formatMovement(0), "=", "stal w miejscu");
  assert.equal(formatMovement(null), NOWY, "wczoraj nie byl w rankingu");
  assert.equal(formatMovement(undefined), BRAK, "nie wiemy nic");

  assert.equal(new Set(["=", NOWY, BRAK]).size, 3, "dwa z nich sie zrownaly");
});

test("smiec zamiast liczby daje kreske, a nie wywrotke", () => {
  // Komorka arkusza nie ma jak zglosic bledu - pokazalaby "NaN" albo
  // "undefined" jako wynik gracza.
  for (const smiec of [NaN, Infinity, -Infinity, "3", {}, []]) {
    assert.equal(
      formatMovement(smiec),
      BRAK,
      `${String(smiec)} nie dalo kreski`,
    );
  }
});

// --- kolor tla -------------------------------------------------------------

test("kolor dostaje tylko faktyczny ruch", () => {
  assert.equal(movementColor(2), KOLOR_GORA);
  assert.equal(movementColor(-2), KOLOR_DOL);

  // Pokolorowanie tych zrobiloby z braku danych wynik, a z bezruchu
  // zdarzenie.
  for (const brak of [0, null, undefined, NaN]) {
    assert.equal(movementColor(brak), null, `${String(brak)} dostal kolor`);
  }
});

test("zielen i czerwien sa TE SAME, co juz sa w arkuszu", () => {
  // Drugi zestaw kolorow na to samo znaczenie ("dobrze" / "zle") rozjezdza
  // sie przy pierwszej zmianie palety i nikt nie zauwaza, bo oba wygladaja
  // sensownie obok siebie.
  const kod = zrodloEksportu();

  assert.ok(
    kod.includes(`"${KOLOR_GORA}"`),
    "zielen ruchu nie wystepuje w palecie arkusza",
  );
  assert.ok(
    kod.includes(`"${KOLOR_DOL}"`),
    "czerwien ruchu nie wystepuje w palecie arkusza",
  );
});

// --- skad biora sie dane ---------------------------------------------------

test("brak turnieju albo puli nie wola bazy wcale", async () => {
  for (const wejscie of [
    { pool: null, slug: "x" },
    { pool: {}, slug: null },
    { pool: {}, slug: "" },
  ]) {
    const r = await loadDayMovement(wejscie);

    assert.equal(r.dostepne, false);
    assert.equal(r.powod, "BRAK_TURNIEJU");
    assert.equal(r.pozycje.size, 0);
  }
});

test("turniej bez dni oddaje pusta mape i powod, a nie wyjatek", async () => {
  // Pula, ktora na kazde pytanie oddaje zero wierszy - czyli turniej bez
  // meczow z godzina. Eksport musi wtedy wypelnic kolumne kreskami,
  // a nie przerwac generowanie calego pliku.
  const pustaPula = { query: async () => [[], []] };

  const r = await loadDayMovement({ pool: pustaPula, slug: "nie-ma-dni" });

  assert.equal(r.dostepne, false);
  assert.ok(r.powod, "brak powodu, wiec notatka w arkuszu nie ma co napisac");
  assert.equal(r.pozycje.size, 0);
  assert.equal(r.dzien, null);
});

test("klucze pozycji sa NAPISAMI", async () => {
  // user_id wraca z bazy raz jako string, raz jako liczba zaleznie od
  // tabeli. Mapa po surowej wartosci gubilaby trafienia bez bledu -
  // kolumna pokazywalaby kreske komus, kto ruch mial.
  const kod = fs
    .readFileSync(path.join(__dirname, "..", "utils", "rankMovement.js"), "utf8")
    .replace(/\r\n/g, "\n");

  assert.match(
    bezKomentarzy(kod),
    /pozycje\.set\(\s*String\(/,
    "pozycje sa kluczowane surowym user_id",
  );
});

test("liczenie dnia NIE JEST skopiowane do bota", async () => {
  // Reguly "dzien po dniu" (przypisanie punktow fazowych do dnia ostatniego
  // meczu fazy, obcinanie dni bez punktow z konca, zmiana = wczoraj - dzis)
  // stoja w server/lib/leaderboardDays.js i maja tam swoje testy. Druga
  // kopia rozjechalaby sie z tabela na stronie.
  const modul = bezKomentarzy(
    fs.readFileSync(path.join(__dirname, "..", "utils", "rankMovement.js"), "utf8"),
  );

  assert.match(
    modul,
    /import\(\s*\n?\s*"\.\.\/server\/lib\/leaderboardDays\.js"/,
    "moduł nie siega juz po wspolne liczenie dni",
  );

  // Zadnego wlasnego liczenia: ani sortowania po punktach, ani odejmowania
  // miejsc, ani pytan do bazy.
  for (const wzorzec of [/SELECT/i, /ORDER BY/i, /\.sort\(/, /wczoraj/]) {
    assert.equal(
      wzorzec.test(modul),
      false,
      `rankMovement liczy cos sam: ${wzorzec}`,
    );
  }
});

// --- arkusz ----------------------------------------------------------------

test("arkusz ma kolumne Ruch", () => {
  const kod = zrodloEksportu();

  assert.match(
    kod,
    /\{ header: "Ruch", key: "ruch" \}/,
    "kolumna Ruch zniknela z klasyfikacji",
  );
});

test("arkusz NIE MA wlasnej kolumny z miejscem", () => {
  // To nie jest zapomniana funkcja, tylko granica. Miejsca ustala JEDNA
  // drabina remisowa (server/lib/tieBreak.js: punkty, zarobione trafienia,
  // exacty, skutecznosc, a dla turniejow zamknietych drabina zamrozona),
  // a ten arkusz nie zbiera danych, na ktorych ona stoi. Wlasna kolumna
  // z miejscem bylaby DRUGIM rankingiem - test/rankingOneSource opisuje,
  // jak to sie konczy: "gracz widzial dwa rozne miejsca i dwie rozne
  // liczby punktow, zaleznie od tego, gdzie patrzyl".
  //
  // Jesli miejsce kiedys ma tu byc, ma przyjsc Z TAMTEJ drabiny razem
  // z danymi, ktorych ona potrzebuje - a nie z sortowania tego arkusza.
  const kod = bezKomentarzy(zrodloEksportu());

  assert.equal(
    /key:\s*"miejsce"/.test(kod),
    false,
    "doszla kolumna z miejscem liczonym w arkuszu",
  );

  assert.equal(
    /header:\s*"Miejsce"/.test(kod),
    false,
    "doszla kolumna z miejscem liczonym w arkuszu",
  );
});

test("arkusz bierze ruch ze wspolnego modulu, nie liczy go sam", () => {
  const kod = bezKomentarzy(zrodloEksportu());

  assert.match(kod, /require\("\.\.\/\.\.\/utils\/rankMovement"\)/);
  assert.match(kod, /loadDayMovement\(\{\s*pool,\s*slug:/);

  // Zadnego wlasnego odejmowania miejsc w arkuszu.
  assert.equal(
    /zmiana\s*[=:]\s*[a-z]+\s*-\s*[a-z]+/i.test(kod),
    false,
    "arkusz liczy zmiane miejsca sam",
  );
});

test("gracz bez wpisu dostaje undefined, a NIE zero", () => {
  // Gdyby tu stalo `pozycja?.zmiana ?? 0`, wszystkie 262 wiersze Krakowa
  // pokazalyby "=", czyli "nikt sie nie ruszyl" - zamiast "nie wiemy".
  const kod = bezKomentarzy(zrodloEksportu());

  assert.match(
    kod,
    /pozycja \? pozycja\.zmiana : undefined/,
    "brak wpisu przestal znaczyc 'nie wiemy'",
  );

  assert.equal(
    /pozycja\?\.zmiana\s*\?\?\s*0/.test(kod),
    false,
    "brak danych zamieniony na zero",
  );
});

test("nagłowek Ruch niesie notatke, wzgledem czego liczony jest ruch", () => {
  // Bez tego kolumna mowi "▲ 1" i nie wiadomo, wzgledem ktorego dnia ani
  // co znaczy kreska. Notatka stoi w komorce naglowka, a nie w dodatkowym
  // wierszu nad tabela - wiersz rozjechalby zamrozony naglowek i autofiltr,
  // ktore prettifySheet ustawia na wiersz PIERWSZY.
  const kod = zrodloEksportu();

  assert.match(
    kod,
    /getRow\(1\)\.getCell\("ruch"\)\.note/,
    "notatka naglowka zniknela",
  );

  // Obie galezie: i gdy dane sa, i gdy ich nie ma.
  assert.match(kod, /ruchDnia\.dostepne/);
  assert.match(kod, /Brak danych o ruchu pozycji/);
  assert.match(kod, /ruchDnia\.powod/, "notatka nie podaje powodu braku");
});

test("kolorowanie pomija wiersz naglowka", () => {
  // eachRow idzie takze po naglowku. Bez pominiecia pierwszy wiersz
  // dostawalby tlo od wartosci "Ruch" czytanej jako user_id.
  const kod = bezKomentarzy(zrodloEksportu());

  assert.match(kod, /if \(numer === 1\) return;/);
});
