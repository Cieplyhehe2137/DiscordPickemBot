/**
 * KTORE SLOTY ZMIESZCZA SIE W FORMULARZU NA DISCORDZIE.
 *
 * Discord przyjmuje najwyzej PIEC wierszy komponentow w jednej wiadomosci.
 * Formularze faz zuzywaja jeden na przycisk "Zatwierdz typy", wiec na listy
 * wyboru zostaja CZTERY. To granica platformy, nie kodu: format z pieciona
 * slotami nie zmiesci sie w jednej wiadomosci, choc deklaracja moze go
 * opisac, a strona narysuje go bez problemu.
 *
 * (Uchwyt Playoffs rozbija to na trzy wiadomosci - listy, kandydaci MVP,
 * przycisk - wiec rozwiazanie przez podzial jest tu juz znane. Nie korzystamy
 * z niego, bo oznacza nowy stan miedzy wiadomosciami w czesci kodu, ktora nie
 * ma ani jednego testu.)
 *
 * DRUGA GRANICA: identyfikator listy. `customId` jest jedynym tropem, po
 * ktorym uchwyt zapisu poznaje, do ktorego pola trafil wybor, a Swiss,
 * Play-In i Playoffs zapisuja do STALYCH KOLUMN - kolumne `picks` z typem pod
 * kluczem slotu dostalo w migracji 0018 wylacznie Double Elimination. Slot,
 * ktory nie ma tu swojego identyfikatora, nie ma wiec takze kolumny: nie da
 * sie go ani odebrac, ani zapisac.
 *
 * Dlatego formularz o takim slocie MOWI i odsyla na strone, zamiast pomijac
 * go w ciszy. Pominiecie w ciszy to dokladnie ten blad, ktory trzeba bylo
 * naprawiac w trasie wyniku fazy: pole dawalo sie wypelnic i przepadalo.
 */

// Jeden wiersz zabiera przycisk zatwierdzenia, wiec na listy zostaja cztery.
//
// TO NIE JEST FILTR, TYLKO NIEZMIENNIK. Liczbe list ogranicza w praktyce sama
// mapa ponizej: slot bez identyfikatora i tak nie ma kolumny, wiec do
// formularza trafia najwyzej tyle slotow, ile mapa ma wpisow dla danej fazy.
// Odsiewanie "piatego slotu" w petli bylo wiec kodem, ktory nie ma jak sie
// wykonac - a nieosiagalnej galezi nie da sie przetestowac i nikt nie zauwazy,
// gdy przestanie dzialac. Zamiast niej pilnuje tego test: zadna faza nie ma
// w mapie wiecej niz MAX_SELECT_ROWS wpisow. Jesli kiedys trzeba bedzie
// wiecej list, zlamie sie najpierw TEN warunek - czyli w miejscu, ktore
// wprost mowi, co jest nie tak.
const MAX_SELECT_ROWS = 4;

const SLOT_CUSTOM_IDS = {
  doubleelim: {
    upperFinalA: "doubleelim_upper_final_a",
    lowerFinalA: "doubleelim_lower_final_a",
    upperFinalB: "doubleelim_upper_final_b",
    lowerFinalB: "doubleelim_lower_final_b",
  },

  playin: {
    teams: "playin_select",
  },

  playoffs: {
    semifinalists: "playoffs_semifinalists",
    finalists: "playoffs_finalists",
    winner: "playoffs_winner",
    third: "playoffs_third_place",
  },

  // Swiss dokleja do identyfikatora etap (`swiss_3_0:stage2`), bo ten sam
  // uchwyt obsluguje trzy etapy. Dokladanie etapu zostaje w uchwycie.
  swiss: {
    x3_0: "swiss_3_0",
    x0_3: "swiss_0_3",
    advancing: "swiss_advancing",
  },
};

/**
 * TE SAME SLOTY, DRUGI ZESTAW IDENTYFIKATOROW - formularze WYNIKU fazy.
 *
 * Admin wpisuje wynik innymi listami niz te, ktorymi gracz typuje, i te listy
 * maja wlasne `customId`. Jednej mapy tu nie da sie uzyc, bo identyfikatory
 * nie wynikaja z siebie nawzajem: typy Play-In ida przez `playin_select`,
 * a wynik przez `official_playin_teams`; trzecie miejsce w typach to
 * `playoffs_third_place`, a w wyniku `results_playoffs_third_place_winner`.
 * Zadna regula tego nie laczy, wiec wypisanie obu map jest jedyna uczciwa
 * forma - a tego, ze kazdy z tych identyfikatorow naprawde gdzies dojezdza,
 * pilnuje test: kazdy musi byc w maps/selectMap.js (wprost albo przez
 * prefiks) i musi go przyjmowac wlasciwy uchwyt zapisu.
 */
const RESULT_SLOT_CUSTOM_IDS = {
  doubleelim: {
    upperFinalA: "official_doubleelim_upper_final_a",
    lowerFinalA: "official_doubleelim_lower_final_a",
    upperFinalB: "official_doubleelim_upper_final_b",
    lowerFinalB: "official_doubleelim_lower_final_b",
  },

  playin: {
    teams: "official_playin_teams",
  },

  playoffs: {
    semifinalists: "results_playoffs_semifinalists",
    finalists: "results_playoffs_finalists",
    winner: "results_playoffs_winner",
    third: "results_playoffs_third_place_winner",
  },

  // Tu takze dokladany jest etap (`official_admin_swiss_3_0:stage2:p0`),
  // a poza etapem jeszcze numer strony opcji. Oba doklada uchwyt.
  swiss: {
    x3_0: "official_admin_swiss_3_0",
    x0_3: "official_admin_swiss_0_3",
    advancing: "official_admin_swiss_advancing",
  },
};

/**
 * Identyfikator listy dla slotu, albo null, gdy slot nie ma swojego pola.
 */
function slotCustomId(phase, klucz) {
  return SLOT_CUSTOM_IDS[phase]?.[klucz] ?? null;
}

/**
 * To samo dla formularza WYNIKU fazy.
 */
function resultSlotCustomId(phase, klucz) {
  return RESULT_SLOT_CUSTOM_IDS[phase]?.[klucz] ?? null;
}

/**
 * Sloty do narysowania i sloty, ktorych formularz nie uniesie.
 *
 * Kolejnosc bierze sie z DEKLARACJI, nie z mapy identyfikatorow: konfiguracja
 * moze ustawic sloty w innej kolejnosci niz domyslna i formularz ma za nia
 * isc.
 */
function splitSlots(sloty, hasField) {
  const lista = Array.isArray(sloty) ? sloty : [];

  const doFormularza = [];
  const bezObslugi = [];

  for (const slot of lista) {
    if (!slot?.klucz) continue;

    // SLOT Z LIMITEM 0 NIE ISTNIEJE W FORMULARZU, i to nie jest brak
    // obslugi, tylko poprawna odpowiedz: tak turniej mowi "tego meczu nie
    // ma" (np. brak meczu o 3. miejsce). Discord odrzuca liste
    // z `maxValues: 0`, wiec wiersza nie da sie tylko wygasic - musi go nie
    // byc. Taki slot nie trafia wiec ani do formularza, ani do ostrzezenia.
    if (Number(slot.limit) <= 0) continue;

    // Slot bez identyfikatora nie ma w tej fazie pola, do ktorego moglby
    // trafic wybor.
    if (!hasField(slot.klucz)) {
      bezObslugi.push(slot);
      continue;
    }

    doFormularza.push(slot);
  }

  return { doFormularza, bezObslugi };
}

/**
 * To samo dla formularza TYPOW.
 */
function phaseFormSlots(sloty, phase) {
  return splitSlots(sloty, (klucz) => slotCustomId(phase, klucz));
}

/**
 * To samo dla formularza WYNIKU fazy.
 */
function resultFormSlots(sloty, phase) {
  return splitSlots(sloty, (klucz) => resultSlotCustomId(phase, klucz));
}

/**
 * Nazwa slotu na ekranie: etykieta, a gdy jej nie ma - goly klucz.
 */
function slotLabel(slot) {
  return slot?.etykieta || slot?.klucz || "";
}

/**
 * BRZMIENIE NAPISU DLA SLOTU, albo null, gdy kod nie ma dla niego wlasnego.
 *
 * Reguly sa dwie i w tej kolejnosci:
 *
 *  1. SLOT Z DEKLARACJI MOWI WLASNA ETYKIETA. Turniej, ktory nazwal pole
 *     "Zwyciezca Upper Bracket", ma je tak zobaczyc takze wtedy, gdy opisal
 *     nim slot o kluczu, dla ktorego kod ma swoje brzmienie. Inaczej bot
 *     pokazywalby "Wybierz 2 druzyny 3-0" tam, gdzie strona pokazuje
 *     "Komplet zwyciestw" - ta sama rzecz nazwana dwiema roznymi nazwami,
 *     zaleznie od tego, przez co sie na nia patrzy. Strona rozstrzyga to tak
 *     samo (slotTitle w web/src/lib/phaseLabels.js).
 *
 *  2. SLOT DOMYSLNY BIERZE BRZMIENIE Z KODU. Te napisy stoja na ekranie od
 *     dawna, czesto z polska odmiana, i przejscie na sloty nie jest powodem,
 *     zeby je komukolwiek zmieniac.
 *
 * Zwraca null, a nie napis zapasowy, bo zapasowa forma rozni sie miedzy
 * formularzami ("X (wybierz 3)", "- X (3)") i sklada ja wywolujacy przez `??`.
 */
function slotWording(slot, wording, n) {
  if (slot?.zadeklarowany) return null;

  const wlasne = wording?.[slot?.klucz];

  if (typeof wlasne === "function") return wlasne(n);

  return wlasne ?? null;
}

function budujOstrzezenie(bezObslugi, gdzie) {
  if (!bezObslugi?.length) return null;

  const nazwy = bezObslugi.map(slotLabel).join(", ");

  return (
    `⚠️ Tego formularza nie da si\u0119 rozszerzy\u0107 o: **${nazwy}**. ` +
    "Discord przyjmuje najwy\u017cej 4 listy wyboru i jeden przycisk " +
    `w wiadomo\u015bci. ${gdzie}`
  );
}

/**
 * Zdanie o slotach, ktorych formularz TYPOW nie uniesie - albo null.
 */
function unsupportedNote(bezObslugi) {
  return budujOstrzezenie(bezObslugi, "Te sloty wytypujesz na stronie.");
}

/**
 * To samo dla formularza WYNIKU fazy.
 *
 * Odsylka idzie w INNE miejsce, bo admin nie typuje - wynik wpisuje sie
 * w panelu, ktory sklada pola ze slotow turnieju i dlatego uniesie kazdy
 * z nich (web/src/components/admin/PhaseResultsAdmin.jsx).
 */
function resultUnsupportedNote(bezObslugi) {
  return budujOstrzezenie(
    bezObslugi,
    "Te sloty wpiszesz w panelu administratora na stronie.",
  );
}

module.exports = {
  MAX_SELECT_ROWS,
  SLOT_CUSTOM_IDS,
  RESULT_SLOT_CUSTOM_IDS,
  slotCustomId,
  resultSlotCustomId,
  phaseFormSlots,
  resultFormSlots,
  slotLabel,
  slotWording,
  unsupportedNote,
  resultUnsupportedNote,
};
