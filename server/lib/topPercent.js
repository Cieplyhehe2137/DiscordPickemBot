// Mostek do jednej formuły „TOP X%".
//
// Sama formuła i jej uzasadnienie stoją w utils/playerStats.js. Tutaj jest
// tylko przejście przez granicę modułów: `utils/` to CommonJS (wymaga go bot),
// a `server/` to ESM. Bez tego pliku serwer musiałby mieć własną kopię - i tak
// właśnie powstał rozjazd, który ten plik kończy.
//
// DLACZEGO MOSTEK, A NIE WSTRZYKNIĘCIE. Trasy dostają moduły z `utils/`
// wstrzyknięte przez server/app.js i to zostaje bez zmian. Ale formuły
// potrzebują też BIBLIOTEKI (lib/allTime.js, lib/playerHistory.js), które
// nikt nie rejestruje i nie ma im czego wstrzyknąć. Przeciąganie zależności
// przez ich wywołujących byłoby więcej kodu niż te trzy linijki.
//
// To ten sam zabieg, co w server/app.js i server/index.js - jedyne dwa
// miejsca w tym projekcie, które także sięgają z ESM-u po CommonJS.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const { topPercent } = require("../../utils/playerStats.js");
