// handlers/matches/matchAddCancel.js
//
// Ten plik byl kopia matchAddTeamBSelect.js razem z naglowkiem i importem,
// wiec przycisk "Anuluj" wolal onTeamBSelect - funkcje DODAJACA mecz.
// onTeamBSelect czyta `interaction.values[0]`, a przycisk nie ma `values`,
// wiec klikniecie konczylo sie bledem zamiast anulowaniem. Ten sam customId
// nosi tez przycisk "Zakoncz" na wierszu po dodaniu meczu.
const { onCancel } = require("./matchAddFlow");
module.exports = onCancel;
