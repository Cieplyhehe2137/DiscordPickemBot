const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");
const { loadEventTeamNames } = require("../../utils/loadEventTeams");
const { getOpenEventId } = require("../../utils/getOpenEventId");
const { getPhaseSlots } = require("../../utils/eventPickemConfig");
const {
  resultFormSlots,
  resultSlotCustomId,
  resultUnsupportedNote,
  slotLabel,
  slotWording,
} = require("../../utils/phaseFormRows");
const {
  replyGuildOnly,
} = require("../../utils/interactionGuards");

module.exports = async (interaction) => {
  if (interaction.customId !== "open_results_playoffs") return;

  if (!interaction.guildId) {
    return replyGuildOnly(interaction);
  }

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

      if (!teams.length) {
        return interaction.editReply({
          content: "❌ Brak aktywnych drużyn w bazie.",
        });
      }

      if (teams.length > 25) {
        return interaction.editReply({
          content:
            `⚠️ Jest **${teams.length} drużyn**, a Discord pozwala max **25 opcji** w dropdownie.\n` +
            `➡️ Dodaj stronicowanie (jak w meczach).`,
        });
      }

      if (!eventId) {
        return interaction.editReply({
          content: "❌ Nie znaleziono aktywnego eventu.",
        });
      }

      // POLA BIERZEMY ZE SLOTOW TEGO TURNIEJU. Sufit kategorii to nadal ta
      // sama liczba co w `limity` (limity sa pochodna slotow), ale slot
      // niesie przy niej takze nazwe i kolejnosc z deklaracji - a wypisane
      // w kodzie klucze nie mialy jak pokazac slotu, ktorego kod nie zna.
      // Przy wynikach limit dziala jak maksimum, nie jak liczba wymagana:
      // admin wpisuje wynik etapami.
      const sloty = await getPhaseSlots(pool, guildId, eventId, "playoffs");

      const { doFormularza, bezObslugi } = resultFormSlots(sloty, "playoffs");

      const ostrzezenie = resultUnsupportedNote(bezObslugi);

      const embed = new EmbedBuilder()
        .setTitle("🏆 Ustaw wyniki Playoffs")
        .setDescription(
          "Możesz **dodawać drużyny partiami** – dokładnie jak w Swiss.\n" +
            "Dropdowny zapisują stan w bazie." +
            (ostrzezenie ? `\n\n${ostrzezenie}` : ""),
        )
        .setColor("#ffcc00");

      const makeOptions = () => teams.map((t) => ({ label: t, value: t }));

      // PODPOWIEDZI SLOTOW DOMYSLNYCH - co do slowa te same, co przed
      // przejsciem na sloty. Slot z limitem 0 (np. turniej bez meczu
      // o 3. miejsce) w ogole tutaj nie dochodzi, bo odsiewa go
      // resultFormSlots - dawny warunek na niezerowy limit trzeciego miejsca
      // jest wiec niepotrzebny i nie ma go gdzie zapomniec przy nastepnym
      // slocie.
      const PLACEHOLDERS = {
        semifinalists: (n) => `Półfinaliści (max ${n})`,
        finalists: (n) => `Finaliści (max ${n})`,
        winner: () => "Zwycięzca",
        third: () => "3. miejsce (opcjonalnie)",
      };

      const rows = [
        ...doFormularza.map((slot) => {
          const n = Number(slot.limit);

          return new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(resultSlotCustomId("playoffs", slot.klucz))
              .setPlaceholder(
                slotWording(slot, PLACEHOLDERS, n) ??
                  `${slotLabel(slot)} (max ${n})`,
              )
              .setMinValues(0)
              .setMaxValues(n)
              .addOptions(makeOptions()),
          );
        }),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("confirm_playoffs_results")
            .setLabel("✅ Zatwierdź")
            .setStyle(ButtonStyle.Success),
        ),
      ];

      return interaction.editReply({
        embeds: [embed],
        components: rows,
      });
    });
  } catch (err) {
    logError("playoffs", "open_results_playoffs failed", {
      guildId: interaction.guildId,
      message: err.message,
      stack: err.stack,
    });

    return interaction
      .editReply({
        content: "❌ Błąd podczas otwierania wyników Playoffs.",
      })
      .catch(() => {});
  }
};
