/**
 * KLUCZ SLOTU -> NAZWA KOLUMNY, dla faz, ktore nie maja kolumny `picks`.
 *
 * Double Elimination dostal w migracji 0018 kolumne `picks` z typem pod
 * kluczem slotu, wiec tam miejsce ma KAZDY slot. Swiss, Play-In i Playoffs
 * maja wylacznie stale kolumny (swiss_predictions: pick_3_0, pick_0_3,
 * advancing; playin_predictions: teams; playoffs_predictions:
 * semifinalists, finalists, winner, third_place_winner) - sprawdzone
 * w information_schema, nie zgadniete.
 *
 * CO Z TEGO WYNIKA. Te strony moga brac z konfiguracji ETYKIETY, LIMITY,
 * OPCJONALNOSC i REGULE ROZLACZNOSCI - bo to wszystko opisuje sloty, ktore
 * juz istnieja. Nie moga natomiast przyjac slotu ZADEKLAROWANEGO PONAD
 * schemat: nie ma go gdzie zapisac. Narysowanie takiego pola byloby
 * powtorzeniem bledu, ktory naprawialem w trasie wyniku fazy - pole dawalo
 * sie wypelnic i przepadalo bez sladu.
 *
 * Dlatego strony wprost mowia, ze slotu nie obsluguja, zamiast go pominac.
 */

export const SWISS_COLUMNS = {
  x3_0: "three_zero",
  x0_3: "zero_three",
  advancing: "advancing",
};

export const PLAYIN_COLUMNS = {
  teams: "teams",
};

export const PLAYOFFS_COLUMNS = {
  semifinalists: "semifinalists",
  finalists: "finalists",
  winner: "winner",
  third: "third_place_winner",
};

/**
 * Sloty, ktore ta faza umie zapisac, i te ponad schemat - osobno.
 *
 * Kolejnosc bierze sie z DEKLARACJI, nie z mapy kolumn: konfiguracja moze
 * ustawic sloty w innej kolejnosci niz domyslna i formularz ma za nia isc.
 */
export function splitByStorage(sloty, kolumny) {
  const lista = Array.isArray(sloty) ? sloty : [];

  return {
    zapisywalne: lista.filter((slot) => slot?.klucz in kolumny),
    bezMiejsca: lista.filter((slot) => slot?.klucz && !(slot.klucz in kolumny)),
  };
}

/**
 * Zapisany typ pod kluczem slotu - z kolumny, ktora mu odpowiada.
 */
export function savedPick(prediction, klucz, kolumny) {
  const kolumna = kolumny[klucz];

  if (!kolumna) return [];

  const wartosc = prediction?.[kolumna];

  return Array.isArray(wartosc) ? wartosc : [];
}
