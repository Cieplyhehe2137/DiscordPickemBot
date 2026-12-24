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

const { getDraft, setDraft } = require("../../utils/predictionDraftCache");

const { getOpenEventId } = require("../../utils/getOpenEventId");
const { getPhaseSlots } = require("../../utils/eventPickemConfig");
const {
  phaseFormSlots,
  slotCustomId,
  unsupportedNote,
} = require("../../utils/phaseFormRows");
// Kolejnosc alfabetyczna - tak ten dropdown dzialal, zanim funkcja
// przestala byc wlasna kopia. Playoffs uzywa wariantu po sort_order.
const { loadEventTeamNames } = require("../../utils/loadEventTeams");
const {
  replyGuildOnly,
} = require("../../utils/interactionGuards");

// TEAMS


// HANDLER

module.exports = async (interaction) => {
  try {

    if (!interaction.isButton()) return;

    if (interaction.customId !== "open_doubleelim_modal") {
      return;
    }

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
      // ACTIVE PANEL GUARD
      //
      // Sprawdzamy, czy kliknięty przycisk pochodzi
      // z aktualnego panelu zapisanego w active_panels.
      //
      // Chroni to przed sytuacją:
      //
      // Event A -> Double Elim -> stary panel
      // Event B -> Double Elim -> aktualny panel
      //
      // Sama kontrola fazy nie wystarczyłaby, bo oba
      // eventy mają tę samą fazę.

      const panelGate = await assertActivePredictionPanel({
        pool,
        guildId,
        messageId: interaction.message?.id,
        phase: "doubleelim",
      });

      if (!panelGate.allowed) {
        return interaction.editReply({
          content: panelGate.message,
          embeds: [],
          components: [],
        });
      }

      // PHASE GUARD

      const gate = await assertPredictionsAllowed({
        guildId,
        kind: "DOUBLEELIM",
      });

      if (!gate.allowed) {
        return interaction.editReply({
          content:
            gate.message ||
            "❌ Typowanie fazy Double Elimination jest aktualnie niedostępne.",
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

      // EVENT-BOUND DRAFT
      //
      // Formularz zostaje przypisany do konkretnego
      // eventu.
      //
      // Jeśli użytkownik ponownie otworzy formularz
      // tego samego eventu, zachowujemy jego wybory.
      //
      // Jeśli rozpoczął się nowy event, tworzymy
      // nowy pusty draft z nowym eventId.

      const cacheKey = `${guildId}:${interaction.user.id}`;

      const existingDraft = getDraft("doubleelim", cacheKey);

      if (!existingDraft || Number(existingDraft.eventId) !== Number(eventId)) {
        setDraft("doubleelim", cacheKey, {
          eventId,
        });
      }

      const teams = await loadEventTeamNames(pool, {
        eventId,
        guildId,
        order: "name",
      });

      if (!teams.length) {
        return interaction.editReply({
          content:
            "⚠️ Brak drużyn w bazie. Najpierw dodaj drużyny w managerze.",
          embeds: [],
          components: [],
        });
      }

      if (teams.length > 25) {
        return interaction.editReply({
          content:
            `⚠️ Jest **${teams.length} drużyn**, ` +
            "a Discord pozwala na maksymalnie " +
            "**25 opcji** w jednym dropdownie.",
          embeds: [],
          components: [],
        });
      }

      const options = teams.map((team) => ({
        label: team,
        value: team,
      }));

      // EMBED

      // Liczby drużyn z konfiguracji tego eventu, nie wpisane na sztywno.
      // SLOTY TEJ FAZY. To JEDYNA faza z kolumna `picks` (migracja 0018),
      // wiec tutaj kazdy zadeklarowany slot ma gdzie wyladowac - granica
      // zostaje tylko ta platformowa: cztery listy plus przycisk.
      const zadeklarowane = await getPhaseSlots(
        pool,
        guildId,
        eventId,
        "doubleelim",
      );

      const { doFormularza, bezObslugi } = phaseFormSlots(
        zadeklarowane,
        "doubleelim",
      );

      const embed = new EmbedBuilder()
        .setColor("#ff6600")
        .setTitle("📌 Typowanie fazy Double Elimination")
        .setDescription(
          [
            "Wybierz drużyny w każdej pozycji:",
            ...doFormularza.map(
              (slot) =>
                `• **${slot.etykieta || slot.klucz}** (${Number(slot.limit)})`,
            ),
            "",
            "⚠️ Drużyny **nie mogą się powtarzać** między slotami.",
            "Po wyborze kliknij **Zatwierdź typy**.",
            ...(unsupportedNote(bezObslugi)
              ? ["", unsupportedNote(bezObslugi)]
              : []),
          ].join("\n"),
        );

      // JEDEN WIERSZ NA SLOT, w kolejnosci z deklaracji. Wczesniej stały tu
      // cztery wypisane bloki pod stale klucze `upperFinalA`...`lowerFinalB`,
      // wiec format, ktory nazywa sloty inaczej, dostawal formularz z cudzymi
      // nazwami i cudzymi limitami.
      const selectRows = doFormularza.map((slot) => {
        const n = Number(slot.limit);

        return new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(slotCustomId("doubleelim", slot.klucz))
            .setPlaceholder(
              `${slot.etykieta || slot.klucz} (wybierz ${n})`,
            )
            // Slot opcjonalny wolno zostawic pustym; obowiazkowy nie.
            .setMinValues(slot.opcjonalny ? 0 : n)
            .setMaxValues(n)
            .addOptions(options),
        );
      });

      const confirmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_doubleelim")
          .setLabel("✅ Zatwierdź typy")
          .setStyle(ButtonStyle.Success),
      );

      // RESPONSE

      return interaction.editReply({
        embeds: [embed],
        components: [...selectRows, confirmRow],
      });
    });
  } catch (err) {
    logError("doubleelim", "openDoubleElimDropdown failed", {
      guildId: interaction.guildId,
      message: err?.message,
      stack: err?.stack,
    });

    if (interaction.deferred || interaction.replied) {
      return interaction
        .editReply({
          content: "❌ Błąd otwierania Pick'Em Double Elimination.",
          embeds: [],
          components: [],
        })
        .catch(() => {});
    }

    return interaction
      .reply({
        content: "❌ Błąd otwierania Pick'Em Double Elimination.",
        ephemeral: true,
      })
      .catch(() => {});
  }
};
