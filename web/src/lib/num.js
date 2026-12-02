// Wartosc z API na liczbe, albo null przy braku danych.
//
// Ta sama funkcja stala w trzech modulach web/src/lib: badges,
// crowdBias i headToHeadStats. Wszystkie trzy mialy wariant "brak
// danych to pustka", bo strona rysuje wtedy myslnik, a nie zero.
//
// Blizniaczy modul stoi w server/lib/num.js. Nie jeden wspolny, bo
// web/src nie importuje niczego spoza web/ - zero precedensow - a
// katalog wspolny wymagalby ruszenia konfiguracji Vite i Cloudflare
// Pages dla funkcji o pieciu linijkach.

/** Brak danych to pustka - strona rysuje myslnik. */
export function numberOrNull(value, fallback = null) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const n = Number(value);

  return Number.isFinite(n) ? n : fallback;
}
