// Nazwy faz po stronie frontu.
//
// Stało tu wcześniej, że to „odpowiednik humanPhase() z utils/phase.js" -
// a tamtego pliku nie wołał już nikt i został usunięty. Po stronie bota
// normalizacją faz zajmuje się utils/phaseNames.js.
//
// events.phase i matches.phase trzymają surowe identyfikatory w kilku
// wariantach zapisu naraz (SWISS_STAGE_1, swiss_stage1, DOUBLE_ELIM,
// NOT_STARTED). Bez mapowania trafiały one na ekran w tej postaci.
//
// Tablica trzyma KLUCZE słownika, nie gotowe napisy - dlatego obie funkcje
// biorą `t`. Sam moduł nic nie importuje i nie wie o Reakcie, więc nadal da
// się go wywołać z testu; to wołający ma tłumacza, bo tylko on wie, w jakim
// języku jest ta konkretna strona.

const KLUCZE = {
  not_started: "phase.notStarted",
  finished: "phase.finished",

  swiss: "phase.swiss",
  swiss_stage1: "phase.swissStage1",
  swiss_stage2: "phase.swissStage2",
  swiss_stage3: "phase.swissStage3",

  stage1: "phase.swissStage1",
  stage2: "phase.swissStage2",
  stage3: "phase.swissStage3",

  playoffs: "phase.playoffs",
  playin: "phase.playin",
  doubleelim: "phase.doubleElim",

  // MVP nie jest fazą rozgrywki i nie stoi w matches.phase - ale jest szóstą
  // składową klasyfikacji i tak właśnie wymienia je profil gracza oraz audyt
  // w panelu. Bez tego wiersza obie strony pisały po prostu „mvp".
  mvp: "profile.phase.mvp",
};

// Sprowadza wariant zapisu do jednego klucza: małe litery, spacje i myślniki
// na podkreślenia, a potem usunięcie podkreślenia przed cyfrą etapu
// (swiss_stage_1 -> swiss_stage1) oraz w nazwach faz (double_elim -> doubleelim).
function normalizuj(phase) {
  const value = String(phase || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/_(\d)$/, "$1");

  if (value === "double_elim" || value === "double_elimination") {
    return "doubleelim";
  }

  if (value === "play_in") return "playin";

  return value;
}

export function humanPhase(phase, t) {
  if (!phase) return "—";

  const klucz = KLUCZE[normalizuj(phase)];

  // Nieznana faza wraca w swojej surowej postaci. To jedyny sensowny wynik:
  // API potrafi dołożyć etap, którego front jeszcze nie zna, a "PLAYIN_2"
  // na ekranie mówi więcej niż myślnik.
  return klucz ? t(klucz) : phase;
}

// Etykieta fazy używana w adresach frontu (stage1, playin, playoffs...).
export function phaseRouteLabel(routePhase, t) {
  const klucz = KLUCZE[String(routePhase || "").toLowerCase()];

  return klucz ? t(klucz) : routePhase;
}

/**
 * Podpis GRUPY typów wewnątrz fazy.
 *
 * Grupy nazywa server/lib/phasePicks.js i to stamtąd biorą się te klucze.
 * Podpisy są te same, których używa strona wyniku fazy - jedna nazwa na
 * jedną rzecz, niezależnie od tego, czy patrzy na nią gracz, czy admin.
 */
const KLUCZE_GRUP = {
  teams: "phaseResults.advancingTeams",

  three_zero: "phaseResults.teams30",
  zero_three: "phaseResults.teams03",
  advancing: "phaseResults.advancing",

  semifinalists: "phaseResults.semifinalists",
  finalists: "phaseResults.finalists",
  winner: "phaseResults.winner",
  third_place: "phaseResults.thirdPlace",

  mvp: "phaseResults.mvpCandidate",
};

/**
 * Nazwy meczów drabinki zostają po angielsku we wszystkich językach.
 *
 * Tak stoją w formularzu typowania i w wyniku fazy (PhaseResults.jsx),
 * i tak mówi o nich społeczność - „upper final" nie ma w tym serwisie
 * polskiego odpowiednika, którego ktokolwiek by użył.
 */
const NAZWY_STALE = {
  // Po kluczu slotu - tak nazywa grupy API od migracji 0018.
  upperFinalA: "Upper Final A",
  lowerFinalA: "Lower Final A",
  upperFinalB: "Upper Final B",
  lowerFinalB: "Lower Final B",

  // Po nazwie kolumny - tak nazywało je API przed migracją. ZOSTAJĄ, bo
  // strona wdraża się PRZED API (Cloudflare Pages z main, API ręcznie):
  // przez chwilę nowa strona dostaje stare nazwy i bez tych czterech linii
  // pokazałaby w panelu „upper_final_a" zamiast „Upper Final A".
  upper_final_a: "Upper Final A",
  lower_final_a: "Lower Final A",
  upper_final_b: "Upper Final B",
  lower_final_b: "Lower Final B",
};

export function groupLabel(kind, t) {
  if (NAZWY_STALE[kind]) return NAZWY_STALE[kind];

  const klucz = KLUCZE_GRUP[kind];

  return klucz ? t(klucz) : kind;
}

/**
 * Nazwa grupy dla formularza panelu: TLUMACZENIE, a gdy go nie ma - nazwa
 * z konfiguracji turnieju.
 *
 * Takie, a nie odwrotne pierwszenstwo, i to jest swiadomy kompromis.
 * Konfiguracja ma `etykieta` wypelniona ZAWSZE: slot zadeklarowany bez
 * wlasnej nazwy dostaje ja z ETYKIETY_GRUP, ktore jest tylko po polsku.
 * Gdyby wygrywala konfiguracja, panel pokazalby "Druzyny 3-0" kazdemu
 * administratorowi, takze temu, ktory oglada panel po angielsku - czyli
 * zamiana nazwy przetlumaczonej na piec jezykow na jednojezyczna.
 *
 * CZEGO TO KOSZTUJE: zmiana nazwy ZNANEJ grupy w konfiguracji nie jest
 * w panelu widoczna (formularz gracza ja pokazuje). Tak bylo i przed ta
 * zmiana, wiec nic sie nie pogarsza - a grupa, ktorej kod nie zna, dostaje
 * teraz nazwe z deklaracji zamiast surowego klucza.
 */
export function etykietaGrupy(kind, zKonfiguracji, t) {
  const przetlumaczona = groupLabel(kind, t);

  // groupLabel oddaje SUROWY KLUCZ, gdy nazwy nie zna - i tylko wtedy
  // siegamy po konfiguracje.
  if (przetlumaczona !== kind) return przetlumaczona;

  return zKonfiguracji || kind;
}

/**
 * Podpis pola w formularzu OFICJALNEGO WYNIKU fazy.
 *
 * To samo co etykietaGrupy, plus „(opcjonalne)" dla grupy, której wynik
 * wolno zostawić pustą. Wcześniej ten dopisek był wpisany na stałe przy
 * jednej grupie (`third` w playoffach) osobnym kluczem tłumaczenia; teraz
 * idzie za slotem, więc turniej, który odznaczy opcjonalną inną grupę, też
 * go pokaże.
 *
 * STOI TU, A NIE W KOMPONENCIE, bo w .jsx nie da się tego przetestować,
 * a test zestawiający podpisy z tymi sprzed zmiany jest jedynym dowodem,
 * że dzisiejsze turnieje wyglądają tak samo.
 */
export function etykietaPolaWyniku(grupa, t) {
  const nazwa = etykietaGrupy(grupa.kind, grupa.etykieta, t);

  return grupa.opcjonalny
    ? `${nazwa} ${t("admin.group.optionalSuffix")}`
    : nazwa;
}

/**
 * Z czego liczy sie slot pochodny, slowami: "Upper Final A (zwyciezca)".
 *
 * Bez tego pole pochodne jest w panelu po prostu ZABLOKOWANE, bez slowa
 * wyjasnienia - a administrator ma prawo wiedziec, ktory wynik ma wpisac,
 * zeby to pole sie wypelnilo.
 *
 * Nazwa slotu zrodlowego idzie z tej samej funkcji, co podpis pola, wiec
 * w opisie stoi dokladnie to, co administrator widzi wyzej na ekranie.
 */
export function describeSources(zrodla, grupy, t) {
  return (zrodla || [])
    .map((zrodlo) => {
      const grupa = (grupy || []).find((g) => g.klucz === zrodlo.z);

      // Slot spoza tej fazy albo usuniety z deklaracji: zostaje sam klucz.
      // Lepszy niz pustka - widac, czego szukac w konfiguracji.
      const nazwa = grupa
        ? etykietaGrupy(grupa.kind, grupa.etykieta, t)
        : zrodlo.z;

      const czesc = t(
        zrodlo.bierze === "przegrany"
          ? "admin.results.loserMark"
          : "admin.results.winnerMark",
      );

      return `${nazwa} (${czesc})`;
    })
    .join(", ");
}

/**
 * KLUCZ SLOTU -> KLUCZ TLUMACZENIA, dla slotow domyslnych.
 *
 * Etykiety slotow domyslnych przychodza z serwera po polsku (ETYKIETY_GRUP),
 * a strona chodzi w pieciu jezykach. Strona Double Elimination pokazuje
 * `slot.etykieta` wprost i dlatego ma nazwy grup wylacznie po polsku - Swiss
 * i Playoffs maja te naglowki PRZETLUMACZONE od dawna i przejscie na sloty
 * nie moze tego cofnac.
 */
const SLOT_TRANSLATIONS = {
  x3_0: "pickem.swiss.group30",
  x0_3: "pickem.swiss.group03",
  advancing: "pickem.swiss.groupAdvancing",
  semifinalists: "phaseResults.semifinalists",
  finalists: "phaseResults.finalists",
  winner: "phaseResults.winner",
  third: "phaseResults.thirdPlace",
};

/**
 * Tytul slotu w jezyku uzytkownika.
 *
 * Slot ZADEKLAROWANY niesie etykiete napisana przez organizatora - tej sie
 * nie tlumaczy, bo nie ma z czego: to jego wlasne slowa. Slot DOMYSLNY ma
 * staly klucz, wiec idzie przez slownik.
 */
export function slotTitle(slot, t) {
  if (!slot) return "";

  if (slot.zadeklarowany) return slot.etykieta || slot.klucz;

  const klucz = SLOT_TRANSLATIONS[slot.klucz];

  return klucz ? t(klucz) : slot.etykieta || slot.klucz;
}
