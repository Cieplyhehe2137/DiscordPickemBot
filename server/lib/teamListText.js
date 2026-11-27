// Rozbior listy druzyn zapisanej w jednej kolumnie.
//
// Typy i wyniki faz leza w bazie jako JEDEN napis na wiersz:
// `advancing` = "Eternal Fire, PARIVISION, Team Liquid". Nie ma tabeli
// posredniej, wiec kazdy, kto chce policzyc cokolwiek na poziomie druzyny,
// musi ten napis rozlozyc - i az do teraz kazdy robil to u siebie.
//
// DWIE UMOWY, NIE JEDNA. To wazne, bo nazwy sa podobne, a zachowanie nie
// jest identyczne:
//
//   splitTeamsCsv  - czysty CSV. Zdejmuje nawiasy i cudzyslowy, dzieli na
//                    przecinkach i srednikach. Napis `["A, B"]` da
//                    ["A", "B"], bo przecinek w nazwie jest dla niej
//                    separatorem jak kazdy inny.
//
//   splitTeams     - w server/lib/phasePicks.js. NAJPIERW probuje
//                    JSON.parse, a dopiero po nieudanej probie schodzi na
//                    te sama sciezke CSV. Napis `["A, B"]` da ["A, B"].
//
// Na dzisiejszych danych roznicy nie widac: w PGL Major Singapore wszystkie
// 435 wartosci pol `pick_3_0`, `pick_0_3` i `advancing` to zwykly CSV, zero
// zapisow JSON (zmierzone 2026-11-27 na produkcji). Nawet przypadek
// przypiety w test/phasePicks.test.js - `["G2", "B8"]` - wychodzi tak samo
// pod obiema umowami, bo CSV zdejmuje nawiasy i cudzyslowy, a potem dzieli
// na tym samym przecinku.
//
// CZEMU WIEC NIE JEDNA FUNKCJA. Bo zrownanie ich to zmiana w czytaniu
// typow, a typy bramkuja punkty. Rozchodza sie dokladnie tam, gdzie nazwa
// druzyny zawiera przecinek wewnatrz zapisu JSON - przypadek, ktorego dzis
// nie ma w bazie, ale ktory wejdzie razem z pierwsza taka nazwa. Dopoki nie
// ma potrzeby, kazda strona czyta po swojemu, a roznica stoi opisana tutaj
// zamiast byc niespodzianka.

/**
 * Lista druzyn z kolumny tekstowej, umowa CSV.
 *
 * @param {unknown} wartosc surowa wartosc kolumny
 * @returns {string[]} nazwy bez bialych znakow, bez pustych
 */
export function splitTeamsCsv(wartosc) {
  if (!wartosc) return [];

  return String(wartosc)
    .replace(/[[\]"]+/g, "")
    .split(/[;,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
