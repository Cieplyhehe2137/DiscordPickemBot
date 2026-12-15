// handlers/teamsRenameOpen.js
const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} = require("discord.js");

const teamsState = require("../../utils/teamsState");
const isAdmin = require("../../utils/isAdmin");
const {
  replyAdminOnly,
} = require("../../utils/interactionGuards");

module.exports = async function teamsRenameOpen(interaction) {
  // 🔐 admin only
  if (!isAdmin(interaction)) {
    return replyAdminOnly(interaction);
  }

  // ⛔ tylko serwer
  const guildId = interaction.guildId;
  if (!guildId) {
    return interaction.reply({
      content: "❌ Ta akcja musi być wykonana na serwerze (nie w DM).",
      ephemeral: true,
    });
  }

  const userId = interaction.user.id;
  const st = teamsState.getState(guildId, userId);

  // 🔎 pobranie zaznaczonych ID (1 sztuka)
  const idsRaw = Array.isArray(st?.selectedTeamIds)
    ? st.selectedTeamIds
    : st?.selectedTeamId
      ? [st.selectedTeamId]
      : [];

  const ids = idsRaw.map(Number).filter((n) => Number.isFinite(n) && n > 0);

  if (ids.length !== 1) {
    return interaction.reply({
      content: "⚠️ Do zmiany nazwy wybierz **dokładnie jedną** drużynę.",
      ephemeral: true,
    });
  }

  // 🧠 zapamiętujemy ID drużyny do zmiany
  teamsState.setState(guildId, userId, {
    ...st,
    renamingTeamId: ids[0],
  });

  // ===============================
  // MODAL
  // ===============================
  const modal = new ModalBuilder()
    .setCustomId("teams:rename_modal")
    .setTitle("✏️ Zmień nazwę drużyny");

  const nameInput = new TextInputBuilder()
    .setCustomId("team_name")
    .setLabel("Nowa nazwa drużyny")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100)
    .setPlaceholder("np. NAVI");

  const shortInput = new TextInputBuilder()
    .setCustomId("team_short")
    .setLabel("Nowy skrót (opcjonalnie)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(30)
    .setPlaceholder("np. NAV");

  modal.addComponents(
    new ActionRowBuilder().addComponents(nameInput),
    new ActionRowBuilder().addComponents(shortInput),
  );

  return interaction.showModal(modal);
};
