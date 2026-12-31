// utils/slotPicks.js
//
// JEDEN OPIS TEGO, JAK TYP FAZY LEZY W BAZIE - dla KAZDEJ fazy, nie jednej.
//
// SKAD TO SIE WZIELO. Opis zapisu powstal dla fazy Double Elimination
// (utils/doubleElimPicks.js, migracja 0018) i tylko ona miala kolumne
// `picks`. Piec pozostalych faz trzymalo typ w stalych kolumnach, po jednej
// na slot, wiec nazwa kolumny BYLA kluczem slotu: zadeklarowany slot o nowym
// kluczu nie mial gdzie trafic. Migracja 0019 daje `picks` pozostalym
// szesciu tabelom, a ten plik przenosi opis zapisu z jednej fazy na
// wszystkie - mapa kolumn zgodnosci jest teraz parametrem, nie stala.
//
// CO SIE NIE ZMIENIA DLA DOUBLE ELIM. utils/doubleElimPicks.js jest od teraz
// jednym wywolaniem `createPickStore` z ta sama mapa czterech kolumn
// i eksportuje dokladnie te same nazwy, wiec trzynascie plikow, ktore go
// czytaja, nie wie o tej zmianie. Pilnuje tego test.
//
// STARE KOLUMNY ZOSTAJA I SA DALEJ ZAPISYWANE - to warunek bezpiecznego
// wdrozenia, nie zapomniany kawalek. Bot i API stoja na dwoch hostach
// i wdrazaja sie osobno, wiec jest okno, w ktorym jedno juz pisze JSON,
// a drugie jeszcze czyta kolumny. Dopoki obie kopie ida razem, kazda wersja
// kodu widzi komplet.
//
// ODCZYT BIERZE `picks`, GDY JEST, a kolumny traktuje jako zapas. Dzieki
// temu wiersze zapisane przed migracja czytaja sie bez zadnej konwersji -
// migracja doklada pusta kolumne i nie rusza ani jednego istniejacego
// wiersza.

const splitCsvList = require("./splitCsvList");

/**
 * Slot -> kolumna zgodnosci, osobno dla typow i dla wynikow.
 *
 * Tabele wynikow nazywaja te same sloty inaczej (`correct_*`), wiec jedna
 * mapa na faze by nie wystarczyla. Klucze slotow sa w obu takie same - to
 * one, a nie nazwy kolumn, sa od 0019 wlasciwym identyfikatorem.
 */
const COMPAT_COLUMNS = {
  swiss: {
    predictions: { x3_0: "pick_3_0", x0_3: "pick_0_3", advancing: "advancing" },
    results: {
      x3_0: "correct_3_0",
      x0_3: "correct_0_3",
      advancing: "correct_advancing",
    },
  },

  playoffs: {
    predictions: {
      semifinalists: "semifinalists",
      finalists: "finalists",
      winner: "winner",
      third: "third_place_winner",
    },
    results: {
      semifinalists: "correct_semifinalists",
      finalists: "correct_finalists",
      winner: "correct_winner",
      third: "correct_third_place_winner",
    },
  },

  playin: {
    predictions: { teams: "teams" },
    results: { teams: "correct_teams" },
  },

  doubleelim: {
    predictions: {
      upperFinalA: "upper_final_a",
      lowerFinalA: "lower_final_a",
      upperFinalB: "upper_final_b",
      lowerFinalB: "lower_final_b",
    },
    results: {
      upperFinalA: "upper_final_a",
      lowerFinalA: "lower_final_a",
      upperFinalB: "upper_final_b",
      lowerFinalB: "lower_final_b",
    },
  },
};

// Trzy etapy Swissa dziela jedna pare tabel, wiec i jedna mape kolumn.
const PHASE_FAMILY = {
  stage1: "swiss",
  stage2: "swiss",
  stage3: "swiss",
  playin: "playin",
  playoffs: "playoffs",
  doubleelim: "doubleelim",
};

/**
 * Lista druzyn w postaci, w jakiej trzyma ja `picks`.
 *
 * Nazwy sa przycinane i odsiewane z pustych, tak samo jak robi to
 * splitCsvList przy odczycie z kolumny - inaczej ten sam typ czytalby sie
 * inaczej w zaleznosci od tego, ktora droga przyszedl.
 */
function listaNazw(wartosc) {
  if (Array.isArray(wartosc)) {
    return wartosc.map((nazwa) => String(nazwa).trim()).filter(Boolean);
  }

  // Napis traktujemy jak zawartosc starej kolumny. Zdarza sie przy recznym
  // wpisie do bazy i nie ma powodu, zeby sie na nim wywracac.
  if (typeof wartosc === "string") return splitCsvList(wartosc);

  return [];
}

/**
 * Czy w tym wierszu stoi zapis w nowym ksztalcie.
 *
 * mysql2 oddaje kolumne JSON juz rozpakowana, ale zalezy to od wersji
 * sterownika i ustawien - dlatego przyjmujemy oba ksztalty. Pusty obiekt
 * NIE liczy sie jako zapis: to znaczy "nic tu nie ma", a wtedy chcemy
 * siegnac po kolumny.
 */
function rozpakujPicks(surowe) {
  if (!surowe) return null;

  let dane = surowe;

  if (typeof surowe === "string") {
    try {
      dane = JSON.parse(surowe);
    } catch {
      // Niepoprawny JSON znaczy tyle, co brak - odczyt spadnie na kolumny,
      // czyli na to, co bylo przed ta zmiana.
      return null;
    }
  }

  if (!dane || typeof dane !== "object" || Array.isArray(dane)) return null;

  const klucze = Object.keys(dane);

  return klucze.length ? dane : null;
}

/**
 * Opis zapisu dla jednej mapy kolumn zgodnosci.
 *
 * @param {Record<string, string>} kolumnyZgodnosci slot -> kolumna
 */
function createPickStore(kolumnyZgodnosci) {
  const KOLUMNY_ZGODNOSCI = { ...kolumnyZgodnosci };
  const KOLUMNY_SQL = Object.values(KOLUMNY_ZGODNOSCI);

  /** Pola, ktore musi wybrac kazdy SELECT czytajacy typy tej fazy. */
  const POLA_ODCZYTU = ["picks", ...KOLUMNY_SQL].join(", ");

  /** ZAPAS: wiersz sprzed migracji albo zapisany przez starszy kod. */
  function czytajKolumny(row) {
    const wynik = {};

    for (const [klucz, kolumna] of Object.entries(KOLUMNY_ZGODNOSCI)) {
      wynik[klucz] = splitCsvList(row[kolumna]);
    }

    return wynik;
  }

  /**
   * Typy jednego wiersza, po kluczu slotu.
   *
   * @param {object} row wiersz z `picks` i kolumnami zgodnosci
   * @returns {object} `{ [klucz]: string[] }`
   */
  function czytajTypy(row) {
    // JEDEN KSZTALT ODPOWIEDZI, takze dla braku wiersza. Dawniej brak wiersza
    // oddawal pusty obiekt, a pusty wiersz - puste listy; wywolujacy, ktory
    // rozpakowuje slot wprost, dostawal raz liste, raz `undefined`, i pekal
    // dopiero na `.length` w drugim przypadku.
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

  /**
   * Wartosci do zapisu: `picks` plus kolumny zgodnosci.
   *
   * Wolajacy wypisuje nazwy kolumn w swoim SQL-u - zostaja widoczne
   * w miejscu zapisu - a stad bierze same wartosci, zeby ksztalt `picks`
   * byl opisany raz.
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
      // `|| null` zostaje z poprzedniego ksztaltu: pusty slot stal w bazie
      // jako NULL, nie jako pusty napis.
      wartosci[kolumna] = (czyste[klucz] || []).join(", ") || null;
    }

    return wartosci;
  }

  /**
   * Te same wartosci w kolejnosci kolumn, gotowe do wstawienia w `?`.
   *
   * @param {object} wybory `{ [klucz]: string[] }`
   * @returns {Array} [picks, ...kolumny zgodnosci]
   */
  function parametryZapisu(wybory) {
    const wartosci = wartosciZapisu(wybory);

    return ["picks", ...KOLUMNY_SQL].map((kolumna) => wartosci[kolumna]);
  }

  /**
   * Typy wiersza jako lista grup do pokazania.
   *
   * Najpierw sloty, o ktore poprosil wolajacy (w jego kolejnosci i z jego
   * podpisami), a za nimi kazdy inny slot, ktory w wierszu stoi - z podpisem
   * z deklaracji turnieju, a w jej braku z samego klucza.
   *
   * @param {object} row wiersz z `picks` i kolumnami zgodnosci
   * @param {Array<{klucz: string, label: string}>} znane kolejnosc i podpisy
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

      // Slot ze starej mapy pominiety przez wolajacego to JEGO decyzja -
      // inna kolejnosc albo swiadome pominiecie. Doklejanie go z surowym
      // kluczem zamiast podpisu dopisywaloby grupy, o ktore nikt nie prosil:
      // odczyt wiersza sprzed migracji oddaje wszystkie stare klucze, takze
      // puste.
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

  return {
    KOLUMNY_ZGODNOSCI,
    KOLUMNY_SQL,
    POLA_ODCZYTU,
    czytajTypy,
    grupyTypow,
    wartosciZapisu,
    parametryZapisu,
  };
}

// Opisy budowane RAZ, nie przy kazdym zapisie: to czyste funkcje domkniete
// nad mapa kolumn, wiec jedna instancja na rodzine tabel wystarczy.
const PICK_STORES = Object.fromEntries(
  Object.entries(COMPAT_COLUMNS).map(([rodzina, rodzaje]) => [
    rodzina,
    Object.fromEntries(
      Object.entries(rodzaje).map(([rodzaj, kolumny]) => [
        rodzaj,
        createPickStore(kolumny),
      ]),
    ),
  ]),
);

/**
 * Opis zapisu dla rodziny tabel.
 *
 * Trasa, ktora zna swoja faze z adresu, bierze opis WLASNIE TAK, a nie przez
 * `pickStoreFor(req.params.stage)`: nazwy kolumn maja pochodzic z kodu, nigdy
 * z zadania.
 *
 * @param {"swiss"|"playin"|"playoffs"|"doubleelim"} rodzina
 * @param {"predictions"|"results"} rodzaj ktora tabela
 */
function pickStoreForFamily(rodzina, rodzaj = "predictions") {
  const opisy = PICK_STORES[rodzina];

  if (!opisy) throw new Error(`slotPicks: nieznana rodzina ${rodzina}`);

  const opis = opisy[rodzaj];

  if (!opis) throw new Error(`slotPicks: nieznany rodzaj tabeli ${rodzaj}`);

  return opis;
}

/**
 * Opis zapisu dla fazy, po nazwie.
 *
 * @param {string} faza stage1 | stage2 | stage3 | playin | playoffs | doubleelim
 * @param {"predictions"|"results"} rodzaj ktora tabela
 */
function pickStoreFor(faza, rodzaj = "predictions") {
  const rodzina = PHASE_FAMILY[faza];

  if (!rodzina) throw new Error(`slotPicks: nieznana faza ${faza}`);

  return pickStoreForFamily(rodzina, rodzaj);
}

module.exports = {
  COMPAT_COLUMNS,
  PHASE_FAMILY,
  createPickStore,
  pickStoreFor,
  pickStoreForFamily,
};
