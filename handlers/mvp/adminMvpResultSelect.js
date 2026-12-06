const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");
const {
  candidateBelongsToEvent,
  resolveMvpResultEventId,
} = require("../../utils/mvpRepository");

// Rzucane, gdy wybrany kandydat nie nalezy do rozliczanego turnieju.
// Osobna klasa, zeby odroznic to od awarii bazy i odpowiedziec konkretem
// zamiast ogolnym "nie udalo sie".
class ObcyKandydatError extends Error {}

module.exports = async function adminMvpResultSelect(interaction) {
  try {
    if (!interaction.isStringSelectMenu()) return;

    if (
      interaction.customId !== "admin_mvp_result_select" &&
      interaction.customId !== "mvp_result_select"
    ) {
      return;
    }

    const guildId = interaction.guildId;
    const candidateId = Number(interaction.values?.[0]);

    if (!guildId || !Number.isInteger(candidateId) || candidateId <= 0) {
      return interaction
        .reply({
          content: "❌ Nieprawidłowy kandydat MVP.",
          ephemeral: true,
        })
        .catch(() => {});
    }

    await withGuild(interaction, async ({ pool, guildId }) => {
      const eventId = await resolveMvpResultEventId(pool, guildId);

      if (!eventId) {
        throw new Error("No active event found for MVP result");
      }

      // Kandydat MUSI nalezec do tego turnieju. Wiadomosc z rozwijana lista
      // zostaje w Discordzie na zawsze, wiec da sie ja kliknac po ponownym
      // zapisie listy albo - przed poprawka filtrowania - wybrac z niej
      // gracza z zupelnie innego majora. mvp_results nie ma klucza obcego
      // do mvp_candidates, wiec baza takiego zapisu by nie zatrzymala, a
      // rozliczenie porownuje candidate_id i dalo by wszystkim zero.
      const nalezy = await candidateBelongsToEvent(
        pool,
        guildId,
        eventId,
        candidateId,
      );

      if (!nalezy) {
        throw new ObcyKandydatError();
      }

      await pool.query(
        `
        INSERT INTO mvp_results (
          guild_id,
          event_id,
          candidate_id,
          active
        )
        VALUES (?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE
          candidate_id = VALUES(candidate_id),
          active = 1,
          updated_at = CURRENT_TIMESTAMP
        `,
        [guildId, eventId, candidateId],
      );
    });

    return interaction.update({
      content: "✅ Oficjalny MVP został zapisany.",
      embeds: [],
      components: [],
    });
  } catch (err) {
    // Wybor z nieaktualnej listy to nie awaria - admin ma sie dowiedziec,
    // co zrobic, zamiast patrzec na ogolny komunikat o bledzie.
    if (err instanceof ObcyKandydatError) {
      return interaction
        .reply({
          content:
            "❌ Ten kandydat nie należy do bieżącego turnieju.\n" +
            "Lista pochodzi ze starej wiadomości. Otwórz panel MVP ponownie.",
          ephemeral: true,
        })
        .catch(() => {});
    }

    logError("mvp", "adminMvpResultSelect failed", {
      guildId: interaction.guildId,
      message: err.message,
      stack: err.stack,
    });

    if (interaction.replied || interaction.deferred) {
      return interaction
        .followUp({
          content: "❌ Nie udało się zapisać oficjalnego MVP.",
          ephemeral: true,
        })
        .catch(() => {});
    }

    return interaction
      .reply({
        content: "❌ Nie udało się zapisać oficjalnego MVP.",
        ephemeral: true,
      })
      .catch(() => {});
  }
};
