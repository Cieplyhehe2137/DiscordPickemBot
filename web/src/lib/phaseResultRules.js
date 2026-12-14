// Które drużyny wolno kliknąć w której kategorii wyniku fazy.
//
// SKĄD TO SIĘ WZIĘŁO. Panel blokował drużynę zajętą w INNEJ kategorii tego
// samego etapu - słusznie w Swissie, bo tam serwer odrzuca cały zapis, gdy
// drużyna stoi w dwóch grupach naraz. Tyle że ta sama blokada obowiązywała
// w playoffach, gdzie zależność jest DOKŁADNIE ODWROTNA: finalista MUSI być
// półfinalistą, a zwycięzca MUSI być finalistą. Skutek: po wpisaniu czterech
// półfinalistów nie dało się zaznaczyć ani jednego finalisty - wszyscy
// kandydaci byli wyszarzeni, a podpowiedź kazała "odznaczyć ich wyżej",
// co z kolei serwer odrzuciłby jako finalistę spoza półfinalistów.
//
// Reguły są więc dwie, różne dla różnych faz, i obie pochodzą z serwera:
// utils/eventPickemConfig.js (UNIKALNE_MIEDZY_GRUPAMI) oraz walidacje
// w server/routes/phaseResults.js. Test test/phaseResultRules.test.js
// pilnuje, żeby ta kopia nie rozjechała się z oryginałem.

/**
 * Czy w danej fazie drużyna może stać tylko w JEDNEJ kategorii.
 *
 * Kopia tabeli UNIKALNE_MIEDZY_GRUPAMI z utils/eventPickemConfig.js.
 * Front nie importuje z katalogu bota (inny bundle, CommonJS), więc kopia
 * jest nieunikniona - ale ma własny test zgodności.
 */
export const UNIKALNE_MIEDZY_GRUPAMI = {
  stage1: true,
  stage2: true,
  stage3: true,
  playin: true,
  playoffs: false,
  doubleelim: true,
};

/**
 * Kategorie, które są PODZBIOREM innej kategorii tego samego etapu.
 *
 * Odpowiednik walidacji z trasy zapisu playoffów:
 *   finalists -> musi zawierać się w semifinalists
 *   winner    -> musi zawierać się w finalists
 *   third     -> musi zawierać się w semifinalists (i nie być zwycięzcą)
 *
 * Nie jest eksportowana: na zewnątrz tę zależność podaje grupaNadrzedna(),
 * bo podpowiedź w panelu potrzebuje jednej nazwy, a nie całej tablicy.
 */
const GRUPA_NADRZEDNA = {
  playoffs: {
    finalists: "semifinalists",
    winner: "finalists",
    third: "semifinalists",
  },
};

/**
 * Dlaczego tej drużyny nie można teraz kliknąć w tej kategorii.
 *
 * Zwraca null, gdy można. Nigdy nie blokuje ODZNACZANIA: drużyna już
 * zaznaczona musi dać się odkliknąć, inaczej pomyłki nie da się poprawić
 * bez czyszczenia wszystkiego.
 */
export function powodBlokady({ faza, grupa, nazwa, wartosci, grupy }) {
  const wybrane = wartosci?.[grupa] || [];

  if (wybrane.includes(nazwa)) return null;

  if (UNIKALNE_MIEDZY_GRUPAMI[faza]) {
    for (const inna of grupy) {
      if (inna === grupa) continue;

      if ((wartosci?.[inna] || []).includes(nazwa)) return "zajeta";
    }
  }

  const nadrzedna = GRUPA_NADRZEDNA[faza]?.[grupa];

  if (nadrzedna && !(wartosci?.[nadrzedna] || []).includes(nazwa)) {
    return "najpierwWyzej";
  }

  // Trzecie miejsce to przegrany półfinalista. Serwer odrzuca zapis,
  // w którym zwycięzca stoi też na trzecim miejscu.
  if (faza === "playoffs" && grupa === "third") {
    if ((wartosci?.winner || []).includes(nazwa)) return "toZwyciezca";
  }

  return null;
}

/**
 * Nazwa kategorii, w której trzeba najpierw zaznaczyć drużynę.
 *
 * Potrzebna podpowiedzi, żeby mówiła "zaznacz ją w Półfinalistach",
 * a nie ogólnikowe "gdzieś wyżej".
 */
export function grupaNadrzedna(faza, grupa) {
  return GRUPA_NADRZEDNA[faza]?.[grupa] ?? null;
}

/**
 * Wartości po odznaczeniu drużyny, razem z kategoriami zależnymi.
 *
 * Odznaczenie półfinalisty, który jest też finalistą i zwycięzcą, musi
 * zabrać go ze WSZYSTKICH tych miejsc. Inaczej formularz zostaje w stanie,
 * którego serwer nie przyjmie ("finalista musi być półfinalistą"), a admin
 * nie widzi, co jest nie tak - bo kategoria wyżej wygląda na pustą.
 */
export function poOdznaczeniu({ faza, grupa, nazwa, wartosci }) {
  const nowe = { ...wartosci };

  nowe[grupa] = (nowe[grupa] || []).filter((t) => t !== nazwa);

  const zaleznosci = GRUPA_NADRZEDNA[faza];

  if (!zaleznosci) return nowe;

  // Pętla, bo zależności są łańcuchem: winner wisi na finalists, a te na
  // semifinalists. Jedno przejście zostawiłoby zwycięzcę po odznaczeniu
  // półfinalisty.
  let zmiana = true;

  while (zmiana) {
    zmiana = false;

    for (const [dziecko, rodzic] of Object.entries(zaleznosci)) {
      const lista = nowe[dziecko] || [];
      const dozwolone = nowe[rodzic] || [];

      const zostaje = lista.filter((t) => dozwolone.includes(t));

      if (zostaje.length !== lista.length) {
        nowe[dziecko] = zostaje;
        zmiana = true;
      }
    }
  }

  return nowe;
}

/**
 * Zapisane nazwy, dla ktorych nie ma juz druzyny w rosterze turnieju.
 *
 * SKAD SIE TO WZIELO. Kafelki w panelu rysuje roster, a zaznaczenie bierze
 * sie z zapisanych NAZW. Gdy nazwa nie ma swojego kafelka, liczy sie do
 * licznika i do limitu, ale nie da sie jej odznaczyc - nie ma czego kliknac.
 * Panel pokazywal "2/2" przy jednym zaznaczonym kafelku, a kategoria
 * zostawala pelna na zawsze.
 *
 * Zmierzone na produkcji: 76 takich nazw. Swiss Stage 1 w PGL Major
 * Singapore ma zapisane "Ninjas in Pyjamas, FlyQuest", a FlyQuest nie ma juz
 * w rosterze. Trzy turnieje maja roster PUSTY, bo ponowny import czysci go
 * kaskada - tam spoza rosteru jest kazda zapisana nazwa.
 *
 * Porownanie po samej nazwie, bo tylko nazwy sa zapisane w wyniku fazy -
 * `swiss_results` trzyma liste nazw, nie identyfikatorow druzyn.
 */
export function nazwySpozaRosteru({ wybrane = [], teams = [] } = {}) {
  const wRosterze = new Set(
    (teams || []).filter(Boolean).map((team) => String(team.name)),
  );

  return (wybrane || [])
    .filter(Boolean)
    .map(String)
    .filter((nazwa) => !wRosterze.has(nazwa));
}
