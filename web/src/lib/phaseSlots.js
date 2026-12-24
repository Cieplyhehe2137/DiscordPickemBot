// Reguły formularza wynikające ze slotów fazy.
//
// SKĄD TO SIĘ WZIĘŁO. Formularz Double Elimination blokował drużyny ręcznie
// wpisanym łańcuchem: drugi slot blokował drużyny z pierwszego, trzeci
// z dwóch poprzednich, czwarty z trzech. Dla dzisiejszego formatu wychodziło
// z tego "wszystkie cztery sloty są rozłączne" - i to jest prawda, ale przez
// przypadek, a nie dlatego, że ktoś to tak opisał.
//
// Od etapu 2 rozłączność opisuje `unikalnosc`: sloty z tą samą nazwą grupy
// muszą być rozłączne, sloty z różnymi - nie muszą, a slot bez grupy nie
// podlega jej wcale. Łańcuch wpisany w kod nie umiał wyrazić ani drugiego,
// ani trzeciego przypadku.
//
// DLACZEGO TO NIE SIEDZI W KOMPONENCIE. To jest DRUGA implementacja reguły,
// którą sprawdza serwer (`bladUnikalnosci` w utils/eventPickemConfig.js).
// Dwie kopie jednej reguły rozjeżdżają się po cichu: formularz przepuszcza
// typ, serwer go odrzuca - albo odwrotnie, formularz blokuje wybór, który
// serwer przyjąłby bez mrugnięcia. Wyciągnięta funkcja daje się zestawić
// z serwerową w teście i właśnie po to tu stoi.

// MOST MIEDZY NAZEWNICTWAMI - tylko tam, gdzie sie naprawde roznia.
// Dla wszystkich pozostalych kluczy (i dla kazdego nowego) nazwa grupy
// w audycie i klucz dla serwera to ten sam napis.
const KIND_AUDYTU = {
  x3_0: "three_zero",
  x0_3: "zero_three",
  third: "third_place",
};

// ZAPAS, gdy konfiguracji nie da sie pobrac. Brak konfiguracji nie moze
// zabrac mozliwosci wpisania typu ani wyniku - to jedno zapytanie, ktore
// moze pasc samo.
//
// TO JEST KOPIA `DOMYSLNE` i `OPCJONALNE` z utils/eventPickemConfig.js,
// bo front nie moze zaimportowac modulu rozmawiajacego z baza. Kopie
// rozjezdzaja sie po cichu, wiec ZGODNOSCI PILNUJE TEST - w tescie oba
// pliki da sie wczytac naraz.
const GRUPY_ZAPASOWE = {
  stage1: { x3_0: 2, x0_3: 2, advancing: 6 },
  playin: { teams: 8 },
  playoffs: { semifinalists: 4, finalists: 2, winner: 1, third: 1 },
  doubleelim: {
    upperFinalA: 2,
    lowerFinalA: 2,
    upperFinalB: 2,
    lowerFinalB: 2,
  },
};

// Grupy, ktorych wynik wolno zostawic pustym.
const OPCJONALNE_ZAPASOWE = { playoffs: ["third"] };

// Trzy etapy Swiss mają ten sam zestaw grup.
GRUPY_ZAPASOWE.stage2 = GRUPY_ZAPASOWE.stage1;
GRUPY_ZAPASOWE.stage3 = GRUPY_ZAPASOWE.stage1;

/** Jedna grupa formularza z klucza: co wyslac, czego szukac w audycie. */
export function grupaZKlucza(klucz, etykieta = null, reszta = {}) {
  return { klucz, kind: KIND_AUDYTU[klucz] || klucz, etykieta, ...reszta };
}

/**
 * Grupy formularza: ZE SLOTOW TURNIEJU, a w zapasie z kluczy domyslnych.
 *
 * Wczesniej byla tu tablica wpisana w kod i to ona decydowala, co panel
 * pokazuje. Turniej o wlasnym formacie - innej liczbie grup, innej
 * kolejnosci, kluczu, ktorego kod nie zna - byl w niej niewidoczny, wiec
 * administrator nie mial jak poprawic typu, ktory gracz zdazyl juz wpisac
 * w swoim formularzu (ten czyta konfiguracje od etapu 1 planu drabinki).
 *
 * O SAMEJ NAZWIE POLA NIE DECYDUJE TA FUNKCJA, tylko `etykietaGrupy`
 * w phaseLabels.js - tutaj nazwa z konfiguracji jedzie dalej taka, jaka
 * jest. Rozdzielone, bo wybor miedzy tlumaczeniem a nazwa z deklaracji
 * zalezy od tablic tlumaczen, o ktorych ten modul nic nie wie.
 */
export function grupyPanelu(klucz, sloty) {
  if (Array.isArray(sloty) && sloty.length) {
    return sloty.map((s) => grupaZKlucza(s.klucz, s.etykieta || null));
  }

  const zapas = GRUPY_ZAPASOWE[klucz];

  return zapas ? Object.keys(zapas).map((k) => grupaZKlucza(k)) : null;
}

/**
 * Grupy formularza OFICJALNEGO WYNIKU fazy: ze slotow turnieju, a w zapasie
 * z kluczy domyslnych.
 *
 * To samo co `grupyPanelu`, ale z limitem i opcjonalnoscia - formularz wyniku
 * jest wybierakiem druzyn, wiec musi wiedziec, ile wolno zaznaczyc i ktora
 * grupe wolno zostawic pusta.
 *
 * LIMIT IDZIE ZE SLOTU, nie z liczby wpisanej w komponent. Serwer sprawdza
 * zapis limitami z konfiguracji (getPhaseLimits), wiec formularz przycinajacy
 * do wlasnych liczb pozwalalby kliknac wiecej, niz zapis przyjmie - i odmowa
 * przychodzilaby dopiero po "Zapisz", bez zapisania czegokolwiek.
 *
 * OPCJONALNOSC TEZ ZE SLOTU. Wczesniej "(opcjonalne)" bylo doklejone na
 * stale do jednej grupy (`third` w playoffach) osobnym kluczem tlumaczenia.
 * Teraz idzie za deklaracja, wiec turniej, ktory odznaczy inna grupe jako
 * opcjonalna, tez to pokaze.
 */
export function grupyWyniku(klucz, sloty) {
  if (Array.isArray(sloty) && sloty.length) {
    const ordered = orderedSlotKeys(sloty);

    return sloty.map((s) =>
      grupaZKlucza(s.klucz, s.etykieta || null, {
        limit: Number(s.limit),
        opcjonalny: s.opcjonalny === true,
        ordered: ordered.has(s.klucz),
        // Slot POCHODNY: wartosc liczy serwer z jego zrodel, wiec panel nie
        // daje go do edycji. Zrodla ida dalej, zeby dalo sie napisac,
        // Z CZEGO pole sie liczy - bez tego jest to tylko zablokowane pole
        // bez wyjasnienia.
        derived: isDerivedSlot(s),
        zrodla: Array.isArray(s.zrodla) ? s.zrodla : [],
      }),
    );
  }

  const zapas = GRUPY_ZAPASOWE[klucz];

  if (!zapas) return null;

  const opcjonalne = OPCJONALNE_ZAPASOWE[klucz] || [];

  // Zapas nie niesie zrodel, wiec zaden slot domyslny nie jest uporzadkowany.
  return Object.entries(zapas).map(([k, limit]) =>
    grupaZKlucza(k, null, {
      limit,
      opcjonalny: opcjonalne.includes(k),
      ordered: false,
      derived: false,
      zrodla: [],
    }),
  );
}

/**
 * Klucze slotow, ktorych wynik trzeba wpisac PO KOLEI: te, z ktorych
 * jakikolwiek inny slot bierze druzyne.
 *
 * KOPIA orderedSlotKeys z utils/eventPickemConfig.js - front nie moze
 * zaimportowac modulu rozmawiajacego z baza. Zgodnosci pilnuje test, ktory
 * wczytuje oba pliki naraz i porownuje odpowiedzi na tym samym wejsciu.
 */
export function orderedSlotKeys(slots) {
  const keys = new Set();

  for (const slot of Array.isArray(slots) ? slots : []) {
    for (const source of slot?.zrodla || []) keys.add(source.z);
  }

  return keys;
}

/**
 * Dotychczasowy typ gracza w tej grupie, gotowy do pola tekstowego.
 *
 * SZUKA PO `kind`, NIE PO KLUCZU SLOTU, i to jest cala subtelnosc tej
 * funkcji. Audyt nazywa grupe inaczej niz konfiguracja w trzech przypadkach
 * (x3_0 -> three_zero, x0_3 -> zero_three, third -> third_place), wiec
 * szukanie po kluczu nie znalazloby nic wlasnie w Swiss i w playoffach -
 * a formularz otwieralby sie z pustym polem tam, gdzie gracz COS wpisal.
 * Administrator, ktory tego nie zauwazy, zapisze puste pole i skasuje typ.
 *
 * @param {object} faza wiersz fazy z audytu
 * @param {string} kind nazwa grupy w nazewnictwie audytu
 */
export function typZAudytu(faza, kind) {
  const grupa = (faza?.groups || []).find((g) => g.kind === kind);

  return (grupa?.picked || []).map((p) => p.name).join(", ");
}

/**
 * Czy ta drużyna jest już zajęta w INNYM slocie tej samej grupy unikalności.
 *
 * @param {Array}  sloty  sloty fazy, tak jak oddaje je serwer
 * @param {object} wybory typy gracza, po kluczu slotu
 * @param {object} slot   slot, dla którego pytamy
 * @param {string} team   nazwa drużyny
 */
export function zajetaWTejSamejGrupie(sloty, wybory, slot, team) {
  // Slot bez grupy nie podlega rozłączności - ani nikogo nie blokuje, ani
  // nikt nie blokuje jego. Tak samo czyta to serwer.
  if (!slot?.unikalnosc) return false;

  const lista = Array.isArray(sloty) ? sloty : [];

  return lista.some(
    (inny) =>
      inny?.klucz !== slot.klucz &&
      inny?.unikalnosc === slot.unikalnosc &&
      (wybory?.[inny.klucz] || []).includes(team),
  );
}

/**
 * Blokada dla jednego slotu, w kształcie, jakiego oczekuje TeamPickGroup.
 */
export function blokadaSlotu(sloty, wybory, slot) {
  return (team) => zajetaWTejSamejGrupie(sloty, wybory, slot, team);
}

/**
 * Czy slot ma komplet drużyn.
 *
 * Slot opcjonalny wolno zostawić pustym - ale wypełniony do połowy już nie,
 * bo to znaczy, że gracz zaczął i nie skończył.
 */
export function slotGotowy(slot, wybory) {
  const ile = (wybory?.[slot?.klucz] || []).length;

  if (slot?.opcjonalny && ile === 0) return true;

  return ile === Number(slot?.limit);
}

/**
 * Slot POCHODNY: jego wartosc wynika z wynikow slotow zrodlowych.
 *
 * Ten sam warunek co w utils/eventPickemConfig.js po stronie serwera.
 * Dwa pliki, bo jeden jest CommonJS dla bota i API, a drugi modulem dla
 * strony - ale regula jest jedna i pilnuje tego test.
 */
export function isDerivedSlot(slot) {
  return Boolean(slot?.zrodla?.length);
}

/**
 * Sloty, ktore gracz WPISUJE sam - bez pochodnych.
 *
 * Formularz typowania, zapis i warunek gotowosci biora liste STAD, a nie
 * kazde po swojemu. Inaczej wystarczyloby, ze jedno z nich przeoczy slot
 * pochodny: gdy liczy go warunek gotowosci, przycisk "Zapisz typy" nigdy
 * sie nie odblokuje, bo gracz nie ma jak wypelnic pola, ktorego nie widzi.
 */
export function pickableSlots(sloty) {
  return (Array.isArray(sloty) ? sloty : []).filter(
    (slot) => slot && !isDerivedSlot(slot),
  );
}

/**
 * Nazwa slotu pochodnego i nazwy jego zrodel - do napisania graczowi,
 * SKAD bierze sie pole, ktorego nie ma w formularzu.
 */
export function describeDerivedSlot(slot, sloty) {
  const nazwa = (podany) => podany?.etykieta || podany?.klucz || "";

  return {
    nazwa: nazwa(slot),
    zrodla: (slot?.zrodla || []).map((zrodlo) => {
      const znaleziony = (Array.isArray(sloty) ? sloty : []).find(
        (s) => s.klucz === zrodlo.z,
      );

      return znaleziony ? nazwa(znaleziony) : zrodlo.z;
    }),
  };
}
