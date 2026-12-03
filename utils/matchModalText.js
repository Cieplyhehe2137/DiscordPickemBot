// Napisy modali dokladnego wyniku - zlozone tak, zeby nie dalo sie przekroczyc
// limitu Discorda, bez wzgledu na to, jak dluga jest nazwa druzyny.
//
// Trzy miejsca budowaly te same napisy przez wstawienie nazw w szablon
// (handlers/matches/matchUserExactOpen, matchAdminExactOpen,
// matchAdminExactSubmit) i przy parze dluzszej niz 25 znakow modal nie
// otwieral sie wcale.

const { getMapLabel } = require("./mapLabels");
const { LIMITS, truncate, truncatePair } = require("./discordLimits");

const BO1_PREFIX = "Dokładny wynik: ";
const VERSUS = " vs ";
const MAP_PREFIX = "Dokładny wynik — ";
const OFFICIAL_PREFIX = "Oficjalny dokładny wynik";

const SCORE_SUFFIX = " — wynik";

// Tytul modala gracza. W BO1 nosi obie nazwy, w BO3/BO5 sam numer mapy -
// bo to on mowi, ktory wynik sie wpisuje. Przedtem stala tu etykieta
// "Pick <druzyna>" / "Decider", ktora w 42% przypadkow wskazywala nie te
// druzyne co trzeba (patrz utils/mapLabels.js).
function playerPickTitle({ maxMaps, mapNo, teamA, teamB }) {
  if (Number(maxMaps) === 1) {
    const budget = LIMITS.MODAL_TITLE - BO1_PREFIX.length - VERSUS.length;

    const [a, b] = truncatePair(teamA, teamB, budget);

    if (!a && !b) return BO1_PREFIX.replace(/:\s*$/, "");

    return `${BO1_PREFIX}${a}${VERSUS}${b}`;
  }

  const label = getMapLabel(mapNo);

  return truncate(`${MAP_PREFIX}${label}`, LIMITS.MODAL_TITLE);
}

// Tytul modala administratora. Bez nazw druzyn - sa na etykietach pol.
function officialResultTitle({ maxMaps, mapNo }) {
  if (Number(maxMaps) === 1) return OFFICIAL_PREFIX;

  return truncate(
    `${OFFICIAL_PREFIX} — ${getMapLabel(mapNo)}`,
    LIMITS.MODAL_TITLE,
  );
}

// Etykieta pola z wynikiem jednej druzyny. Przyrostek bywa dluzszy
// (np. " — wynik (np. 13)"), wiec budzet na nazwe liczy sie od niego.
function scoreFieldLabel(name, suffix = SCORE_SUFFIX) {
  const tail = String(suffix ?? "");

  const head = truncate(name, LIMITS.FIELD_LABEL - tail.length);

  return head ? `${head}${tail}` : "Wynik";
}

module.exports = {
  SCORE_SUFFIX,
  playerPickTitle,
  officialResultTitle,
  scoreFieldLabel,
};
