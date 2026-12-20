// db.js
const mysql = require("mysql2/promise");
const guildRegistry = require("./utils/guildRegistry");

const pools = new Map();

function getGuildConfig(guildId) {
  if (!guildId) {
    throw new Error("getGuildConfig called without guildId");
  }

  if (typeof guildRegistry.getGuildConfig === "function") {
    return guildRegistry.getGuildConfig(guildId);
  }

  if (typeof guildRegistry.getAllGuildConfigs === "function") {
    const all = guildRegistry.getAllGuildConfigs() || {};
    return all[guildId];
  }

  if (typeof guildRegistry.getAllGuildConfig === "function") {
    const all = guildRegistry.getAllGuildConfig() || {};
    return all[guildId];
  }

  throw new Error(
    "guildRegistry does not expose getGuildConfig / getAllGuildConfigs / getAllGuildConfig",
  );
}

function getPoolForGuild(guildId) {
  if (!guildId) {
    throw new Error("db.getPoolForGuild called without guildId");
  }

  if (!pools.has(guildId)) {
    const cfg = getGuildConfig(guildId);

    if (!cfg) {
      throw new Error(`No guild config found for guildId=${guildId}`);
    }

    const host = cfg.DB_HOST || cfg.db_host || cfg.host;
    const user = cfg.DB_USER || cfg.db_user || cfg.user;
    const password =
      cfg.DB_PASS || cfg.DB_PASSWORD || cfg.db_pass || cfg.password;
    const database = cfg.DB_NAME || cfg.db_name || cfg.database;
    const port = Number(cfg.DB_PORT || cfg.db_port || 3306);

    if (!host || !user || !database) {
      throw new Error(
        `Incomplete DB config for guildId=${guildId} (host/user/database missing)`,
      );
    }

    pools.set(
      guildId,
      mysql.createPool({
        host,
        port,
        user,
        password,
        database,
        waitForConnections: true,
        connectionLimit: 10,
        namedPlaceholders: true,

        // STREFA KOLUMN CZASOWYCH. Musi byc "Z", tak jak w server/db.js.
        //
        // CO ROBI TEN PARAMETR. Kolumny DATETIME to gole cyfry bez strefy -
        // baza nie przechowuje przy nich zadnej informacji o tym, co znacza.
        // Znaczenie nadaje im dopiero mysql2, i robi to w OBIE strony:
        //
        //   odczyt - zamienia cyfry na obiekt Date, zakladajac te strefe,
        //   zapis  - zamienia obiekt Date na cyfry, uzywajac tej strefy.
        //
        // Bez tego parametru mysql2 bierze strefe MASZYNY, na ktorej stoi
        // proces. Ta sama kolumna znaczyla wiec co innego dla bota i co
        // innego dla API, ktore od dawna ustawia "Z".
        //
        // CZEGO TO DOTYKA. W tym repozytorium `matches.start_time_utc`
        // trzyma UTC - mowi o tym nazwa i naglowek server/lib/startTime.js.
        // Przy strefie maszyny innej niz UTC rozjezdzaly sie cztery rzeczy:
        //
        //   1. utils/matchLock.js - zamykanie typowania meczu,
        //   2. handlers/matches/deadlineReminder.js - przypomnienia,
        //   3. handlers/admin/autoStartCancelOpen.js - podglad autostartu,
        //   4. handlers/matches/matchAdminStartSubmit.js - ZAPIS godziny
        //      startu, bo jako jedyne miejsce w bocie wiaze obiekt Date
        //      zamiast sformatowanego napisu. Drugie wejscie do tej samej
        //      kolumny (handlers/matches/submitSetMatchTime.js) formatuje
        //      napis jawnie, wiec te dwie sciezki zapisywaly rozne cyfry
        //      dla tej samej chwili.
        //
        // Host produkcyjny bazy stoi w UTC (@@system_time_zone = UTC,
        // zmierzone 2026-12-20), ale host APLIKACJI to inna maszyna i jej
        // strefy nie da sie sprawdzic ani z bazy, ani przez API - nic, co
        // bot utrwala, nie niesie jego zegara. Ten parametr sprawia, ze
        // odpowiedz przestaje miec znaczenie.
        timezone: "Z",
      }),
    );
  }

  return pools.get(guildId);
}

// Zamyka wszystkie pule otwarte w tym procesie. Wołane tylko przy zamykaniu
// bota - pool.end() czeka na zapytania w locie i wysyła MySQL-owi COM_QUIT,
// zamiast zostawiać mu połączenia do wygaszenia po timeoucie.
async function closeAllPools() {
  const otwarte = [...pools.values()];

  // Czyścimy mapę od razu, żeby nic nie zdążyło sięgnąć po pulę, która
  // właśnie się zamyka.
  pools.clear();

  const wyniki = await Promise.allSettled(otwarte.map((pool) => pool.end()));
  const nieudane = wyniki.filter((w) => w.status === "rejected");

  if (nieudane.length) {
    throw new Error(
      `Nie udało się zamknąć ${nieudane.length} z ${otwarte.length} pul: ${nieudane[0].reason?.message || nieudane[0].reason}`,
    );
  }

  return otwarte.length;
}

module.exports = {
  getPoolForGuild,
  closeAllPools,
};
