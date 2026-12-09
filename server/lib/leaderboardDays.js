// Ranking turnieju DZIEŃ PO DNIU: jak tabela wyglądała po każdym dniu gry.
//
// SKĄD POMYSŁ. Zgłoszony przez gracza: suma punktów mówi, kto wygrał, ale
// nie mówi, jak się to robiło - kto prowadził po pierwszym dniu Swissa, kto
// odskoczył na jednym wieczorze, kto odrobił stratę w ostatniej fazie.
// Profil gracza ma to od dawna, ale po jednym graczu i mecz po meczu
// (lib/pointsProgress.js). Tu chodzi o CAŁĄ TABELĘ i o dzień jako jednostkę.
//
// NIE MA TU ŻADNEJ NOWEJ TABELY ANI ZADANIA W TLE - i to jest cała sztuczka.
// Zapisywanie codziennych migawek rankingu wyglądałoby prościej, ale
// zaczęłoby działać dopiero od dnia wdrożenia: 13 rozegranych dni turnieju,
// który właśnie trwa, byłoby bezpowrotnie stracone. Punkty wiszą przy
// meczach, a mecze mają godzinę - więc dzień da się ODTWORZYĆ, także wstecz.
//
// CZEGO TO NIE JEST. To nie jest zapis tego, co tabela POKAZYWAŁA tamtego
// wieczoru. Jeśli wynik meczu wpisano z opóźnieniem, na żywo tabela była
// wtedy niższa. To jest stan "ile kto miał za mecze rozegrane do tego dnia",
// czyli tabela liczona dzisiejszą wiedzą, ale ze wczorajszym zakresem gry.
//
// DLA KTÓRYCH TURNIEJÓW TO DZIAŁA (zmierzone na produkcji 2026-12-09):
//
//   PGL Major Singapore 2026   15 dni   102 mecze z godziną   DZIAŁA
//   ESL Pro League Season 24    8 dni    41 meczów z godziną  DZIAŁA
//   IEM Cologne Major 2026      0 dni     0 meczów z godziną  nie da się
//   IEM Kraków 2026             0 dni     0 meczów z godziną  nie da się
//   StarLadder Budapest         0 dni     brak meczów w bazie nie da się
//
// Trzy ostatnie były IMPORTOWANE i mają start_time_utc puste we wszystkich
// meczach - nie ma do czego przypiąć dnia. Widok zgłasza wtedy
// `dostepne: false`, a strona nie pokazuje przełącznika. To nie jest błąd
// do naprawienia: tej informacji po prostu nigdy nie było.
//
// SPRAWDZENIE WBUDOWANE W DANE: ostatni dzień MUSI dać dokładnie tę tabelę,
// którą widać dziś. Zmierzone na produkcji - Singapur 10 052 pkt z meczów
// + 2 734 pkt z faz = 12 786, czyli co do punktu suma z tabeli `leaderboard`;
// ESL 1 121 + 310 + 45 = 1 476, też co do punktu. Pilnuje tego test.

import { numberOrZero as liczbaAlbo } from "./num.js";
import { mapaNazw, NAZWY_SQL, nazwyParams } from "./participantNames.js";

// Ile wierszy jednego dnia oddajemy. Największy turniej w bazie ma 523
// typujących, więc limit nie dotyka dziś niczego - stoi po to, żeby
// odpowiedź nie rosła bez granicy, gdyby kiedyś doszło ich dziesięć razy
// tyle. Front dostaje CAŁY dzień i sam go stronicuje: tabela jest już
// policzona i ustawiona po miejscach, więc wycinanie strony na serwerze
// nie dawałoby tu nic poza drugim żądaniem na każde przewinięcie.
const MAKS_WIERSZY = 1000;

/**
 * Punkty fazowe z jednego źródła, przypisane do dnia.
 *
 * Tabele *_scores NIE MAJĄ własnego czasu (sprawdzone: ani jednej kolumny
 * czasowej), więc dnia trzeba im poszukać gdzie indziej. Każde źródło
 * dostaje dzień OSTATNIEGO meczu swojej fazy - bo tyle wiemy na pewno:
 * punkty za "kto wyjdzie 3-0" można było naliczyć dopiero wtedy, gdy ten
 * etap się skończył.
 *
 * swiss_scores ma kolumnę `stage` ("stage1"), a matches ma fazę
 * ("SWISS_STAGE1" albo "swiss_stage1" - zależnie od turnieju). Sklejenie
 * robi JS, po LOWER() z obu stron: porównanie tych kolumn w SQL potrafi
 * rzucić ER_CANT_AGGREGATE_2COLLATIONS, bo w tej bazie ta sama nazwa fazy
 * leży w różnych kolacjach.
 */
function fazaDlaEtapuSwiss(etap) {
  return `swiss_${String(etap || "").toLowerCase()}`;
}

/**
 * Jedna fala zapytań i złożenie wszystkich dni turnieju.
 *
 * Fala, nie łańcuch: żadne z tych zapytań nie potrzebuje wyniku pozostałych,
 * a podróż do tej bazy kosztuje około 175 ms (zmierzone w leaderboardData.js,
 * zerowy rozrzut). Pięć zapytań po kolei to byłaby sekunda samego czekania.
 */
export async function loadLeaderboardDays({ slug, pool }) {
  const [
    [[turniej]],
    [punktyMeczowe],
    [meczeDni],
    [punktySwiss],
    [punktyFaz],
    [nazwy],
  ] = await Promise.all([
    // Czy turniej w ogóle istnieje. Bez tego literówka w slugu wygląda
    // identycznie jak turniej importowany bez godzin meczów - a to dwie
    // różne odpowiedzi: 404 kontra "ten turniej nie ma historii dni".
    //
    // Idzie TĄ SAMĄ falą, a nie przed nią: pozostałe zapytania biorą
    // turniej podzapytaniem po slugu, więc nie czekają na ten wynik.
    pool.query("SELECT id FROM events WHERE slug = ? LIMIT 1", [slug]),

    // Punkty meczowe z DNIEM MECZU, nie z dniem policzenia. match_points ma
    // computed_at, ale to czas OSTATNIEGO przeliczenia - po wpisaniu wyniku
    // dowolnego meczu przesuwa się całej tabeli naraz i nie mówi już nic
    // o tym, kiedy punkty zarobiono.
    //
    // Złączenie idzie po match_id, bez porównywania guild_id: kolumny
    // guild_id mają w tej bazie trzy różne kolacje i porównanie ich między
    // tabelami rzuca MySQL 1267. Mecz i tak zna swój turniej, więc filtr
    // po event_id stoi na nim.
    pool.query(
      `
      SELECT CAST(mp.user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id,
             DATE_FORMAT(m.start_time_utc, '%Y-%m-%d') AS dzien,
             SUM(mp.points) AS punkty,
             SUM(CASE WHEN mp.source = 'series' AND mp.points > 0 THEN 1 ELSE 0 END) AS trafione
        FROM match_points mp
        JOIN matches m ON m.id = mp.match_id
       WHERE m.event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
         AND m.start_time_utc IS NOT NULL
       GROUP BY user_id, dzien
      `,
      [slug],
    ),

    // Dni turnieju i fazy, które się w nich rozgrywały. Stąd bierze się
    // zarówno lista dni do wyboru, jak i dzień zamknięcia każdej fazy.
    //
    // DATE_FORMAT, a nie DATE: sterownik oddaje DATE jako obiekt Date
    // w czasie lokalnym procesu, więc dzień potrafi przeskoczyć o jeden
    // wstecz albo w przód zależnie od strefy maszyny. Łańcuch "2026-11-24"
    // znaczy to samo wszędzie.
    pool.query(
      `
      SELECT DATE_FORMAT(start_time_utc, '%Y-%m-%d') AS dzien,
             LOWER(phase) AS faza,
             COUNT(*) AS meczow
        FROM matches
       WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
         AND start_time_utc IS NOT NULL
       GROUP BY dzien, faza
       ORDER BY dzien ASC
      `,
      [slug],
    ),

    // Punkty za typy fazowe Swissa, z etapem - każdy etap ląduje w dniu,
    // w którym się skończył.
    //
    // Bez filtra na `active`: tabela `leaderboard` też go nie ma (patrz
    // services/rebuildEventLeaderboard.js), a ostatni dzień tego widoku
    // musi dać dokładnie tę samą sumę co ona. Zgodność z kanonem jest tu
    // ważniejsza od tego, co wygląda na porządniejsze zapytanie.
    pool.query(
      `
      SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id,
             LOWER(stage) AS etap,
             SUM(points) AS punkty
        FROM swiss_scores
       WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
       GROUP BY user_id, etap
      `,
      [slug],
    ),

    // Pozostałe punkty fazowe. Jedno zapytanie na cztery tabele, bo każda
    // z nich to podróż - a wszystkie odpowiadają na to samo pytanie.
    pool.query(
      `
      SELECT user_id, zrodlo, SUM(punkty) AS punkty
      FROM (
          SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS user_id,
                 'playoffs' AS zrodlo, COALESCE(points, 0) AS punkty
            FROM playoffs_scores WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
        UNION ALL
          SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci,
                 'playin', COALESCE(points, 0)
            FROM playin_scores WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
        UNION ALL
          SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci,
                 'doubleelim', COALESCE(points, 0)
            FROM doubleelim_scores WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
        UNION ALL
          SELECT CAST(user_id AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci,
                 'mvp', COALESCE(points, 0)
            FROM mvp_scores WHERE event_id = (SELECT id FROM events WHERE slug = ? LIMIT 1)
      ) zrodla
      GROUP BY user_id, zrodlo
      `,
      [slug, slug, slug, slug],
    ),

    pool.query(NAZWY_SQL, nazwyParams(slug)),
  ]);

  if (!turniej) {
    return {
      dostepne: false,
      powod: "BRAK_TURNIEJU",
      dni: [],
      tabele: new Map(),
    };
  }

  return buildDays({
    punktyMeczowe,
    meczeDni,
    punktySwiss,
    punktyFaz,
    nazwy,
  });
}

/**
 * Składanie dni z surowych wierszy - bez bazy, więc da się to sprawdzić
 * testem na zwykłych tablicach.
 */
export function buildDays({
  punktyMeczowe = [],
  meczeDni = [],
  punktySwiss = [],
  punktyFaz = [],
  nazwy = [],
} = {}) {
  const dni = [...new Set(meczeDni.map((r) => String(r.dzien)))].sort();

  // Turniej importowany: mecze bez godzin, więc nie ma dnia, do którego
  // można by cokolwiek przypisać. Lepiej powiedzieć to wprost niż pokazać
  // przełącznik z jedną pozycją "nieznany dzień".
  if (dni.length === 0) {
    return { dostepne: false, powod: "BRAK_CZASOW", dni: [], tabele: new Map() };
  }

  const ostatniDzien = dni[dni.length - 1];

  // Faza -> dzień jej ostatniego meczu.
  const koniecFazy = new Map();

  for (const r of meczeDni) {
    const faza = String(r.faza || "");
    const dzien = String(r.dzien);

    if (!koniecFazy.has(faza) || koniecFazy.get(faza) < dzien) {
      koniecFazy.set(faza, dzien);
    }
  }

  // Punkty dnia na gracza: { punkty, trafione }.
  const przyrosty = new Map();

  function dodaj(userId, dzien, punkty, trafione = 0) {
    if (!punkty && !trafione) return;

    const klucz = `${dzien}|${userId}`;
    const biezace = przyrosty.get(klucz) || { punkty: 0, trafione: 0 };

    biezace.punkty += punkty;
    biezace.trafione += trafione;

    przyrosty.set(klucz, biezace);
  }

  for (const r of punktyMeczowe) {
    dodaj(
      String(r.user_id),
      String(r.dzien),
      liczbaAlbo(r.punkty),
      liczbaAlbo(r.trafione),
    );
  }

  // Ile punktów nie miało własnej daty i wylądowało w ostatnim dniu. Nie
  // jest to stan błędu - MVP tak właśnie działa, bo ogłasza się go na
  // koniec - ale widok ma mieć czym to powiedzieć, zamiast cicho przesuwać
  // komuś punkty o kilka dni.
  let bezDaty = 0;

  function dzienFazy(faza) {
    const dzien = koniecFazy.get(faza);

    return dzien || null;
  }

  for (const r of punktySwiss) {
    const punkty = liczbaAlbo(r.punkty);
    const dzien = dzienFazy(fazaDlaEtapuSwiss(r.etap));

    if (!dzien) bezDaty += punkty;

    dodaj(String(r.user_id), dzien || ostatniDzien, punkty);
  }

  for (const r of punktyFaz) {
    const punkty = liczbaAlbo(r.punkty);
    const zrodlo = String(r.zrodlo || "");

    // MVP ogłasza się po finale, więc jego dniem jest koniec turnieju -
    // i to jest reguła, a nie brak danych.
    const dzien = zrodlo === "mvp" ? ostatniDzien : dzienFazy(zrodlo);

    if (!dzien && zrodlo !== "mvp") bezDaty += punkty;

    dodaj(String(r.user_id), dzien || ostatniDzien, punkty);
  }

  const imiona = mapaNazw(nazwy);

  // Narastająco, dzień po dniu. Jeden przebieg po dniach, bo każdy dzień
  // jest poprzednim plus przyrost - liczenie każdego dnia od zera dałoby
  // ten sam wynik za kwadratową cenę.
  const sumy = new Map();
  const tabele = new Map();
  const spis = [];

  let poprzednieMiejsca = new Map();

  for (const dzien of dni) {
    let punktowDnia = 0;

    for (const [klucz, przyrost] of przyrosty) {
      if (!klucz.startsWith(`${dzien}|`)) continue;

      const userId = klucz.slice(dzien.length + 1);
      const biezace = sumy.get(userId) || { punkty: 0, trafione: 0 };

      biezace.punkty += przyrost.punkty;
      biezace.trafione += przyrost.trafione;
      punktowDnia += przyrost.punkty;

      sumy.set(userId, biezace);
    }

    // Kto jeszcze nie ma ani punktu, tego w tabeli nie ma. W bieżącym
    // rankingu zerowi typujący stoją na końcu listy, bo tam pytanie brzmi
    // "kto bierze udział". Tutaj pytanie brzmi "jak wyglądała czołówka
    // tamtego dnia", a dwieście wierszy po zero punktów nie odpowiada na nie.
    const wiersze = [...sumy.entries()]
      .filter(([, s]) => s.punkty !== 0)
      .map(([userId, s]) => ({
        user_id: userId,
        displayname: imiona.get(userId) || userId,
        total_points: s.punkty,
        trafione: s.trafione,
      }));

    // Ta sama reguła co w bieżącym rankingu: punkty, potem trafieni
    // zwycięzcy, na końcu id - żeby kolejność była powtarzalna, a nie
    // zależna od tego, w jakiej kolejności baza oddała wiersze. Bieżąca
    // tabela rozstrzyga dalsze remisy jeszcze mapami i exactami, których
    // ten widok nie liczy; przy równych punktach i trafieniach kolejność
    // może się więc od niej różnić, choć same punkty i miejsca - nie.
    wiersze.sort((a, b) => {
      if (b.total_points !== a.total_points) {
        return b.total_points - a.total_points;
      }

      if (b.trafione !== a.trafione) return b.trafione - a.trafione;

      return String(a.user_id).localeCompare(String(b.user_id));
    });

    const miejsca = new Map();

    const zMiejscami = wiersze.slice(0, MAKS_WIERSZY).map((w, i) => {
      const rank = i + 1;

      miejsca.set(w.user_id, rank);

      const wczoraj = poprzednieMiejsca.get(w.user_id);

      return {
        ...w,
        rank,

        // Ruch względem poprzedniego dnia: dodatnie znaczy "w górę".
        // null dla pierwszego dnia i dla kogoś, kto wtedy jeszcze nie
        // miał punktów - zero znaczyłoby "bez zmian", a to nieprawda.
        zmiana: typeof wczoraj === "number" ? wczoraj - rank : null,
      };
    });

    tabele.set(dzien, zMiejscami);
    poprzednieMiejsca = miejsca;

    spis.push({
      dzien,
      meczow: meczeDni
        .filter((r) => String(r.dzien) === dzien)
        .reduce((suma, r) => suma + liczbaAlbo(r.meczow), 0),
      fazy: [
        ...new Set(
          meczeDni
            .filter((r) => String(r.dzien) === dzien)
            .map((r) => String(r.faza)),
        ),
      ],
      punktowDnia,
      graczy: zMiejscami.length,
    });
  }

  // DNI, KTÓRE SIĘ JESZCZE NIE ODBYŁY, wypadają z końca spisu.
  //
  // Mecze stoją w bazie z godziną od razu po dodaniu turnieju, więc przy
  // trwającym turnieju lista dni sięga w przyszłość: Singapur ma dziś
  // wpisane playoffy na 10 i 11 grudnia. Zostawione w spisie dawałyby
  // "dzień 14 z 15" z tabelą identyczną jak dzień trzynasty - czyli
  // wyglądałyby na dni, w których nikt nic nie ugrał, a nie na dni, które
  // dopiero będą.
  //
  // Obcinamy TYLKO z KOŃCA. Dzień w środku turnieju, który nic nie
  // przyniósł (przerwa między etapami, mecze bez wyniku) jest prawdziwym
  // dniem i w spisie zostaje.
  let ostatniZPunktami = -1;

  for (let i = 0; i < spis.length; i += 1) {
    if (spis[i].punktowDnia !== 0) ostatniZPunktami = i;
  }

  if (ostatniZPunktami < 0) {
    // Turniej ma mecze z godzinami, ale nic jeszcze nie rozliczono. Nie ma
    // czego pokazywać dzień po dniu i nie ma w tym nic niepokojącego -
    // to stan każdego turnieju przed pierwszym wynikiem.
    return {
      dostepne: false,
      powod: "BRAK_PUNKTOW",
      dni: [],
      tabele: new Map(),
      pktBezDaty: bezDaty,
    };
  }

  const rozegrane = spis.slice(0, ostatniZPunktami + 1);
  const zachowane = new Set(rozegrane.map((d) => d.dzien));

  for (const dzien of tabele.keys()) {
    if (!zachowane.has(dzien)) tabele.delete(dzien);
  }

  return {
    dostepne: true,
    powod: null,
    dni: rozegrane,
    tabele,
    pktBezDaty: bezDaty,
  };
}
