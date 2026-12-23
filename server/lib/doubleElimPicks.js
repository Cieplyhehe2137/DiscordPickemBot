// Dostęp do utils/doubleElimPicks.js z modułów ESM serwera.
//
// Kształt zapisu typów fazy Double Elimination opisuje JEDEN plik -
// utils/doubleElimPicks.js. Jest modułem CJS, bo czyta z niego także bot,
// a serwer jest ESM. Ten plik to tylko przejście między jednym a drugim,
// żeby nie było dwóch opisów tego samego zapisu.
//
// DLACZEGO NIE WSTRZYKNIĘCIE. Trasy dostają zależności od app.js i pilnuje
// tego `npm run deps` - ale ma to sens dla rzeczy, które test podmienia:
// puli połączeń, zegara, czytania bazy. Tutaj chodzi o czyste funkcje bez
// stanu, więc przeciąganie ich przez cztery przeskoki wstrzyknięć
// (app.js → matchOps → publicMatches → matchExact) dołożyłoby hałasu
// w czterech plikach i nie dałoby niczego w zamian.
//
// Ten sam wzorzec stoi w server/lib/topPercent.js.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const {
  KOLUMNY_ZGODNOSCI,
  KOLUMNY_SQL,
  POLA_ODCZYTU,
  czytajTypy,
  grupyTypow,
  wartosciZapisu,
  parametryZapisu,
} = require("../../utils/doubleElimPicks");

export {
  KOLUMNY_ZGODNOSCI,
  KOLUMNY_SQL,
  POLA_ODCZYTU,
  czytajTypy,
  grupyTypow,
  wartosciZapisu,
  parametryZapisu,
};
