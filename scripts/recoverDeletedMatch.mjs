// Odtworzenie meczu skasowanego razem z typami - z dziennika binarnego.
//
// PO CO. Usuniecie meczu pociaga za soba DZIESIEC tabel, bo wszystkie maja
// klucz obcy ON DELETE CASCADE do `matches`. Znikaja z nim typy graczy,
// typy map, punkty, wynik i veto. Z poziomu aplikacji nie da sie tego
// cofnac - ale baza prowadzi dziennik binarny w trybie ROW, ktory przy
// kazdym DELETE zapisuje PELNA TRESC skasowanego wiersza.
//
// Ten skrypt czyta zrzut z `mysqlbinlog --verbose` i sklada z niego
// polecenia INSERT. NICZEGO SAM NIE ZAPISUJE do bazy - wypluwa plik .sql,
// ktory mozna obejrzec przed wykonaniem.
//
// UZYCIE:
//
//   1. Na hoscie, jako uzytkownik majacy dostep do dziennika:
//
//      mysqlbinlog --base64-output=DECODE-ROWS --verbose \
//        --database=s25345_pickemdb \
//        --start-datetime="2026-12-02 00:00:00" \
//        /var/lib/mysql/binlog.0000NN > /tmp/zrzut.txt
//
//      (numery plikow dziennika pokaze `SHOW BINARY LOGS` na koncie root)
//
//   2. node scripts/recoverDeletedMatch.mjs /tmp/zrzut.txt 683 > /tmp/ratunek.sql
//
//   3. Obejrzec /tmp/ratunek.sql, policzyc wiersze, dopiero potem wykonac.
//
// KOLEJNOSC MA ZNACZENIE: wiersz z `matches` musi wrocic PIERWSZY, bo
// pozostale tabele maja do niego klucz obcy. Skrypt juz tak je ustawia.
//
// CZEGO NIE ROBIC: nie przywracac calej bazy ze starej kopii. Od usuniecia
// doszly nowe typy i nowe mecze - pelne przywrocenie skasowaloby je.
// Dziennik pozwala wyjac dokladnie te wiersze, ktorych brakuje.

import fs from "node:fs";

/**
 * Kolejnosc kolumn kazdej tabeli - mysqlbinlog wypisuje @1, @2, @3,
 * a nie nazwy. Odczytane z produkcyjnej bazy 2026-12-03.
 *
 * Gdyby ktos dolozyl kolumne, te mape trzeba odswiezyc:
 *   SELECT COLUMN_NAME FROM information_schema.COLUMNS
 *    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '...'
 *    ORDER BY ORDINAL_POSITION;
 */
const KOLUMNY = {
  matches: [
    "id", "guild_id", "phase", "match_no", "team_a", "team_b", "best_of",
    "start_time_utc", "is_locked", "lock_override", "panel_channel_id",
    "panel_message_id", "created_at", "event_id",
  ],
  match_predictions: [
    "match_id", "guild_id", "event_id", "user_id", "pred_a", "pred_b",
    "updated_at", "pred_exact_a", "pred_exact_b",
  ],
  match_map_predictions: [
    "id", "match_id", "guild_id", "event_id", "user_id", "map_no",
    "pred_exact_a", "pred_exact_b", "updated_at",
  ],
  match_maps: [
    "id", "guild_id", "event_id", "match_id", "map_no", "map_name",
    "picked_by", "source", "created_at", "updated_at",
  ],
  match_points: [
    "guild_id", "match_id", "user_id", "points", "computed_at", "source",
    "event_id",
  ],
  match_results: [
    "match_id", "guild_id", "event_id", "res_a", "res_b", "created_at",
    "res_exact_a", "res_exact_b",
  ],
  match_map_results: [
    "id", "match_id", "guild_id", "event_id", "map_no", "res_a", "res_b",
    "created_at", "updated_at",
  ],
};

/**
 * Kolejnosc przywracania. `matches` pierwsze - reszta ma do niego klucz
 * obcy i bez niego INSERT sie nie uda.
 */
const KOLEJNOSC = [
  "matches",
  "match_predictions",
  "match_map_predictions",
  "match_maps",
  "match_results",
  "match_map_results",
  "match_points",
];

const [, , plik, idTekst] = process.argv;

if (!plik || !idTekst) {
  console.error("uzycie: node scripts/recoverDeletedMatch.mjs <zrzut.txt> <match_id>");
  process.exit(1);
}

const MATCH_ID = Number(idTekst);

if (!Number.isInteger(MATCH_ID)) {
  console.error("match_id musi byc liczba");
  process.exit(1);
}

const tresc = fs.readFileSync(plik, "utf8");

const linie = tresc.split(/\r?\n/);

/** Zebrane wiersze: tabela -> lista map { kolumna: wartoscSQL }. */
const znalezione = {};

let tabela = null;
let wiersz = null;

/** Zamyka biezacy wiersz i odklada go, jesli dotyczy naszego meczu. */
function domknij() {
  if (!tabela || !wiersz) return;

  const kolumny = KOLUMNY[tabela];

  if (kolumny) {
    // `matches` rozpoznajemy po `id`, reszte po `match_id`.
    const klucz = tabela === "matches" ? "id" : "match_id";

    if (Number(wiersz[klucz]) === MATCH_ID) {
      (znalezione[tabela] ??= []).push(wiersz);
    }
  }

  wiersz = null;
}

for (const linia of linie) {
  // Poczatek bloku: ### DELETE FROM `baza`.`tabela`
  const start = /^### DELETE FROM `[^`]+`\.`([^`]+)`/.exec(linia);

  if (start) {
    domknij();
    tabela = start[1];
    wiersz = {};
    continue;
  }

  // Kazda inna instrukcja konczy blok (INSERT, UPDATE, nowy DELETE...).
  if (/^### (INSERT|UPDATE)/.test(linia)) {
    domknij();
    tabela = null;
    continue;
  }

  if (!wiersz) continue;

  // ###   @3=683   albo   ###   @2='tekst'   albo   ###   @8=NULL
  const pole = /^###\s+@(\d+)=(.*)$/.exec(linia);

  if (!pole) continue;

  const numer = Number(pole[1]);
  const kolumny = KOLUMNY[tabela];

  if (!kolumny || numer < 1 || numer > kolumny.length) continue;

  // Wartosc jest juz w postaci literalu SQL - mysqlbinlog tak ja wypisuje.
  // Komentarz typu /* INT meta=0 ... */ doklejany przez -vv odcinamy.
  wiersz[kolumny[numer - 1]] = pole[2].replace(/\s*\/\*.*\*\/\s*$/, "").trim();
}

domknij();

/* ============================================================
   WYNIK
   ============================================================ */

const dzis = new Date().toISOString().slice(0, 19).replace("T", " ");

console.log(`-- Odtworzenie meczu ${MATCH_ID} z dziennika binarnego`);
console.log(`-- Wygenerowane ${dzis} z pliku ${plik}`);
console.log("--");
console.log("-- OBEJRZYJ TO, ZANIM WYKONASZ. Liczby wierszy powinny byc");
console.log("-- zblizone do sasiednich meczow tego etapu.");
console.log("");

let razem = 0;
const brak = [];

for (const t of KOLEJNOSC) {
  const wiersze = znalezione[t];

  if (!wiersze || !wiersze.length) {
    brak.push(t);
    continue;
  }

  console.log(`-- ${t}: ${wiersze.length} wierszy`);

  for (const w of wiersze) {
    const kolumny = KOLUMNY[t].filter((k) => w[k] !== undefined);

    console.log(
      `INSERT INTO \`${t}\` (${kolumny.map((k) => `\`${k}\``).join(", ")}) ` +
        `VALUES (${kolumny.map((k) => w[k]).join(", ")});`,
    );
  }

  console.log("");

  razem += wiersze.length;
}

console.error("");
console.error("ZNALEZIONE:");

for (const t of KOLEJNOSC) {
  const n = znalezione[t]?.length ?? 0;

  console.error("  " + t.padEnd(26) + n);
}

console.error("  " + "RAZEM".padEnd(26) + razem);

if (brak.length) {
  console.error("");
  console.error("Bez wierszy (moze byc normalne - nie kazdy mecz ma wynik");
  console.error("czy veto): " + brak.join(", "));
}

if (!znalezione.matches?.length) {
  console.error("");
  console.error("UWAGA: nie ma wiersza z tabeli `matches`. Bez niego reszta");
  console.error("sie nie zapisze - klucze obce tego nie przepuszcza. Zrzut");
  console.error("prawdopodobnie nie obejmuje chwili usuniecia: poszerz");
  console.error("--start-datetime albo wez wczesniejszy plik dziennika.");
}
