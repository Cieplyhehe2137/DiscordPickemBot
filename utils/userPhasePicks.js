// Typy DRUZYN jednego gracza w jednej fazie.
//
// Panel Pick'Em ma dwa osobne typowania: drużyny (kto pójdzie 3-0, kto
// awansuje, kto weźmie turniej) i mecze. Widok "Moje typy" pokazywał dotąd
// wyłącznie mecze, więc połowa tego, co gracz zapisał, nie miała gdzie się
// pokazać - a te typy decydują o większej części punktów.
//
// FAZA PRZYCISKU WYBIERA TABELE. Przycisk niesie `my_predictions:<faza>:...`,
// gdzie faza to ta sama wartość, co `matches.phase`. Dla SWISS_STAGE1 typy
// drużyn leżą w swiss_predictions ze stage='stage1', dla PLAYOFFS
// w playoffs_predictions i tak dalej. Dzięki temu gracz widzi typy tej fazy,
// którą właśnie ogląda, a nie wszystkiego naraz.
//
// NAZWY TABEL I KOLUMN POCHODZĄ WYŁĄCZNIE Z TEJ STAŁEJ, nigdy z żądania -
// dlatego wolno je wstawić w zapytanie.

const { parseTeamList } = require("./teamList");
const { POLA_ODCZYTU, czytajTypy, grupyTypow } = require("./doubleElimPicks");
const { getPhaseSlots } = require("./eventPickemConfig");

const PHASE_PICK_SOURCES = {
  SWISS_STAGE1: {
    table: "swiss_predictions",
    stage: "stage1",
    groups: [
      { column: "pick_3_0", label: "Drużyny 3-0" },
      { column: "pick_0_3", label: "Drużyny 0-3" },
      { column: "advancing", label: "Awansujące" },
    ],
  },

  SWISS_STAGE2: {
    table: "swiss_predictions",
    stage: "stage2",
    groups: [
      { column: "pick_3_0", label: "Drużyny 3-0" },
      { column: "pick_0_3", label: "Drużyny 0-3" },
      { column: "advancing", label: "Awansujące" },
    ],
  },

  SWISS_STAGE3: {
    table: "swiss_predictions",
    stage: "stage3",
    groups: [
      { column: "pick_3_0", label: "Drużyny 3-0" },
      { column: "pick_0_3", label: "Drużyny 0-3" },
      { column: "advancing", label: "Awansujące" },
    ],
  },

  PLAYIN: {
    table: "playin_predictions",
    groups: [{ column: "teams", label: "Awansujące" }],
  },

  PLAYOFFS: {
    table: "playoffs_predictions",
    groups: [
      { column: "semifinalists", label: "Półfinaliści" },
      { column: "finalists", label: "Finaliści" },
      { column: "winner", label: "Mistrz" },
      { column: "third_place_winner", label: "3. miejsce" },
    ],
  },

  DOUBLEELIM: {
    table: "doubleelim_predictions",

    // TA FAZA TRZYMA TYP POD KLUCZEM SLOTU (migracja 0018), nie w kolumnie
    // na slot. Grupy są więc wypisane kluczami, a odczyt idzie przez
    // utils/doubleElimPicks.js - dzięki temu widać też slot, którego ta
    // tablica nie zna. Podpisy i kolejność zostają takie, jak były.
    sloty: "doubleelim",
    groups: [
      { klucz: "upperFinalA", label: "Górna drabinka — A" },
      { klucz: "upperFinalB", label: "Górna drabinka — B" },
      { klucz: "lowerFinalA", label: "Dolna drabinka — A" },
      { klucz: "lowerFinalB", label: "Dolna drabinka — B" },
    ],
  },
};

/**
 * Grupy fazy, która trzyma typ pod kluczem slotu.
 *
 * Deklaracja turnieju jest dociągana TYLKO wtedy, gdy w wierszu stoi slot
 * spoza tablicy wyżej - czyli dziś nigdy. Inaczej każde otwarcie "Moich
 * typów" płaciłoby zapytaniem za podpis, którego nie ma komu użyć.
 */
async function grupyFazySlotow(pool, source, row, { guildId, eventId }) {
  const znane = source.groups.map((g) => ({ klucz: g.klucz, label: g.label }));

  const zadeklarowane = new Set(znane.map((g) => g.klucz));

  const obce = Object.keys(czytajTypy(row)).some((k) => !zadeklarowane.has(k));

  const sloty = obce
    ? await getPhaseSlots(pool, guildId, eventId, source.sloty)
    : null;

  // Ksztalt grupy zostaje `{ label, teams }` - taki sam, jak w pozostalych
  // fazach i taki, jaki opisuje naglowek. grupyTypow dodaje jeszcze `klucz`,
  // ktory tu nie ma zastosowania: embed sklada sie z podpisu i nazw.
  return grupyTypow(row, znane, sloty).map(({ label, teams }) => ({
    label,
    teams,
  }));
}

/**
 * Konfiguracja typów drużyn dla fazy, albo null gdy faza ich nie ma.
 */
function phasePickSource(phaseKey) {
  const key = String(phaseKey || "")
    .trim()
    .toUpperCase();

  return PHASE_PICK_SOURCES[key] || null;
}

/**
 * Typy drużyn gracza w podanej fazie.
 *
 * Oddaje `null`, gdy faza nie ma typowania drużyn albo gdy gracz nic w niej
 * nie zapisał - wywołujący ma wtedy po prostu nic nie dokładać do embeda.
 * Brak tabeli (starsza baza) też kończy się `null`, a nie wyjątkiem: widok
 * typów meczowych ma działać dalej.
 */
async function loadUserPhasePicks(pool, { guildId, eventId, userId, phaseKey }) {
  const source = phasePickSource(phaseKey);

  if (!source) return null;

  const columns = source.sloty ? null : source.groups.map((g) => g.column);

  const warunekEtapu = source.stage ? " AND stage = ?" : "";

  const parametry = [guildId, eventId, String(userId)];

  if (source.stage) parametry.push(source.stage);

  let rows;

  try {
    [rows] = await pool.query(
      `
      SELECT ${columns ? columns.map((c) => `\`${c}\``).join(", ") : POLA_ODCZYTU}
      FROM \`${source.table}\`
      WHERE guild_id = ?
        AND event_id = ?
        AND user_id = ?${warunekEtapu}
      LIMIT 1
      `,
      parametry,
    );
  } catch (err) {
    if (err?.code === "ER_NO_SUCH_TABLE") return null;

    throw err;
  }

  const row = rows?.[0];

  if (!row) return null;

  const groups = (
    source.sloty
      ? await grupyFazySlotow(pool, source, row, { guildId, eventId })
      : source.groups.map((g) => ({
          label: g.label,
          teams: parseTeamList(row[g.column]),
        }))
  ).filter((g) => g.teams.length > 0);

  if (!groups.length) return null;

  return { phaseKey, stage: source.stage || null, groups };
}

/**
 * Typy drużyn jako tekst do embeda.
 *
 * Każda grupa w jednej linii, bo lista awansujących potrafi mieć sześć
 * nazw i rozbita na punkty zjadłaby pół ekranu telefonu.
 */
function formatPhasePicks(picks) {
  if (!picks?.groups?.length) return "";

  return picks.groups
    .map((g) => `**${g.label}:** ${g.teams.join(", ")}`)
    .join("\n");
}

module.exports = {
  PHASE_PICK_SOURCES,
  phasePickSource,
  loadUserPhasePicks,
  formatPhasePicks,
};
