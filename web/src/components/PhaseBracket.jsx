import { zbudujDrabinke, drabinkaMaDane } from "../lib/bracket.js";
import { useT } from "../i18n/useLanguage.js";

// Drabinka fazy: sloty ustawione w kolumny według pozycji wejścia.
//
// Cztery płaskie listy jedna pod drugą wystarczały dla dzisiejszego formatu,
// bo jego sloty są równoległe - dwie połówki po dwa finały. Format
// IEM Kraków 2027 ustawia je w hierarchii i tego płaskie listy nie pokazują.
//
// Cały układ liczy lib/bracket.js, żeby dało się go przetestować bez
// przeglądarki. Tutaj zostaje samo rysowanie.
//
// KOMPONENT NIE ZASTĘPUJE FORMULARZA TYPOWANIA. Rysuje wyłącznie to, co już
// jest rozstrzygnięte: oficjalny wynik fazy i zapisany typ gracza. Typowanie
// przez klikanie w drabinkę wymagałoby składu per etap - dziś skład jest
// jeden na turniej, więc w późniejszej rundzie dałoby się wskazać drużynę,
// która już odpadła (patrz "Warunki wstępne" w PLAN_DOUBLE_ELIM_BRACKET.md).

function Pozycja({ pozycja }) {
  const t = useT();

  return (
    <div className="ui-card ui-card--flat ui-stack ui-stack--tight">
      <div className="ui-row ui-row--between ui-row--wrap ui-row--full">
        <strong>{pozycja.etykieta}</strong>

        {pozycja.wybrane.length > 0 && (
          <span
            className={`ui-badge ${pozycja.trafienia > 0 ? "ui-badge--ok" : ""}`}
          >
            {t("common.hits", {
              hits: pozycja.trafienia,
              total: pozycja.wybrane.length,
            })}
          </span>
        )}
      </div>

      {!pozycja.zapisywalny ? (
        // Slot zadeklarowany, ale bez miejsca w bazie. Typy fazy siedzą
        // w czterech stałych kolumnach, więc taki slot nie ma dziś gdzie
        // trzymać wyniku - i lepiej to napisać, niż pokazać pustą listę,
        // która wygląda jak "jeszcze nie rozstrzygnięto".
        <span className="ui-stat__hint">{t("bracket.noStorage")}</span>
      ) : (
        <>
          <div className="ui-stack ui-stack--tight">
            <span className="ui-stat__hint">{t("phaseResults.official")}</span>

            <div className="ui-row ui-row--wrap">
              {pozycja.poprawne.length === 0 ? (
                <span className="ui-stat__hint">—</span>
              ) : (
                pozycja.poprawne.map((team) => (
                  <span className="ui-badge ui-team ui-badge--accent" key={team}>
                    {team}
                  </span>
                ))
              )}
            </div>
          </div>

          {pozycja.wybrane.length > 0 && (
            <div className="ui-stack ui-stack--tight">
              <span className="ui-stat__hint">{t("myPicks.yourPick")}</span>

              <div className="ui-row ui-row--wrap">
                {pozycja.wybrane.map(({ team, hit }) => (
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
        </>
      )}
    </div>
  );
}

function Kolumna({ kolumna }) {
  const t = useT();

  return (
    <div className="ui-stack ui-stack--tight">
      <div className="ui-row ui-row--between ui-row--wrap ui-row--full">
        <span className="ui-kicker">
          {kolumna.wchodzi_do
            ? t("bracket.entersInto", { round: kolumna.wchodzi_do })
            : t("bracket.noRound")}
        </span>

        {kolumna.postawione > 0 && (
          <span className="ui-stat__hint">
            {t("common.hits", {
              hits: kolumna.trafienia,
              total: kolumna.postawione,
            })}
          </span>
        )}
      </div>

      {kolumna.pozycje.map((pozycja) => (
        <Pozycja key={pozycja.klucz} pozycja={pozycja} />
      ))}
    </div>
  );
}

function PhaseBracket({ sloty, results, prediction, kolumny }) {
  const uklad = zbudujDrabinke({ sloty, results, prediction, kolumny });

  // Drabinka bez jednego wyniku i bez jednego typu jest pustym rusztowaniem.
  // Lepiej jej nie pokazywać niż pokazać cztery puste ramki - wywołujący
  // rysuje wtedy to, co dotąd.
  if (!drabinkaMaDane(uklad)) return null;

  return (
    <div className="ui-row ui-row--wrap ui-row--full">
      {uklad.map((kolumna) => (
        <Kolumna key={kolumna.wchodzi_do ?? "bez-rundy"} kolumna={kolumna} />
      ))}
    </div>
  );
}

export default PhaseBracket;
