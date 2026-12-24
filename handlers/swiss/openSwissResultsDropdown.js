const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");
const { getOpenEventId } = require("../../utils/getOpenEventId");
const { getPhaseSlots } = require("../../utils/eventPickemConfig");
const {
  MAX_SELECT_ROWS,
  resultFormSlots,
  resultSlotCustomId,
  resultUnsupportedNote,
  slotLabel,
  slotWording,
} = require("../../utils/phaseFormRows");
const { getCurrentSwissResults } = require("../../utils/swissRepository");
const { loadEventTeamNames } = require("../../utils/loadEventTeams");
const {
  replyGuildOnly,
} = require("../../utils/interactionGuards");

// HELPERS

function chunk(array, size = 25) {
  const out = [];
  for (let i = 0; i < array.length; i += size) {
    out.push(array.slice(i, i + size));
  }
  return out;
}

// UI BUILDER

// GDZIE W `cur` LEZY STAN DANEGO SLOTU. getCurrentSwissResults oddaje pola
// `x3_0`, `x0_3` i `adv` - ostatnie pod skrocona nazwa, wiec klucza slotu nie
// da sie uzyc wprost. Mapa jest tu po to, zeby to jedno rozjechanie nazw
// stalo w jednym miejscu, a nie w trzech odwolaniach rozsypanych po funkcji.
// Tego, ze kazdy slot formularza ma tu swoje pole, pilnuje test.
const STATE_FIELDS = {
  x3_0: "x3_0",
  x0_3: "x0_3",
  advancing: "adv",
};

// NAPISY SLOTOW DOMYSLNYCH - co do znaku te same, co przed przejsciem na
// sloty. Admin oglada ten formularz przy kazdym etapie i deklaracja nie jest
// powodem, zeby mu zmieniac napisy. Slot ZADEKLAROWANY mowi wlasna etykieta.
const PLACEHOLDERS = {
  x3_0: "3-0",
  x0_3: "0-3",
  advancing: "Awans",
};

const LINIE = {
  x3_0: "🔥 3-0",
  x0_3: "💀 0-3",
  advancing: "🚀 Awans",
};

// `sloty` pochodzą z konfiguracji eventu. Przy wynikach limit działa jak
// maksimum, nie jak liczba wymagana - admin wpisuje wynik etapami.
function buildSwissComponents(stageLabel, stageDb, teams, cur, sloty) {
  const { doFormularza, bezObslugi } = resultFormSlots(sloty, "swiss");

  const wpisane = doFormularza.map((slot) => {
    const stan = cur[STATE_FIELDS[slot.klucz]] || [];
    const limit = Number(slot.limit);

    return {
      slot,
      stan,
      limit,
      zostalo: Math.max(0, limit - stan.length),
    };
  });

  const used = new Set(
    wpisane
      .flatMap((w) => w.stan)
      .map((t) => String(t).toLowerCase()),
  );

  const baseOptions = teams
    .filter((t) => !used.has(String(t).toLowerCase()))
    .map((t) => ({ label: t, value: t }));

  const optionChunks = chunk(baseOptions, 25);

  const przyciskZatwierdz = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`confirm_official_swiss_results:${stageDb}`)
      .setLabel("✅ Zatwierdź (dopisz)")
      .setStyle(ButtonStyle.Success),
  );

  // ILE WIERSZY TO NAPRAWDE JEST. Ten formularz jako jedyny STRONICUJE opcje:
  // przy wiecej niz 25 druzynach kazdy slot dostaje po wierszu na strone,
  // wiec wierszy jest tyle, co slotow RAZY strony. Dotad nikt tego nie
  // liczyl - przy 26 druzynach wychodzilo 3x2+1 = 7 wierszy, Discord odrzucal
  // cala wiadomosc i admin dostawal goly komunikat "Blad podczas otwierania".
  // Dzis zaden roster nie ma tylu druzyn, ale jeden import dzieli nas od tego
  // stanu, a formularz ma wtedy POWIEDZIEC, co jest nie tak.
  if (doFormularza.length * optionChunks.length > MAX_SELECT_ROWS) {
    const embed = new EmbedBuilder()
      .setTitle(`📌 Oficjalne wyniki – SWISS ${stageLabel.toUpperCase()}`)
      .setDescription(
        `⚠️ Tego etapu nie da się wpisać na Discordzie: **${teams.length}** ` +
          `drużyn to **${optionChunks.length}** strony opcji na każdy ` +
          `z **${doFormularza.length}** slotów, a Discord przyjmuje ` +
          `najwyżej **${MAX_SELECT_ROWS}** listy wyboru w wiadomości.\n\n` +
          "Wynik wpiszesz w panelu administratora na stronie.",
      )
      .setColor("#ff4d4d");

    return { embed, components: [] };
  }

  const components = [];

  for (const { slot, zostalo } of wpisane) {
    const label = slotWording(slot, PLACEHOLDERS) ?? slotLabel(slot);
    const customId = resultSlotCustomId("swiss", slot.klucz);

    optionChunks.forEach((opts, idx) => {
      components.push(
        new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(`${customId}:${stageDb}:p${idx}`)
            .setPlaceholder(
              zostalo > 0
                ? `${label} (część ${idx + 1})`
                : `${label} uzupełnione`,
            )
            .setMinValues(0)
            .setMaxValues(zostalo > 0 ? Math.min(zostalo, opts.length) : 1)
            .setDisabled(zostalo === 0)
            .addOptions(opts),
        ),
      );
    });
  }

  components.push(przyciskZatwierdz);

  const ostrzezenie = resultUnsupportedNote(bezObslugi);

  const embed = new EmbedBuilder()
    .setTitle(`📌 Oficjalne wyniki – SWISS ${stageLabel.toUpperCase()}`)
    .setDescription(
      [
        "Ustawiaj wyniki **inkrementalnie**:",
        ...wpisane.map(({ slot, stan, limit }) => {
          const nazwa = slotWording(slot, LINIE) ?? slotLabel(slot);

          return `• ${nazwa}: ${stan.length}/${limit} – ${stan.join(", ") || "—"}`;
        }),
        "",
        "Po wyborze kliknij **Zatwierdź (dopisz)**.",
        ...(ostrzezenie ? ["", ostrzezenie] : []),
      ].join("\n"),
    )
    .setColor("#ff4d4d");

  return { embed, components };
}

// HANDLER

module.exports = async function openSwissResultsDropdown(
  interaction,
  _client, // ignorujemy drugi parametr z routera
) {
  try {
    if (!interaction.guildId) {
      return replyGuildOnly(interaction);
    }

    // 🔥 Stage zawsze wyciągamy z customId
    const match = String(interaction.customId).match(/stage([123])/);
    const stage = match ? `stage${match[1]}` : null;

    if (!stage) {
      return interaction.reply({
        content: "❌ Nieprawidłowy etap Swiss.",
        ephemeral: true,
      });
    }

    const stageDb = stage;
    const stageLabel = stage;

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

      if (!eventId) {
        return interaction.editReply({
          content: "❌ Nie znaleziono aktywnego eventu.",
        });
      }
      const cur = await getCurrentSwissResults(pool, guildId, eventId, stageDb);

      const sloty = await getPhaseSlots(pool, guildId, eventId, stageDb);

      const { embed, components } = buildSwissComponents(
        stageLabel,
        stageDb,
        teams,
        cur,
        sloty,
      );

      await interaction.editReply({
        embeds: [embed],
        components,
      });
    });
  } catch (err) {
    logError("interaction", "openSwissResultsDropdown failed", {
      message: err.message,
      stack: err.stack,
    });

    if (!interaction.replied && !interaction.deferred) {
      return interaction.reply({
        content: "❌ Błąd podczas otwierania wyników Swiss.",
        ephemeral: true,
      });
    }
  }
};

module.exports.buildSwissComponents = buildSwissComponents;
