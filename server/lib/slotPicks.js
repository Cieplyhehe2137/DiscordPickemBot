// Dostep do utils/slotPicks.js z modulow ESM serwera.
//
// Ksztalt zapisu typow opisuje JEDEN plik - utils/slotPicks.js. Jest
// modulem CJS, bo czyta z niego takze bot, a serwer jest ESM. Ten plik to
// tylko przejscie miedzy jednym a drugim, zeby nie bylo dwoch opisow tego
// samego zapisu.
//
// DLACZEGO NIE WSTRZYKNIECIE - powod ten sam co w server/lib/doubleElimPicks.js
// i server/lib/topPercent.js: to czyste funkcje bez stanu, ktorych zaden test
// nie podmienia, wiec przeciaganie ich przez kolejne przeskoki wstrzykniec
// dolozyloby halasu i nie dalo niczego w zamian.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const {
  COMPAT_COLUMNS,
  PHASE_FAMILY,
  createPickStore,
  pickStoreFor,
  pickStoreForFamily,
} = require("../../utils/slotPicks");

export {
  COMPAT_COLUMNS,
  PHASE_FAMILY,
  createPickStore,
  pickStoreFor,
  pickStoreForFamily,
};
