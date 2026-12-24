const {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");
const {
  assertPredictionsAllowed,
  assertActivePredictionPanel,
} = require("../../utils/protectionsGuards");
const { setDraft } = require("../../utils/predictionDraftCache");
const { getOpenEventId } = require("../../utils/getOpenEventId");
const { getPhaseSlots } = require("../../utils/eventPickemConfig");
const {
  phaseFormSlots,
  slotCustomId,
  unsupportedNote,
} = require("../../utils/phaseFormRows");
const { druzyny } = require("../../utils/odmiana");
const {
  replyGuildOnly,
} = require("../../utils/interactionGuards");

// HANDLER

module.exports = async (interaction) => {
  try {

    if (!interaction.guildId) {
      return replyGuildOnly(interaction);
    }

    // DEFER

    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({
        ephemeral: true,
      });
    }

    // GUILD CONTEXT

    return withGuild(interaction, async ({ pool, guildId }) => {
      // PROTECTION GUARD

      const gate = await assertPredictionsAllowed({
        guildId,
        kind: "PLAYIN",
      });

      const panelGate = await assertActivePredictionPanel({
        pool,
        guildId,
        messageId: interaction.message?.id,
        phase: "playin",
      });

      if (!panelGate.allowed) {
        return interaction.editReply({
          content: panelGate.message,
          embeds: [],
          components: [],
        });
      }

      if (!gate.allowed) {
        return interaction.editReply({
          content:
            gate.message ||
            "❌ Typowanie fazy Play-In jest aktualnie niedostępne.",
          embeds: [],
          components: [],
        });
      }

      // EVENT BOUND DRAFT

      const eventId = await getOpenEventId(pool, guildId);

      if (!eventId) {
        return interaction.editReply({
          content: "❌ Nie znaleziono aktywnego eventu.",
          embeds: [],
          components: [],
        });
      }

      // Ile drużyn awansuje - z konfiguracji tego eventu, nie na sztywno.
      // SLOT TEJ FAZY. Niesie limit i etykiete, wiec osobne pobranie
      // limitow pytalo baze o to samo (`scalLimity` wyprowadza je ze slotow).
      const zadeklarowane = await getPhaseSlots(
        pool,
        guildId,
        eventId,
        "playin",
      );

      const { doFormularza, bezObslugi } = phaseFormSlots(
        zadeklarowane,
        "playin",
      );

      const slotDruzyn = doFormularza[0];

      // Deklaracja bez slotu `teams` nie da sie w tym formularzu obsluzyc:
      // playin_predictions ma wylacznie te jedna kolumne. Lepiej powiedziec
      // to wprost, niz pokazac liste, ktorej nie ma gdzie zapisac.
      if (!slotDruzyn) {
        return interaction.editReply({
          content:
            "❌ Ten turniej ma własny format Play-In, którego bot nie " +
            "obsługuje. Wytypuj tę fazę na stronie.",
          embeds: [],
          components: [],
        });
      }

      const limitDruzyn = Number(slotDruzyn.limit);

      const cacheKey = `${guildId}:${interaction.user.id}`;

      setDraft("playin", cacheKey, {
        eventId,
        teams: [],
      });

      // TEAMS

      const [rows] = await pool.query(
        `
        SELECT name
        FROM teams
        WHERE guild_id = ?
          AND active = 1
        ORDER BY sort_order ASC, name ASC
        `,
        [guildId],
      );

      const teamNames = rows.map((row) => row.name).filter(Boolean);

      if (!teamNames.length) {
        return interaction.editReply({
          content: "❌ Brak aktywnych drużyn w bazie.",
          embeds: [],
          components: [],
        });
      }

      // W bazie musi być co najmniej tyle drużyn, ile trzeba wytypować.
      if (teamNames.length < limitDruzyn) {
        return interaction.editReply({
          content:
            `❌ W bazie jest tylko **${teamNames.length} aktywnych drużyn**.\n` +
            `Do typowania Play-In potrzeba minimum **${limitDruzyn}**.`,
          embeds: [],
          components: [],
        });
      }

      // Discord pozwala maksymalnie na 25 opcji
      // w jednym StringSelectMenu.
      if (teamNames.length > 25) {
        return interaction.editReply({
          content: `⚠️ Jest **${teamNames.length} aktywnych drużyn**, a Discord pozwala na maksymalnie **25 opcji** w jednym dropdownie.`,
          embeds: [],
          components: [],
        });
      }

      const embed = new EmbedBuilder()
        .setColor("#00b0f4")
        .setTitle("📌 Pick'Em – Play-In")
        .setDescription(
          [
            `Wybierz **dokładnie ${limitDruzyn} ${druzyny(limitDruzyn)}**, ` +
              "które według Ciebie awansują z fazy Play-In.",
            "",
            "Po dokonaniu wyboru kliknij **Zatwierdź typy**.",
            ...(unsupportedNote(bezObslugi)
              ? ["", unsupportedNote(bezObslugi)]
              : []),
          ].join("\n"),
        );

      const options = teamNames.map((team) => ({
        label: team,
        value: team,
      }));

      const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(slotCustomId("playin", slotDruzyn.klucz))
          .setPlaceholder(
            `Wybierz dokładnie ${limitDruzyn} ${druzyny(limitDruzyn)}`,
          )
          .setMinValues(limitDruzyn)
          .setMaxValues(limitDruzyn)
          .addOptions(options),
      );

      const confirmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_playin")
          .setLabel("✅ Zatwierdź typy")
          .setStyle(ButtonStyle.Success),
      );

      // RESPONSE

      return interaction.editReply({
        embeds: [embed],
        components: [selectRow, confirmRow],
      });
    });
  } catch (err) {
    logError("playin", "openPlayinDropdown failed", {
      guildId: interaction.guildId,
      message: err?.message,
      stack: err?.stack,
    });

    if (interaction.deferred || interaction.replied) {
      return interaction
        .editReply({
          content: "❌ Błąd otwierania Pick'Em Play-In.",
          embeds: [],
          components: [],
        })
        .catch(() => {});
    }

    return interaction
      .reply({
        content: "❌ Błąd otwierania Pick'Em Play-In.",
        ephemeral: true,
      })
      .catch(() => {});
  }
};
