const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");

const {
  safeReply,
  safeDeferReply,
  safeEditReply,
} = require("../../utils/discord/safeReply");

const {
  loadDoubleElimTeams,
} = require("../../services/results/doubleElimResultService");

const { getOpenEventId } = require("../../utils/getOpenEventId");
const { getPhaseSlots } = require("../../utils/eventPickemConfig");
const { druzyny, odmien } = require("../../utils/odmiana");
const {
  resultFormSlots,
  resultSlotCustomId,
  resultUnsupportedNote,
  slotLabel,
} = require("../../utils/phaseFormRows");
const {
  GUILD_ONLY,
} = require("../../utils/interactionGuards");

function makeOptions(teams) {
  return teams.slice(0, 25).map((t) => ({
    label: t.name,
    value: t.name,
  }));
}

module.exports = async function openDoubleElimResultsDropdown(interaction) {
  try {
    const guildId = interaction.guildId;

    if (!guildId) {
      return safeReply(interaction, {
        content: GUILD_ONLY,
        ephemeral: true,
      });
    }

    await safeDeferReply(interaction, {
      ephemeral: true,
    });

    return withGuild(guildId, async ({ pool }) => {
      const teams = await loadDoubleElimTeams(pool, guildId);

      if (!teams.length) {
        return safeEditReply(interaction, {
          content: "❌ Brak aktywnych drużyn w bazie.",
          components: [],
        });
      }

      if (teams.length > 25) {
        return safeEditReply(interaction, {
          content:
            `❌ Masz ${teams.length} aktywnych drużyn, a Discord select obsługuje max 25 opcji.\n` +
            `Trzeba dodać paginację albo ograniczyć aktywne drużyny.`,
          components: [],
        });
      }

      const options = makeOptions(teams);

      const eventId = await getOpenEventId(pool, guildId);

      if (!eventId) {
        return safeEditReply(interaction, {
          content: "❌ Nie znaleziono aktywnego eventu.",
          components: [],
        });
      }

      // POLA BIERZEMY ZE SLOTOW TEGO TURNIEJU, w kolejnosci z deklaracji.
      // Nazwy sa te same co dotad, bo slot domyslny niesie dokladnie te
      // etykiete, ktora byla tu wpisana ("Upper Final A"). Rozni sie to, ze
      // slot ZADEKLAROWANY przynosi wlasna nazwe - a cztery wypisane wiersze
      // nie mialy jak jej pokazac.
      //
      // Identyfikator musi znac submitDoubleElimResultsDropdown. Wczesniej
      // "Upper Final B" wskazywal na lower_final_b, a czwarty slot mial
      // identyfikator nieznany routerowi - w efekcie wyniku Upper Final B nie
      // dalo sie w ogole wprowadzic. Teraz obie strony czytaja jedna mape.
      const sloty = await getPhaseSlots(pool, guildId, eventId, "doubleelim");

      const { doFormularza, bezObslugi } = resultFormSlots(sloty, "doubleelim");

      if (!doFormularza.length) {
        return safeEditReply(interaction, {
          content:
            "❌ Ten turniej ma własny format Double Elimination, którego " +
            "formularz wyniku nie obsługuje. Wynik wpiszesz w panelu " +
            "administratora na stronie.",
          components: [],
        });
      }

      const selectRows = doFormularza.map((slot) => {
        const ile = Number(slot.limit);

        return new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(resultSlotCustomId("doubleelim", slot.klucz))
            .setPlaceholder(
              `${slotLabel(slot)} — wybierz ${ile} ${druzyny(ile)}`,
            )
            .setMinValues(ile)
            .setMaxValues(ile)
            .addOptions(options),
        );
      });

      // Przycisk zatwierdzania był routowany, ale nigdy nie renderowany -
      // bez niego nie dało się zapisać wpisanych wyników.
      const rowConfirm = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_official_doubleelim")
          .setLabel("✅ Zatwierdź wyniki")
          .setStyle(ButtonStyle.Success),
      );

      const ostrzezenie = resultUnsupportedNote(bezObslugi);

      return safeEditReply(interaction, {
        content:
          "🧾 Wprowadź oficjalne wyniki Double Elimination.\n\n" +
          `Uzupełnij wszystkie ${doFormularza.length} ` +
          `${odmien(doFormularza.length, "pole", "pola", "pól")}.` +
          (ostrzezenie ? `\n\n${ostrzezenie}` : ""),
        components: [...selectRows, rowConfirm],
      });
    });
  } catch (err) {
    console.error("[openDoubleElimResultsDropdown]", err);

    return safeEditReply(interaction, {
      content: "❌ Błąd przy otwieraniu wyników Double Elim.",
      components: [],
    }).catch(() => {});
  }
};
