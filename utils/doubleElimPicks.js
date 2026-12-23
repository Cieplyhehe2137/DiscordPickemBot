// utils/doubleElimPicks.js
//
// JEDNO MIEJSCE, KTÓRE WIE, JAK TYPY FAZY DOUBLE ELIM LEŻĄ W BAZIE.
//
// SKĄD TO SIĘ WZIĘŁO. Typy i wyniki tej fazy siedziały w czterech stałych
// kolumnach - `upper_final_a`, `lower_final_a`, `upper_final_b`,
// `lower_final_b` - po jednej na slot. Nazwa kolumny BYŁA kluczem slotu,
// więc format o pięciu slotach nie miał gdzie trzymać piątego, a format
// o innych nazwach nie miał gdzie trzymać niczego. Etap 5 planu drabinki
// (PLAN_DOUBLE_ELIM_BRACKET.md) zatrzymał się dokładnie na tej granicy.
//
// Od teraz obowiązującym zapisem jest kolumna `picks` (JSON), w której typ
// stoi pod KLUCZEM SLOTU:
//
//   { "upperFinalA": ["Spirit", "G2"], "lb_advancing": ["FURIA", "MOUZ"] }
//
// Liczba i nazwy slotów przestają zależeć od schematu bazy.
//
// CZTERY STARE KOLUMNY ZOSTAJĄ I SĄ DALEJ ZAPISYWANE. Nie jest to
// zapomniany kawałek - to warunek bezpiecznego wdrożenia. Bot i API stoją
// na dwóch różnych hostach i wdrażają się osobno, więc jest okno, w którym
// jedno już pisze JSON, a drugie jeszcze czyta kolumny. Gdyby kolumny
// przestały się wypełniać od razu, w tym oknie typy wyglądałyby na puste.
// Dopóki obie kopie idą razem, każda wersja kodu widzi komplet.
//
// Zdjęcie kolumn to osobna, późniejsza decyzja - do podjęcia dopiero wtedy,
// gdy przez nowy zapis przejdzie prawdziwy turniej. Kolumny mieszczą tylko
// cztery stare klucze; slot o nowym kluczu żyje wyłącznie w `picks` i to
// jest w porządku, bo starszy kod takiego formatu i tak nie obsłuży.
//
// ODCZYT BIERZE `picks`, GDY JEST, a kolumny traktuje jako zapas. Dzięki
// temu wiersze zapisane przed tą zmianą czytają się bez żadnej konwersji -
// migracja dokłada pustą kolumnę i nie rusza ani jednego istniejącego
// wiersza (migrations/0018_double_elim_picks_json.sql).

const splitCsvList = require("./splitCsvList");

/**
 * Slot -> kolumna, którą dalej wypełniamy dla zgodności.
 *
 * Tylko te cztery klucze mają własną kolumnę. Każdy inny slot żyje
 * wyłącznie w `picks`.
 */
const KOLUMNY_ZGODNOSCI = {
  upperFinalA: "upper_final_a",
  lowerFinalA: "lower_final_a",
  upperFinalB: "upper_final_b",
  lowerFinalB: "lower_final_b",
};

const KOLUMNY_SQL = Object.values(KOLUMNY_ZGODNOSCI);

/** Pola, które musi wybrać każdy SELECT czytający typy tej fazy. */
const POLA_ODCZYTU = ["picks", ...KOLUMNY_SQL].join(", ");

/**
 * Lista drużyn w postaci, w jakiej trzyma ją `picks`.
 *
 * Nazwy są przycinane i odsiewane z pustych, tak samo jak robi to
 * splitCsvList przy odczycie z kolumny - inaczej ten sam typ czytałby się
 * inaczej w zależności od tego, którą drogą przyszedł.
 */
function listaNazw(wartosc) {
  if (Array.isArray(wartosc)) {
    return wartosc.map((nazwa) => String(nazwa).trim()).filter(Boolean);
  }

  // Napis traktujemy jak zawartość starej kolumny. Zdarza się przy ręcznym
  // wpisie do bazy i nie ma powodu, żeby się na nim wywracać.
  if (typeof wartosc === "string") return splitCsvList(wartosc);

  return [];
}

/**
 * Czy w tym wierszu stoi zapis w nowym kształcie.
 *
 * mysql2 oddaje kolumnę JSON już rozpakowaną, ale zależy to od wersji
 * sterownika i ustawień - dlatego przyjmujemy oba kształty. Pusty obiekt
 * NIE liczy się jako zapis: to znaczy "nic tu nie ma", a wtedy chcemy
 * sięgnąć po kolumny.
 */
function rozpakujPicks(surowe) {
  if (!surowe) return null;

  let dane = surowe;

  if (typeof surowe === "string") {
    try {
      dane = JSON.parse(surowe);
    } catch {
      // Niepoprawny JSON znaczy tyle, co brak - odczyt spadnie na kolumny,
      // czyli na to, co było przed tą zmianą.
      return null;
    }
  }

  if (!dane || typeof dane !== "object" || Array.isArray(dane)) return null;

  const klucze = Object.keys(dane);

  return klucze.length ? dane : null;
}

/**
 * Typy jednego wiersza, po kluczu slotu.
 *
 * @param {object} row wiersz z `picks` i czterema starymi kolumnami
 * @returns {object} `{ [klucz]: string[] }`
 */
function czytajTypy(row) {
  // JEDEN KSZTALT ODPOWIEDZI, takze dla braku wiersza. Dawniej brak wiersza
  // oddawal pusty obiekt, a pusty wiersz - cztery puste listy; wywolujacy,
  // ktory rozpakowuje `upperFinalA` wprost, dostawal raz liste, raz
  // `undefined`, i pekal dopiero na `.length` w drugim przypadku.
  if (!row || typeof row !== "object") return czytajKolumny({});

  const dane = rozpakujPicks(row.picks);

  if (dane) {
    const wynik = {};

    for (const [klucz, wartosc] of Object.entries(dane)) {
      wynik[klucz] = listaNazw(wartosc);
    }

    return wynik;
  }

  return czytajKolumny(row);
}

/** ZAPAS: wiersz sprzed migracji albo zapisany przez starszy kod. */
function czytajKolumny(row) {
  const wynik = {};

  for (const [klucz, kolumna] of Object.entries(KOLUMNY_ZGODNOSCI)) {
    wynik[klucz] = splitCsvList(row[kolumna]);
  }

  return wynik;
}

/**
 * Wartości do zapisu: `picks` plus cztery kolumny zgodności.
 *
 * Wołający wypisuje nazwy kolumn w swoim SQL-u - zostają widoczne w miejscu
 * zapisu - a stąd bierze same wartości, żeby kształt `picks` był opisany raz.
 *
 * @param {object} wybory `{ [klucz]: string[] }`
 */
function wartosciZapisu(wybory) {
  const czyste = {};

  for (const [klucz, wartosc] of Object.entries(wybory || {})) {
    czyste[klucz] = listaNazw(wartosc);
  }

  const wartosci = { picks: JSON.stringify(czyste) };

  for (const [klucz, kolumna] of Object.entries(KOLUMNY_ZGODNOSCI)) {
    // `|| null` zostaje z poprzedniego kształtu: pusty slot stał w bazie
    // jako NULL, nie jako pusty napis.
    wartosci[kolumna] = (czyste[klucz] || []).join(", ") || null;
  }

  return wartosci;
}

/**
 * Te same wartości w kolejności kolumn, gotowe do wstawienia w `?`.
 *
 * @param {object} wybory `{ [klucz]: string[] }`
 * @returns {Array} [picks, upper_final_a, lower_final_a, upper_final_b, lower_final_b]
 */
function parametryZapisu(wybory) {
  const wartosci = wartosciZapisu(wybory);

  return ["picks", ...KOLUMNY_SQL].map((kolumna) => wartosci[kolumna]);
}

/**
 * Typy wiersza jako lista grup z podpisami.
 *
 * PO CO. Odczyty rozsiane po projekcie - "Moje typy" na Discordzie, widok
 * typów na stronie, statystyki, eksport klasyfikacji - mają każdy własną
 * tablicę: kolumna albo klucz slotu obok podpisu. Podpisy są RÓŻNE
 * ("Górna drabinka — A" na Discordzie, "Upper Final A" na stronie) i mają
 * takie zostać: sprzątanie odczytów nie jest zmianą tego, co widać.
 *
 * Wspólne jest co innego: każdy z nich zna tylko CZTERY klucze, bo tyle
 * było kolumn. Slot o nowym kluczu nie miałby tam skąd wziąć podpisu i po
 * cichu by zniknął - a typ na niego już się zapisuje i już się liczy.
 *
 * Dlatego grupy powstają tu: najpierw te, o które pyta wołający (w jego
 * kolejności i z jego podpisami), a za nimi każdy inny slot, który w wierszu
 * stoi - z podpisem z deklaracji turnieju, a w jej braku z samego klucza.
 *
 * @param {object} row wiersz z `picks` i czterema starymi kolumnami
 * @param {Array<{klucz: string, label: string}>} znane kolejność i podpisy
 * @param {Array<{klucz: string, etykieta?: string}>} [sloty] z getPhaseSlots
 * @returns {Array<{klucz: string, label: string, teams: string[]}>}
 */
function grupyTypow(row, znane, sloty) {
  const typy = czytajTypy(row);

  const podpisy = new Map(
    (Array.isArray(sloty) ? sloty : [])
      .filter((s) => s?.klucz && s.etykieta)
      .map((s) => [s.klucz, s.etykieta]),
  );

  const lista = (Array.isArray(znane) ? znane : []).map((g) => ({
    klucz: g.klucz,
    label: g.label,
    teams: typy[g.klucz] || [],
  }));

  const juzSa = new Set(lista.map((g) => g.klucz));

  for (const klucz of Object.keys(typy)) {
    if (juzSa.has(klucz)) continue;

    // Stara czworka pominieta przez wolajacego to JEGO decyzja - inna
    // kolejnosc albo swiadome pominiecie. Doklejanie jej z surowym kluczem
    // zamiast podpisu dopisywaloby grupy, o ktore nikt nie prosil: odczyt
    // wiersza sprzed migracji oddaje wszystkie cztery klucze, takze puste.
    if (Object.prototype.hasOwnProperty.call(KOLUMNY_ZGODNOSCI, klucz)) {
      continue;
    }

    lista.push({
      klucz,
      label: podpisy.get(klucz) || klucz,
      teams: typy[klucz] || [],
    });
  }

  return lista;
}

module.exports = {
  KOLUMNY_ZGODNOSCI,
  KOLUMNY_SQL,
  POLA_ODCZYTU,
  czytajTypy,
  grupyTypow,
  wartosciZapisu,
  parametryZapisu,
};
