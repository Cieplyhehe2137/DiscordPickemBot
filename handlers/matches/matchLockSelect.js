const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");

const {
  isMatchLocked,
  isMatchStarted,
  formatStartLocal,
} = require("../../utils/matchLock");

const { logError } = require("../../utils/logger");
const hasAdminPerms = require("../../utils/canManageGuild");
const {
  replyAdminOnly,
} = require("../../utils/interactionGuards");

function getMode(match) {
  if (match.lock_override === null) {
    return "⚙️ AUTO";
  }

  if (Number(match.lock_override) === 1) {
    return "🔒 WYMUSZONY LOCK";
  }

  return "🔓 WYMUSZONY UNLOCK";
}

module.exports = async function matchLockSelect(interaction) {
  try {
    if (!hasAdminPerms(interaction)) {
      return replyAdminOnly(interaction);
    }

    const matchId = Number(interaction.values?.[0]);

    if (!matchId) {
      return interaction.reply({
        content: "❌ Nieprawidłowy mecz.",
        ephemeral: true,
      });
    }

    return withGuild(interaction, async ({ pool, guildId }) => {
      const [[match]] = await pool.query(
        `
          SELECT *
          FROM matches
          WHERE guild_id = ?
            AND id = ?
          LIMIT 1
          `,
        [guildId, matchId],
      );

      if (!match) {
        return interaction.update({
          content: "❌ Nie znaleziono meczu.",
          embeds: [],
          components: [],
        });
      }

      const locked = isMatchLocked(match);

      const started = isMatchStarted(match);

      const start = formatStartLocal(match.start_time_utc) || "brak";

      const embed = new EmbedBuilder()
        .setColor(locked ? 0xed4245 : 0x57f287)
        .setTitle(`🔐 ${match.team_a} vs ${match.team_b}`)
        .addFields(
          {
            name: "🎮 Mecz",
            value: `#${match.match_no || match.id}\n` + `BO${match.best_of}`,
            inline: true,
          },
          {
            name: "🕐 Start",
            value: start,
            inline: true,
          },
          {
            name: "⚙️ Tryb",
            value: getMode(match),
            inline: true,
          },
          {
            name: "🔐 Aktualny stan",
            value: locked ? "🔒 ZABLOKOWANY" : "🔓 OTWARTY",
            inline: true,
          },
          {
            name: "🏁 Start meczu",
            value: started ? "✅ Tak" : "❌ Nie",
            inline: true,
          },
        )
        .setDescription(
          start === "brak"
            ? "Wybierz sposób działania blokady.\n" +
              "⚠️ Ten mecz **nie ma godziny startu**, więc tryb AUTO nie ma " +
              "się na czym oprzeć — ustaw ją przyciskiem poniżej."
            : "Wybierz sposób działania blokady.",
        );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`match_lock_set:${match.id}:auto`)
          .setLabel("AUTO")
          .setEmoji("⚙️")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`match_lock_set:${match.id}:lock`)
          .setLabel("Zablokuj")
          .setEmoji("🔒")
          .setStyle(ButtonStyle.Danger),

        new ButtonBuilder()
          .setCustomId(`match_lock_set:${match.id}:unlock`)
          .setLabel("Odblokuj")
          .setEmoji("🔓")
          .setStyle(ButtonStyle.Success),
      );

      // Godzina startu stoi w osobnym rzędzie, bo to nie jest czwarty tryb
      // blokady, tylko dana, z której tryb AUTO liczy. Identyfikator niesie
      // numer meczu, bo uchwyt czyta go wprost z customId - panel blokady nie
      // zapisuje kontekstu admina.
      const rzadStartu = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`match_admin_start_open:${match.id}`)
          .setLabel(start === "brak" ? "Ustaw start" : "Zmień start")
          .setEmoji("🕐")
          .setStyle(ButtonStyle.Primary),
      );

      return interaction.update({
        content: "",
        embeds: [embed],
        components: [row, rzadStartu],
      });
    });
  } catch (err) {
    logError("matches", "matchLockSelect failed", {
      message: err.message,
      stack: err.stack,
    });
  }
};
