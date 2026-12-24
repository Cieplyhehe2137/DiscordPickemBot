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
// Kolejnosc z sort_order - tak ten dropdown dzialal, zanim funkcja
// przestala byc wlasna kopia. Double Elim uzywa wariantu alfabetycznego.
const { loadEventTeamNames } = require("../../utils/loadEventTeams");
const { odmien, druzyny } = require("../../utils/odmiana");
const { setMvpSession } = require("../../utils/mvpFlowSession");

// Ta sama funkcja stala tu we wlasnej kopii pod nazwa loadMvpCandidates.
// Zapytanie bylo identyczne co do znaku, a dwa inne handlery MVP juz
// braly wersje z repozytorium.
const {
  getActiveMvpCandidates: loadMvpCandidates,
} = require("../../utils/mvpRepository");

const MVP_PAGE_SIZE = 25;

// TEAMS


function buildMvpRows(mvpCandidates, page = 0) {
  const totalPages = Math.ceil(mvpCandidates.length / MVP_PAGE_SIZE);

  const pageCandidates = mvpCandidates.slice(
    page * MVP_PAGE_SIZE,
    (page + 1) * MVP_PAGE_SIZE,
  );

  const mvpSelectRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`playoffs_mvp_page_${page}`)
      .setPlaceholder(`⭐ Wybierz MVP turnieju (${page + 1}/${totalPages})`)
      .setMinValues(1)
      .setMaxValues(1)
      .addOptions(
        pageCandidates.map((candidate) => ({
          label: candidate.team_name
            ? `${candidate.nickname} (${candidate.team_name})`
            : candidate.nickname,
          value: String(candidate.id),
        })),
      ),
  );

  if (totalPages <= 1) {
    return [mvpSelectRow];
  }

  const mvpPaginationRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`playoffs_mvp_prev_${page}`)
      .setLabel("◀ MVP")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0),

    new ButtonBuilder()
      .setCustomId(`playoffs_mvp_next_${page}`)
      .setLabel("MVP ▶")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1),
  );

  return [mvpSelectRow, mvpPaginationRow];
}

// HANDLER

module.exports = async function openPlayoffsDropdown(interaction) {
  try {

    if (!interaction.guildId) {
      return interaction.reply({
        content: "❌ Brak guildId.",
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
      // ACTIVE PANEL GUARD
      //
      // Sprawdza message_id publicznego panelu.
      // Dzięki temu panel poprzedniego eventu nie
      // otworzy formularza nawet wtedy, gdy nowy event
      // również znajduje się w fazie Playoffs.

      const panelGate = await assertActivePredictionPanel({
        pool,
        guildId,
        messageId: interaction.message?.id,
        phase: "playoffs",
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
        kind: "PLAYOFFS",
      });

      if (!gate.allowed) {
        return interaction.editReply({
          content:
            gate.message ||
            "❌ Typowanie fazy Playoffs jest aktualnie niedostępne.",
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
      // Draft zostaje przypisany do konkretnego eventu.
      //
      // Jeśli gracz ponownie otworzy panel tego samego
      // eventu, nie resetujemy jego dotychczasowych
      // wyborów.
      //
      // Jeśli rozpoczął się inny event, stary draft
      // zostaje zastąpiony nowym.

      const draftKey = `${guildId}:${interaction.user.id}`;

      const existingDraft = getDraft("playoffs", draftKey);

      if (!existingDraft || Number(existingDraft.eventId) !== Number(eventId)) {
        setDraft("playoffs", draftKey, {
          eventId,
        });
      }

      // MVP FLOW SESSION

      setMvpSession(guildId, interaction.user.id, eventId);

      const teams = await loadEventTeamNames(pool, {
        eventId,
        guildId,
        order: "sort_order",
      });

      if (!teams.length) {
        return interaction.editReply({
          content: "❌ Brak drużyn w bazie.",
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

      // MVP

      // eventId, nie samo guildId: bez niego lista sklada kandydatow ze
      // wszystkich turniejow serwera i ten sam gracz stoi na niej kilka razy.
      const mvpCandidates = await loadMvpCandidates(pool, guildId, eventId);

      // EMBED

      // SLOTY TEJ FAZY, z konfiguracji tego eventu. Niosa limit, etykiete
      // i KOLEJNOSC, wiec osobne pobranie limitow pytalo baze o to samo.
      const zadeklarowane = await getPhaseSlots(
        pool,
        guildId,
        eventId,
        "playoffs",
      );

      const { doFormularza, bezObslugi } = phaseFormSlots(
        zadeklarowane,
        "playoffs",
      );

      // WIERSZE OPISU - co do slowa te same, co przed przejsciem na sloty.
      // Slot z limitem 0 w ogole tutaj nie dochodzi, bo odsiewa go
      // phaseFormSlots, wiec dawny warunek "tylko gdy wiecej niz zero" jest
      // juz niepotrzebny - i nie ma go gdzie zapomniec przy nastepnym slocie.
      const LINIE = {
        semifinalists: (n) =>
          `🏅 ${n} ` +
          odmien(n, "półfinalistę", "półfinalistów", "półfinalistów"),

        finalists: (n) =>
          `🥈 ${n} ` + odmien(n, "finalistę", "finalistów", "finalistów"),

        winner: (n) =>
          `🥇 ${n} ` + odmien(n, "zwycięzcę", "zwycięzców", "zwycięzców"),

        third: (n) =>
          `🥉 (opcjonalnie) ${n} ${druzyny(n)} na 3. miejscu`,
      };

      const embed = new EmbedBuilder()
        .setColor("#f1c40f")
        .setTitle("📌 Pick'Em – Playoffs")
        .setDescription(
          [
            "Wybierz drużyny dla fazy play-off:",
            "",
            ...doFormularza.map((slot) => {
              const n = Number(slot.limit);

              return LINIE[slot.klucz]
                ? LINIE[slot.klucz](n)
                : `• ${slot.etykieta || slot.klucz} (${n})`;
            }),
            ...(mvpCandidates.length ? ["⭐ 1 MVP turnieju"] : []),
            ...(unsupportedNote(bezObslugi)
              ? ["", unsupportedNote(bezObslugi)]
              : []),
          ].join("\n") + "\n",
        );

      const makeOptions = () =>
        teams.map((team) => ({
          label: team,
          value: team,
        }));

      // PODPOWIEDZI SLOTOW DOMYSLNYCH - co do slowa te same, co przed
      // przejsciem na sloty, z polska odmiana wlacznie. Slot ZADEKLAROWANY
      // nie ma tu wlasnego zdania, wiec dostaje ogolne, z wlasnej etykiety.
      const PLACEHOLDERS = {
        semifinalists: (n) =>
          `Wybierz ${n} ` +
          odmien(n, "półfinalistę", "półfinalistów", "półfinalistów"),

        finalists: (n) =>
          `Wybierz ${n} ` + odmien(n, "finalistę", "finalistów", "finalistów"),

        winner: (n) => (n === 1 ? "Wybierz zwycięzcę" : `Wybierz ${n} zwycięzców`),

        third: () => "(Opcjonalnie) Wybierz 3. miejsce",
      };

      // JEDEN WIERSZ NA SLOT, w kolejnosci z deklaracji.
      //
      // LEJEK ZOSTAJE PO STRONIE WALIDACJI, nie formularza: Discord i tak nie
      // umie zawezic jednej listy do tego, co wybrano na innej, wiec bot od
      // zawsze pokazuje we wszystkich czterech pelny roster, a zgodnosc
      // sprawdza dopiero `sprawdzTyp` przy zatwierdzeniu. Przejscie na sloty
      // tego nie zmienia.
      const selectRows = doFormularza.map((slot) => {
        const n = Number(slot.limit);

        const placeholder = PLACEHOLDERS[slot.klucz]
          ? PLACEHOLDERS[slot.klucz](n)
          : `${slot.etykieta || slot.klucz} (wybierz ${n})`;

        return new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(slotCustomId("playoffs", slot.klucz))
            .setPlaceholder(placeholder)
            .setMinValues(slot.opcjonalny ? 0 : n)
            .setMaxValues(n)
            .addOptions(makeOptions()),
        );
      });

      // MAIN RESPONSE

      await interaction.editReply({
        embeds: [embed],
        components: selectRows,
      });

      // MVP RESPONSE

      if (mvpCandidates.length) {
        await interaction.followUp({
          content: "⭐ Wybierz MVP turnieju:",
          components: buildMvpRows(mvpCandidates, 0),
          ephemeral: true,
        });
      }

      const confirmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_playoffs")
          .setLabel("✅ Zatwierdź typy")
          .setStyle(ButtonStyle.Success),
      );

      return interaction.followUp({
        content: "Gdy skończysz wybierać wszystkie typy, kliknij poniżej:",
        components: [confirmRow],
        ephemeral: true,
      });
    });
  } catch (err) {
    logError("playoffs", "openPlayoffsDropdown failed", {
      guildId: interaction.guildId,
      message: err?.message,
      stack: err?.stack,
    });

    if (interaction.deferred || interaction.replied) {
      return interaction
        .editReply({
          content: "❌ Błąd otwierania Pick'Em Playoffs.",
          embeds: [],
          components: [],
        })
        .catch(() => {});
    }

    return interaction
      .reply({
        content: "❌ Błąd otwierania Pick'Em Playoffs.",
        ephemeral: true,
      })
      .catch(() => {});
  }
};
