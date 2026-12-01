// Wartosc z bazy na liczbe, z wartoscia zapasowa przy braku danych.
//
// mysql2 zwraca DECIMAL i BIGINT jako napisy, a SUM() po pustym zbiorze
// jako null - stad ta funkcja istnieje w ogole.
//
// Ta sama siedmiolinijkowa funkcja stala w JEDENASTU modulach server/lib.
// Roznila je jedna rzecz: wartosc zapasowa.
//
//   0      allTime, mvpVote, playerHistory, pointsProgress
//   null   headToHead, mapReading, playerCareer, pickStats, teamStats,
//          upsets, userAudit
//
// Na stronie to nie drobiazg: `0` rysuje sie jako zero, `null` jako
// myslnik albo brak wiersza - czyli "zagral i ma zero" kontra "nie ma
// danych". Dlatego scalenie NIE sprowadza wszystkiego do jednej
// domyslnej: sa dwa warianty jednej implementacji, a kazdy modul
// importuje swoj pod dawna nazwa lokalna. Dzieki temu ani jedno
// wywolanie nie zmienilo znaczenia.
//
// Czesc wywolan podaje zapas jawnie (najczesciej `, 0`, raz `, 1`
// w userAudit) - dlatego drugi parametr zostaje w obu wariantach.

function toNumber(value, fallback) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const n = Number(value);

  return Number.isFinite(n) ? n : fallback;
}

/** Brak danych to zero. */
export function numberOrZero(value, fallback = 0) {
  return toNumber(value, fallback);
}

/** Brak danych to pustka - strona rysuje myslnik. */
export function numberOrNull(value, fallback = null) {
  return toNumber(value, fallback);
}
