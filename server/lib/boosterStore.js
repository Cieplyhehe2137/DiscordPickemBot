// Zapis i odczyt Pick'Em Boosterów - sam dostęp do tabeli, bez bramek.
//
// PO CO OSOBNO, I DLACZEGO TUTAJ. Boostera stawia się z dwóch miejsc:
//
//   1. ze strony     POST /api/public/matches/:matchId/booster   (API, ESM)
//   2. z Discorda    przycisk w panelu typowania meczu           (bot, CJS)
//
// Oba zapisy muszą pilnować dokładnie tego samego, więc istnieją tu raz,
// a bot sięga po nie przez `await import(...)` - tak samo jak
// utils/rankMovement.js sięga po server/lib/leaderboardDays.js.
//
// CZEGO TU NIE MA, CELOWO:
//
//   - żadnej bramki czasowej. Czy mecz się zaczął, czy gracz należy do
//     serwera i czy typowanie jest otwarte - to wie wołający i tylko on,
//     bo bot i API sprawdzają to zupełnie inaczej;
//   - żadnego liczenia doby. Robi to server/lib/boosterDay.js, a tutaj
//     `dzien` przychodzi gotowy;
//   - żadnego kasowania. Boostera NIE DA SIĘ przenieść ani cofnąć - tak
//     brzmi zasada, więc nie ma na to funkcji. Brak wiersza jest jedynym
//     stanem „bez Boostera".
//
// KOLUMNA `dzien` WRACA NAPISEM, nie obiektem Date. Jest typu DATE, czyli
// sama data bez godziny i bez strefy - mysql2 zrobilby z niej polnoc
// w strefie puli, a ta sama data dalaby w JSON-ie inny dzien zaleznie od
// procesu. DATE_FORMAT w zapytaniu konczy to na wejsciu.
//
// LIMIT „JEDEN NA DOBĘ" PILNUJE BAZA, nie ten plik. Dwa klucze UNIQUE
// w migracji 0016 (uniq_booster_dzien i uniq_booster_mecz) odrzucają drugi
// wpis nawet wtedy, gdy gracz kliknie dwa razy w tej samej sekundzie
// z dwóch urządzeń naraz - czego sprawdzenie „czy już ma?" w kodzie nie
// wyłapie, bo między odczytem a zapisem mieści się cudzy zapis.

/** Którą regułę złamał odrzucony zapis - rozpoznana po nazwie klucza. */
function powodOdmowy(blad) {
  const tekst = String(blad?.message || "");

  if (tekst.includes("uniq_booster_dzien")) return "JUZ_DZIS";
  if (tekst.includes("uniq_booster_mecz")) return "JUZ_TEN_MECZ";

  return null;
}

/**
 * Godzina startu meczu jako JEDNOZNACZNA chwila.
 *
 * PO CO OSOBNE ZAPYTANIE, skoro wolajacy ma juz wiersz meczu. Kolumna
 * start_time_utc jest typu DATETIME, czyli gole cyfry bez strefy, a mysql2
 * nadaje im strefe z konfiguracji puli: API ustawia timezone "Z", pula bota
 * nie ustawia NICZEGO, wiec bierze strefe maszyny. Obiekt Date z zapytania
 * bota opisuje wiec inna chwile niz ten sam wiersz czytany przez API -
 * zimą o godzine, latem o dwie.
 *
 * DATE_FORMAT dopisuje "Z" po stronie bazy, wiec napis mowi, o ktora chwile
 * chodzi, niezaleznie od tego, kto pyta.
 *
 * @returns {string|null} "RRRR-MM-DDTHH:MM:SSZ" albo null, gdy mecz nie ma
 *   godziny startu (turnieje z importu nie maja jej wcale).
 */
export async function startMeczuIso({ pool, guildId, matchId }) {
  const [[wiersz]] = await pool.query(
    `
    SELECT DATE_FORMAT(start_time_utc, '%Y-%m-%dT%H:%i:%sZ') AS start_iso_utc
    FROM matches
    WHERE guild_id = ?
      AND id = ?
    LIMIT 1
    `,
    [guildId, matchId],
  );

  return wiersz?.start_iso_utc || null;
}

/**
 * Stawia Boostera na mecz.
 *
 * @returns {{ok: boolean, powod: string|null}}
 *   ok: true           - wiersz zapisany
 *   powod JUZ_DZIS     - gracz ma już dzisiejszego Boostera gdzie indziej
 *   powod JUZ_TEN_MECZ - ten mecz już ma Boostera tego gracza
 */
export async function aktywujBooster({
  pool,
  guildId,
  eventId,
  userId,
  matchId,
  dzien,
}) {
  try {
    await pool.query(
      `
      INSERT INTO match_boosters (
        guild_id,
        event_id,
        user_id,
        match_id,
        dzien
      )
      VALUES (?, ?, ?, ?, ?)
      `,
      [guildId, eventId, userId, matchId, dzien],
    );

    return { ok: true, powod: null };
  } catch (blad) {
    const powod = powodOdmowy(blad);

    // Nieznany błąd leci dalej. Zamiana KAŻDEJ awarii zapisu na „masz już
    // Boostera" powiedziałaby graczowi nieprawdę i schowała awarię bazy.
    if (!powod) throw blad;

    return { ok: false, powod };
  }
}

/**
 * Dzisiejszy Booster gracza w tym turnieju, jeśli jakiś ma.
 *
 * Potrzebny, żeby pokazać stan PRZED kliknięciem: który mecz nosi ⚡ i czy
 * dzisiejszy Booster jest jeszcze do wzięcia.
 */
export async function dzisiejszyBooster({
  pool,
  guildId,
  eventId,
  userId,
  dzien,
}) {
  const [[wiersz]] = await pool.query(
    `
    SELECT match_id, DATE_FORMAT(dzien, '%Y-%m-%d') AS dzien
    FROM match_boosters
    WHERE guild_id = ?
      AND event_id = ?
      AND user_id = ?
      AND dzien = ?
    LIMIT 1
    `,
    [guildId, eventId, userId, dzien],
  );

  return wiersz || null;
}

/**
 * WSZYSTKIE Boostery gracza w turnieju - do znaczka ⚡ przy typach.
 *
 * Także te z minionych dni: ⚡ przy rozliczonym meczu mówi, skąd wzięło się
 * podwojenie punktów, więc musi zostać widoczne na zawsze.
 */
export async function boosteryGracza({ pool, guildId, eventId, userId }) {
  const [wiersze] = await pool.query(
    `
    SELECT match_id, DATE_FORMAT(dzien, '%Y-%m-%d') AS dzien
    FROM match_boosters
    WHERE guild_id = ?
      AND event_id = ?
      AND user_id = ?
    `,
    [guildId, eventId, userId],
  );

  return wiersze;
}
