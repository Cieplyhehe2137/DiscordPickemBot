// utils/requireGuild.js
//
// Odrzucenie akcji wywolanej poza serwerem - w rozmowie prywatnej
// z botem `interaction.guildId` jest nullem, a caly dalszy kod zaklada,
// ze guild jest.
//
// Zwraca `false`, gdy akcja ma sie zatrzymac, i sama wysyla odpowiedz -
// dlatego wywolania wygladaja tak: `if (!requireGuild(interaction)) return;`
//
// `.catch(() => {})` przy reply jest celowe: jesli interakcja juz wygasla
// albo zostala odpowiedziana, nie chcemy drugiego bledu zamiast pierwszego.
// Odpowiedz jest tu uprzejmoscia, a nie warunkiem zatrzymania akcji.
//
// Bylo w trzech kopiach w handlers/matches.

module.exports = function requireGuild(interaction) {
  if (!interaction.guildId) {
    interaction
      .reply({
        content: "❌ Ta akcja działa tylko na serwerze.",
        ephemeral: true,
      })
      .catch(() => {});

    return false;
  }

  return true;
};
