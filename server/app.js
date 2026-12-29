import express from "express";
import cors from "cors";
import { pool } from "./db.js";
import { buildAllowedOrigins, createOriginCheck } from "./lib/origin.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { resolveSessionSecret } from "./lib/loginSecurity.js";
import { registerGuildRoutes } from "./routes/guilds.js";
import { registerPublicPickemRoutes } from "./routes/publicPickem.js";
import { registerPhaseResultRoutes } from "./routes/phaseResults.js";
import { registerEventAdminRoutes } from "./routes/eventAdmin.js";
import { registerPublicOverviewRoutes } from "./routes/publicOverview.js";
import { createGuildInfo } from "./lib/guildInfo.js";
import { createParticipantQueries } from "./lib/participants.js";
import { buildPublicMatch } from "./lib/publicMatch.js";
import { toWebMessage } from "./lib/messages.js";
import { parseCsvPick } from "./lib/picks.js";
import { buildMatchesWithPickSql } from "./lib/matchQueries.js";
import { createFrozenPhases } from "./lib/frozenPhases.js";
import { createPredictionGate } from "./lib/predictionGate.js";
import { createBackupFiles } from "./lib/backupFiles.js";
import { createGuildBackupTools } from "./lib/guildBackup.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerVisitRoutes } from "./routes/visits.js";
import { registerPickemConfigRoutes } from "./routes/pickemConfig.js";
import { registerEventTeamsRoutes } from "./routes/eventTeams.js";
import { registerResultProposalRoutes } from "./routes/resultProposals.js";
import { registerMatchOpsRoutes } from "./routes/matchOps.js";
import {
  ADMINISTRATOR_PERMISSION,
  hasAdminPermission as checkAdminPermission,
  isGuildMember,
  requireGuildAdmin as guildAdminGate,
} from "./lib/permissions.js";
import { registerEventRoutes } from "./routes/events.js";
import { registerPublicEventRoutes } from "./routes/publicEvents.js";
import { registerPublicMatchRoutes } from "./routes/publicMatches.js";
import { registerMyPicksRoutes } from "./routes/myPicks.js";
import { registerMatchExactRoutes } from "./routes/matchExact.js";
import { registerPlayerProfileRoutes } from "./routes/playerProfile.js";
import { registerAdminUserRoutes } from "./routes/adminUsers.js";
import { registerAdminUserPickRoutes } from "./routes/adminUserPicks.js";
import { registerAdminUserPhasePickRoutes } from "./routes/adminUserPhasePicks.js";
import { registerHeadToHeadRoutes } from "./routes/headToHead.js";
import { registerRivalsRoutes } from "./routes/rivals.js";
import { registerTeamRoutes } from "./routes/teams.js";
import { registerScoringRoutes } from "./routes/scoring.js";
import { registerAllTimeRoutes } from "./routes/allTime.js";
import { registerUpsetsRoutes } from "./routes/upsets.js";
import { registerPlayerCareerRoutes } from "./routes/playerCareer.js";
import { registerMvpRoutes } from "./routes/mvp.js";
import { registerOutcomeRoutes } from "./routes/outcome.js";
import { registerSwissPicksRoutes } from "./routes/swissPicks.js";
import { registerMapRoutes } from "./routes/maps.js";
import { registerEventStatsRoutes } from "./routes/eventStats.js";
import { registerPickStatsRoutes } from "./routes/pickStats.js";
import { registerActivityRoutes } from "./routes/activity.js";
import { registerGuildEventRoutes } from "./routes/guildEvents.js";
import { registerBackupRoutes } from "./routes/backups.js";
import { registerEventCleanupRoutes } from "./routes/eventCleanup.js";
import { registerMatchRoutes } from "./routes/matches.js";
import {
  assertSafeBackupFileName,
  safeFileBase,
  sqlEscape,
  validateCs2Score,
  validateSeriesMapOrder,
} from "./lib/validation.js";
import { createRequire } from "module";
import dotenv from "dotenv";
import { loadEnvironment } from "./lib/env.js";

// Sciezki liczone wzgledem TEGO pliku, nie katalogu roboczego - inaczej
// konfiguracja zalezy od tego, kto uruchomil serwer. Szczegoly w lib/env.js.
const wczytanePliki = loadEnvironment(
  path.dirname(fileURLToPath(import.meta.url)),
  dotenv,
);

console.log("[ENV] pliki:", wczytanePliki.join(", "));
console.log("[ENV] DISCORD_CLIENT_ID:", process.env.DISCORD_CLIENT_ID);
console.log("[ENV] DISCORD_REDIRECT_URI:", process.env.DISCORD_REDIRECT_URI);
import http from "http";
import { Server } from "socket.io";
import session from "express-session";
import MySQLStoreFactory from "express-mysql-session";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const calculateScores = require("../handlers/matches/calculateScores");
// Stałe punktowe z korzenia repozytorium. Serwer jest modułem ESM, a rules/
// leży w pakiecie CommonJS - stąd createRequire, tak samo jak przy utils/
// i handlers/ wyżej. Kopia tych liczb w server/ byłaby drugim źródłem prawdy,
// czyli tym samym błędem, który ta trasa ma zlikwidować.
const SCORING = require("../rules/scoring");
const SCORING_HISTORY = require("../rules/scoringHistory");
const {
  assertPredictionsAllowed,
  normalizePhase,
} = require("../utils/protectionsGuards");
const guildRegistry = require("../utils/guildRegistry");
const teamsStore = require("../utils/teamsStore");
const matchesStore = require("../utils/matchesStore");
const recalculateMatchPoints = require("../services/recalculateMatchPoints");
const applyMatchResult = require("../services/applyMatchResult");
const { nextMatchNumber } = require("../utils/matchNumbers");
// emitDashboardRefresh było używane w /api/events/:slug/status, ale nigdy
// nie zostało zaimportowane - zmiana statusu turnieju zapisywała się w bazie,
// a potem wywalała się na ReferenceError i zwracała 500.
const { setIo, emitDashboardRefresh } = require("../utils/socket");
const resultProposalsStore = require("../utils/resultProposalsStore");
const { getResultProvider } = require("../utils/resultProviders");
const { runInTransaction } = require("../utils/runInTransaction");
// Dziennik działań administratora (tournament_audit_log). Do tej pory pisał
// do niego wyłącznie bot; serwer potrzebuje go od trasy wpisującej typ za
// gracza - to jedyne miejsce, którym da się zmienić czyjąś pozycję
// w klasyfikacji bez jego wiedzy.
const { logTournamentAction } = require("../utils/logTournamentAction");
const { parseMatchList } = require("../utils/parseMatchList");
const {
  percentageNumber,
} = require("../utils/playerStats");
const { loadPlayerEventStats } = require("../utils/playerEventStats");
const { getOpenEventId } = require("../utils/getOpenEventId");
const exportClassification = require("../handlers/admin/exportClassification");
const {
  loadEventTeamNames,
  loadAllGuildTeamNames,
  loadEventTeamRows,
} = require("../utils/loadEventTeams");
const { getCurrentSwissResults } = require("../utils/swissRepository");
const { getCurrentPlayoffs } = require("../utils/playoffsRepository");
const {
  getCurrentDoubleElimResults,
  saveDoubleElimResults,
} = require("../utils/doubleelimRepository");
const { getCurrentPlayinResults } = require("../utils/playinRepository");
const { maxMapsFromBo } = require("../utils/mapLabels");
const {
  getEventPickemConfig,
  setEventPickemConfig,
  deriveSlotResults,
  getPhaseLimits,
  getPhaseSlots,
  isDerivedSlot,
  pickableSlots,
  sprawdzTyp,
  // sprawdzWynik bylo wolane w czterech trasach zapisu wynikow fazy, ale nigdy
  // nie zostalo zaimportowane - kazdy taki zapis konczyl sie ReferenceError.
  sprawdzWynik,
  FAZY: FAZY_PICKEM,
} = require("../utils/eventPickemConfig");

const {
  phasesConfig: FAZY_PANELU_CONFIG,
  FAZA_PANELU,
} = require("../utils/pickemPanelBuilder");
const fs = require("fs");

const restoreBackup = require("../utils/restoreBackup");
const mysqldump = require("mysqldump");
const { logInfo, logWarn, logError } = require("../utils/logger");
const mysql2 = require("mysql2/promise");
const {
  getLockBeforeSec,
  isMatchStarted,
  isMatchLocked,
} = require("../utils/matchLock");

const {
  VALID_PHASES,
  parseDeadlineInput,
  findPanelForDeadline,
  findPanelForMatchDeadline,
  isPickDeadlinePassed,
  isMatchDeadlinePassed,
} = require("../utils/deadlineRepository");

const WEB_ORIGIN = process.env.WEB_ORIGIN || "http://localhost:5173";
const IS_PRODUCTION = process.env.NODE_ENV === "production";

// Front na osobnym hoście (np. Cloudflare Pages).
//
// Domyślne wdrożenie jest jednoprocesowe: Express serwuje web/dist pod tym
// samym adresem co /api, więc ciasteczko sesji jest same-site i CORS nie jest
// potrzebny. Rozdzielenie hostów wymaga trzech rzeczy naraz, bo przeglądarka
// odrzuci ciasteczko, jeśli którejkolwiek zabraknie:
//   - dopuszczenia originu frontu w CORS z credentials
//   - SameSite=None; Secure na ciasteczku
//   - HTTPS po stronie API
//
// SameSite=None zdejmuje ochronę, którą Lax daje przy CSRF, więc włączamy to
// wyłącznie jawną flagą, a nie przy okazji ustawienia WEB_ORIGIN.
const CROSS_ORIGIN_WEB = process.env.CROSS_ORIGIN_WEB === "1";

// WEB_ORIGIN przyjmuje listę po przecinku. Cloudflare Pages daje każdemu
// podglądowi własny adres <hash>.<projekt>.pages.dev, więc pojedynczy wpis
// nie wystarcza - WEB_ORIGIN_SUFFIX dopuszcza całą domenę projektu.
const ALLOWED_ORIGINS = buildAllowedOrigins(WEB_ORIGIN);

// WLASCICIEL BOTA (BOT_OWNER_ID)
//
// Id konta Discorda, ktore wchodzi do panelu kazdego OBSLUGIWANEGO serwera
// bez nadanego tam ADMINISTRATORA. Puste albo brak wpisu = wyjatku nie ma,
// czyli zachowanie sprzed tej zmiany. Powod i koszt opisuje blok
// "WLASCICIEL BOTA" w lib/permissions.js.
//
// Domkniete RAZ tutaj, bo requireGuildAdmin stoi przy 38 trasach i nie ma
// jak podawac tej konfiguracji przy kazdej z nich. Nazwy stalych sa te same,
// co importowane funkcje przed zmiana nazwy, wiec wszystkie obiekty
// wstrzykiwane do modulow tras dostaja juz wersje domknieta - bez ani jednej
// zmiany w tych modulach.
const BOT_OWNER_ID = String(process.env.BOT_OWNER_ID || "").trim();

// Lista z configow gildii, nie z bazy: to ona decyduje, ktore serwery bot
// faktycznie obsluguje. getAllGuildIds() czyta pliki raz i trzyma je
// w pamieci, wiec wolanie per zadanie nic nie kosztuje.
const isServedGuild = (guildId) =>
  guildRegistry
    .getAllGuildIds()
    .some((id) => String(id) === String(guildId));

const OWNER_OPTIONS = { botOwnerId: BOT_OWNER_ID, isServedGuild };

const hasAdminPermission = (user, guildId) =>
  checkAdminPermission(user, guildId, OWNER_OPTIONS);

const requireGuildAdmin = (resolveGuildId) =>
  guildAdminGate(resolveGuildId, OWNER_OPTIONS);

if (BOT_OWNER_ID) {
  console.log(
    `[AUTH] BOT_OWNER_ID ustawione - konto ${BOT_OWNER_ID} ma wstep do panelu ` +
      `kazdego obslugiwanego serwera bez ADMINISTRATORA`,
  );
}

// getKnownGuildInfo jest uzywane i tutaj, i w routes/publicOverview.js
const { getKnownGuildInfo } = createGuildInfo(guildRegistry);

// Uzywane i w trasach eventu, i w profilu gracza
const { findNameFromPicks, countParticipants, resolveDisplayName } =
  createParticipantQueries(pool);

const { getFrozenPhases } = createFrozenPhases({
  pool,
  phases: FAZY_PICKEM,
  normalizePhase,
});

const isAllowedOrigin = createOriginCheck({
  allowed: ALLOWED_ORIGINS,
  suffix: process.env.WEB_ORIGIN_SUFFIX,
});

// Pierwszy wpis zostaje adresem, na który wraca logowanie przez Discorda -
// podglądy Pages nie mogą tu trafić, bo redirect URI jest jeden i stały.
const PRIMARY_WEB_ORIGIN = ALLOWED_ORIGINS[0] || "http://localhost:5173";

// Ile backupów trzymamy na gildię. Zrzut to ~40 KB, więc 10 sztuk to
// pół megabajta - limit istnieje po to, żeby katalog nie rósł w nieskończoność
// przy adminie klikającym "Utwórz backup" przed każdą zmianą, a nie po to,
// żeby oszczędzać miejsce.
const BACKUP_RETENTION = Number(process.env.BACKUP_RETENTION) || 10;

const { listGuildBackups, pruneGuildBackups } = createBackupFiles({
  fs,
  path,
  guildRegistry,
  retention: BACKUP_RETENTION,
  logWarn,
});

// getDatabaseTablesAndColumns zostaje wewnatrz modulu - uzywa jej tylko
// createGuildBackup, a fabryka oddaje ja na potrzeby testu.
const { createGuildBackup } = createGuildBackupTools({
    mysql2,
    mysqldump,
    guildRegistry,
    path,
    sqlEscape,
    pruneGuildBackups,
  });

const app = express();

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) =>
      callback(
        isAllowedOrigin(origin) ? null : new Error("Origin niedozwolony"),
        isAllowedOrigin(origin),
      ),
    credentials: true,
  },
});

setIo(io);

io.on("connection", (socket) => {
  console.log("Frontend connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("Frontend disconnected:", socket.id);
  });
});

// Na produkcji aplikacja stoi za reverse proxy (Plesk/nginx kończy TLS i
// dopiero wewnętrznie odzywa się po HTTP). Bez tego Express widzi połączenie
// jako nieszyfrowane i express-session PRZY cookie.secure=true w ogóle nie
// ustawi ciasteczka sesji - logowanie po prostu przestaje działać, bez
// żadnego błędu w logach. Zaufanie ograniczone do pierwszego skoku (proxy
// hosta), żeby nie dało się podszyć nagłówkiem X-Forwarded-For z zewnątrz.
if (IS_PRODUCTION) {
  app.set("trust proxy", 1);
}

app.use(
  cors({
    origin: (origin, callback) =>
      isAllowedOrigin(origin)
        ? callback(null, true)
        : callback(new Error(`Origin niedozwolony: ${origin}`)),
    credentials: true,
  }),
);

app.use(express.json());

const MySQLStore = MySQLStoreFactory(session);

// Table is created manually (see migrations/README.md) rather than via
// createDatabaseTable, so schema changes stay reviewable like everything
// else touching the shared production database.
const sessionStore = new MySQLStore({ createDatabaseTable: false }, pool);

/*
 * JAK DŁUGO TRWA ZALOGOWANIE.
 *
 * Do 2026-11-30 nie było tu ani `maxAge`, ani `rolling`, co dawało dwa
 * niezależne powody do wylogowania:
 *
 *  1. Bez `maxAge` ciasteczko jest CIASTECZKIEM SESYJNYM - przeglądarka
 *     kasuje je przy zamknięciu. Wiersz w `sessions` żył dalej, tylko nikt
 *     nie miał już do niego klucza.
 *  2. Wiersz i tak wygasał po dobie (domyślne `expiration` w
 *     express-mysql-session to 86400000 ms), bez przedłużania za korzystanie
 *     ze strony. Zmierzone na produkcji: wszystkie 24 żywe sesje miały
 *     termin dokładnie dobę po wydaniu.
 *
 * Objawiało się to jako "ciągle muszę się logować od nowa" i bywało mylone
 * z limitem jednej sesji na osobę. Limitu nie ma i nigdy nie było: sesja to
 * wiersz w tabeli, nic nie kasuje pozostałych przy logowaniu, a pomiar
 * pokazał kilka osób z dwiema i trzema sesjami naraz.
 *
 * `rolling` przesuwa termin przy każdej odpowiedzi, więc ktoś, kto wchodzi
 * choć raz na trzydzieści dni, nie zobaczy ekranu logowania. Przedłuża się
 * też SAM WIERSZ, a nie tylko ciasteczko: express-session woła wtedy
 * `store.touch`, a express-mysql-session bierze termin z ciasteczka.
 *
 * Trzydzieści dni, bo tyle mniej więcej trwa turniej z fazą grupową
 * i playoffami - przez jeden turniej nie powinno się logować dwa razy.
 */
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

app.use(
  session({
    store: sessionStore,
    secret: resolveSessionSecret(),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      // SameSite=None wymaga Secure - przeglądarka odrzuci ciasteczko bez
      // niego, więc front na osobnym hoście działa tylko przy HTTPS na API.
      secure: IS_PRODUCTION || CROSS_ORIGIN_WEB,
      httpOnly: true,
      sameSite: CROSS_ORIGIN_WEB ? "none" : "lax",
      maxAge: SESSION_MAX_AGE_MS,
    },
  }),
);

// Kind values used by the pickem endpoints -> phase strings stored in
// active_panels (matches what /set_deadline writes; swiss additionally
// resolves to swiss_stageN + stage_key inside isPickDeadlinePassed).
const PICKEM_PANEL_PHASE = {
  SWISS: "swiss",
  PLAYIN: "playin",
  PLAYOFFS: "playoffs",
  DOUBLEELIM: "doubleelim",
};

// matches.phase values -> active_panels.phase strings for match panels
// (what the match-deadline endpoint writes; not stage-specific, same as the bot).
//
// Kluczujemy po WYNIKU normalizePhase(), nie po surowej wartości kolumny.
// matches.phase trzyma 'swiss_stage1' / 'playoffs' / 'doubleelim' / 'playin',
// a wcześniejsze klucze ('SWISS', 'PLAY_IN', 'PLAYOFFS', 'DOUBLE_ELIM') nie
// pasowały do żadnej z nich - odczyt zawsze dawał undefined, więc warunek
// `if (matchPanelPhase)` nie wchodził w ŻADNYM z pięciu miejsc i deadline
// meczowy nie blokował niczego po stronie WWW, mimo że na Discordzie
// closeExpiredPanels wyłączał wtedy komponenty panelu.
const MATCH_PANEL_PHASE = {
  SWISS: "swiss",
  SWISS_STAGE1: "swiss",
  SWISS_STAGE2: "swiss",
  SWISS_STAGE3: "swiss",
  PLAYIN: "playin",
  PLAYOFFS: "playoffs",
  DOUBLEELIM: "doubleelim",
};

// normalizePhase() zbija warianty zapisu ('playin' / 'play_in' / 'PLAY-IN',
// 'doubleelim' / 'double_elim') do jednej postaci, więc stare wiersze z
// legacy zapisem fazy trafiają tu tak samo jak nowe.
function matchPanelPhaseFor(phase) {
  if (!phase) return null;
  return MATCH_PANEL_PHASE[normalizePhase(phase)] || null;
}

// Za definicjami map faz i matchPanelPhaseFor - fabryka czyta je od razu,
// wiec wczesniej byloby to siegniecie po const przed inicjalizacja.
const { resolveMatchPredictionState, checkPickemGate } = createPredictionGate({
  pool,
  assertPredictionsAllowed,
  isPickDeadlinePassed,
  isMatchDeadlinePassed,
  isMatchLocked,
  matchPanelPhaseFor,
  toWebMessage,
  pickemPanelPhase: PICKEM_PANEL_PHASE,
});
// Bramka uprawnien pobiera ten wiersz i tak, zeby poznac gildie turnieju.
// Dlatego bierze od razu takze JEGO ID i zostawia je na req: trasy pod ta
// bramka potrzebuja dokladnie tego samego wiersza i kazda pobierala go
// drugim zapytaniem - w 19 miejscach to samo
// "SELECT id FROM events WHERE guild_id = ? AND slug = ?".
//
// Blok 404 pod tamtym drugim zapytaniem byl przy tym NIEOSIAGALNY: guild_id
// bralo sie z tego samego wiersza, wiec warunek "guild_id = ? AND slug = ?"
// zawsze trafial. Nieistniejacy slug zatrzymuje sie wyzej - na tej bramce,
// ktora oddaje 404 server.notFound (patrz lib/permissions.js).
//
// req.eventId stoi tylko pod ta bramka. Trasa, ktora bierze gildie skadinad
// (np. z req.params.guildId w guildEvents.js), MUSI sprawdzic slug sama,
// bo tam gildia i turniej moga do siebie nie pasowac.
async function guildIdFromEventSlug(req) {
  const [[event]] = await pool.query(
    "SELECT id, guild_id FROM events WHERE slug = ? LIMIT 1",
    [req.params.slug],
  );

  req.eventId = event?.id ?? null;

  return event?.guild_id || null;
}

async function guildIdFromMatchId(req) {
  const [[match]] = await pool.query(
    "SELECT guild_id FROM matches WHERE id = ? LIMIT 1",
    [req.params.matchId],
  );
  return match?.guild_id || null;
}

async function guildIdFromProposalId(req) {
  const [[row]] = await pool.query(
    "SELECT guild_id FROM match_result_proposals WHERE id = ? LIMIT 1",
    [req.params.proposalId],
  );
  return row?.guild_id || null;
}

// Trasy logowania siedza w server/routes/auth.js. Wywolanie stoi dokladnie
// tam, gdzie wczesniej byly te trasy - kolejnosc rejestracji jest czescia
// zachowania, bo Express bierze pierwsza pasujaca.
// Healthcheck rejestrowany przed reszta tras: ma odpowiadac takze wtedy,
// gdy cos dalej sie sypie, bo to po nim automaty poznaja stan procesu.
registerHealthRoutes(app, { pool });
registerVisitRoutes(app, { pool });

// Druzyny (server/routes/teams.js). MUSI byc zarejestrowane PRZED
// registerPickemConfigRoutes nizej, bo tamto rejestruje w srodku trase
// /api/public/:guildSlug - wzorzec z jednym segmentem, ktory lapie takze
// /api/public/teams. Express bierze pierwsza pasujaca trase, wiec przy
// odwrotnej kolejnosci lista druzyn oddawala pustą stronę serwera
// o nazwie "teams" i kod 200 - bez sladu bledu.
//
// Trasa szczegolu (/api/public/teams/:name) ma dwa segmenty i nie
// kolidowala; dlatego dzialala, kiedy lista juz nie.
registerTeamRoutes(app, { pool });

// Punktacja (server/routes/scoring.js). Ta sama pułapka co przy drużynach:
// /api/public/scoring ma JEDEN segment po /api/public/, więc łapie ją trasa
// /api/public/:guildSlug rejestrowana w środku registerPickemConfigRoutes.
// Przy odwrotnej kolejności strona z zasadami dostałaby pustą stronę serwera
// o nazwie "scoring" i kod 200 - bez śladu błędu.
registerScoringRoutes(app, { scoring: SCORING, scoringHistory: SCORING_HISTORY });

// Klasyfikacja wszech czasów (server/routes/allTime.js). Trzecia trasa
// w tej samej pułapce: /api/public/all-time ma JEDEN segment po
// /api/public/, więc łapie ją /api/public/:guildSlug rejestrowana niżej.
// Przy odwrotnej kolejności tabela dostałaby pustą stronę serwera
// o nazwie "all-time" i kod 200 - bez śladu błędu.
registerAllTimeRoutes(app, { pool });

// Niespodzianki (server/routes/upsets.js). Czwarta trasa w tej samej
// pułapce: /api/public/upsets ma JEDEN segment po /api/public/, więc łapie
// ją /api/public/:guildSlug rejestrowana niżej. Przy odwrotnej kolejności
// zestawienie dostałoby pustą stronę serwera o nazwie "upsets" i kod 200 -
// bez śladu błędu.
registerUpsetsRoutes(app, { pool });

// Czytanie wynikow map (server/routes/maps.js). PIATA trasa w tej samej
// pulapce: /api/public/maps ma JEDEN segment po /api/public/, wiec lapie
// ja /api/public/:guildSlug rejestrowana nizej. Przy odwrotnej kolejnosci
// strona dostalaby pusta strone serwera o nazwie "maps" i kod 200 - bez
// sladu bledu.
registerMapRoutes(app, { pool });

// Profil gracza ponad turniejami (server/routes/playerCareer.js).
// /api/public/players/:userId ma DWA segmenty po /api/public/, wiec jako
// pierwsza z ostatnich czterech stron nie wpada w pulapke :guildSlug -
// ten wzorzec lapie tylko jeden segment. Rejestracja stoi mimo to razem
// z pozostalymi, zeby nikt nie musial sprawdzac, czy akurat ta jest
// wyjatkiem.
registerPlayerCareerRoutes(app, { pool });

// Glosowanie na MVP (server/routes/mvp.js). Cztery tabele w bazie, a do
// tej pory zero publicznych tras - MVP dalo sie zobaczyc wylacznie
// w panelu administratora. Adres ma TRZY segmenty po /api/public/, wiec
// nie koliduje z :guildSlug.
registerMvpRoutes(app, { pool });

// Wynik turnieju (server/routes/outcome.js). Mistrz lezal w bazie od
// poczatku, ale pokazywal go wylacznie komponent PhaseResults na stronach
// TYPOWANIA fazy - mozna bylo otworzyc strone turnieju i nie dowiedziec
// sie, kto go wygral. Trzy segmenty po /api/public/, wiec bezpieczne.
registerOutcomeRoutes(app, { pool });

// Typy na fazy Swiss (server/routes/swissPicks.js). teamStats.js mowi
// wprost, ze liczy WYLACZNIE mecze i ze typy na awans to "osobna robota" -
// to jest ta robota. Trzy segmenty po /api/public/, wiec bezpieczne.
registerSwissPicksRoutes(app, { pool });

registerAuthRoutes(app, {
  pool,
  guildRegistry,
  isProduction: IS_PRODUCTION,
  webOrigin: PRIMARY_WEB_ORIGIN,
  administratorPermission: ADMINISTRATOR_PERMISSION,
  hasAdminPermission,
});

// Przeniesione do server/routes/events.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerEventRoutes(app, {
  countParticipants,
  VALID_PHASES,
  assertPredictionsAllowed,
  emitDashboardRefresh,
  findPanelForDeadline,
  findPanelForMatchDeadline,
  getEventPickemConfig,
  getOpenEventId,
  guildIdFromEventSlug,
  guildRegistry,
  hasAdminPermission,
  io,
  normalizePhase,
  parseDeadlineInput,
  checkPickemGate,
  pool,
  registerGuildRoutes,
  requireGuildAdmin,
  scoring: SCORING,
  buildMatchesWithPickSql,
  resolveMatchPredictionState,
  teamsStore,
});


// PUBLICZNA LISTA EVENTOW - AKTYWNE I ZAKONCZONE
//
// /api/events/active filtruje `is_active = 1 AND is_archived = 0`, wiec
// zamkniety albo zarchiwizowany turniej wypadal z jedynej listy, jaka miala
// strona. Same podstrony eventu dzialaly dalej (mecze, ranking, statystyki),
// ale nie bylo do nich z UI zadnego linku - dane istnialy bez drogi dojscia.
//
// Ten endpoint nie filtruje po stanie: zwraca wszystko, oznaczajac czy event
// jest otwarty na typowanie. Podzial na sekcje robi frontend.
// Przeniesione do server/routes/publicEvents.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerPublicEventRoutes(app, {
  getKnownGuildInfo,
  calculateScores,
  exportClassification,
  isGuildMember,
  pool,
  requireGuildAdmin,

  // Wynik fazy niesie teraz takze sloty, bo drabinka musi wiedziec, ktory
  // slot wchodzi do ktorej rundy. Wstrzykiwane, a nie importowane w trasie:
  // utils/eventPickemConfig jest CommonJS, a trasy sa ESM.
  getPhaseSlots,
});

// KONFIGURACJA TYPOWANIA DRUŻYN DLA EVENTU
//
// Typowanie drużyn jest osobnym bytem od typowania meczów i - tak jak mecze,
// deadline'y i ranking - należy do konkretnego eventu. Tutaj admin ustala,
// które fazy ten turniej ma i ile drużyn wchodzi w każdą kategorię.
//
// Brak zapisanej konfiguracji = wartości domyślne, więc turnieje sprzed tej
// funkcji działają dalej bez żadnej migracji danych.
// Przeniesione do server/routes/pickemConfig.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerPickemConfigRoutes(app, {
  getFrozenPhases,
  FAZY_PICKEM,
  buildPublicMatch,
  emitDashboardRefresh,
  getEventPickemConfig,
  getOpenEventId,
  guildIdFromEventSlug,
  guildRegistry,
  io,
  // Idzie dalej do registerGuildEventRoutes: tworzenie meczu pyta o druzyny
  // TURNIEJU, nie o roster serwera.
  loadEventTeamNames,
  logInfo,
  nextMatchNumber,
  normalizePhase,
  parseMatchList,
  pool,
  // Idzie dalej do registerGuildEventRoutes: hurtowa zmiana BO musi
  // przeliczyc punkty tak samo, jak robi to edycja pojedynczego meczu.
  recalculateMatchPoints,
  registerGuildEventRoutes,
  registerPublicOverviewRoutes,
  requireGuildAdmin,
  runInTransaction,
  setEventPickemConfig,
});

// Roster turnieju dla panelu (server/routes/eventTeams.js).
//
// Stoi obok konfiguracji faz, bo to ta sama rzecz z punktu widzenia
// administratora: opis turnieju, ktory trzeba podac przed typowaniem. Zadna
// wczesniejsza rejestracja nie lapie /api/events/:slug/teams - wszystkie
// trasy w tej grupie maja drugi segment wpisany wprost, nie jako wzorzec.
registerEventTeamsRoutes(app, {
  guildIdFromEventSlug,
  logInfo,
  pool,
  requireGuildAdmin,
  runInTransaction,
});

// Przeniesione do server/routes/resultProposals.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerResultProposalRoutes(app, {
  applyMatchResult,
  getResultProvider,
  guildIdFromEventSlug,
  guildIdFromMatchId,
  guildIdFromProposalId,
  io,
  logError,
  logInfo,
  logWarn,
  matchesStore,
  pool,
  requireGuildAdmin,
  resultProposalsStore,
});

// Przeniesione do server/routes/matchOps.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerMatchOpsRoutes(app, {
  checkPickemGate,
  countParticipants,
  createGuildBackup,
  listGuildBackups,
  resolveMatchPredictionState,
  FAZA_PANELU,
  FAZY_PANELU_CONFIG,
  assertPredictionsAllowed,
  assertSafeBackupFileName,
  buildMatchesWithPickSql,
  calculateScores,
  emitDashboardRefresh,
  exportClassification,
  fs,
  getCurrentDoubleElimResults,
  saveDoubleElimResults,
  getCurrentPlayinResults,
  getCurrentPlayoffs,
  getCurrentSwissResults,
  getLockBeforeSec,
  getOpenEventId,
  deriveSlotResults,
  getPhaseLimits,
  getPhaseSlots,
  guildIdFromEventSlug,
  guildIdFromMatchId,
  guildRegistry,
  io,
  isDerivedSlot,
  isGuildMember,
  pickableSlots,
  isMatchDeadlinePassed,
  isMatchLocked,
  isMatchStarted,
  loadEventTeamNames,
  loadEventTeamRows,
  loadPlayerEventStats,
  logError,
  logInfo,
  logWarn,
  matchPanelPhaseFor,
  matchesStore,
  maxMapsFromBo,
  parseCsvPick,
  path,
  percentageNumber,
  pool,
  recalculateMatchPoints,
  registerBackupRoutes,
  registerEventAdminRoutes,
  registerEventCleanupRoutes,
  registerMatchExactRoutes,
  registerMatchRoutes,
  registerPhaseResultRoutes,
  registerPublicMatchRoutes,
  registerPublicPickemRoutes,
  requireGuildAdmin,
  restoreBackup,
  runInTransaction,
  safeFileBase,
  sprawdzTyp,
  sprawdzWynik,
  toWebMessage,
  validateCs2Score,
  validateSeriesMapOrder,
});

// Te trzy rejestracje stały PO bloku produkcyjnym, mimo że komentarz nad nim
// mówi, że jest rejestrowany jako ostatni. Nie szkodziło to dziś, bo wzorzec
// fallbacku wyklucza /api, ale całe bezpieczeństwo wisiało na tym jednym
// wyrażeniu - a express.static i tak biegł przed nimi. Wszystkie ich trasy to
// /api/*, więc przestawienie niczego nie zmienia poza usunięciem tej pułapki.

// Przeniesione do server/routes/playerProfile.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerPlayerProfileRoutes(app, {
  checkPickemGate,
  findNameFromPicks,
  isMatchLocked,
  pool,
  scoring: SCORING,
});

// Wyszukiwarka graczy i audyt jednego gracza (server/routes/adminUsers.js).
// Obie trasy maja WIECEJ segmentow niz /api/events/:slug/leaderboard,
// wiec nic ich nie przyslania - pilnuje tego test routeShadowing.
registerAdminUserRoutes(app, {
  pool,
  requireGuildAdmin,
  guildIdFromEventSlug,
});

// Wpisanie typu ZA GRACZA (server/routes/adminUserPicks.js). Osobny plik,
// bo adminUsers.js wyłącznie czyta, a to jest jedyny zapis w tej rodzinie
// tras - i jedyny w serwisie, który zmienia czyjąś klasyfikację bez jego
// udziału. Reguły poprawności i sam zapis dzieli z trasą gracza.
registerAdminUserPickRoutes(app, {
  pool,
  requireGuildAdmin,
  guildIdFromEventSlug,
  runInTransaction,
  recalculateMatchPoints,
  logTournamentAction,
  findNameFromPicks,
});

// To samo dla typow FAZOWYCH (server/routes/adminUserPhasePicks.js): kto
// pojdzie 3-0, kto awansuje, kto wygra turniej, MVP. Osobny plik, bo to
// piec innych tabel i inne reguly - liczebnosc grup z konfiguracji
// turnieju, hierarchia drabinki playoffow i kontrola rosteru.
registerAdminUserPhasePickRoutes(app, {
  pool,
  requireGuildAdmin,
  guildIdFromEventSlug,
  getPhaseLimits,
  getPhaseSlots,
  sprawdzTyp,
  loadAllGuildTeamNames,
  calculateScores,
  logTournamentAction,
  findNameFromPicks,
});

// Pojedynek dwoch graczy (server/routes/headToHead.js). Dostaje sama pule,
// bo liczy wylacznie czesc wspolna typow - nazwy, awatary i statystyki obu
// stron strona porownania bierze z dwoch profili.
registerHeadToHeadRoutes(app, { isMatchLocked, pool });

// Rywale gracza w turnieju (server/routes/rivals.js). Stoi obok pojedynku,
// bo odpowiada na pytanie, ktore przed nim pada: z KIM sie wlasciwie scigam.
// Pojedynek mial dotad jedno wejscie i trzeba bylo znac odpowiedz zawczasu.
registerRivalsRoutes(app, { pool });

// Przeniesione do server/routes/eventStats.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerEventStatsRoutes(app, {
  assertPredictionsAllowed,
  resolveDisplayName,
  isMatchDeadlinePassed,
  isMatchLocked,
  matchPanelPhaseFor,
  pool,
});

// Statystyki typow dla PANELU ADMINISTRATORA (server/routes/pickStats.js).
//
// Stoi obok eventStats, bo liczy to samo z innych tabel i dla innego
// odbiorcy - ale OSOBNO i za requireGuildAdmin. eventStats jest publiczna
// (konsumuje ja strona turnieju), wiec podzial glosow nie moze tam trafic:
// odslonilby typy tlumu graczom w trakcie otwartego typowania.
registerPickStatsRoutes(app, {
  pool,
  requireGuildAdmin,
});

// Ostatnia aktywnosc serwera (server/routes/activity.js). Czyta znaczniki
// czasu z bazy, a nie zdarzenia socket.io: typy powstaja w dwoch procesach
// (bot pisze prosto do bazy), wiec tylko baza widzi oba zrodla naraz.
registerActivityRoutes(app, {
  pool,
  requireGuildAdmin,
});

// Przeniesione do server/routes/myPicks.js. Wywolanie stoi tam, gdzie byly trasy -
// kolejnosc rejestracji jest zachowaniem, bo Express bierze pierwsza.
registerMyPicksRoutes(app, {
  isGuildMember,
  pool,
});

// Serve the built web/ frontend (npm run build -> web/dist) as static files
// in production, so one process/port handles both the API and the SPA -
// no separate web host, no second exposed port, no cross-origin cookies.
// Rejestrowany jako ostatni, żeby nigdy nie przesłonił trasy /api/*. Wzorzec
// only needs to exclude /api and /socket.io - everything else is a client
// side route handled by React Router, so it always falls back to index.html.
if (IS_PRODUCTION) {
  const webDist = path.join(__dirname, "../web/dist");
  const indexHtmlPath = path.join(webDist, "index.html");

  // index: false so "/" also goes through the wildcard below - one code
  // path for every HTML response, static only serves real asset files.
  app.use(express.static(webDist, { index: false }));

  // Kazda sciezka spoza /api i /socket.io to trasa Reacta - oddajemy
  // index.html, a router po stronie klienta robi reszte.
  //
  // Stala tu kiedys podmiana tagow og: dla podgladu linku, bo boty nie
  // wykonuja JavaScriptu. Usunieta, bo byla potrojnie nieaktualna:
  // dopasowywala /public/event/:slug, czyli sciezke, ktorej front nie ma;
  // jej regexy byly pisane pod jedna spacje i nie trafialy w wielolinijkowe
  // znaczniki description ani og:description; a przede wszystkim ten blok
  // w ogole nie biegnie w dzisiejszym ukladzie, gdzie front stoi na
  // Cloudflare Pages, a nie na tym hoscie.
  //
  // Podglad linku robia teraz funkcje brzegowe w web/functions/. Gdyby
  // kiedys wrocil uklad jednohostowy, trzeba by go tutaj odtworzyc -
  // logika podmiany siedzi w web/src/lib/ogMeta.js i jest przetestowana.
  app.get(/^(?!\/api|\/socket\.io).*/, (req, res) => {
    res.sendFile(indexHtmlPath);
  });
}


// Aplikacja jest budowana tutaj, ale NIE uruchamiana - nasluchiwanie, odbiornik
// logow CS2 i obsluga sygnalow siedza w index.js. Dzieki temu ten modul da sie
// zaimportowac bez zajmowania portow, co jest jedynym sposobem, zeby test mogl
// sprawdzic tablice tras przy dalszym rozbijaniu pliku.
export { app, io, httpServer, sessionStore };
