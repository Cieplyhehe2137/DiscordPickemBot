// utils/matchScoring.js

const SCORING = require("../rules/scoring");

// Stawki sprzed bonusow, liczone raz. Funkcje punktujace uzywaja ich jako
// wartosci domyslnej, wiec wywolanie bez podanego regulaminu zachowuje sie
// dokladnie tak, jak zachowywalo sie przed ta zmiana.
const BEZ_BONUSOW = SCORING.zasadyDlaTurnieju(null);

function getWinner(a, b) {
  if (a === b) return null;
  return a > b ? "A" : "B";
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null;

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Punkty za SERIĘ (BO)
 * - 2 PKT → trafiony zwycięzca serii
 * - 0 PKT → pudło
 *
 * Od turnieju po OSTATNI_TURNIEJ_STARYCH_ZASAD dochodzi bonus za DOKŁADNY
 * wynik serii (np. 2:1), ale tylko w BO3 i BO5 - w BO1 wynik wynika
 * z samego zwycięzcy, więc nagradzałby za nic. Powód z pomiarami stoi
 * przy MATCH.EXACT_SERIES w rules/scoring.js.
 *
 * `zasady` podaje się tam, gdzie znany jest turniej. Bez tego obowiązują
 * stawki bez bonusów, czyli zachowanie sprzed zmiany.
 */
function computeSeriesPoints(
  { predA, predB, resA, resB, bestOf },
  zasady = BEZ_BONUSOW,
) {
  const pa = toFiniteNumber(predA);
  const pb = toFiniteNumber(predB);
  const ra = toFiniteNumber(resA);
  const rb = toFiniteNumber(resB);

  if ([pa, pb, ra, rb].some((v) => v === null)) {
    return 0;
  }

  const predictedWinner = getWinner(pa, pb);
  const realWinner = getWinner(ra, rb);

  if (!predictedWinner || !realWinner || predictedWinner !== realWinner) {
    return 0;
  }

  let punkty = zasady.MATCH.WINNER;

  const bo = toFiniteNumber(bestOf);
  const wieleMap = bo !== null && bo > 1;
  const dokladny = pa === ra && pb === rb;

  if (wieleMap && dokladny) {
    punkty += zasady.MATCH.EXACT_SERIES;
  }

  return punkty;
}

/**
 * Czy gracz trafił ZWYCIĘZCĘ serii.
 *
 * Istnieje osobno od computeSeriesPoints, choć tamta funkcja sprawdza
 * dokładnie to samo po drodze. Powód: Pick'Em Booster mnoży punkty wtedy,
 * gdy "typ okazał się poprawny", a jedynym sposobem odczytania tego
 * z punktów byłoby `seriesPts > 0`. To działa tylko dopóki MATCH.WINNER
 * jest większe od zera - a to stawka jak każda inna, którą kiedyś można
 * przestawić (w regulaminie sprzed IEM Cologne 2026 wynosiła 4, dziś 2).
 * Zerowa stawka za zwycięzcę cicho wyłączyłaby wszystkie Boostery, nie
 * dając ani błędu, ani wpisu w logach.
 *
 * Zwraca false przy brakujących danych - tak samo jak computeSeriesPoints,
 * żeby mecz bez wyniku nigdy nie liczył się jako trafiony.
 */
function isSeriesHit({ predA, predB, resA, resB }) {
  const pa = toFiniteNumber(predA);
  const pb = toFiniteNumber(predB);
  const ra = toFiniteNumber(resA);
  const rb = toFiniteNumber(resB);

  if ([pa, pb, ra, rb].some((v) => v === null)) {
    return false;
  }

  const wytypowany = getWinner(pa, pb);
  const prawdziwy = getWinner(ra, rb);

  return Boolean(wytypowany && prawdziwy && wytypowany === prawdziwy);
}

/**
 * Punkty za dokładny wynik MAPY — wariant B
 * Warunek wstępny: trzeba trafić ZWYCIĘZCĘ mapy. Bez tego sama bliskość
 * wyniku dawała punkty za mapę wytypowaną na złą drużynę - typ 13:12 przy
 * wyniku 12:13 to suma odchyleń 2, czyli 1 pkt mimo pomyłki co do zwycięzcy.
 *
 * Potem liczy się łączna różnica rund:
 *
 * totalDiff = |predA - exactA| + |predB - exactB|
 *
 * - 3 PKT → totalDiff 0
 * - 2 PKT → totalDiff 1
 * - 1 PKT → totalDiff 2
 * - 0 PKT → totalDiff 3+
 */
function computeMapPoints(
  { predExactA, predExactB, exactA, exactB },
  zasady = BEZ_BONUSOW,
) {
  const pa = toFiniteNumber(predExactA);
  const pb = toFiniteNumber(predExactB);
  const ea = toFiniteNumber(exactA);
  const eb = toFiniteNumber(exactB);

  if ([pa, pb, ea, eb].some((v) => v === null)) {
    return zasady.MAP.MISS;
  }

  // getWinner zwraca null przy remisie, więc porównanie obejmuje też przypadek
  // "obie strony to remis" (wtedy zgodne) oraz "typ remis, wynik rozstrzygnięty"
  // (wtedy niezgodne).
  if (getWinner(pa, pb) !== getWinner(ea, eb)) {
    return zasady.MAP.MISS;
  }

  // Trafiony zwycięzca mapy to PODŁOGA, nie zamiennik drabinki za rundy.
  // Mapa trafiona co do rundy daje WINNER + EXACT, a trafiona z grubsza -
  // samo WINNER zamiast dotychczasowego zera.
  const zaZwyciezce = zasady.MAP.WINNER;

  const totalDiff = Math.abs(pa - ea) + Math.abs(pb - eb);

  if (totalDiff === 0) return zaZwyciezce + zasady.MAP.EXACT;
  if (totalDiff === 1) return zaZwyciezce + zasady.MAP.DIFF_1;
  if (totalDiff === 2) return zaZwyciezce + zasady.MAP.DIFF_2;

  return zaZwyciezce + zasady.MAP.MISS;
}

/**
 * Bonus za trafienie CAŁEJ kolejności map - np. Navi-Furia-Navi.
 *
 * Liczy się raz na mecz, nie na mapę, i tylko wtedy, gdy zgadza się
 * zwycięzca KAŻDEJ rozegranej mapy. Same rundy nie mają tu znaczenia -
 * to jest nagroda za przewidzenie przebiegu serii, a nie za celność.
 *
 * `mapy` to pary typ-wynik jednej serii: [{ predA, predB, resA, resB }].
 *
 * Pusta lista daje zero. Mecz bez ani jednej mapy nie jest "trafiony
 * w całości" - inaczej BO3 bez wpisanych map dawałby bonus za nic.
 */
function computeMapOrderBonus(mapy, zasady = BEZ_BONUSOW) {
  if (!Array.isArray(mapy) || mapy.length === 0) {
    return 0;
  }

  for (const mapa of mapy) {
    const pa = toFiniteNumber(mapa.predA);
    const pb = toFiniteNumber(mapa.predB);
    const ra = toFiniteNumber(mapa.resA);
    const rb = toFiniteNumber(mapa.resB);

    if ([pa, pb, ra, rb].some((v) => v === null)) {
      return 0;
    }

    const typ = getWinner(pa, pb);
    const wynik = getWinner(ra, rb);

    if (!typ || !wynik || typ !== wynik) {
      return 0;
    }
  }

  return zasady.MAP.ORDER;
}

/**
 * Łączne punkty:
 * Seria + Mapy
 *
 * Bonusu za kolejność map tu NIE MA i nie może być: ta funkcja widzi jedną
 * parę wyników, a kolejność jest własnością całej serii. Licznik punktów
 * (handlers/matches/calculateScores.js) dolicza ją osobno, mając komplet map.
 */
function computeTotalPoints(data, zasady = BEZ_BONUSOW) {
  const series = computeSeriesPoints(data, zasady);
  const maps = computeMapPoints(data, zasady);

  return series + maps;
}

/**
 * Walidacja wyników serii BO
 */
function validateScore({ a, b, bestOf }) {
  const na = Number(a);
  const nb = Number(b);
  const bo = Number(bestOf);

  if (!Number.isFinite(na) || !Number.isFinite(nb)) {
    return { ok: false, reason: "Wynik musi być liczbą." };
  }

  if (na < 0 || nb < 0) {
    return { ok: false, reason: "Wynik nie może być ujemny." };
  }

  if (na === nb) {
    return { ok: false, reason: "Remisy nie są dozwolone." };
  }

  if (bo === 1) {
    const ok = (na === 1 && nb === 0) || (na === 0 && nb === 1);
    return ok ? { ok: true } : { ok: false, reason: "BO1: tylko 1:0 lub 0:1." };
  }

  if (bo === 3) {
    const ok =
      (na === 2 && (nb === 0 || nb === 1)) ||
      (nb === 2 && (na === 0 || na === 1));

    return ok
      ? { ok: true }
      : { ok: false, reason: "BO3: 2:0 / 2:1 / 0:2 / 1:2." };
  }

  if (bo === 5) {
    const ok =
      (na === 3 && (nb === 0 || nb === 1 || nb === 2)) ||
      (nb === 3 && (na === 0 || na === 1 || na === 2));

    return ok
      ? { ok: true }
      : { ok: false, reason: "BO5: 3:0 / 3:1 / 3:2 itd." };
  }

  return {
    ok: false,
    reason: `Nieobsługiwany best_of=${bo}`,
  };
}

module.exports = {
  computeSeriesPoints,
  computeMapPoints,
  computeMapOrderBonus,
  computeTotalPoints,
  isSeriesHit,
  validateScore,
};
