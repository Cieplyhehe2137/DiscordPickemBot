// utils/canManageGuild.js
//
// DRUGA z dwóch kontroli uprawnień w tym bocie - szersza: Administrator
// ALBO Zarządzanie serwerem.
//
// Pierwsza stoi w utils/isAdmin.js i wymaga samego Administratora.
//
// PO CO OSOBNY PLIK, A NIE JEDNA FUNKCJA. Te dwie kontrole wyglądały na
// duplikat tej samej rzeczy - trzynaście kopii szerszej i dziesięć węższej,
// rozsianych po handlerach. Nie są duplikatem: różnią się tym, KTO wejdzie.
// Scalenie ich w jedną funkcję albo odebrałoby dostęp osobom z samym
// "Zarządzaniem serwerem", albo rozdałoby go tam, gdzie wymagany jest
// Administrator. Jedno i drugie po cichu, bo żaden test nie ma takiej
// osoby pod ręką.
//
// PUŁAPKA, KTÓRA BYŁA TU NAPRAWDĘ. Trzy handlery blokady meczu
// (matchLockManager, matchLockSelect, matchLockSet) nazywały tę szerszą
// kontrolę `isAdmin` - identycznie jak kontrolę węższą obok. Ktokolwiek
// scalałby duplikaty po nazwie, zacieśniłby uprawnienia do blokowania
// meczów i dowiedziałby się o tym od kogoś, komu przestał działać przycisk.
// Dlatego szersza kontrola nosi teraz wszędzie nazwę `hasAdminPerms`,
// a `isAdmin` znaczy wyłącznie "sam Administrator".
//
// Zwraca Boolean, nie undefined: `memberPermissions` jest nullem
// w rozmowie prywatnej, a `?.has()` dałoby wtedy undefined. Wszystkie
// wywołania stoją w `if (!hasAdminPerms(...))`, więc dla nich to bez
// różnicy - ale funkcja zwracająca raz boolean, raz undefined to pułapka
// dla następnego wywołania, które porówna wynik wprost.

const { PermissionFlagsBits } = require("discord.js");

module.exports = function hasAdminPerms(interaction) {
  if (!interaction) return false;

  const perms = interaction.memberPermissions;

  return Boolean(
    perms?.has(PermissionFlagsBits.Administrator) ||
      perms?.has(PermissionFlagsBits.ManageGuild),
  );
};
