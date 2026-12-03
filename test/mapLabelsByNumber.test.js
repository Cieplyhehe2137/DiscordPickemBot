// Mapy nazywaja sie NUMEREM, a nie "kto je wybral".
//
// SKAD SIE TO WZIELO. Do 2026-12-03 mapa w BO3 nosila etykiete "Pick
// <druzyna A>", "Pick <druzyna B>", "Decider", wyliczona z formatu serii.
// Zostalo to zdjete z calego serwisu - z bota i ze strony - z dwoch
// powodow naraz:
//
//  1. WYLICZENIE KLAMALO. O tym, kto wybiera pierwszy, decyduje procedura
//     veto, a nie to, ktora druzyne wpisano w panelu jako pierwsza.
//     Zmierzone na produkcji, 37 meczow ESL Pro League Season 24, 113 map
//     porownanych z prawdziwym veto: 48 niezgodnych, czyli 42%.
//
//  2. PRAWDA PRZYCHODZI ZA POZNO. Wiersze `match_maps` powstaja dopiero
//     po veto, czyli tuz przed meczem - a etykieta jest potrzebna wtedy,
//     gdy gracz typuje. W oknie, ktore ma znaczenie, zostawalo samo
//     wyliczenie.
//
// CZEGO PILNUJE TEN PLIK. Zeby to nie wrocilo. Reguly "mapa 1 to pick
// druzyny A" nie da sie naprawic - mozna ja tylko napisac od nowa, a wtedy
// wroci ten sam blad. Dlatego zamiast sprawdzac, czy liczy poprawnie,
// sprawdzam, czy jej NIE MA.
//
// Kolumna `match_maps.picked_by` zostaje w bazie i nie jest tu ruszana.
// Gdyby etykieta miala kiedys wrocic, ma wracac WYLACZNIE z niej - nigdy
// z formatu serii.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

/* ============================================================
   BOT: ETYKIETA TO NUMER
   ============================================================ */

test("getMapLabel oddaje numer mapy, dla kazdego formatu", () => {
  const { getMapLabel } = require("../utils/mapLabels");

  assert.equal(getMapLabel(1), "Mapa 1");
  assert.equal(getMapLabel(2), "Mapa 2");
  assert.equal(getMapLabel(3), "Mapa 3");
  assert.equal(getMapLabel(5), "Mapa 5");
});

test("getMapLabel nie oglada sie na format ani na nazwy druzyn", () => {
  // Gdyby ktos przywrocil stara sygnature, te wywolania zaczelyby dawac
  // rozne wyniki - a maja dawac ten sam.
  const { getMapLabel } = require("../utils/mapLabels");

  const warianty = [
    getMapLabel(1),
    getMapLabel(1, 3),
    getMapLabel(1, 5, "NAVI", "FaZe"),
    getMapLabel(1, 1, "A", "B"),
  ];

  for (const w of warianty) {
    assert.equal(w, "Mapa 1", `warianty wywolania daja rozne wyniki: ${w}`);
  }
});

test("liczba map nadal wynika z formatu serii", () => {
  // To zostaje - format mowi, ILE jest map, i to akurat jest prawda.
  const { maxMapsFromBo } = require("../utils/mapLabels");

  assert.equal(maxMapsFromBo(1), 1);
  assert.equal(maxMapsFromBo(3), 3);
  assert.equal(maxMapsFromBo(5), 5);
});

/* ============================================================
   NIGDZIE NIE WROCILO WYLICZENIE
   ============================================================ */

/** Wszystkie pliki .js/.jsx w podanych katalogach, rekurencyjnie. */
function pliki(katalog) {
  const wynik = [];

  if (!fs.existsSync(katalog)) return wynik;

  for (const wpis of fs.readdirSync(katalog, { withFileTypes: true })) {
    if (["node_modules", "dist", "backup"].includes(wpis.name)) continue;

    const sciezka = path.join(katalog, wpis.name);

    if (wpis.isDirectory()) wynik.push(...pliki(sciezka));
    else if (/\.(js|jsx)$/.test(wpis.name)) wynik.push(sciezka);
  }

  return wynik;
}

/**
 * Tresc pliku bez komentarzy.
 *
 * Naglowki CYTUJA zdjete etykiety, zeby wyjasnic, czego nie wolno - bez
 * tego ten test wywracalby sie o wlasne wyjasnienie. Ta sama pulapka
 * zlapala mnie przy strazniku kolacji guild_id.
 */
function kodBezKomentarzy(sciezka) {
  return fs
    .readFileSync(sciezka, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

test("zadne zrodlo nie sklada juz etykiety 'Pick <druzyna>'", () => {
  const winni = [];

  for (const katalog of ["handlers", "utils", "commands", "server", "web/src"]) {
    for (const plik of pliki(path.join(KORZEN, katalog))) {
      // Slowniki poza skanem. "Pick Team A" stoi w en.admin.js jako
      // tlumaczenie `adminPage.matches.pickTeamA` i znaczy tam "WYBIERZ
      // druzyne A" - to podpowiedz w rozwijanej liscie przy dodawaniu
      // meczu, czyli zupelnie inny sens tego samego napisu. Ten test
      // pilnuje KODU skladajacego etykiete, nie tresci slownikow.
      if (plik.replace(/\\/g, "/").includes("/i18n/")) continue;

      const kod = kodBezKomentarzy(plik);

      // Sklejanie napisu "Pick " z nazwa druzyny - dokladnie to, co robila
      // zdjeta funkcja.
      if (/["'`]Pick \$\{|["'`]Pick Team [AB]["'`]/.test(kod)) {
        winni.push(path.relative(KORZEN, plik).replace(/\\/g, "/"));
      }
    }
  }

  assert.deepEqual(
    winni,
    [],
    "wrocila etykieta 'Pick <druzyna>' w: " + winni.join(", "),
  );
});

test("front nie eksportuje juz wyliczenia etykiety", async () => {
  const modul = await import("../web/src/lib/mapLabels.js");

  assert.equal(
    modul.getMapLabel,
    undefined,
    "getMapLabel wrocilo na strone - etykieta ma byc numerem z common.mapNo",
  );

  assert.equal(
    modul.pickLabelFor,
    undefined,
    "pickLabelFor wrocilo - etykieta 'kto wybral' zostala zdjeta",
  );

  // To, co zostaje, nadal ma dzialac.
  assert.equal(typeof modul.mapNameFor, "function");
  assert.equal(typeof modul.mapsAttribution, "function");
  assert.equal(typeof modul.maxMapsFromBo, "function");
});

test("server nie wylicza juz pickera z formatu serii", async () => {
  const modul = await import("../server/lib/matchMaps.js");

  assert.equal(
    modul.pickedByForMap,
    undefined,
    "pickedByForMap wrocilo - picker ma pochodzic WYLACZNIE od dostawcy",
  );

  // Skladanie wierszy zostaje i nadal nie zgaduje pickerow.
  assert.equal(typeof modul.buildMatchMaps, "function");
});

test("wpis reczny nadal nie dostaje zgadywanego pickera", async () => {
  // Kontrola przy samym zapisie: nazwy map podane recznie nie niosa
  // informacji o veto, wiec picked_by ma zostac puste.
  const { buildMatchMaps } = await import("../server/lib/matchMaps.js");

  const wynik = buildMatchMaps({
    bestOf: 3,
    names: ["Mirage", "Nuke", "Inferno"],
    source: "manual",
  });

  assert.equal(wynik.ok, true, wynik.reason);

  for (const wiersz of wynik.rows) {
    assert.equal(
      wiersz.picked_by ?? null,
      null,
      `mapa ${wiersz.map_no} dostala zgadywanego pickera`,
    );
  }
});
