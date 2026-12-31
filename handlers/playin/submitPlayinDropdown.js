// handlers/playin/submitPlayinDropdown.js

const { withGuild } = require("../../utils/guildContext");
const { logInfo, logger } = require("../../utils/logger");
const {
  assertPredictionsAllowed,
  assertPickemOpen,
} = require("../../utils/protectionsGuards");

const {
  getDraft,
  setDraft,
  clearDraft,
} = require("../../utils/predictionDraftCache");

const { loadEventTeamNames } = require("../../utils/loadEventTeams");
const { getOpenEventId } = require("../../utils/getOpenEventId");
const { pickStoreForFamily } = require("../../utils/slotPicks");

const { parametryZapisu } = pickStoreForFamily("playin");

const {
  getPhaseLimits,
  getPhaseSlots,
  sprawdzTyp,
} = require("../../utils/eventPickemConfig");

const { druzyny } = require("../../utils/odmiana");
const {
  replyGuildOnly,
} = require("../../utils/interactionGuards");

const NAMESPACE = "playin";

const getCache = (key) => getDraft(NAMESPACE, key);
const setCache = (key, data) => setDraft(NAMESPACE, key, data);

// HANDLER

module.exports = async (interaction) => {
  const guildId = interaction.guildId;
  const userId = interaction.user?.id;

  if (!guildId) {
    return replyGuildOnly(interaction);
  }

  if (!userId) return;

  const username = interaction.user.username;
  const displayName = interaction.member?.displayName || username;
  const cacheKey = `${guildId}:${userId}`;

  // SELECT MENU

  if (
    interaction.isStringSelectMenu() &&
    interaction.customId === "playin_select"
  ) {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({
        ephemeral: true,
      });
    }

    // PHASE GATE

    const gate = await assertPredictionsAllowed({
      guildId,
      kind: "PLAYIN",
    });

    if (!gate.allowed) {
      return interaction.editReply({
        content:
          gate.message ||
          "❌ Typowanie fazy Play-In jest aktualnie niedostępne.",
      });
    }

    // EVENT-BOUND DRAFT

    const draft = getCache(cacheKey);

    if (!draft || !draft.eventId) {
      return interaction.editReply({
        content:
          "❌ Ten formularz Pick'Em nie jest już aktualny.\n" +
          "Otwórz najnowszy panel Play-In.",
      });
    }

    // CHECK CURRENT EVENT

    return withGuild(interaction, async ({ pool, guildId }) => {
      const currentEventId = await getOpenEventId(pool, guildId);

      if (!currentEventId) {
        return interaction.editReply({
          content: "❌ Nie znaleziono aktywnego eventu.",
        });
      }

      if (Number(draft.eventId) !== Number(currentEventId)) {
        clearDraft(NAMESPACE, cacheKey);

        return interaction.editReply({
          content:
            "❌ Ten formularz pochodzi z poprzedniego eventu.\n" +
            "Otwórz najnowszy panel Pick'Em.",
        });
      }

      const values = (interaction.values || []).map(String);

      const limity = await getPhaseLimits(
        pool,
        guildId,
        currentEventId,
        "playin",
      );

      if (values.length !== limity.teams) {
        return interaction.editReply({
          content:
            `❌ Musisz wybrać **dokładnie ${limity.teams} ` +
            `${druzyny(limity.teams)}**.`,
        });
      }

      if (new Set(values).size !== values.length) {
        return interaction.editReply({
          content: "❌ Drużyny nie mogą się powtarzać.",
        });
      }

      // SAVE DRAFT

      setCache(cacheKey, {
        eventId: draft.eventId,
        teams: values,
      });

      logger.debug("submit", "Play-In dropdown updated", {
        guildId,
        eventId: draft.eventId,
        userId,
        count: values.length,
        teams: values,
      });

      return interaction.editReply({
        content:
          `✅ Wybór **${limity.teams} ${druzyny(limity.teams)}** zapisany.\n` +
          "Kliknij **Zatwierdź typy**, aby zapisać Pick'Em.",
      });
    });
  }

  if (!interaction.isButton() || interaction.customId !== "confirm_playin") {
    return;
  }

  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({
      ephemeral: true,
    });
  }

  return withGuild(interaction, async ({ pool, guildId }) => {
    // PHASE GATE

    const gate = await assertPickemOpen({
      pool,
      guildId,
      kind: "PLAYIN",
    });

    if (!gate.allowed) {
      return interaction.editReply({
        content:
          gate.message ||
          "❌ Typowanie fazy Play-In jest aktualnie niedostępne.",
      });
    }

    const draft = getCache(cacheKey);

    if (!draft || !draft.eventId) {
      return interaction.editReply({
        content:
          "❌ Ten formularz Pick'Em nie jest już aktualny.\n" +
          "Otwórz najnowszy panel Play-In.",
      });
    }

    const picked = draft.teams;

    if (!Array.isArray(picked)) {
      return interaction.editReply({
        content: "❌ Musisz najpierw wybrać drużyny.",
      });
    }

    const currentEventId = await getOpenEventId(pool, guildId);

    if (!currentEventId) {
      return interaction.editReply({
        content: "❌ Nie znaleziono aktywnego eventu.",
      });
    }

    // EVENT CONSISTENCY

    if (Number(draft.eventId) !== Number(currentEventId)) {
      clearDraft(NAMESPACE, cacheKey);

      return interaction.editReply({
        content:
          "❌ Ten formularz pochodzi z poprzedniego eventu.\n" +
          "Otwórz najnowszy panel Pick'Em.",
      });
    }

    // LICZBA DRUŻYN

    // Sprawdzane dopiero tutaj, bo limit należy do eventu - wcześniej nie
    // wiadomo jeszcze, którego eventu dotyczy ten formularz.
    const limity = await getPhaseLimits(
      pool,
      guildId,
      currentEventId,
      "playin",
    );

    // Sloty do walidacji: bez nich zadeklarowany slot POCHODNY bylby
    // WYMAGANY, czyli faza nie dalaby sie wyslac - a `unikalnosc` i wlasne
    // etykiety slotow byly na tej sciezce martwe.
    const sloty = await getPhaseSlots(
      pool,
      guildId,
      currentEventId,
      "playin",
    );

    const wynik = sprawdzTyp("playin", limity, { teams: picked }, sloty);

    if (!wynik.ok) {
      return interaction.editReply({ content: `❌ ${wynik.blad}` });
    }

    // ACTIVE TEAMS

    const teamNames = await loadEventTeamNames(pool, {
      eventId: currentEventId,
      guildId,
      order: "name",
    });
    const allowed = new Set(teamNames);

    const invalid = picked.filter((team) => !allowed.has(team));

    if (invalid.length) {
      return interaction.editReply({
        content:
          `❌ Nieznane lub nieaktywne drużyny: ` + `**${invalid.join(", ")}**`,
      });
    }

    // SAVE

    const teamsString = picked.join(", ");

    await pool.query(
      `
      INSERT INTO playin_predictions (
        guild_id,
        event_id,
        user_id,
        username,
        displayname,
        picks,
        teams,
        active,
        submitted_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)

      ON DUPLICATE KEY UPDATE
        event_id     = VALUES(event_id),
        picks        = VALUES(picks),
        teams        = VALUES(teams),
        displayname  = VALUES(displayname),
        active       = 1,
        submitted_at = CURRENT_TIMESTAMP
      `,
      [
        guildId,
        currentEventId,
        userId,
        username,
        displayName,

        // Typ idzie do `picks` pod kluczem slotu, a stara kolumna `teams`
        // jest dalej wypelniana - patrz naglowek utils/slotPicks.js.
        ...parametryZapisu({ teams: picked }),
      ],
    );

    clearDraft(NAMESPACE, cacheKey);

    logInfo("submit", "Play-In predictions saved", {
      guildId,
      eventId: currentEventId,
      userId,
      teams: teamsString,
    });

    return interaction.editReply({
      content: "✅ Twoje typy Play-In zostały zapisane!",
    });
  });
};
