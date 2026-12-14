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

  // Samo "FROM leaderboard" stoi juz we wspolnym fragmencie
  // (server/lib/eventRankSql.js), wiec tutaj sprawdzam, ze profil siega
  // wlasnie po niego - a nie, ze ma tabele wpisana u siebie.
  assert.match(kod, /rankedLeaderboardSql\(/);

  assert.doesNotMatch(
    kod,
    /RANK\(\)[\s\S]{0,300}?FROM match_points/,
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
    /ranked\.uczestnicy AS stawka/,
    "zapytanie o klasyfikacje przestalo oddawac stawke",
  );
});

test("formula procentu stawki istnieje w JEDNEJ kopii", () => {
  // Rozne zaokraglenie to dwie liczby u jednego gracza: strona pokazywala
  // "TOP 5,4%", profil "TOP 6%".
  //
  // Wczesniej ten test pilnowal, zeby DWA pliki mialy u siebie ten sam
  // zapis formuly. Teraz formula stoi w jednym miejscu, wiec test pilnuje
  // czegos mocniejszego: ze nikt nie ma jej u siebie.
  const wzor = /Math\.max\(\s*1,\s*Math\.ceil\(/;

  const EKRANY = [
    ["handlers", "matches", "showMyStats.js"],
    ["server", "routes", "playerProfile.js"],
    ["server", "routes", "publicMyStats.js"],
    ["server", "lib", "playerHistory.js"],
    ["server", "lib", "allTime.js"],
  ];

  for (const plik of EKRANY) {
    const kod = kodBezKomentarzy(path.join(KORZEN, ...plik));

    assert.doesNotMatch(
      kod,
      wzor,
      plik.join("/") + " ma znowu wlasna kopie formuly procentu",
    );

    // WYWOLANIE, nie sama wzmianka: po cofnieciu zmiany w pliku zostaje
    // nieuzywany import, wiec szukanie samej nazwy przespiewa taki powrot.
    // Dokladnie to przespal pierwszy wariant tego testu.
    assert.match(
      kod,
      /(topPercent|liczTopPercent)\s*\(/,
      plik.join("/") + " przestal liczyc procent wspolna formula",
    );

    // Stary zapis z trasy my-stats: ulamek zamiast progu, podloga 0,1.
    assert.doesNotMatch(
      kod,
      /Math\.max\(\s*0\.1\s*,/,
      plik.join("/") + " wrocil do ulamkowego procentu",
    );
  }

  // A sama formula - z zaokragleniem w gore i podloga 1 - stoi tam, gdzie
  // siega i bot (CommonJS), i serwer (przez lib/topPercent.js).
  const zrodlo = kodBezKomentarzy(
    path.join(KORZEN, "utils", "playerStats.js"),
  );

  assert.match(zrodlo, wzor, "utils/playerStats.js zgubil formule procentu");
});
