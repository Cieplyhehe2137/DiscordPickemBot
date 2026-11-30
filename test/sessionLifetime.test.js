// Jak dlugo trzyma sie zalogowanie (server/app.js).
//
// SKAD SIE TO WZIELO. Konfiguracja sesji nie miala ani `maxAge`, ani
// `rolling`, co dawalo dwa niezalezne powody do wylogowania:
//
//   1. bez maxAge ciasteczko jest CIASTECZKIEM SESYJNYM - przegladarka
//      kasuje je przy zamknieciu, choc wiersz w `sessions` zyje dalej;
//   2. wiersz wygasal po dobie (domyslne expiration w express-mysql-session
//      to 86400000 ms) i nie przedluzal sie za korzystanie ze strony.
//
// Zmierzone na produkcji 2026-11-30: 24 zywe sesje, kazda z terminem
// dokladnie dobe po wydaniu.
//
// Brano to za limit "jednej sesji na osobe". Limitu nie ma i nie bylo -
// ten sam pomiar pokazal cztery osoby z dwiema i trzema sesjami naraz.
//
// PO CO TEST NA KONFIGURACJE. Usterka nie ma objawu, ktory cokolwiek
// zglasza: nie ma bledu, nie ma czerwonego testu, nie ma wpisu w logu.
// Jest tylko ekran logowania u uzytkownika, ktory w zeszlym tygodniu byl
// zalogowany. Skasowanie jednej linijki z konfiguracji cofnieloby to
// w ciszą - stad straznik tekstowy, tak samo jak przy sortowaniu bota
// w matchOrdering.test.js.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const APP = path.join(__dirname, "..", "server", "app.js");

function tresc() {
  return fs.readFileSync(APP, "utf8");
}

/** Blok konfiguracji sesji - od `session({` do zamkniecia. */
function blokSesji(s) {
  const start = s.indexOf("session({");

  assert.notEqual(start, -1, "nie znalazlem wywolania session({ ... })");

  return s.slice(start, start + 1200);
}

test("sesja ma wlasny termin wazności", () => {
  const blok = blokSesji(tresc());

  assert.match(
    blok,
    /maxAge:/,
    "ciasteczko bez maxAge jest ciasteczkiem sesyjnym - " +
      "przegladarka skasuje je przy zamknieciu i uzytkownik wyladuje " +
      "na ekranie logowania mimo zywej sesji w bazie",
  );
});

test("termin przesuwa sie za korzystanie ze strony", () => {
  const blok = blokSesji(tresc());

  assert.match(
    blok,
    /rolling:\s*true/,
    "bez rolling sesja wygasa w stalym terminie od zalogowania, " +
      "nawet komus, kto wchodzi codziennie",
  );
});

test("termin liczy sie w tygodniach, nie w godzinach", () => {
  const s = tresc();

  const m = /const SESSION_MAX_AGE_MS\s*=\s*([^;]+);/.exec(s);

  assert.ok(m, "nie znalazlem stalej SESSION_MAX_AGE_MS");

  // Wyrazenie jest iloczynem liczb (30 * 24 * 60 * 60 * 1000), wiec licze
  // je z samych skladnikow - bez eval i bez wykonywania czegokolwiek z app.js.
  const skladniki = m[1].trim().split("*").map((x) => Number(x.trim()));

  assert.ok(
    skladniki.every(Number.isFinite),
    "SESSION_MAX_AGE_MS przestalo byc iloczynem liczb: " + m[1].trim(),
  );

  const ms = skladniki.reduce((a, b) => a * b, 1);

  const DOBA = 24 * 60 * 60 * 1000;

  assert.ok(
    ms >= 7 * DOBA,
    `termin sesji to ${Math.round(ms / DOBA)} dni - ponizej tygodnia ` +
      "wracamy do problemu, dla ktorego ta stala powstala",
  );

  // Gorna granica, zeby nikt nie wpisal tu dziesieciu lat: ciasteczko jest
  // httpOnly i Secure, ale im dluzej zyje, tym dluzej dziala wykradzione.
  assert.ok(
    ms <= 180 * DOBA,
    `termin sesji to ${Math.round(ms / DOBA)} dni - to juz nie jest ` +
      "wygoda, tylko ciasteczko, ktore przezyje pol roku",
  );
});

test("maxAge korzysta z tej stalej, a nie z wpisanej liczby", () => {
  const blok = blokSesji(tresc());

  assert.match(
    blok,
    /maxAge:\s*SESSION_MAX_AGE_MS/,
    "wartosc wpisana wprost w konfiguracje omija powyzsze sprawdzenie " +
      "zakresu - termin ma isc przez SESSION_MAX_AGE_MS",
  );
});
