// Zapis typu FAZOWEGO do bazy - sam zapis, bez bramek.
//
// Typy fazowe to pięć osobnych tabel, ale kształt mają wspólny: lista nazw
// drużyn trzymana w kolumnie tekstowej, sklejona przecinkami. Wyjątkiem
// jest MVP, gdzie typem jest identyfikator kandydata.
//
// PO CO OSOBNO. Tak samo jak przy typach meczowych: ten sam zapis jest
// potrzebny graczowi (trasy publicPickem*) i administratorowi wpisującemu
// typ za gracza. Różnią się WYŁĄCZNIE bramkami - logowanie, członkostwo
// w serwerze, deadline fazy - a nie tym, co ląduje w bazie.
//
// NAZWY TABEL I KOLUMN POCHODZĄ WYŁĄCZNIE Z TEJ MAPY, nigdy z żądania.
// Nazwa fazy z adresu służy tylko do wyboru wpisu; wartości idą
// parametrami. Inaczej byłby to zapis budowany z tekstu użytkownika.
//
// CZEGO TU NIE MA: limitów (sprawdzTyp z utils/eventPickemConfig.js),
// kontroli rosteru (loadEventTeamNames) ani reguł drabinki playoffów -
// to wszystko stoi po stronie trasy, bo obowiązuje oba wejścia tak samo.

/**
 * Pięć faz: gdzie zapisać i która grupa trafia do której kolumny.
 *
 * `pojedyncze` wymienia grupy, które w bazie są JEDNĄ nazwą, a nie listą -
 * zwycięzca i trzecie miejsce. Reszta skleja się przecinkami.
 *
 * Swiss ma trzy etapy i jedną tabelę, więc odróżnia je kolumna `stage`
 * o wartości "stage1" / "stage2" / "stage3" (sprawdzone na produkcji:
 * dokładnie te trzy wartości, 1674 wiersze).
 */
import { pickStoreFor } from "./slotPicks.js";

export const FAZY_TYPOW = {
  stage1: {
    tabela: "swiss_predictions",
    stage: "stage1",
    tabelaWynikow: "swiss_results",
    kolumny: { x3_0: "pick_3_0", x0_3: "pick_0_3", advancing: "advancing" },
    kolumnaJson: "picks",
  },
  stage2: {
    tabela: "swiss_predictions",
    stage: "stage2",
    tabelaWynikow: "swiss_results",
    kolumny: { x3_0: "pick_3_0", x0_3: "pick_0_3", advancing: "advancing" },
    kolumnaJson: "picks",
  },
  stage3: {
    tabela: "swiss_predictions",
    stage: "stage3",
    tabelaWynikow: "swiss_results",
    kolumny: { x3_0: "pick_3_0", x0_3: "pick_0_3", advancing: "advancing" },
    kolumnaJson: "picks",
  },
  playin: {
    tabela: "playin_predictions",
    tabelaWynikow: "playin_results",
    kolumny: { teams: "teams" },
    kolumnaJson: "picks",
  },
  playoffs: {
    tabela: "playoffs_predictions",
    tabelaWynikow: "playoffs_results",
    kolumny: {
      semifinalists: "semifinalists",
      finalists: "finalists",
      winner: "winner",
      third: "third_place_winner",
    },
    pojedyncze: ["winner", "third"],
    kolumnaJson: "picks",
  },
  doubleelim: {
    tabela: "doubleelim_predictions",
    tabelaWynikow: "doubleelim_results",
    kolumny: {
      upperFinalA: "upper_final_a",
      lowerFinalA: "lower_final_a",
      upperFinalB: "upper_final_b",
      lowerFinalB: "lower_final_b",
    },

    // OBOWIAZUJACY ZAPIS TEJ FAZY (migracja 0018). Typ stoi pod kluczem
    // slotu, wiec format nie jest ograniczony do czterech kolumn wyzej.
    // Te cztery sa dalej wypelniane dla zgodnosci - dlaczego, mowi
    // naglowek utils/doubleElimPicks.js.
    kolumnaJson: "picks",
  },
};

/** Czy ta nazwa fazy jest nam znana (i bezpieczna do użycia w mapie). */
export function znanaFaza(faza) {
  return Object.prototype.hasOwnProperty.call(FAZY_TYPOW, faza);
}

/**
 * Reguły drabinki playoffów - hierarchia, której sprawdzTyp nie zna.
 *
 * sprawdzTyp pilnuje tylko LICZB w grupach. Tutaj chodzi o zależności:
 * zwycięzca musi być jednym z finalistów, finaliści muszą pochodzić
 * z półfinalistów, a trzecie miejsce to ktoś, kto odpadł w półfinale.
 *
 * Przeniesione co do znaku z trasy gracza razem z kodami błędów - front
 * rozpoznaje je po `code`.
 *
 * @returns {object|null} `{ error, code }` albo null, gdy wszystko gra.
 */
export function sprawdzDrabinke({ semifinalists, finalists, winner, third }) {
  if (!finalists.includes(winner)) {
    return {
      error: "Zwycięzca musi być jednym z finalistów.",
      code: "server.winnerFromFinalists",
    };
  }

  for (const finalist of finalists) {
    if (!semifinalists.includes(finalist)) {
      return {
        error: "Finaliści muszą pochodzić z półfinalistów.",
        code: "server.finalistsFromSemis",
      };
    }
  }

  if (third && [winner, ...finalists].includes(third)) {
    return {
      error: "Trzecie miejsce nie może być finalistą.",
      code: "server.thirdNotFinalist",
    };
  }

  if (third && !semifinalists.includes(third)) {
    return {
      error: "Trzecie miejsce musi pochodzić z półfinalistów.",
      code: "server.thirdFromSemis",
    };
  }

  return null;
}

/**
 * Zapisuje typ gracza na fazę.
 *
 * @param {object} args
 * @param {object} args.pool
 * @param {string} args.faza          klucz z FAZY_TYPOW
 * @param {string} args.guildId
 * @param {number} args.eventId
 * @param {string} args.userId        CZYJ to typ - nie kto go zapisuje
 * @param {string} args.username
 * @param {string} args.displayname
 * @param {object} args.wybory        { grupa: [nazwy drużyn] }
 */
export async function savePhasePrediction({
  pool,
  faza,
  guildId,
  eventId,
  userId,
  username,
  displayname,
  wybory,
}) {
  const opis = FAZY_TYPOW[faza];

  if (!opis) throw new Error(`savePhasePrediction: nieznana faza ${faza}`);

  // OPIS ZAPISU BIERZEMY DLA TEJ FAZY, nie jeden dla wszystkich. Z mapa
  // kolumn Double Elim odczyt poprzedniego `picks` Swissa oddawalby klucze
  // `upperFinalA` i spolke (puste, bo tych kolumn w tabeli nie ma), a scalenie
  // nizej wpisaloby je do JSON-a jako obce sloty.
  const { czytajTypy, wartosciZapisu } = pickStoreFor(faza);

  const pojedyncze = opis.pojedyncze || [];

  const grupy = Object.keys(opis.kolumny);

  // Grupa jednoelementowa idzie jako sama nazwa; reszta jako lista
  // sklejona ", " - dokładnie tak, jak zapisuje to trasa gracza.
  const wartosci = grupy.map((grupa) => {
    const lista = Array.isArray(wybory[grupa]) ? wybory[grupa] : [];

    if (pojedyncze.includes(grupa)) return lista[0] ?? null;

    return lista.join(", ");
  });

  const kolumny = grupy.map((g) => opis.kolumny[g]);

  // Faza moze miec kolumne JSON z typem pod kluczem slotu. Dla faz, ktore
  // jej nie maja, nizej nie zmienia sie nic.
  const kolumnaJson = opis.kolumnaJson || null;

  // TYP SLOTU, KTOREGO FORMULARZ NIE POKAZAL, MA PRZETRWAC.
  //
  // Panel buduje `wybory` z `opis.kolumny`, czyli z czterech starych
  // kluczow. Gdyby zapis bral tylko je, poprawka jednego typu przez
  // administratora ZASTEPOWALA calego `picks` i kasowala slot, o ktory
  // formularz nie pytal - cicho, bo w kolumnach i tak go nie bylo.
  let doJsona = wybory;

  if (kolumnaJson) {
    const [[poprzedni]] = await pool.query(
      `
      SELECT \`${kolumnaJson}\`
      FROM \`${opis.tabela}\`
      WHERE guild_id = ?
        AND event_id = ?
        AND user_id = ?
        ${opis.stage ? "AND stage = ?" : ""}
      LIMIT 1
      `,
      [guildId, eventId, userId, ...(opis.stage ? [opis.stage] : [])],
    );

    doJsona = { ...czytajTypy(poprzedni || {}), ...wybory };
  }

  const jsonTypow = kolumnaJson ? wartosciZapisu(doJsona).picks : null;

  const zeStage = Boolean(opis.stage);

  const naglowek = [
    "guild_id",
    "event_id",
    "user_id",
    "username",
    "displayname",
    ...(zeStage ? ["stage"] : []),
    ...(kolumnaJson ? [kolumnaJson] : []),
    ...kolumny,
    "active",
    "submitted_at",
  ];

  const znaki = [
    ...Array(
      5 + (zeStage ? 1 : 0) + (kolumnaJson ? 1 : 0) + kolumny.length,
    ).fill("?"),
    "1",
    "CURRENT_TIMESTAMP",
  ];

  const aktualizacja = [
    "event_id = VALUES(event_id)",
    "username = VALUES(username)",
    "displayname = VALUES(displayname)",
    ...(kolumnaJson ? [`${kolumnaJson} = VALUES(${kolumnaJson})`] : []),
    ...kolumny.map((k) => `${k} = VALUES(${k})`),
    "active = 1",
    "submitted_at = CURRENT_TIMESTAMP",
  ];

  await pool.query(
    `
    INSERT INTO \`${opis.tabela}\` (${naglowek.join(", ")})
    VALUES (${znaki.join(", ")})
    ON DUPLICATE KEY UPDATE ${aktualizacja.join(", ")}
    `,
    [
      guildId,
      eventId,
      userId,
      username,
      displayname,
      ...(zeStage ? [opis.stage] : []),
      ...(kolumnaJson ? [jsonTypow] : []),
      ...wartosci,
    ],
  );
}

/**
 * Zapisuje głos MVP.
 *
 * Osobno od reszty, bo mvp_predictions nie trzyma listy drużyn, tylko
 * identyfikator kandydata - i nie ma kolumn `displayname`, `active`
 * ani `submitted_at`.
 */
export async function saveMvpPrediction({
  pool,
  guildId,
  eventId,
  userId,
  username,
  candidateId,
}) {
  await pool.query(
    `
    INSERT INTO mvp_predictions (
      guild_id,
      event_id,
      user_id,
      username,
      candidate_id
    )
    VALUES (?, ?, ?, ?, ?)

    ON DUPLICATE KEY UPDATE
      event_id = VALUES(event_id),
      username = VALUES(username),
      candidate_id = VALUES(candidate_id),
      updated_at = CURRENT_TIMESTAMP
    `,
    [guildId, eventId, userId, username, candidateId],
  );
}
