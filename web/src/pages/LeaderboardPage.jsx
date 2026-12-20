import { useEffect, useState } from "react";
import BackLink from "../components/BackLink.jsx";
import { T } from "../i18n/T.jsx";
import { Link, useOutletContext, useParams } from "react-router-dom";

import {
  getEventLeaderboard,
  getEventLeaderboardDay,
  getEventLeaderboardDays,
} from "../lib/api.js";
import { buildPickSummary } from "../lib/pickSummary.js";
import { tieBreakNote } from "../lib/tieBreakNote.js";
import { humanPhase } from "../lib/phaseLabels.js";
import { useAuth } from "../auth/useAuth.js";
import { useT } from "../i18n/useLanguage.js";

// Rozbicie punktów na fazy. Wcześniej sklejane w jeden szary ciąg
// ("Swiss 42 · Playoffs 4"), w którym nie dało się nic wyłowić wzrokiem.
//
// Nazwy etapów zostają po angielsku we wszystkich językach - tak nazywają
// je organizatorzy. Tłumaczenia wymaga tylko "Mecze"; "MVP" jest skrótem
// i też zostaje.
function rozbicieNaFazy(player, t) {
  return [
    ["Swiss", player.swiss_points],
    ["Play-In", player.playin_points],
    ["Playoffs", player.playoffs_points],
    ["Double Elim", player.doubleelim_points],
    [t("leaderboard.split.matches"), player.phase_match_points],
    ["MVP", player.mvp_points],
  ].filter(([, punkty]) => Number(punkty) > 0);
}

// Klasa miejsca na podium. Tablica, a nie sklejanie `ui-row-item--${rank}`:
// przy sklejaniu nazwa nie wystepuje w kodzie doslownie, wiec narzedzie do
// usuwania martwego CSS nie widzi jej jako uzywanej i skasowaloby cale
// podium razem z medalami.
const PODIUM = {
  1: " ui-row-item--1",
  2: " ui-row-item--2",
  3: " ui-row-item--3",
};

// Trzy osie tej samej tabeli. Nazwy jadą do serwera jako ?porzadek=, więc
// literówka nie wywraca niczego - po cichu wraca układ punktowy. Stała
// zamiast napisu w trzech miejscach.
const PO_PUNKTACH = "punkty";
const PO_SKUTECZNOSCI = "skutecznosc";
const PO_ZAROBIONYCH = "zarobione";

/**
 * Tłum: co dałoby typowanie zawsze tego, co większość.
 *
 * Jedyna liczba na tej stronie, która daje pozostałym skalę. Zmierzone
 * w IEM Cologne: taki gracz-widmo trafiłby 71 zwycięzców ze 106, czyli 67%,
 * i byłby CZTERNASTY wśród 48 osób, które przeszły z nim turniej - trzynaścioro
 * czyta mecze lepiej niż sam środek ciężkości ich wszystkich. W IEM Kraków
 * jest odwrotnie: tłum trafił 26 z 50, niewiele ponad rzut monetą, i pobiły
 * go czterdzieści cztery osoby z sześćdziesięciu jeden.
 *
 * Stawka jest mała celowo. Stało tu wcześniej „#6 z 410" - miejsce w liczbie
 * TRAFIEŃ wśród wszystkich, którzy oddali choć jeden typ. Obie liczby były
 * prawdziwe i obie mówiły za dużo: tłum typuje każdy mecz, a 163 z tych 410
 * osób oddało dokładnie jeden typ.
 */
function TlumKontraLudzie({ tlum, slug }) {
  const t = useT();

  const pobili = tlum.beatenBy ?? [];

  // Ilu pokazać z imienia. Przy pięciu nazwiska są treścią, przy
  // dwudziestu siedmiu - ścianą; wtedy liczy się sama liczba.
  const ILU_Z_IMIENIA = 5;

  return (
    <section className="ui-card ui-stack crowd-baseline">
      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">{t("crowd.kicker")}</span>

          <h2>{t("crowd.title")}</h2>

          <p>{t("crowd.intro")}</p>
        </div>
      </div>

      <div className="ui-stats ui-stats--4">
        <div className="ui-stat ui-stat--featured">
          <span>{t("crowd.stat.correct")}</span>
          <strong>
            {tlum.correct}/{tlum.matches}
          </strong>
          <small>{t("common.percentValue", { percent: tlum.accuracy })}</small>
        </div>

        <div className="ui-stat">
          <span>{t("crowd.stat.place")}</span>
          <strong>#{tlum.rank}</strong>

          {/* Bez „+1". Stawka to te same czterdzieści osiem osób, co w kafelku
              obok - dwie sąsiadujące liczby („z 49" i „z 48") czytały się jak
              pomyłka, a nie jak rozróżnienie. Trzynaścioro lepszych i miejsce
              czternaste w stawce czterdziestu ośmiu zgadza się ze sobą. */}
          <small>{t("crowd.stat.ofPlayers", { count: tlum.players })}</small>
        </div>

        <div className="ui-stat">
          <span>{t("crowd.stat.beatenBy")}</span>
          <strong>{pobili.length}</strong>
          <small>{t("crowd.stat.ofPlayers", { count: tlum.players })}</small>
        </div>
      </div>

      {pobili.length > 0 && pobili.length <= ILU_Z_IMIENIA && (
        <div className="ui-row ui-row--wrap">
          <span className="ui-stat__hint">{t("crowd.whoBeat")}</span>

          {pobili.map((gracz) => (
            <Link
              className="ui-badge ui-badge--accent"
              key={gracz.user_id}
              to={`/events/${slug}/player/${gracz.user_id}`}
            >
              {gracz.displayname || gracz.user_id} ·{" "}
              {t("common.percentValue", { percent: gracz.accuracy })}
            </Link>
          ))}
        </div>
      )}

      {/* KIM JEST TYCH CZTERDZIEŚCI OSIEM OSÓB. Bez tego zdania "#14 z 48"
          przy turnieju, który ma 523 sklasyfikowanych, wygląda na pomyłkę. */}
      {tlum.threshold > 0 && (
        <p className="ui-note">
          {t("crowd.field", {
            threshold: tlum.threshold,
            all: tlum.matches,
          })}
        </p>
      )}

      {/* TO NIE JEST STRATEGIA, KTÓRĄ KTOŚ MÓGŁ ZASTOSOWAĆ - i strona ma to
          powiedzieć wprost, zanim ktoś słusznie zapyta, skąd miał wiedzieć,
          co wybierze większość. */}
      <p className="ui-note">{t("crowd.disclaimer")}</p>
    </section>
  );
}

function LeaderboardPage() {
  const t = useT();

  const { slug } = useParams();
  const { realtimeRefresh } = useOutletContext();
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState([]);
  const [uczestnicy, setUczestnicy] = useState(0);
  const [meczow, setMeczow] = useState(0);
  const [strony, setStrony] = useState(null);
  const [tlum, setTlum] = useState(null);
  const [stawka, setStawka] = useState(null);

  // Stawka trzeciej osi: ilu graczy ma choc jedno zarobione trafienie oraz
  // ile meczow turnieju bylo oczywistych. Bez tej drugiej liczby „7 zarobionych”
  // nie ma skali.
  const [stawkaZarobionych, setStawkaZarobionych] = useState(null);

  // Którą osią ułożona jest tabela. Trzymane razem z turniejem, tak samo
  // jak numer strony - inaczej wejście na turniej bez rozstrzygniętych
  // meczów zostawiłoby wybraną skuteczność, której tam nie ma.
  const [wybranyPorzadek, setWybranyPorzadek] = useState({
    slug,
    czym: PO_PUNKTACH,
  });

  const porzadek = wybranyPorzadek.slug === slug ? wybranyPorzadek.czym : PO_PUNKTACH;

  /* RANKING Z POPRZEDNICH DNI.
   *
   * Spis dni ściągamy raz na turniej, bo bez niego nie wiadomo nawet, czy
   * pokazać przełącznik: turniej importowany nie ma godzin meczów, więc
   * nie ma dni (patrz server/lib/leaderboardDays.js). Tabelę konkretnego
   * dnia dopiero wtedy, gdy ktoś ten dzień wybierze.
   *
   * Wybrany dzień trzymany RAZEM Z TURNIEJEM, tak samo jak numer strony
   * i wybrana oś: inaczej przejście na inny turniej zostawiłoby datę,
   * której tam nie ma, i tabela zniknęłaby bez słowa wyjaśnienia.
   */
  const [dniTurnieju, setDniTurnieju] = useState(null);
  const [wybranyDzien, setWybranyDzien] = useState({ slug, dzien: null });
  const [dzienDane, setDzienDane] = useState(null);
  const [dzienLadowanie, setDzienLadowanie] = useState(false);

  const dzien = wybranyDzien.slug === slug ? wybranyDzien.dzien : null;

  // Widok historyczny mamy dopiero wtedy, gdy dane TEGO dnia już są.
  // Inaczej między kliknięciem a odpowiedzią tabela pokazywałaby bieżący
  // ranking z nagłówkiem sprzed tygodnia.
  const historyczny = Boolean(dzien) && dzienDane?.dzien === dzien;

  const spisDni = dniTurnieju?.dostepne ? dniTurnieju.dni : [];

  /* POZOSTAŁE DWIE OSIE ISTNIEJĄ TYLKO DLA STANU BIEŻĄCEGO.
   *
   * Skuteczność i zarobione trafienia liczą się z typów i wyników całego
   * turnieju - dnia nie mają skąd wziąć. Gdyby wybrana oś przeżyła
   * przejście na dzień, wiersz pokazywałby `undefined%` zamiast punktów,
   * a nagłówek kolumny obiecywałby skuteczność. Dlatego widok historyczny
   * zawsze jest punktowy, a sam przełącznik osi się w nim nie pokazuje.
   */
  const poSkutecznosci = !historyczny && porzadek === PO_SKUTECZNOSCI;
  const poZarobionych = !historyczny && porzadek === PO_ZAROBIONYCH;

  // Numer strony trzymamy razem z turniejem, dla którego go wybrano.
  // Dzięki temu wejście na inny turniej wraca na stronę 1 samo, bez
  // zerowania stanu w efekcie (to wywołuje kaskadę renderów).
  const [wybranaStrona, setWybranaStrona] = useState({ slug, numer: 1 });

  const strona = wybranaStrona.slug === slug ? wybranaStrona.numer : 1;

  const idzDoStrony = (numer) => setWybranaStrona({ slug, numer });

  // To, co wpisano, i to, czego faktycznie szukamy, to dwie różne rzeczy -
  // bez odczekania każde naciśnięcie klawisza byłoby osobnym zapytaniem.
  const [wpisane, setWpisane] = useState("");
  const [szukane, setSzukane] = useState({ slug, fraza: "" });

  const szukaj = szukane.slug === slug ? szukane.fraza : "";

  // Skok do własnego miejsca: serwer sam liczy, na której stronie stoi gracz.
  const [znajdz, setZnajdz] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const licznik = setTimeout(() => {
      setSzukane({ slug, fraza: wpisane.trim() });
      setWybranaStrona({ slug, numer: 1 });
    }, 350);

    return () => clearTimeout(licznik);
  }, [wpisane, slug]);

  useEffect(() => {
    let anulowane = false;

    async function loadLeaderboard() {
      try {
        setLoading(true);
        setError(null);

        const data = await getEventLeaderboard(slug, {
          strona,
          szukaj,
          znajdz,

          // Punkty to układ domyślny, więc nie doklejamy go do adresu -
          // inaczej każde wejście na ranking ma w URL-u parametr, który
          // niczego nie zmienia.
          porzadek: porzadek === PO_PUNKTACH ? undefined : porzadek,
        });

        // Efekt chodzi na pięciu rzeczach, z których trzy zmienia sam
        // użytkownik: wpisywanie w wyszukiwarkę (przez `szukaj`, z odczekaniem
        // 350 ms), klikanie stron i zmiana porządku. Bez tej flagi spóźniona
        // odpowiedź poprzedniego zapytania podmienia KOMPLET stanu niżej -
        // łącznie z `strony`, czyli paskiem stron - więc tabela pokazuje inną
        // stronę niż ta, na której stoi licznik. Gorzej: gałąź skoku niżej
        // przestawiłaby wtedy wybraną stronę na numer z cudzej odpowiedzi.
        if (anulowane) return;

        setLeaderboard(data.leaderboard ?? []);
        setUczestnicy(Number(data.uczestnicy) || 0);
        setMeczow(Number(data.meczow) || 0);
        setStrony(data.strony ?? null);
        setTlum(data.tlum ?? null);
        setStawka(data.skutecznosc ?? null);
        setStawkaZarobionych(data.zarobione ?? null);

        // Skok jest jednorazowy - inaczej każde kliknięcie "Następna"
        // wracałoby na stronę z naszym miejscem.
        if (znajdz && data.strony?.numer) {
          setWybranaStrona({ slug, numer: data.strony.numer });
          setZnajdz(null);
        }
      } catch (err) {
        console.error("LEADERBOARD ERROR:", err);

        if (!anulowane) setError(err.message);
      } finally {
        // `return` z bloku `try` nie omija `finally`, a nowszy przebieg
        // zdążył już zapalić ładowanie.
        if (!anulowane) setLoading(false);
      }
    }

    loadLeaderboard();

    return () => {
      anulowane = true;
    };
  }, [slug, strona, szukaj, znajdz, porzadek]);

  // Spis dni: raz na turniej. Nie przerywa wejścia na stronę - gdy to
  // żądanie padnie, przełącznika po prostu nie ma, a bieżący ranking
  // działa dalej. Dlatego błąd nie trafia do setError.
  useEffect(() => {
    let anulowane = false;

    getEventLeaderboardDays(slug)
      .then((dane) => {
        if (!anulowane) setDniTurnieju(dane);
      })
      .catch((err) => {
        console.error("LEADERBOARD DAYS ERROR:", err);

        if (!anulowane) setDniTurnieju({ dostepne: false, dni: [] });
      });

    return () => {
      anulowane = true;
    };
  }, [slug]);

  // Tabela wybranego dnia. `realtimeRefresh.version` jest w zależnościach,
  // bo przeliczenie punktów zmienia także dni wstecz - wpisany dziś wynik
  // starego meczu ląduje w dniu TEGO MECZU, nie w dzisiejszym.
  useEffect(() => {
    // Powrót na "teraz" nie zeruje tu niczego - i nie musi. Widok
    // historyczny włącza się dopiero wtedy, gdy wczytany dzień zgadza się
    // z wybranym (`historyczny` wyżej), więc nieaktualna tabela nigdy się
    // nie pokaże. Zerowanie stanu wprost w efekcie i tak jest zabronione:
    // wywołuje kaskadę renderów, co zgłasza react-hooks/set-state-in-effect.
    if (!dzien) return undefined;

    let anulowane = false;

    // Osobna funkcja, a nie ciało efektu: setState wprost w efekcie
    // wywołuje kaskadę renderów i zgłasza to react-hooks/set-state-in-effect.
    // Tym samym wzorcem chodzi wczytywanie bieżącego rankingu wyżej.
    async function wczytajDzien() {
      try {
        setDzienLadowanie(true);

        const dane = await getEventLeaderboardDay(slug, dzien);

        if (!anulowane) setDzienDane(dane);
      } catch (err) {
        console.error("LEADERBOARD DAY ERROR:", err);

        // Wracamy na bieżący ranking, zamiast zostawiać puste miejsce po
        // tabeli, której nie udało się wczytać.
        if (!anulowane) {
          setDzienDane(null);
          setWybranyDzien({ slug, dzien: null });
        }
      } finally {
        if (!anulowane) setDzienLadowanie(false);
      }
    }

    wczytajDzien();

    return () => {
      anulowane = true;
    };
  }, [slug, dzien, realtimeRefresh?.version]);

  useEffect(() => {
    if (!realtimeRefresh?.version) {
      return;
    }

    const payload = realtimeRefresh.payload;

    if (payload?.slug && String(payload.slug) !== String(slug)) {
      return;
    }

    let anulowane = false;

    async function refreshLeaderboard() {
      try {
        const data = await getEventLeaderboard(slug, {
          strona,
          szukaj,
          porzadek: porzadek === PO_PUNKTACH ? undefined : porzadek,
        });

        // To odświeżenie startuje z gniazda, a nie z kliknięcia, więc nikt go
        // nie widzi: nie ma spinnera, który by się rozjechał. Gdy w trakcie
        // lotu użytkownik zmieni stronę, spóźniona odpowiedź po prostu
        // wstawia wiersze poprzedniej strony pod nowym numerem. Flaga jest
        // tu jedynym, co odróżnia odświeżenie od podmiany.
        if (anulowane) return;

        setLeaderboard(data.leaderboard ?? []);
        setUczestnicy(Number(data.uczestnicy) || 0);
        setMeczow(Number(data.meczow) || 0);
        setStrony(data.strony ?? null);
        setTlum(data.tlum ?? null);
        setStawka(data.skutecznosc ?? null);
        setStawkaZarobionych(data.zarobione ?? null);
        setError(null);
      } catch (err) {
        console.error("LEADERBOARD REALTIME REFRESH ERROR:", err);
      }
    }

    refreshLeaderboard();

    return () => {
      anulowane = true;
    };
  }, [realtimeRefresh, slug, strona, szukaj, porzadek]);

  /* WIDOK HISTORYCZNY LICZY SIĘ U NAS, a bieżący na serwerze.
   *
   * Nie jest to niekonsekwencja. Bieżący ranking przychodzi STRONĄ, więc
   * front nie może go ani sortować, ani przeszukiwać - widzi pięćdziesiąt
   * wierszy z pięciuset. Dzień przychodzi CAŁY i już ustawiony po
   * miejscach, bo to kilkanaście kilobajtów; wycinanie z niego strony na
   * serwerze znaczyłoby osobne żądanie na każde przewinięcie listy,
   * o danych, które przeglądarka już ma.
   */
  const NA_STRONIE_DNIA = 50;

  const dzienWiersze = historyczny ? (dzienDane.ranking ?? []) : [];

  const dzienZnalezione = szukaj
    ? dzienWiersze.filter(
      (gracz) =>
        String(gracz.displayname || "").toLowerCase().includes(szukaj.toLowerCase()) ||
        String(gracz.user_id).includes(szukaj),
    )
    : dzienWiersze;

  const dzienStron = Math.max(
    1,
    Math.ceil(dzienZnalezione.length / NA_STRONIE_DNIA),
  );

  const dzienNumer = Math.min(dzienStron, strona);

  // Jedna lista i jeden pasek stron dla obu widoków - tabela niżej rysuje
  // to, co tu wyjdzie, i nie musi wiedzieć, skąd to przyszło.
  const wiersze = historyczny
    ? dzienZnalezione.slice(
      (dzienNumer - 1) * NA_STRONIE_DNIA,
      dzienNumer * NA_STRONIE_DNIA,
    )
    : leaderboard;

  const pager = historyczny
    ? {
      ile: dzienStron,
      numer: dzienNumer,
      wszystkich: dzienZnalezione.length,
      wRankingu: dzienWiersze.length,
    }
    : strony;

  // Przejście na dzień i powrót na dziś zawsze wraca na pierwszą stronę:
  // dwieście wierszy dnia czwartego i dwieście dnia trzynastego to inne
  // listy, więc "strona 4" nie znaczy w nich tego samego.
  const pokazDzien = (nowy) => {
    setWybranyDzien({ slug, dzien: nowy });
    setWybranaStrona({ slug, numer: 1 });
  };

  // Szkielet zamiast spinnera: lista od razu pokazuje, ile wierszy będzie,
  // więc układ nie skacze w chwili, gdy dane dojdą.
  if (loading) {
    return (
      <main className="ui-page">
        <div className="ui-section-head">
          <div>
            <span className="ui-kicker">{t("leaderboard.kicker")}</span>
            <h2>{t("leaderboard.title")}</h2>
          </div>
        </div>

        <div
          className="ui-table"
          aria-busy="true"
          aria-label={t("leaderboard.loading")}
        >
          {Array.from({ length: 8 }, (_, i) => (
            <div className="ui-skeleton ui-skeleton--row" key={i} />
          ))}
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

          <strong className="ui-error__title">{t("leaderboard.error")}</strong>

          <p className="ui-error__text">{error}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="ui-page">
      <div className="ui-section-head">
        <div>
          <span className="ui-kicker">{t("leaderboard.kicker")}</span>

          <h2>{t("leaderboard.title")}</h2>

          {/* Tylko przy punktach. W widoku skuteczności ta sama liczba
              znaczyłaby co innego - "48 graczy w klasyfikacji" przy 523
              sklasyfikowanych jest po prostu nieprawdą, bo czterdziestu
              ośmiu to STAWKA tej tabeli, a nie klasyfikacja turnieju.
              Kto jest w stawce, mówi wprost notatka pod przełącznikiem. */}
          {!poSkutecznosci && pager?.wRankingu > 0 && (
            <p>{t("leaderboard.ranked", { count: pager.wRankingu })}</p>
          )}
        </div>

        <BackLink to={`/events/${slug}`} />
      </div>

      {/* Przy 500 graczach na 11 stronach jedyną drogą do własnego miejsca
          było klikanie "Następna" dziewięć razy. */}
      <div className="ui-row ui-row--wrap leaderboard-search">
        <input
          type="search"
          value={wpisane}
          onChange={(e) => setWpisane(e.target.value)}
          placeholder={t("common.searchPlayer")}
          aria-label={t("common.searchPlayerLabel")}
        />

        {user?.id && (
          <button
            type="button"
            className="ui-btn ui-btn--sm"
            onClick={() => {
              // W widoku dnia front ma CAŁĄ listę, więc stronę z własnym
              // miejscem liczy sam - bez tego guzik pytałby serwer o stronę
              // bieżącego rankingu i przeskoczył na inną tabelę.
              if (historyczny) {
                const i = dzienZnalezione.findIndex(
                  (gracz) => String(gracz.user_id) === String(user.id),
                );

                if (i >= 0) idzDoStrony(Math.floor(i / NA_STRONIE_DNIA) + 1);

                return;
              }

              setZnajdz(user.id);
            }}
          >
            {t("leaderboard.findMe")}
          </button>
        )}

        {/* Wejście w rywali prosto stąd. Sekcja siedzi na profilu gracza,
            czyli dwa kliknięcia dalej, i nic w rankingu nie mówiło, że coś
            takiego w ogóle jest.

            Kotwica #rywale, bo sekcja stoi nisko na profilu; przewinięcie
            do niej robi sam komponent, gdy dane dojdą - patrz Rivals.jsx.

            Tylko dla zalogowanego: bez tego nie wiadomo, czyich rywali
            pokazać. */}
        {user?.id && (
          <Link
            className="ui-btn ui-btn--sm"
            to={`/events/${slug}/player/${user.id}#rywale`}
          >
            ⚔️ {t("leaderboard.myRivals")}
          </Link>
        )}
      </div>

      {/* RANKING Z POPRZEDNICH DNI.
          Tabela mówi, kto wygrał. Nie mówi, jak się to robiło - a to jest
          połowa turnieju: kto prowadził po pierwszym dniu Swissa, kto
          odskoczył na jednym wieczorze, kto odrobił stratę w trzecim etapie.

          Przełącznika nie ma w turnieju importowanym: tam mecze nie mają
          godzin, więc nie ma dnia, do którego dałoby się przypisać punkty
          (patrz server/lib/leaderboardDays.js). Nie jest to usterka do
          naprawienia - tej informacji nigdy nie było. */}
      {spisDni.length > 0 && (
        <div className="ui-row ui-row--wrap leaderboard-days">
          <label className="leaderboard-days__pick">
            <span className="ui-stat__hint">{t("leaderboard.days.label")}</span>

            <select
              value={dzien ?? ""}
              onChange={(e) => pokazDzien(e.target.value || null)}
            >
              <option value="">{t("leaderboard.days.now")}</option>

              {spisDni.map((d, i) => (
                <option value={d.dzien} key={d.dzien}>
                  {t("leaderboard.days.option", {
                    n: i + 1,
                    date: `${d.dzien.slice(8, 10)}.${d.dzien.slice(5, 7)}`,
                  })}
                </option>
              ))}
            </select>
          </label>

          {/* Strzałki, bo turniej czyta się dzień po dniu. Wybieranie
              z listy za każdym razem znaczyłoby dwa kliknięcia na każdy
              krok i zgubione miejsce w ciągu dni. */}
          <div className="ui-row leaderboard-days__step">
            <button
              type="button"
              className="ui-btn ui-btn--ghost ui-btn--sm"
              disabled={!dzien || spisDni[0]?.dzien === dzien}
              aria-label={t("leaderboard.days.prev")}
              onClick={() => {
                const i = spisDni.findIndex((d) => d.dzien === dzien);

                if (i > 0) pokazDzien(spisDni[i - 1].dzien);
              }}
            >
              ←
            </button>

            <button
              type="button"
              className="ui-btn ui-btn--ghost ui-btn--sm"
              // Z ostatniego dnia idziemy na "teraz", a nie w pustkę:
              // ostatni dzień i stan bieżący to ta sama tabela, ale tylko
              // stan bieżący ma skuteczność, zarobione i rozbicie na fazy.
              disabled={!dzien}
              aria-label={t("leaderboard.days.next")}
              onClick={() => {
                const i = spisDni.findIndex((d) => d.dzien === dzien);

                pokazDzien(
                  i >= 0 && i < spisDni.length - 1
                    ? spisDni[i + 1].dzien
                    : null,
                );
              }}
            >
              →
            </button>
          </div>

          {dzienLadowanie && (
            <span className="ui-stat__hint">{t("leaderboard.days.loading")}</span>
          )}
        </div>
      )}

      {historyczny && (
        <div className="ui-stack accuracy-note">
          <p>
            <T
              k="leaderboard.days.intro"
              vars={{
                day: <strong>{dzienDane.numer}</strong>,
                total: dzienDane.dniRazem,
              }}
            />
          </p>

          <p className="ui-stat__hint">
            {t("leaderboard.days.stats", {
              matches: dzienDane.meczow,
              points: dzienDane.punktowDnia,
            })}

            {dzienDane.fazy?.length > 0 &&
              ` · ${t("leaderboard.days.phases", {
                phases: dzienDane.fazy
                  .map((faza) => humanPhase(faza, t))
                  .join(", "),
              })}`}
          </p>

          {/* UCZCIWE ZASTRZEŻENIE. To nie jest zapis tego, co tabela
              POKAZYWAŁA tamtego wieczoru: wynik wpisany z opóźnieniem
              liczy się tutaj w dniu MECZU, a nie w dniu wpisania. */}
          <p className="ui-note">{t("leaderboard.days.caveat")}</p>
        </div>
      )}

      {szukaj && pager && (
        <p className="ui-stat__hint">
          {pager.wszystkich > 0 ? (
            <T
              k="leaderboard.foundOf"
              vars={{
                found: <strong>{pager.wszystkich}</strong>,
                count: pager.wRankingu,
              }}
            />
          ) : (
            <T
              k="leaderboard.noMatch"
              vars={{ query: <strong>{szukaj}</strong> }}
            />
          )}
        </p>
      )}

      {/* POPRZECZKA DLA WSZYSTKICH LICZB W TABELI.
          Ranking mówi, kto był lepszy od kogo. Nie mówi, czy ktokolwiek był
          lepszy od najprostszego możliwego sposobu typowania. */}
      {/* Nie w widoku dnia: wszystkie liczby poprzeczki - trafienia tłumu,
          jego miejsce i ilu ludzi go pobiło - są z CAŁEGO turnieju. Nad
          tabelą z czwartego dnia czytałyby się jak stan na tamten dzień,
          a to ten sam błąd, przed którym broni ukrycie osi skuteczności. */}
      {!historyczny && tlum?.matches > 0 && (
        <TlumKontraLudzie tlum={tlum} slug={slug} />
      )}

      {/* DRUGA OŚ TEJ SAMEJ TABELI.
          Punkty rosną z każdym oddanym typem, więc ranking punktowy w dużej
          mierze mierzy obecność - zmierzone w Kolonii: mediana typującego
          pominęła 103 ze 106 meczów. Przełącznik pokazuje tych samych ludzi
          ułożonych po odsetku trafień, gdzie piąty wynik turnieju należy do
          kogoś, kto punktowo stoi czterdziesty piąty.

          Pokazuje się tylko tam, gdzie jest co przełączać: w turnieju
          z samych faz (StarLadder Budapest 2025) stawka jest pusta. */}
      {!historyczny && (stawka?.players > 0 || stawkaZarobionych?.players > 0) && (
        <div
          className="ui-switcher"
          role="group"
          aria-label={t("leaderboard.order.label")}
        >
          {[
            [PO_PUNKTACH, "leaderboard.order.points", true],
            [PO_SKUTECZNOSCI, "leaderboard.order.accuracy", stawka?.players > 0],
            [
              PO_ZAROBIONYCH,
              "leaderboard.order.earned",
              stawkaZarobionych?.players > 0,
            ],
          ].filter(([, , jest]) => jest).map(([czym, klucz]) => (
            <button
              type="button"
              key={czym}
              className="ui-switcher__opt"
              aria-pressed={porzadek === czym}
              onClick={() => {
                if (porzadek === czym) return;

                setWybranyPorzadek({ slug, czym });
                setWybranaStrona({ slug, numer: 1 });
              }}
            >
              {t(klucz)}
            </button>
          ))}
        </div>
      )}

      {poSkutecznosci && (
        <div className="ui-stack accuracy-note">
          <p>{t("leaderboard.accuracy.intro")}</p>

          <p className="ui-note">
            {t("leaderboard.accuracy.field", {
              count: stawka?.players ?? 0,
              threshold: stawka?.threshold ?? 0,
              all: meczow,
            })}
          </p>

          {/* „Znajdź mnie" u kogoś spoza stawki nie ma dokąd skoczyć.
              Bez tego zdania wygląda to na zepsuty guzik. */}
          {strony?.pozaStawka && (
            <p className="ui-note ui-note--danger">
              {t("leaderboard.accuracy.outside")}
            </p>
          )}
        </div>
      )}

      {/* Trzecia oś wymaga dwóch zdań, bo nie wystarczy przeczytać nagłówka:
          „zarobione" nie znaczy „wszystkie minus oczywiste punkty", tylko
          trafienia na meczach, których pole nie trafiało. I jedno
          zastrzeżenie, to samo co na profilu: oczywisty jest oczywisty
          DOPIERO PO FAKCIE. */}
      {poZarobionych && (
        <div className="ui-stack accuracy-note">
          <p>{t("leaderboard.earned.intro")}</p>

          <p className="ui-note">
            {t("leaderboard.earned.field", {
              count: stawkaZarobionych?.players ?? 0,
              obvious: stawkaZarobionych?.obvious ?? 0,
              all: stawkaZarobionych?.matches ?? meczow,
            })}
          </p>

          <p className="ui-note">{t("leaderboard.earned.afterwards")}</p>

          {strony?.pozaStawka && (
            <p className="ui-note ui-note--danger">
              {t("leaderboard.earned.outside")}
            </p>
          )}
        </div>
      )}

      {/* PUSTO ZNACZY DWIE RÓŻNE RZECZY.
          Bez tabeli, bo turniej się jeszcze nie rozliczył - albo bez
          tabeli, bo szukana fraza do nikogo nie pasuje. Drugi przypadek
          ma już swoje zdanie wyżej („Nikt nie pasuje do..."), a ten blok
          twierdził do niego „nikt nie ma jeszcze punktów" - w turnieju
          dawno zakończonym, z pełną klasyfikacją obok. */}
      {wiersze.length === 0 ? (
        szukaj ? null : (
          <div className="ui-empty">
          <span className="ui-empty__icon" aria-hidden="true">
            {uczestnicy > 0 ? "⏳" : "🎯"}
          </span>

          {uczestnicy > 0 ? (
            <>
              <strong className="ui-empty__title">
                {t("leaderboard.notStarted.title")}
              </strong>

              <p className="ui-empty__text">
                {t("leaderboard.notStarted.text", { count: uczestnicy })}
              </p>
            </>
          ) : (
            <>
              <strong className="ui-empty__title">
                {t("leaderboard.nobody.title")}
              </strong>

              <p className="ui-empty__text">{t("leaderboard.nobody.text")}</p>
            </>
          )}
          </div>
        )
      ) : (
        <div className="ui-table leaderboard-table">
          <div className="ui-table__head" aria-hidden="true">
            <span>#</span>
            <span>{t("leaderboard.head.player")}</span>
            <span>{t("leaderboard.head.breakdown")}</span>
            <span>
              {poSkutecznosci
                ? t("leaderboard.head.accuracy")
                : poZarobionych
                  ? t("leaderboard.head.earned")
                  : t("leaderboard.head.points")}
            </span>
          </div>

          {wiersze.map((player) => {
            // Miejsce bierzemy z pola rank, policzonego po stronie serwera na
            // pełnej liście. Wcześniej szło z indeksu w tablicy, więc każda
            // strona zaczynała się od pierwszego miejsca i medali.
            const podium = PODIUM[player.rank] ?? "";

            const ja =
              user?.id && String(user.id) === String(player.user_id)
                ? " ui-row-item--me"
                : "";

            // Wiersz dnia NIE MA rozbicia na fazy ani statystyk typowania:
            // tamte liczby są z całego turnieju, więc w dniu czwartym
            // byłyby po prostu nieprawdziwe. Puste `fazy` dałoby w tym
            // miejscu napis „brak punktów" obok wiersza z punktami,
            // dlatego widok historyczny wypełnia je czym innym - ruchem
            // względem poprzedniego dnia i liczbą trafionych zwycięzców.
            const fazy = historyczny ? [] : rozbicieNaFazy(player, t);

            const podpis = historyczny
              ? (Number(player.trafione) > 0
                ? [
                  t("leaderboard.days.hits", {
                    count: Number(player.trafione),
                  }),
                ]
                : [])
              : buildPickSummary({
                player,
                matches: meczow,
                byAccuracy: poSkutecznosci,
                byEarned: poZarobionych,
                t,
              });

            // Ruch względem poprzedniego dnia. null znaczy „nie było go
            // wtedy w tabeli" i wygląda inaczej niż zero, czyli „bez
            // zmian" - te dwie rzeczy mylą się tylko temu, kto ich nie
            // rozróżnia.
            const zmiana = historyczny ? player.zmiana : null;

            // Remis punktowy na podium. Warunek jest po stronie serwera:
            // `tie_break` przychodzi tylko tam, gdzie równe punkty dotykają
            // pierwszej trójki, i tylko w tabeli punktowej (patrz
            // server/lib/tieBreak.js). Tutaj nie ma więc co filtrować -
            // jest podpis albo go nie ma.
            const remis = tieBreakNote(player, t);

            return (
              <div
                className={`ui-row-item ui-row-item--link${podium}${ja}`}
                key={player.user_id}
              >
                <span className="ui-row-item__rank">{player.rank}</span>

                <Link
                  className="ui-row-item__who"
                  to={`/events/${slug}/player/${player.user_id}`}
                >
                  {/* Awatar zawsze zajmuje miejsce - bez tego wiersze graczy
                      bez awatara były węższe i lista falowała.

                      Bez awatara idzie inicjał, tak samo jak na stronie
                      eventu i w profilu gracza. Wcześniej była tu pusta
                      szara kropka, więc ta sama osoba miała w rankingu
                      krążek bez znaku, a piętro wyżej literę - a awatara
                      nie ma dziś 1108 z 1110 graczy, więc to był widok
                      domyślny, nie wyjątek. */}
                  {player.avatar ? (
                    <img
                      className="ui-avatar"
                      src={`https://cdn.discordapp.com/avatars/${player.user_id}/${player.avatar}.png?size=64`}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span className="ui-avatar ui-avatar--initials">
                      {player.displayname?.[0]?.toUpperCase() ?? "?"}
                    </span>
                  )}

                  <span className="ui-row-item__stack">
                    <span className="ui-row-item__name">
                      {player.displayname ?? player.user_id}
                    </span>

                    {/* Z CZEGO wzial sie ten wynik.

                        Bez tego dwa sasiednie miejsca wygladaja na
                        wyrownana walke rownych graczy: #38 ma 187 pkt
                        z 99 typow przy 54% trafien, #39 ma 181 pkt
                        z 60 typow przy 67%.

                        Cala regula - ktore czlony sie pokazuja, w jakiej
                        kolejnosci i kiedy podpisu nie ma wcale - stoi
                        w lib/pickSummary.js i ma tam swoje testy.
                        Tutaj zostaje samo rysowanie. Wczesniej trzy
                        zagniezdzone warunki w tym miejscu decydowaly
                        takze o tym, CO podpis znaczy - i to w nich
                        zginely typy faz. */}
                    {podpis.length > 0 && (
                      <span className="ui-row-item__sub">
                        {podpis.join(" \u00b7 ")}
                      </span>
                    )}

                    {/* Czym rozstrzygni\u0119to remis punktowy. Osobna linia,
                        a nie cz\u0142on podpisu wy\u017cej: tamten m\u00f3wi, z czego
                        wzi\u0105\u0142 si\u0119 wynik, a ten - dlaczego przy r\u00f3wnym
                        wyniku ten wiersz stoi tu, a nie pi\u0119tro dalej. */}
                    {remis && (
                      <span className="ui-row-item__sub leaderboard-tie">
                        {remis}
                      </span>
                    )}
                  </span>
                </Link>

                <div className="ui-row-item__meta">
                  {historyczny ? (
                    typeof zmiana === "number" ? (
                      <span
                        className={`ui-badge${zmiana === 0 ? "" : " ui-badge--accent"}`}
                        title={t("leaderboard.days.moveTitle")}
                      >
                        {zmiana === 0
                          ? `= ${t("leaderboard.days.moveNone")}`
                          : `${zmiana > 0 ? "▲" : "▼"} ${Math.abs(zmiana)}`}
                      </span>
                    ) : (
                      <span className="ui-badge">
                        {t("leaderboard.days.moveNew")}
                      </span>
                    )
                  ) : fazy.length > 0 ? (
                    fazy.map(([nazwa, punkty]) => (
                      <span className="ui-badge" key={nazwa}>
                        {nazwa} {punkty}
                      </span>
                    ))
                  ) : (
                    <span>{t("leaderboard.noPoints")}</span>
                  )}
                </div>

                {/* W widoku skuteczności liczbą wiersza jest odsetek
                    trafień - punkty stoją wtedy pod nazwą, jako miejsce
                    w tamtej tabeli. */}
                <strong className="ui-row-item__score">
                  {poSkutecznosci
                    ? t("common.percentValue", { percent: player.accuracy })
                    : poZarobionych
                      ? Number(player.earned_hits ?? 0)
                      : Number(player.total_points ?? 0)}
                </strong>
              </div>
            );
          })}
        </div>
      )}

      {/* Pasek stron pokazuje się dopiero, gdy jest co przewijać. */}
      {pager && pager.ile > 1 && (
        <nav
          className="ui-row ui-row--between leaderboard-pages"
          aria-label={t("leaderboard.pages")}
        >
          <button
            type="button"
            className="ui-btn ui-btn--ghost ui-btn--sm"
            disabled={pager.numer <= 1}
            onClick={() => idzDoStrony(pager.numer - 1)}
          >
            {t("leaderboard.prev")}
          </button>

          <span className="ui-stat__hint">
            <T
              k="leaderboard.pageOf"
              vars={{
                page: <strong>{pager.numer}</strong>,
                total: pager.ile,
              }}
            />
          </span>

          <button
            type="button"
            className="ui-btn ui-btn--ghost ui-btn--sm"
            disabled={pager.numer >= pager.ile}
            onClick={() => idzDoStrony(pager.numer + 1)}
          >
            {t("leaderboard.next")}
          </button>
        </nav>
      )}
    </main>
  );
}

export default LeaderboardPage;
