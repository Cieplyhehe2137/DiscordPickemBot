// Punkt wejscia API dla hostingu Plesk (rozszerzenie Node.js).
//
// To jest DRUGI sposob uruchomienia tego samego server/app.js - obok
// server/index.js. Plesk startuje wlasny proces i PM2 o nim nie wie, wiec
// restart PM2 konczy sie sukcesem i nie zmienia niczego: strona dalej dostaje
// stary kod. Restart tego procesu robi sie w Plesku (Restart App) albo przez
// `touch tmp/restart.txt`.
//
// ecosystem.config.js nie opisuje zadnego z tych dwoch wejsc, tylko bota.
// Wpis "pickembot-server" na server/index.js tam kiedys stal, ale byl
// nieuzywany, odkad API przejal Plesk, i zostal usuniety. Dopisanie
// ktoregokolwiek z nich z powrotem kazaloby PM2 uruchomic DRUGI serwer na tym
// samym porcie, co Plesk.

(async () => {
  try {
    const { httpServer } = await import("./server/app.js");

    const PORT = Number(process.env.PORT || 3301);

    httpServer.listen(PORT, () => {
      console.log(`[WEB] API server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("[WEB] Failed to start API:", error);
    process.exit(1);
  }
})();