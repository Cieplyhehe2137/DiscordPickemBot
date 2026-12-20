// Pobierania w AdminPage anuluja sie po zmianie wyboru.
//
// DLACZEGO OSOBNY PLIK, a nie lib/useApiData.js
//
// Hook useApiData zebral siedem identycznych blokow z siedmiu stron i jego
// wlasny komentarz mowi, czego NIE obejmuje: miejsc, ktore pobieraja
// warunkowo, trzymaja dane w stanach o wlasnych nazwach albo robia po drodze
// cos wiecej niz zapis. AdminPage jest wlasnie taki - siedem loaderow, kazdy
// z wlasnym stanem (adminTeams, loadingTeams, teamsError...), dwa odtwarzaja
// przy okazji wybor z adresu. Wciskanie ich w hook znaczyloby przepisanie
// logiki, wiec flaga zostaje na miejscu, a pilnuje jej ten plik.
//
// CZEGO PILNUJE TEN PLIK, a czego NIE WIDAC NA EKRANIE:
//
//   znikniecie flagi w loadDeadline -> NAJGORSZY przypadek w tym pliku.
//       Efekt chodzi na deadlinePhase i deadlineStage, czyli na dwoch
//       listach, po ktorych admin klika. handleSaveDeadline wysyla `phase`
//       z AKTUALNEGO stanu razem z `data` z deadlineValue. Spozniona
//       odpowiedz poprzedniej fazy podmienia sama date, wiec zapis ustawia
//       fazie widocznej na ekranie termin cudzej fazy. Bez bledu i bez
//       sladu - a zly deadline zamyka typowanie calej fazie za wczesnie
//       albo za pozno,
//   znikniecie flagi w loadServerEvents -> spozniona odpowiedz poprzedniego
//       serwera wstawia jego turnieje pod nowym, a galaz odtwarzajaca wybor
//       z adresu przywraca turniej, ktory nowszy przebieg wlasnie wyzerowal,
//   znikniecie flagi w pozostalych -> druzyny, mecze i klasyfikacja cudzego
//       turnieju pod biezacym,
//   setLoading(false) w `finally` BEZ flagi -> pulapka, ktora widac dopiero
//       po przeczytaniu specyfikacji: `return` z bloku `try` NIE omija
//       `finally`. Spozniony przebieg przechodzi przez wczesny `return`,
//       po czym i tak gasi spinner, ktory nowszy przebieg wlasnie zapalil.
//       Ekran mowi "gotowe", gdy pobieranie trwa,
//   znikniecie sprzatania (return () => ...) -> flaga istnieje tylko
//       z nazwy, bo nikt jej nie podnosi.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const STRONA = path.join(KORZEN, "web", "src", "pages", "AdminPage.jsx");

function czytaj(plik) {
  return fs.readFileSync(plik, "utf8").replace(/\r\n/g, "\n");
}

/*
 * Wycina blok od klamry otwierajacej pod podanym indeksem do jej pary,
 * liczac zagniezdzenia. Regex tego nie zrobi: w kazdym z tych efektow
 * siedzi kilka poziomow klamr, a ".*?" zatrzymalby sie na pierwszej.
 */
function blok(kod, odKlamry) {
  let glebokosc = 0;

  for (let i = odKlamry; i < kod.length; i += 1) {
    if (kod[i] === "{") glebokosc += 1;

    if (kod[i] === "}") {
      glebokosc -= 1;

      if (glebokosc === 0) return kod.slice(odKlamry, i + 1);
    }
  }

  return kod.slice(odKlamry);
}

/* Wszystkie useEffect(() => { ... }) w pliku, w kolejnosci wystapienia. */
function efekty(kod) {
  const lista = [];
  const znacznik = /useEffect\(\(\) => \{/g;

  let m;

  while ((m = znacznik.exec(kod)) !== null) {
    const odKlamry = kod.indexOf("{", m.index + "useEffect(() =>".length);

    lista.push(blok(kod, odKlamry));
  }

  return lista;
}

/* Nazwa loadera w srodku efektu - tylko po to, zeby blad wskazal winnego. */
function nazwaLoadera(efekt) {
  const m = efekt.match(/async function (\w+)/);

  return m ? m[1] : "(bez nazwy)";
}

/*
 * Usuwa z bloku wszystko, co stoi pod `if (!anulowane)`: zarowno wersje
 * jednolinijkowa, jak i blok w klamrach. To, co zostanie, jest NIEOSLONIETE.
 */
function bezOslonietych(kod) {
  let wynik = kod;

  for (;;) {
    const i = wynik.indexOf("if (!anulowane) {");

    if (i === -1) break;

    const odKlamry = wynik.indexOf("{", i);

    wynik = wynik.slice(0, i) + wynik.slice(odKlamry + blok(wynik, odKlamry).length);
  }

  return wynik
    .split("\n")
    .filter((linia) => !/^\s*if \(!anulowane\) set/.test(linia))
    .join("\n");
}

/* Efekty, ktore w ogole czekaja na siec - tylko one moga sie rozminac. */
function efektyZAwait(kod) {
  return efekty(kod).filter((e) => e.includes("await "));
}

/* ============================================================
   FLAGA I SPRZATANIE
   ============================================================ */

test("kazde pobieranie w AdminPage ma flage anulowania", () => {
  const kod = czytaj(STRONA);
  const zAwait = efektyZAwait(kod);

  assert.ok(
    zAwait.length >= 7,
    `spodziewalem sie co najmniej 7 pobierajacych efektow, znalazlem ${zAwait.length}`,
  );

  const bezFlagi = zAwait
    .filter((e) => !/let anulowane = false;/.test(e))
    .map(nazwaLoadera);

  assert.deepEqual(
    bezFlagi,
    [],
    `pobieranie bez flagi anulowania: ${bezFlagi.join(", ")}`,
  );
});

test("kazda flaga jest podnoszona w sprzataniu", () => {
  const kod = czytaj(STRONA);

  const bezSprzatania = efektyZAwait(kod)
    .filter((e) => !/return \(\) => \{\s*anulowane = true;\s*\};/.test(e))
    .map(nazwaLoadera);

  assert.deepEqual(
    bezSprzatania,
    [],
    `flaga istnieje tylko z nazwy, nikt jej nie podnosi: ${bezSprzatania.join(", ")}`,
  );

  // Ile flag, tyle sprzatan - zeby nie dalo sie dolozyc flagi bez pary.
  const flagi = (kod.match(/let anulowane = false;/g) || []).length;
  const sprzatania = (kod.match(/anulowane = true;/g) || []).length;

  assert.equal(
    flagi,
    sprzatania,
    `${flagi} flag kontra ${sprzatania} sprzatan - ktoras jest bez pary`,
  );
});

/* ============================================================
   CO SIE DZIEJE PO AWAIT
   ============================================================ */

/*
 * Oslona jest dobra w DWOCH postaciach i test nie moze wymuszac jednej:
 *
 *   wczesny `if (anulowane) return;` zaraz po await - tak robi szesc
 *       loaderow, bo kazdy z nich pisze po await kilka razy,
 *   `if (!anulowane) setCos(...)` przy samym zapisie - tak robi
 *       loadMatchTeams, ktory pisze tylko raz.
 *
 * Liczy sie skutek: po await nie zostaje ANI JEDEN nieoslonięty zapis.
 */
test("po await zadne pobieranie nie pisze do stanu bez sprawdzenia flagi", () => {
  const kod = czytaj(STRONA);
  const winni = [];

  for (const efekt of efektyZAwait(kod)) {
    const odTry = efekt.indexOf("try {");

    // Sam `try`. catch i finally maja wlasny test nizej, wiec tutaj by tylko
    // mieszaly - zapis w catch stoi pozycyjnie za kazdym `return`.
    const tresc = blok(efekt, efekt.indexOf("{", odTry));
    const poAwait = tresc.slice(tresc.indexOf("await "));
    const goly = bezOslonietych(poAwait);
    const przerwanie = goly.indexOf("if (anulowane) return;");

    const nieoslonione = [...goly.matchAll(/\bset[A-Z]\w*\(/g)]
      .filter((m) => przerwanie === -1 || m.index < przerwanie)
      .map((m) => m[0]);

    if (nieoslonione.length > 0) {
      winni.push(`${nazwaLoadera(efekt)}: ${nieoslonione.join(" ")}`);
    }
  }

  assert.deepEqual(
    winni,
    [],
    `zapis do stanu po await bez oslony:\n  ${winni.join("\n  ")}`,
  );
});

test("catch i finally tez stoja pod flaga", () => {
  const kod = czytaj(STRONA);
  const winni = [];

  for (const efekt of efektyZAwait(kod)) {
    for (const slowo of ["catch (err) ", "finally "]) {
      let od = efekt.indexOf(slowo);

      while (od !== -1) {
        const odKlamry = efekt.indexOf("{", od);
        const tresc = bezOslonietych(blok(efekt, odKlamry));
        const zapisy = tresc.match(/\bset[A-Z]\w*\(/g) || [];

        if (zapisy.length > 0) {
          winni.push(
            `${nazwaLoadera(efekt)} / ${slowo.trim()}: ${zapisy.join(" ")}`,
          );
        }

        od = efekt.indexOf(slowo, od + 1);
      }
    }
  }

  assert.deepEqual(
    winni,
    [],
    "zapis do stanu poza oslona flagi (pamietaj: `return` z try NIE omija " +
      `finally):\n  ${winni.join("\n  ")}`,
  );
});

/* ============================================================
   NAJDROZSZY PRZYPADEK Z OSOBNA
   ============================================================ */

test("efekt deadline'u anuluje sie, bo inaczej zapis idzie z cudza data", () => {
  const kod = czytaj(STRONA);

  const efekt = efektyZAwait(kod).find(
    (e) => nazwaLoadera(e) === "loadDeadline",
  );

  assert.ok(efekt, "nie znalazlem efektu loadDeadline");

  assert.match(
    efekt,
    /let anulowane = false;/,
    "brak flagi - spozniona odpowiedz podmieni deadlineValue, a " +
      "handleSaveDeadline wysle ja z faza widoczna na ekranie",
  );

  // Przerwanie musi stac PRZED jakimkolwiek dotknieciem deadlineValue.
  const przerwanie = efekt.indexOf("if (anulowane) return;");
  const pierwszyZapis = efekt.indexOf("setDeadlineValue(");

  assert.ok(przerwanie !== -1, "brak przerwania na fladze po await");

  assert.ok(
    przerwanie < pierwszyZapis,
    "przerwanie na fladze stoi PO pierwszym zapisie do deadlineValue",
  );

  // Efekt musi nadal chodzic na obu listach, bo to one tworza wyscig.
  assert.match(
    kod,
    /\}, \[selectedServer, activeAdminSection, deadlinePhase, deadlineStage\]\);/,
    "zaleznosci efektu deadline'u sie zmienily - sprawdz, czy wyscig nadal " +
      "wyglada tak samo",
  );
});

/* ============================================================
   ZEBY NIKT NIE WROCIL DO STAREGO
   ============================================================ */

test("zaden loader nie zostal bez flagi po dolozeniu nowego", () => {
  const kod = czytaj(STRONA);

  // Kazdy `async function loadCos()` wolany w efekcie liczy sie jako
  // pobieranie, nawet gdyby ktos dolozyl go bez await w pierwszej wersji.
  const loadery = (kod.match(/async function load\w+/g) || []).map((n) =>
    n.replace("async function ", ""),
  );

  const zFlaga = efektyZAwait(kod)
    .filter((e) => /let anulowane = false;/.test(e))
    .map(nazwaLoadera);

  const pominiete = loadery.filter((n) => !zFlaga.includes(n));

  assert.deepEqual(
    pominiete,
    [],
    `loader bez oslony: ${pominiete.join(", ")}`,
  );
});
