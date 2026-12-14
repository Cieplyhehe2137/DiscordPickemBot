// Co rozstrzyga REMIS w tabeli turnieju - i co o tym mowi graczowi.
//
// CZEGO BRAKOWALO. Kolejnosc przy rownych punktach ustalala drabina wpisana
// wprost w sortowanie w lib/leaderboardData.js: punkty, trafieni zwyciezcy,
// trafione mapy, exacty, a na koncu `user_id`. Dwie rzeczy byly z nia nie tak.
//
// Po pierwsze, TRAFIENI ZWYCIEZCY MIERZA PRAWIE TO SAMO, CO PUNKTY - punkty
// meczowe w wiekszosci z nich pochodza - a w czesci mierza obecnosc: kto
// obstawil wiecej meczow, ten ma wiecej trafien. Przy rownych punktach to
// rozstrzygniecie niewiele dodaje.
//
// Po drugie, OSTATNI SZCZEBEL TO DATA ZALOZENIA KONTA NA DISCORDZIE.
// Na dole tabeli jest tylko gwarancja powtarzalnej kolejnosci; na pierwszym
// miejscu bylby nie do obronienia.
//
// TO NIE JEST OBAWA TEORETYCZNA. Zmierzone na produkcji:
//
//   IEM Krakow 2026     miejsce 1 i 2 maja PO 156 PUNKTOW, rozdzielily je
//                       dopiero trafieni zwyciezcy (34 do 32) - i nic na
//                       stronie o tym nie mowilo. Podium wygladalo tak samo,
//                       jak gdyby dzielilo ich dwadziescia punktow.
//   PGL Major Singapore czolowka konczyla turniej w odstepach jednego punktu
//                       (296 / 287 / 286).
//   wszystkie turnieje  punkty dzieli z kims innym od 68% do 98% stawki.
//
// Remis rozstrzygniety niewidocznie zawsze wyglada na blad, nawet gdy jest
// poprawny - dlatego ten modul nie tylko ustala kolejnosc, ale te zwraca,
// CZYM ja ustalil (pole `tie_break`).
//
// CZYSTY, BEZ ZAPYTAN - cala regule da sie sprawdzic bez bazy, co robi
// test/tieBreak.test.js. Wszystkie szczeble licza sie z pol, ktore wiersz
// rankingu juz ma, wiec drabina nie kosztuje ani jednego zapytania wiecej.
//
// JEDNO ZRODLO KOLEJNOSCI. Bot nie sortuje rankingu u siebie, tylko pyta te
// sama trase, z ktorej czyta strona - powod stoi w naglowku
// utils/fetchTournamentStandings.js i jest nim wlasnie remis z Krakowa.

/** Ile pierwszych miejsc dostaje wyjasnienie remisu. */
export const PODIUM = 3;

/**
 * Szczeble PO PUNKTACH, w kolejnosci rozstrzygania.
 *
 * ZAROBIONE TRAFIENIA jako pierwszy szczebel, bo przy rownych punktach
 * pytanie nie brzmi "ile zebral", tylko "za co". Zmierzone w Kolonii
 * (komentarz w lib/matchDifficulty.js): 39 ze 106 rozstrzygnietych meczow
 * trafilo ponad 85% pola, a lezy na nich 55% wszystkich trafien. Zarobione
 * trafienia to te same trafienia bez tych prezentow od tlumu.
 *
 * EXACTY dalej, bo dokladny wynik mapy jest najtrudniejsza pojedyncza
 * rzecza do trafienia w calym systemie.
 *
 * SKUTECZNOSC na koncu, bo przy rownych punktach i rownych trafieniach
 * wyzej ma stac ten, komu zajelo to mniej typow. To ta sama mysl, co
 * w lib/accuracyRanking.js: ranking punktowy w duzej mierze mierzy obecnosc.
 */
export const LADDER = ["earned_hits", "exact_maps", "accuracy"];

/**
 * Drabina turniejow ROZLICZONYCH PO STAREMU - dokladnie ta, ktora stala
 * w sortowaniu wczesniej.
 */
export const LEGACY_LADDER = ["correct_winners", "correct_maps", "exact_maps"];

/**
 * Turnieje, ktore zostaja przy starej drabinie.
 *
 * Wszystkie sa ZAMKNIETE I ZARCHIWIZOWANE, wiec ich punkty juz sie nie
 * zmienia, a kolejnosc, ktora ludzie widzieli jako ostateczna, ma zostac
 * taka, jaka byla - tak samo jak nie przeliczamy punktow zamknietego
 * turnieju (patrz rules/scoringHistory.js). Nowy turniej nie trafia na te
 * liste, wiec dostaje nowa drabine bez zadnego wpisu tutaj.
 *
 * Nazwa stoi obok sluga dla czytajacego, nie dla kodu - turniej z tej listy
 * jest zamkniety, wiec jego nazwa juz sie nie zmieni.
 */
export const LEGACY_EVENTS = [
  { slug: "iem-cologne-major-2026", name: "IEM Cologne Major 2026" },
  { slug: "starladder-budapest-major-2025", name: "StarLadder Budapest Major 2025" },
  { slug: "iem-krakow-2026", name: "IEM Kraków 2026" },
  { slug: "epl-season24", name: "ESL Pro League Season 24" },
  { slug: "pgl-major-singapore-2026", name: "PGL Major Singapore 2026" },
];

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Zwykle pole liczbowe: wiecej znaczy wyzej. */
function pole(nazwa) {
  return {
    compare: (a, b) => num(b[nazwa]) - num(a[nazwa]),
    value: (row) => num(row[nazwa]),
  };
}

/*
 * Skutecznosc porownuje sie UŁAMKIEM, nie zaokraglonym procentem.
 *
 * Wiersz niesie `accuracy` juz zaokraglone do calych procent, a na nim
 * 67,4% i 67,0% sa tym samym - czyli szczebel milczalby tam, gdzie ma
 * rozstrzygac. Mnozenie na krzyz porownuje te same dwa ulamki w liczbach
 * calkowitych, wiec bez bledu zaokraglenia zmiennoprzecinkowego.
 *
 * Zero typow to zero procent, a nie brak wyniku: gracz, ktory punkty ma
 * wylacznie z faz, stoi nizej od kogos, kto cokolwiek trafil w meczach.
 */
const SKUTECZNOSC = {
  compare: (a, b) => {
    const at = num(a.total_predictions);
    const bt = num(b.total_predictions);

    if (at <= 0 && bt <= 0) return 0;
    if (at <= 0) return num(b.correct_winners) > 0 ? 1 : 0;
    if (bt <= 0) return num(a.correct_winners) > 0 ? -1 : 0;

    return num(b.correct_winners) * at - num(a.correct_winners) * bt;
  },

  value: (row) => num(row.correct_winners),

  // Mianownik idzie osobno, bo "34 z 50" mowi to, czego sam procent nie
  // mowi - a przy rownych zaokraglonych procentach jest jedynym napisem,
  // ktory nie wyglada na pomylke.
  of: (row) => num(row.total_predictions),
};

const SZCZEBLE = {
  earned_hits: pole("earned_hits"),
  exact_maps: pole("exact_maps"),
  correct_winners: pole("correct_winners"),
  correct_maps: pole("correct_maps"),
  accuracy: SKUTECZNOSC,
};

/** Czy ten slug ma nowa drabine, i czy tlumaczy remisy na podium. */
export function tieBreakFor(slug) {
  const legacy = LEGACY_EVENTS.some((e) => e.slug === String(slug));

  return {
    legacy,
    ladder: legacy ? LEGACY_LADDER : LADDER,

    // Stary turniej zostaje DOKLADNIE taki, jaki byl - takze bez nowego
    // podpisu pod wierszem. Jedna bramka, zero stanow posrednich.
    explain: !legacy,
  };
}

/**
 * Porownanie dwoch wierszy wedlug podanej drabiny.
 *
 * `user_id` na samym koncu TYLKO po to, zeby kolejnosc byla powtarzalna
 * miedzy przebiegami - nie zeby cokolwiek rozstrzygac.
 */
// Bez export: jedynym odbiorca jest rankPlayers w tym samym pliku.
function compareByLadder(ladder = LADDER) {
  const szczeble = ladder.map((key) => SZCZEBLE[key]).filter(Boolean);

  return (a, b) => {
    const punkty = num(b.total_points) - num(a.total_points);
    if (punkty !== 0) return punkty;

    for (const szczebel of szczeble) {
      const roznica = szczebel.compare(a, b);
      if (roznica !== 0) return roznica;
    }

    return String(a.user_id).localeCompare(String(b.user_id));
  };
}

/** Pierwszy szczebel, na ktorym te dwa wiersze sie rozchodza. */
function rozstrzygniecie(a, b, ladder) {
  for (const key of ladder) {
    const szczebel = SZCZEBLE[key];
    if (!szczebel) continue;

    if (szczebel.compare(a, b) !== 0) return key;
  }

  return null;
}

function opis({ row, rival, key, ahead, players }) {
  const szczebel = SZCZEBLE[key];

  // Brak szczebla znaczy, ze drabina sie wyczerpala: tych dwoch nie da sie
  // rozdzielic zadna z liczb, ktore mamy. Kolejnosc miedzy nimi ustala juz
  // tylko identyfikator, wiec wiersz mowi o tym wprost - ex aequo.
  if (!szczebel) {
    return { step: null, ahead, players };
  }

  const wpis = {
    step: key,
    value: szczebel.value(row),
    rivalValue: szczebel.value(rival),
    ahead,
    players,
  };

  if (szczebel.of) {
    wpis.of = szczebel.of(row);
    wpis.rivalOf = szczebel.of(rival);
  }

  return wpis;
}

/**
 * Ustawia tabele i dopisuje miejsca - a przy remisie na podium takze to,
 * czym ten remis rozstrzygnieto.
 *
 * ROWNE PUNKTY DOSTAJA ROWNY NUMER (1, 2, 2, 4) - szczegoly i pomiary przy
 * samym przypisaniu nizej.
 *
 * Wczesniej numery byly geste (1, 2, 3, ...) takze przy ex aequo, a stalo za
 * tym zdanie, ze "dzielony numer rozjechalby sie z miejscem liczonym w SQL
 * na profilu gracza". To okazalo sie odwrotnoscia prawdy: numery geste
 * wlasnie sie z nim rozjezdzaly, bo po tamtej stronie remis rozstrzygal
 * `user_id`, a nie drabina. Zmierzone - 388 z 523 graczy w Kolonii.
 *
 * Numer miejsca czyta sporo rzeczy naraz i wszystkie znosza wspolny numer:
 * odznaki (web/src/lib/badges.js, prog `rank <= 3`) przyznaja sie po
 * wartosci, wiec przy remisie na drugim miejscu dostana je obaj; podium na
 * stronie i w podsumowaniu na Discordzie wybiera klase po numerze, wiec dwa
 * srebra i brak brazu to dokladnie to, co ma pokazac; stronicowanie
 * i "znajdz mnie" licza z POZYCJI w liscie, nie z numeru, wiec ich to nie
 * dotyczy.
 *
 * @param players wiersze rankingu z policzonymi polami (punkty, zarobione
 *                trafienia, exacty, trafienia i liczba typow)
 * @param ladder  szczeble po punktach, z tieBreakFor()
 * @param explain czy dopisywac `tie_break` (stare turnieje: nie)
 * @param podium  ile pierwszych miejsc dostaje wyjasnienie
 */
export function rankPlayers({
  players = [],
  ladder = LADDER,
  explain = true,
  podium = PODIUM,
} = {}) {
  const ulozone = [...(players || [])]
    .filter(Boolean)
    .sort(compareByLadder(ladder));

  const zMiejscami = ulozone.map((player) => ({ ...player }));

  // Grupa to ciag wierszy o TYCH SAMYCH punktach. Jest jednostka trzech
  // rzeczy naraz: numeru miejsca, rozstrzygniecia remisu i decyzji "czy to
  // dotyka podium" - przy remisie na miejscach 3 i 4 podpis dostaja oba
  // wiersze, bo oba sa o to podium.
  let poczatek = 0;

  while (poczatek < zMiejscami.length) {
    let koniec = poczatek + 1;

    while (
      koniec < zMiejscami.length &&
      num(zMiejscami[koniec].total_points) ===
        num(zMiejscami[poczatek].total_points)
    ) {
      koniec += 1;
    }

    const grupa = zMiejscami.slice(poczatek, koniec);

    /*
     * ROWNE PUNKTY TO ROWNE MIEJSCE (1, 2, 2, 4).
     *
     * Numer bral sie wczesniej z pozycji w posortowanej liscie, wiec rosl
     * co wiersz takze wewnatrz remisu - a o kolejnosci wewnatrz remisu
     * decyduje drabina wyzej. Tego samego nie da sie powtorzyc w SQL-u,
     * bo tabela `leaderboard` trzyma wylacznie `total_points`, a profil
     * gracza, kariera, wszech czasy i podsumowanie serwera licza miejsce
     * wlasnie z niej. Przez to ten sam gracz widzial dwa rozne miejsca:
     * zmierzone na produkcji, w Kolonii 388 z 523 osob, roznica do 36.
     *
     * Numer zalezy wiec TYLKO od punktow - po obu stronach tak samo.
     * Drabina nie znika: nadal ustala kolejnosc wyswietlania wewnatrz
     * remisu i to, czym remis rozstrzygnieto (`tie_break`). Powod
     * i pomiary stoja w lib/eventRankSql.js.
     *
     * Kolejne miejsce po remisie PRZESKAKUJE: po dwoch drugich idzie
     * czwarte, bo trzecie jest zajete. Tak liczy RANK() w SQL-u i tak
     * samo czyta to kazdy, kto widzial tabele wynikow.
     */
    const miejsce = poczatek + 1;

    for (const row of grupa) row.rank = miejsce;

    if (!explain) {
      poczatek = koniec;
      continue;
    }

    /*
     * REMIS NA ZERZE TO NIE REMIS O PODIUM.
     *
     * Do rankingu wchodzi takze ten, kto jeszcze nic nie ugral (patrz
     * "typujacy bez ani jednego punktu TEZ jest w rankingu"
     * w test/leaderboardRoute.test.js), wiec w pierwszych godzinach
     * turnieju cala tabela stoi na zerze. Podpis "nic ich nie rozdziela"
     * na trzech pierwszych miejscach mowilby wtedy o walce, ktorej nie
     * ma - nikt nie zdobyl jeszcze ani punktu.
     */
    const oCos = num(grupa[0].total_points) > 0;

    if (grupa.length > 1 && oCos && grupa[0].rank <= podium) {
      grupa.forEach((row, i) => {
        // Z kim ten wiersz jest porownywany: z nastepnym w grupie, a dla
        // ostatniego - z poprzednim. Zawsze z sasiadem, bo to jego ten
        // wiersz wyprzedzil albo to on wyprzedzil jego.
        const ahead = i < grupa.length - 1;
        const rival = ahead ? grupa[i + 1] : grupa[i - 1];

        row.tie_break = opis({
          row,
          rival,
          key: rozstrzygniecie(row, rival, ladder),
          ahead,
          players: grupa.length,
        });
      });
    }

    poczatek = koniec;
  }

  return zMiejscami;
}
