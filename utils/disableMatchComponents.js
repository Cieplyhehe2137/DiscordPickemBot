const {
  ActionRowBuilder,
  ButtonBuilder,
  ComponentType,
} = require("discord.js");

function isMatchPick(customId = "") {
  return customId.startsWith("match_pick:");
}

function isResultsButton(customId = "") {
  return customId === "open_results_matches";
}

async function disableMatchComponents(message) {
  if (!message) {
    return;
  }

  if (!Array.isArray(message.components)) {
    return;
  }

  const newRows = message.components.map((row) => {
    const newRow = new ActionRowBuilder();

    row.components.forEach((comp) => {
      const customId = comp.customId ?? comp.data?.custom_id ?? null;

      // CASE 1: match pick
      if (
        comp.type === ComponentType.Button &&
        customId &&
        isMatchPick(customId)
      ) {
        newRow.addComponents(ButtonBuilder.from(comp).setDisabled(true));
        return;
      }

      // CASE 2: results button
      if (
        comp.type === ComponentType.Button &&
        customId &&
        isResultsButton(customId)
      ) {
        newRow.addComponents(ButtonBuilder.from(comp).setDisabled(true));
        return;
      }

      newRow.addComponents(comp);
    });

    return newRow;
  });

  try {
    await message.edit({ components: newRows });
  } catch (err) {
    console.error("[DISABLE][MATCH] MESSAGE EDIT FAILED:", err);
  }
}

module.exports = { disableMatchComponents };
