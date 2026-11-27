// Konfiguracja lintera dla BOTA - te same reguly, co na serwerze.
//
// PO CO. Serwer ma `npm run lint` z regula no-undef od czasu rozbijania
// app.js, bo to jedyna kontrola, ktora widzi STATYCZNIE zmienna poza
// zasiegiem. Bot nie mial lintera wcale - i to nie jest teoretyczny brak.
// Pierwsze uruchomienie tej konfiguracji na handlerach znalazlo jedenascie
// takich miejsc w trzech plikach, w tym cala niedzialajaca komende:
//
//   handlers/admin/confirmEndPickem.js    piec razy bare logWarn/logInfo/
//                                         logError przy `const logger = ...`,
//                                         czyli ReferenceError na pierwszym
//                                         logu NORMALNEJ sciezki - przycisk
//                                         "potwierdz zakonczenie typowania"
//                                         nie dzialal dla nikogo;
//   handlers/teams/teamsDeleteConfirm.js  blok catch z kopia sciezki sukcesu
//                                         na zmiennych spoza zasiegu;
//   utils/teamsStore.js                   bare logInfo w migracji teams.json.
//
// Zadnego z nich nie wylapaly testy, bo 118 handlerow bota nie ma testow -
// kazdy potrzebuje atrapy interakcji Discorda.
//
// NO-UNUSED-VARS BYLO TU WYLACZONE I JUZ NIE JEST. Powodem bylo 56 trafien
// w 35 plikach, z czego 50 to ta sama rzecz: plik bral `{ logInfo, logWarn,
// logError }`, a uzywal jednego z nich. Nic z tego nie psulo sie w dzialaniu,
// wiec regula zostala wyciszona, zeby ostrzezenie, ktorego nikt nie czyta,
// nie uczylo ignorowania wyjscia lintera.
//
// Te 56 nazw zostalo usunietych, a regula wlaczona - bo wyciszenie dzialalo
// w obie strony: ukrywalo tez `const username = interaction.user.username`
// w handlers/playoffs/submitPlayoffsResultsDropdown.js i cala martwa funkcje
// formatTimeLeft w commands/setDeadline.js. Dopoki regula milczy, nie ma
// czym odroznic nieszkodliwej nazwy od zapomnianej roboty.
//
// Reguly nie ma po co powtarzac tutaj: przychodzi z konfiguracji serwera
// razem z no-undef.
//
// LINTER BIERZE SIE Z server/node_modules. Korzen repozytorium nie ma zadnych
// devDependencies i nie dokladam ich dla dwoch regul: serwer i tak musi byc
// zainstalowany, zeby API dzialalo, a eslint stoi tam od dawna.

import bazowa from "./server/tools/noUndef.config.mjs";

export default [
  // Co NIE jest kodem bota. server/ i web/ maja wlasne lintery i wlasne
  // reguly; reszta to katalogi, ktore nie sa zrodlem.
  {
    ignores: [
      "node_modules/**",
      "server/**",
      "web/**",
      "archiwum/**",
      "backup/**",
      "logs/**",
      "data/**",
      ".claude/**",
    ],
  },

  ...bazowa,
];
