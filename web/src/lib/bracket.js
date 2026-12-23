// Układ drabinki: sloty fazy ustawione w kolumny według pozycji wejścia.
//
// SKĄD TO SIĘ WZIĘŁO. Wynik fazy Double Elimination pokazywał cztery płaskie
// listy jedna pod drugą. Dla dzisiejszego formatu to wystarczało, bo sloty są
// równoległe - dwie połówki po dwa finały. Format IEM Kraków 2027 ustawia je
// jednak w HIERARCHII: zwycięzca górnej drabinki wchodzi do półfinału,
// przegrany finału górnej do ćwierćfinału, a reszta awansuje z dolnej. Cztery
// listy obok siebie nie pokazują, że jedna pozycja jest dalej w turnieju
// niż druga.
//
// `wchodzi_do` na slocie (etap 4 z PLAN_DOUBLE_ELIM_BRACKET.md) opisuje
// wyłącznie to ustawienie. PUNKTACJA GO NIE CZYTA i czytać nie będzie:
// pozycja wejścia mówi, gdzie drużyna trafia, a nie ile jest warta. Stawkę
// opisuje `punkty` (etap 3), rozłączność `unikalnosc` (etap 2).
//
// Ten moduł jest czystą funkcją bez Reacta, bo cała trudność siedzi
// w układaniu danych, a nie w rysowaniu - i tylko tak da się ją przetestować
// bez przeglądarki.

/**
 * Które pole oficjalnego wyniku odpowiada któremu slotowi.
 *
 * DLACZEGO TO JEST TABLICA, A NIE PRZEROBIENIE NAZWY. Klucze slotów są
 * camelCase (`upperFinalA`), a wynik i typ przychodzą pod nazwami kolumn
 * (`upper_final_a`). Kusi, żeby jedno przerobić na drugie automatycznie,
 * ale to by znaczyło, że KAŻDY zadeklarowany slot dostaje wymyśloną nazwę
 * kolumny - a takiej kolumny w bazie nie ma. Lepiej, żeby slot bez
 * odwzorowania był widoczny jako slot bez zapisanego wyniku, niż żeby
 * po cichu czytał nieistniejące pole.
 */
export const KOLUMNY_DOUBLE_ELIM = {
  upperFinalA: "upper_final_a",
  lowerFinalA: "lower_final_a",
  upperFinalB: "upper_final_b",
  lowerFinalB: "lower_final_b",
};

function lista(wartosc) {
  if (Array.isArray(wartosc)) return wartosc.filter(Boolean).map(String);

  return [];
}

/**
 * Jeden slot z danymi: oficjalny wynik, typ gracza i trafienia.
 *
 * SKĄD DANE. Najpierw po KLUCZU SLOTU, a nazwy kolumn jako zapas. Zapas
 * jest tu dlatego, że strona wdraża się przed API: przez chwilę nowa
 * strona dostaje odpowiedź sprzed migracji 0018, bez postaci po kluczach.
 *
 * Stała tu jeszcze flaga `zapisywalny` - slot bez własnej kolumny nie miał
 * gdzie trzymać wyniku i ekran o tym pisał. Migracja 0018 dała kolumnę
 * `picks` z typem pod kluczem slotu, więc miejsce ma już każdy slot i nie
 * ma o czym pisać.
 */
function pozycja(slot, results, prediction, kolumny, poSlotach, typPoSlotach) {
  const kolumna = kolumny?.[slot.klucz] ?? null;

  const zeSlotow = (zrodlo, zapas) =>
    zrodlo && Array.isArray(zrodlo[slot.klucz])
      ? lista(zrodlo[slot.klucz])
      : kolumna
        ? lista(zapas?.[kolumna])
        : [];

  const poprawne = zeSlotow(poSlotach, results);
  const wybrane = zeSlotow(typPoSlotach, prediction);

  const trafione = new Set(poprawne);

  return {
    klucz: slot.klucz,
    etykieta: slot.etykieta || slot.klucz,
    limit: Number.isFinite(slot.limit) ? slot.limit : null,
    punkty: Number.isFinite(slot.punkty) ? slot.punkty : null,
    poprawne,
    wybrane: wybrane.map((team) => ({ team, hit: trafione.has(team) })),
    trafienia: wybrane.filter((team) => trafione.has(team)).length,
  };
}

/**
 * Drabinka jako lista kolumn.
 *
 * Kolumna powstaje z `wchodzi_do`: sloty wskazujące tę samą pozycję stoją
 * razem. Sloty BEZ pozycji wejścia trafiają do jednej kolumny bez nazwy -
 * tak wygląda każda z sześciu dzisiejszych faz, bo żadna pozycji nie opisuje.
 * Dzięki temu ten sam komponent rysuje i dzisiejszy format, i Kraków 2027,
 * bez gałęzi "jeśli to nowy format".
 *
 * KOLEJNOŚĆ KOLUMN IDZIE Z DEKLARACJI, nie z alfabetu. Deklaracja opisuje
 * turniej od najdalszej rundy do najbliższej albo odwrotnie - to decyzja
 * tego, kto ją pisze, i sortowanie po nazwie by ją zniszczyło.
 */
export function zbudujDrabinke({
  sloty,
  results,
  prediction,
  kolumny,
  resultsSloty,
  predictionSloty,
} = {}) {
  const listaSlotow = Array.isArray(sloty) ? sloty.filter(Boolean) : [];

  if (!listaSlotow.length) return [];

  const kolejnosc = [];
  const wedlugPozycji = new Map();

  for (const slot of listaSlotow) {
    if (!slot.klucz) continue;

    const nazwa = slot.wchodzi_do || null;

    if (!wedlugPozycji.has(nazwa)) {
      wedlugPozycji.set(nazwa, []);
      kolejnosc.push(nazwa);
    }

    wedlugPozycji
      .get(nazwa)
      .push(
        pozycja(slot, results, prediction, kolumny, resultsSloty, predictionSloty),
      );
  }

  return kolejnosc.map((nazwa) => {
    const pozycje = wedlugPozycji.get(nazwa);

    return {
      wchodzi_do: nazwa,
      pozycje,
      trafienia: pozycje.reduce((suma, p) => suma + p.trafienia, 0),

      // Ile typów gracz w tej kolumnie w ogóle postawił. Bez tego nie da się
      // odróżnić "nic nie trafił" od "nic nie typował", a to na ekranie
      // wygląda tak samo, choć znaczy co innego.
      postawione: pozycje.reduce((suma, p) => suma + p.wybrane.length, 0),
    };
  });
}

/**
 * Czy format w ogóle opisuje pozycje wejścia.
 *
 * ZMIERZONE NA EKRANIE, nie wymyślone. Pierwsza wersja etapu 4 rysowała
 * drabinkę nad płaskimi listami zawsze. Dla dzisiejszego formatu drabinka
 * pokazuje DOKŁADNIE to samo co listy - sloty są równoległe, więc jest jedna
 * kolumna z czterema pozycjami - i strona IEM Kraków 2026 wypisała każdy
 * oficjalny wynik dwa razy pod rząd. Żaden test tego nie łapał, bo oba
 * widoki były osobno poprawne.
 *
 * Dlatego drabinka pojawia się wyłącznie tam, gdzie wnosi informację:
 * gdy choć jeden slot mówi, do której rundy wchodzi. Każdy dzisiejszy
 * turniej zostaje przy płaskich listach i wygląda tak, jak wyglądał.
 */
export function maPozycjeWejscia(sloty) {
  return (Array.isArray(sloty) ? sloty : []).some((s) => Boolean(s?.wchodzi_do));
}

/**
 * Czy drabinka ma co pokazać poza samymi nazwami slotów.
 *
 * Komponent woła to, zanim cokolwiek narysuje: drabinka bez jednego
 * oficjalnego wyniku i bez jednego typu jest pustym rusztowaniem i lepiej
 * jej nie pokazywać niż pokazać cztery puste ramki.
 */
export function drabinkaMaDane(kolumny) {
  return (Array.isArray(kolumny) ? kolumny : []).some((k) =>
    k.pozycje.some((p) => p.poprawne.length > 0 || p.wybrane.length > 0),
  );
}
