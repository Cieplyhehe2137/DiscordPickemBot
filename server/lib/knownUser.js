// Czy znamy tego gracza - wspólne dla tras, którymi administrator wpisuje
// typ za kogoś.
//
// PO CO TO SPRAWDZENIE. Identyfikator gracza przychodzi z adresu, a nie
// z sesji. Literówka w osiemnastu cyfrach stworzyłaby w klasyfikacji
// wiersz, którego nikt nie potrafi nazwać i którego właściciel nigdy się
// nie zgłosi - bo taki człowiek nie istnieje. Panel podaje identyfikator
// z wyszukiwarki, więc w praktyce zawsze będzie poprawny; to zabezpieczenie
// na wywołania poza panelem i na pomyłkę przy kopiowaniu.
//
// Dwa źródła, bo gracz może być w serwisie na dwa sposoby:
//
//   1. typował - nazwa leży wtedy w tabelach typów razem z typem
//      i przeżywa archiwizację turnieju (findNameFromPicks);
//   2. logował się na stronie, ale nigdy nie typował - wtedy ma tylko
//      wiersz w user_profiles.
//
// Drugi przypadek nie jest teoretyczny: to dokładnie ten gracz, dla którego
// ta funkcja powstała - ktoś, kto nie zdążył oddać pierwszego typu.

/** Identyfikator Discorda: same cyfry, 17-20 znaków. */
export function wygladaJakDiscordId(wartosc) {
  return /^\d{17,20}$/.test(String(wartosc ?? ""));
}

/**
 * Nazwa gracza albo null, gdy serwis go nie zna.
 *
 * @param {object} args
 * @param {object} args.pool
 * @param {Function} args.findNameFromPicks  (eventId, userId) => nazwa|null
 * @param {number} args.eventId
 * @param {string} args.userId
 */
export async function znajdzNazweGracza({
  pool,
  findNameFromPicks,
  eventId,
  userId,
}) {
  const zTypow = await findNameFromPicks(eventId, userId);

  if (zTypow) return zTypow;

  // user_profiles nie ma kolumny guild_id - wiersz jest wspólny dla
  // całego serwisu, bo to konto Discorda, a nie członkostwo.
  const [[profil]] = await pool.query(
    `
    SELECT COALESCE(displayname, username) AS nazwa
    FROM user_profiles
    WHERE user_id = ?
    LIMIT 1
    `,
    [userId],
  );

  return profil?.nazwa ?? null;
}
