// Pobierania w stronach z wlasnym stanem anuluja sie po zmianie wyboru.
//
// DLACZEGO OSOBNY PLIK, a nie lib/useApiData.js
//
// Hook useApiData zebral siedem identycznych blokow z siedmiu stron i jego
// wlasny komentarz mowi, czego NIE obejmuje: miejsc, ktore pobieraja
// warunkowo, trzymaja dane w stanach o wlasnych nazwach albo robia po drodze
// cos wiecej niz zapis. Te trzy strony sa wlasnie takie - AdminPage ma siedem
// loaderow z wlasnym stanem kazdy i dwa odtwarzaja przy okazji wybor
// z adresu, LeaderboardPage pisze z dwoch efektow do tego samego kompletu
// siedmiu stanow, HomePage laczy trzy niezalezne zrodla. Wciskanie ich
// w hook znaczyloby przepisanie logiki, wiec flaga zostaje na miejscu,
// a pilnuje jej ten plik.
//
// CZEGO PILNUJE TEN PLIK, a czego NIE WIDAC NA EKRANIE:
//
//   znikniecie flagi w loadDeadline (AdminPage) -> NAJGORSZY przypadek.
//       Efekt chodzi na deadlinePhase i deadlineStage, czyli na dwoch
//       listach, po ktorych admin klika. handleSaveDeadline wysyla `phase`
//       z AKTUALNEGO stanu razem z `data` z deadlineValue. Spozniona
//       odpowiedz poprzedniej fazy podmienia sama date, wiec zapis ustawia
//       fazie widocznej na ekranie termin cudzej fazy. Bez bledu i bez
//       sladu - a zly deadline zamyka typowanie calej fazie za wczesnie
//       albo za pozno,
//   znikniecie flagi w loadLeaderboard -> efekt chodzi na piatce, z ktorej
//       trzy zmienia sam uzytkownik (wyszukiwarka przez `szukaj`, klikanie
//       stron, porzadek). Spozniona odpowiedz podmienia KOMPLET stanu,
//       `strony` wlacznie, wiec tabela pokazuje inna strone niz licznik,
//   znikniecie flagi w refreshLeaderboard -> to odswiezenie startuje
//       z gniazda, nie z klikniecia, i nie ma spinnera. Nikt go nie widzi,
//       wiec jego skutek - wiersze poprzedniej strony pod nowym numerem -
//       tez nie rzuca sie w oczy,
//   znikniecie flagi w loadServerEvents -> turnieje poprzedniego serwera
//       pod nowym, a galaz odtwarzajaca wybor z adresu przywraca turniej,
//       ktory nowszy przebieg wlasnie wyzerowal,
//   setLoading(false) w `finally` BEZ flagi -> pulapka, ktora widac dopiero
//       po przeczytaniu specyfikacji: `return` z bloku `try` NIE omija
//       `finally`. Spozniony przebieg przechodzi przez wczesny `return`,
//       po czym i tak gasi spinner, ktory nowszy przebieg wlasnie zapalil.
//       Ekran mowi "gotowe", gdy pobieranie trwa,
//   znikniecie sprzatania (return () => ...) -> flaga istnieje tylko
//       z nazwy, bo nikt jej nie podnosi.
//
// CZEGO TU NIE MA
//
// Pozostalych stron (MatchPage, EventPage, MyStatsPage...) i paneli
// administracyjnych. Nie dlatego, ze sa w porzadku - tego ten plik nie
// twierdzi - tylko dlatego, ze nikt ich jeszcze nie przeczytal pod tym
// katem. Dopisanie nazwy do STRONY jest cala robota potrzebna, zeby je
// objac, gdy juz ktos je sprawdzi.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const KATALOG = path.join(KORZEN, "web", "src", "pages");

// Strony sprawdzone pod katem wyscigu. Patrz "CZEGO TU NIE MA" wyzej.
const STRONY = ["AdminPage.jsx", "LeaderboardPage.jsx", "HomePage.jsx"];

function czytaj(plik) {
  return fs
    .readFileSync(path.join(KATALOG, plik), "utf8")
    .replace(/\r\n/g, "\n");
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

/*
 * Miejsce, od ktorego zaczyna sie "po odpowiedzi". Strony pisza w dwoch
 * stylach i oba sa poprawne: `await` w funkcji async albo `.then()` na
 * obietnicy. Bierzemy to, co wypadnie wczesniej.
 */
function odpowiedzOd(efekt) {
  const kandydaci = [efekt.indexOf("await "), efekt.indexOf(".then(")].filter(
    (i) => i !== -1,
  );

  return kandydaci.length > 0 ? Math.min(...kandydaci) : -1;
}

/* Efekty, ktore w ogole czekaja na siec - tylko one moga sie rozminac. */
function efektyPobierajace(kod) {
  return efekty(kod).filter((e) => odpowiedzOd(e) !== -1);
}

/* Nazwa loadera w srodku efektu - tylko po to, zeby blad wskazal winnego. */
function nazwaLoadera(efekt) {
  const m = efekt.match(/async function (\w+)/);

  if (m) return m[1];

  // HomePage pisze (async () => {...})() bez nazwy; wtedy za podpis robi
  // pierwsze wolane zapytanie z lib/api.js.
  const zapytanie = efekt.match(/\b(get[A-Z]\w*)\(/);

  return zapytanie ? `(bez nazwy, ${zapytanie[1]})` : "(bez nazwy)";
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

    wynik =
      wynik.slice(0, i) + wynik.slice(odKlamry + blok(wynik, odKlamry).length);
  }

  return wynik
    .split("\n")
    .filter((linia) => !/^\s*if \(!anulowane\) set/.test(linia))
    .join("\n");
}

/* ============================================================
   FLAGA I SPRZATANIE - dla kazdej ze stron
   ============================================================ */

for (const plik of STRONY) {
  test(`${plik}: kazde pobieranie ma flage anulowania`, () => {
    const kod = czytaj(plik);
    const pobierajace = efektyPobierajace(kod);

    assert.ok(
      pobierajace.length > 0,
      "nie znalazlem ani jednego pobierajacego efektu - zmienil sie zapis?",
    );

    const bezFlagi = pobierajace
      .filter((e) => !/let anulowane = false;/.test(e))
      .map(nazwaLoadera);

    assert.deepEqual(
      bezFlagi,
      [],
      `pobieranie bez flagi anulowania: ${bezFlagi.join(", ")}`,
    );
  });

  test(`${plik}: kazda flaga jest podnoszona w sprzataniu`, () => {
    const kod = czytaj(plik);

    const bezSprzatania = efektyPobierajace(kod)
      .filter((e) => !/return \(\) => \{\s*anulowane = true;\s*\};/.test(e))
      .map(nazwaLoadera);

    assert.deepEqual(
      bezSprzatania,
      [],
      `flaga istnieje tylko z nazwy, nikt jej nie podnosi: ${bezSprzatania.join(", ")}`,
    );

    const flagi = (kod.match(/let anulowane = false;/g) || []).length;
    const sprzatania = (kod.match(/anulowane = true;/g) || []).length;

    assert.equal(
      flagi,
      sprzatania,
      `${flagi} flag kontra ${sprzatania} sprzatan - ktoras jest bez pary`,
    );
  });

  /*
   * Oslona jest dobra w DWOCH postaciach i test nie moze wymuszac jednej:
   *
   *   wczesny `if (anulowane) return;` zaraz po odpowiedzi - tak robia
   *       loadery, ktore pisza po niej kilka razy,
   *   `if (!anulowane) setCos(...)` przy samym zapisie - tak robia te,
   *       ktore pisza tylko raz.
   *
   * Liczy sie skutek: po odpowiedzi nie zostaje ANI JEDEN nieosloniety zapis.
   */
  test(`${plik}: po odpowiedzi nic nie wchodzi do stanu bez sprawdzenia flagi`, () => {
    const kod = czytaj(plik);
    const winni = [];

    for (const efekt of efektyPobierajace(kod)) {
      const goly = bezOslonietych(efekt.slice(odpowiedzOd(efekt)));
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
      `zapis do stanu po odpowiedzi bez oslony:\n  ${winni.join("\n  ")}`,
    );
  });

  test(`${plik}: catch i finally tez stoja pod flaga`, () => {
    const kod = czytaj(plik);
    const winni = [];

    for (const efekt of efektyPobierajace(kod)) {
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

  test(`${plik}: zaden nazwany loader nie zostal bez oslony`, () => {
    const kod = czytaj(plik);

    const loadery = (kod.match(/async function (load|refresh|wczytaj)\w*/g) || [])
      .map((n) => n.replace("async function ", ""));

    const zFlaga = efektyPobierajace(kod)
      .filter((e) => /let anulowane = false;/.test(e))
      .map(nazwaLoadera);

    const pominiete = loadery.filter((n) => !zFlaga.includes(n));

    assert.deepEqual(pominiete, [], `loader bez oslony: ${pominiete.join(", ")}`);
  });
}

/* ============================================================
   DWA NAJDROZSZE PRZYPADKI Z OSOBNA
   ============================================================ */

test("AdminPage: efekt deadline'u anuluje sie, bo inaczej zapis idzie z cudza data", () => {
  const kod = czytaj("AdminPage.jsx");

  const efekt = efektyPobierajace(kod).find(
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

test("LeaderboardPage: oba zrodla tego samego kompletu stanow sa osloniete", () => {
  const kod = czytaj("LeaderboardPage.jsx");

  // Te same siedem stanow pisze loadLeaderboard (z klikniecia) i
  // refreshLeaderboard (z gniazda). Gdy jedno stoi bez flagi, drugie
  // wystarczy, zeby komplet sie rozjechal.
  const KOMPLET = [
    "setLeaderboard(",
    "setUczestnicy(",
    "setMeczow(",
    "setStrony(",
    "setTlum(",
    "setStawka(",
    "setStawkaZarobionych(",
  ];

  const piszace = efektyPobierajace(kod).filter((e) =>
    KOMPLET.every((zapis) => e.includes(zapis)),
  );

  assert.equal(
    piszace.length,
    2,
    `komplet stanow rankingu pisza ${piszace.length} efekty zamiast dwoch - ` +
      "doszlo trzecie zrodlo albo ktores przestalo pisac calosc",
  );

  for (const efekt of piszace) {
    const przerwanie = efekt.indexOf("if (anulowane) return;");
    const pierwszyZapis = efekt.indexOf("setLeaderboard(");

    assert.ok(
      przerwanie !== -1 && przerwanie < pierwszyZapis,
      `${nazwaLoadera(efekt)}: brak przerwania na fladze przed zapisem wierszy`,
    );
  }
});
