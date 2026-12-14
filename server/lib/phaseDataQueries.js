// Czy faza ma w bazie jakikolwiek ślad: typ albo oficjalny wynik.
//
// Dwa zapytania, które odpowiadają na to samo pytanie o jeden turniej, ale
// dwóch wołających wyciąga z odpowiedzi co innego:
//
//   server/lib/frozenPhases.js   - "tej fazy nie wolno już przestawiać",
//                                  bo ktoś w niej typował albo wynik poszedł
//   server/routes/eventSummary.js - "te fazy ten turniej w ogóle ma",
//                                  czyli do których prowadzi link na stronie
//
// Stały u każdego z nich własną kopią, co do bajtu taką samą. Wyliczenie
// tabel jest tu tym, co najłatwiej rozjechać: dołożenie czwartej fazy
// znaczy dopisanie jej w obu miejscach, a brak w jednym z nich nie wysypuje
// niczego - po prostu cicho gubi fazę w jednym z dwóch widoków.
//
// Co z odpowiedzią zrobić, zostaje u wołającego, bo właśnie to ich różni:
// frozenPhases przepuszcza `stage` przez normalizePhase (odporniej, niż
// trzeba - w bazie stoi dziś wyłącznie "stage1"/"stage2"/"stage3"),
// a eventSummary porównuje wartość wprost.

/**
 * Etapy Swiss, w których jest typ albo wynik.
 *
 * KONTRAKT PARAMETRÓW: dwa znaki zapytania, po jednym na gałąź UNION-a,
 * oba na event_id. Wołający podaje [eventId, eventId]. Liczby pilnuje test.
 *
 * UNION, nie UNION ALL: pytamy, KTÓRE etapy mają ślad, a nie ile go mają.
 */
export const SWISS_STAGES_WITH_DATA_SQL = `
          SELECT DISTINCT stage FROM swiss_predictions
           WHERE event_id = ? AND stage IS NOT NULL
          UNION
          SELECT DISTINCT stage FROM swiss_results
           WHERE event_id = ? AND stage IS NOT NULL
          `;

/**
 * Ile śladów mają fazy spoza Swissa - jeden wiersz, trzy kolumny.
 *
 * KONTRAKT PARAMETRÓW: sześć znaków zapytania, parami na fazę
 * (typy + wyniki), w kolejności playoffs, playin, doubleelim. Wołający
 * podaje sześć razy eventId. Liczby i kolejności pilnuje test - dołożenie
 * siódmego `?` po cichu przesunęłoby wszystkim parametry.
 *
 * Suma zamiast dwóch kolumn na fazę, bo pytanie brzmi "jest cokolwiek",
 * a nie "ile czego".
 */
export const OTHER_PHASES_DATA_COUNTS_SQL = `
          SELECT
            (SELECT COUNT(*) FROM playoffs_predictions WHERE event_id = ?)
          + (SELECT COUNT(*) FROM playoffs_results     WHERE event_id = ?) AS playoffs,
            (SELECT COUNT(*) FROM playin_predictions   WHERE event_id = ?)
          + (SELECT COUNT(*) FROM playin_results       WHERE event_id = ?) AS playin,
            (SELECT COUNT(*) FROM doubleelim_predictions WHERE event_id = ?)
          + (SELECT COUNT(*) FROM doubleelim_results     WHERE event_id = ?) AS doubleelim
          `;

/** Fazy spoza Swissa w kolejności, w jakiej liczy je zapytanie wyżej. */
export const OTHER_PHASES = ["playoffs", "playin", "doubleelim"];
