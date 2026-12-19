// Domyślnie ścieżka względna: w dev obsługuje ją proxy Vite, a w produkcji
// ten sam proces Express, który serwuje web/dist. Jedno źródło, więc ciasteczko
// sesji jest same-site i nie potrzeba CORS.
//
// VITE_API_URL ustawia się tylko wtedy, gdy front stoi na osobnym hoście
// (Cloudflare Pages). Wtedy backend musi mieć HTTPS, wpuszczać ten origin
// w CORS i wystawiać ciasteczko jako SameSite=None; Secure - patrz
// CROSS_ORIGIN_WEB w server/index.js.
import { translateApiMessage } from "./apiMessages.js";

const API_BASE_URL = `${String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "")}/api`;

// Adresy plików do pobrania budujemy tym samym prefiksem co zapytania.
//
// Wcześniej zwracały gołą ścieżkę `/api/...`, co działa tylko wtedy, gdy
// front i API stoją na jednym hoście. Na produkcji nie stoją: front jest
// na pickembot.pl, API na api.pickembot.pl, a reguła przekierowań w
// public/_redirects oddaje dla nieznanej ścieżki STRONĘ z kodem 200 zamiast
// czterysta-czterech. Kliknięcie w "Pobierz
// klasyfikację" pobierało więc plik HTML o nazwie .xlsx - bez błędu,
// bez ostrzeżenia, po prostu zły plik.
function plikUrl(path) {
  return `${API_BASE_URL.replace(/\/api$/, "")}${path}`;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",

    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },

    ...options,
  });

  if (!response.ok) {
    // Bez treści z serwera zostaje sam kod HTTP. To też jest komunikat dla
    // człowieka, więc ma swój klucz jak każdy inny.
    let message = null;
    let code = null;

    // Cała odpowiedź, bo zdania z klamrą składają się po naszej stronie -
    // serwer odsyła wtedy treść klamry osobnym polem obok `code`.
    let zmienne = null;

    try {
      const data = await response.json();

      if (data?.error) {
        message = data.error;
        code = data.code ?? null;
        zmienne = data;
      }

      if (data?.message) {
        message = data.message;
        code = data.code ?? null;
        zmienne = data;
      }
    } catch {
      // Backend nie zwrócił JSON-a.
    }

    // Kod z serwera prowadzi do zdania w języku strony, a treść z serwera
    // zostaje zapasem - patrz lib/apiMessages.js.
    message =
      message === null
        ? translateApiMessage("api.httpError", `Błąd API: ${response.status}`)
            .replace("{status}", response.status)
        : translateApiMessage(code, message, zmienne);

    // Kod HTTP przy błędzie: pozwala odróżnić "zaloguj się" (401) od
    // awarii. Bez niego każdy nieudany strzał wyglądał na ekranie tak samo
    // - czerwona ramka z komunikatem, także wtedy, gdy trzeba było tylko
    // się zalogować.
    const error = new Error(message);
    error.status = response.status;

    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

// Pełna lista turniejów - aktywne i zakończone. /events/active odfiltrowuje
// wszystko poza trwającym turniejem, przez co archiwum było nieosiągalne z UI.
export function getAllEvents() {
  return apiRequest("/public/events");
}

// Oficjalny wynik fazy + typ zalogowanego gracza + punkty.
// phase: stage1 | stage2 | stage3 | playin | playoffs | doubleelim
export function getPhaseResults(slug, phase) {
  return apiRequest(
    `/public/events/${encodeURIComponent(slug)}/phase-results/${encodeURIComponent(phase)}`,
  );
}

export function getEventSummary(slug) {
  return apiRequest(`/events/${slug}/summary`);
}

export function getEventMatches(slug) {
  return apiRequest(`/events/${slug}/matches`);
}

// Pojedynczy mecz w tym samym kształcie co element listy.
// Strona meczu pobierała wcześniej WSZYSTKIE mecze turnieju i wyszukiwała
// jeden po id — przy stu meczach to zauważalny narzut na każde wejście
// i każde odświeżenie po zdarzeniu realtime.
export function getPublicMatch(matchId) {
  return apiRequest(`/public/matches/${encodeURIComponent(matchId)}`);
}

// Ranking bywa duży - największy turniej ma ponad 500 graczy, a wcześniej
// endpoint ucinał go twardo na setce. Bez argumentów zwraca pierwszą stronę.
export function getEventLeaderboard(
  slug,
  { strona, naStronie, szukaj, znajdz, porzadek } = {},
) {
  const parametry = new URLSearchParams();

  if (strona) parametry.set("strona", String(strona));
  if (naStronie) parametry.set("naStronie", String(naStronie));
  if (szukaj) parametry.set("szukaj", String(szukaj));
  if (znajdz) parametry.set("znajdz", String(znajdz));

  // Druga oś tabeli. Sortuje serwer, nie front: front dostaje jedną stronę
  // pięćdziesięciu wierszy, więc przestawienie ich u siebie ułożyłoby tylko
  // tę stronę.
  if (porzadek) parametry.set("porzadek", String(porzadek));

  const zapytanie = parametry.toString();

  return apiRequest(
    `/events/${slug}/leaderboard${zapytanie ? `?${zapytanie}` : ""}`,
  );
}

// Dni turnieju, w których da się zobaczyć ranking wstecz. Sama LISTA, bez
// tabel - przy trzynastu dniach i dwustu graczach komplet tabel to byłby
// kilkaset kilobajtów wysłanych komuś, kto najczęściej nie wybierze żadnego
// dnia. Turniej importowany, bez godzin meczów, oddaje dostepne: false.
export function getEventLeaderboardDays(slug) {
  return apiRequest(`/events/${slug}/leaderboard/days`);
}

// Ranking z jednego dnia - CAŁY, nie stroną. Lista przychodzi już ustawiona
// po miejscach, więc stronicowanie i szukanie robi front: inaczej każde
// przewinięcie byłoby osobnym żądaniem o dane, które już ma. Bieżący ranking
// działa odwrotnie (strona z serwera), bo tam front dostaje wycinek i NIE
// MOŻE sam sortować - przestawiłby tylko to, co widzi.
export function getEventLeaderboardDay(slug, dzien) {
  return apiRequest(
    `/events/${slug}/leaderboard/days/${encodeURIComponent(dzien)}`,
  );
}

export function saveMatchPrediction(matchId, prediction) {
  return apiRequest(`/public/matches/${matchId}/prediction`, {
    method: "POST",
    body: JSON.stringify(prediction),
  });
}
export function getMatchPrediction(matchId) {
  return apiRequest(`/public/matches/${matchId}/prediction`);
}

// Pick'Em Booster. Nie ma odpowiednika kasujacego - Boostera po postawieniu
// nie da sie przeniesc ani cofnac, wiec taki czasownik nie istnieje w ogole.
export function activateMatchBooster(matchId) {
  return apiRequest(`/public/matches/${matchId}/booster`, { method: "POST" });
}

export function getMyBoosters(eventId) {
  return apiRequest(`/public/events/${eventId}/my-boosters`);
}

export function getCurrentUser() {
  return apiRequest("/auth/me");
}

export function logout() {
  return apiRequest("/auth/logout", {
    method: "POST",
  });
}

/**
 * Mapy rozegrane w serii - to, co zostalo po veto.
 *
 * Pelna podmiana: panel wysyla komplet map serii, wiec to, czego nie podal,
 * znika. Puste miejsce w tablicy znaczy "jeszcze nie wiadomo" i nie tworzy
 * wiersza - decider bywa znany dopiero po dwoch mapach.
 */
export function saveMatchMaps(matchId, maps) {
  return apiRequest(`/matches/${matchId}/maps`, {
    method: "PUT",
    body: JSON.stringify({ maps }),
  });
}

export function getMatch(matchId) {
  return apiRequest(`/matches/${matchId}`);
}

export function getMatchExactResult(matchId) {
  return apiRequest(`/matches/${matchId}/exact`);
}

export function getPublicMatchResult(matchId) {
  return apiRequest(`/public/matches/${matchId}/result`);
}

export function saveSwissPickem(slug, stage, prediction) {
  return apiRequest(`/public/events/${slug}/swiss-pickem/${stage}`, {
    method: "POST",
    body: JSON.stringify(prediction),
  });
}

export function getSwissPickem(slug, stage) {
  return apiRequest(`/public/events/${slug}/swiss-pickem/${stage}`);
}

export function getPlayinPickem(slug) {
  return apiRequest(`/public/events/${slug}/playin-pickem`);
}

export function savePlayinPickem(slug, teams) {
  return apiRequest(`/public/events/${slug}/playin-pickem`, {
    method: "POST",
    body: JSON.stringify({ teams }),
  });
}

export function getPlayoffsPickem(slug) {
  return apiRequest(`/public/events/${slug}/playoffs-pickem`);
}

export function savePlayoffsPickem(slug, prediction) {
  return apiRequest(`/public/events/${slug}/playoffs-pickem`, {
    method: "POST",
    body: JSON.stringify(prediction),
  });
}

export function getDoubleElimPickem(slug) {
  return apiRequest(`/public/events/${slug}/doubleelim-pickem`);
}

export function saveDoubleElimPickem(slug, prediction) {
  return apiRequest(`/public/events/${slug}/doubleelim-pickem`, {
    method: "POST",
    body: JSON.stringify(prediction),
  });
}

export function getAdminServers() {
  return apiRequest("/public/servers");
}

export function setAdminEventStatus(slug, status) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/status`, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export function setAdminEventPhase(slug, phase) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/phase`, {
    method: "POST",
    body: JSON.stringify({ phase }),
  });
}

// Uruchamia typowanie tak, jak robi to komenda na Discordzie: zapisuje stan
// w bazie i zleca botowi opublikowanie panelu na kanale. Bot podnosi zlecenie
// w ciągu ~30 s, bo API i bot to osobne procesy - serwer nie ma klienta
// Discorda i nie może wysłać wiadomości sam.
export function startEventPickem(slug, faza, channelId) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/pickem/start`, {
    method: "POST",
    body: JSON.stringify(channelId ? { faza, channelId } : { faza }),
  });
}

export function getAdminEvents(guildId) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/events`);
}

export function createAdminEvent(guildId, payload) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/events`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createAdminMatch(guildId, eventSlug, payload) {
  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/events/${encodeURIComponent(eventSlug)}/matches`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export function getAdminTeams(guildId) {
  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/teams?includeInactive=1`,
  );
}

export function setAdminDeadline(guildId, payload) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/deadline`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function clearAdminDeadline(guildId, payload) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/deadline`, {
    method: "DELETE",
    body: JSON.stringify(payload),
  });
}

export function getAdminDeadline(guildId, phase, stage = null) {
  const params = new URLSearchParams({
    phase,
  });

  if (stage !== null) {
    params.set("stage", stage);
  }

  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/deadline?${params.toString()}`,
  );
}

// Wyszukiwarka graczy w panelu. Szuka w obrębie SERWERA, do którego
// należy turniej - audyt zaczyna się od „znajdź mi tego człowieka", a
// pytający zwykle nie wie, w którym turnieju szukać.
export function searchAdminUsers(eventSlug, szukaj) {
  const parametry = new URLSearchParams({ szukaj: String(szukaj ?? "") });

  return apiRequest(
    `/events/${encodeURIComponent(eventSlug)}/admin/users?${parametry}`,
  );
}

// Komplet typów jednego gracza w jednym turnieju - to jest ta część,
// której publiczny profil nie daje: tam historia jest ucięta do dziesięciu
// ostatnich meczów.
export function getAdminUserAudit(eventSlug, userId) {
  return apiRequest(
    `/events/${encodeURIComponent(eventSlug)}/admin/users/${encodeURIComponent(userId)}`,
  );
}

// Wpisanie typu ZA GRACZA - na wypadek meczu, który wystartował później,
// niż stoi w harmonogramie, i zamknął typowanie komuś, kto zdążyłby.
//
// `prediction` ma ten sam kształt co przy typowaniu własnym: w Bo1
// { winner, score_a, score_b }, w Bo3/Bo5 { series, maps }. To nie jest
// zbieg okoliczności - obie trasy sprawdzają je tą samą funkcją na
// serwerze, więc panel nie może zapisać typu, którego nie zapisałby gracz.
export function saveAdminUserPick(eventSlug, userId, matchId, prediction) {
  return apiRequest(
    `/events/${encodeURIComponent(eventSlug)}/admin/users/` +
      `${encodeURIComponent(userId)}/matches/` +
      `${encodeURIComponent(matchId)}/prediction`,
    {
      method: "POST",
      body: JSON.stringify(prediction),
    },
  );
}

// To samo dla typów FAZOWYCH: kto pójdzie 3-0, kto awansuje, kto wygra
// turniej, MVP.
//
// `phase` to stage1 | stage2 | stage3 | playin | playoffs | doubleelim | mvp,
// a `prediction` niesie grupy pod nazwami z konfiguracji turnieju (x3_0,
// advancing, semifinalists…), bo tymi samymi nazwami posługuje się
// walidator po stronie serwera. MVP jest wyjątkiem i przyjmuje
// { candidate_id }.
export function saveAdminUserPhasePick(eventSlug, userId, phase, prediction) {
  return apiRequest(
    `/events/${encodeURIComponent(eventSlug)}/admin/users/` +
      `${encodeURIComponent(userId)}/phases/` +
      `${encodeURIComponent(phase)}/prediction`,
    {
      method: "POST",
      body: JSON.stringify(prediction),
    },
  );
}

export function getAdminMatches(eventSlug) {
  return apiRequest(`/events/${encodeURIComponent(eventSlug)}/matches`);
}

export function setAdminMatchStart(matchId, startTimeUtc) {
  return apiRequest(`/matches/${encodeURIComponent(matchId)}/start`, {
    method: "POST",
    body: JSON.stringify({
      startTimeUtc,
    }),
  });
}

export function setAdminMatchLockMode(matchId, mode) {
  return apiRequest(`/matches/${encodeURIComponent(matchId)}/lock`, {
    method: "POST",
    body: JSON.stringify({
      mode,
    }),
  });
}

export function updateAdminMatch(matchId, payload) {
  return apiRequest(`/matches/${encodeURIComponent(matchId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function getAdminMatchDeletePreview(matchId) {
  return apiRequest(`/matches/${encodeURIComponent(matchId)}/delete-preview`);
}

export function deleteAdminMatch(matchId) {
  return apiRequest(`/matches/${encodeURIComponent(matchId)}`, {
    method: "DELETE",
  });
}

export function createAdminTeam(guildId, payload) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/teams`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminTeam(guildId, teamId, payload) {
  return apiRequest(
    `/guilds/${encodeURIComponent(
      guildId,
    )}/teams/${encodeURIComponent(teamId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export function deleteAdminTeam(guildId, teamId) {
  return apiRequest(
    `/guilds/${encodeURIComponent(
      guildId,
    )}/teams/${encodeURIComponent(teamId)}`,
    {
      method: "DELETE",
    },
  );
}

export function getEventPlayerProfile(slug, userId) {
  return apiRequest(`/public/events/${slug}/players/${userId}`);
}

// Rywale gracza w tym turnieju: kto obstawial te same mecze i jak mu
// przy nim szlo.
//
// OSOBNE ZADANIE, a nie pole w profilu. Wiersze potrzebne do bilansu
// licza sie 247 ms (mediana z pieciu prob na produkcji), a profil oddaje
// odpowiedz po jednej podrozy do bazy. Doklejone tam opoznilyby CALY
// profil dla sekcji na jego koncu; osobno leca rownolegle.
export function getPlayerRivals(slug, userId) {
  return apiRequest(
    `/public/events/${encodeURIComponent(slug)}/players/${encodeURIComponent(
      userId,
    )}/rivals`,
  );
}

// Druzyny sa wspolne dla wszystkich turniejow, wiec te trasy nie biora
// slugu eventu. Nazwa w adresie jest czytelna dla czlowieka - serwer sam
// sprowadza ja do klucza, wiec /teams/FUT i /teams/FUT%20Esports trafiaja
// w to samo miejsce.
// Strona pojedynczej spolecznosci: jej turnieje, statystyki i wlasna
// czolowka. Trasa istniala od dawna i oddawala komplet danych, a nic jej
// nie wolalo - w kodzie przewijala sie wylacznie jako wzorzec
// przeslaniajacy inne adresy /public/<cos>.
export function getServer(slug) {
  return apiRequest(`/public/${encodeURIComponent(slug)}`);
}

export function getTeams() {
  return apiRequest("/public/teams");
}

// Stawki punktowe. Trasa nie dotyka bazy - oddaje stałe z rules/scoring.js,
// czyli z tego samego pliku, którym bot liczy ranking.
export function getScoring() {
  return apiRequest("/public/scoring");
}

export function getAllTime() {
  return apiRequest("/public/all-time");
}

export function getUpsets() {
  return apiRequest("/public/upsets");
}

// Profil gracza PONAD turniejami. Adres ma dwa segmenty po /public/,
// wiec jako jedyna z ostatnich stron nie koliduje z /public/:guildSlug.
export function getPlayerCareer(userId) {
  return apiRequest(`/public/players/${encodeURIComponent(userId)}`);
}

// Glosowanie na MVP turnieju. Cztery tabele w bazie, a do tej pory zero
// publicznych tras - MVP dalo sie zobaczyc wylacznie w panelu.
export function getEventMvp(slug) {
  return apiRequest(`/public/events/${encodeURIComponent(slug)}/mvp`);
}

// Wynik turnieju: mistrz, finalisci, polfinalisci i trafnosc spolecznosci.
//
// Mistrz lezal w playoffs_results od poczatku, ale pokazywal go wylacznie
// komponent PhaseResults na stronach TYPOWANIA fazy - mozna bylo otworzyc
// strone turnieju i nie dowiedziec sie, kto go wygral.
export function getEventOutcome(slug) {
  return apiRequest(`/public/events/${encodeURIComponent(slug)}/outcome`);
}

// Typy na fazy Swiss zestawione z poprawnymi odpowiedziami.
//
// Statystyki druzyn licza WYLACZNIE mecze - server/lib/teamStats.js mowi to
// wprost i nazywa typy na awans "osobna robota". To jest ta robota.
//
// NIE MYLIC z /swiss-stats/:stage: tamta trasa oddaje sam podzial glosow
// dla jednego etapu i nie wie, co sie naprawde stalo.
export function getEventSwissPicks(slug) {
  return apiRequest(
    `/public/events/${encodeURIComponent(slug)}/swiss-picks`,
  );
}

// Czytanie wynikow map. Adres ma JEDEN segment po /public/, wiec trasa
// po stronie serwera musi byc zarejestrowana przed :guildSlug.
export function getMaps() {
  return apiRequest("/public/maps");
}

export function getTeam(name) {
  return apiRequest(`/public/teams/${encodeURIComponent(name)}`);
}

// Pojedynek dwoch graczy: wylacznie mecze, ktore obaj obstawili.
//
// Nazwy, awatary i statystyki obu stron bierze strona porownania z dwoch
// profili - ta trasa liczy sama czesc wspolna typow.
export function getHeadToHead(slug, userA, userB) {
  return apiRequest(
    `/public/events/${encodeURIComponent(slug)}/head-to-head/${encodeURIComponent(
      userA,
    )}/${encodeURIComponent(userB)}`,
  );
}

export function getEventStats(slug) {
  return apiRequest(`/events/${slug}/stats`);
}

export function getMatchPickStats(slug, matchId) {
  return apiRequest(`/events/${slug}/matches/${matchId}/pick-stats`);
}

// Te dwie szły wcześniej gołym `fetch("/api/...")`, z pominięciem
// API_BASE_URL. Przy jednym origin to działało; odkąd front stoi na
// Cloudflare Pages, a API pod osobną domeną, ścieżka rozwiązywała się
// względem FRONTU - a tam reguła z _redirects oddaje index.html na każdą
// nieznaną ścieżkę. Odpowiedzią na zapytanie o typy była więc strona HTML,
// a jedynym objawem "SyntaxError: unexpected character at line 1 column 1",
// bo `<` z <!doctype html> nie jest JSON-em.
//
// Stąd bez własnego fetch: apiRequest dokłada bazowy adres, ciasteczka
// i kod HTTP w błędzie - a jedna droga do API to jedno miejsce, w którym
// taka pomyłka jest możliwa.
export function getMyEventPredictions(slug, phase, page = 0) {
  return apiRequest(
    `/public/events/${encodeURIComponent(slug)}/my-predictions/${encodeURIComponent(phase)}?page=${page}`,
  );
}

export function getMyStats(slug) {
  return apiRequest(`/public/events/${encodeURIComponent(slug)}/my-stats`);
}

export function getMyMatchPoints(matchId) {
  return apiRequest(`/public/matches/${matchId}/my-points`);
}

export { apiRequest };

/* =========================================================
   PANEL ADMINA - operacje, ktore po przepisaniu frontu
   zostaly bez UI (backend i Discord robily je dalej).
   ========================================================= */

// --- Wyniki faz Pick'Em ---

export function getSwissResults(slug, stage) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/swiss-results/${encodeURIComponent(stage)}`,
  );
}

export function saveSwissResults(slug, stage, payload) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/swiss-results/${encodeURIComponent(stage)}`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export function getPlayoffsResults(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/playoffs-results`);
}

export function savePlayoffsResults(slug, payload) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/playoffs-results`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getPlayinResults(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/playin-results`);
}

export function savePlayinResults(slug, payload) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/playin-results`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getDoubleElimResults(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/doubleelim-results`);
}

export function saveDoubleElimResults(slug, payload) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/doubleelim-results`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Punkty i cykl zycia turnieju ---

export function recalculateScores(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/recalculate`, {
    method: "POST",
  });
}

export function endTournament(slug, payload) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/end-tournament`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- MVP ---

export function getMvp(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/mvp`);
}

export function saveMvpCandidates(slug, entries) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/mvp/candidates`, {
    method: "POST",
    body: JSON.stringify({ entries }),
  });
}

export function deleteMvpCandidate(slug, candidateId) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/mvp/candidates/${candidateId}`,
    { method: "DELETE" },
  );
}

export function deleteMvpCandidates(slug, ids) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/mvp/candidates/delete`,
    { method: "POST", body: JSON.stringify({ ids }) },
  );
}

export function saveMvpResult(slug, candidateId) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/mvp/result`, {
    method: "POST",
    body: JSON.stringify({ candidateId }),
  });
}

// --- Mecze hurtem i czyszczenie fazy ---

export function createMatchesBulk(guildId, slug, payload) {
  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/events/${encodeURIComponent(slug)}/matches/bulk`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

// Hurtowa zmiana formatu calej fazy. dryRun oddaje podglad: ile meczow,
// ilu typow to dotknie i ktore mecze zostana pominiete, bo maja juz wynik.
export function changeMatchesBestOf(guildId, slug, payload) {
  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/events/${encodeURIComponent(slug)}/matches/best-of`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export function getClearPhasePreview(slug, phase) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phase)}/clear-preview`,
  );
}

export function clearPhase(slug, phase) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/phases/${encodeURIComponent(phase)}/clear`,
    { method: "POST" },
  );
}

// --- Propozycje wynikow z zewnetrznego dostawcy ---

export function getResultProposals(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/result-proposals`);
}

export function syncResultProposals(slug) {
  return apiRequest(
    `/events/${encodeURIComponent(slug)}/result-proposals/sync`,
    { method: "POST" },
  );
}

export function acceptResultProposal(proposalId) {
  return apiRequest(
    `/result-proposals/${encodeURIComponent(proposalId)}/accept`,
    { method: "POST" },
  );
}

export function rejectResultProposal(proposalId) {
  return apiRequest(
    `/result-proposals/${encodeURIComponent(proposalId)}/reject`,
    { method: "POST" },
  );
}

// --- Kopie zapasowe ---

export function listBackups(guildId) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/backups`);
}

export function createBackup(guildId) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/backups`, {
    method: "POST",
  });
}

export function restoreBackup(guildId, fileName) {
  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/backups/${encodeURIComponent(fileName)}/restore`,
    { method: "POST" },
  );
}

export function backupDownloadUrl(guildId, fileName) {
  return plikUrl(
    `/api/guilds/${encodeURIComponent(guildId)}/backups/${encodeURIComponent(fileName)}/download`,
  );
}

export function classificationExportUrl(slug) {
  return plikUrl(
    `/api/events/${encodeURIComponent(slug)}/export/classification`,
  );
}

// Archiwum turnieju dla każdego, nie tylko dla admina. Dostępne po
// zarchiwizowaniu turnieju - serwer odpowiada 409, dopóki trwa.
export function eventArchiveUrl(slug) {
  return plikUrl(
    `/api/public/events/${encodeURIComponent(slug)}/archive.xlsx`,
  );
}

// --- Konfiguracja typowania drużyn per event ---

export function getEventPickemConfig(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/pickem-config`);
}

export function saveEventPickemConfig(slug, fazy) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/pickem-config`, {
    method: "PUT",
    body: JSON.stringify({ fazy }),
  });
}

// --- Roster turnieju (które drużyny w nim grają) ---

export function getEventTeams(slug) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/teams`);
}

// Pełna podmiana listy. Pusta tablica KASUJE roster, czyli wraca na roster
// serwera - panel pyta o to osobnym potwierdzeniem.
export function saveEventTeams(slug, teamIds) {
  return apiRequest(`/events/${encodeURIComponent(slug)}/teams`, {
    method: "PUT",
    body: JSON.stringify({ teamIds }),
  });
}

// --- Licznik odwiedzin ---

// Zapis wejścia. Celowo NIE rzuca przy błędzie: licznik odwiedzin nie jest
// powodem, żeby strona główna pokazała komunikat o awarii.
export function recordVisit() {
  return apiRequest("/public/visit", { method: "POST" }).catch(() => null);
}

export function getVisitStats() {
  return apiRequest("/public/visits");
}

// --- Statystyki oddanych typów (tylko panel administratora) ---
//
// NIE MYLIC z getEventStats: tamta trasa jest PUBLICZNA (konsumuje ją strona
// turnieju) i dlatego nie wolno jej dać podziału głosów - odsłoniłaby typy
// tłumu graczom w trakcie otwartego typowania. Te dwie liczą co innego dla
// kogo innego i stoją za różnymi bramkami.

export function getEventPickStats(guildId, slug) {
  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/events/${encodeURIComponent(
      slug,
    )}/pick-stats`,
  );
}

// Zbiorczo po wszystkich turniejach serwera - "ogółem" czytane jako
// "odkąd serwis stoi", a nie "w bieżącym turnieju".
// Ostatnia aktywnosc serwera: kto oddał typ, kto wpisał wynik.
//
// Czyta znaczniki czasu z bazy, nie zdarzenia socket.io - typy powstają
// w dwóch procesach (bot pisze prosto do bazy), więc tylko odczyt z bazy
// widzi oba źródła naraz.
export function getGuildActivity(guildId, limit = 50) {
  const parametry = new URLSearchParams({ limit: String(limit) });

  return apiRequest(
    `/guilds/${encodeURIComponent(guildId)}/activity?${parametry}`,
  );
}

export function getGuildPickStats(guildId) {
  return apiRequest(`/guilds/${encodeURIComponent(guildId)}/pick-stats`);
}
