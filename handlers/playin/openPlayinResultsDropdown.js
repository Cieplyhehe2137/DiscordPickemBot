const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");
const { loadEventTeamNames } = require("../../utils/loadEventTeams");
const { getOpenEventId } = require("../../utils/getOpenEventId");
const { getPhaseSlots } = require("../../utils/eventPickemConfig");
const { druzyny } = require("../../utils/odmiana");
const {
  resultFormSlots,
  resultSlotCustomId,
  resultUnsupportedNote,
} = require("../../utils/phaseFormRows");
const {
  replyGuildOnly,
} = require("../../utils/interactionGuards");

module.exports = async (interaction) => {
  if (!interaction.guildId) {
    return replyGuildOnly(interaction);
  }

  const userId = interaction.user.id;

  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ ephemeral: true });
    }

    await withGuild(interaction, async ({ pool, guildId }) => {
      // Odczyt stoi WYZEJ niz jego kontrola (!eventId ponizej), bo lista
      // druzyn potrzebuje identyfikatora turnieju. Przeniesienie kontroli
      // razem z nim zmienialoby kolejnosc komunikatow: pusty roster ma
      // nadal odpowiadac "brak druzyn", a nie "brak eventu".
      const eventId = await getOpenEventId(pool, guildId);

      const teams = await loadEventTeamNames(pool, {
        eventId,
        guildId,
        order: "sort_order",
      });

      if (teams.length === 0) {
        return interaction.editReply({
          content:
            "❌ Brak aktywnych drużyn w bazie. Dodaj je w panelu admina.",
        });
      }

      if (teams.length > 25) {
        return interaction.editReply({
          content:
            `⚠️ Jest **${teams.length}** drużyn, a Discord pozwala max **25 opcji** w dropdownie.\n` +
            `➡️ Trzeba dodać stronicowanie (jak w match_add).`,
        });
      }

      if (!eventId) {
        return interaction.editReply({
          content: "❌ Nie znaleziono aktywnego eventu.",
        });
      }

      // POLA BIERZEMY ZE SLOTOW TEGO TURNIEJU, nie spod wpisanego klucza.
      // Limit to nadal ta sama liczba (limity sa pochodna slotow), ale slot
      // niesie przy niej takze nazwe i to, czy w ogole istnieje - a odczyt
      // spod wpisanego klucza milczal, gdy turniej opisal Play-In inaczej.
      const sloty = await getPhaseSlots(pool, guildId, eventId, "playin");

      const { doFormularza, bezObslugi } = resultFormSlots(sloty, "playin");

      const slotDruzyn = doFormularza[0];

      if (!slotDruzyn) {
        return interaction.editReply({
          content:
            "❌ Ten turniej ma własny format Play-In, którego formularz " +
            "wyniku nie obsługuje. Wynik wpiszesz w panelu administratora " +
            "na stronie.",
        });
      }

      const limitDruzyn = Number(slotDruzyn.limit);
      const ostrzezenie = resultUnsupportedNote(bezObslugi);

      const embed = new EmbedBuilder()
        .setTitle("📌 Oficjalne wyniki – Play-In")
        .setDescription(
          `Wybierz **${limitDruzyn} ${druzyny(limitDruzyn)}**, które awansowały z fazy **Play-In**.\n\n` +
            "Po wyborze kliknij **Zatwierdź wyniki**." +
            (ostrzezenie ? `\n\n${ostrzezenie}` : ""),
        )
        .setColor("#32CD32");

      const select = new StringSelectMenuBuilder()
        .setCustomId(resultSlotCustomId("playin", slotDruzyn.klucz))
        .setPlaceholder(
          `Wybierz ${limitDruzyn} ${druzyny(limitDruzyn)} awansujących`,
        )
        .setMinValues(limitDruzyn)
        .setMaxValues(limitDruzyn)
        .addOptions(
          teams.map((team) => ({
            label: team,
            value: team,
          })),
        );

      const rowSelect = new ActionRowBuilder().addComponents(select);

      const rowConfirm = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_playin_results")
          .setLabel("✅ Zatwierdź wyniki")
          .setStyle(ButtonStyle.Success),
      );

      return interaction.editReply({
        embeds: [embed],
        components: [rowSelect, rowConfirm],
      });
    });
  } catch (err) {
    logError("playin", "open official play-in results failed", {
      guildId: interaction.guildId,
      userId,
      message: err.message,
      stack: err.stack,
    });

    return interaction
      .editReply({
        content: "❌ Wystąpił błąd podczas otwierania panelu Play-In.",
      })
      .catch(() => {});
  }
};
