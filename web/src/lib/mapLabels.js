// Mapy serii: ile ich jest i jak się nazywają po veto.
//
// CZEGO TU JUŻ NIE MA, I DLACZEGO.
//
// Do 2026-12-03 stały tu dwie funkcje nadające mapie etykietę „kto ją
// wybrał": `getMapLabel` wyliczała to z formatu serii (BO3: mapa 1 to pick
// drużyny A, mapa 2 drużyny B, mapa 3 decider), a `pickLabelFor` brała
// prawdę z veto, gdy dostawca ją znał, i schodziła na tamto wyliczenie,
// gdy nie znał.
//
// Obie poszły, bo to rozróżnienie nie dawało się utrzymać:
//
//  1. WYLICZENIE KŁAMAŁO. Kolejność picków ustala procedura veto, a nie
//     to, którą drużynę wpisano w panelu jako pierwszą. Zmierzone na
//     produkcji, 37 meczów ESL Pro League Season 24, 113 map porównanych
//     z prawdziwym przebiegiem veto: 48 niezgodnych, czyli 42%.
//
//  2. PRAWDA PRZYCHODZI ZA PÓŹNO. Wiersze `match_maps` powstają dopiero
//     po veto, czyli tuż przed meczem - a etykieta jest potrzebna wtedy,
//     gdy gracz typuje, czyli wcześniej. W oknie, które ma znaczenie,
//     zostawało samo wyliczenie.
//
// Mapy mają teraz numer: „Mapa 1", „Mapa 2", „Mapa 3". Numer jest
// prawdziwy od początku i nie zależy od tego, kogo panel nazwał drużyną A.
// Napis bierze się z tłumaczenia `common.mapNo`, więc strony wołają `t`
// u siebie zamiast sklejać go tutaj.
//
// Kolumna `match_maps.picked_by` ZOSTAJE w bazie - przestaliśmy ją tylko
// pokazywać. Gdyby kiedyś miała wrócić na ekran, ma wracać wyłącznie jako
// prawda z veto, nigdy jako wyliczenie z formatu.

export function maxMapsFromBo(bestOf) {
  const bo = Number(bestOf);
  if (bo === 1) return 1;
  if (bo === 3) return 3;
  return 5;
}

/**
 * Nazwa mapy po veto, albo null gdy jeszcze nieznana.
 *
 * Nazwa wynika z VETO i pojawia sie dopiero tuz przed meczem - albo nie
 * pojawia wcale, jesli nikt jej nie wpisal i dostawca jej nie zna.
 */
export function mapNameFor(maps, mapNo) {
  if (!Array.isArray(maps)) return null;

  const wiersz = maps.find((m) => Number(m?.map_no) === Number(mapNo));

  const nazwa = wiersz?.map_name;

  return typeof nazwa === "string" && nazwa.trim() ? nazwa : null;
}

/**
 * Czy ktorakolwiek mapa przyszla od dostawcy.
 *
 * Regulamin CitoAPI: "You may display data obtained from our API in your
 * applications with proper attribution". Atrybucja ma stac przy danych,
 * ktore STAMTAD przyszly - nie przy mapach wpisanych recznie przez
 * administratora, bo te nie sa niczyje poza nasze.
 */
export function mapsAttribution(maps) {
  if (!Array.isArray(maps)) return null;

  return maps.some((m) => m?.source === "cito") ? "cito" : null;
}
