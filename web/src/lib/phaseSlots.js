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

// ZAPAS, gdy konfiguracji nie da sie pobrac - te same klucze, co DOMYSLNE
// w utils/eventPickemConfig.js. Brak konfiguracji nie moze zabrac
// mozliwosci wpisania typu, tak samo jak przy wyniku fazy.
const GRUPY_ZAPASOWE = {
  stage1: ["x3_0", "x0_3", "advancing"],
  playin: ["teams"],
  playoffs: ["semifinalists", "finalists", "winner", "third"],
  doubleelim: ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
};

// Trzy etapy Swiss mają ten sam zestaw grup.
GRUPY_ZAPASOWE.stage2 = GRUPY_ZAPASOWE.stage1;
GRUPY_ZAPASOWE.stage3 = GRUPY_ZAPASOWE.stage1;

/** Jedna grupa formularza z klucza: co wyslac, czego szukac w audycie. */
export function grupaZKlucza(klucz, etykieta = null) {
  return { klucz, kind: KIND_AUDYTU[klucz] || klucz, etykieta };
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

  return zapas ? zapas.map((k) => grupaZKlucza(k)) : null;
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
