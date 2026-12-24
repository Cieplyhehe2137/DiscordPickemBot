import { useEffect, useState } from "react";
import Ladowanie from "../../components/Ladowanie.jsx";
import { useT } from "../../i18n/useLanguage.js";

import {
  getSwissResults,
  saveSwissResults,
  getPlayoffsResults,
  savePlayoffsResults,
  getPlayinResults,
  savePlayinResults,
  getDoubleElimResults,
  saveDoubleElimResults,
  recalculateScores,
  getEventPickemConfig,
} from "../../lib/api.js";
import {
  grupaNadrzedna,
  nazwySpozaRosteru,
  poOdznaczeniu,
  powodBlokady,
} from "../../lib/phaseResultRules.js";
import { grupyWyniku } from "../../lib/phaseSlots.js";
import { describeSources, etykietaPolaWyniku } from "../../lib/phaseLabels.js";

// Wpisywanie oficjalnych wyników faz Pick'Em.
//
// Backend miał te endpointy od zawsze, a bot ma do nich dropdowny - ale
// przepisanie frontu usunęło SwissResultsPanel, PlayoffsResultsPanel,
// PlayInResultsPanel i DoubleElimResultsPanel, więc z poziomu WWW nie dało
// się rozliczyć żadnej fazy. Bez wyników nie ma punktów za Swiss, Playoffs,
// Play-In ani Double Elim.
//
// Jeden komponent zamiast czterech: różnią się wyłącznie zestawem grup
// i limitami, więc opisujemy je konfiguracją, a nie osobnym kodem.
//
// GRUPY BIORĄ SIĘ ZE SLOTÓW TURNIEJU (grupyWyniku), nie z tablicy wpisanej
// w ten plik. Wcześniej stała tu lista grup z limitami i kluczami napisów,
// więc turniej o własnym formacie - innej liczbie grup, innej kolejności,
// kluczu, którego kod nie zna - nie dał się tu rozliczyć. To gorsze niż
// brak takiego formatu w formularzu typów: bez oficjalnego wyniku NIE MA
// CZEGO PUNKTOWAĆ, więc gracze obstawiliby fazę, która nigdy nie przyzna
// ani punktu.
//
// Zostaje sama NAZWA FAZY - ta jest własnością tego panelu (podpis zakładki
// i komunikat po zapisie), a nie konfiguracji turnieju.
const FAZY = {
  stage1: { etykieta: "Swiss Stage 1" },
  stage2: { etykieta: "Swiss Stage 2" },
  stage3: { etykieta: "Swiss Stage 3" },
  playin: { etykieta: "Play-In" },
  playoffs: { etykieta: "Playoffs" },
  doubleelim: { etykieta: "Double Elimination" },
};

function jestSwiss(faza) {
  return faza === "stage1" || faza === "stage2" || faza === "stage3";
}

// Backend zwraca winner/third jako pojedyncze wartości, a formularz operuje
// na tablicach - tu jest jedyne miejsce, gdzie te kształty się spotykają.
function doFormularza(faza, dane, grupy) {
  if (!dane) return {};

  if (faza === "playoffs") {
    return {
      semifinalists: dane.semifinalists || [],
      finalists: dane.finalists || [],
      winner: dane.winner ? [dane.winner] : [],
      third: dane.third ? [dane.third] : [],
    };
  }

  if (faza === "playin") return { teams: dane.teams || [] };

  // Pozostałe fazy oddają gotowe listy pod kluczem grupy, więc wystarczy
  // przepisać te, o których mówi konfiguracja - z kluczem slotu, którego
  // kod nie zna, włącznie. Wpisane tu na stałe cztery klucze gubiły piąty:
  // API by go oddało, a formularz otworzyłby się bez niego i zapisał wynik
  // BEZ TEJ GRUPY, czyli skasował jej wynik.
  const wynik = {};

  for (const grupa of grupy) wynik[grupa.klucz] = dane[grupa.klucz] || [];

  return wynik;
}

function doZapisu(faza, wartosci) {
  if (faza === "playoffs") {
    return {
      semifinalists: wartosci.semifinalists || [],
      finalists: wartosci.finalists || [],
      winner: (wartosci.winner || [])[0] || null,
      third: (wartosci.third || [])[0] || null,
    };
  }

  return wartosci;
}

async function pobierzWyniki(slug, faza) {
  if (jestSwiss(faza)) return getSwissResults(slug, faza);
  if (faza === "playin") return getPlayinResults(slug);
  if (faza === "playoffs") return getPlayoffsResults(slug);
  return getDoubleElimResults(slug);
}

function PhaseResultsAdmin({ slug, teams }) {
  const t = useT();

  const [faza, setFaza] = useState("stage1");
  const [wartosci, setWartosci] = useState({});

  // Stan ładowania WYLICZAMY z tego, dla której fazy mamy już dane.
  // Ustawianie go synchronicznie w efekcie (setLadowanie(true) przed await)
  // wywołuje kaskadę renderów i jest łapane przez react-hooks/set-state-in-effect.
  const [zaladowanaFaza, setZaladowanaFaza] = useState(null);
  const ladowanie = zaladowanaFaza !== faza;
  const [zapisywanie, setZapisywanie] = useState(false);
  const [przeliczanie, setPrzeliczanie] = useState(false);
  const [komunikat, setKomunikat] = useState("");
  const [blad, setBlad] = useState("");

  // SLOTY Z KONFIGURACJI TURNIEJU: kolejność grup, ich nazwy, limity
  // i opcjonalność. Z samych limitów nie dałoby się odtworzyć ani
  // kolejności, ani nazw - limity to mapa klucz-liczba.
  //
  // Limit musi iść stąd, bo serwer sprawdza nim zapis (getPhaseLimits):
  // formularz przycinający do własnych liczb pozwalałby kliknąć więcej, niż
  // zapis przyjmie - i odmowa przychodziłaby dopiero po „Zapisz", bez
  // zapisania czegokolwiek.
  const [slotyFaz, setSlotyFaz] = useState(null);

  const konfiguracja = FAZY[faza];

  // Grupy tej fazy: ze slotów turnieju, a w zapasie z kluczy domyślnych.
  const grupy = grupyWyniku(faza, slotyFaz?.[faza]) || [];

  useEffect(() => {
    let anulowane = false;

    (async () => {
      try {
        const dane = await getEventPickemConfig(slug);

        if (anulowane) return;

        const mapa = {};

        for (const f of dane?.fazy ?? []) mapa[f.faza] = f.sloty || null;

        setSlotyFaz(mapa);
      } catch (err) {
        // Brak konfiguracji nie może zabrać możliwości wpisania wyniku -
        // zostają wtedy klucze domyślne jako zapas (GRUPY_ZAPASOWE).
        console.error("PHASE RESULTS SLOTS:", err);

        if (!anulowane) setSlotyFaz({});
      }
    })();

    return () => {
      anulowane = true;
    };
  }, [slug]);

  /**
   * Dlaczego drużyny nie można teraz kliknąć w tej kategorii - albo null.
   *
   * Reguły siedzą w lib/phaseResultRules.js, bo są RÓŻNE dla różnych faz
   * i obie pochodzą z serwera. W Swissie drużyna może stać tylko w jednej
   * kategorii (serwer odrzuca cały zapis, więc przepadają też poprawnie
   * wpisane 3-0 i 0-3). W playoffach jest odwrotnie: finalista MUSI być
   * półfinalistą. Wspólna blokada "zajęta gdzie indziej" dla wszystkich faz
   * sprawiała, że po wpisaniu czterech półfinalistów nie dało się zaznaczyć
   * ani jednego finalisty.
   */
  function blokada(klucz, nazwa) {
    return powodBlokady({
      faza,
      grupa: klucz,
      nazwa,
      wartosci,
      grupy: grupy.map((g) => g.klucz),
    });
  }

  /** Przetłumaczona nazwa kategorii, do podpowiedzi przy blokadzie. */
  function nazwaGrupy(klucz) {
    const grupa = grupy.find((g) => g.klucz === klucz);

    return grupa ? nazwaPola(grupa) : "";
  }

  function nazwaPola(grupa) {
    return etykietaPolaWyniku(grupa, t);
  }

  function podpowiedzBlokady(klucz, powod) {
    if (powod === "zajeta") return t("admin.results.usedElsewhere");

    if (powod === "toZwyciezca") return t("admin.results.thirdNotWinner");

    return t("admin.results.pickHigherFirst", {
      group: nazwaGrupy(grupaNadrzedna(faza, klucz)),
    });
  }

  useEffect(() => {
    let anulowane = false;

    // CZEKAMY NA SLOTY, zanim wczytamy wynik. To one mówią, pod jakimi
    // kluczami trzymać wartości: bez nich formularz ustawiłby się na
    // kluczach domyślnych i zgubił grupę zadeklarowaną przez turniej.
    if (slotyFaz === null) return undefined;

    (async () => {
      try {
        const dane = await pobierzWyniki(slug, faza);

        if (anulowane) return;

        setWartosci(
          doFormularza(faza, dane, grupyWyniku(faza, slotyFaz[faza]) || []),
        );
        setBlad("");
        setKomunikat("");
      } catch (err) {
        console.error("PHASE RESULTS ADMIN LOAD:", err);

        if (anulowane) return;

        setBlad(err.message || t("admin.results.loadError"));
        setWartosci({});
      } finally {
        if (!anulowane) setZaladowanaFaza(faza);
      }
    })();

    return () => {
      anulowane = true;
    };
  }, [slug, faza, t, slotyFaz]);

  function przelacz(klucz, nazwa, limit) {
    setKomunikat("");
    setBlad("");

    setWartosci((biezace) => {
      const lista = biezace[klucz] || [];

      if (lista.includes(nazwa)) {
        // Odznaczenie zabiera drużynę też z kategorii zależnych: półfinalista
        // odkliknięty wyżej nie może zostać finalistą ani zwycięzcą, bo
        // serwer takiego zapisu nie przyjmie, a w formularzu nie byłoby tego
        // widać - kategoria wyżej wygląda wtedy po prostu na pustą.
        return poOdznaczeniu({ faza, grupa: klucz, nazwa, wartosci: biezace });
      }

      // Limit 1 (zwycięzca, 3. miejsce) działa jak wybór pojedynczy -
      // kliknięcie innej drużyny podmienia, zamiast blokować.
      if (limit === 1) return { ...biezace, [klucz]: [nazwa] };

      if (lista.length >= limit) return biezace;

      return { ...biezace, [klucz]: [...lista, nazwa] };
    });
  }

  async function zapisz() {
    setZapisywanie(true);
    setBlad("");
    setKomunikat("");

    try {
      const payload = doZapisu(faza, wartosci);

      if (jestSwiss(faza)) await saveSwissResults(slug, faza, payload);
      else if (faza === "playin") await savePlayinResults(slug, payload);
      else if (faza === "playoffs") await savePlayoffsResults(slug, payload);
      else await saveDoubleElimResults(slug, payload);

      setKomunikat(t("admin.results.saved", { phase: konfiguracja.etykieta }));
    } catch (err) {
      setBlad(err.message || t("admin.results.saveError"));
    } finally {
      setZapisywanie(false);
    }
  }

  async function przelicz() {
    setPrzeliczanie(true);
    setBlad("");
    setKomunikat("");

    try {
      await recalculateScores(slug);
      setKomunikat(t("admin.results.recalcDone"));
    } catch (err) {
      setBlad(err.message || t("admin.results.recalcError"));
    } finally {
      setPrzeliczanie(false);
    }
  }

  return (
    <div className="ui-stack">
      <div className="ui-choice">
        {Object.entries(FAZY).map(([klucz, cfg]) => (
          <button
            key={klucz}
            type="button"
            className="ui-choice__option"
            aria-pressed={faza === klucz}
            onClick={() => setFaza(klucz)}
          >
            {cfg.etykieta}
          </button>
        ))}
      </div>

      {ladowanie && <Ladowanie>{t("admin.results.loading")}</Ladowanie>}

      {!ladowanie &&
        grupy.map((grupa) => {
          const wybrane = wartosci[grupa.klucz] || [];
          const limit = grupa.limit;
          const pelna = wybrane.length >= limit;

          // Zapisane nazwy bez kafelka w rosterze. Liczyly sie do limitu,
          // ale nie dalo sie ich odznaczyc - nie bylo czego kliknac - wiec
          // kategoria zostawala pelna na zawsze. Caly powod i pomiary stoja
          // przy nazwySpozaRosteru() w lib/phaseResultRules.js.
          const pozaRosterem = nazwySpozaRosteru({ wybrane, teams });

          return (
            <div
              className="ui-card ui-card--flat ui-stack ui-stack--tight"
              key={grupa.klucz}
            >
              <h4>
                {nazwaPola(grupa)}
                <span className={`ui-count ${pelna ? "ui-count--done" : ""}`}>
                  {wybrane.length}/{limit}
                </span>
              </h4>

              {/* Kliknięcie po wyczerpaniu limitu było do tej pory po cichu
                  ignorowane - wyglądało jak zawieszony przycisk. */}
              {pelna && (
                <p className="ui-hint">{t("admin.results.groupFull")}</p>
              )}

              {/* POLE POCHODNE: wartość liczy serwer z wyników slotów
                  źródłowych i nadpisuje nią to, co przyjdzie w żądaniu, więc
                  danie go tu do edycji byłoby kłamstwem - admin widziałby
                  swoją zmianę, a po zapisie dostawał z powrotem wartość
                  wyliczoną. Piszemy też, Z CZEGO się liczy: samo zablokowane
                  pole nie mówi, który wynik trzeba wpisać, żeby je wypełnić. */}
              {grupa.derived && (
                <p className="ui-hint">
                  {t("admin.results.derivedFrom", {
                    sources: describeSources(grupa.zrodla, grupy, t),
                  })}
                </p>
              )}

              {/* KOLEJNOŚĆ WIDAĆ TYLKO TAM, GDZIE COŚ OD NIEJ ZALEŻY: w slocie,
                  z którego inny slot bierze drużynę. Kafelki stoją w kolejności
                  rosteru, więc bez tej linijki administrator nie ma jak
                  zobaczyć, kogo kliknął pierwszego - a to od tego zależy, kto
                  jest zwycięzcą. Dla każdego dzisiejszego turnieju ten blok się
                  nie pokazuje, bo żaden nie deklaruje źródeł. */}
              {grupa.ordered && (
                <p className="ui-hint">
                  {t("admin.results.orderMatters")}
                  {wybrane.length > 0 && (
                    <>
                      {" "}
                      <strong>
                        {wybrane
                          .map((nazwa, i) =>
                            i === 0
                              ? `1. ${nazwa} (${t("admin.results.winnerMark")})`
                              : `${i + 1}. ${nazwa}`,
                          )
                          .join(" · ")}
                      </strong>
                    </>
                  )}
                </p>
              )}

              <div className="ui-choice ui-choice--grid">
                {teams.map((team) => {
                  const zaznaczona = wybrane.includes(team.name);
                  const powod = blokada(grupa.klucz, team.name);

                  // Pełna kategoria nie blokuje ODZNACZANIA - inaczej nie
                  // dałoby się poprawić pomyłki bez czyszczenia wszystkiego.
                  // Pole pochodne blokuje DODAWANIE z rosteru. Kafelki
                  // spoza rosteru (nizej) zostaja klikalne nawet tutaj: to
                  // jedyna droga do zdjecia nazwy, ktorej nie ma juz
                  // w rosterze, a zapis i tak policzy to pole od nowa.
                  const zablokowana =
                    grupa.derived || Boolean(powod) || (pelna && !zaznaczona);

                  return (
                    <button
                      key={team.id ?? team.name}
                      type="button"
                      className="ui-choice__option"
                      aria-pressed={zaznaczona}
                      disabled={zablokowana}
                      title={
                        powod
                          ? podpowiedzBlokady(grupa.klucz, powod)
                          : undefined
                      }
                      onClick={() => przelacz(grupa.klucz, team.name, limit)}
                    >
                      {team.name}
                    </button>
                  );
                })}

                {pozaRosterem.map((nazwa) => (
                  <button
                    key={"poza-" + nazwa}
                    type="button"
                    className="ui-choice__option ui-choice__option--orphan"
                    aria-pressed={true}
                    title={t("admin.results.outsideRoster")}
                    onClick={() => przelacz(grupa.klucz, nazwa, limit)}
                  >
                    ⚠ {nazwa}
                  </button>
                ))}
              </div>

              {pozaRosterem.length > 0 && (
                <p className="ui-hint">
                  {t("admin.results.outsideRosterCount", {
                    count: pozaRosterem.length,
                  })}
                </p>
              )}
            </div>
          );
        })}

      <div className="ui-row ui-row--wrap">
        <button
          type="button"
          onClick={zapisz}
          disabled={zapisywanie || ladowanie}
        >
          {zapisywanie ? t("admin.saving") : t("admin.results.save")}
        </button>

        <button
          type="button"
          className="ui-btn"
          onClick={przelicz}
          disabled={przeliczanie}
        >
          {przeliczanie ? t("admin.recalcing") : `⭐ ${t("admin.recalc")}`}
        </button>
      </div>

      {komunikat && <p className="ui-note ui-note--ok">{komunikat}</p>}

      {blad && <p className="ui-note ui-note--danger">{blad}</p>}
    </div>
  );
}

export default PhaseResultsAdmin;
