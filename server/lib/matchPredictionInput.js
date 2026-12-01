// Sprawdzenie typu meczowego przysłanego przez klienta - czysta funkcja.
//
// PO CO OSOBNO. Te dwieście trzydzieści linii stało w ciele trasy
// POST /api/public/matches/:id/prediction i były przez to NIEOSIĄGALNE dla
// testów: żeby je uruchomić, trzeba było postawić serwer i bazę. To jest
// najważniejsza walidacja w całym serwisie - przepuszczony błąd zapisuje
// graczowi typ, którego nie da się policzyć - a jedyne, co ją pokrywało, to
// testy dwóch pomocników, których używa (validateCs2Score,
// validateSeriesMapOrder). Reszta: rozgałęzienie Bo1/Bo3/Bo5, liczba map,
// numeracja map, zgodność map z serią - nie miała ani jednego testu.
//
// Drugi powód: ten sam zestaw reguł obowiązuje admina wpisującego typ za
// gracza. Przepisanie go po raz drugi do trasy admina znaczyłoby, że dwa
// wejścia do tej samej tabeli mają z czasem dwie różne definicje
// poprawności - a rozjazd wyszedłby dopiero przy liczeniu punktów.
//
// CZEGO TU NIE MA. Niczego o tym, KTO i KIEDY typuje: ani sesji, ani
// członkostwa w serwerze, ani blokady meczu, ani deadline'u. To są bramki
// i stoją w trasach - bo właśnie nimi różni się gracz od admina.
//
// ODPOWIEDZI BŁĘDU SĄ CZĘŚCIĄ UMOWY. Treść i `code` przeniesione co do
// znaku z poprzedniej wersji - front rozpoznaje je po `code`, a część
// komunikatów użytkownicy już znają.

import { validateCs2Score, validateSeriesMapOrder } from "./validation.js";

/** Odrzucenie z gotową odpowiedzią HTTP. */
function zle(error, code) {
  return {
    ok: false,
    status: 400,
    odpowiedz: code ? { error, code } : { error },
  };
}

/**
 * Czyta ciało żądania i oddaje gotowe wartości do zapisu.
 *
 * Dwa kształty wejścia, zależnie od formatu meczu:
 *
 *   Bo1        { winner: "team_a" | "team_b", score_a, score_b }
 *   Bo3 / Bo5  { series: { pred_a, pred_b },
 *                maps: [{ map_no, pred_exact_a, pred_exact_b }] }
 *
 * @returns {object} `{ ok: true, predA, predB, bo1ExactA, bo1ExactB, mapPicks }`
 *   albo `{ ok: false, status, odpowiedz }` gotowe do odesłania.
 */
export function parseMatchPredictionBody({ body, bestOf }) {
  // ============================================
  // BEST OF
  // ============================================

  if (![1, 3, 5].includes(bestOf)) {
    return zle(`Nieobsługiwany format BO${bestOf}.`);
  }

  const hasSeriesPayload = Boolean(body?.series);

  if (bestOf === 1 && hasSeriesPayload) {
    return zle("BO1 nie przyjmuje payloadu serii.");
  }

  if (bestOf > 1 && !hasSeriesPayload) {
    return zle(`BO${bestOf} wymaga payloadu serii.`);
  }

  let predA = null;
  let predB = null;

  let bo1ExactA = null;
  let bo1ExactB = null;

  let mapPicks = [];

  // ============================================
  // BO3 / BO5
  // ============================================

  if (hasSeriesPayload) {
    predA = Number(body.series.pred_a);
    predB = Number(body.series.pred_b);

    if (
      !Number.isInteger(predA) ||
      !Number.isInteger(predB) ||
      predA < 0 ||
      predB < 0 ||
      predA === predB
    ) {
      return zle("Nieprawidłowy typ serii.", "server.badSeriesPick");
    }

    // ============================================
    // VALID SERIES SCORE
    // ============================================

    if (bestOf === 3) {
      const validBo3 =
        (predA === 2 && (predB === 0 || predB === 1)) ||
        (predB === 2 && (predA === 0 || predA === 1));

      if (!validBo3) {
        return zle("BO3 series must be 2:0 / 2:1 / 1:2 / 0:2");
      }
    }

    if (bestOf === 5) {
      const validBo5 =
        (predA === 3 && [0, 1, 2].includes(predB)) ||
        (predB === 3 && [0, 1, 2].includes(predA));

      if (!validBo5) {
        return zle("BO5 series must be 3:x or x:3");
      }
    }

    // ============================================
    // MAPS
    // ============================================

    mapPicks = Array.isArray(body.maps) ? body.maps : [];

    const requiredMaps = predA + predB;

    if (mapPicks.length !== requiredMaps) {
      return zle(
        `Dla wyniku ${predA}:${predB} wymagane są ` + `${requiredMaps} mapy.`,
      );
    }

    // ============================================
    // UNIQUE MAP NUMBERS
    // ============================================

    const mapNumbers = mapPicks.map((map) => Number(map.map_no));

    const uniqueMapNumbers = new Set(mapNumbers);

    if (uniqueMapNumbers.size !== mapNumbers.length) {
      return zle(
        "Numery map nie mogą się powtarzać.",
        "server.mapNumbersUnique",
      );
    }

    // ============================================
    // MAP NUMBERS 1,2,3...
    // ============================================

    const expectedMapNumbers = Array.from(
      {
        length: mapPicks.length,
      },
      (_, index) => index + 1,
    );

    const actualMapNumbers = mapPicks
      .map((map) => Number(map.map_no))
      .sort((a, b) => a - b);

    const hasValidMapNumbers = expectedMapNumbers.every(
      (mapNo, index) => mapNo === actualMapNumbers[index],
    );

    if (!hasValidMapNumbers) {
      return zle(
        "Numery map muszą być kolejne: 1, 2, 3...",
        "server.mapNumbersSequential",
      );
    }

    // ============================================
    // MAP SCORE VALIDATION
    // ============================================

    for (const map of mapPicks) {
      const mapNo = Number(map.map_no);

      const exactA = Number(map.pred_exact_a);

      const exactB = Number(map.pred_exact_b);

      if (
        !Number.isInteger(mapNo) ||
        mapNo < 1 ||
        mapNo > bestOf ||
        !validateCs2Score(exactA, exactB)
      ) {
        return zle(`Nieprawidłowy wynik mapy ` + `${mapNo || "?"}.`);
      }
    }

    // ============================================
    // MAP WINNERS MUST MATCH SERIES
    // ============================================

    const winsA = mapPicks.filter(
      (map) => Number(map.pred_exact_a) > Number(map.pred_exact_b),
    ).length;

    const winsB = mapPicks.filter(
      (map) => Number(map.pred_exact_b) > Number(map.pred_exact_a),
    ).length;

    if (winsA !== predA || winsB !== predB) {
      return zle(
        "Wyniki map nie zgadzają się z wynikiem serii.",
        "server.mapsMismatch",
      );
    }

    // ============================================
    // SERIES CANNOT END TOO EARLY
    // ============================================

    if (!validateSeriesMapOrder(mapPicks, bestOf)) {
      return zle(
        "Seria kończy się za wcześnie względem podanych map.",
        "server.seriesEndsEarly",
      );
    }
  }

  // ============================================
  // BO1
  // ============================================
  else {
    const { winner, score_a, score_b } = body ?? {};

    if (!["team_a", "team_b"].includes(winner)) {
      return zle("Nieprawidłowy zwycięzca.", "server.badWinner");
    }

    const scoreA = Number(score_a);
    const scoreB = Number(score_b);

    if (!validateCs2Score(scoreA, scoreB)) {
      return zle("Nieprawidłowy wynik CS2.", "server.badCs2Score");
    }

    if (
      (winner === "team_a" && scoreA <= scoreB) ||
      (winner === "team_b" && scoreB <= scoreA)
    ) {
      return zle(
        "Wybrany zwycięzca nie zgadza się z wynikiem.",
        "server.winnerMismatch",
      );
    }

    predA = winner === "team_a" ? 1 : 0;
    predB = winner === "team_b" ? 1 : 0;

    bo1ExactA = scoreA;
    bo1ExactB = scoreB;
  }

  return { ok: true, predA, predB, bo1ExactA, bo1ExactB, mapPicks };
}
