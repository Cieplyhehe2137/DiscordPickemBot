// Dziesiec kopii `liczbaAlbo` w server/lib - i DWIE rozne funkcje.
//
// PO CO TEN PLIK. Przy przegladzie duplikatow (2026-11-27) wygladalo to na
// najprostsze scalenie w repozytorium: ta sama siedmiolinijkowa funkcja
// w dziesieciu modulach, kazdy pokryty testami. Odciski cial wyszly
// identyczne. Dopiero porownanie naglowkow pokazalo, ze rozni je WARTOSC
// ZAPASOWA:
//
//   zapasowa = 0      allTime, mvpVote, playerHistory, pointsProgress
//   zapasowa = null   headToHead, mapReading, playerCareer, teamStats,
//                     upsets, userAudit
//
// Na stronie to nie jest drobiazg. `0` rysuje sie jako zero, `null` jako
// myslnik albo brak wiersza - czyli "zagral i ma zero" kontra "nie ma
// danych". Scalenie w jedna funkcje z jedna domyslna przestawiloby to
// w kilkunastu miejscach po cichu, bo czesc wywolan NIE podaje drugiego
// argumentu i polega wlasnie na domyslnej.
//
// Scalenie jest nadal warte zrobienia, tylko nie jest mechaniczne: wymaga
// przejscia przez wywolania bez drugiego argumentu i rozstrzygniecia dla
// kazdego, czy brak danych to zero, czy pustka. Do tego czasu ten test
// pilnuje dwoch rzeczy:
//
//   1. ze podzial na warianty jest DOKLADNIE taki, jak opisany wyzej -
//      wiec probie scalenia towarzyszy czerwony test z tym wyjasnieniem,
//      a nie cicha zmiana liczb na stronie;
//   2. ze poza wartoscia zapasowa wszystkie dziesiec kopii jest identyczne
//      - bo gdyby ktos poprawil regule w jednym pliku, pozostalych dziewiec
//      zostaloby ze stara i nic by tego nie zglosilo.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const LIB = path.join(__dirname, "..", "server", "lib");

const ZERO = [
  "allTime.js",
  "mvpVote.js",
  "playerHistory.js",
  "pointsProgress.js",
];

const NULL = [
  "headToHead.js",
  "mapReading.js",
  "playerCareer.js",
  "teamStats.js",
  "upsets.js",
  "userAudit.js",
];

/** Wszystkie pliki server/lib (bez podkatalogow) deklarujace liczbaAlbo. */
function kopie() {
  const wynik = [];

  for (const nazwa of fs.readdirSync(LIB)) {
    if (!nazwa.endsWith(".js")) continue;

    const tresc = fs.readFileSync(path.join(LIB, nazwa), "utf8");

    const m = /function\s+liczbaAlbo\s*\(([^)]*)\)\s*\{/.exec(tresc);

    if (!m) continue;

    const drugi = m[1].split(",")[1] || "";

    const domyslna = drugi.includes("=")
      ? drugi.split("=")[1].trim()
      : null;

    // Cialo od klamry otwierajacej do zamykajacej na zerowym wciecu.
    const start = tresc.indexOf(m[0]) + m[0].length - 1;

    let glebokosc = 0;
    let cialo = "";

    for (let i = start; i < tresc.length; i += 1) {
      if (tresc[i] === "{") glebokosc += 1;
      else if (tresc[i] === "}") {
        glebokosc -= 1;

        if (glebokosc === 0) {
          cialo = tresc.slice(start, i + 1);
          break;
        }
      }
    }

    wynik.push({
      plik: nazwa,
      domyslna,
      cialo: cialo.replace(/\s+/g, " ").trim(),
    });
  }

  return wynik;
}

test("podzial na dwa warianty jest dokladnie taki, jak opisany", () => {
  const lista = kopie();

  assert.equal(
    lista.length,
    ZERO.length + NULL.length,
    `liczbaAlbo deklaruje ${lista.length} plikow, a opis wymienia ` +
      `${ZERO.length + NULL.length}: ` +
      lista.map((x) => x.plik).join(", "),
  );

  const zZerem = lista
    .filter((x) => x.domyslna === "0")
    .map((x) => x.plik)
    .sort();

  const zNull = lista
    .filter((x) => x.domyslna === "null")
    .map((x) => x.plik)
    .sort();

  assert.deepEqual(
    zZerem,
    [...ZERO].sort(),
    "zmienil sie zbior plikow z domyslna 0 - patrz naglowek tego pliku",
  );

  assert.deepEqual(
    zNull,
    [...NULL].sort(),
    "zmienil sie zbior plikow z domyslna null - patrz naglowek tego pliku",
  );

  assert.equal(
    zZerem.length + zNull.length,
    lista.length,
    "ktoras kopia ma inna domyslna niz 0 albo null: " +
      lista
        .filter((x) => x.domyslna !== "0" && x.domyslna !== "null")
        .map((x) => `${x.plik}=${x.domyslna}`)
        .join(", "),
  );
});

test("poza wartoscia zapasowa wszystkie kopie sa identyczne", () => {
  // To jest wazniejsza polowa: gdyby ktos poprawil regule w jednym pliku,
  // dziewiec pozostalych zostaloby ze stara wersja w milczeniu.
  const lista = kopie();

  assert.ok(lista.length > 1, "nie ma czego porownywac");

  const wzorzec = lista[0];

  for (const k of lista.slice(1)) {
    assert.equal(
      k.cialo,
      wzorzec.cialo,
      `${k.plik} liczy inaczej niz ${wzorzec.plik} - jedna kopia zostala ` +
        "poprawiona, a reszta nie",
    );
  }
});

test("obie domyslne naprawde maja znaczenie", () => {
  // Kontrola odwrotna. Gdyby ktos pozamykal wszystkie wywolania w jawny
  // drugi argument, powyzsze testy pilnowalyby rozroznienia, ktore
  // przestalo cokolwiek zmieniac - i wtedy scalenie jest wreszcie
  // bezpieczne. Ten test ma w takiej chwili ZGASNAC i o tym powiedziec.
  const bezDrugiego = [];

  for (const { plik } of kopie()) {
    const tresc = fs.readFileSync(path.join(LIB, plik), "utf8");

    // Wywolania o jednym argumencie, w ktorym nie ma przecinka ani
    // zagniezdzonego nawiasu - czyli te polegajace na domyslnej.
    const trafienia =
      tresc.match(/liczbaAlbo\((?![^)]*,)[^(),]+\)/g) || [];

    if (trafienia.length) bezDrugiego.push(`${plik}:${trafienia.length}`);
  }

  assert.ok(
    bezDrugiego.length > 0,
    "zadne wywolanie nie polega juz na wartosci domyslnej - rozroznienie przestalo miec znaczenie, wiec dziesiec kopii mozna wreszcie scalic w jedna funkcje",
  );
});
