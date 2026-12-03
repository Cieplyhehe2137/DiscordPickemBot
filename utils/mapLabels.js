// Nazwa mapy w serii: po prostu jej NUMER.
//
// DLACZEGO NIE "PICK <DRUZYNA>" I "DECIDER".
//
// Do 2026-12-03 ta funkcja wyliczala, kto wybral mape, z formatu serii:
// w BO3 mapa 1 to pick druzyny A, mapa 2 pick druzyny B, mapa 3 decider.
// To wyliczenie bylo BLEDNE i nie dalo sie go naprawic, z dwoch powodow
// naraz:
//
//  1. Kolejnosc pickow ustala procedura veto, a nie to, ktora druzyne
//     wpisano w panelu jako pierwsza. Zmierzone na produkcji, 37 meczow
//     ESL Pro League Season 24, 113 map porownanych z prawdziwym veto:
//     48 niezgodnych, czyli 42% etykiet klamalo.
//
//  2. W chwili, gdy etykieta jest komukolwiek potrzebna - czyli gdy gracz
//     typuje - veto jeszcze sie nie odbylo. Kto jest "druzyna A", a kto
//     "B", wiadomo dopiero tuz przed meczem.
//
// Numer mapy jest prawdziwy zawsze i od poczatku. Nazwa mapy (Mirage,
// Dust2) to osobna sprawa i pokazuje sie obok, gdy veto ja juz ustali.
//
// BO1 tez dostaje "Mapa 1": jedna mapa to nadal mapa pierwsza, a wyjatek
// kosztowal wiecej uwagi, niz byl wart.

function getMapLabel(mapNo) {
  return `Mapa ${Number(mapNo)}`;
}

function maxMapsFromBo(bestOf) {
  const bo = Number(bestOf);
  if (bo === 1) return 1;
  if (bo === 3) return 3;
  return 5;
}

module.exports = {
  getMapLabel,
  maxMapsFromBo,
};
