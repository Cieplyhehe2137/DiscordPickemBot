// Klasyfikacja eventu ma JEDNO zrodlo: tabele `leaderboard`.
//
// SKAD SIE TO WZIELO. Ta sama usterka wyszla DWA RAZY, w dwoch miejscach,
// bo kazde liczylo ranking po swojemu z samych `match_points`:
//
//   raz na stronie  - naprawione wczesniej, komentarz stoi
//                     w server/lib/playerProfileQueries.js;
//   raz w bocie     - naprawione 2026-12-03, bo komentarz z tamtej
//                     poprawki twierdzil, ze bot juz bierze z leaderboard,
//                     a bot dalej liczyl sam.
//
// Zmierzone na graczu Akane, PGL Major Singapore 2026:
//
//   leaderboard.total_points   198   -> miejsce #10   (strona)
//   SUM(match_points)          170   -> miejsce #13   (bot)
//   swiss_scores                28
//
// Gracz widzial dwa rozne miejsca i dwie rozne liczby punktow, zaleznie od
// tego, gdzie patrzyl.
//
// DLACZEGO TO NIE JEST KWESTIA "POPRAWNEJ FORMULY". Punkty eventu to suma
// SZESCIU tabel, a nie jednej. Kazde miejsce, ktore liczy je od nowa,
// predzej czy pozniej zgubi zrodlo dolozone pozniej - i nikt tego nie
// zauwazy, dopoki ktos nie porowna dwoch ekranow.
//
// Dlatego ten test nie sprawdza wzorow. Sprawdza, ze nikt nie liczy
// rankingu po swojemu.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

/* ============================================================
   JEDNA DEFINICJA PUNKTOW EVENTU
   ============================================================ */

test("leaderboard sumuje wszystkie szesc zrodel punktow", () => {
  // Gdyby ktos dolozyl faze i zapomnial jej tutaj, punkty przestalyby sie
  // zgadzac wszedzie naraz - za to w jednym miejscu.
  const tresc = fs.readFileSync(
    path.join(KORZEN, "services", "rebuildEventLeaderboard.js"),
    "utf8",
  );

  for (const tabela of [
    "match_points",
    "swiss_scores",
    "playoffs_scores",
    "playin_scores",
    "doubleelim_scores",
    "mvp_scores",
  ]) {
    assert.ok(
      tresc.includes(`"${tabela}"`),
      `${tabela} wypadlo ze zrodel klasyfikacji - punkty przestana sie zgadzac`,
    );
  }
});

/* ============================================================
   NIKT NIE LICZY RANKINGU PO SWOJEMU
   ============================================================ */

/** Tresc pliku bez komentarzy - naglowki cytuja zla wersje. */
function kodBezKomentarzy(sciezka) {
  return fs
    .readFileSync(sciezka, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*"))
    .join("\n");
}

test("bot bierze klasyfikacje z leaderboard, a nie z match_points", () => {
  // Potok statystyk gracza przeniosl sie do utils/playerEventStats.js,
  // wspolnego z trasa strony, wiec bot nie ma juz WLASNEGO zapytania.
  // To jest dokladnie to, o co chodzi temu plikowi: jedno zrodlo i jedna
  // kopia pytania o nie. Dlatego test idzie za przeniesieniem, zamiast
  // wymagac zapytania tam, gdzie go slusznie nie ma.
  const bot = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "matches", "showMyStats.js"),
  );

  const potok = kodBezKomentarzy(
    path.join(KORZEN, "utils", "playerEventStats.js"),
  );

  assert.match(
    bot,
    /loadPlayerEventStats/,
    "bot przestal liczyc statystyki wspolnym potokiem",
  );

  assert.match(
    potok,
    /FROM leaderboard/,
    "wspolny potok przestal pytac tabele leaderboard",
  );

  // Zapytanie, ktore zbiera punkty WSZYSTKICH graczy z match_points, to
  // dokladnie ten blad: tak powstawal wlasny ranking z pominieciem faz.
  // Punkty JEDNEGO gracza z match_points sa w porzadku - z nich liczy sie
  // "punkty na mecz" i rozbicie na serie i mapy.
  const wlasnyRanking = (kod) =>
    /FROM match_points[\s\S]{0,400}?GROUP BY\s+user_id/.test(kod);

  assert.equal(
    wlasnyRanking(bot),
    false,
    "bot znowu buduje ranking z match_points - pominie punkty fazowe",
  );

  assert.equal(
    wlasnyRanking(potok),
    false,
    "wspolny potok buduje ranking z match_points - pominie punkty fazowe",
  );
});

test("profil gracza na stronie tez bierze z leaderboard", () => {
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "server", "lib", "playerProfileQueries.js"),
  );

  assert.match(kod, /FROM leaderboard/);

  assert.doesNotMatch(
    kod,
    /ROW_NUMBER\(\)[\s\S]{0,300}?FROM match_points/,
    "wrocilo liczenie miejsca z match_points",
  );
});

/* ============================================================
   ROZBICIE SUMUJE SIE DO CALOSCI
   ============================================================ */

test("rozbicie punktow dolicza czesc fazowa", () => {
  // Liczba nad rozbiciem pochodzi z klasyfikacji (z fazami), a serie
  // i mapy to tylko punkty meczowe. Bez trzeciego skladnika rozbicie nie
  // sumuje sie do tego, co stoi nad nim - u Akane 94 + 76 = 170 pod
  // napisem 198.
  const bot = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "matches", "showMyStats.js"),
  );

  assert.match(bot, /punktyFaz/, "bot nie pokazuje czesci fazowej");

  const strona = kodBezKomentarzy(
    path.join(KORZEN, "web", "src", "pages", "EventPage.jsx"),
  );

  assert.match(
    strona,
    /punktyFazEventu/,
    "strona nie pokazuje czesci fazowej",
  );

  assert.match(
    strona,
    /event\.summary\.splitPhases/,
    "brak klucza tlumaczenia dla czesci fazowej",
  );
});

test("czesc fazowa liczy sie jako reszta, a nie osobnym zapytaniem", () => {
  // Reszta z odejmowania zgadza sie ZAWSZE, takze gdy dojdzie nowa faza.
  // Osobne zapytanie o konkretne tabele trzeba by pamietac uzupelnic -
  // czyli dokladnie ten blad, ktory naprawiamy.
  const bot = kodBezKomentarzy(
    path.join(KORZEN, "handlers", "matches", "showMyStats.js"),
  );

  assert.match(
    bot,
    /punktyFaz\s*=\s*Math\.max\(0,\s*totalPoints\s*-\s*punktyMeczowe\)/,
    "czesc fazowa przestala byc reszta z odejmowania",
  );
});

/* ============================================================
   "TOP x%" IDZIE Z TEGO SAMEGO RANKINGU, CO MIEJSCE
   ============================================================ */

test("procent obok miejsca liczy sie z calej klasyfikacji", () => {
  // CO BYLO ZLE. Karta turnieju pokazywala miejsce z `leaderboard`
  // (#10 ze 187), a procent obok z zupelnie innego rankingu: pozycji po
  // samych match_points wsrod typujacych mecze (#13 ze 143). Stad
  // "Miejsce #10" i tuz pod nim "TOP 10%", ktore do tego miejsca nie
  // pasowalo - 10 ze 187 to 6%, nie 10%.
  const kod = kodBezKomentarzy(
    path.join(KORZEN, "server", "routes", "playerProfile.js"),
  );

  // Sprawdzam UZYCIE, nie sama obecnosc nazwy. Pierwsza wersja tego testu
  // patrzyla tylko, czy zmienna gdzies wystepuje - i przespala sabotaz,
  // w ktorym deklaracja zostala, a pole `points` bralo znowu stara wartosc.
  assert.match(
    kod,
    /points:\s*miejsceWKlasyfikacji\s*\?\?/,
    "pole `points` w event_comparison nie bierze juz miejsca z klasyfikacji",
  );

  // Zapytanie o klasyfikacje musi oddawac takze STAWKE - bez niej nie da
  // sie policzyc procentu z tego samego rankingu.
  const zapytania = kodBezKomentarzy(
    path.join(KORZEN, "server", "lib", "playerProfileQueries.js"),
  );

  assert.match(
    zapytania,
    /COUNT\(\*\) OVER \(\) AS stawka/,
    "zapytanie o klasyfikacje przestalo oddawac stawke",
  );
});

test("bot i strona zaokraglaja procent tak samo", () => {
  // Rozne zaokraglenie to znowu dwie liczby u jednego gracza: bot
  // pokazywal 5,3%, strona 6%.
  const wzor = /Math\.max\(\s*1,\s*Math\.ceil\(/;

  for (const plik of [
    ["handlers", "matches", "showMyStats.js"],
    ["server", "routes", "playerProfile.js"],
  ]) {
    const kod = kodBezKomentarzy(path.join(KORZEN, ...plik));

    assert.match(
      kod,
      wzor,
      plik.join("/") + " liczy procent inaczej niz drugie miejsce",
    );
  }
});
