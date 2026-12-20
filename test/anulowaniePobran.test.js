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
//   znikniecie flagi w loadPrediction (MatchPage) -> jedyne miejsce, ktore
//       pisze do FORMULARZA, a nie do widoku. Chodzi na `match`, ktory
//       podmienia kazde odswiezenie z gniazda, wiec spozniona odpowiedz
//       nadpisuje albo czysci to, co gracz WLASNIE wpisuje - i zapisuje sie
//       nie to, co wpisal,
//   znikniecie KTOREGOKOLWIEK z czterech sprawdzen w refreshMatchPage ->
//       ten efekt czeka cztery razy po kolei, wiec ma cztery okazje, zeby
//       uzytkownik przeszedl na inny mecz. Jedno sprawdzenie na poczatku
//       nie chroni trzech dalszych zapisow,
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
// Komponentow (Rivals, TournamentOutcome, AdminPhasePickForm) i panelu
// administracyjnego poza AdminPage i AdminMatchResultPage. Te trzy
// komponenty sa osloniete poprawnie - sprawdzone recznie - ale nie
// podlegaja testom per-plik ponizej, tylko regule nazwy flagi, ktora
// jako jedyna obejmuje caly web/src.
//
// Nie znaczy to, ze reszta jest w porzadku: tego ten plik nie twierdzi.
// Dopisanie nazwy do STRONY jest cala robota potrzebna, zeby objac
// kolejna strone, gdy juz ktos ja przeczyta pod tym katem.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const KATALOG = path.join(KORZEN, "web", "src", "pages");

// Strony sprawdzone pod katem wyscigu. Patrz "CZEGO TU NIE MA" wyzej.
const STRONY = [
  "AdminPage.jsx",
  "LeaderboardPage.jsx",
  "HomePage.jsx",
  "MatchPage.jsx",
  "SwissPickemPage.jsx",
  "PlayoffsPickemPage.jsx",
  "DoubleElimPickemPage.jsx",
  "PlayinPickemPage.jsx",
  "EventPage.jsx",
  "AdminMatchResultPage.jsx",
  "EventsPage.jsx",
  "MatchesPage.jsx",
  "MyPicksPage.jsx",
  "MyStatsPage.jsx",
  "PlayerProfilePage.jsx",
];

// Strony typowania: jeden efekt kazda, ale pisze do FORMULARZA, a nie do
// widoku. Spozniona odpowiedz nie miga - ona podmienia wpisane typy.
const TYPOWANIE = [
  "SwissPickemPage.jsx",
  "PlayoffsPickemPage.jsx",
  "DoubleElimPickemPage.jsx",
  "PlayinPickemPage.jsx",
];

// set* , ktore NIE sa stanem Reacta. Bez tego setTimeout w efekcie liczylby
// sie jako nieoslaniany zapis.
const NIE_STAN = new Set([
  "setTimeout(",
  "setInterval(",
  "setAttribute(",
  "setItem(",
  "setProperty(",
]);

/*
 * KOMENTARZE LECA PRZED ANALIZA.
 *
 * Te pliki sa gesto komentowane, a komentarze z natury WYMIENIAJA nazwy,
 * ktorych dotycza - "czyszczenie przez resetPredictionForm()" albo
 * "setLoading(false) w finally". Bez tego ciecia test dopasowuje zdanie
 * zamiast kodu: raz oskarza niewinnego, a raz - gorzej - zdanie stojace
 * PO oslonie udaje, ze oslona jest, i prawdziwy zapis przechodzi.
 * Zlapane 2026-12-20, kiedy wlasny komentarz wywalil wlasny test.
 */
function bezKomentarzy(kod) {
  const bezBlokowych = kod.replace(/\/\*[\s\S]*?\*\//g, "");

  return bezBlokowych
    .split("\n")
    .map((linia) => {
      let cudzyslow = null;

      for (let i = 0; i < linia.length; i += 1) {
        const z = linia[i];

        if (cudzyslow) {
          if (z === "\\") i += 1;
          else if (z === cudzyslow) cudzyslow = null;
          continue;
        }

        if (z === '"' || z === "'" || z === "`") {
          cudzyslow = z;
          continue;
        }

        if (z === "/" && linia[i + 1] === "/") return linia.slice(0, i);
      }

      return linia;
    })
    .join("\n");
}

function czytaj(plik) {
  return bezKomentarzy(
    fs.readFileSync(path.join(KATALOG, plik), "utf8").replace(/\r\n/g, "\n"),
  );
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

  /*
   * Oslona ma kilka ksztaltow i wszystkie sa poprawne:
   *
   *   if (!anulowane) setCos(...);              jedna linia,
   *   if (!anulowane) { ... }                   blok,
   *   if (!anulowane && !silent) { ... }        warunek ZLOZONY - tak pisze
   *       MyStatsPage, gdzie `silent` odroznia odswiezenie z gniazda od
   *       wejscia na strone. Pierwsza wersja tego testu wymagala dokladnie
   *       `if (!anulowane)` i oskarzala ten plik, chociaz byl poprawny.
   *
   * Dlatego szukamy POCZATKU warunku, a nie calego napisu, i decydujemy po
   * tym, czy linia konczy sie klamra.
   */
  for (;;) {
    const m = /if \(!anulowane[)\s]/.exec(wynik);

    if (!m) break;

    const koniecLinii = wynik.indexOf("\n", m.index);
    const linia = wynik.slice(m.index, koniecLinii === -1 ? undefined : koniecLinii);

    if (linia.trimEnd().endsWith("{")) {
      const odKlamry = wynik.indexOf("{", m.index);

      wynik =
        wynik.slice(0, m.index) +
        wynik.slice(odKlamry + blok(wynik, odKlamry).length);
    } else {
      wynik =
        wynik.slice(0, m.index) +
        (koniecLinii === -1 ? "" : wynik.slice(koniecLinii));
    }
  }

  return wynik;
}

/*
 * Sprzatanie moze robic WIECEJ niz podniesienie flagi: MyStatsPage odpina
 * przy okazji nasluch gniazda. Liczy sie, czy flaga w ogole zostaje
 * podniesiona, a nie czy stoi w bloku sama.
 */
function sprzataFlage(efekt) {
  const i = efekt.indexOf("return () => {");

  if (i === -1) return false;

  return /\banulowane = true;/.test(blok(efekt, efekt.indexOf("{", i)));
}

/*
 * Zapisy do stanu, ktore stoja po odpowiedzi i NIE sa osloniete.
 *
 * Przebieg jest liniowy, bo sprawdzenie pozycji nie wystarcza:
 * refreshMatchPage w MatchPage czeka CZTERY razy po kolei i po kazdym
 * oczekiwaniu uzytkownik zdazy przejsc na inny mecz. Gdyby liczyla sie sama
 * obecnosc `if (anulowane) return;` gdzies wczesniej, trzy dalsze
 * sprawdzenia moglyby zniknac i nikt by tego nie zauwazyl.
 *
 * Dlatego kazde `await` ZNOWU odslania, a kazde `if (anulowane) return;`
 * oslania na nowo.
 */
function nieoslonioneZapisy(efekt) {
  const tresc = bezOslonietych(efekt.slice(odpowiedzOd(efekt)));

  const znaczniki = [
    ...tresc.matchAll(
      /await |\.then\(|if \(anulowane\) return;|\b(?:set|reset)[A-Z]\w*\(/g,
    ),
  ];

  let oslonione = false;
  const winne = [];

  for (const m of znaczniki) {
    const token = m[0];

    if (token === "await " || token === ".then(") {
      oslonione = false;
      continue;
    }

    if (token === "if (anulowane) return;") {
      oslonione = true;
      continue;
    }

    if (!oslonione && !NIE_STAN.has(token)) winne.push(token);
  }

  return winne;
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
      .filter((e) => !sprzataFlage(e))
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
      const nieoslonione = nieoslonioneZapisy(efekt);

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

test("MatchPage: odswiezenie z gniazda sprawdza flage po KAZDYM z czterech zapytan", () => {
  const kod = czytaj("MatchPage.jsx");

  const efekt = efektyPobierajace(kod).find(
    (e) => nazwaLoadera(e) === "refreshMatchPage",
  );

  assert.ok(efekt, "nie znalazlem efektu refreshMatchPage");

  // Cztery zapytania po kolei, wiec cztery okazje, zeby uzytkownik przeszedl
  // na inny mecz. Jedno sprawdzenie na poczatku nie chroni trzech dalszych
  // zapisow - a tego nie widac, dopoki ktos nie otworzy dwoch meczow pod rzad
  // w chwili, gdy przychodzi odswiezenie.
  const oczekiwania = (efekt.match(/await /g) || []).length;
  const sprawdzenia = (efekt.match(/if \(anulowane\) return;/g) || []).length;

  assert.equal(
    oczekiwania,
    4,
    `refreshMatchPage czeka ${oczekiwania} razy zamiast czterech - zmienil ` +
      "sie ksztalt efektu, sprawdz, czy liczba sprawdzen nadal pasuje",
  );

  assert.equal(
    sprawdzenia,
    oczekiwania,
    `${oczekiwania} oczekiwan kontra ${sprawdzenia} sprawdzen flagi`,
  );
});

test("MatchPage: pobranie typu nie nadpisuje tego, co gracz wlasnie wpisuje", () => {
  const kod = czytaj("MatchPage.jsx");

  const efekt = efektyPobierajace(kod).find(
    (e) => nazwaLoadera(e) === "loadPrediction",
  );

  assert.ok(efekt, "nie znalazlem efektu loadPrediction");

  // Ten jeden pisze do FORMULARZA, nie do widoku, i chodzi na `match`, ktory
  // podmienia kazde odswiezenie z gniazda. Bez oslony spozniona odpowiedz
  // czysci albo cofa wpisany typ - i gracz zapisuje nie to, co wpisal.
  const przerwanie = efekt.indexOf("if (anulowane) return;");

  assert.ok(przerwanie !== -1, "brak przerwania na fladze po odpowiedzi");

  for (const zapis of [
    "resetPredictionForm(",
    "setSeriesScore(",
    "setMapScores(",
    "setWinner(",
    "setScoreA(",
    "setScoreB(",
  ]) {
    const gdzie = efekt.indexOf(zapis);

    assert.ok(gdzie !== -1, `${zapis} zniknal z loadPrediction`);

    assert.ok(
      przerwanie < gdzie,
      `${zapis} stoi PRZED sprawdzeniem flagi - nadpisze wpisany typ`,
    );
  }
});

test("strony typowania: przerwanie stoi PRZED zapisem do formularza", () => {
  // Wszystkie cztery maja ten sam ksztalt: jeden efekt, ktory po odpowiedzi
  // podstawia `data`, a potem wypelnia albo CZYSCI pola formularza. Oba
  // warianty niszcza to, co gracz wpisal - galaz `else` czysci pola nawet
  // wtedy, gdy odpowiedz dotyczy czegos innego niz to, co gracz ma przed
  // soba. Dlatego sprawdzenie flagi musi stac przed setData, a nie gdzies
  // dalej w srodku.
  const winni = [];

  for (const plik of TYPOWANIE) {
    const kod = czytaj(plik);
    const efekt = efektyPobierajace(kod)[0];

    if (!efekt) {
      winni.push(`${plik}: nie znalazlem efektu pobierajacego`);
      continue;
    }

    const przerwanie = efekt.indexOf("if (anulowane) return;");
    const pierwszyZapis = efekt.indexOf("setData(");

    if (przerwanie === -1) {
      winni.push(`${plik}: brak przerwania na fladze`);
      continue;
    }

    if (pierwszyZapis === -1 || przerwanie > pierwszyZapis) {
      winni.push(`${plik}: przerwanie stoi PO setData`);
    }
  }

  assert.deepEqual(winni, [], winni.join("\n  "));
});

test("SwissPickemPage: etap z adresu nadal tworzy wyscig, ktory flaga zamyka", () => {
  const kod = czytaj("SwissPickemPage.jsx");

  // Ten jeden rozni sie od pozostalych trzech: ma w zaleznosciach `stage`
  // z adresu, a etap przelacza sie jednym klknieciem w nawigacji strony.
  // To zamienia rzadki przypadek (zmiana turnieju albo jezyka w locie)
  // w cos, co zdarza sie przy zwyklym korzystaniu. Z `data` biora sie przy
  // tym limity, blokada i termin, wiec cudza odpowiedz zmienia nie tylko
  // typy, ale i reguly, wedlug ktorych formularz liczy.
  assert.match(
    kod,
    /\}, \[slug, stage, t\]\);/,
    "zaleznosci efektu Swissa sie zmienily - sprawdz, czy wyscig etapow " +
      "nadal wyglada tak samo",
  );

  assert.match(
    kod,
    /const response = await getSwissPickem\(slug, stage\);/,
    "pobranie nie bierze juz etapu - przeczytaj ten efekt na nowo",
  );

  const efekt = efektyPobierajace(kod)[0];

  assert.ok(
    efekt.indexOf("if (anulowane) return;") < efekt.indexOf("setData("),
    "przerwanie na fladze stoi PO podstawieniu data - limity i blokada " +
      "moga przyjsc z innego etapu",
  );
});

test("EventPage: oba zrodla profilu zapisuja TEN SAM ksztalt", () => {
  const kod = czytaj("EventPage.jsx");

  // To nie jest o wyscigu - to osobny blad, znaleziony przy okazji
  // 2026-12-20. Widok czyta profil przez `profilEventu`, ktore wpuszcza
  // dane tylko wtedy, gdy `myEventProfile.klucz === kluczProfilu`. Sam
  // profil, bez klucza, nie przechodzi tego warunku NIGDY.
  //
  // refreshEventPage zapisywal goly `profileData.profile`, wiec po kazdym
  // odswiezeniu z gniazda cala sekcja z wlasnymi punktami gracza gasla -
  // i nie wracala, bo loadMyEventProfile chodzi na kluczu, slugu i id,
  // a zadne z nich nie zmienia sie przy odswiezeniu. Gniazdo odzywa sie,
  // gdy ktos wpisze wynik, czyli karta znikala dokladnie w chwili,
  // w ktorej gracz chcialby na nia spojrzec.
  const zapisy = [...kod.matchAll(/setMyEventProfile\(([\s\S]{0,120})/g)];

  assert.equal(
    zapisy.length,
    3,
    `setMyEventProfile wolane ${zapisy.length} razy zamiast trzech - ` +
      "doszlo zrodlo, ktore trzeba sprawdzic pod tym samym katem",
  );

  const bezKlucza = zapisy
    .filter((m) => !/klucz:/.test(m[1]))
    .map((m) => m[1].split("\n")[0].trim());

  assert.deepEqual(
    bezKlucza,
    [],
    "zapis profilu bez pola `klucz` - widok go nie wpusci i sekcja " +
      `zniknie:\n  ${bezKlucza.join("\n  ")}`,
  );

  // Warunek w widoku musi zostac taki, jak go tu opisano - inaczej test
  // wyzej pilnuje ksztaltu, ktorego nikt juz nie sprawdza.
  assert.match(
    kod,
    /myEventProfile\?\.klucz === kluczProfilu/,
    "widok nie porownuje juz klucza profilu - przeczytaj ten test na nowo",
  );
});

test("AdminMatchResultPage: cel zapisu idzie z ADRESU, wiec pola musza byc pod flaga", () => {
  const kod = czytaj("AdminMatchResultPage.jsx");

  // Najciezszy przypadek w calej tej serii, bo zapisuje WYNIK MECZU,
  // a z niego licza sie punkty wszystkim, ktorzy go typowali.
  //
  // Efekt pisze do pol wyniku (scoreA, scoreB, mapScores), chodzi na
  // `matchId` z adresu, a przeskakiwanie miedzy meczami to na tej stronie
  // zwykly tryb pracy. handleSubmit wysyla na /matches/${matchId}/exact,
  // czyli na mecz Z ADRESU - nie ten, ktorego dane pokazuje strona.
  //
  // Zadna kontrola w handleSubmit tego nie zatrzyma: wszystkie sprawdzaja
  // KSZTALT wyniku. Wynik 13:7 z cudzego meczu przechodzi je co do jednej.
  assert.match(
    kod,
    /apiRequest\(`\/matches\/\$\{matchId\}\/exact`/,
    "zapis nie idzie juz pod matchId z adresu - przeczytaj ten test na nowo, " +
      "bo na tym opiera sie caly jego sens",
  );

  const efekt = efektyPobierajace(kod)[0];

  assert.ok(efekt, "nie znalazlem efektu pobierajacego");

  const przerwanie = efekt.indexOf("if (anulowane) return;");

  assert.ok(przerwanie !== -1, "brak przerwania na fladze po odpowiedzi");

  // Kazde z pol wyniku musi byc zapisywane PO sprawdzeniu flagi.
  for (const pole of ["setScoreA(", "setScoreB(", "setMapScores(", "setMatch("]) {
    const gdzie = efekt.indexOf(pole);

    assert.ok(gdzie !== -1, `${pole} zniknal z tego efektu`);

    assert.ok(
      przerwanie < gdzie,
      `${pole} stoi PRZED sprawdzeniem flagi - cudzy wynik trafi w pola, ` +
        "a zapis poleci na mecz z adresu",
    );
  }

  // Efekt musi nadal chodzic na meczu z adresu, bo to on tworzy wyscig.
  assert.match(
    kod,
    /\}, \[matchId, mozeBycAdmin\]\);/,
    "zaleznosci efektu sie zmienily - sprawdz, czy wyscig nadal wyglada tak samo",
  );
});

test("caly front uzywa JEDNEJ nazwy flagi", () => {
  // ZASTANE: trzy konwencje naraz, w jednym projekcie.
  //
  //   `anulowane` (false na starcie) - 20 plikow,
  //   `aktualne`  (true na starcie, warunki odwrotne) - 5 plikow,
  //   `cancelled` (false na starcie, po angielsku) - 1 plik.
  //
  // Kazda z nich dziala. Problem jest dwojaki. Po pierwsze dwie odwrotne
  // konwencje obok siebie to proszenie sie o pomylke znaku przy nastepnej
  // zmianie - `if (aktualne)` i `if (!anulowane)` znacza TO SAMO, a wygladaja
  // na przeciwienstwa. Po drugie, i grozniej: testy w tym pliku szukaja
  // nazwy `anulowane`, wiec plik pisany inna nazwa po cichu wypada spod
  // kazdego sprawdzenia. Wlasnie tak `MyStatsPage` trafila w moim przegladzie
  // na liste "bez oslony", chociaz byla osloniona od poczatku - tylko po
  // angielsku. Dwie slepe plamki naraz, po obu stronach.
  //
  // Dlatego ta regula obejmuje CALY web/src, nie tylko objete strony.
  const KATALOGI = ["pages", "components", "components/admin", "i18n", "lib", "auth"];

  const winni = [];

  for (const katalog of KATALOGI) {
    const sciezka = path.join(KORZEN, "web", "src", katalog);

    for (const nazwa of fs.readdirSync(sciezka)) {
      if (!/\.jsx?$/.test(nazwa)) continue;

      const pelna = path.join(sciezka, nazwa);

      if (!fs.statSync(pelna).isFile()) continue;

      const kod = bezKomentarzy(
        fs.readFileSync(pelna, "utf8").replace(/\r\n/g, "\n"),
      );

      if (/let aktualne\s*=|let cancelled\s*=/.test(kod)) {
        winni.push(`${katalog}/${nazwa}`);
      }
    }
  }

  assert.deepEqual(
    winni,
    [],
    "inna nazwa flagi niz `anulowane`:\n  " +
      winni.join("\n  ") +
      "\n  Testy w tym pliku szukaja nazwy `anulowane` i te pliki przeocza.",
  );
});
