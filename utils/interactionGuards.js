// utils/interactionGuards.js
//
// Odmowy, które bot wysyła, zanim w ogóle zacznie cokolwiek robić: "to działa
// tylko na serwerze" i "nie masz uprawnień".
//
// ZASTANE
//
// Oba zdania były wpisane z palca w każdym handlerze z osobna - i rozjechały
// się tak, jak rozjeżdża się wszystko, co trzeba poprawić w 50 miejscach naraz.
// Jedna odmowa, siedem brzmień:
//
//   "Ta akcja działa tylko na serwerze."            (27x)
//   "Ta funkcja działa tylko na serwerze (nie w DM)." (5x)
//   "Ta akcja działa tylko na serwerze (nie w DM)."   (2x)
//   "Ta funkcja działa tylko na serwerze."            (2x)
//   "Ta komenda działa tylko na serwerze (nie w DM)." (2x)
//   "Operacja dostępna tylko na serwerze."            (1x)
//   "Ta komenda działa tylko na serwerze."            (1x)
//
// Druga odmowa, dwa brzmienia i dwa różne emoji:
//
//   "⛔ Tylko administracja."  (21x)
//   "❌ Brak uprawnień."       (8x)
//
// Czyli: kliknięcie dwóch różnych przycisków w tym samym panelu dawało tę samą
// odmowę napisaną inaczej. Nikt tego nie zepsuł - po prostu nikt nie mógł
// poprawić jednego zdania w 29 plikach i trafić za każdym razem tak samo.
//
// CZEGO TU NIE MA
//
// Odmów, które nazywają KONKRETNĄ akcję albo uprawnienie:
//
//   "Tylko administrator może przywracać backup."
//   "Tylko administracja może ustawiać oficjalne wyniki."
//   "Brak uprawnień (Administrator / Zarządzanie serwerem)."
//   "Nie masz uprawnień do utworzenia panelu."
//
// Te niosą informację, której nie da się odtworzyć ze wspólnego zdania, więc
// zostały tam, gdzie były. To nie są warianty tego samego tekstu.
//
// Poza zasięgiem zostały też trzy handlery, które na DM milczą celowo
// (`if (!interaction.guildId) return;`, bez żadnej odpowiedzi) oraz dwa, które
// zamiast odpowiadać edytują wiadomość przez interaction.update i czyszczą
// komponenty. To inna mechanika, nie inne brzmienie.
//
// EPHEMERAL
//
// `ephemeral: true` jest w discord.js 14 oznaczone jako przestarzałe na rzecz
// `flags: MessageFlags.Ephemeral`, ale w tym repo stoi w 353 miejscach i działa.
// Tutaj zostaje dokładnie to, co było w miejscach wywołania - zamiana to osobna
// robota na cały projekt, nie skutek uboczny sprzątania tekstów.

const GUILD_ONLY = "❌ Ta akcja działa tylko na serwerze (nie w DM).";
const ADMIN_ONLY = "⛔ Tylko administracja.";

// Zwraca obietnicę z interaction.reply - miejsca wywołania robią `return`,
// tak samo jak przed zmianą.
function replyGuildOnly(interaction) {
  return interaction.reply({
    content: GUILD_ONLY,
    ephemeral: true,
  });
}

function replyAdminOnly(interaction) {
  return interaction.reply({
    content: ADMIN_ONLY,
    ephemeral: true,
  });
}

module.exports = {
  GUILD_ONLY,
  ADMIN_ONLY,
  replyGuildOnly,
  replyAdminOnly,
};
