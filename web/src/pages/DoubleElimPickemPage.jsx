import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { getDoubleElimPickem, saveDoubleElimPickem } from "../lib/api.js";
import { translateApiMessage } from "../lib/apiMessages.js";
import { useT } from "../i18n/useLanguage.js";
import { useToast } from "../components/ui/useToast.js";
import PhaseResults from "../components/PhaseResults.jsx";
import { useAuth } from "../auth/useAuth.js";
import BackLink from "../components/BackLink.jsx";
import PhaseFormat from "../components/PhaseFormat.jsx";
import TeamPickGroup from "../components/TeamPickGroup.jsx";
import DeadlineNotice from "../components/DeadlineNotice.jsx";
import { apiUrl } from "../lib/apiUrl.js";

function DoubleElimPickemPage() {
  const t = useT();

  const { slug } = useParams();
  const { user, authLoading } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [upperFinalA, setUpperFinalA] = useState([]);
  const [lowerFinalA, setLowerFinalA] = useState([]);
  const [upperFinalB, setUpperFinalB] = useState([]);
  const [lowerFinalB, setLowerFinalB] = useState([]);
  // Limity slotów z konfiguracji eventu; fallback = domyślne 2 na slot.
  const limitUFA = Number(data?.limity?.upperFinalA ?? 2);
  const limitLFA = Number(data?.limity?.lowerFinalA ?? 2);
  const limitUFB = Number(data?.limity?.upperFinalB ?? 2);
  const limitLFB = Number(data?.limity?.lowerFinalB ?? 2);

  const savedUpperFinalA = data?.prediction?.upper_final_a || [];

  const savedLowerFinalA = data?.prediction?.lower_final_a || [];

  const savedUpperFinalB = data?.prediction?.upper_final_b || [];

  const savedLowerFinalB = data?.prediction?.lower_final_b || [];

  const isDirty =
    JSON.stringify(upperFinalA) !== JSON.stringify(savedUpperFinalA) ||
    JSON.stringify(lowerFinalA) !== JSON.stringify(savedLowerFinalA) ||
    JSON.stringify(upperFinalB) !== JSON.stringify(savedUpperFinalB) ||
    JSON.stringify(lowerFinalB) !== JSON.stringify(savedLowerFinalB);
  const [saving, setSaving] = useState(false);
  // Tylko błędy - potwierdzenie zapisu idzie powiadomieniem, żeby dało się
  // je zobaczyć także wtedy, gdy przycisk stoi na dole długiej listy.
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let anulowane = false;

    async function loadDoubleElimPickem() {
      try {
        setLoading(true);
        setError("");

        const response = await getDoubleElimPickem(slug);

        // Ten efekt pisze do FORMULARZA, nie do widoku - spozniona
        // odpowiedz podmienia wpisane typy zamiast tylko mrugnac.
        if (anulowane) return;

        setData(response);
        if (response.prediction) {
          setUpperFinalA(response.prediction.upper_final_a || []);
          setLowerFinalA(response.prediction.lower_final_a || []);
          setUpperFinalB(response.prediction.upper_final_b || []);
          setLowerFinalB(response.prediction.lower_final_b || []);
        } else {
          setUpperFinalA([]);
          setLowerFinalA([]);
          setUpperFinalB([]);
          setLowerFinalB([]);
        }
      } catch (err) {
        console.error("DOUBLE ELIM PICKEM ERROR:", err);

        if (!anulowane) {
          setError(
            err.message || t("pickem.doubleElim.loadError"),
          );
        }
      } finally {
        // `return` z bloku `try` nie omija `finally`, a nowszy przebieg
        // zdazyl juz zapalic ladowanie.
        if (!anulowane) setLoading(false);
      }
    }

    loadDoubleElimPickem();

    return () => {
      anulowane = true;
    };
  }, [slug, t]);

  async function handleSave() {
    try {
      setSaving(true);
      setSaveError("");

      const prediction = {
        upper_final_a: upperFinalA,
        lower_final_a: lowerFinalA,
        upper_final_b: upperFinalB,
        lower_final_b: lowerFinalB,
      };

      await saveDoubleElimPickem(slug, prediction);

      setData((current) => ({
        ...current,
        prediction,
      }));

      toast.success(t("pickem.saved"));
    } catch (err) {
      console.error("DOUBLE ELIM SAVE ERROR:", err);

      setSaveError(err.message || t("pickem.saveError"));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="ui-page">
        <div
          className="ui-stack"
          aria-busy="true"
          aria-label={t("pickem.loading")}
        >
          <div className="ui-skeleton ui-skeleton--row" />

          <div className="ui-skeleton ui-skeleton--row" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="ui-page">
        <div className="ui-error" role="alert">
          <span className="ui-error__icon" aria-hidden="true">
            ⚠️
          </span>

          <strong className="ui-error__title">{t("pickem.loadError")}</strong>

          <p className="ui-error__text">{error}</p>
        </div>
      </main>
    );
  }

  const pickingLocked = authLoading || !user || !data?.lock?.allowed;

  // Przełącza nazwę w liście. setSaveError stało wcześniej WEWNĄTRZ
  // funkcji aktualizującej stan - React może ją wywołać dwa razy, więc
  // efekt uboczny nie ma tam czego szukać.
  const toggle = (setList) => (name) => {
    setSaveError("");

    setList((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name],
    );
  };

  return (
    <main className="ui-page">
      <BackLink to={`/events/${slug}`} />

      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">{t("pickem.doubleElim.kicker")}</span>

          <h2>Double Elimination Pick&apos;Em</h2>

          <p>{t("pickem.doubleElim.intro")}</p>
        </div>

        {!user ? (
          <span className="ui-badge ui-badge--warn">
            {t("pickem.loginRequired")}
          </span>
        ) : data?.lock?.allowed ? (
          <span className="ui-badge ui-badge--ok">{t("matchState.open")}</span>
        ) : (
          <span className="ui-badge ui-badge--warn">
            {t("matchState.locked")}
          </span>
        )}
      </div>

      <PhaseFormat faza="doubleelim" limity={data?.limity} />

      {/* Do kiedy mozna typowac. Nad komunikatem blokady, bo przy
          otwartym typowaniu tamtego nie ma wcale - a wlasnie wtedy
          termin jest najbardziej potrzebny. */}
      <DeadlineNotice deadline={data?.lock?.deadline} />

      {data?.lock && !data.lock.allowed && (
        <p className="ui-note ui-note--warn">
          🔒 {translateApiMessage(data.lock.code, data.lock.message) ||
            t("pickem.lockedNow")}
        </p>
      )}

      {!authLoading && !user && (
        <a
          className="ui-btn"
          href={apiUrl(
            `/api/auth/discord?returnTo=${encodeURIComponent(
              window.location.pathname + window.location.search,
            )}`,
          )}
        >
          Zaloguj się przez Discord, aby typować
        </a>
      )}

      <TeamPickGroup
        title="Upper Final A"
        teams={data?.teams}
        selected={upperFinalA}
        limit={limitUFA}
        disabled={pickingLocked}
        onToggle={toggle(setUpperFinalA)}
      />

      <TeamPickGroup
        title="Lower Final A"
        teams={data?.teams}
        selected={lowerFinalA}
        limit={limitLFA}
        disabled={pickingLocked}
        isBlocked={(name) => upperFinalA.includes(name)}
        onToggle={toggle(setLowerFinalA)}
      />

      <TeamPickGroup
        title="Upper Final B"
        teams={data?.teams}
        selected={upperFinalB}
        limit={limitUFB}
        disabled={pickingLocked}
        isBlocked={(name) =>
          upperFinalA.includes(name) || lowerFinalA.includes(name)
        }
        onToggle={toggle(setUpperFinalB)}
      />

      <TeamPickGroup
        title="Lower Final B"
        teams={data?.teams}
        selected={lowerFinalB}
        limit={limitLFB}
        disabled={pickingLocked}
        isBlocked={(name) =>
          upperFinalA.includes(name) ||
          lowerFinalA.includes(name) ||
          upperFinalB.includes(name)
        }
        onToggle={toggle(setLowerFinalB)}
      />

      {saveError && <p className="ui-note ui-note--danger">{saveError}</p>}

      <button
        type="button"
        className="ui-btn ui-btn--primary"
        disabled={
          saving ||
          authLoading ||
          !user ||
          !data?.lock?.allowed ||
          upperFinalA.length !== limitUFA ||
          lowerFinalA.length !== limitLFA ||
          upperFinalB.length !== limitUFB ||
          lowerFinalB.length !== limitLFB ||
          !isDirty
        }
        onClick={handleSave}
      >
        {saving ? "Zapisywanie..." : "Zapisz typy"}
      </button>

      {/* Oficjalny wynik fazy + trafienia + punkty.
          Renderuje sie dopiero po opublikowaniu wyniku. */}
      <PhaseResults slug={slug} phase="doubleelim" />
    </main>
  );
}

export default DoubleElimPickemPage;
