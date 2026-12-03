// Nazwa mapy po veto i atrybucja dostawcy (web/src/lib/mapLabels.js).
//
// CZEGO TU JUZ NIE MA. Do 2026-12-03 ten plik pilnowal takze etykiety
// "kto wybral mape" - i to ona byla jego glownym tematem. Etykieta
// znikla z calego serwisu, bo nie dalo sie jej utrzymac:
//
//   wyliczenie z formatu serii (mapa 1 to pick druzyny A) mylilo sie
//   w 42% przypadkow - zmierzone na produkcji, 37 meczow ESL Pro League
//   Season 24, 113 map porownanych z prawdziwym veto: 48 niezgodnych;
//
//   prawda z veto przychodzi dopiero tuz przed meczem, czyli PO tym, jak
//   gracz typuje - a wtedy etykieta jest juz niepotrzebna.
//
// Mapy maja teraz numer. Zostaje to, co bylo prawdziwe od poczatku: ICH
// NAZWA (Mirage, Nuke), gdy veto ja ustali, i atrybucja dostawcy.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../web/src/lib/mapLabels.js";


/** Mapy tak, jak przychodza z API: od dostawcy, z prawdziwym veto. */
const OD_DOSTAWCY = [
  { map_no: 1, map_name: "Dust II", picked_by: "TEAM_B", source: "cito" },
  { map_no: 2, map_name: "Mirage", picked_by: "TEAM_A", source: "cito" },
  { map_no: 3, map_name: "Nuke", picked_by: "DECIDER", source: "cito" },
];

/** Mapy wpisane recznie: nazwy sa, pickera NIE MA. */
const RECZNE = [
  { map_no: 1, map_name: "Cache", picked_by: null, source: "manual" },
  { map_no: 2, map_name: "Inferno", picked_by: null, source: "manual" },
];

/* ---------------- nazwa mapy ---------------- */

test("nazwa mapy wychodzi po numerze, nie po kolejnosci w tablicy", async () => {
  const { mapNameFor } = await import(MODUL);

  const przestawione = [OD_DOSTAWCY[2], OD_DOSTAWCY[0]];

  assert.equal(mapNameFor(przestawione, 1), "Dust II");
  assert.equal(mapNameFor(przestawione, 3), "Nuke");
  assert.equal(mapNameFor(przestawione, 2), null, "tej mapy nie ma na liscie");
});

test("pusta nazwa to brak nazwy", async () => {
  const { mapNameFor } = await import(MODUL);

  assert.equal(mapNameFor([{ map_no: 1, map_name: "   " }], 1), null);
  assert.equal(mapNameFor([{ map_no: 1, map_name: null }], 1), null);
  assert.equal(mapNameFor(null, 1), null);
});

/* ---------------- atrybucja ---------------- */

test("atrybucja TYLKO przy danych dostawcy", async () => {
  // Ich regulamin: "You may display data obtained from our API in your
  // applications with proper attribution". Mapy wpisane recznie nie sa ich,
  // wiec nie nosza ich nazwiska.
  const { mapsAttribution } = await import(MODUL);

  assert.equal(mapsAttribution(OD_DOSTAWCY), "cito");
  assert.equal(mapsAttribution(RECZNE), null);
  assert.equal(mapsAttribution([...RECZNE, ...OD_DOSTAWCY]), "cito");
  assert.equal(mapsAttribution([]), null);
  assert.equal(mapsAttribution(null), null);
});

test("klucz atrybucji istnieje we wszystkich jezykach", async () => {
  const { SLOWNIKI } = await import("../web/src/i18n/index.js");

  for (const [jezyk, slownik] of Object.entries(SLOWNIKI)) {
    const wpis = slownik["match.mapsSource.cito"];

    assert.equal(typeof wpis, "string", `${jezyk}: brak klucza atrybucji`);
    assert.match(wpis, /CitoAPI/, `${jezyk}: atrybucja nie nazywa zrodla`);
  }
});

test("ATRYBUCJA JEDZIE Z DANYMI, a nie z formularzem", () => {
  // CO SIE STALO. Pierwsza wersja rysowala atrybucje tylko w komponencie
  // formularza typowania. Ten nie renderuje sie na meczu rozstrzygnietym
  // ani dla niezalogowanego - a nazwy map od dostawcy stoja tam dalej.
  // Skutek: na stronie zakonczonego meczu byly ich dane BEZ wskazania
  // zrodla, czego wymaga ich regulamin ("You may display data obtained
  // from our API in your applications with proper attribution").
  //
  // Straznik: kazdy komponent, ktory pokazuje dane z match_maps, musi
  // rysowac takze <MapsSource>.
  const fs = require("node:fs");
  const path = require("node:path");

  const plik = path.join(
    __dirname,
    "..",
    "web",
    "src",
    "pages",
    "MatchPage.jsx",
  );

  const tresc = fs.readFileSync(plik, "utf8").replace(/\r\n/g, "\n");

  // Granice komponentow: deklaracje funkcji na poziomie pliku.
  const granice = [...tresc.matchAll(/^function (\w+)\(/gm)].map((m) => ({
    nazwa: m[1],
    od: m.index,
  }));

  assert.ok(granice.length > 3, "nie rozpoznalem komponentow w MatchPage");

  const winni = [];

  for (let i = 0; i < granice.length; i += 1) {
    const { nazwa, od } = granice[i];
    const do_ = i + 1 < granice.length ? granice[i + 1].od : tresc.length;

    const cialo = tresc.slice(od, do_);

    // Sam komponent atrybucji siega po dane, zeby zdecydowac, czy sie
    // pokazac - i oczywiscie nie rysuje sam siebie.
    if (nazwa === "MapsSource") continue;

    // Po zdjeciu etykiet pickow zostalo jedno zrodlo danych dostawcy:
    // nazwa mapy. Przedtem liczylo sie tu takze pickLabelFor.
    const pokazujeDane = /\bmapNameFor\(/.test(cialo);

    if (!pokazujeDane) continue;

    if (!/<MapsSource\b/.test(cialo)) winni.push(nazwa);
  }

  assert.deepEqual(
    winni,
    [],
    "te komponenty pokazuja dane dostawcy bez wskazania zrodla: " +
      winni.join(", "),
  );
});

test("atrybucja nie pojawia sie przy samych wpisach recznych", () => {
  // Druga strona tej samej zasady: mapy wpisane przez administratora nie
  // sa cudze, wiec nie nosza cudzego nazwiska. Pilnuje tego mapsAttribution,
  // a ten test trzyma oba warunki razem, zeby nikt nie "naprawil" jednego
  // kosztem drugiego.
  const fs = require("node:fs");
  const path = require("node:path");

  const tresc = fs
    .readFileSync(
      path.join(__dirname, "..", "web", "src", "pages", "MatchPage.jsx"),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(
    tresc,
    /mapsAttribution\(/,
    "MapsSource musi pytac mapsAttribution, a nie rysowac sie zawsze",
  );
});
