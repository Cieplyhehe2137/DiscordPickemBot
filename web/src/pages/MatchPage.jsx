import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { useAuth } from "../auth/useAuth.js";
import { useToast } from "../components/ui/useToast.js";
import { apiUrl } from "../lib/apiUrl.js";
import {
  getPublicMatch,
  getPublicMatchResult,
  getMatchPrediction,
  saveMatchPrediction,
  getMatchPickStats,
  getMyMatchPoints,
  activateMatchBooster,
  getMyBoosters,
} from "../lib/api.js";
import {
  mapNameFor,
  mapsAttribution,
} from "../lib/mapLabels.js";
import { translateApiMessage } from "../lib/apiMessages.js";
import { useT } from "../i18n/useLanguage.js";
import BackLink from "../components/BackLink.jsx";
import ScoreLine from "../components/ScoreLine.jsx";

function validateCs2Score(a, b) {
  const scoreA = Number(a);
  const scoreB = Number(b);

  if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB)) {
    return false;
  }

  if (scoreA < 0 || scoreB < 0) {
    return false;
  }

  if (scoreA === scoreB) {
    return false;
  }

  const winner = Math.max(scoreA, scoreB);
  const loser = Math.min(scoreA, scoreB);

  // Regulaminowy wynik: 13:x
  if (winner === 13) {
    return loser >= 0 && loser <= 11;
  }

  // Dogrywki: 16:12-14, 19:15-17, 22:18-20 itd.
  if (winner >= 16 && (winner - 16) % 3 === 0) {
    return loser >= winner - 4 && loser <= winner - 2;
  }

  return false;
}

// Odmiana przez liczebnik siedzi dziś w słowniku - ta sama reguła obsługuje
// polski, rosyjski i ukraiński, a angielski i niemiecki mają własną.
function formatPicksCount(t, count) {
  return t("match.picksCount", { count: Number(count) || 0 });
}

function getMapWinner(scoreA, scoreB) {
  if (!validateCs2Score(scoreA, scoreB)) {
    return null;
  }

  return Number(scoreA) > Number(scoreB) ? "A" : "B";
}

function validateSeries(seriesScore, mapScores, bestOf) {
  if (!seriesScore) {
    return false;
  }

  const expectedScores =
    Number(bestOf) === 3
      ? {
        "2:0": [2, 0],
        "2:1": [2, 1],
        "1:2": [1, 2],
        "0:2": [0, 2],
      }
      : Number(bestOf) === 5
        ? {
          "3:0": [3, 0],
          "3:1": [3, 1],
          "3:2": [3, 2],
          "2:3": [2, 3],
          "1:3": [1, 3],
          "0:3": [0, 3],
        }
        : null;

  if (!expectedScores) {
    return false;
  }

  const expected = expectedScores[seriesScore];

  if (!expected) {
    return false;
  }

  const [expectedA, expectedB] = expected;
  const requiredMaps = expectedA + expectedB;
  const usedMaps = mapScores.slice(0, requiredMaps);

  if (
    usedMaps.length !== requiredMaps ||
    usedMaps.some((map) => !validateCs2Score(map.scoreA, map.scoreB))
  ) {
    return false;
  }

  const winners = usedMaps.map((map) => getMapWinner(map.scoreA, map.scoreB));

  const winsA = winners.filter((mapWinner) => mapWinner === "A").length;

  const winsB = winners.filter((mapWinner) => mapWinner === "B").length;

  if (winsA !== expectedA || winsB !== expectedB) {
    return false;
  }

  // Seria nie może rozstrzygnąć się przed ostatnią wpisaną mapą: przy typie
  // 2:1 mapy A, A, B są niemożliwe, bo po dwóch wygranych A trzeciej się nie
  // gra. Backend odrzuca to przez validateSeriesMapOrder, ale bez tej kontroli
  // gracz dowiadywał się o tym dopiero po kliknięciu "Zapisz typ".
  return !seriesDecidedTooEarly(winners, Number(bestOf));
}

function seriesDecidedTooEarly(winners, bestOf) {
  const winsNeeded = Math.ceil(bestOf / 2);

  let winsA = 0;
  let winsB = 0;

  for (let index = 0; index < winners.length; index += 1) {
    if (winners[index] === "A") winsA += 1;
    else if (winners[index] === "B") winsB += 1;

    const rozstrzygnieta = winsA === winsNeeded || winsB === winsNeeded;

    if (rozstrzygnieta && index !== winners.length - 1) {
      return true;
    }
  }

  return false;
}

function getSeriesOptions(bestOf) {
  if (Number(bestOf) === 3) {
    return ["2:0", "2:1", "1:2", "0:2"];
  }

  if (Number(bestOf) === 5) {
    return ["3:0", "3:1", "3:2", "2:3", "1:3", "0:3"];
  }

  return [];
}

function getRequiredMaps(seriesScore) {
  const scores = seriesScore?.split(":").map(Number);

  if (!scores || scores.length !== 2) {
    return 0;
  }

  return scores[0] + scores[1];
}

function SeriesOptions({ bestOf, teamA, teamB, seriesScore, onSelect }) {
  return (
    <div className="ui-choice">
      {getSeriesOptions(bestOf).map((score) => {
        const [scoreA, scoreB] = score.split(":").map(Number);

        const teamLabel =
          scoreA > scoreB
            ? `${teamA} ${score}`
            : `${teamB} ${scoreB}:${scoreA}`;

        return (
          <button
            key={score}
            type="button"
            className="ui-choice__option"
            aria-pressed={seriesScore === score}
            onClick={() => onSelect(score)}
          >
            {teamLabel}
          </button>
        );
      })}
    </div>
  );
}

/*
 * Skad wziely sie nazwy map.
 *
 * Dane Liquipedii sa na CC-BY-SA 3.0, co wymaga wskazania zrodla. Stoi to
 * przy danych, ktore STAMTAD przyszly - mapy wpisane recznie przez
 * administratora nie dostaja cudzej atrybucji, bo nie sa cudze.
 */
function MapsSource({ maps }) {
  const t = useT();

  if (mapsAttribution(maps) !== "cito") return null;

  return (
    <p className="ui-note ui-note--muted">{t("match.mapsSource.cito")}</p>
  );
}

function SeriesMapScores({
  match,
  seriesScore,
  mapScores,
  setMapScores,
  mapyVeto,
}) {
  const t = useT();

  return (
    <div className="ui-stack">
      {mapScores.slice(0, getRequiredMaps(seriesScore)).map((map, index) => (
        <div
          className="ui-card ui-card--tight ui-stack ui-stack--tight"
          key={index}
        >
          <div className="ui-row ui-row--between">
            <strong>{t("common.mapNo", { no: index + 1 })}</strong>

            <span className="ui-row ui-row--tight">
              {/* NAZWA MAPY, gdy veto ja juz ustali - "Mirage" obok "Mapa 1".
                  Numer stoi w naglowku wiersza i jest tam zawsze; nazwa
                  dochodzi dopiero tuz przed meczem albo wcale.

                  Stala tu jeszcze etykieta "kto wybral" ("Pick NAVI",
                  "Decider"), zdjeta 2026-12-03: wyliczala sie z formatu
                  serii i mylila w 42% przypadkow, a prawda z veto
                  przychodzi juz po tym, jak gracz typuje. */}
              {mapNameFor(mapyVeto, index + 1) ? (
                <span className="ui-badge">
                  {mapNameFor(mapyVeto, index + 1)}
                </span>
              ) : null}
            </span>
          </div>

          {/* Nazwa drużyny była wcześniej placeholderem, więc znikała w chwili
              wpisania wyniku - dokładnie wtedy, gdy trzeba wiedzieć, czyj to
              wynik. Teraz jest etykietą i zostaje na ekranie. */}
          <div className="ui-score">
            <label className="ui-field">
              <span className="ui-field__label">{match.team_a}</span>

              <input
                className="ui-field__input"
                type="number"
                min="0"
                value={map.scoreA}
                onChange={(event) => {
                  const value = event.target.value;

                  setMapScores((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, scoreA: value } : item,
                    ),
                  );
                }}
              />
            </label>

            <span className="ui-score__separator">:</span>

            <label className="ui-field">
              <span className="ui-field__label">{match.team_b}</span>

              <input
                className="ui-field__input"
                type="number"
                min="0"
                value={map.scoreB}
                onChange={(event) => {
                  const value = event.target.value;

                  setMapScores((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, scoreB: value } : item,
                    ),
                  );
                }}
              />
            </label>
          </div>
        </div>
      ))}

      <MapsSource maps={mapyVeto} />
    </div>
  );
}

function buildSeriesPayload(seriesScore, mapScores) {
  const [predA, predB] = seriesScore.split(":").map(Number);

  const requiredMaps = getRequiredMaps(seriesScore);

  return {
    series: {
      pred_a: predA,
      pred_b: predB,
    },
    maps: mapScores.slice(0, requiredMaps).map((map, index) => ({
      map_no: index + 1,
      pred_exact_a: Number(map.scoreA),
      pred_exact_b: Number(map.scoreB),
    })),
  };
}

function SeriesPick({
  match,
  seriesScore,
  setSeriesScore,
  mapScores,
  setMapScores,
  saving,
  authLoading,
  currentUser,
  validationError,
  onSave,

  // Mapy po veto ida tedy w dol, do formularza wynikow map. Stan trzyma
  // glowny komponent strony - to on je pobiera z API.
  mapyVeto,
}) {
  const t = useT();

  return (
    <section className="ui-card ui-stack">
      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">{t("match.yourPick")}</span>

          <h2>{t("match.seriesTitle", { bo: match.best_of })}</h2>

          <p>{t("match.seriesHint")}</p>
        </div>
      </div>

      <SeriesOptions
        bestOf={match.best_of}
        teamA={match.team_a}
        teamB={match.team_b}
        seriesScore={seriesScore}
        onSelect={setSeriesScore}
      />

      {seriesScore && (
        <SeriesMapScores
          match={match}
          seriesScore={seriesScore}
          mapScores={mapScores}
          setMapScores={setMapScores}
          mapyVeto={mapyVeto}
        />
      )}

      {match.ui_status !== "FINAL" && match.predictions_allowed === false && (
        <p className="ui-note ui-note--warn">
          🔒{" "}
          {translateApiMessage(match.lock_reason_code, match.lock_reason) ??
            t("match.locked")}
        </p>
      )}

      {!currentUser && (
        <p className="ui-note">
          {t("match.loginToSave")}{" "}
          <a
            href={apiUrl(
              `/api/auth/discord?returnTo=${encodeURIComponent(
                window.location.pathname + window.location.search,
              )}`,
            )}
          >
            {t("login.discord")}
          </a>
        </p>
      )}

      {validationError && (
        <p className="ui-note ui-note--danger">{validationError}</p>
      )}

      {match.ui_status !== "FINAL" && (
        <button
          type="button"
          className="ui-btn ui-btn--primary"
          disabled={
            saving ||
            authLoading ||
            !currentUser ||
            match.predictions_allowed === false
          }
          onClick={onSave}
        >
          {saving ? t("pickem.saving") : t("match.savePick")}
        </button>
      )}
    </section>
  );
}

function createEmptyMapScores() {
  return Array.from({ length: 5 }, () => ({
    scoreA: "",
    scoreB: "",
  }));
}

function mapSavedMapScores(maps = []) {
  return Array.from({ length: 5 }, (_, index) => ({
    scoreA:
      maps[index]?.pred_exact_a != null ? String(maps[index].pred_exact_a) : "",
    scoreB:
      maps[index]?.pred_exact_b != null ? String(maps[index].pred_exact_b) : "",
  }));
}

function getSavedSeriesScore(prediction) {
  if (!prediction?.series) {
    return null;
  }

  const predA = Number(prediction.series.pred_a);
  const predB = Number(prediction.series.pred_b);

  return `${predA}:${predB}`;
}

function isSeriesMatch(bestOf) {
  return Number(bestOf) === 3 || Number(bestOf) === 5;
}

function buildBo1Payload(winner, scoreA, scoreB) {
  return {
    winner: winner === "A" ? "team_a" : "team_b",
    score_a: Number(scoreA),
    score_b: Number(scoreB),
  };
}

function Bo1Pick({
  match,
  winner,
  setWinner,
  scoreA,
  setScoreA,
  scoreB,
  setScoreB,
  saving,
  authLoading,
  currentUser,
  validationError,
  onSave,
}) {
  const t = useT();

  return (
    <section className="ui-card ui-stack">
      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">{t("match.yourPick")}</span>

          <h2>{t("match.bo1Title")}</h2>

          <p>{t("match.bo1Hint")}</p>
        </div>
      </div>

      <div className="ui-choice ui-choice--versus">
        <button
          type="button"
          className="ui-choice__option"
          aria-pressed={winner === "A"}
          onClick={() => setWinner("A")}
        >
          {match.team_a}
        </button>

        <span className="ui-choice__vs">VS</span>

        <button
          type="button"
          className="ui-choice__option"
          aria-pressed={winner === "B"}
          onClick={() => setWinner("B")}
        >
          {match.team_b}
        </button>
      </div>

      <div className="ui-score">
        <label className="ui-field">
          <span className="ui-field__label">{match.team_a}</span>

          <input
            className="ui-field__input"
            type="number"
            min="0"
            value={scoreA}
            onChange={(event) => setScoreA(event.target.value)}
            placeholder="13"
          />
        </label>

        <span className="ui-score__separator">:</span>

        <label className="ui-field">
          <span className="ui-field__label">{match.team_b}</span>

          <input
            className="ui-field__input"
            type="number"
            min="0"
            value={scoreB}
            onChange={(event) => setScoreB(event.target.value)}
            placeholder="8"
          />
        </label>
      </div>

      {match.ui_status !== "FINAL" && match.predictions_allowed === false && (
        <p className="ui-note ui-note--warn">
          🔒{" "}
          {translateApiMessage(match.lock_reason_code, match.lock_reason) ??
            t("match.locked")}
        </p>
      )}

      {validationError && (
        <p className="ui-note ui-note--danger">{validationError}</p>
      )}

      {!authLoading && !currentUser && (
        <a
          className="ui-btn"
          href={apiUrl(
            `/api/auth/discord?returnTo=${encodeURIComponent(
              window.location.pathname + window.location.search,
            )}`,
          )}
        >
          {t("login.discord")}
        </a>
      )}

      {match.ui_status !== "FINAL" && (
        <button
          className="ui-btn ui-btn--primary"
          type="button"
          disabled={
            saving ||
            authLoading ||
            !currentUser ||
            match.predictions_allowed === false
          }
          onClick={onSave}
        >
          {authLoading
            ? t("match.checkingLogin")
            : saving
              ? t("pickem.saving")
              : t("match.savePick")}
        </button>
      )}
    </section>
  );
}

// Komunikaty walidacji wracają jako KLUCZE, nie gotowe zdania: funkcja jest
// czysta i sprawdzana testem, a tłumacz mieszka w komponencie.
function validateBo1Prediction(winner, scoreA, scoreB) {
  if (!winner) {
    return "match.needWinner";
  }

  if (!validateCs2Score(scoreA, scoreB)) {
    return "match.badScore";
  }

  const scoreWinner = Number(scoreA) > Number(scoreB) ? "A" : "B";

  if (winner !== scoreWinner) {
    return "match.winnerMismatch";
  }

  return null;
}

function validateSeriesPrediction(seriesScore, mapScores, bestOf) {
  if (!seriesScore) {
    return "match.needSeries";
  }

  const requiredMaps = getRequiredMaps(seriesScore);
  const usedMaps = mapScores.slice(0, requiredMaps);

  if (usedMaps.some((map) => !validateCs2Score(map.scoreA, map.scoreB))) {
    return "match.badMapScore";
  }

  const winners = usedMaps.map((map) => getMapWinner(map.scoreA, map.scoreB));

  if (seriesDecidedTooEarly(winners, Number(bestOf))) {
    return "match.seriesTooEarly";
  }

  if (!validateSeries(seriesScore, mapScores, bestOf)) {
    return "match.seriesMismatch";
  }

  return null;
}

function countMapWins(maps = [], side) {
  return maps.filter((map) => {
    if (map.exactA == null || map.exactB == null) {
      return false;
    }

    return side === "A"
      ? Number(map.exactA) > Number(map.exactB)
      : Number(map.exactB) > Number(map.exactA);
  }).length;
}

function hasMapScores(maps = []) {
  return maps.some((map) => map.exactA != null && map.exactB != null);
}

// Wynik serii. Normalnie liczba wygranych map, ale gdy map w bazie nie ma -
// wynik zatwierdzony z zewnętrznego dostawcy zapisuje samo 2:1, bez rozbicia -
// bierzemy serię wprost. Bez tego suma wygranych map dawała 0:0, czyli liczbę
// nieprawdziwą pokazaną tak samo pewnie jak prawdziwa.
function resolveSeriesScore(result) {
  if (hasMapScores(result.maps)) {
    return {
      a: countMapWins(result.maps, "A"),
      b: countMapWins(result.maps, "B"),
    };
  }

  return {
    a: result.series?.a ?? null,
    b: result.series?.b ?? null,
  };
}

// Wynik meczu BO1 to wynik jedynej mapy. Gdy go nie ma, zostaje sama seria
// (1:0) - mówi, kto wygrał, choć nie mówi, jakim wynikiem.
function resolveSingleMapScore(result) {
  const mapa = result.maps?.[0];

  if (mapa?.exactA != null && mapa?.exactB != null) {
    return { a: mapa.exactA, b: mapa.exactB };
  }

  return {
    a: result.series?.a ?? null,
    b: result.series?.b ?? null,
  };
}

function MapBreakdown({ teamA, teamB, maps, mapyVeto }) {
  const t = useT();

  if (maps.length === 0) {
    return null;
  }

  return (
    <div className="ui-card ui-card--flat ui-card--tight ui-stack ui-stack--tight">
      {maps.map((map) => (
        <div className="ui-map-row" key={map.no}>
          <span className="ui-map-row__label">
            {/* Po meczu nazwa mapy jest wazniejsza niz jej numer - "Nuke"
                mowi cos komus, kto oglada powtorke, a "Mapa 2" nie. */}
            {mapNameFor(mapyVeto, map.no) ?? t("common.mapNo", { no: map.no })}
          </span>

          <ScoreLine
            compact
            teamA={teamA}
            teamB={teamB}
            scoreA={map.scoreA}
            scoreB={map.scoreB}
          />
        </div>
      ))}

      {/* ATRYBUCJA JEDZIE Z DANYMI, nie z formularzem.

          Pierwsza wersja rysowala ja tylko w SeriesMapScores, czyli
          w formularzu typowania - a ten nie renderuje sie na meczu
          rozstrzygnietym ani dla niezalogowanego. Skutek: na stronie
          zakonczonego meczu stala nazwa mapy od dostawcy BEZ wskazania
          zrodla, czego wymaga ich regulamin. Tutaj przyklejona jest do
          komponentu, ktory te dane pokazuje, wiec nie da sie ich
          wyswietlic bez niej. */}
      <MapsSource maps={mapyVeto} />
    </div>
  );
}

function CommunitySplit({ teamA, teamB, sideA, sideB }) {
  const t = useT();

  const percentageA = sideA?.percentage ?? 0;
  const percentageB = sideB?.percentage ?? 0;

  return (
    <div className="ui-stack ui-stack--tight">
      <div className="ui-row ui-row--between ui-row--full">
        <span className="ui-split-side">
          <strong>{teamA}</strong>

          <span>{percentageA}%</span>
        </span>

        <span className="ui-split-side ui-split-side--b">
          <strong>{teamB}</strong>

          <span>{percentageB}%</span>
        </span>
      </div>

      <div className="ui-split">
        <div className="ui-split__a" style={{ width: `${percentageA}%` }} />

        <div className="ui-split__b" style={{ width: `${percentageB}%` }} />
      </div>

      <div className="ui-row ui-row--between ui-row--full">
        <span className="ui-stat__hint">
          {formatPicksCount(t, sideA?.picks ?? 0)}
        </span>

        <span className="ui-stat__hint">
          {formatPicksCount(t, sideB?.picks ?? 0)}
        </span>
      </div>
    </div>
  );
}

// Pick'Em Booster: mnoznik x2 na JEDEN mecz dziennie.
//
// TRZY STANY, bo gracz musi widziec nie tylko "czy moge", ale i "gdzie
// poszedl dzisiejszy Booster" - inaczej po wejsciu na inny mecz zobaczylby
// wylacznie wyszarzony przycisk bez wyjasnienia.
//
// DWA KLIKNIECIA, CELOWO. Boostera nie da sie przeniesc ani cofnac, a to
// jedyna taka akcja gracza na tej stronie - typ wolno poprawiac do blokady.
// Pojedynczy przycisk obok "Zapisz typ" zuzywalby cala dobe przypadkiem.
function BoosterPick({ match, booster, aktywujacy, onActivate }) {
  const t = useT();
  const [pyta, setPyta] = useState(false);

  const naTymMeczu = booster && Number(booster.matchId) === Number(match.id);
  const naInnym = booster && !naTymMeczu;

  return (
    <section className="ui-card">
      <h2 className="ui-card__title">⚡ {t("scoring.booster.title")}</h2>

      {naTymMeczu && (
        <p className="ui-note ui-note--ok">{t("booster.onThisMatch")}</p>
      )}

      {naInnym && <p className="ui-note">{t("booster.onOtherMatch")}</p>}

      {!booster && (
        <>
          <p className="ui-note">{t("booster.lead")}</p>

          {pyta ? (
            <>
              <p className="ui-note ui-note--warn">{t("booster.confirm")}</p>

              <div className="ui-row">
                <button
                  className="ui-btn ui-btn--primary"
                  type="button"
                  disabled={aktywujacy}
                  onClick={onActivate}
                >
                  {aktywujacy ? t("pickem.saving") : t("booster.confirmYes")}
                </button>

                <button
                  className="ui-btn"
                  type="button"
                  disabled={aktywujacy}
                  onClick={() => setPyta(false)}
                >
                  {t("common.cancel")}
                </button>
              </div>
            </>
          ) : (
            <button
              className="ui-btn ui-btn--primary"
              type="button"
              disabled={match.predictions_allowed === false}
              onClick={() => setPyta(true)}
            >
              ⚡ {t("booster.activate")}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function MatchPage() {
  const t = useT();

  const { slug, matchId } = useParams();
  const { realtimeRefresh } = useOutletContext();
  const { user: currentUser, authLoading } = useAuth();

  // Potwierdzenie zapisu idzie powiadomieniem, a nie notatką w treści:
  // przycisk "Zapisz typ" stoi pod pięcioma mapami, więc komunikat
  // w stałym miejscu strony lądował poza ekranem i wyglądało to tak,
  // jakby kliknięcie nic nie zrobiło.
  const toast = useToast();

  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [winner, setWinner] = useState(null);
  const [scoreA, setScoreA] = useState("");
  const [scoreB, setScoreB] = useState("");
  const [validationError, setValidationError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [seriesScore, setSeriesScore] = useState(null);
  const [mapScores, setMapScores] = useState(createEmptyMapScores());
  const [matchResultStan, setMatchResult] = useState(null);
  const [myPointsStan, setMyPoints] = useState(null);
  const [pickStats, setPickStats] = useState(null);

  // Boostery gracza w tym turnieju. null znaczy "jeszcze nie wiemy" i jest
  // czyms innym niz pusta tablica ("wiemy, ze nie ma zadnego") - przycisk
  // pokazany w pierwszym z tych stanow zuzylby cala dobe jednym kliknieciem.
  // JEDEN stan, a nie osobne "czy gotowe": tamto trzeba by zerowac w ciele
  // efektu, czego ten plik unika takze przy punktach gracza.
  const [boostery, setBoostery] = useState(null);
  const [dzisiaj, setDzisiaj] = useState(null);
  const [aktywujacy, setAktywujacy] = useState(false);

  // Mapy po veto. Pusta tablica znaczy "jeszcze nie wiadomo" - veto
  // odbywa sie tuz przed seria, wiec przez wiekszosc zycia strony tych
  // danych po prostu nie ma.
  const [mapyMeczu, setMapyMeczu] = useState([]);

  // Te trzy rzeczy maja sens tylko dla rozstrzygnietego meczu (a punkty
  // dodatkowo tylko dla zalogowanego). Wyliczamy je przy renderze zamiast
  // zerowac stan w ciele efektu - takie setState powoduje dodatkowy przebieg.
  const finalowy = match?.ui_status === "FINAL";

  const matchResult = finalowy ? matchResultStan : null;
  const myPoints = finalowy && currentUser ? myPointsStan : null;

  // Wynik do pokazania w karcie "Rezultat". Dwie liczby, bo BO1 pokazuje
  // wynik jedynej mapy (13:10), a dłuższa seria liczbę wygranych map (2:1).
  // Booster TEGO meczu albo dzisiejszy z innego - wyliczane przy renderze,
  // tak jak punkty i wynik wyzej.
  //
  // DZISIEJSZA DATA POCHODZI Z SERWERA. Doba Boostera biegnie wedlug
  // Europe/Warsaw, a przegladarka stoi w strefie uzytkownika - liczone
  // tutaj dawaloby graczowi spoza Polski inny dzien niz ten, ktorym mierzy
  // go serwer, i to akurat o polnocy, gdy Booster sie odnawia.
  const boosterTegoMeczu = (boostery || []).find(
    (b) => Number(b.matchId) === Number(match?.id),
  );

  const boosterDnia =
    boosterTegoMeczu || !dzisiaj
      ? null
      : (boostery || []).find((b) => b.dzien === dzisiaj);

  const booster = boosterTegoMeczu || boosterDnia || null;

  const wynikSerii = matchResult ? resolveSeriesScore(matchResult) : null;
  const wynikMapy = matchResult ? resolveSingleMapScore(matchResult) : null;

  function resetPredictionForm() {
    setWinner(null);
    setScoreA("");
    setScoreB("");
    setSeriesScore(null);
    setMapScores(createEmptyMapScores());
  }

  useEffect(() => {
    if (!realtimeRefresh?.version) {
      return;
    }

    const payload = realtimeRefresh.payload;

    if (payload?.slug && String(payload.slug) !== String(slug)) {
      return;
    }

    if (payload?.matchId && String(payload.matchId) !== String(matchId)) {
      return;
    }

    let anulowane = false;

    async function refreshMatchPage() {
      try {
        const data = await getPublicMatch(matchId);

        // CZTERY zapytania po kolei, wiec flagi nie da sie sprawdzic RAZ.
        // Miedzy jednym a drugim uzytkownik zdazy przejsc na inny mecz -
        // matchId siedzi w zaleznosciach - a wtedy kazdy nastepny zapis
        // opisuje mecz, ktorego juz nie ma na ekranie. Stad sprawdzenie
        // po kazdym await, a nie tylko po pierwszym.
        if (anulowane) return;

        const foundMatch = data.match;

        if (!foundMatch) {
          return;
        }

        setMatch(foundMatch);

        // Veto konczy sie tuz przed seria, wiec mapy potrafia pojawic
        // sie u kogos, kto juz ma te strone otwarta.
        setMapyMeczu(Array.isArray(data.maps) ? data.maps : []);

        const stats = await getMatchPickStats(slug, matchId);

        if (anulowane) return;

        setPickStats(stats);

        if (foundMatch.ui_status === "FINAL") {
          const result = await getPublicMatchResult(matchId);

          if (anulowane) return;

          setMatchResult(result);

          if (currentUser) {
            const points = await getMyMatchPoints(matchId);

            if (anulowane) return;

            setMyPoints(points.points ?? null);
          }
        }
      } catch (err) {
        console.error("MATCH REALTIME REFRESH ERROR:", err);
      }
    }

    refreshMatchPage();

    return () => {
      anulowane = true;
    };
  }, [realtimeRefresh, slug, matchId, currentUser]);

  useEffect(() => {
    if (!finalowy || !currentUser) return;

    let anulowane = false;

    async function loadMyPoints() {
      try {
        const data = await getMyMatchPoints(match.id);

        if (anulowane) return;

        setMyPoints(data.points ?? null);
      } catch (err) {
        console.error("MATCH POINTS LOAD ERROR:", err);

        if (!anulowane) setMyPoints(null);
      }
    }

    loadMyPoints();

    return () => {
      anulowane = true;
    };
  }, [finalowy, match, currentUser]);

  // Boostery gracza w tym turnieju. Trasa oddaje TAKZE te z minionych dni -
  // znaczek przy rozliczonym meczu tlumaczy, skad wzielo sie podwojenie.
  const eventId = match?.event_id ?? null;

  useEffect(() => {
    if (!currentUser || !eventId) return;

    let anulowane = false;

    async function loadBoosters() {
      try {
        const data = await getMyBoosters(eventId);

        if (!anulowane) {
          setBoostery(Array.isArray(data?.boosters) ? data.boosters : []);
          setDzisiaj(data?.dzisiaj ?? null);
        }
      } catch (err) {
        // Brak tabeli (migracja 0016 jeszcze nieuruchomiona) albo awaria.
        // Zostajemy przy null, czyli "nie wiemy" - karta sie nie pokaze.
        console.error("BOOSTERS LOAD ERROR:", err);
      }
    }

    loadBoosters();

    return () => {
      anulowane = true;
    };
  }, [currentUser, eventId]);

  useEffect(() => {
    let anulowane = false;

    async function loadMatch() {
      try {
        // Jeden mecz zamiast calej listy turnieju.
        const data = await getPublicMatch(matchId);

        if (anulowane) return;

        const foundMatch = data.match;

        if (!foundMatch) {
          throw new Error(t("match.notFound"));
        }

        resetPredictionForm();
        setValidationError(null);

        setMatch(foundMatch);
        setMapyMeczu(Array.isArray(data.maps) ? data.maps : []);
      } catch (err) {
        if (!anulowane) setError(err.message);
      } finally {
        // `return` z bloku `try` nie omija `finally`, a nowszy przebieg
        // zdazyl juz zapalic ladowanie.
        if (!anulowane) setLoading(false);
      }
    }

    loadMatch();

    return () => {
      anulowane = true;
    };
  }, [slug, matchId, t]);

  useEffect(() => {
    let anulowane = false;

    async function loadPickStats() {
      try {
        const data = await getMatchPickStats(slug, matchId);

        if (!anulowane) setPickStats(data);
      } catch (err) {
        console.error("MATCH PICK STATS ERROR:", err);
      }
    }

    loadPickStats();

    return () => {
      anulowane = true;
    };
  }, [slug, matchId]);

  useEffect(() => {
    if (!finalowy) return;

    let anulowane = false;

    async function loadMatchResult() {
      try {
        const data = await getPublicMatchResult(match.id);

        if (!anulowane) setMatchResult(data);
      } catch (err) {
        console.error("MATCH RESULT ERROR:", err);
      }
    }

    loadMatchResult();

    return () => {
      anulowane = true;
    };
  }, [finalowy, match]);


  useEffect(() => {
    if (!match || !currentUser?.id) {
      return;
    }

    let anulowane = false;

    async function loadPrediction() {
      try {
        setValidationError(null);

        const data = await getMatchPrediction(match.id);

        // Ten efekt pisze do FORMULARZA, a nie do widoku: setWinner,
        // setScoreA, setScoreB, setSeriesScore, setMapScores i czyszczenie
        // przez resetPredictionForm(). Chodzi na `match`, ktory podmienia
        // kazde odswiezenie z gniazda, wiec bez flagi spozniona odpowiedz
        // nadpisuje to, co uzytkownik WLASNIE wpisuje - albo czysci pola.
        // Utrata wpisanego typu, nie mrugniecie spinnera.
        if (anulowane) return;

        const prediction = data.prediction;

        if (!prediction) {
          resetPredictionForm();
          return;
        }

        if (isSeriesMatch(match.best_of) && prediction.series) {
          setSeriesScore(getSavedSeriesScore(prediction));

          if (Array.isArray(prediction.maps)) {
            setMapScores(mapSavedMapScores(prediction.maps));
          }

          return;
        }

        if (prediction.winner === "team_a") {
          setWinner("A");
        } else if (prediction.winner === "team_b") {
          setWinner("B");
        }

        setScoreA(prediction.score_a != null ? String(prediction.score_a) : "");

        setScoreB(prediction.score_b != null ? String(prediction.score_b) : "");
      } catch (err) {
        console.error("PREDICTION LOAD ERROR:", err);
      }
    }

    loadPrediction();

    return () => {
      anulowane = true;
    };
  }, [match, currentUser]);

  // Po wylogowaniu formularz trzeba wyczyscic, ale nie w efekcie - to
  // zalecany przez Reacta reset stanu przy zmianie wejscia, robiony w trakcie
  // renderu. Reagujemy tylko na przejscie zalogowany -> wylogowany, bo
  // formularz bywa wypelniany zapisanym typem i nie wolno go nadpisac.
  const [bylZalogowany, setBylZalogowany] = useState(false);

  if (!authLoading && Boolean(currentUser) !== bylZalogowany) {
    setBylZalogowany(Boolean(currentUser));

    if (!currentUser) {
      resetPredictionForm();
      setValidationError(null);
    }
  }

  async function handleBoosterActivate() {
    try {
      setAktywujacy(true);

      const odpowiedz = await activateMatchBooster(match.id);

      setBoostery((lista) => [
        ...(lista || []),
        { matchId: match.id, dzien: odpowiedz?.dzien ?? null },
      ]);
      toast.success(t("booster.activated"));
    } catch (err) {
      // Odmowy serwera (zuzyty, nie ten dzien, mecz juz trwa) sa juz tutaj
      // przetlumaczone: apiRequest przepuszcza `code` przez
      // translateApiMessage, zanim rzuci bledem.
      toast.error(err.message);
    } finally {
      setAktywujacy(false);
    }
  }

  async function handleBo1Save() {
    setValidationError(null);

    if (!currentUser) {
      setValidationError(t("match.needLogin"));
      return;
    }

    const validationMessage = validateBo1Prediction(winner, scoreA, scoreB);

    if (validationMessage) {
      setValidationError(t(validationMessage));
      return;
    }

    try {
      setSaving(true);

      await saveMatchPrediction(
        match.id,
        buildBo1Payload(winner, scoreA, scoreB),
      );

      toast.success(t("match.saved"));
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSeriesSave(bestOf) {
    setValidationError(null);

    if (!currentUser) {
      setValidationError(t("match.needLogin"));
      return;
    }

    const validationMessage = validateSeriesPrediction(
      seriesScore,
      mapScores,
      bestOf,
    );

    if (validationMessage) {
      setValidationError(t(validationMessage));
      return;
    }

    const payload = buildSeriesPayload(seriesScore, mapScores);

    try {
      setSaving(true);

      await saveMatchPrediction(match.id, payload);

      toast.success(t("match.saved"));
    } catch (err) {
      console.error(`BO${bestOf} SAVE ERROR:`, err);
      setValidationError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="ui-page">
      <BackLink to={`/events/${slug}/matches`}>
        {t("match.backToList")}
      </BackLink>

      {loading && (
        <div
          className="ui-stack"
          aria-busy="true"
          aria-label={t("match.loading")}
        >
          <div className="ui-skeleton ui-skeleton--row" />

          <div className="ui-skeleton ui-skeleton--row" />
        </div>
      )}

      {!loading && error && (
        <div className="ui-error" role="alert">
          <span className="ui-error__icon" aria-hidden="true">
            ⚠️
          </span>

          <strong className="ui-error__title">{t("match.error")}</strong>

          <p className="ui-error__text">{error}</p>
        </div>
      )}

      {!loading && !error && match && (
        <>
          <section className="ui-card ui-stack">
            <div className="ui-row ui-row--between ui-row--wrap ui-row--full">
              <span className="ui-kicker">
                Pick&apos;Em · BO{match.best_of}
              </span>

              {match.ui_status === "FINAL" ? (
                <span className="ui-badge">{t("match.finished")}</span>
              ) : match.predictions_allowed === false ? (
                <span className="ui-badge ui-badge--warn">
                  {t("matchState.locked")}
                </span>
              ) : (
                <span className="ui-badge ui-badge--ok">
                  {t("matchState.open")}
                </span>
              )}
            </div>

            <div className="ui-match">
              <div className="ui-match__team">
                <span className="ui-match__side">A</span>

                <strong className="ui-match__name">{match.team_a}</strong>
              </div>

              <span className="ui-match__vs">VS</span>

              <div className="ui-match__team ui-match__team--b">
                <span className="ui-match__side">B</span>

                <strong className="ui-match__name">{match.team_b}</strong>
              </div>
            </div>

          </section>

          {match.ui_status === "FINAL" && matchResult && (
            <section className="ui-card ui-stack">
              <div className="ui-section-head">
                <div>
                  <span className="ui-kicker">{t("match.result.kicker")}</span>

                  <h2>{t("match.result.title")}</h2>
                </div>
              </div>

              {Number(match.best_of) === 1 ? (
                <ScoreLine
                  teamA={match.team_a}
                  teamB={match.team_b}
                  scoreA={wynikMapy.a}
                  scoreB={wynikMapy.b}
                />
              ) : (
                <>
                  <ScoreLine
                    teamA={match.team_a}
                    teamB={match.team_b}
                    scoreA={wynikSerii.a}
                    scoreB={wynikSerii.b}
                  />

                  <MapBreakdown
                    mapyVeto={mapyMeczu}
                    teamA={match.team_a}
                    teamB={match.team_b}
                    maps={matchResult.maps
                      .filter((map) => map.exactA != null && map.exactB != null)
                      .map((map) => ({
                        no: map.mapNo,
                        scoreA: map.exactA,
                        scoreB: map.exactB,
                      }))}
                  />
                </>
              )}
            </section>
          )}

          {match.ui_status === "FINAL" && !currentUser && (
            <section className="ui-card ui-stack">
              <div className="ui-section-head">
                <div>
                  <span className="ui-kicker">{t("match.yourPick")}</span>

                  <h2>{t("match.howYouDid")}</h2>
                </div>
              </div>

              <p className="ui-note">{t("match.loginToSee")}</p>

              <a
                className="ui-btn"
                href={apiUrl(
                  `/api/auth/discord?returnTo=${encodeURIComponent(
                    window.location.pathname + window.location.search,
                  )}`,
                )}
              >
                {t("login.discord")}
              </a>
            </section>
          )}

          {match.ui_status === "FINAL" && currentUser && myPoints && (
            <section className="ui-card ui-card--accent ui-stack">
              <div className="ui-section-head">
                <div>
                  <span className="ui-kicker">{t("match.yourScore")}</span>

                  <h2>{t("match.pointsEarned")}</h2>
                </div>
              </div>

              <div className="ui-stats">
                <div className="ui-stat ui-stat--featured">
                  <span>{t("myPicks.total")}</span>

                  <strong>⭐ {myPoints.total}</strong>

                  <small>{t("match.totalHint")}</small>
                </div>

                <div className="ui-stat">
                  <span>{t("myPicks.series")}</span>

                  <strong>{myPoints.series}</strong>

                  <small>{t("match.seriesHintPoints")}</small>
                </div>

                <div className="ui-stat">
                  <span>{t("myPicks.maps")}</span>

                  <strong>{myPoints.maps}</strong>

                  <small>{t("match.mapsHintPoints")}</small>
                </div>
              </div>
            </section>
          )}

          {pickStats?.locked && (
            <section className="ui-card ui-stack">
              <div className="ui-section-head">
                <div>
                  <span className="ui-kicker">
                    {t("match.community.kicker")}
                  </span>

                  <h2>{t("match.community.title")}</h2>
                </div>
              </div>

              {(pickStats.picks?.total ?? 0) === 0 ? (
                <div className="ui-empty">
                  <span className="ui-empty__icon" aria-hidden="true">
                    🤷
                  </span>

                  <strong className="ui-empty__title">
                    {t("match.community.emptyTitle")}
                  </strong>

                  <p className="ui-empty__text">
                    {t("match.community.emptyText")}
                  </p>
                </div>
              ) : (
                <>
                  {/* Podpisy, pasek i liczby to jeden blok - wcześniej ten sam
                      podpis renderował się dwa razy, raz warunkowo i raz na
                      stałe, więc przy zerze typów widać było komunikat "brak"
                      i zaraz pod nim 0% dla obu drużyn. */}
                  <CommunitySplit
                    teamA={match.team_a}
                    teamB={match.team_b}
                    sideA={pickStats.picks?.team_a}
                    sideB={pickStats.picks?.team_b}
                  />

                  <div className="ui-row ui-row--between ui-row--wrap ui-row--full">
                    <span className="ui-stat__hint">
                      {t("match.community.total")}{" "}
                      <strong>{pickStats.picks?.total ?? 0}</strong>
                    </span>

                    {pickStats.popular_score && (
                      <span className="ui-stat__hint">
                        {t("match.community.popular")}{" "}
                        <strong>
                          {pickStats.popular_score.score_a}:
                          {pickStats.popular_score.score_b}
                        </strong>{" "}
                        ({formatPicksCount(t, pickStats.popular_score.picks)})
                      </span>
                    )}
                  </div>

                  {pickStats.maps?.length > 0 && (
                    <div className="ui-stack">
                      <div className="ui-section-head">
                        <div>
                          <span className="ui-kicker">{t("myPicks.maps")}</span>

                          <h3>{t("match.community.mapsTitle")}</h3>
                        </div>
                      </div>

                      {pickStats.maps.map((map) => (
                        <div
                          className="ui-card ui-card--flat ui-card--tight ui-stack ui-stack--tight"
                          key={map.map_no}
                        >
                          <span className="ui-kicker">
                            {t("common.mapNo", { no: map.map_no })}
                          </span>

                          <CommunitySplit
                            teamA={match.team_a}
                            teamB={match.team_b}
                            sideA={map.team_a}
                            sideB={map.team_b}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {match.ui_status === "FINAL" &&
            Number(match.best_of) === 1 &&
            currentUser && (
              <section className="ui-card ui-stack">
                <div className="ui-section-head">
                  <div>
                    <span className="ui-kicker">{t("match.yourPick")}</span>

                    <h2>{t("match.whatYouPicked")}</h2>
                  </div>
                </div>

                {scoreA !== "" && scoreB !== "" ? (
                  <ScoreLine
                    teamA={match.team_a}
                    teamB={match.team_b}
                    scoreA={scoreA}
                    scoreB={scoreB}
                  />
                ) : (
                  <p className="ui-note">{t("match.noPick")}</p>
                )}
              </section>
            )}

          {/*
            Booster STOI NAD formularzem typu, bo decyzja "na ktory mecz"
            zapada przed decyzja "jakim wynikiem", a nie po niej. Warunek
            `boostery !== null` trzyma karte schowana, dopoki nie wiemy, czy
            gracz ma juz dzisiejszego Boostera - przycisk pokazany na slepo
            zuzylby cala dobe jednym kliknieciem.
          */}
          {match.ui_status !== "FINAL" && currentUser && boostery !== null && (
            <BoosterPick
              match={match}
              booster={booster}
              aktywujacy={aktywujacy}
              onActivate={handleBoosterActivate}
            />
          )}

          {match.ui_status !== "FINAL" && Number(match.best_of) === 1 && (
            <Bo1Pick
              match={match}
              winner={winner}
              setWinner={setWinner}
              scoreA={scoreA}
              setScoreA={setScoreA}
              scoreB={scoreB}
              setScoreB={setScoreB}
              saving={saving}
              authLoading={authLoading}
              currentUser={currentUser}
              validationError={validationError}
              onSave={handleBo1Save}
            />
          )}

          {match.ui_status === "FINAL" &&
            isSeriesMatch(match.best_of) &&
            currentUser && (
              <section className="ui-card ui-stack">
                <div className="ui-section-head">
                  <div>
                    <span className="ui-kicker">{t("match.yourPick")}</span>

                    <h2>{t("match.whatYouPicked")}</h2>
                  </div>
                </div>

                {seriesScore ? (
                  <>
                    <ScoreLine
                      teamA={match.team_a}
                      teamB={match.team_b}
                      scoreA={seriesScore.split(":")[0]}
                      scoreB={seriesScore.split(":")[1]}
                    />

                    <MapBreakdown
                      mapyVeto={mapyMeczu}
                      teamA={match.team_a}
                      teamB={match.team_b}
                      maps={mapScores
                        .slice(0, getRequiredMaps(seriesScore))
                        .map((map, index) => ({
                          no: index + 1,
                          scoreA: map.scoreA,
                          scoreB: map.scoreB,
                        }))}
                    />
                  </>
                ) : (
                  <p className="ui-note">{t("match.noPick")}</p>
                )}
              </section>
            )}

          {match.ui_status !== "FINAL" && isSeriesMatch(match.best_of) && (
            <SeriesPick
              mapyVeto={mapyMeczu}
              match={match}
              seriesScore={seriesScore}
              setSeriesScore={setSeriesScore}
              mapScores={mapScores}
              setMapScores={setMapScores}
              saving={saving}
              authLoading={authLoading}
              currentUser={currentUser}
              validationError={validationError}
              onSave={() => handleSeriesSave(Number(match.best_of))}
            />
          )}
        </>
      )}
    </main>
  );
}

export default MatchPage;
