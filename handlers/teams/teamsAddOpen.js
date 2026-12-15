// handlers/teamsAddOpen.js
const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} = require("discord.js");

const isAdmin = require("../../utils/isAdmin");
const {
  replyAdminOnly,
  replyGuildOnly,
} = require("../../utils/interactionGuards");

module.exports = async function teamsAddOpen(interaction) {
  // tylko serwer
  if (!interaction.guildId) {
    return replyGuildOnly(interaction);
  }

  // tylko admin
  if (!isAdmin(interaction)) {
    return replyAdminOnly(interaction);
  }

  const modal = new ModalBuilder()
    .setCustomId("teams:add:submit") // spójne, czytelne ID
    .setTitle("➕ Dodaj drużynę");

  const nameInput = new TextInputBuilder()
    .setCustomId("team_name")
    .setLabel("Nazwa drużyny")
    .setPlaceholder("np. Natus Vincere")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  const shortInput = new TextInputBuilder()
    .setCustomId("team_short")
    .setLabel("Skrót (opcjonalnie)")
    .setPlaceholder("np. NAVI")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(30);

  modal.addComponents(
    new ActionRowBuilder().addComponents(nameInput),
    new ActionRowBuilder().addComponents(shortInput),
  );

  return interaction.showModal(modal);
};
