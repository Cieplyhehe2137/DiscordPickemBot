import { useEffect, useState } from "react";

import { getPhaseResults, getScoring } from "../lib/api.js";
import { pointsForEvent } from "../lib/scoring.js";
import { markHits } from "../lib/teamPickHits.js";
import { KOLUMNY_DOUBLE_ELIM, maPozycjeWejscia } from "../lib/bracket.js";
import PhaseBracket from "./PhaseBracket.jsx";
import { useT } from "../i18n/useLanguage.js";

// Po zamknięciu fazy gracz widział wyłącznie swój zapisany typ - nigdzie na
// WWW nie było oficjalnego wyniku ani informacji, ile punktów faza dała.
// Wszystkie GET-y z wynikami faz są adminowe, więc dane istniały w bazie
// bez publicznego widoku.
//
// Komponent renderuje się dopiero, gdy wynik został opublikowany
// (published = true), więc na otwartej fazie nie zaśmieca formularza.

function Lista({ tytul, wybrane, poprawne, punktyZa }) {
  const t = useT();

  const pozycje = markHits(wybrane, poprawne);
  const liczbaTrafien = pozycje.filter((p) => p.hit).length;

  return (
    <div className="ui-card ui-card--flat ui-stack ui-stack--tight">
      <div className="ui-row ui-row--between ui-row--wrap ui-row--full">
        <strong>{tytul}</strong>

        {pozycje.length > 0 && (
          <span
            className={`ui-badge ${liczbaTrafien > 0 ? "ui-badge--ok" : ""}`}
          >
            {punktyZa
              ? t("phaseResults.hitsWithPoints", {
                  hits: liczbaTrafien,
                  total: pozycje.length,
                  points: liczbaTrafien * punktyZa,
                })
              : t("common.hits", {
                  hits: liczbaTrafien,
                  total: pozycje.length,
                })}
          </span>
        )}
      </div>

      <div className="ui-stack ui-stack--tight">
        <span className="ui-stat__hint">{t("phaseResults.official")}</span>

        <div className="ui-row ui-row--wrap">
          {(poprawne || []).length === 0 ? (
            <span className="ui-stat__hint">—</span>
          ) : (
            poprawne.map((team) => (
              <span className="ui-badge ui-team ui-badge--accent" key={team}>
                {team}
              </span>
            ))
          )}
        </div>
      </div>

      {pozycje.length > 0 && (
        <div className="ui-stack ui-stack--tight">
          <span className="ui-stat__hint">{t("myPicks.yourPick")}</span>

          <div className="ui-row ui-row--wrap">
            {pozycje.map(({ team, hit }) => (
              <span
                className={`ui-badge ui-team ${hit ? "ui-badge--ok" : "ui-badge--danger"}`}
                key={team}
              >
                {hit ? "✓" : "✕"} {team}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Stawki przychodzą z serwera, bo do tej pory stały tutaj wpisane wprost -
// jedenaście liczb będących drugą kopią rules/scoring.js. Nagłówek tamtego
// pliku opisuje, czym kończy się taka kopia: regulamin pokazywał 4/4/2 tam,
// gdzie bot liczył 3/3/1, i nic tego nie zgłaszało.
function PhaseResults({ slug, phase }) {
  const t = useT();

  const [dane, setDane] = useState(null);
  const [stawki, setStawki] = useState(null);
  const [historia, setHistoria] = useState([]);
  const [blad, setBlad] = useState("");

  useEffect(() => {
    let anulowane = false;

    async function pobierz() {
      try {
        const odpowiedz = await getPhaseResults(slug, phase);
        if (!anulowane) setDane(odpowiedz);
      } catch (err) {
        console.error("PHASE RESULTS ERROR:", err);
        if (!anulowane) setBlad(err.message || "");
      }
    }

    // Stawki idą osobnym torem i mają WŁASNY catch. Gdyby dzieliły los
    // wyniku fazy, nieudany strzał po punktację chowałby cały oficjalny
    // wynik - a wynik da się pokazać bez dopisku o punktach.
    async function pobierzStawki() {
      try {
        const punktacja = await getScoring();

        if (!anulowane) {
          setStawki(punktacja?.scoring ?? null);
          setHistoria(punktacja?.history ?? []);
        }
      } catch (err) {
        console.error("SCORING ERROR:", err);
      }
    }

    pobierz();
    pobierzStawki();

    return () => {
      anulowane = true;
    };
  }, [slug, phase]);

  // Brak stawki daje undefined, a Lista pomija wtedy dopisek "· X pkt"
  // i zostawia samo "3/5 trafione". Lepsze niż liczba wzięta z powietrza.
  const punkty = (sciezka) =>
    pointsForEvent(stawki, historia, dane?.event?.slug, sciezka) ??
    undefined;

  if (blad || !dane?.published) {
    return null;
  }

  const { results, prediction, points, kind, sloty } = dane;

  // Te same dane po KLUCZU SLOTU (migracja 0018). Odpowiedz sprzed migracji
  // ich nie ma - drabinka wraca wtedy do nazw kolumn.
  const { resultsSloty, predictionSloty } = dane;

  return (
    <section className="ui-card ui-stack">
      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">{t("phaseResults.kicker")}</span>

          <h2>{t("phaseResults.title")}</h2>
        </div>

        {points !== null && (
          <span className="ui-badge ui-badge--accent">
            {t("common.points", { count: points })}
          </span>
        )}
      </div>

      {!prediction && (
        <p className="ui-note">{t("phaseResults.noPick")}</p>
      )}

      {kind === "swiss" && (
        <>
          <Lista
            tytul={t("phaseResults.teams30")}
            wybrane={prediction?.three_zero}
            poprawne={results.three_zero}
            punktyZa={punkty("SWISS.PICK_3_0")}
          />
          <Lista
            tytul={t("phaseResults.teams03")}
            wybrane={prediction?.zero_three}
            poprawne={results.zero_three}
            punktyZa={punkty("SWISS.PICK_0_3")}
          />
          <Lista
            tytul={t("phaseResults.advancing")}
            wybrane={prediction?.advancing}
            poprawne={results.advancing}
            punktyZa={punkty("SWISS.ADVANCING")}
          />
        </>
      )}

      {kind === "playoffs" && (
        <>
          <Lista
            tytul={t("phaseResults.semifinalists")}
            wybrane={prediction?.semifinalists}
            poprawne={results.semifinalists}
            punktyZa={punkty("PLAYOFFS.SEMIFINALIST")}
          />
          <Lista
            tytul={t("phaseResults.finalists")}
            wybrane={prediction?.finalists}
            poprawne={results.finalists}
            punktyZa={punkty("PLAYOFFS.FINALIST")}
          />
          <Lista
            tytul={t("phaseResults.winner")}
            wybrane={prediction?.winner ? [prediction.winner] : []}
            poprawne={results.winner ? [results.winner] : []}
            punktyZa={punkty("PLAYOFFS.WINNER")}
          />
          <Lista
            tytul={t("phaseResults.thirdPlace")}
            wybrane={
              prediction?.third_place_winner
                ? [prediction.third_place_winner]
                : []
            }
            poprawne={
              results.third_place_winner ? [results.third_place_winner] : []
            }
            punktyZa={punkty("PLAYOFFS.THIRD_PLACE")}
          />
        </>
      )}

      {kind === "playin" && (
        <Lista
          tytul={t("phaseResults.advancingTeams")}
          wybrane={prediction?.teams}
          poprawne={results.teams}
          punktyZa={punkty("PLAY_IN.CORRECT_PICK")}
        />
      )}

      {/* DRABINKA ALBO PLASKIE LISTY, nigdy oboje naraz.
          Dla dzisiejszego formatu drabinka pokazuje DOKLADNIE to samo co
          listy - sloty sa rownolegle, wiec wychodzi jedna kolumna z czterema
          pozycjami - i strona wypisywala kazdy oficjalny wynik dwa razy pod
          rzad. Zadnego testu to nie ruszalo, bo oba widoki byly osobno
          poprawne; widac to bylo dopiero na ekranie IEM Krakow 2026.
          Drabinka wchodzi wiec tam, gdzie wnosi informacje: gdy format
          opisuje pozycje wejscia. Kazdy dzisiejszy turniej zostaje przy
          listach i wyglada tak, jak wygladal. */}
      {kind === "doubleelim" && maPozycjeWejscia(sloty) && (
        <PhaseBracket
          sloty={sloty}
          results={results}
          prediction={prediction}
          kolumny={KOLUMNY_DOUBLE_ELIM}
          resultsSloty={resultsSloty}
          predictionSloty={predictionSloty}
        />
      )}

      {kind === "doubleelim" && !maPozycjeWejscia(sloty) && (
        <>
          <Lista
            tytul="Upper Final A"
            wybrane={prediction?.upper_final_a}
            poprawne={results.upper_final_a}
            punktyZa={punkty("DOUBLE_ELIM.UPPER_FINAL")}
          />
          <Lista
            tytul="Lower Final A"
            wybrane={prediction?.lower_final_a}
            poprawne={results.lower_final_a}
            punktyZa={punkty("DOUBLE_ELIM.LOWER_FINAL")}
          />
          <Lista
            tytul="Upper Final B"
            wybrane={prediction?.upper_final_b}
            poprawne={results.upper_final_b}
            punktyZa={punkty("DOUBLE_ELIM.UPPER_FINAL")}
          />
          <Lista
            tytul="Lower Final B"
            wybrane={prediction?.lower_final_b}
            poprawne={results.lower_final_b}
            punktyZa={punkty("DOUBLE_ELIM.LOWER_FINAL")}
          />
        </>
      )}
    </section>
  );
}

export default PhaseResults;
