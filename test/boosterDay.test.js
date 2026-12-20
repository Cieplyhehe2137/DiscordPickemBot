// Doba Pick'Em Boostera (server/lib/boosterDay.js).
//
// CO TU WLASCIWIE MOZE PEKNAC. "Jeden Booster na dobe" i "niewykorzystany
// przepada po zakonczeniu dnia" opieraja sie w calosci na odpowiedzi
// "ktorego dnia jest ta chwila". Trzy sposoby, zeby to zepsuc po cichu:
//
//   1. inna strefa niz matchLock - wtedy istnieja mecze, na ktore da sie
//      postawic Boostera, choc typowac juz nie wolno, i odwrotnie;
//   2. czas letni - przez polowe roku Polska jest +2, nie +1, wiec granica
//      doby przesuwa sie o godzine wzgledem UTC;
//   3. cicha interpretacja napisu bez strefy - dokladnie ten blad, ktory
//      przesunal kiedys blokady meczow o dwie godziny (patrz naglowek
//      server/lib/startTime.js).
//
// Modul nie zada niczego od bazy, wiec testy tez nie.

const test = require("node:test");
const assert = require("node:assert/strict");

const { DateTime } = require("luxon");

const MODUL = "../server/lib/boosterDay.js";

// --- zgodnosc z reszta systemu ---------------------------------------------

test("doba liczy sie tak samo jak w matchLock", async () => {
  // NAJWAZNIEJSZY test pliku. boosterDay uzywa Intl, bo API nie ma luxona
  // we wlasnych zaleznosciach - a matchLock, czyli bramka decydujaca, czy
  // mecz jest jeszcze otwarty, uzywa luxona. Gdyby te dwie biblioteki
  // odpowiadaly inaczej, rozjazd pojawilby sie raz na pol roku, w nocy
  // zmiany czasu, i nikt by go nie powiazal z Boosterem.
  //
  // Caly rok co 24 h, o 23:30 UTC - czyli w godzinie, w ktorej Polska jest
  // juz nastepnego dnia, a UTC jeszcze nie.
  const { dzienWarszawski } = await import(MODUL);

  const rozjazdy = [];

  for (let i = 0; i < 400; i++) {
    const chwila = new Date(Date.UTC(2026, 0, 1, 23, 30) + i * 86400000);

    const nasze = dzienWarszawski(chwila.toISOString());
    const luxonowe = DateTime.fromJSDate(chwila)
      .setZone("Europe/Warsaw")
      .toISODate();

    if (nasze !== luxonowe) {
      rozjazdy.push(`${chwila.toISOString()}: ${nasze} vs ${luxonowe}`);
    }
  }

  assert.deepEqual(rozjazdy, [], "Intl i luxon podaja rozne doby");
});

test("granica doby przesuwa sie z czasem letnim", async () => {
  // Gdyby strefa byla zaszyta jako stale +1, lipcowy mecz o 22:30 UTC
  // (0:30 w Polsce) trafilby do zlej doby.
  const { dzienWarszawski } = await import(MODUL);

  // Zima: +1, wiec 22:30 UTC to 23:30 tego samego dnia.
  assert.equal(dzienWarszawski("2026-12-14T22:30:00Z"), "2026-12-14");
  assert.equal(dzienWarszawski("2026-12-14T23:30:00Z"), "2026-12-15");

  // Lato: +2, wiec 22:30 UTC to juz 0:30 nastepnego dnia.
  assert.equal(dzienWarszawski("2026-06-14T22:30:00Z"), "2026-06-15");
  assert.equal(dzienWarszawski("2026-06-14T21:30:00Z"), "2026-06-14");
});

// --- napisy bez strefy ------------------------------------------------------

test("napis BEZ strefy nie daje zadnej doby", async () => {
  // Gole cyfry z kolumny DATETIME nie znacza konkretnej chwili - ich strefe
  // nadaje dopiero konfiguracja puli, a ta rozni sie miedzy botem ("brak",
  // czyli strefa maszyny) a API ("Z"). Przyjecie takiego napisu byloby
  // cicha interpretacja, o ktorej wolajacy nie wie.
  const { dzienWarszawski } = await import(MODUL);

  assert.equal(dzienWarszawski("2026-12-14 20:00:00"), null);
  assert.equal(dzienWarszawski("2026-12-14T20:00:00"), null);
  assert.equal(dzienWarszawski("2026-12-14"), null);
});

test("napis ZE strefa jest przyjmowany w obu zapisach", async () => {
  const { dzienWarszawski } = await import(MODUL);

  assert.equal(dzienWarszawski("2026-12-14T20:00:00Z"), "2026-12-14");
  assert.equal(dzienWarszawski("2026-12-14 20:00:00Z"), "2026-12-14");
  assert.equal(dzienWarszawski("2026-12-14T21:00:00+01:00"), "2026-12-14");

  // Ta sama chwila powiedziana z drugiej strony globu - doba polska ta sama.
  assert.equal(dzienWarszawski("2026-12-14T15:00:00-05:00"), "2026-12-14");
});

test("smieci i braki daja null, nie wyjatek", async () => {
  const { dzienWarszawski } = await import(MODUL);

  for (const wejscie of [null, undefined, "", "jutro", 0, {}, new Date("x")]) {
    assert.equal(
      dzienWarszawski(wejscie),
      null,
      `${JSON.stringify(wejscie)} nie dalo null`,
    );
  }
});

// --- okno Boostera ----------------------------------------------------------

test("okno otwarte tylko dla meczu z dzisiejszej doby", async () => {
  const { oknoBoostera } = await import(MODUL);

  // CHWILA PODANA WPROST, a nie wzieta z zegara. Wersja czytajaca "dzis"
  // z systemu przechodzi zawsze - bo porownuje zegar sam ze soba - ale
  // przestaje cokolwiek mowic o granicy doby, a przy uruchomieniu dokladnie
  // o polnocy potrafi mignac na czerwono.
  const otwarte = oknoBoostera({
    startIsoUtc: "2026-12-15T14:00:00Z",
    teraz: new Date("2026-12-15T09:00:00Z"),
  });

  assert.equal(otwarte.ok, true);
  assert.equal(otwarte.dzien, "2026-12-15");
  assert.equal(otwarte.powod, null);
});

test("okno zamkniete: brak godziny startu", async () => {
  const { oknoBoostera } = await import(MODUL);

  const zamkniete = oknoBoostera({ startIsoUtc: null });

  assert.equal(zamkniete.ok, false);
  assert.equal(zamkniete.powod, "BRAK_CZASU");
  assert.equal(zamkniete.dzien, null, "odmowa podala dzien, ktorego nie zna");
});

test("okno zamkniete: mecz z innego dnia", async () => {
  const { oknoBoostera } = await import(MODUL);

  const jutro = oknoBoostera({
    startIsoUtc: "2026-12-18T14:00:00Z",
    teraz: new Date("2026-12-15T09:00:00Z"),
  });

  assert.equal(jutro.ok, false);
  assert.equal(jutro.powod, "INNY_DZIEN");

  // Dzien MECZU, nie dzisiejszy - trasa moze go pokazac graczowi.
  assert.match(jutro.dzien, /^\d{4}-\d{2}-\d{2}$/);
});

test("okno liczy sie wzgledem PODANEJ chwili, nie zegara maszyny", async () => {
  // Bez tego testu nie da sie sprawdzic zachowania o polnocy inaczej niz
  // czekajac do polnocy.
  const { oknoBoostera } = await import(MODUL);

  // 23:30 czasu polskiego 14 grudnia (22:30 UTC, zima) - mecz tego samego
  // wieczoru jeszcze lapie sie w dobe.
  const przedPolnoca = new Date("2026-12-14T22:30:00Z");

  assert.equal(
    oknoBoostera({
      startIsoUtc: "2026-12-14T19:00:00Z",
      teraz: przedPolnoca,
    }).ok,
    true,
  );

  // Pol godziny pozniej jest juz 15 grudnia w Polsce - ten sam mecz wypada
  // we WCZORAJSZEJ dobie.
  const poPolnocy = new Date("2026-12-14T23:30:00Z");

  const wynik = oknoBoostera({
    startIsoUtc: "2026-12-14T19:00:00Z",
    teraz: poPolnocy,
  });

  assert.equal(wynik.ok, false);
  assert.equal(wynik.powod, "INNY_DZIEN");
});

// --- straznik zrodla ---------------------------------------------------------

test("modul nie siega po baze ani po luxona", async () => {
  // Zapytanie w module liczacym dobe oznaczaloby, ze doba zalezy od stanu
  // bazy - a luxon, ze API przestaje dzialac, gdy paczka nie wyciagnie sie
  // z korzenia (server/node_modules jej nie ma).
  const kod = require("node:fs")
    .readFileSync(
      require("node:path").join(__dirname, "..", "server", "lib", "boosterDay.js"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  const bezKomentarzy = kod
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

  assert.equal(/luxon/.test(bezKomentarzy), false, "modul importuje luxona");
  assert.equal(/pool|query|SELECT/i.test(bezKomentarzy), false, "modul pyta baze");
});
