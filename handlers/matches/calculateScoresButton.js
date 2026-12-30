// handlers/calculateScoresButton.js
const calculateScores = require("./calculateScores");

module.exports = async function calculateScoresButton(interaction, client) {
  const guildId = interaction.guildId;

  if (!guildId) {
    throw new Error("calculateScoresButton called without guildId");
  }

  // eventId świadomie null: calculateScores samo ustala event (aktywny, a gdy
  // go nie ma - ostatni z meczami). Wcześniej stała tu zmienna `eventId`,
  // która nigdy nie została zadeklarowana, więc przycisk wywracał się na
  // ReferenceError i nie działał w ogóle. Zniknął też otaczający withGuild:
  // calculateScores otwiera własny kontekst gildii, więc opakowanie tylko
  // dokładało drugie zapytanie do puli.
  // Odpowiedź trzeba odłożyć PRZED liczeniem: przeliczenie całego turnieju
  // nie mieści się w trzysekundowym oknie Discorda. Panel administratora
  // odkłada ją sam, zanim wywoła ten uchwyt, i wtedy ten warunek nic nie robi.
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ ephemeral: true });
  }

  const wynik = await calculateScores(guildId, null);

  // Dalej wyłącznie editReply. Wcześniej stało tu `if (replied || deferred)
  // return;`, co z panelu wychodziło po cichu: punkty się nie przeliczały, a
  // panel dopisywał swoje "Akcja została wykonana", więc ostrzeżenie o
  // zarchiwizowanym turnieju nie docierało do nikogo.
  if (wynik?.skipped) {
    // Zasady punktacji map zmieniły się po IEM Cologne 2026, więc
    // przeliczenie przepisałoby zamknięty ranking.
    await interaction.editReply({
      content:
        `⚠️ Turniej **${wynik.eventName}** jest zarchiwizowany — punkty NIE zostały przeliczone.\n` +
        "Zasady punktacji map zmieniły się po jego zakończeniu, więc przeliczenie zmieniłoby " +
        "zamknięty ranking. Aby zrobić to świadomie, najpierw cofnij archiwizację.",
    });
    return;
  }

  await interaction.editReply({
    content: "✅ Punkty zostały przeliczone",
  });
};
