const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");

const {
  assertPredictionsAllowed,
  assertActivePredictionPanel,
} = require("../../utils/protectionsGuards");

const { getDraft, setDraft } = require("../../utils/predictionDraftCache");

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

// CONSTANTS

const NAMESPACE = "swiss";

const VALID_STAGES = new Set(["stage1", "stage2", "stage3"]);

// PODPOWIEDZI SLOTOW DOMYSLNYCH - co do slowa te same, co przed przejsciem
// na sloty. Uzytkownicy widza te listy codziennie i przejscie na deklaracje
// nie jest powodem, zeby im zmieniac napisy. Slot ZADEKLAROWANY nie ma tu
// swojego zdania, wiec dostaje ogolne, zlozone z jego wlasnej etykiety.
const PLACEHOLDERS = {
  x3_0: (n) => `🔥 Wybierz ${n} ${druzyny(n)} 3-0`,
  x0_3: (n) => `💀 Wybierz ${n} ${druzyny(n)} 0-3`,
  advancing: (n) => `🚀 Wybierz ${n} ${druzyny(n)} 3-1 / 3-2`,
};

function placeholderSlotu(slot, n) {
  const wlasna = PLACEHOLDERS[slot.klucz];

  if (wlasna) return wlasna(n);

  return `${slot.etykieta || slot.klucz} (wybierz ${n})`;
}

async function loadTeams(pool, guildId) {
  const [rows] = await pool.query(
    `
    SELECT
      name
    FROM teams
    WHERE guild_id = ?
      AND active = 1
    ORDER BY sort_order ASC, name ASC
    `,
    [guildId],
  );

  return rows
    .filter((row) => row.name)
    .map((row) => ({
      name: row.name,
      label: row.name,
    }));
}

// HANDLER

module.exports = async (interaction) => {
  try {

    if (!interaction.isButton()) return;

    if (!interaction.guildId) {
      return replyGuildOnly(interaction);
    }

    // STAGE

    const match = String(interaction.customId || "").match(
      /^start_swiss_(.+)$/,
    );

    const stage = match?.[1]?.toLowerCase();

    if (!stage || !VALID_STAGES.has(stage)) {
      return interaction.reply({
        content: "❌ Nieprawidłowy etap Swiss.",
        ephemeral: true,
      });
    }

    // DEFER

    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({
        ephemeral: true,
      });
    }

    // GUILD CONTEXT

    return withGuild(interaction, async ({ pool, guildId }) => {
      // ACTIVE PUBLIC PANEL GUARD

      const panelGate = await assertActivePredictionPanel({
        pool,
        guildId,
        messageId: interaction.message?.id,
        phase: "swiss",
        stage,
      });

      if (!panelGate.allowed) {
        return interaction.editReply({
          content:
            panelGate.message || "❌ Ten panel Swiss nie jest już aktywny.",
          embeds: [],
          components: [],
        });
      }

      // PHASE / DEADLINE GUARD

      const gate = await assertPredictionsAllowed({
        guildId,
        kind: "SWISS",
        stage,
      });

      if (!gate.allowed) {
        return interaction.editReply({
          content:
            gate.message || "❌ Typowanie tej fazy jest aktualnie niedostępne.",
          embeds: [],
          components: [],
        });
      }

      // CURRENT EVENT

      const eventId = await getOpenEventId(pool, guildId);

      if (!eventId) {
        return interaction.editReply({
          content: "❌ Nie znaleziono aktywnego eventu.",
          embeds: [],
          components: [],
        });
      }

      // EVENT + STAGE BOUND DRAFT

      const cacheKey = `${guildId}:${interaction.user.id}:${stage}`;

      const existingDraft = getDraft(NAMESPACE, cacheKey);

      const sameEvent = Number(existingDraft?.eventId) === Number(eventId);

      const sameStage =
        String(existingDraft?.stage || "").toLowerCase() === stage;

      if (!sameEvent || !sameStage) {
        setDraft(NAMESPACE, cacheKey, {
          eventId: Number(eventId),
          stage,
        });
      }

      // TEAMS

      // SLOTY TEJ FAZY, z konfiguracji tego eventu. Niosa limit, etykiete
      // i KOLEJNOSC, wiec osobne pobranie limitow bylo odpytywaniem bazy
      // o to samo - `scalLimity` wyprowadza je wlasnie ze slotow. Event bez
      // wlasnej konfiguracji dostaje sloty domyslne, czyli to samo, co bylo
      // tu wczesniej.
      const zadeklarowane = await getPhaseSlots(pool, guildId, eventId, stage);

      const { doFormularza, bezObslugi } = phaseFormSlots(
        zadeklarowane,
        "swiss",
      );

      const teams = await loadTeams(pool, guildId);

      if (!teams.length) {
        return interaction.editReply({
          content: "❌ Brak aktywnych drużyn w bazie.",
          embeds: [],
          components: [],
        });
      }

      if (teams.length > 25) {
        return interaction.editReply({
          content:
            `⚠️ Jest **${teams.length} drużyn**, ` +
            "a Discord pozwala maksymalnie **25 opcji** w jednym dropdownie.",
          embeds: [],
          components: [],
        });
      }

      // EMBED

      const teamList = teams.map((team) => team.label).join("\n");

      const ostrzezenie = unsupportedNote(bezObslugi);

      const embed = new EmbedBuilder()
        .setTitle(`📋 Typowanie – SWISS (${stage.toUpperCase()})`)
        .setDescription(
          [
            "Wybierz swoje typy i kliknij **Zatwierdź typy**.",
            ostrzezenie,
          ]
            .filter(Boolean)
            .join("\n\n"),
        )
        .addFields({
          name: "📌 Dostępne drużyny:",
          value: teamList,
        })
        .setColor("#0099ff");

      const options = teams.map((team) => ({
        label: team.label,
        value: team.name,
      }));

      // COMPONENTS

      const rows = [
        ...doFormularza.map((slot) => {
          const n = Number(slot.limit);

          return new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`${slotCustomId("swiss", slot.klucz)}:${stage}`)
              .setPlaceholder(placeholderSlotu(slot, n))
              // Slot opcjonalny wolno zostawic pustym; obowiazkowy nie.
              .setMinValues(slot.opcjonalny ? 0 : n)
              .setMaxValues(n)
              .addOptions(options),
          );
        }),

        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`confirm_swiss:${stage}`)
            .setLabel("✅ Zatwierdź typy")
            .setStyle(ButtonStyle.Success),
        ),
      ];

      // RESPONSE

      return interaction.editReply({
        embeds: [embed],
        components: rows,
      });
    });
  } catch (err) {
    logError("swiss", "openSwissDropdown failed", {
      guildId: interaction.guildId,
      message: err?.message,
      stack: err?.stack,
    });

    if (interaction.deferred || interaction.replied) {
      return interaction
        .editReply({
          content: "❌ Wystąpił błąd podczas generowania Swiss.",
          embeds: [],
          components: [],
        })
        .catch(() => {});
    }

    return interaction
      .reply({
        content: "❌ Wystąpił błąd podczas generowania Swiss.",
        ephemeral: true,
      })
      .catch(() => {});
  }
};
