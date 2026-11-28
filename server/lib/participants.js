// Zapytania o uczestnikow eventu: ilu ich jest i jak sie nazywaja.
//
// Wyladowaly w lib/, bo przy rozbijaniu app.js okazalo sie, ze sa uzywane po
// obu stronach podzialu - i w trasach eventu, i w profilu gracza.
//
// Oba zapytania robia CAST(... AS CHAR CHARACTER SET utf8mb4) COLLATE ... w
// KAZDEJ galezi UNION. To nie jest ozdoba: user_id ma rozne kolacje w roznych
// tabelach (utf8mb4_0900_ai_ci w leaderboard, utf8mb4_unicode_ci w tabelach
// faz) i bez wyrownania MySQL wywala ER_CANT_AGGREGATE_NCOLLATIONS.
//
// Aliasy SQL zostawione po polsku - to jezyk zapytania, a nie nazewnictwo kodu,
// i ich zmiana byla by ryzykiem bez zysku.
//
// LICZYMY SZESC TABEL, NIE PIEC. mvp_predictions bylo tu pominiete, choc
// naglowek strony turnieju opisuje te liczbe jako wszystkich, ktorzy oddali
// jakikolwiek typ. Zmierzone na produkcji 2026-11-28: na pieciu turniejach
// roznice robi jeden - ESL Pro League Season 24, 55 zamiast 57, bo dwie
// osoby wytypowaly tylko MVP i nic poza tym.
//
// Te same dwie tabele doszly do findNameFromPicks, i to nie dla symetrii:
// mvp_scores wchodzi do klasyfikacji (server/lib/leaderboardData.js laczy
// je z pozostalymi), wiec gracz typujacy wylacznie MVP moze stanac
// w rankingu. Bez galezi MVP w szukaniu nazwy pokazalby sie tam surowym
// identyfikatorem Discorda - dokladnie tym, co opisuje komentarz przy
// resolveDisplayName na dole tego pliku.

export function createParticipantQueries(pool) {
  // w roznych tabelach i inaczej leci ER_CANT_AGGREGATE_NCOLLATIONS.
  //
  // Nazwa gracza zapamietana przy typowaniu.
  //
  // user_profiles ma row tylko dla osob, ktore logowaly sie na stronie.
  // Kto typowal wylacznie z Discorda, tam go nie ma - i bez tego zapasu
  // zamiast nicku wychodzi surowe user_id. Tabele faz zapisuja nazwe razem
  // z typem i przezywaja archiwizacje turnieju.
  //
  // Tu chodzi o jednego gracza, wiec kazda galaz ma LIMIT 1 - w rankingu
  // to samo robi zlaczenie po calej liscie.
  async function findNameFromPicks(eventId, userId) {
    // Nazwa nie wszedzie stoi w tych samych kolumnach, wiec kazda tabela
    // niesie wlasne wyrazenie. Sprawdzone w information_schema na
    // produkcji 2026-11-28:
    //
    //   osiem tabel faz   displayname I username
    //   mvp_predictions   tylko username    (nick z chwili typowania)
    //   mvp_scores        tylko displayname
    //
    // Jednolity `COALESCE(displayname, username)` dla wszystkich wywalilby
    // sie na tabelach MVP bledem o nieznanej kolumnie.
    const TABLES = [
      { tabela: "swiss_predictions", nazwa: "COALESCE(displayname, username)" },
      { tabela: "swiss_scores", nazwa: "COALESCE(displayname, username)" },
      { tabela: "playoffs_predictions", nazwa: "COALESCE(displayname, username)" },
      { tabela: "playoffs_scores", nazwa: "COALESCE(displayname, username)" },
      { tabela: "playin_predictions", nazwa: "COALESCE(displayname, username)" },
      { tabela: "playin_scores", nazwa: "COALESCE(displayname, username)" },
      { tabela: "doubleelim_predictions", nazwa: "COALESCE(displayname, username)" },
      { tabela: "doubleelim_scores", nazwa: "COALESCE(displayname, username)" },

      // MVP na koncu, bo to najslabsze zrodlo nazwy: mvp_predictions ma
      // surowy username z Discorda, a nie nick wyswietlany. Kolejnosc ma
      // znaczenie - bierzemy pierwsza niepusta.
      { tabela: "mvp_scores", nazwa: "displayname" },
      { tabela: "mvp_predictions", nazwa: "username" },
    ];

    // Kazda galaz w nawiasach - bez nich MySQL nie przyjmuje LIMIT wewnatrz
    // skladnika UNION i wywala blad skladni.
    const branches = TABLES.map(
      ({ tabela, nazwa }) => `
        (SELECT CAST(${nazwa} AS CHAR CHARACTER SET utf8mb4)
                  COLLATE utf8mb4_unicode_ci AS nazwa
           FROM \`${tabela}\`
          WHERE event_id = ?
            AND CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci = ?
            AND ${nazwa} IS NOT NULL
          LIMIT 1)`,
    ).join(" UNION ALL ");

    const params = [];

    for (const _ of TABLES) params.push(eventId, String(userId));

    const [rows] = await pool.query(
      `SELECT nazwa FROM ( ${branches} ) zrodla WHERE nazwa IS NOT NULL LIMIT 1`,
      params,
    );

    return rows[0]?.nazwa || null;
  }

  /**
   * Liczba typujacych w turnieju.
   *
   * Przyjmuje ALBO identyfikator, ALBO { slug }. Druga postac istnieje po to,
   * zeby dalo sie wywolac te funkcje, zanim ktokolwiek zna event.id - czyli
   * zeby wolajacy nie musial placic osobnej podrozy do bazy tylko za zamiane
   * sluga na identyfikator. Zmierzone na serwerze: jedna podroz to 177 ms,
   * bez rozrzutu, a podzapytanie po slugu kosztuje tyle co nic.
   *
   * Warunek wstawiany jest do SQL-a jako STALA z dwóch mozliwych, nigdy jako
   * dane - sam slug zawsze idzie parametrem.
   */
  async function countParticipants(wejscie) {
    const poSlugu =
      wejscie !== null && typeof wejscie === "object" && "slug" in wejscie;

    const warunek = poSlugu
      ? "(SELECT id FROM events WHERE slug = ? LIMIT 1)"
      : "?";

    const wartosc = poSlugu ? wejscie.slug : wejscie;

    const [[row]] = await pool.query(
      `
      SELECT COUNT(DISTINCT user_id) AS uczestnicy
      FROM (
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id
          FROM match_predictions WHERE event_id = ${warunek}
        UNION
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
          FROM swiss_predictions WHERE event_id = ${warunek}
        UNION
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
          FROM playoffs_predictions WHERE event_id = ${warunek}
        UNION
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
          FROM playin_predictions WHERE event_id = ${warunek}
        UNION
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
          FROM doubleelim_predictions WHERE event_id = ${warunek}
        UNION
        SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci
          FROM mvp_predictions WHERE event_id = ${warunek}
      ) typujacy
      `,
      [wartosc, wartosc, wartosc, wartosc, wartosc, wartosc],
    );

    return Number(row?.uczestnicy || 0);
  }

  // Nazwa gracza do pokazania, z pelnym lancuchem zapasow.
  //
  // Wiersz przychodzi z zapytania, ktore wzielo nazwe z user_profiles - a ta
  // tabela ma wpis WYLACZNIE dla osob logujacych sie na stronie. Kto typuje
  // z Discorda, tam go nie ma: na IEM Cologne 2026 dotyczylo to 521 z 523
  // graczy, wiec kafelki "Najlepszy wynik", "Najwiecej exactow" i "Najlepsza
  // skutecznosc" pokazywaly surowy identyfikator Discorda.
  //
  // Ten sam gracz mial przez to dwie nazwy na JEDNEJ stronie: ranking
  // pokazywal "pieka" (bo siega do tabel typow), a kafelek obok
  // "1216263156742094870".
  //
  // Kolejnosc: profil ze strony jest najswiezszy, bo aktualizuje sie przy
  // kazdym logowaniu. Nazwa z typow pochodzi z chwili oddania typu, ale
  // istnieje dla kazdego, kto cokolwiek wytypowal. Identyfikator zostaje jako
  // ostatnia deska ratunku i znaczy tyle, ze gracza nie ma juz w zadnych
  // danych tego turnieju.
  async function resolveDisplayName(eventId, row) {
    if (!row) return null;

    if (row.displayname) return row.displayname;

    const zTypow = await findNameFromPicks(eventId, row.user_id);

    return zTypow || String(row.user_id ?? "");
  }

  return { findNameFromPicks, countParticipants, resolveDisplayName };
}
