// Przycisk "⚡ Postaw Boostera" w panelu typowania meczu na Discordzie.
//
// Ten sam zasob co POST /api/public/matches/:matchId/booster - i ten sam
// zapis, bo oba wolaja server/lib/boosterStore.js. Rozni je WYLACZNIE to,
// czym jest "zalogowany gracz" i jak odmawia sie na ekranie.
//
// BRAMKI. Mirrorujemy dokladnie te, ktorych pilnuje zapis typu gracza na
// Discordzie (matchUserExactSubmit.js): mecz istnieje, nie ma oficjalnego
// wyniku i nie jest zablokowany. Plus dwie wlasne Boostera: mecz musi miec
// godzine startu i wypadac dzis.
//
// CZEGO TU NIE MA, A JEST W TRASIE WEBOWEJ: sprawdzenia deadline'u fazy.
// Nie jest to przeoczenie - zapis typu na Discordzie tez go nie sprawdza,
// wiec dodanie go TYLKO Boosterowi zrobiloby z niego jedyna rzecz
// w panelu, ktorej deadline dotyczy. Ta asymetria miedzy botem a strona
// istnieje od dawna i jest decyzja na osobna zmiane, nie na te.
//
// DLACZEGO `await import(...)`. boosterStore i boosterDay sa modulami ESM
// w server/lib - bot jest CJS. Ten sam most co w utils/rankMovement.js,
// ktory siega po server/lib/leaderboardDays.js. Alternatywa byloby drugie
// zapytanie INSERT po stronie bota, czyli druga definicja tego, kiedy
// Booster wchodzi.

const { logError } = require("../../utils/logger");
const { withGuild } = require("../../utils/guildContext");
const userState = require("../../utils/matchUserState");
const { getMatchById, hasOfficialResult } = require("../../utils/matchesStore");
const { isMatchLocked } = require("../../utils/matchLock");

module.exports = async function matchBoosterActivate(interaction) {
  try {
    const ctx = userState.get(interaction.guildId, interaction.user.id);

    if (!ctx?.matchId) {
      return interaction.reply({
        content: "❌ Brak kontekstu meczu. Wybierz mecz jeszcze raz.",
        ephemeral: true,
      });
    }

    await withGuild(interaction, async ({ pool, guildId }) => {
      const match = await getMatchById(pool, guildId, ctx.matchId);

      if (!match) {
        userState.clear(guildId, interaction.user.id);

        return interaction.reply({
          content: "❌ Mecz nie istnieje.",
          ephemeral: true,
        });
      }

      // isMatchLocked(), a nie samo match.is_locked - to drugie pomija
      // start_time_utc i lock_override.
      if (isMatchLocked(match)) {
        return interaction.reply({
          content:
            "🔒 Mecz już się rozpoczął — Boostera trzeba postawić wcześniej.",
          ephemeral: true,
        });
      }

      if (await hasOfficialResult(pool, guildId, match.event_id, match.id)) {
        return interaction.reply({
          content: "✅ Mecz ma już oficjalny wynik — za późno na Boostera.",
          ephemeral: true,
        });
      }

      const { oknoBoostera } = await import("../../server/lib/boosterDay.js");
      const { aktywujBooster, startMeczuIso } = await import(
        "../../server/lib/boosterStore.js"
      );

      // Czas startu NAPISEM z bazy, a nie match.start_time_utc. Pula bota
      // nie ustawia `timezone`, wiec Date z zapytania opisuje inna chwile
      // niz ten sam wiersz czytany przez API - patrz naglowek
      // startMeczuIso w server/lib/boosterStore.js.
      const startIsoUtc = await startMeczuIso({
        pool,
        guildId,
        matchId: match.id,
      });

      const okno = oknoBoostera({ startIsoUtc });

      if (!okno.ok) {
        return interaction.reply({
          content:
            okno.powod === "BRAK_CZASU"
              ? "⏰ Ten mecz nie ma ustawionej godziny startu, więc nie da się na niego postawić Boostera."
              : "📅 Boostera można postawić tylko na mecz z dzisiejszego dnia.",
          ephemeral: true,
        });
      }

      const zapis = await aktywujBooster({
        pool,
        guildId,
        eventId: match.event_id,
        userId: interaction.user.id,
        matchId: match.id,
        dzien: okno.dzien,
      });

      if (!zapis.ok) {
        return interaction.reply({
          content:
            zapis.powod === "JUZ_TEN_MECZ"
              ? "⚡ Ten mecz już ma Twojego Boostera."
              : "⚡ Dzisiejszy Booster jest już wykorzystany — nie można go przenieść.",
          ephemeral: true,
        });
      }

      return interaction.reply({
        content:
          `⚡ Booster postawiony na **${match.team_a} vs ${match.team_b}**.\n` +
          `Trafisz zwycięzcę — punkty za ten mecz liczą się podwójnie. ` +
          `Nie trafisz — naliczą się normalnie.`,
        ephemeral: true,
      });
    });
  } catch (err) {
    logError("MATCH BOOSTER ACTIVATE ERROR:", err);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "❌ Błąd przy stawianiu Boostera.",
        ephemeral: true,
      });
    }
  }
};
