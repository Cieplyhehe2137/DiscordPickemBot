// Zapis oficjalnych wynikow faz: Play-In, Playoffs, Double Elim.
//
// USTERKA, KTORA TO ZAMYKA. Trzy handlery panelu na Discordzie zapisywaly
// wynik tak:
//
//   UPDATE  ... SET active = 0 WHERE guild_id = ? AND event_id = ?
//   INSERT  ... (guild_id, event_id, ..., active) VALUES (?, ?, ..., 1)
//
// Dezaktywacja ZOSTAWIA stary wiersz - zmienia mu tylko active. Kolejny
// INSERT wstawial wiec DRUGI wiersz tej samej pary (guild_id, event_id),
// czyli trafial w klucz unikalny. Poprawienie raz wpisanego wyniku
// z Discorda bylo nieosiagalne i wracalo jako "Blad zapisu wynikow".
//
// Dowod z produkcji (2026-12-18, tylko odczyt): ZERO wierszy z active = 0
// w kazdej z czterech tabel wynikow, mimo ze ten kod pisal te zerowke od
// poczatku. INSERT po niej nigdy nie przeszedl.
//
// DLACZEGO TO SIE POWTORZYLO. Ten sam blad poprawiono juz raz po stronie
// API - osobno w playoffach (zgloszony na PGL Major Singapore 2026) i
// osobno w double elim. Za kazdym razem SQL siedzial w dwoch plikach, wiec
// poprawka jednego nie docierala do drugiego. Dlatego zapis stoi teraz
// w repozytoriach, a ostatni test w tym pliku pilnuje, zeby obie sciezki
// nie rozjechaly sie ponownie.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { savePlayinResults } = require("../utils/playinRepository");
const { savePlayoffsResults } = require("../utils/playoffsRepository");
const { saveDoubleElimResults } = require("../utils/doubleelimRepository");

const KORZEN = path.join(__dirname, "..");

// Prawdziwy ksztalt identyfikatora Discorda. Krotkie "1" mijalo sie z celem:
// SQL ma w sobie literal 1 (kolumna active), wiec test "guild_id nie jest
// wkompilowany w tresc" wypadal falszywie.
const GILDIA = "1221762685595553834";

/** Pula, ktora nic nie robi, tylko zapamietuje, o co ja pytano. */
function pulaNaSucho() {
  const zapytania = [];

  return {
    zapytania,
    query: async (sql, params) => {
      zapytania.push({ sql, params });
      return [{ affectedRows: 1 }, []];
    },
  };
}

function czytaj(wzgledna) {
  return fs
    .readFileSync(path.join(KORZEN, wzgledna), "utf8")
    .replace(/\r\n/g, "\n");
}

/** Tresc bez komentarzy - naglowki cytuja ZLA wersje zapisu. */
function bezKomentarzy(kod) {
  return kod
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

// `kolumnaJson` znaczy: pierwszy parametr po guild_id / event_id to kolumna
// `picks` z wynikiem pod kluczem slotu. Nie jest lista nazw i nie podlega
// regule "pusta lista idzie NULL-em" - sprawdzana jest osobno. Mial ja tylko
// Double Elim (migracja 0018), od 0019 maja wszystkie trzy.
const ZAPISY = [
  {
    nazwa: "Play-In",
    fn: savePlayinResults,
    tabela: "playin_results",
    dane: { guildId: GILDIA, eventId: 2, teams: ["A", "B"] },
    puste: { guildId: GILDIA, eventId: 2, teams: [] },
    handler: "handlers/playin/submitPlayinResultsDropdown.js",
    repozytorium: "utils/playinRepository.js",
    kolumnaJson: true,
  },
  {
    nazwa: "Playoffs",
    fn: savePlayoffsResults,
    tabela: "playoffs_results",
    dane: {
      guildId: GILDIA,
      eventId: 2,
      semifinalists: ["A", "B"],
      finalists: ["A"],
      winner: "A",
      third: "B",
    },
    puste: {
      guildId: GILDIA,
      eventId: 2,
      semifinalists: [],
      finalists: [],
      winner: "",
      third: undefined,
    },
    handler: "handlers/playoffs/submitPlayoffsResultsDropdown.js",
    repozytorium: "utils/playoffsRepository.js",
    kolumnaJson: true,
  },
  {
    nazwa: "Double Elim",
    fn: saveDoubleElimResults,
    tabela: "doubleelim_results",
    dane: {
      guildId: GILDIA,
      eventId: 2,
      upperFinalA: ["A"],
      lowerFinalA: ["B"],
      upperFinalB: ["C"],
      lowerFinalB: ["D"],
    },
    puste: {
      guildId: GILDIA,
      eventId: 2,
      upperFinalA: [],
      lowerFinalA: [],
      upperFinalB: [],
      lowerFinalB: [],
    },
    handler: "handlers/doubleelim/submitDoubleElimResultsDropdown.js",
    repozytorium: "utils/doubleelimRepository.js",
    kolumnaJson: true,
  },
];

// --- jak wyglada samo zapytanie -------------------------------------------

for (const z of ZAPISY) {
  test(`${z.nazwa}: zapis to JEDNO zapytanie, ktore nadpisuje w miejscu`, async () => {
    const pula = pulaNaSucho();
    await z.fn(pula, z.dane);

    assert.equal(
      pula.zapytania.length,
      1,
      "zapis rozbity na wiecej zapytan - wraca problem, ktory wymagal transakcji",
    );

    const sql = pula.zapytania[0].sql;
    assert.match(sql, new RegExp(`INSERT INTO ${z.tabela}`));
    assert.match(sql, /ON DUPLICATE KEY UPDATE/);
  });

  test(`${z.nazwa}: zapis NIE dezaktywuje starego wiersza`, async () => {
    // To jest cala usterka. Stary wiersz zostawal, a INSERT wchodzil
    // w klucz unikalny (guild_id, event_id).
    const pula = pulaNaSucho();
    await z.fn(pula, z.dane);

    for (const { sql } of pula.zapytania) {
      assert.equal(
        /SET\s+active\s*=\s*0/i.test(sql),
        false,
        "wrocil wzorzec 'dezaktywuj stary, wstaw nowy'",
      );
      assert.equal(/^\s*UPDATE/i.test(sql), false, "zapis zaczyna od UPDATE");
      assert.equal(/DELETE/i.test(sql), false, "zapis kasuje wiersz");
    }
  });

  test(`${z.nazwa}: drugi zapis tej samej pary wyglada tak samo`, async () => {
    // Nadpisanie nie jest przypadkiem brzegowym, tylko normalna praca:
    // panel playoffow jest zrobiony do wpisywania wyniku etapami.
    const pula = pulaNaSucho();
    await z.fn(pula, z.dane);
    await z.fn(pula, z.dane);

    assert.equal(pula.zapytania.length, 2);
    assert.equal(
      pula.zapytania[0].sql,
      pula.zapytania[1].sql,
      "drugi zapis idzie inna sciezka niz pierwszy",
    );
  });

  test(`${z.nazwa}: pusta lista zapisuje sie jako NULL, nie jako pusty napis`, async () => {
    // W bazie lezaly dotad obie postaci naraz, zaleznie od tego, ktora
    // sciezka zapisywala: bot wstawial "", API NULL-a. Ma znaczenie, bo
    // handlers/matches/calculateScores.js porownuje correct_winner WPROST,
    // a nie przez splitCsvList.
    const pula = pulaNaSucho();
    await z.fn(pula, z.puste);

    const wszystkie = pula.zapytania[0].params.slice(2);

    if (z.kolumnaJson) {
      // Kolumna JSON ma byc poprawnym JSON-em i miec komplet kluczy, takze
      // gdy wszystkie listy sa puste - inaczej odczyt spadlby na kolumny
      // tekstowe i pusty typ czytalby sie jak brak zapisu.
      const dane = JSON.parse(wszystkie[0]);

      const klucze = Object.keys(dane);

      assert.ok(klucze.length, "kolumna JSON bez ani jednego klucza slotu");
      assert.deepEqual(
        Object.values(dane),
        klucze.map(() => []),
        "pusty wynik nie zapisal sie jako komplet pustych list",
      );
    }

    const listy = z.kolumnaJson ? wszystkie.slice(1) : wszystkie;

    for (const wartosc of listy) {
      assert.notEqual(wartosc, "", "pusta lista poszla jako pusty napis");
      assert.equal(wartosc, null);
    }
  });

  test(`${z.nazwa}: KAZDA zapisywana kolumna jest tez nadpisywana`, async () => {
    // Kolumna wymieniona w INSERT, ale pominieta w ON DUPLICATE KEY UPDATE,
    // zapisuje sie TYLKO za pierwszym razem. Druga poprawka wyniku zostawia
    // w niej stara wartosc - bez bledu, bez sladu. Tak wlasnie dalo sie
    // dolozyc `picks` do wstawienia i zapomniec o nadpisaniu.
    const pula = pulaNaSucho();
    await z.fn(pula, z.dane);

    const { sql } = pula.zapytania[0];

    const wstawiane = sql
      .slice(sql.indexOf("(") + 1, sql.indexOf(")"))
      .split(",")
      .map((k) => k.trim().replace(/`/g, ""))
      .filter(Boolean);

    const klauzula = sql.slice(
      sql.indexOf("ON DUPLICATE KEY UPDATE") + "ON DUPLICATE KEY UPDATE".length,
    );

    // guild_id i event_id to klucz - ich sie nie nadpisuje.
    const klucz = ["guild_id", "event_id", "user_id", "stage"];

    for (const kolumna of wstawiane) {
      if (klucz.includes(kolumna)) continue;

      assert.match(
        klauzula,
        new RegExp(`\\b${kolumna}\\s*=`),
        `${kolumna} zapisuje sie, ale nie nadpisuje - druga poprawka ja pominie`,
      );
    }
  });

  test(`${z.nazwa}: guild_id i event_id ida jako parametry, nie w tresci SQL`, async () => {
    const pula = pulaNaSucho();
    await z.fn(pula, z.dane);

    const { sql, params } = pula.zapytania[0];
    assert.equal(params[0], z.dane.guildId);
    assert.equal(params[1], z.dane.eventId);
    assert.equal(
      sql.includes(String(z.dane.guildId)),
      false,
      "guild_id wkompilowany w SQL",
    );
  });
}

test("Double Elim odswieza created_at przy nadpisaniu", async () => {
  // created_at opisuje chwile wpisania OBOWIAZUJACEGO wyniku, a nie moment
  // pierwszego otwarcia formularza - inaczej poprawiony wynik nosilby date
  // wersji, ktorej juz nie ma.
  const pula = pulaNaSucho();
  await saveDoubleElimResults(pula, ZAPISY[2].dane);

  const sql = pula.zapytania[0].sql;
  const poDuplikacie = sql.slice(sql.indexOf("ON DUPLICATE KEY UPDATE"));
  assert.match(poDuplikacie, /created_at = NOW\(\)/);
});

test("Playoffs: brak zwyciezcy i 3. miejsca to NULL, nie pusty napis", async () => {
  const pula = pulaNaSucho();
  await savePlayoffsResults(pula, {
    guildId: GILDIA,
    eventId: 2,
    semifinalists: ["A"],
    finalists: ["A"],
    winner: "",
    third: undefined,
  });

  // Po kolumnie z SQL-a, nie po numerze parametru: od migracji 0019 przed
  // kolumnami `correct_*` stoi jeszcze `picks`, a numer przesunalby sie
  // przy kazdej nastepnej kolumnie tak samo cicho.
  const { sql, params } = pula.zapytania[0];

  const kolumny = sql
    .slice(sql.indexOf("(") + 1, sql.indexOf(")"))
    .split(",")
    .map((k) => k.trim().replace(/`/g, ""))
    .filter(Boolean);

  const wartosc = (kolumna) => {
    const i = kolumny.indexOf(kolumna);

    assert.notEqual(i, -1, `INSERT nie zapisuje kolumny ${kolumna}`);

    return params[i];
  };

  assert.equal(wartosc("correct_winner"), null, "zwyciezca poszedl jako pusty napis");
  assert.equal(wartosc("correct_third_place_winner"), null, "3. miejsce poszlo jako pusty napis");
});

// --- czy handlery faktycznie z tego korzystaja ----------------------------

for (const z of ZAPISY) {
  test(`${z.nazwa}: handler bota wola repozytorium, a nie wlasny SQL`, () => {
    const kod = bezKomentarzy(czytaj(z.handler));

    const modul = z.repozytorium.replace(/\.js$/, "");
    assert.ok(
      kod.includes(`require("../../${modul}")`),
      "handler nie importuje repozytorium",
    );

    assert.equal(
      new RegExp(`INSERT INTO\\s+${z.tabela}`, "i").test(kod),
      false,
      "handler nadal ma wlasny INSERT",
    );
    assert.equal(
      new RegExp(`UPDATE\\s+${z.tabela}`, "i").test(kod),
      false,
      "handler nadal ma wlasny UPDATE",
    );
  });
}

test("zaden handler wynikow faz nie zostal z transakcja po dwoch zapytaniach", () => {
  // Transakcja byla potrzebna WLASNIE dla pary UPDATE + INSERT. Jedno
  // ON DUPLICATE KEY UPDATE jest niepodzielne samo z siebie, wiec jej
  // pozostawienie znaczyloby, ze stary zapis gdzies wrocil.
  for (const z of ZAPISY) {
    const kod = bezKomentarzy(czytaj(z.handler));

    assert.equal(
      /runInTransaction/.test(kod),
      false,
      `${z.handler} nadal opakowuje zapis w transakcje`,
    );
  }
});

// --- strazniki rozjazdu ---------------------------------------------------

test("NIGDZIE w kodzie nie ma juz wzorca 'dezaktywuj stary, wstaw nowy'", () => {
  // Szeroka siec: gdyby ktos odtworzyl ten wzorzec w handlerze, trasie albo
  // skrypcie, znajdzie sie tutaj, a nie na produkcji.
  //
  // Szukamy WYLACZNIE w tabelach wynikow. Kolumna `active` jest w tym
  // projekcie uzywana takze zupelnie legalnie - active_panels zamyka
  // otwarte panele na Discordzie (confirmEndPickem, closeExpiredPanels,
  // pickemPanelPublisher) i tam dezaktywacja jest calym celem zapytania,
  // a nie polowa zepsutego zapisu.
  const katalogi = ["handlers", "utils", "server/routes", "scripts"];
  const znalezione = [];

  const obejdz = (katalog) => {
    const pelny = path.join(KORZEN, katalog);
    if (!fs.existsSync(pelny)) return;

    for (const wpis of fs.readdirSync(pelny, { withFileTypes: true })) {
      const sciezka = path.join(katalog, wpis.name).replace(/\\/g, "/");
      if (wpis.isDirectory()) {
        obejdz(sciezka);
        continue;
      }
      if (!wpis.name.endsWith(".js")) continue;

      const kod = bezKomentarzy(czytaj(sciezka));

      // Kazdy UPDATE na tabeli *_results i to, co po nim nastepuje.
      for (const m of kod.matchAll(/UPDATE\s+`?(\w*_results)`?([\s\S]{0,160})/gi)) {
        if (/SET\s+active\s*=\s*0/i.test(m[2])) {
          znalezione.push(`${sciezka} (${m[1]})`);
        }
      }
    }
  };

  for (const k of katalogi) obejdz(k);

  assert.deepEqual(znalezione, [], `wzorzec wrocil w: ${znalezione.join(", ")}`);
});

test("bot i API nadpisuja DOKLADNIE te same kolumny", () => {
  // TEN TEST ISTNIEJE, ZEBY HISTORIA SIE NIE POWTORZYLA. Zapis wynikow
  // playoffow i double elim zyje w dwoch miejscach: w repozytorium (bot)
  // i w server/routes/phaseResults.js (strona). Poprzednim razem poprawiono
  // tylko jedno z nich - dwa razy z rzedu, bo nikt nie mial jak zauwazyc,
  // ze drugie zostalo. Jesli ktos doda kolumne po jednej stronie, ten test
  // upomni sie o druga.
  const trasa = czytaj("server/routes/phaseResults.js");

  const kolumnyPoDuplikacie = (kod, tabela) => {
    const od = kod.search(new RegExp(`INSERT INTO\\s+${tabela}`, "i"));
    if (od === -1) return null;

    const odDuplikatu = kod.indexOf("ON DUPLICATE KEY UPDATE", od);
    if (odDuplikatu === -1) return null;

    // Do konca szablonu SQL - backtick zamyka literal.
    const koniec = kod.indexOf("`", odDuplikatu);
    const blok = kod.slice(odDuplikatu, koniec === -1 ? undefined : koniec);

    return [...blok.matchAll(/^\s*([a-z_]+)\s*=/gm)]
      .map((m) => m[1])
      .filter((n) => n !== "active")
      .sort();
  };

  for (const z of ZAPISY) {
    const wRepo = kolumnyPoDuplikacie(czytaj(z.repozytorium), z.tabela);
    const wTrasie = kolumnyPoDuplikacie(trasa, z.tabela);

    assert.ok(wRepo && wRepo.length, `${z.nazwa}: repozytorium bez ON DUPLICATE`);

    // Play-In po stronie API nadal uzywa UPDATE-a i INSERT-a warunkowego -
    // to jest poprawne przy tym kluczu, wiec nie ma tam bloku do porownania.
    if (!wTrasie) continue;

    assert.deepEqual(
      wRepo,
      wTrasie,
      `${z.nazwa}: bot nadpisuje ${wRepo.join(", ")}, a API ${wTrasie.join(", ")}`,
    );
  }
});

test("schema.sql opisuje klucz playin_results po migracji 0015", () => {
  // Zrzut schematu to dokumentacja, z ktorej czyta sie, co wolno zapisac.
  // Gdyby zostal przy starym kluczu, nastepna osoba projektowalaby zapis
  // pod ograniczenie, ktorego juz nie ma.
  const schema = czytaj("schema.sql");
  const blok = schema.slice(schema.indexOf("CREATE TABLE `playin_results`"));
  const doKonca = blok.slice(0, blok.indexOf(";"));

  assert.match(doKonca, /UNIQUE KEY `uniq_playin_results_event` \(`guild_id`,`event_id`\)/);
  assert.equal(
    /uniq_guild_result/.test(doKonca),
    false,
    "zostal stary klucz z jednym guild_id",
  );
});
