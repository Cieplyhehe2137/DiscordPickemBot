// Miejsce gracza w turnieju, liczone w SQL - jeden zapis zamiast pieciu kopii.
//
// CZEGO BRAKOWALO. Ten sam blok stal doslownie w pieciu plikach: na profilu
// gracza (miejsce w tym turnieju i lista pozostalych startow), w klasyfikacji
// wszech czasow, w karierze i w podsumowaniu serwera. Pieciokrotnie ten sam
// CAST, ten sam COALESCE, to samo okno.
//
// ALE WAZNIEJSZE OD SAMEJ KOPII BYLO TO, ZE LICZYLY CO INNEGO NIZ TABELA.
// Kolejnosc w tabeli turnieju ustala drabina z lib/tieBreak.js, a te piec
// zapytan rozstrzygalo remis po `user_id` - czyli po dacie zalozenia konta na
// Discordzie. Zmierzone na produkcji, miejsce z tabeli kontra miejsce z tego
// zapytania:
//
//   iem-cologne-major-2026     523 graczy, 388 (74%) ma inne miejsce, do 36
//   iem-krakow-2026            262 graczy, 173 (66%) ma inne miejsce, do 16
//   pgl-major-singapore-2026   220 graczy, 126 (57%) ma inne miejsce, do 21
//   epl-season24                59 graczy,  32 (54%) ma inne miejsce, do  9
//   budapest-major-2025        509 graczy, zero roznic
//
// Budapeszt nie rozjezdza sie dlatego, ze nikt tam nie typowal meczow: cala
// drabina stoi na zerach, wiec obie strony spadaja do `user_id` i wychodzi to
// samo. Wszedzie indziej drabina realnie przestawia remisy, a remisy sa
// regula, nie wyjatkiem - w Kolonii 101 z 200 czolowych graczy dzieli punkty
// z kims innym.
//
// JAK TO POGODZONO: REMIS DOSTAJE WSPOLNY NUMER.
//
// Drabiny nie da sie tu powtorzyc - tabela `leaderboard` trzyma wylacznie
// `total_points`, a zarobione trafienia, exacty i skutecznosc licza sie
// z typow w innych tabelach. Zapytanie o miejsce jednego gracza nie ma ich
// skad wziac bez przeliczenia calego rankingu.
//
// Skoro numer miejsca nie moze zalezec od drabiny, to NIE ZALEZY OD NIEJ PO
// OBU STRONACH: rowne punkty znacza rowne miejsce (1, 2, 2, 4), a drabina
// ustala juz tylko KOLEJNOSC WYSWIETLANIA wewnatrz remisu i podpis "czym to
// rozstrzygnieto". Ta sama regula stoi w rankPlayers() w lib/tieBreak.js
// i w test/eventRank.test.js sprawdza ja wspolny test.
//
// DLACZEGO `user_id` ZNIKA Z ORDER BY. RANK() nadaje wspolny numer wierszom
// nierozroznialnym dla ORDER BY. Gdyby w sortowaniu zostal `user_id`, kazdy
// wiersz bylby rozroznialny i RANK() zachowalby sie dokladnie jak
// ROW_NUMBER() - czyli nie zmienioby sie nic. Dlatego sortowanie jest TYLKO
// po punktach.
//
// Kolejnosc wierszy w wyniku przestaje byc przez to ustalona, ale zadne
// z pieciu zapytan jej nie uzywa: cztery filtruja do jednego gracza, a piate
// sumuje po turniejach.

/**
 * Policzone miejsca w klasyfikacji, po jednym wierszu na gracza i turniej.
 *
 * PARTITION BY event_id liczy miejsca osobno w kazdym turnieju, wiec jedno
 * przejscie po tabeli (dzis okolo 1600 wierszy) daje komplet.
 *
 * @param where pelna klauzula WHERE albo pusty napis; filtr po GRACZU tu nie
 *              nalezy - w srodku obcinalby stawke, wzgledem ktorej liczy sie
 *              miejsce, wiec idzie na zewnatrz tego podzapytania
 */
export function rankedLeaderboardSql({ where = "" } = {}) {
  return `
    SELECT
        event_id,
        CAST(user_id AS CHAR CHARACTER SET utf8mb4)
          COLLATE utf8mb4_unicode_ci AS user_id,

        COALESCE(total_points, 0) AS total_points,

        RANK() OVER (
            PARTITION BY event_id
            ORDER BY COALESCE(total_points, 0) DESC
        ) AS rank_position,

        COUNT(*) OVER (PARTITION BY event_id) AS uczestnicy

    FROM leaderboard
    ${where}`;
}
