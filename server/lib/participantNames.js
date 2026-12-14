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
// Skąd biorą się nazwy, w kolejności zapasów - tej samej, co w głównym
// zapytaniu rankingu:
//
//   1. user_profiles - wiersz ma każdy, kto choć raz zalogował się na
//      stronie. Nazwa jest tam najświeższa, bo odświeża się przy logowaniu.
//   2. tabele FAZOWE - zapamiętują displayname/username w chwili
//      typowania, więc mają je także gracze wyłącznie discordowi.
//   3. samo id - gdy nie ma ani jednego, ani drugiego.
//
// Gałąź z match_points nie wnosi żadnej nazwy (ta tabela ma tylko id) i
// jest tu po to, żeby do kroku 1 trafił ktoś, kto typował WYŁĄCZNIE mecze
// i ani razu fazy. Bez niej taki gracz nie miał w tym zapytaniu wiersza
// i wypadał na samo id.
//
// To nie jest teoria: w ESL Pro League S24 miejsce 3 zajmuje Sikor96,
// który typował tylko mecze. Bieżący ranking pokazywał nick (bo dokłada
// profil u siebie), a ranking dzień po dniu - 529315982007861258. Ta sama
// osoba, dwie nazwy, dwie tabele obok siebie. Dokładnie to, przed czym
// broni wspólne zapytanie, więc profil wchodzi TUTAJ, a nie w jednym
// z dwóch miejsc użycia.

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

const WARUNEK_TURNIEJU =
  "event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1) AND ";

const GALAZ = (tabela, naTurniej) => `
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id,
               CAST(COALESCE(displayname, username) AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS nazwa
          FROM ${tabela} WHERE ${naTurniej ? WARUNEK_TURNIEJU : ""}COALESCE(displayname, username) IS NOT NULL`;

/**
 * Osiem gałęzi UNION-a oddających `{ user_id, nazwa }` z tabel fazowych.
 *
 * Dwa kształty zapytań potrzebują DOKŁADNIE tej samej listy tabel i tego
 * samego zapisu CAST-a, ale innego zasięgu:
 *
 *   naTurniej: true  - ranking jednego turnieju (NAZWY_SQL niżej), każda
 *                      gałąź dostaje własny znacznik na slug;
 *   naTurniej: false - zestawienia obejmujące WSZYSTKIE turnieje
 *                      (server/routes/upsets.js, a przez nie publicOverview
 *                      i rivals), bez znaczników.
 *
 * Zasięg jest jedyną różnicą. Wcześniej wariant bez turnieju stał wypisany
 * ręcznie w upsets.js - osiem gałęzi po osiem linii, z tą samą ósemką tabel
 * i tym samym CAST-em. Dopisanie dziewiątej fazy trzeba by było wtedy
 * pamiętać w dwóch plikach, a pominięcie jednego z nich nie wywaliłoby
 * zapytania: po prostu część graczy widziałaby surowe id zamiast nicku,
 * i to tylko w połowie ekranów.
 */
export function unionNazw({ naTurniej }) {
  // Jawna strzałka, nie `.map(GALAZ)`: map podaje callbackowi takze INDEKS,
  // wiec pierwsza galaz dostalaby 0 (falsz), a pozostale 1-7 (prawda) -
  // i warunek turnieju wszedlby do siedmiu galezi z osmiu.
  return ZRODLA.map((tabela) => GALAZ(tabela, naTurniej)).join(
    "\n        UNION ALL",
  );
}

// Sami typujący mecze, bez nazwy - po nią idzie się do user_profiles.
//
// DISTINCT nie jest ozdobą: match_points trzyma wiersz na każdą parę
// gracz-mecz razy źródło (seria i mapa), więc w Singapurze to blisko
// czterdzieści tysięcy wierszy na dwustu graczy. Bez DISTINCT cała ta
// sterta szłaby przez UNION do grupowania.
const GALAZ_PUNKTOW = `
        SELECT DISTINCT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id,
               NULL AS nazwa
          FROM match_points WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)`;

/**
 * Zapytanie oddające `{ user_id, nazwa }` dla każdego typującego.
 *
 * Turniej wybiera się PODZAPYTANIEM po slugu, a nie osobnym odczytem id.
 * Powód stoi w leaderboardData.js: osobny odczyt kosztowałby pełną podróż
 * do bazy (177 ms, zmierzone, zerowy rozrzut), a podzapytanie kosztuje
 * tyle co nic (różnice od -16 do +12 ms na tych właśnie zapytaniach).
 */
export const NAZWY_SQL = `
      SELECT
        zrodla.user_id,

        -- Kolejność zapasów stoi w nagłówku pliku. MAX() jest tu tylko po
        -- to, żeby zadowolić GROUP BY - złączenie idzie po kluczu głównym
        -- user_profiles, więc w grupie jest zawsze jeden i ten sam profil.
        COALESCE(
          MAX(profil.displayname),
          MAX(profil.username),
          MAX(zrodla.nazwa)
        ) AS nazwa

      FROM (${unionNazw({ naTurniej: true })}
        UNION ALL${GALAZ_PUNKTOW}
      ) zrodla

      -- CAST po stronie user_profiles, nie po stronie tabeli pochodnej:
      -- ta sama para co w dwóch innych złączeniach tego profilu
      -- w leaderboardData.js.
      LEFT JOIN user_profiles profil
        ON CAST(profil.user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
         = zrodla.user_id

      GROUP BY zrodla.user_id
          `;

/**
 * Parametry do NAZWY_SQL: ten sam slug tyle razy, ile gałęzi ma UNION.
 *
 * Liczba jest WYLICZANA z listy źródeł, a nie wpisana. Dopisanie tabeli do
 * ZRODLA bez poprawienia liczby znaczków dałoby ER_WRONG_ARGUMENTS dopiero
 * przy zapytaniu - czyli na produkcji, nie w teście.
 */
export function nazwyParams(slug) {
  // Źródła nazw plus gałąź match_points, która nazwy nie wnosi, ale ma
  // własny znacznik zapytania.
  return [...ZRODLA, "match_points"].map(() => slug);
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
