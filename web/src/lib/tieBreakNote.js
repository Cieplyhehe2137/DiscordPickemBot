// Podpis pod wierszem podium: czym rozstrzygnieto remis punktowy.
//
// CZEGO BRAKOWALO. Przy rownych punktach tabela i tak pokazywala miejsce
// pierwsze i drugie, tak samo jak gdyby dzielilo je dwadziescia punktow.
// Zmierzone na produkcji: w IEM Krakow 2026 czolowka skonczyla turniej
// z PO 156 PUNKTOW, a o pierwszym miejscu zdecydowal cichy szczebel
// w sortowaniu serwera. Remis rozstrzygniety niewidocznie wyglada na blad,
// nawet gdy jest poprawny.
//
// Sama regula - ktory szczebel rozstrzyga i w jakiej kolejnosci - stoi
// po stronie serwera, w server/lib/tieBreak.js, bo to ona ustala kolejnosc
// tabeli. Tutaj zostaje wylacznie zdanie do przeczytania.
//
// NIEZNANY SZCZEBEL NIE DRUKUJE SIE WCALE. Gdyby serwer dolozyl czwarty
// szczebel przed tlumaczeniem, `t` oddaloby sam klucz ("leaderboard.tie.x")
// i wiersz podium pokazalby go graczowi. Lepiej nie napisac nic.
//
// CZYSTY, BEZ IMPORTOW. Dostaje gotowe `t`, tak samo jak buildPickSummary
// obok - zeby dalo sie go sprawdzic w node:test bez Vite i bez Reacta.

/** Klucz zdania dla kazdego szczebla, ktory serwer potrafi przyslac. */
const ZDANIA = {
  earned_hits: "leaderboard.tie.earnedHits",
  exact_maps: "leaderboard.tie.exactMaps",
  accuracy: "leaderboard.tie.accuracy",
};

function liczba(wartosc) {
  const n = Number(wartosc);

  return Number.isFinite(n) ? n : 0;
}

/**
 * Jedna ze stron porownania, gotowa do wstawienia w zdanie.
 *
 * Mianownik ("34 z 50") idzie tam, gdzie serwer go podal - czyli przy
 * skutecznosci. Sam zaokraglony procent bylby tam mylacy: szczebel
 * rozstrzyga ulamkiem, wiec potrafi rozdzielic dwa wiersze, ktore na
 * cale procent maja tyle samo.
 */
function strona(wartosc, mianownik) {
  const ile = liczba(wartosc);

  return mianownik === undefined || mianownik === null
    ? String(ile)
    : `${ile}/${liczba(mianownik)}`;
}

/**
 * Zdanie o remisie albo null, gdy nie ma czego powiedziec.
 *
 * @param player wiersz rankingu; `tie_break` dopisuje serwer tylko tam,
 *               gdzie remis punktowy dotyka podium
 * @param t      tlumacz
 */
export function tieBreakNote(player, t) {
  const remis = player?.tie_break;

  if (!remis) return null;

  // Brak szczebla znaczy, ze cala drabina sie wyczerpala. Tych dwoch nie
  // rozdziela zadna liczba, ktora turniej o nich wie - i tak ma to zostac
  // napisane, zamiast udawac, ze o czyms zdecydowal identyfikator.
  if (!remis.step) return t("leaderboard.tie.exAequo");

  const klucz = ZDANIA[remis.step];

  if (!klucz) return null;

  return t(klucz, {
    value: strona(remis.value, remis.of),
    rival: strona(remis.rivalValue, remis.rivalOf),
  });
}
