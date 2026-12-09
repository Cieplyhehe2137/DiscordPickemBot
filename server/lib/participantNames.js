// Nazwy typujących w turnieju - jedno zapytanie, dwa miejsca użycia.
//
// Stało wklejone w środku leaderboardData.js. Ranking dzień po dniu
// (lib/leaderboardDays.js) potrzebuje DOKŁADNIE tych samych nazw: gdyby
// miał własną kopię tego UNION-a, dwie tabele tego samego turnieju
// pokazywałyby tę samą osobę pod dwiema nazwami, zależnie od tego, która
// kopia dostała nowszą gałąź. W tym projekcie już raz tak się rozjechały
// stawki punktowe (patrz nagłówek rules/scoring.js) - z nazwami byłoby
// gorzej, bo nazwa nie wygląda na liczbę, którą ktoś mógłby porównać.
//
// CAST wewnątrz UNION-a nie jest ozdobą. Kolumny user_id mają różne
// kolacje zależnie od tabeli (część powstała jako utf8mb4_unicode_ci,
// część jako utf8mb4_0900_ai_ci), a UNION na niezgodnych kolacjach rzuca
// ER_CANT_AGGREGATE_NCOLLATIONS. Sprowadzenie wszystkich gałęzi do jednej
// kolacji jest warunkiem tego, żeby zapytanie w ogóle się wykonało.
//
// CAST stoi tu i tylko tu: NIE wolno go zakładać na kolumnę, po której
// baza szuka. Zmierzone na produkcji przy podróży 175 ms - samo zebranie
// nazw to 4-9 ms pracy, a sklejenie ich z tabelą leaderboard przez CAST
// na jej kolumnie kosztowało 62-124 ms. Dlatego sklejenie robi JS, po
// zwykłym łańcuchu znaków.
//
// Skąd biorą się nazwy: z tabel FAZOWYCH (typy i punkty), bo tylko one
// zapamiętują displayname/username w chwili typowania. match_predictions
// takiej kolumny nie ma, więc ktoś, kto typował WYŁĄCZNIE mecze i ani
// razu fazy, nie ma tu wiersza - i widok pokazuje jego id. Tak było przed
// wydzieleniem i tak zostaje; zmiana tego jest osobną decyzją.

const ZRODLA = [
  "swiss_predictions",
  "swiss_scores",
  "playoffs_predictions",
  "playoffs_scores",
  "playin_predictions",
  "playin_scores",
  "doubleelim_predictions",
  "doubleelim_scores",
];

const GALAZ = (tabela) => `
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id,
               CAST(COALESCE(displayname, username) AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS nazwa
          FROM ${tabela} WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1) AND COALESCE(displayname, username) IS NOT NULL`;

/**
 * Zapytanie oddające `{ user_id, nazwa }` dla każdego typującego.
 *
 * Turniej wybiera się PODZAPYTANIEM po slugu, a nie osobnym odczytem id.
 * Powód stoi w leaderboardData.js: osobny odczyt kosztowałby pełną podróż
 * do bazy (177 ms, zmierzone, zerowy rozrzut), a podzapytanie kosztuje
 * tyle co nic (różnice od -16 do +12 ms na tych właśnie zapytaniach).
 */
export const NAZWY_SQL = `
      SELECT user_id, MAX(nazwa) AS nazwa
      FROM (${ZRODLA.map(GALAZ).join("\n        UNION ALL")}
      ) zrodla
      GROUP BY user_id
          `;

/**
 * Parametry do NAZWY_SQL: ten sam slug tyle razy, ile gałęzi ma UNION.
 *
 * Liczba jest WYLICZANA z listy źródeł, a nie wpisana. Dopisanie tabeli do
 * ZRODLA bez poprawienia liczby znaczków dałoby ER_WRONG_ARGUMENTS dopiero
 * przy zapytaniu - czyli na produkcji, nie w teście.
 */
export function nazwyParams(slug) {
  return ZRODLA.map(() => slug);
}

/**
 * Mapa id gracza -> nazwa, z wierszy NAZWY_SQL.
 *
 * Klucz jest łańcuchem znaków, bo id Discorda nie mieści się w Number -
 * 964895368435351613 po konwersji gubi ostatnie cyfry i dwóch różnych
 * graczy potrafi dostać ten sam klucz.
 */
export function mapaNazw(rows) {
  const mapa = new Map();

  for (const row of rows || []) {
    mapa.set(String(row.user_id), row.nazwa);
  }

  return mapa;
}
