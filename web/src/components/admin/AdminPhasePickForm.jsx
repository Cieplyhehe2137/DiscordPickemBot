import { useEffect, useState } from "react";

import { getMvp, saveAdminUserPhasePick } from "../../lib/api.js";
import { groupLabel } from "../../lib/phaseLabels.js";
import { useT } from "../../i18n/useLanguage.js";

// Wpisanie typu FAZOWEGO za gracza, z sekcji faz w audycie.
//
// Bliźniaczy do AdminPickForm.jsx, tylko dla drugiego rodzaju typów: nie
// wynik meczu, lecz listy drużyn - kto pójdzie 3-0, kto awansuje, kto
// wygra turniej, MVP.
//
// DWA ZESTAWY NAZW GRUP, I TO NIE JEST PRZEOCZENIE. Audyt nazywa grupy
// inaczej niż konfiguracja turnieju:
//
//   audyt (groupLabel)   konfiguracja (sprawdzTyp, moja trasa)
//   three_zero           x3_0
//   zero_three           x0_3
//   third_place          third
//
// DOUBLE ELIM JUZ SIE NIE ROZJEZDZA: audyt nazywa jej grupy kluczem slotu,
// tak samo jak konfiguracja, wiec nie ma tam dwoch nazw do pogodzenia.
//
// Pierwsze są kluczami tłumaczeń etykiet, drugie jadą do serwera. Mapa
// niżej trzyma oba, żeby nie trzeba było dokładać tłumaczeń ani zmieniać
// nazw w API - jedno i drugie jest już używane gdzie indziej.
//
// POLE TEKSTOWE, A NIE WYBIERAK DRUŻYN. Admin przepisuje typ podany mu na
// Discordzie, zwykle gotową listą. Wklejenie "Heroic, Vitality, G2" jest
// szybsze niż sześć kliknięć w wybieraku, a poprawności i tak pilnuje
// serwer: liczebność grup z konfiguracji turnieju, hierarchia drabinki
// playoffów i to, czy te drużyny w ogóle grają w tym turnieju. Serwer
// odsyła przy tym nazwy, których nie rozpoznał, więc literówka jest widać.

/** Grupy każdej fazy: klucz dla serwera i klucz etykiety z audytu. */
const GRUPY = {
  stage1: [
    { klucz: "x3_0", etykieta: "three_zero" },
    { klucz: "x0_3", etykieta: "zero_three" },
    { klucz: "advancing", etykieta: "advancing" },
  ],
  playin: [{ klucz: "teams", etykieta: "teams" }],
  playoffs: [
    { klucz: "semifinalists", etykieta: "semifinalists" },
    { klucz: "finalists", etykieta: "finalists" },
    { klucz: "winner", etykieta: "winner" },
    { klucz: "third", etykieta: "third_place" },
  ],
  // TA FAZA MA JUZ JEDNO NAZEWNICTWO. Stalo tu `etykieta: "upper_final_a"`
  // obok `klucz: "upperFinalA"`, bo audyt nazywal grupy po kolumnach,
  // a konfiguracja po slotach. Od przejscia audytu na klucze slotow oba
  // sa tym samym napisem i rozdzielanie ich bylo juz tylko duplikatem.
  doubleelim: [
    { klucz: "upperFinalA", etykieta: "upperFinalA" },
    { klucz: "lowerFinalA", etykieta: "lowerFinalA" },
    { klucz: "upperFinalB", etykieta: "upperFinalB" },
    { klucz: "lowerFinalB", etykieta: "lowerFinalB" },
  ],
};

// Trzy etapy Swiss mają ten sam zestaw grup.
GRUPY.stage2 = GRUPY.stage1;
GRUPY.stage3 = GRUPY.stage1;

/** Klucz fazy dla serwera: Swiss rozróżnia etap, reszta nie. */
function kluczFazy(faza) {
  return faza?.stage ?? faza?.phase ?? null;
}

/** Dotychczasowy typ tej grupy, gotowy do pola tekstowego. */
function dotychczas(faza, etykieta) {
  const grupa = (faza?.groups || []).find((g) => g.kind === etykieta);

  return (grupa?.picked || []).map((p) => p.name).join(", ");
}

function AdminPhasePickForm({ slug, userId, faza, onZapisano }) {
  const t = useT();

  const klucz = kluczFazy(faza);

  const grupy = GRUPY[klucz] || null;

  const toMvp = klucz === "mvp";

  const [otwarte, setOtwarte] = useState(false);
  const [pola, setPola] = useState({});
  const [kandydaci, setKandydaci] = useState(null);
  const [kandydat, setKandydat] = useState("");

  const [zapisywanie, setZapisywanie] = useState(false);
  const [blad, setBlad] = useState("");
  const [udane, setUdane] = useState(null);

  // Lista kandydatów MVP dociągana dopiero przy otwarciu formularza -
  // to jedno zapytanie na fazę, a nie na każdy wiersz audytu.
  useEffect(() => {
    if (!otwarte || !toMvp || kandydaci !== null) return;

    let anulowane = false;

    getMvp(slug)
      .then((dane) => {
        if (anulowane) return;

        const lista = dane?.candidates ?? dane?.mvp?.candidates ?? [];

        setKandydaci(Array.isArray(lista) ? lista : []);
      })
      .catch(() => {
        if (!anulowane) setKandydaci([]);
      });

    return () => {
      anulowane = true;
    };
  }, [otwarte, toMvp, kandydaci, slug]);

  const otworz = () => {
    // Pola zaczynają od tego, co gracz ma teraz - admin zwykle poprawia
    // albo dopisuje brakującą grupę, a nie wpisuje wszystko od zera.
    if (grupy) {
      setPola(
        Object.fromEntries(
          grupy.map((g) => [g.klucz, dotychczas(faza, g.etykieta)]),
        ),
      );
    }

    setOtwarte(true);
  };

  const zamknij = () => {
    setOtwarte(false);
    setBlad("");
    setUdane(null);
  };

  const zapisz = async () => {
    setZapisywanie(true);
    setBlad("");
    setUdane(null);

    try {
      const body = toMvp
        ? { candidate_id: Number(kandydat) }
        : Object.fromEntries(
          grupy.map((g) => [
            g.klucz,
            String(pola[g.klucz] || "")
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean),
          ]),
        );

      const wynik = await saveAdminUserPhasePick(slug, userId, klucz, body);

      setUdane(wynik);

      if (onZapisano) onZapisano(wynik);
    } catch (err) {
      setBlad(err?.message || t("adminUsers.pickFor.failed"));
    } finally {
      setZapisywanie(false);
    }
  };

  // Faza, której nie umiemy wypełnić - np. nieznany klucz z przyszłości.
  if (!grupy && !toMvp) return null;

  if (!otwarte) {
    return (
      <button type="button" className="ui-btn ui-btn--sm" onClick={otworz}>
        ✍️ {t("adminUsers.pickFor.open")}
      </button>
    );
  }

  const gotowe = toMvp
    ? Boolean(kandydat)
    : grupy.some((g) => String(pola[g.klucz] || "").trim());

  return (
    <div className="ui-card ui-card--flat ui-card--tight ui-stack ui-stack--tight">
      <p className="ui-stat__hint">{t("adminUsers.pickFor.phaseHint")}</p>

      {toMvp ? (
        <label className="ui-field">
          <span>{groupLabel("mvp", t)}</span>

          <select
            className="ui-input"
            value={kandydat}
            onChange={(e) => setKandydat(e.target.value)}
          >
            <option value="">{t("adminUsers.pickFor.chooseSeries")}</option>

            {(kandydaci || []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.nickname}
                {k.team_name ? ` (${k.team_name})` : ""}
              </option>
            ))}
          </select>
        </label>
      ) : (
        grupy.map((g) => (
          <label className="ui-field" key={g.klucz}>
            <span>{groupLabel(g.etykieta, t)}</span>

            <input
              className="ui-input"
              type="text"
              value={pola[g.klucz] ?? ""}
              placeholder={t("adminUsers.pickFor.teamsPlaceholder")}
              onChange={(e) =>
                setPola((p) => ({ ...p, [g.klucz]: e.target.value }))
              }
            />
          </label>
        ))
      )}

      {blad && <p className="ui-alert ui-alert--error">{blad}</p>}

      {udane && (
        <p className="ui-alert ui-alert--ok">
          {t("adminUsers.pickFor.savedPhase", {
            kto: udane.gracz?.nazwa ?? "",
          })}{" "}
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
          disabled={!gotowe || zapisywanie}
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

export default AdminPhasePickForm;
