import { useState } from "react";

import { saveAdminUserPick } from "../../lib/api.js";
import { useT } from "../../i18n/useLanguage.js";

// Wpisanie typu ZA GRACZA, z wiersza audytu.
//
// PO CO. Mecze bywają opóźnione: w systemie stoi godzina z harmonogramu,
// a poprzednie spotkanie się przeciąga. Typowanie zamyka się o godzinie
// z harmonogramu, więc gracz czekający na faktyczny początek zastaje
// zamknięte okno. Zwykle wystarczy odblokować mecz w sekcji „Mecze"
// i ludzie typują sami; ten formularz jest na przypadek, w którym gracz
// podał typ na Discordzie, a otwarcie wszystkim dałoby przewagę tym,
// którzy wiedzą już więcej.
//
// DLACZEGO TO NIE JEST TEN SAM FORMULARZ, CO NA STRONIE MECZU. Tamten
// siedzi w MatchPage.jsx, splątany z jej stanem: logo drużyn, licznik
// typujących, odliczanie do deadline'u, źródło puli map. Tu nie jest
// potrzebne nic z tych rzeczy - admin PRZEPISUJE typ podany mu na
// Discordzie, a nie zastanawia się nad nim.
//
// Co ważniejsze, rozdzielenie formularzy niczym nie grozi: o poprawności
// typu nie decyduje żaden z nich, tylko server/lib/matchPredictionInput.js,
// przez który idą OBA zapisy. Ten formularz nie jest więc drugą definicją
// poprawnego typu - jest drugim sposobem jej podania. Najgorsze, co może
// zrobić, to pokazać komunikat z serwera.

/** Dopuszczalne wyniki serii - te same, których pilnuje serwer. */
const SERIE = {
  3: ["2:0", "2:1", "1:2", "0:2"],
  5: ["3:0", "3:1", "3:2", "2:3", "1:3", "0:3"],
};

/** Ile map trzeba podać przy danym wyniku serii. */
function ileMap(seria) {
  if (!seria) return 0;

  const [a, b] = seria.split(":").map(Number);

  return a + b;
}

function AdminPickForm({ slug, userId, mecz, onZapisano }) {
  const t = useT();

  const [otwarte, setOtwarte] = useState(false);

  const bestOf = Number(mecz.best_of || 1);

  // Bo1 trzyma zwycięzcę i rundy; Bo3/Bo5 wynik serii i wyniki map.
  const [zwyciezca, setZwyciezca] = useState("team_a");
  const [rundyA, setRundyA] = useState("");
  const [rundyB, setRundyB] = useState("");

  const [seria, setSeria] = useState("");
  const [mapy, setMapy] = useState([]);

  const [zapisywanie, setZapisywanie] = useState(false);
  const [blad, setBlad] = useState("");
  const [udane, setUdane] = useState(null);

  const wybierzSerie = (wartosc) => {
    setSeria(wartosc);

    // Tyle pustych par, ile map wymaga wybrany wynik. Zmiana serii czyści
    // mapy celowo: po przejściu z 2:0 na 2:1 trzecia para byłaby pusta,
    // a dwie pierwsze opisywałyby inny przebieg.
    setMapy(
      Array.from({ length: ileMap(wartosc) }, () => ({ a: "", b: "" })),
    );
  };

  const ustawMape = (index, strona, wartosc) => {
    setMapy((poprzednie) =>
      poprzednie.map((m, i) => (i === index ? { ...m, [strona]: wartosc } : m)),
    );
  };

  const zamknij = () => {
    setOtwarte(false);
    setBlad("");
    setUdane(null);
    setSeria("");
    setMapy([]);
    setRundyA("");
    setRundyB("");
  };

  const zapisz = async () => {
    setZapisywanie(true);
    setBlad("");
    setUdane(null);

    try {
      // Kształt żądania jest ten sam, co przy typowaniu własnym.
      const prediction =
        bestOf === 1
          ? {
            winner: zwyciezca,
            score_a: Number(rundyA),
            score_b: Number(rundyB),
          }
          : {
            series: {
              pred_a: Number(seria.split(":")[0]),
              pred_b: Number(seria.split(":")[1]),
            },
            maps: mapy.map((m, i) => ({
              map_no: i + 1,
              pred_exact_a: Number(m.a),
              pred_exact_b: Number(m.b),
            })),
          };

      const wynik = await saveAdminUserPick(
        slug,
        userId,
        mecz.match_id,
        prediction,
      );

      setUdane(wynik);

      // Audyt przeładowuje się dopiero po udanym zapisie - inaczej wiersz
      // mrugałby przy każdej nieudanej próbie.
      if (onZapisano) onZapisano(wynik);
    } catch (err) {
      // Komunikat przychodzi z serwera już przetłumaczony (api.js zamienia
      // `code` na zdanie w języku strony).
      setBlad(err?.message || t("adminUsers.pickFor.failed"));
    } finally {
      setZapisywanie(false);
    }
  };

  const gotoweDoZapisu =
    bestOf === 1
      ? rundyA !== "" && rundyB !== ""
      : Boolean(seria) && mapy.every((m) => m.a !== "" && m.b !== "");

  if (!otwarte) {
    return (
      <button
        type="button"
        className="ui-btn ui-btn--sm"
        onClick={() => setOtwarte(true)}
      >
        ✍️ {t("adminUsers.pickFor.open")}
      </button>
    );
  }

  return (
    <div className="ui-card ui-card--flat ui-card--tight ui-stack ui-stack--tight">
      <p className="ui-stat__hint">{t("adminUsers.pickFor.hint")}</p>

      {bestOf === 1 ? (
        <div className="ui-row ui-row--wrap">
          <label className="ui-field">
            <span>{t("adminUsers.pickFor.winner")}</span>

            <select
              className="ui-input"
              value={zwyciezca}
              onChange={(e) => setZwyciezca(e.target.value)}
            >
              <option value="team_a">{mecz.team_a}</option>
              <option value="team_b">{mecz.team_b}</option>
            </select>
          </label>

          <label className="ui-field">
            <span>{mecz.team_a}</span>

            <input
              className="ui-input"
              type="number"
              min="0"
              value={rundyA}
              onChange={(e) => setRundyA(e.target.value)}
            />
          </label>

          <label className="ui-field">
            <span>{mecz.team_b}</span>

            <input
              className="ui-input"
              type="number"
              min="0"
              value={rundyB}
              onChange={(e) => setRundyB(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <>
          <label className="ui-field">
            <span>{t("adminUsers.pickFor.series")}</span>

            <select
              className="ui-input"
              value={seria}
              onChange={(e) => wybierzSerie(e.target.value)}
            >
              <option value="">{t("adminUsers.pickFor.chooseSeries")}</option>

              {(SERIE[bestOf] || []).map((wartosc) => (
                <option key={wartosc} value={wartosc}>
                  {wartosc}
                </option>
              ))}
            </select>
          </label>

          {mapy.map((mapa, index) => (
            <div className="ui-row ui-row--wrap" key={index}>
              <span className="ui-badge">
                {t("adminUsers.pickFor.map", { no: index + 1 })}
              </span>

              <label className="ui-field">
                <span>{mecz.team_a}</span>

                <input
                  className="ui-input"
                  type="number"
                  min="0"
                  value={mapa.a}
                  onChange={(e) => ustawMape(index, "a", e.target.value)}
                />
              </label>

              <label className="ui-field">
                <span>{mecz.team_b}</span>

                <input
                  className="ui-input"
                  type="number"
                  min="0"
                  value={mapa.b}
                  onChange={(e) => ustawMape(index, "b", e.target.value)}
                />
              </label>
            </div>
          ))}
        </>
      )}

      {blad && <p className="ui-alert ui-alert--error">{blad}</p>}

      {udane && (
        <p className="ui-alert ui-alert--ok">
          {t("adminUsers.pickFor.saved", {
            kto: udane.gracz?.nazwa ?? "",
            wynik: `${udane.prediction.series.pred_a}:${udane.prediction.series.pred_b}`,
          })}{" "}
          {/* Mecz z wynikiem ma punkty policzone przy wpisywaniu wyniku -
              typ dopisany po fakcie nie dołożyłby się do nich sam, więc
              serwer przelicza mecz i przebudowuje klasyfikację. Admin ma
              o tym wiedzieć, bo właśnie zmieniła się czyjaś pozycja. */}
          {udane.punktyPrzeliczone && t("adminUsers.pickFor.recalculated")}

          {/* Turniej zamknięty: typ zapisany, ale punktów nikt za niego
              nie dostaje. Klasyfikacje zakończonych turniejów nie
              odtwarzają się ze swoich źródeł (IEM Cologne: 108 punktów
              różnicy), więc przeliczenie ruszyłoby miejsca ludziom,
              których ten typ nie dotyczy. */}
          {udane.zarchiwizowany && t("adminUsers.pickFor.archived")}
        </p>
      )}

      <div className="ui-row ui-row--wrap">
        <button
          type="button"
          className="ui-btn ui-btn--sm ui-btn--primary"
          disabled={!gotoweDoZapisu || zapisywanie}
          onClick={zapisz}
        >
          {zapisywanie
            ? t("adminUsers.pickFor.saving")
            : t("adminUsers.pickFor.save")}
        </button>

        <button type="button" className="ui-btn ui-btn--sm" onClick={zamknij}>
          {t("adminUsers.pickFor.cancel")}
        </button>
      </div>
    </div>
  );
}

export default AdminPickForm;
