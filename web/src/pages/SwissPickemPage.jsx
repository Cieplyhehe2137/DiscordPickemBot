import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getSwissPickem, saveSwissPickem } from "../lib/api.js";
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
import { slotTitle } from "../lib/phaseLabels.js";
import { zajetaWTejSamejGrupie } from "../lib/phaseSlots.js";
import {
  SWISS_COLUMNS,
  savedPick,
  splitByStorage,
} from "../lib/phaseColumns.js";

// OPISY SLOTOW DOMYSLNYCH. Slot zadeklarowany nie ma wlasnego klucza
// w slowniku - jego etykieta to slowa organizatora - wiec dostaje ogolne
// "Wybierz dokladnie N druzyn".
const OPISY_SLOTOW = {
  x3_0: "pickem.swiss.desc30",
  x0_3: "pickem.swiss.desc03",
  advancing: "pickem.swiss.descAdvancing",
};

function SwissPickemPage() {
  const t = useT();

  const { slug, stage } = useParams();
  const { user, authLoading } = useAuth();
  const toast = useToast();
  const stageLabel =
    {
      stage1: "Stage 1",
      stage2: "Stage 2",
      stage3: "Stage 3",
    }[stage] || stage;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Typy pod KLUCZEM SLOTU, nie w trzech osobnych stanach. Formularz rysuje
  // sie z deklaracji, wiec nie wie z gory, ile pol bedzie mial.
  const [wybory, setWybory] = useState({});
  const [saving, setSaving] = useState(false);
  // Tylko błędy - potwierdzenie zapisu idzie powiadomieniem, żeby dało się
  // je zobaczyć także wtedy, gdy przycisk stoi na dole długiej listy.
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let anulowane = false;

    async function loadSwissPickem() {
      try {
        setLoading(true);
        setError("");

        const response = await getSwissPickem(slug, stage);

        // `stage` idzie z adresu, a etap przelacza sie jednym klknieciem
        // w nawigacji wyzej, wiec dwa pobrania potrafia leciec naraz.
        // Bez tej flagi spozniona odpowiedz poprzedniego etapu robi dwie
        // rzeczy naraz: podmienia WPISANE typy na zapisane z tamtego etapu
        // i podstawia cudze `data`, z ktorych biora sie limity, blokada
        // i termin. Formularz stoi wtedy pod naglowkiem jednego etapu,
        // a liczy sie wedlug regul drugiego.
        if (anulowane) return;

        setData(response);
        const zapisane = {};

        for (const klucz of Object.keys(SWISS_COLUMNS)) {
          zapisane[klucz] = savedPick(
            response.prediction,
            klucz,
            SWISS_COLUMNS,
          );
        }

        setWybory(zapisane);
      } catch (err) {
        console.error(err);

        if (!anulowane) setError(err.message || t("pickem.swiss.loadError"));
      } finally {
        // `return` z bloku `try` nie omija `finally`, a nowszy przebieg
        // zdazyl juz zapalic ladowanie.
        if (!anulowane) setLoading(false);
      }
    }

    loadSwissPickem();

    return () => {
      anulowane = true;
    };
  }, [slug, stage, t]);

  // SLOTY Z KONFIGURACJI. Gdy API ich jeszcze nie oddaje, skladamy trzy
  // domyslne z limitow - front jedzie z main PRZED restartem API i bez tego
  // formularz zniknalby wszystkim az do restartu.
  const sloty = useMemo(() => {
    if (Array.isArray(data?.sloty) && data.sloty.length) return data.sloty;

    const limity = data?.limity ?? {};

    return [
      { klucz: "x3_0", limit: Number(limity.x3_0 ?? 2) },
      { klucz: "x0_3", limit: Number(limity.x0_3 ?? 2) },
      { klucz: "advancing", limit: Number(limity.advancing ?? 6) },
    ].map((slot) => ({
      ...slot,
      etykieta: slot.klucz,
      opcjonalny: false,
      unikalnosc: "wszystkie",
      zadeklarowany: false,
    }));
  }, [data?.sloty, data?.limity]);

  // Slot zadeklarowany PONAD schemat nie ma w tej fazie kolumny, wiec nie ma
  // go gdzie zapisac. Formularz mowi o tym wprost - pominiecie w ciszy
  // dawaloby pole, ktore daje sie wypelnic, a przepada przy zapisie.
  const { zapisywalne, bezMiejsca } = useMemo(
    () => splitByStorage(sloty, SWISS_COLUMNS),
    [sloty],
  );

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

  // Limity pochodzą z konfiguracji eventu (API). Fallback to wartości
  // domyślne - te same, które backend stosuje dla eventu bez konfiguracji,
  // więc zachowanie bez konfiguracji jest identyczne jak wcześniej.
  const limity = data?.limity ?? { x3_0: 2, x0_3: 2, advancing: 6 };

  const savedPrediction = data?.prediction;

  const pickingLocked = !data?.lock?.allowed || authLoading || !user;

  const hasChanges = zapisywalne.some(
    (slot) =>
      JSON.stringify(wybory[slot.klucz] || []) !==
      JSON.stringify(savedPick(savedPrediction, slot.klucz, SWISS_COLUMNS)),
  );

  const komplet = zapisywalne.every(
    (slot) =>
      slot.opcjonalny ||
      (wybory[slot.klucz] || []).length === Number(slot.limit),
  );

  // Przełącza nazwę w liście: usuwa, jeśli już jest, dopisuje, jeśli mieści
  // się w limicie. Ten sam ruch dla każdego slotu.
  const toggle = (slot) => (name) => {
    setSaveError("");

    setWybory((current) => {
      const lista = current[slot.klucz] || [];

      if (lista.includes(name)) {
        return {
          ...current,
          [slot.klucz]: lista.filter((item) => item !== name),
        };
      }

      if (lista.length >= Number(slot.limit)) return current;

      return { ...current, [slot.klucz]: [...lista, name] };
    });
  };

  return (
    <main className="ui-page">
      <BackLink to={`/events/${slug}`} />

      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">
            {t("pickem.swiss.kicker", { stage: stageLabel })}
          </span>

          <h2>Swiss Pick&apos;Em</h2>

          <p>{data?.event?.name}</p>
        </div>

        <div className="ui-row ui-row--wrap">
          <span className="ui-badge">
            {t("pickem.teamsCount", { count: data?.teams?.length ?? 0 })}
          </span>

          {!user ? (
            <span className="ui-badge ui-badge--warn">
              {t("pickem.loginRequired")}
            </span>
          ) : data?.lock?.allowed ? (
            <span className="ui-badge ui-badge--ok">
              {t("matchState.open")}
            </span>
          ) : (
            <span className="ui-badge ui-badge--warn">
              {t("matchState.locked")}
            </span>
          )}
        </div>
      </div>

      <nav className="ui-choice" aria-label={t("pickem.swiss.stages")}>
        {["stage1", "stage2", "stage3"].map((stageName, index) => (
          <Link
            key={stageName}
            to={`/events/${slug}/swiss/${stageName}`}
            className="ui-choice__option"
            aria-current={stage === stageName ? "page" : undefined}
          >
            Stage {index + 1}
          </Link>
        ))}
      </nav>

      <PhaseFormat faza={stage} limity={limity} />

      {/* Do kiedy mozna typowac. Nad komunikatem blokady, bo przy
          otwartym typowaniu tamtego nie ma wcale - a wlasnie wtedy
          termin jest najbardziej potrzebny. */}
      <DeadlineNotice deadline={data?.lock?.deadline} />

      {!data?.lock?.allowed && data?.lock?.message && (
        <p className="ui-note ui-note--warn">
          🔒 {translateApiMessage(data.lock.code, data.lock.message)}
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
          {t("pickem.loginCta")}
        </a>
      )}

      {bezMiejsca.length > 0 && (
        <p className="ui-note ui-note--warn">
          {t("pickem.slotsWithoutStorage", {
            slots: bezMiejsca.map((slot) => slotTitle(slot, t)).join(", "),
          })}
        </p>
      )}

      {zapisywalne.map((slot) => (
        <TeamPickGroup
          key={slot.klucz}
          title={slotTitle(slot, t)}
          description={t(OPISY_SLOTOW[slot.klucz] || "pickem.slotPick", {
            count: Number(slot.limit),
          })}
          teams={data?.teams}
          selected={wybory[slot.klucz] || []}
          limit={Number(slot.limit)}
          disabled={pickingLocked}
          // ROZLACZNOSC Z KONFIGURACJI, nie z lancucha wpisanego w strone.
          isBlocked={(name) =>
            zajetaWTejSamejGrupie(zapisywalne, wybory, slot, name)
          }
          onToggle={toggle(slot)}
        />
      ))}

      {saveError && <p className="ui-note ui-note--danger">{saveError}</p>}

      <button
        type="button"
        className="ui-btn ui-btn--primary"
        disabled={
          saving ||
          authLoading ||
          !user ||
          !data?.lock?.allowed ||
          !komplet ||
          !hasChanges
        }
        onClick={async () => {
          try {
            setSaving(true);
            setSaveError("");

            // KLUCZ SLOTU -> KOLUMNA. Ta faza nie ma kolumny `picks`, wiec
            // trasa nadal przyjmuje trzy nazwane pola.
            const doWyslania = {};

            for (const slot of zapisywalne) {
              doWyslania[SWISS_COLUMNS[slot.klucz]] = wybory[slot.klucz] || [];
            }

            await saveSwissPickem(slug, stage, doWyslania);

            setData((current) => ({
              ...current,
              prediction: { ...doWyslania },
            }));

            toast.success(t("pickem.saved"));
          } catch (err) {
            console.error(err);
            setSaveError(err.message || t("pickem.saveError"));
          } finally {
            setSaving(false);
          }
        }}
      >
        {saving ? t("pickem.saving") : t("pickem.save")}
      </button>

      {/* Oficjalny wynik fazy + trafienia + punkty.
          Renderuje sie dopiero po opublikowaniu wyniku. */}
      <PhaseResults slug={slug} phase={stage} />
    </main>
  );
}

export default SwissPickemPage;
