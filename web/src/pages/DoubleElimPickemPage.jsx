import { useEffect, useMemo, useState } from "react";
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
import { KOLUMNY_DOUBLE_ELIM } from "../lib/bracket.js";
import {
  blokadaSlotu,
  describeDerivedSlot,
  isDerivedSlot,
  pickableSlots,
  slotGotowy,
} from "../lib/phaseSlots.js";

function DoubleElimPickemPage() {
  const t = useT();

  const { slug } = useParams();
  const { user, authLoading } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // TYPY TRZYMANE PO KLUCZU SLOTU, nie w czterech osobnych stanach.
  //
  // Formularz mial cztery pola wpisane w kod: cztery stany, cztery limity,
  // cztery tytuly i lancuch blokad. Dzialalo, dopoki kazdy turniej mial
  // dokladnie te cztery sloty. Format Krakowa 2027 ma trzy, o innych
  // rozmiarach i innych nazwach - przy czterech polach na sztywno czwarte
  // wyskakiwaloby z limitem 2 (bo `?? 2`), zadalo dwoch druzyn do zapisu
  // i jeszcze dostawalo za nie punkty ze stawki domyslnej.
  const [wybory, setWybory] = useState({});

  // Sloty z serwera. Brak - wracamy do czterech domyslnych, czyli do
  // ksztaltu sprzed tej zmiany.
  const sloty = useMemo(() => {
    const podane = Array.isArray(data?.sloty) ? data.sloty : [];

    if (podane.length) return podane;

    return Object.keys(KOLUMNY_DOUBLE_ELIM).map((klucz) => ({
      klucz,
      etykieta: klucz,
      limit: Number(data?.limity?.[klucz] ?? 2),
      unikalnosc: "wszystkie",
    }));
  }, [data]);

  // SLOTU POCHODNEGO GRACZ NIE TYPUJE.
  //
  // Jego wartosc wynika z typow gracza w slotach zrodlowych, wiec wlasnego
  // typu nie niesie - wpisanie go byloby policzeniem tego samego trafienia
  // dwa razy. Formularz, zapis i warunek gotowosci biora liste stad.
  //
  // Warunek gotowosci jest tu najwazniejszy: liczyl KAZDY slot, wiec przy
  // zadeklarowanym slocie pochodnym przycisk "Zapisz typy" nie odblokowalby
  // sie nigdy - gracz nie ma jak wypelnic pola, ktorego nie widzi.
  const doTypowania = useMemo(() => pickableSlots(sloty), [sloty]);

  const pochodne = useMemo(() => sloty.filter(isDerivedSlot), [sloty]);

  // Zapisany typ: najpierw po KLUCZU SLOTU, a nazwy kolumn jako zapas.
  // Zapas jest tu po to, ze strona wdraza sie przed API - przez chwile
  // odpowiedz nie ma jeszcze postaci po kluczach.
  const typSlotu = (zrodlo, klucz) => {
    const poSlotach = zrodlo?.predictionSloty || zrodlo?.wybory || null;

    if (poSlotach && Array.isArray(poSlotach[klucz])) return poSlotach[klucz];

    const kolumna = KOLUMNY_DOUBLE_ELIM[klucz];

    return (kolumna && zrodlo?.prediction?.[kolumna]) || [];
  };

  const zapisane = useMemo(() => {
    const wynik = {};

    for (const slot of sloty) {
      wynik[slot.klucz] = typSlotu(data, slot.klucz);
    }

    return wynik;
  }, [sloty, data]);

  const isDirty = pickableSlots(sloty).some(
    (slot) =>
      JSON.stringify(wybory[slot.klucz] || []) !==
      JSON.stringify(zapisane[slot.klucz] || []),
  );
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

        // Sloty biora sie z odpowiedzi, wiec zapisany typ rozpakowuje sie
        // po NICH, a nie po czterech nazwach wpisanych w kod.
        const wczytane = {};

        for (const slot of response.sloty?.length
          ? response.sloty
          : Object.keys(KOLUMNY_DOUBLE_ELIM).map((klucz) => ({ klucz }))) {
          wczytane[slot.klucz] = typSlotu(response, slot.klucz);
        }

        setWybory(wczytane);
      } catch (err) {
        console.error("DOUBLE ELIM PICKEM ERROR:", err);

        if (!anulowane) {
          setError(err.message || t("pickem.doubleElim.loadError"));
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

      // DWA KSZTALTY NARAZ, celowo. `wybory` jest po kluczu slotu i tylko
      // ono uniesie slot bez wlasnej kolumny. Cztery stare pola ida obok,
      // bo strona wdraza sie PRZED API: przez chwile nowa strona rozmawia
      // ze starym API, ktore zna tylko je.
      const doZapisu = {};

      for (const slot of doTypowania) {
        doZapisu[slot.klucz] = wybory[slot.klucz] || [];
      }

      const prediction = {};

      for (const [klucz, kolumna] of Object.entries(KOLUMNY_DOUBLE_ELIM)) {
        prediction[kolumna] = doZapisu[klucz] || [];
      }

      await saveDoubleElimPickem(slug, { ...prediction, wybory: doZapisu });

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
  const toggle = (klucz) => (name) => {
    setSaveError("");

    setWybory((current) => {
      const lista = current[klucz] || [];

      return {
        ...current,
        [klucz]: lista.includes(name)
          ? lista.filter((item) => item !== name)
          : [...lista, name],
      };
    });
  };

  // BYLA TU BLOKADA na slot bez wlasnej kolumny - zapis byl przy nim
  // wylaczony, zeby nie przyjac typu, ktory przepadnie. Migracja 0018 dala
  // kolumne `picks` z typem pod kluczem slotu, wiec miejsce ma juz KAZDY
  // slot i blokada nie ma czego pilnowac.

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

      <PhaseFormat
        faza="doubleelim"
        limity={data?.limity}
        sloty={data?.sloty}
      />

      {/* Do kiedy mozna typowac. Nad komunikatem blokady, bo przy
          otwartym typowaniu tamtego nie ma wcale - a wlasnie wtedy
          termin jest najbardziej potrzebny. */}
      <DeadlineNotice deadline={data?.lock?.deadline} />

      {data?.lock && !data.lock.allowed && (
        <p className="ui-note ui-note--warn">
          🔒{" "}
          {translateApiMessage(data.lock.code, data.lock.message) ||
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

      {pochodne.length > 0 && (
        <p className="ui-note">
          {t("pickem.derivedSlots", {
            slots: pochodne
              .map((slot) => {
                const opis = describeDerivedSlot(slot, sloty);

                return opis.zrodla.length
                  ? `${opis.nazwa} (${opis.zrodla.join(", ")})`
                  : opis.nazwa;
              })
              .join(", "),
          })}
        </p>
      )}

      {doTypowania.map((slot) => (
        <TeamPickGroup
          key={slot.klucz}
          title={slot.etykieta || slot.klucz}
          teams={data?.teams}
          selected={wybory[slot.klucz] || []}
          limit={Number(slot.limit)}
          disabled={pickingLocked}
          isBlocked={blokadaSlotu(sloty, wybory, slot)}
          onToggle={toggle(slot.klucz)}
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
          !doTypowania.every((slot) => slotGotowy(slot, wybory)) ||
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
