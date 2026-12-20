// Doba Pick'Em Boostera: jedno miejsce, które rozstrzyga, co znaczy „dzień".
//
// Booster jest JEDEN NA DOBĘ i przepada po jej końcu, więc cała mechanika
// stoi na odpowiedzi „którego dnia jest ta chwila". Dwa procesy muszą
// odpowiadać tak samo: bot (Discord) i API (strona).
//
// STREFA: Europe/Warsaw, ta sama co w utils/matchLock.js. Wybrana dlatego,
// że to ona decyduje, czy mecz jest jeszcze otwarty - gdyby Booster liczył
// dobę inaczej niż blokada typowania, istniałyby mecze, na które da się
// postawić Booster, choć typować już nie można, i odwrotnie.
//
// UWAGA: server/lib/leaderboardDays.js grupuje dni po UTC, nie po Warszawie.
// To NIE jest niespójność do naprawienia w locie - tamten moduł liczy dni
// rankingu, czyli czysto statystyczne wiadra, a tu chodzi o termin, który
// gracz widzi na zegarku. Rozjeżdżają się tylko dla meczów między północą
// a 1:00 (zimą) lub 2:00 (latem) czasu polskiego.
//
// BEZ LUXONA, CELOWO. Bot ma luxon, API nie ma go we własnych zależnościach
// (server/node_modules) - działa tam wyłącznie przez wyciągnięcie paczki
// z korzenia. Ten moduł czytają oba procesy, więc nie może zależeć od tego
// przypadku. Intl.DateTimeFormat siedzi w samym Node i korzysta z tej samej
// bazy stref co luxon; test porównuje obie odpowiedzi dzień po dniu.
//
// NA WEJŚCIU TYLKO JEDNOZNACZNA CHWILA. Kolumna matches.start_time_utc to
// DATETIME, czyli gołe cyfry - a mysql2 nadaje im strefę z konfiguracji
// puli. Pula API ustawia timezone: "Z", pula bota nie ustawia nic, więc
// bierze strefę maszyny. TA SAMA kolumna daje w obu procesach inną chwilę
// i dlatego ten moduł NIE przyjmuje obiektu Date z zapytania: trasa ma
// wyciągnąć czas napisem (DATE_FORMAT ... 'Z'), żeby strefa była wypisana
// wprost, a nie domyślona.
//
// CZYSTY, BEZ ZAPYTAŃ - regułę da się sprawdzić bez bazy.

/** Napis z wypisaną strefą - tylko taki opisuje konkretną chwilę. */
const CHWILA_ZE_STREFA =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

// „en-CA" formatuje datę jako RRRR-MM-DD, czyli dokładnie w postaci, w której
// trzyma ją kolumna match_boosters.dzien.
const FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Którego dnia - polskiego - wypada ta chwila.
 *
 * @param {string|Date} chwila napis ISO ZE STREFĄ albo gotowy Date
 * @returns {string|null} "RRRR-MM-DD" albo null, gdy chwila jest nieznana
 */
export function dzienWarszawski(chwila) {
  if (chwila instanceof Date) {
    return Number.isNaN(chwila.getTime()) ? null : FORMAT.format(chwila);
  }

  if (typeof chwila !== "string" || !CHWILA_ZE_STREFA.test(chwila.trim())) {
    return null;
  }

  const data = new Date(chwila.trim().replace(" ", "T"));
  return Number.isNaN(data.getTime()) ? null : FORMAT.format(data);
}

/** Dzisiejsza data polska. */
export function dzisiajWarszawa(teraz = new Date()) {
  return dzienWarszawski(teraz);
}

/**
 * Czy na mecz o tym czasie startu wolno DZIŚ postawić Boostera.
 *
 * Dwie odmowy i obie są świadome:
 *
 *   BRAK_CZASU  - mecz nie ma godziny startu. Odmawiamy, zamiast zgadywać:
 *                 bez godziny nie wiadomo ani do której doby mecz należy,
 *                 ani czy już się zaczął. Turnieje wgrane z importu nie mają
 *                 czasów w ogóle - tam Booster po prostu nie działa i to
 *                 jest uczciwszy wynik niż mnożnik przyznany na ślepo.
 *
 *   INNY_DZIEN  - mecz wypada innego dnia niż dziś. Bez tego „niewykorzystany
 *                 Booster przepada z końcem dnia" nie znaczyłoby nic: gracz
 *                 stawiałby dziś na mecz za tydzień i żadna doba by go nie
 *                 zabrała.
 *
 * @returns {{ok: boolean, powod: string|null, dzien: string|null}}
 */
export function oknoBoostera({ startIsoUtc, teraz = new Date() }) {
  const dzienMeczu = dzienWarszawski(startIsoUtc);

  if (!dzienMeczu) {
    return { ok: false, powod: "BRAK_CZASU", dzien: null };
  }

  const dzis = dzisiajWarszawa(teraz);

  if (dzienMeczu !== dzis) {
    return { ok: false, powod: "INNY_DZIEN", dzien: dzienMeczu };
  }

  return { ok: true, powod: null, dzien: dzis };
}
