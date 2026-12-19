// Punktacja: stawki z serwera i opis tabeli dla strony.
//
// Liczb NIE MA w tym pliku. Wszystkie przychodzą z /api/public/scoring, czyli
// z rules/scoring.js - tego samego modułu, którym bot liczy ranking. Tutaj
// zostaje wyłącznie to, czego serwer nie wie: jak te stawki nazwać i w jakiej
// kolejności je pokazać. Nazwy to KLUCZE słownika, nie gotowe zdania - strona
// istnieje w pięciu językach, a stawki są w każdym te same.
//
// Powód takiego podziału stoi w nagłówku rules/scoring.js. Ten sam komplet
// stawek stał już kiedyś w dwóch miejscach naraz i rozjechał się cicho -
// regulamin pokazywał 4/4/2 tam, gdzie bot liczył 3/3/1. Wpisanie liczb tutaj
// odtworzyłoby dokładnie ten układ, tylko z frontem w roli drugiej kopii.
//
// Moduł NIE IMPORTUJE niczego i tak ma zostać. Samo pobieranie siedzi w
// api.js, a ten używa import.meta.env, którego nie da się załadować poza
// Vite - jeden taki import i test przestaje móc zaimportować ten plik,
// czyli razem z nim pointsAt.

/**
 * Stawka spod ścieżki "KATEGORIA.KLUCZ" albo null.
 *
 * null, a NIE zero, gdy klucza nie ma. Zero jest w tej tabeli prawdziwą
 * stawką (MAP.MISS), więc "nie znalazłem" i "zero punktów" muszą dać się
 * odróżnić. Inaczej literówka w nazwie klucza pokazuje się na stronie jako
 * regulaminowe 0 pkt - czyli jako informacja, a nie jako brak.
 */
export function pointsAt(scoring, path) {
  const wartosc = String(path)
    .split(".")
    .reduce((biezacy, klucz) => {
      if (biezacy === null || biezacy === undefined) return undefined;

      return biezacy[klucz];
    }, scoring);

  return typeof wartosc === "number" && Number.isFinite(wartosc)
    ? wartosc
    : null;
}

/**
 * Stawka, którą rozliczył się KONKRETNY turniej - nie dzisiejsza.
 *
 * Po co: wynik fazy pokazuje obok siebie dwie liczby - sumę punktów wziętą
 * z bazy i dopisek "· X pkt" policzony ze stawki. Dopóki stawki faz się nie
 * zmieniały, obie zawsze się zgadzały. Od chwili, gdy finał dolnej drabinki
 * zaczął być wart 2 pkt zamiast 1, strona IEM Kraków 2026 mnożyłaby tamte
 * trafienia przez 2, a suma obok nadal mówiłaby 157 - czyli dokładnie ten
 * rozjazd "ekran z inną liczbą punktów niż ranking", o którym mówi nagłówek
 * tego pliku, tylko rozpięty w czasie.
 *
 * Skąd dawna stawka: z tej samej odpowiedzi serwera, co bieżące. Trasa
 * /api/public/scoring oddaje obok stawek także rules/scoringHistory.js,
 * a tam każdy nieobowiązujący już regulamin wymienia turnieje po slugu i
 * stawki, które były inne. Nic nie trzeba dopytywać.
 *
 * Dopasowanie po ŚCIEŻCE, nie po samym turnieju: Kraków stoi w dwóch
 * regulaminach naraz (bonusy i ta stawka), więc pierwszy wpis z jego slugiem
 * nie musi być tym, który mówi o pytanej pozycji.
 */
export function pointsForEvent(scoring, history, eventSlug, path) {
  if (eventSlug) {
    for (const regulamin of history || []) {
      const dotyczy = (regulamin.events || []).some(
        (e) => e.slug === eventSlug,
      );

      if (!dotyczy) continue;

      const zmiana = (regulamin.changes || []).find((z) => z.path === path);

      // Zero jest prawdziwą dawną stawką (tak stały bonusy przed zmianą),
      // więc sprawdzamy ISTNIENIE wiersza, a nie jego prawdziwość.
      if (zmiana && typeof zmiana.was === "number") return zmiana.was;
    }
  }

  return pointsAt(scoring, path);
}

// Tabela zasad w kolejności, w jakiej gracz je spotyka: najpierw mecze, które
// są w każdym turnieju, potem fazy, które zależą od formatu.
//
// `path` jest jedynym łącznikiem z serwerem. Test scoringContract sprawdza,
// że każda z tych ścieżek istnieje w rules/scoring.js - bo literówka nie daje
// tu błędu, tylko wiersz z kreską zamiast stawki.
//
// `noteKey` to przypis pod pozycją i stoi przy tych stawkach, które NIE
// obowiązują wszędzie. Trasa oddaje jedną tabelę - stawki na dziś - a stawka
// weszła w życie dopiero od turniejów nowszych niż ten, który trwał w chwili
// zmiany (rules/scoring.js, OSTATNI_TURNIEJ_STARYCH_ZASAD). Bez przypisu
// regulamin obiecywałby bonus komuś, kto gra turniej rozliczany po staremu,
// a to jest ten sam rozjazd „strona mówi inaczej niż ranking", przed którym
// ostrzega nagłówek tego pliku - tylko rozpięty w czasie, a nie w kodzie.
export const SECTIONS = [
  {
    key: "match",
    titleKey: "scoring.match.title",
    leadKey: "scoring.match.lead",

    rows: [
      {
        path: "MATCH.WINNER",
        labelKey: "scoring.matchWinner.label",
        hintKey: "scoring.matchWinner.hint",
      },

      {
        path: "MATCH.EXACT_SERIES",
        labelKey: "scoring.matchExactSeries.label",
        hintKey: "scoring.matchExactSeries.hint",
        noteKey: "scoring.fromNextEvent",
      },
    ],
  },

  {
    key: "maps",
    titleKey: "scoring.maps.title",
    leadKey: "scoring.maps.lead",

    rows: [
      {
        path: "MAP.WINNER",
        labelKey: "scoring.mapWinner.label",
        hintKey: "scoring.mapWinner.hint",
        noteKey: "scoring.fromNextEvent",
      },

      {
        path: "MAP.EXACT",
        labelKey: "scoring.mapExact.label",
        hintKey: "scoring.mapExact.hint",
      },

      {
        path: "MAP.DIFF_1",
        labelKey: "scoring.mapDiff1.label",
        hintKey: "scoring.mapDiff1.hint",
      },

      {
        path: "MAP.DIFF_2",
        labelKey: "scoring.mapDiff2.label",
        hintKey: null,
      },

      {
        path: "MAP.MISS",
        labelKey: "scoring.mapMiss.label",
        hintKey: null,
      },

      {
        path: "MAP.ORDER",
        labelKey: "scoring.mapOrder.label",
        hintKey: "scoring.mapOrder.hint",
        noteKey: "scoring.fromNextEvent",
      },
    ],
  },

  {
    key: "swiss",
    titleKey: "phase.swiss",
    leadKey: "scoring.perTeam.lead",

    rows: [
      {
        path: "SWISS.PICK_3_0",
        labelKey: "scoring.swiss30.label",
        hintKey: null,
      },
      {
        path: "SWISS.PICK_0_3",
        labelKey: "scoring.swiss03.label",
        hintKey: null,
      },
      {
        path: "SWISS.ADVANCING",
        labelKey: "scoring.advancing.label",
        hintKey: null,
      },
    ],
  },

  {
    key: "playoffs",
    titleKey: "phase.playoffs",
    leadKey: "scoring.perTeam.lead",

    rows: [
      {
        path: "PLAYOFFS.SEMIFINALIST",
        labelKey: "scoring.semifinalist.label",
        hintKey: null,
      },
      {
        path: "PLAYOFFS.FINALIST",
        labelKey: "scoring.finalist.label",
        hintKey: null,
      },
      {
        path: "PLAYOFFS.WINNER",
        labelKey: "scoring.winner.label",
        hintKey: null,
      },

      {
        path: "PLAYOFFS.THIRD_PLACE",
        labelKey: "scoring.thirdPlace.label",
        hintKey: "scoring.thirdPlace.hint",
      },
    ],
  },

  {
    key: "playin",
    titleKey: "phase.playin",
    leadKey: "scoring.perTeam.lead",

    rows: [
      {
        path: "PLAY_IN.CORRECT_PICK",
        labelKey: "scoring.advancing.label",
        hintKey: null,
      },
    ],
  },

  {
    key: "doubleelim",
    titleKey: "phase.doubleElim",
    leadKey: "scoring.doubleElim.lead",

    rows: [
      {
        path: "DOUBLE_ELIM.UPPER_FINAL",
        labelKey: "scoring.doubleElimUpper.label",
        hintKey: null,
      },

      // Dwa wiersze zamiast jednego „każdy trafiony typ", bo stawki przestały
      // być równe. Jeden wiersz pokazywałby teraz jedną z dwóch liczb i to
      // właśnie jest rozjazd „strona mówi inaczej niż ranking".
      {
        path: "DOUBLE_ELIM.LOWER_FINAL",
        labelKey: "scoring.doubleElimLower.label",
        hintKey: "scoring.doubleElimLower.hint",
        noteKey: "scoring.doubleElimLower.note",
      },
    ],
  },

  {
    key: "mvp",
    titleKey: "scoring.mvp.title",
    leadKey: "scoring.mvp.lead",

    rows: [
      {
        path: "MVP.CORRECT",
        labelKey: "scoring.mvpCorrect.label",
        hintKey: null,
      },
    ],
  },

  {
    key: "booster",
    titleKey: "scoring.booster.title",
    leadKey: "scoring.booster.lead",

    rows: [
      // JEDYNY wiersz tabeli, który nie jest liczbą punktów. Stąd
      // `jednostka` - ScoringPage rysuje go jako "×2", bo "2 pkt" mówiłoby
      // o Boosterze nieprawdę: on nie dodaje punktów, tylko mnoży te, które
      // i tak padły za ten mecz.
      {
        path: "BOOSTER.MULTIPLIER",
        labelKey: "scoring.boosterMultiplier.label",
        hintKey: "scoring.boosterMultiplier.hint",
        noteKey: "scoring.boosterMultiplier.note",
        jednostka: "mnoznik",
      },
    ],
  },
];

/**
 * Regulaminy, które już nie obowiązują, złożone do pokazania.
 *
 * Serwer oddaje SAME RÓŻNICE wobec dzisiejszych stawek - patrz
 * rules/scoringHistory.js. Tutaj dokleja się do nich to, czego serwer nie
 * wie: jak nazwać wiersz i ile ta pozycja daje DZIŚ, żeby obie liczby stały
 * obok siebie. Bez tej drugiej nikt nie zobaczy, na czym polegała zmiana.
 *
 * Ścieżka, której nie ma w SECTIONS, jest pomijana. Wiersz bez nazwy
 * pokazałby dwie liczby i nic poza nimi.
 */
export function buildScoringHistory(history, scoring) {
  const opisy = new Map();

  for (const sekcja of SECTIONS) {
    for (const zasada of sekcja.rows) {
      opisy.set(zasada.path, { ...zasada, sectionKey: sekcja.titleKey });
    }
  }

  return (history || [])
    .map((regulamin) => ({
      id: regulamin?.id ?? "",
      events: [...(regulamin?.events ?? [])],

      // Przypis o tym, SKAD znamy te stawki. Jest inny dla kazdego
      // regulaminu: jeden jest odtworzony z naliczonych punktow, drugi
      // wynika z przelacznika w kodzie - patrz rules/scoringHistory.js.
      // Stal pod kazdym wpisem jako jeden napis i przy drugim regulaminie
      // mowilby nieprawde.
      noteKey: regulamin?.noteKey ?? null,

      changes: (regulamin?.changes ?? [])
        .map((zmiana) => {
          const opis = opisy.get(zmiana?.path);

          if (!opis) return null;

          return {
            path: zmiana.path,
            labelKey: opis.labelKey,
            sectionKey: opis.sectionKey,

            was: typeof zmiana.was === "number" ? zmiana.was : null,
            now: pointsAt(scoring, zmiana.path),

            // Druga stawka tej samej pozycji - w Cologne sam trafiony
            // zwycięzca dawał co innego niż zwycięzca z dokładnym wynikiem,
            // więc jedna liczba nie opisuje tamtej reguły.
            alsoKey: zmiana.alsoKey ?? null,
            alsoValue:
              typeof zmiana.alsoValue === "number" ? zmiana.alsoValue : null,
          };
        })
        .filter(Boolean),
    }))

    // Regulamin, z którego nic nie zostało do pokazania, nie jest sekcją -
    // byłby nagłówkiem nad pustym miejscem.
    .filter((regulamin) => regulamin.changes.length > 0);
}
