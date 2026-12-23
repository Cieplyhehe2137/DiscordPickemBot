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
