// Ruch pozycji w klasyfikacji: kto awansował, a kto spadł względem
// poprzedniego dnia turnieju.
//
// SKĄD SIĘ TO BIERZE. Strona rankingu ma to od dawna (▲/▼ w widoku „dzień
// po dniu", web/src/pages/LeaderboardPage.jsx), a arkusz z wynikami nie miał
// ani ruchu, ani nawet kolumny z miejscem. Zgłoszone: te same strzałki mają
// być w pliku xlsx.
//
// LICZENIE NIE JEST TUTAJ I MA TAK ZOSTAĆ. Stoi w
// server/lib/leaderboardDays.js, razem ze swoimi testami, i to ono zasila
// stronę. Ten moduł tylko po nie sięga i zamienia liczbę na komórkę. Druga
// kopia reguły „dzień po dniu" rozjechałaby się z tabelą na stronie bez
// żadnego błędu - dokładnie tak, jak rozjechały się kiedyś stawki punktowe
// (patrz nagłówek rules/scoring.js).
//
// DLACZEGO DYNAMICZNY import, a nie require. Bot jest CommonJS, a
// server/lib/* to moduły ESM - require() ich nie weźmie. Dynamiczny import
// z CJS działa i jest tu jedyną drogą, która nie wymaga ani przepisywania
// tamtego modułu, ani wołania własnego API po HTTP. Sprawdzone na
// produkcji: zwraca dostepne=true i 8 dni dla ESL, 17 dla Singapuru.
//
// DLA KTÓRYCH TURNIEJÓW TO DZIAŁA (zmierzone na produkcji 2026-12-17,
// tylko odczyt - liczba meczów z wpisaną godziną):
//
//   pgl-major-singapore-2026   106/106 z godziną   17 dni   DZIAŁA
//   epl-season24                41/41  z godziną    8 dni   DZIAŁA
//   iem-cologne-major-2026       0/106 z godziną    0 dni   nie da się
//   iem-krakow-2026              0/50  z godziną    0 dni   nie da się
//   starladder-budapest-major-2025  brak meczów     0 dni   nie da się
//
// Trzy ostatnie importowano i mają start_time_utc puste we wszystkich
// meczach - nie ma do czego przypiąć dnia. Kolumna zostaje w pliku, ale
// wypełnia ją kreska, a nagłówek niesie notatkę z powodem. Zera byłyby
// kłamstwem: zero znaczy „bez zmian", a my nie wiemy nic.

const STRZALKA_GORA = "▲";
const STRZALKA_DOL = "▼";
const BEZ_ZMIAN = "=";
const NOWY = "nowy";
const BRAK = "—";

// Kolory z palety, której ten arkusz już używa przy ocenie map
// (handlers/admin/exportClassification.js) - żeby plik nie miał drugiego
// zestawu zieleni i czerwieni na to samo znaczenie.
const KOLOR_GORA = "D9EAD3";
const KOLOR_DOL = "F4CCCC";

/**
 * Liczba z modułu dni jako napis do komórki.
 *
 * TRZY RODZAJE BRAKU, bo znaczą co innego i czytelnik musi je rozróżnić:
 *
 *   0          - stał w miejscu, i to jest informacja  -> "="
 *   null       - wczoraj nie był w rankingu wcale      -> "nowy"
 *   undefined  - nie wiemy nic (turniej bez godzin)    -> "—"
 *
 * Sklejenie dwóch ostatnich dałoby plik, w którym „—” raz znaczy „wszedł
 * dziś”, a raz „tego turnieju nie da się policzyć”. Moduł dni już to
 * rozróżnia, zwracając null zamiast zera, więc tu tylko tego nie gubimy.
 */
function formatMovement(zmiana) {
  if (zmiana === undefined) return BRAK;
  if (zmiana === null) return NOWY;

  if (!Number.isFinite(zmiana)) return BRAK;

  if (zmiana > 0) return `${STRZALKA_GORA} ${zmiana}`;
  if (zmiana < 0) return `${STRZALKA_DOL} ${Math.abs(zmiana)}`;

  return BEZ_ZMIAN;
}

/** Kolor tła komórki albo null, gdy ruchu nie było lub go nie znamy. */
function movementColor(zmiana) {
  if (typeof zmiana !== "number" || !Number.isFinite(zmiana) || zmiana === 0) {
    return null;
  }

  return zmiana > 0 ? KOLOR_GORA : KOLOR_DOL;
}

/**
 * Miejsce i ruch każdego gracza w OSTATNIM rozegranym dniu turnieju.
 *
 * Zwraca `{ dostepne, dzien, poprzedniDzien, pozycje }`, gdzie `pozycje` to
 * Mapa user_id -> { rank, zmiana }. Przy `dostepne: false` mapa jest pusta
 * i `powod` mówi, dlaczego - wołający wstawia wtedy kreski.
 *
 * KLUCZE SĄ NAPISAMI. user_id leży w bazie w kilku kolacjach i wraca raz
 * jako string, raz jako liczba zależnie od tabeli; Mapa po surowej wartości
 * gubiłaby wtedy trafienia bez żadnego błędu.
 */
async function loadDayMovement({ pool, slug }) {
  const puste = {
    dostepne: false,
    powod: "BRAK_DNI",
    dzien: null,
    poprzedniDzien: null,
    pozycje: new Map(),
  };

  if (!pool || !slug) return { ...puste, powod: "BRAK_TURNIEJU" };

  const { loadLeaderboardDays } = await import(
    "../server/lib/leaderboardDays.js"
  );

  const dane = await loadLeaderboardDays({ slug, pool });

  if (!dane?.dostepne || !dane.dni?.length) {
    return { ...puste, powod: dane?.powod || "BRAK_DNI" };
  }

  const dzien = dane.dni[dane.dni.length - 1].dzien;
  const tabela = dane.tabele?.get(dzien) || [];

  const pozycje = new Map();

  for (const wiersz of tabela) {
    pozycje.set(String(wiersz.user_id), {
      rank: wiersz.rank,
      zmiana: wiersz.zmiana,
    });
  }

  return {
    dostepne: true,
    powod: null,
    dzien,
    // Dzień, WZGLĘDEM którego liczony jest ruch. Przy jednym rozegranym dniu
    // nie ma go wcale i wtedy cała kolumna to "nowy" - co jest prawdą.
    poprzedniDzien: dane.dni.length > 1 ? dane.dni[dane.dni.length - 2].dzien : null,
    pozycje,
  };
}

module.exports = {
  STRZALKA_GORA,
  STRZALKA_DOL,
  BEZ_ZMIAN,
  NOWY,
  BRAK,
  KOLOR_GORA,
  KOLOR_DOL,
  formatMovement,
  movementColor,
  loadDayMovement,
};
