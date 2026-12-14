// Nazwy drużyn, które faktycznie zagrały w turnieju - wyciągnięte z meczów.
//
// PO CO. Roster jest wspólny dla całego SERWERA, nie dla turnieju. Dopóki
// faza jest otwarta, to jedyne możliwe źródło - meczów może jeszcze nie być.
// Po zamknięciu jest odwrotnie: mecze są, a roster zdążył odjechać.
//
// Na produkcji wyszło to wprost. Zakończony IEM Kraków 2026 miał w rosterze
// serwera dziesięć nazw w rodzaju "DFGDFGDFGS" i ani jednej ze swoich
// dwudziestu czterech drużyn - te leżały cały czas w jego meczach. Drugi
// serwer miał roster PUSTY, więc ta sama wada objawiała się tam jako
// wybieraczka bez żadnej opcji.
//
// DLACZEGO OSOBNY PLIK. Dwaj wołający trzymali własną, identyczną co do
// bajtu kopię tego zapytania: zapas zamkniętej fazy (server/lib/phaseFormTeams.js)
// i skrót panelu "weź drużyny z meczów" (server/routes/eventTeams.js).
// Różni ich wyłącznie to, co robią z wynikiem - jeden potrzebuje par
// {id, name} dla Reacta, drugi samych nazw - więc wspólny jest sam odczyt,
// a składanie zostaje u każdego z nich.

export const MATCH_TEAM_NAMES_SQL = `
    -- Bez sprawdzania NULL-a: obie kolumny sa NOT NULL w schemacie.
    -- Pusty napis NOT NULL przepuszcza, wiec odsiewamy tylko jego.
    -- UNION (a nie UNION ALL) sam usuwa powtorzenia - kazda druzyna gra
    -- w turnieju wiele razy i raz po jednej, raz po drugiej stronie.
    SELECT team_a AS name
    FROM matches
    WHERE event_id = ?
      AND team_a <> ''

    UNION

    SELECT team_b AS name
    FROM matches
    WHERE event_id = ?
      AND team_b <> ''

    ORDER BY name ASC
    `;

/**
 * Nazwy drużyn występujące w meczach turnieju, alfabetycznie.
 *
 * Oddaje to, co zwróciła baza, bez filtrowania - odsiew pustych napisów
 * robi samo zapytanie, a każdy wołający dokłada swoje składanie na wierzchu.
 */
export async function loadMatchTeamNames(pool, eventId) {
  const [wiersze] = await pool.query(MATCH_TEAM_NAMES_SQL, [eventId, eventId]);

  return wiersze.map((wiersz) => wiersz.name);
}
