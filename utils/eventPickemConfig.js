// utils/eventPickemConfig.js
//
// Jedno źródło prawdy o tym, jak wygląda typowanie DRUŻYN w danym evencie.
//
// Do tej pory liczby drużyn (Swiss 2/2/6, Play-In 8, Playoffs 4/2/1/1,
// Double Elim 2x4) były powtórzone w ~20 miejscach: w handlerach Discorda
// przez setMinValues/setMaxValues, w walidacjach endpointów API i na czterech
// stronach frontu. Każdy turniej musiał mieć więc identyczny format, a zmiana
// zasad wymagała edycji kilkunastu plików naraz.
//
// Teraz zasady są przypisane do eventu - tak samo jak mecze, deadline'y
// i ranking. Brak wiersza w event_pickem_phases oznacza wartości domyślne,
// czyli dokładnie to, co system robił wcześniej: istniejące turnieje działają
// bez zmian i bez migracji danych.

// Klucze faz używane w trasach frontu i w konfiguracji.
const FAZY = ["stage1", "stage2", "stage3", "playin", "playoffs", "doubleelim"];

// Grupy wyboru w każdej fazie: klucz -> etykieta + limit domyślny.
// Limit to zarazem liczba wymagana (typ musi mieć dokładnie tyle drużyn),
// z jednym wyjątkiem: `third` w Playoffs jest opcjonalne.
const DOMYSLNE = {
  stage1: { x3_0: 2, x0_3: 2, advancing: 6 },
  stage2: { x3_0: 2, x0_3: 2, advancing: 6 },
  stage3: { x3_0: 2, x0_3: 2, advancing: 6 },
  playin: { teams: 8 },
  playoffs: { semifinalists: 4, finalists: 2, winner: 1, third: 1 },
  doubleelim: {
    upperFinalA: 2,
    lowerFinalA: 2,
    upperFinalB: 2,
    lowerFinalB: 2,
  },
};

// Grupy opcjonalne - typ jest ważny także wtedy, gdy są puste.
const OPCJONALNE = { playoffs: ["third"] };

// Czy ta sama drużyna może wystąpić w kilku grupach jednej fazy.
//
// W Swiss, Play-In i Double Elim nie może: drużyna jest albo 3-0, albo 0-3,
// albo awansuje; sloty Double Elim też są rozłączne.
//
// W Playoffs MUSI - to hierarchia, a nie podział. Finaliści pochodzą
// z półfinalistów, zwycięzca jest jednym z finalistów. Globalna unikalność
// odrzucałaby tam każdy poprawny typ. Same zależności drabinki (winner
// należy do finalists itd.) sprawdza endpoint Playoffs, bo to reguła
// formatu, a nie kwestia liczby drużyn.
//
// DLACZEGO TO JEST NAZWA GRUPY, A NIE "TAK/NIE" (etap 2 z PLAN_DOUBLE_ELIM_BRACKET.md)
//
// Obie powyższe reguły są poprawne i obie są potrzebne. Problem w tym, że
// były przypisane do CAŁEJ FAZY, więc faza musiała wybrać jedną. Format
// IEM Kraków 2027 potrzebuje obu naraz: pozycje wejścia do playoffów są
// rozłączne (jedna drużyna nie wchodzi dwiema drogami), ale dalsze rundy
// nadal są hierarchią (finalista MUSI być półfinalistą). Dopóki unikalność
// jest booleanem per faza, takiego formatu nie da się opisać - niezależnie
// od tego, ile slotów dołożymy.
//
// Dlatego unikalność jest teraz NAZWĄ GRUPY na slocie: sloty o tej samej
// nazwie muszą być wzajemnie rozłączne, a slot bez nazwy nie podlega
// żadnemu ograniczeniu. Jedna faza może mieć kilka takich grup obok siebie.
//
// Poniższa tabela to już tylko DOMYŚLNA nazwa grupy dla fazy bez własnej
// deklaracji i odwzorowuje dokładnie dawne booleany: jedna wspólna grupa
// tam, gdzie było `true`, brak grupy tam, gdzie było `false`.
// FAZY, KTORE TRZYMAJA TYPY PO KLUCZU SLOTU, A NIE W STALEJ KOLUMNIE.
//
// Tylko one moga zadeklarowac slot o kluczu, ktorego kod nie zna. Dla reszty
// klucz spoza DOMYSLNE nie ma gdzie trzymac typu i konczy sie to utrata typu
// bez bledu - patrz strażnik w slotyZKonfiguracji.
//
// Double elimination wyszlo z tej grupy migracja 0018: typy fazy leza
// w kolumnie `picks` jako JSON z kluczem slotu, a zapis, odczyt i liczenie
// punktow chodza po slotach, nie po czterech wypisanych nazwach.
//
// LISTY PILNUJE TEST: kazda faza z tej listy MUSI miec `kolumnaJson`
// w FAZY_TYPOW (server/lib/phasePredictionStore.js), bo inaczej typ pod nowym
// kluczem nie ma gdzie wyladowac i przepada po cichu.
//
// MIGRACJA 0019 dala kolumne `picks` wszystkim szesciu fazom, wiec sama
// kolumna nie jest juz tym, co decyduje. Brakuje drugiej polowy: trasy gracza
// przyjmuja trzy stale pola, a formularz bota sklada sie z tych samych
// kluczy, wiec slot o nowym kluczu nie ma jak dojechac do zapisu. Dopisanie
// tu kolejnej fazy to zmiana kontraktu zadania i formularzy - juz bez
// migracji.
const FAZY_PO_KLUCZU = ["doubleelim"];

const WSPOLNA = "wszystkie";

const DOMYSLNA_UNIKALNOSC = {
  stage1: WSPOLNA,
  stage2: WSPOLNA,
  stage3: WSPOLNA,
  playin: WSPOLNA,
  playoffs: null,
  doubleelim: WSPOLNA,
};

function domyslnaUnikalnosc(phase) {
  return DOMYSLNA_UNIKALNOSC[phase] ?? null;
}

const ETYKIETY_GRUP = {
  x3_0: "Drużyny 3-0",
  x0_3: "Drużyny 0-3",
  advancing: "Awansujące",
  teams: "Drużyny awansujące",
  semifinalists: "Półfinaliści",
  finalists: "Finaliści",
  winner: "Zwycięzca",
  third: "3. miejsce",
  upperFinalA: "Upper Final A",
  lowerFinalA: "Lower Final A",
  upperFinalB: "Upper Final B",
  lowerFinalB: "Lower Final B",
};

function jestFaza(phase) {
  return FAZY.includes(phase);
}

// SLOTY: definicja pól wyboru przeniesiona z kodu do konfiguracji.
//
// PO CO. Format IEM Kraków 2027 rozstawia drużyny w playoffach według tego,
// jak skończyły fazę grupową (zwycięzca Upper Bracket do półfinału, przegrany
// finału UB do ćwierćfinału). Takiego formatu nie da się opisać stałą
// DOMYSLNE, bo każdy turniej potrzebowałby wtedy własnej gałęzi w kodzie.
// Plan całości: PLAN_DOUBLE_ELIM_BRACKET.md.
//
// CO SIĘ NIE ZMIENIA. Bez `slots` w konfiguracji wszystko działa dokładnie
// jak wcześniej - sloty wyprowadzają się z DOMYSLNE, OPCJONALNE
// i ETYKIETY_GRUP. Żaden istniejący turniej nie ma `slots`, więc ten etap
// jest dla nich zmianą zerową i tego pilnuje test.
//
// NIEZMIENNIK, KTÓRY ZOSTAJE. Konfiguracja nadal nie może przemycić slotu,
// o którym kod nic nie wie - zmienia się tylko to, co znaczy "wie".
// Wcześniej: klucz musiał istnieć w DOMYSLNE. Teraz: slot musi być
// ZADEKLAROWANY i przejść walidację kształtu. Deklaracja z jednym błędnym
// slotem jest odrzucana W CAŁOŚCI, a nie po kawałku - połowicznie przyjęty
// format byłby gorszy od odrzuconego, bo wyglądałby na działający.
const SLOT_KLUCZ = /^[a-zA-Z][A-Za-z0-9_]*$/;

// Czesci wyniku slotu, z ktorych inny slot moze wziac druzyne.
//
// Domkniete na dwie, bo tylko te dwie da sie wskazac bez dodatkowej wiedzy:
// slot wymienia uczestnikow, a mecz rozstrzyga miedzy nimi. "Trzeci",
// "czwarty" i reszta wymagalaby kolejnosci, ktorej wynik fazy nie niesie.
const BIERZE = ["zwyciezca", "przegrany"];

function limitPoprawny(wartosc) {
  return Number.isInteger(wartosc) && wartosc >= 0 && wartosc <= 64;
}

// LICZBA Z DEKLARACJI MUSI BYĆ LICZBĄ, a nie czymś, co Number() na liczbę
// zamieni. `Number(null)`, `Number("")`, `Number([])` dają 0, a `Number(true)`
// daje 1 - wszystkie przechodziły przez sprawdzenie zakresu i stawały się
// cichą wartością, której nikt nie wpisał. Dla stawki punktowej znaczyło to
// slot wart zero zamiast sięgnięcia po regulamin.
//
// Złapał to dopiero test na `punkty: null`. Ta sama dziura była w `limit`
// od etapu 1: `limit: null` dawało limit 0, czyli slot bez wyboru, bez błędu.
function liczbaZDeklaracji(wartosc) {
  return typeof wartosc === "number" && Number.isFinite(wartosc);
}

// `undefined` i `null` znaczą "nie podano" - w JSON-ie oba są naturalnym
// sposobem na brak wartości i oba mają wrócić do źródła domyślnego.
function niePodano(wartosc) {
  return wartosc === undefined || wartosc === null;
}

function slotyDomyslne(phase) {
  return Object.entries(DOMYSLNE[phase] || {}).map(([klucz, limit]) => ({
    klucz,
    etykieta: ETYKIETY_GRUP[klucz] || klucz,
    limit,
    opcjonalny: (OPCJONALNE[phase] || []).includes(klucz),
    unikalnosc: domyslnaUnikalnosc(phase),

    // Zadna z szesciu dzisiejszych faz nie opisuje pozycji wejscia, wiec
    // drabinka rysuje dla nich jedna kolumne slotow. Pole istnieje, zeby
    // nie trzeba bylo sprawdzac jego obecnosci przy kazdym odczycie.
    wchodzi_do: null,

    // Żaden slot domyślny nie bierze drużyny z innego slotu - przepływ
    // drabinki opisuje się wyłącznie w deklaracji. Pole stoi tu po to, żeby
    // kształt slotu nie zależał od tego, skąd slot pochodzi.
    zrodla: [],

    // SLOT DOMYSLNY, NIE Z DEKLARACJI. Rozroznienie jest potrzebne na
    // ekranie: wiersz "format tej fazy" ma wlasna tablice nazw ("Upper
    // Final A", "1 druzyna awansujaca") i dla slotow domyslnych ma przy
    // niej zostac, bo to ona jest przetlumaczona na piec jezykow. Dopiero
    // slot Z DEKLARACJI przynosi nazwe, ktorej kod znac nie moze - i ta
    // nazwa musi wygrac, inaczej pole nazywaloby sie "Zwyciezca Upper
    // Bracket", a wiersz nad nim "Upper Final A".
    zadeklarowany: false,
  }));
}

/**
 * Sloty zadeklarowane w konfiguracji - albo null, gdy deklaracji nie ma
 * lub jest niepoprawna.
 *
 * `punkty` czyta liczenie punktów (etap 3), `unikalnosc` - walidacja typu
 * (etap 2), a `wchodzi_do` WYŁĄCZNIE rysowanie drabinki (etap 4).
 * Punktacja `wchodzi_do` nie czyta i czyta go nie będzie: pozycja wejścia
 * opisuje, gdzie drużyna trafia, a nie ile jest warta.
 */
function slotyZKonfiguracji(zapisane, phase) {
  if (!zapisane || typeof zapisane !== "object") return null;
  if (!Array.isArray(zapisane.slots) || zapisane.slots.length === 0) return null;

  const widziane = new Set();
  const wynik = [];

  for (const surowy of zapisane.slots) {
    if (!surowy || typeof surowy !== "object") return null;

    const klucz = surowy.klucz;

    if (typeof klucz !== "string" || !SLOT_KLUCZ.test(klucz)) return null;
    if (widziane.has(klucz)) return null;
    if (klucz === "slots") return null;

    // KLUCZ MUSI MIEC GDZIE TRZYMAC TYP.
    //
    // To niezmiennik, ktory stal tu przed etapem 1: `scalLimity` iterowalo po
    // `Object.keys(domyslne)` i nieznane klucze z bazy ignorowalo, "bo
    // konfiguracja nie moze wprowadzic grupy, ktorej dana faza nie zna".
    // Etap 1 zrobil z limitow pochodna slotow i ochrona przestala dzialac -
    // deklaracja mogla wprowadzic dowolny klucz pasujacy do SLOT_KLUCZ.
    //
    // Okazalo sie, ze byla nosna. Typy fazy siedza w STALYCH KOLUMNACH, po
    // jednej na klucz domyslny, a klucze domyslne pokrywaja sie z kolumnami
    // co do jednego we wszystkich szesciu fazach. Slot o nowym kluczu nie ma
    // wiec gdzie trzymac typu i konczy sie to zle na obie strony:
    //
    //   - gracz: `sprawdzTyp` pyta o grupe, ktorej formularz nie przysyla,
    //     wiec KAZDY zapis leci bledem i fazy nie da sie wytypowac,
    //   - administrator: `savePhasePrediction` iteruje po kolumnach, wiec typ
    //     wpisany za gracza wchodzi jako puste napisy i PRZEPADA BEZ BLEDU.
    //
    // Odrzucenie przy odczycie konfiguracji jest najwczesniejszym miejscem,
    // w ktorym da sie to zlapac - i jedynym, w ktorym nikt jeszcze nie stracil
    // typu. Reszta deklaracji (etykieta, limit, punkty, unikalnosc,
    // wchodzi_do, zrodla) zostaje w pelni dowolna.
    //
    // ETAP 2 ZWOLNIL Z TEGO FAZY Z FAZY_PO_KLUCZU. Powyzsze opisuje zapis
    // w stalych kolumnach i dla double elimination przestalo byc prawda przy
    // migracji 0018: typ siedzi tam w JSON-ie pod kluczem slotu, wiec slot
    // o nowym kluczu MA gdzie trzymac typ. Dla pozostalych pieciu faz nic sie
    // nie zmienia, bo nic sie nie zmienilo w tym, jak zapisuja.
    if (
      !FAZY_PO_KLUCZU.includes(phase) &&
      !Object.prototype.hasOwnProperty.call(DOMYSLNE[phase] || {}, klucz)
    ) {
      return null;
    }

    widziane.add(klucz);

    const limit = surowy.limit;

    if (!liczbaZDeklaracji(limit) || !limitPoprawny(limit)) return null;

    if (surowy.etykieta !== undefined && typeof surowy.etykieta !== "string") {
      return null;
    }

    if (
      surowy.opcjonalny !== undefined &&
      typeof surowy.opcjonalny !== "boolean"
    ) {
      return null;
    }

    // STAWKA MUSI MIESCIC SIE W ROZSADNYM ZAKRESIE. Etap 1 przepuszczał tu
    // każdą skończoną liczbę, bo nikt jeszcze punktów nie czytał. Od etapu 3
    // czyta je liczenie punktów, więc `punkty: -5` odejmowałoby punkty za
    // TRAFIONY typ, a `punkty: 1e9` wywracałoby ranking jedną literówką -
    // i jedno, i drugie bez błędu, bo obie są poprawnymi liczbami.
    if (
      !niePodano(surowy.punkty) &&
      !(
        liczbaZDeklaracji(surowy.punkty) &&
        surowy.punkty >= 0 &&
        surowy.punkty <= 100
      )
    ) {
      return null;
    }

    // Pusty napis odrzucamy tak samo jak przy unikalnosci: `wchodzi_do: ""`
    // wyglądałoby na ustawione, a drabinka traktowałaby je jak brak pozycji
    // i cicho wrzucała slot do kolumny "bez przypisania".
    if (
      !niePodano(surowy.wchodzi_do) &&
      (typeof surowy.wchodzi_do !== "string" || surowy.wchodzi_do === "")
    ) {
      return null;
    }

    // ŹRÓDŁA: SKĄD SLOT BIERZE DRUŻYNY, KTÓRYCH NIKT NIE TYPUJE.
    //
    // Lista wymienia WYŁĄCZNIE wpisy pochodne, a resztę do `limit` typuje
    // gracz. Dopisywanie `{typuje: true}` za każdy wolny wpis byłoby drugim
    // sposobem powiedzenia tego, co `limit` mówi już raz.
    //
    // `zrodla.length === limit` znaczy slot w całości wyliczony - czyli ten
    // przypadek, o który chodziło przy zwycięzcy Upper Bracketu: pokazany
    // jako wybrany i nie do ruszenia, bo nie ma w nim nic do wybrania.
    //
    // ETAP 1 NICZEGO NIE WYLICZA. To jest sama deklaracja: pole przechodzi
    // walidację i jedzie dalej w slocie, a kto je przeczyta i co z nim zrobi,
    // rozstrzygają kolejne etapy.
    //
    // PUSTA TABLICA JEST POPRAWNA i znaczy dokładnie "bez źródeł". Inaczej
    // niż `unikalnosc: ""`, która wygląda na ustawioną, a działa jak brak -
    // `[]` mówi prawdę. Co ważniejsze, to WŁASNY WYNIK tej funkcji: slot bez
    // źródeł wychodzi stąd z `zrodla: []`, a zapis z panelu przepuszcza
    // gotowe sloty przez tę walidację drugi raz (`scalLimity`). Odrzucanie
    // pustej tablicy kasowałoby format turnieju przy pierwszym "zapisz" -
    // bez błędu, bo deklaracja po prostu wracałaby do slotów domyślnych.
    if (!niePodano(surowy.zrodla)) {
      if (!Array.isArray(surowy.zrodla)) return null;

      // WIĘCEJ ŹRÓDEŁ NIŻ MIEJSC. Przepuszczone, dałoby slot, w którym
      // ostatnia drużyna nie ma się gdzie zmieścić - i nie da się powiedzieć,
      // która ma wypaść, bo źródła nie mają pierwszeństwa.
      if (surowy.zrodla.length > limit) return null;

      const pary = new Set();

      for (const zrodlo of surowy.zrodla) {
        // JEDYNY STRAŻNIK KSZTAŁTU, KTÓRY COKOLWIEK ZMIENIA - zmierzone,
        // nie założone. Bez niego `null` w liście nie jest odrzucany, tylko
        // WYWRACA odczyt konfiguracji na TypeError przy `zrodlo.z`.
        //
        // Stały tu obok dwa dalsze: "wpis nie jest tablicą" i "`z` jest
        // napisem pasującym do SLOT_KLUCZ". Oba były martwe - każdy taki wpis
        // odpada tak czy owak, bo `bierze` nie jest wtedy jedną ze znanych
        // części albo `z` nie nazywa żadnego slotu tej fazy. Wyłączenie ich
        // po kolei nie zmieniało ani jednej odpowiedzi.
        if (!zrodlo || typeof zrodlo !== "object") return null;

        // Tego nie ma GDZIE INDZIEJ: sprawdzenie grafu patrzy wyłącznie na
        // `z`, więc bez tej linii `bierze: "trzeci"` wchodzi do slotu i czeka,
        // aż polegnie na nim dopiero ten etap, który zacznie źródła wyliczać.
        if (!BIERZE.includes(zrodlo.bierze)) return null;

        // To samo źródło dwa razy wpisałoby tę samą drużynę dwa razy.
        const para = `${zrodlo.z}/${zrodlo.bierze}`;

        if (pary.has(para)) return null;

        pary.add(para);
      }
    }

    // Pusty napis odrzucamy razem ze złym typem. `unikalnosc: ""` wyglądałoby
    // na ustawione, a działało jak brak grupy - czyli cicho zdejmowałoby
    // kontrolę rozłączności. Brak grupy trzeba napisać wprost jako null.
    if (
      surowy.unikalnosc !== undefined &&
      surowy.unikalnosc !== null &&
      (typeof surowy.unikalnosc !== "string" || surowy.unikalnosc === "")
    ) {
      return null;
    }

    const slot = {
      klucz,
      etykieta: surowy.etykieta || ETYKIETY_GRUP[klucz] || klucz,
      limit,
      opcjonalny: surowy.opcjonalny === true,

      // POMINIĘTA UNIKALNOŚĆ DZIEDZICZY PO FAZIE, nie znaczy "bez grupy".
      // Gdyby brak klucza znaczył brak ograniczenia, literówka w deklaracji
      // po cichu zdejmowałaby kontrolę rozłączności i wszystko nadal by się
      // zapisywało. Zdjęcie jej trzeba napisać wprost jako `unikalnosc: null`.
      unikalnosc:
        surowy.unikalnosc !== undefined
          ? surowy.unikalnosc
          : domyslnaUnikalnosc(phase),
    };

    if (!niePodano(surowy.punkty)) slot.punkty = surowy.punkty;

    // Zawsze obecne, tak samo jak `wchodzi_do` - czytający nie ma pytać, czy
    // pole istnieje. Przepisane pole po polu, żeby literówka obok `z` albo
    // `bierze` nie pojechała dalej jako cicho ignorowane ustawienie.
    slot.zrodla = niePodano(surowy.zrodla)
      ? []
      : surowy.zrodla.map((z) => ({ z: z.z, bierze: z.bierze }));
    // Zawsze obecne, zeby drabinka nie musiala pytac, czy klucz istnieje.
    slot.wchodzi_do = niePodano(surowy.wchodzi_do) ? null : surowy.wchodzi_do;

    // Z DEKLARACJI, nie domyslny - patrz komentarz przy slotyDomyslne.
    slot.zadeklarowany = true;

    wynik.push(slot);
  }

  // GRAF ŹRÓDEŁ SPRAWDZANY DOPIERO TERAZ, NA KOMPLECIE SLOTÓW. W pętli wyżej
  // się nie da: slot wolno wymienić przed tym, z którego bierze, więc
  // w połowie przebiegu "nie znam takiego klucza" nie odróżnia literówki od
  // zwykłego odwołania w przód.
  if (!grafZrodelPoprawny(wynik)) return null;

  return wynik;
}

/**
 * Czy graf źródeł trzyma się kupy: każde źródło wskazuje slot TEJ fazy
 * i nigdzie nie ma cyklu (wzięcie z samego siebie jest cyklem długości 1).
 *
 * CYKL ODRZUCAMY TUTAJ, A NIE PRZY WYLICZANIU. Wyliczanie musi zacząć od
 * slotu bez źródeł i iść w górę - a w cyklu takiego slotu nie ma. Skończyłoby
 * się albo zapętleniem, albo czymś gorszym: slot zostałby pusty i wyglądał
 * na nieobstawiony, choć nikt niczego nie pominął. Deklaracja jest jedynym
 * miejscem, w którym widać cały graf naraz.
 */
function grafZrodelPoprawny(sloty) {
  const poKluczu = new Map(sloty.map((s) => [s.klucz, s]));

  for (const slot of sloty) {
    for (const zrodlo of slot.zrodla) {
      if (!poKluczu.has(zrodlo.z)) return false;
    }
  }

  // Obchód w głąb z trzema stanami: nietknięty, na stosie, domknięty.
  // Ponowne wejście na slot STOJĄCY NA STOSIE to cykl.
  const stan = new Map();

  function zejdz(klucz) {
    const biezacy = stan.get(klucz);

    if (biezacy === "domkniety") return true;
    if (biezacy === "na_stosie") return false;

    stan.set(klucz, "na_stosie");

    for (const zrodlo of poKluczu.get(klucz).zrodla) {
      if (!zejdz(zrodlo.z)) return false;
    }

    stan.set(klucz, "domkniety");

    return true;
  }

  return sloty.every((slot) => zejdz(slot.klucz));
}

// ============================================================
// UPORZADKOWANY WYNIK FAZY
// ============================================================
//
// Oficjalny wynik slotu to LISTA druzyn i do tej pory jej kolejnosc nie
// znaczyla nic: formularz zapisywal kolejnosc klikania, a punktacja i tak
// porownuje przez `includes`, wiec wynik "Spirit, G2" i "G2, Spirit" dawaly
// identyczne punkty. Dlatego w juz zapisanych wynikach kolejnosc jest
// PRZYPADKOWA i nic nie wolno z niej wnioskowac.
//
// Od teraz obowiazuje jedna zasada: PIERWSZA DRUZYNA NA LISCIE TO ZWYCIEZCA
// tego slotu, kolejne to przegrani. Dzieki temu slot pochodny moze wziac
// druzyne z wyniku innego slotu (`zrodla: [{ z, bierze }]`) bez wiazania
// slotu z konkretnym meczem - `matches` nie ma struktury drabinki, a nazwy
// druzyn sa tam wolnym tekstem porownywanym znak w znak.
//
// CO TO ZMIENIA W PUNKTACJI: NIC. Wszystkie cztery fazy licza punkty
// przynaleznoscia (`includes`), nie pozycja - sprawdzone w
// handlers/matches/calculateScores.js. Zmiana pozycji w wyniku nie moze
// przyznac ani odebrac punktu, a klasyfikacja wszystkich turniejow jest
// zamrozona (kazdy jest zarchiwizowany).
//
// ZASADA DOTYCZY WYLACZNIE SLOTOW, Z KTORYCH KTOS BIERZE. Slot, na ktory
// nie wskazuje zadne `zrodla`, zostaje zwykla lista bez kolejnosci - wiec
// dla kazdego dzisiejszego turnieju (zaden nie deklaruje zrodel) nie zmienia
// sie zupelnie nic.

/**
 * Klucze slotow, ktorych wynik MUSI byc wpisany po kolei.
 *
 * To sa dokladnie te sloty, z ktorych jakikolwiek inny slot bierze druzyne.
 * Liczone z deklaracji, a nie oznaczane recznie, bo recznie oznaczony slot
 * rozjechalby sie z `zrodla` przy pierwszej zmianie formatu.
 */
function orderedSlotKeys(slots) {
  const keys = new Set();

  for (const slot of Array.isArray(slots) ? slots : []) {
    for (const source of slot?.zrodla || []) keys.add(source.z);
  }

  return keys;
}

/**
 * Druzyna, ktora slot pochodny bierze z wyniku slotu zrodlowego.
 *
 * ODDAJE null, GDY NIE DA SIE ODPOWIEDZIEC UCZCIWIE - i to jest tu
 * najwazniejsze. Zgadniety zwyciezca wpisuje zla druzyne do oficjalnego
 * wyniku nastepnej fazy, a to przelicza punkty wszystkim.
 *
 * - "zwyciezca": pierwsza druzyna listy. Pusty wynik to null.
 * - "przegrany": ma sens TYLKO dla pary. Przy trzech i wiecej druzynach
 *   "przegrany" nie wskazuje jednej z nich, wiec odpowiedzia jest null,
 *   a nie druga pozycja.
 */
function resolveSource(slotResult, takes) {
  const teams = (Array.isArray(slotResult) ? slotResult : [])
    .map((name) => String(name ?? "").trim())
    .filter(Boolean);

  if (takes === "zwyciezca") return teams[0] ?? null;

  if (takes === "przegrany") return teams.length === 2 ? teams[1] : null;

  return null;
}

/** Wynik slotu z bazy albo z zadania: tablica albo "A, B" po przecinku. */
function jakoLista(wartosc) {
  if (Array.isArray(wartosc)) return wartosc;

  return String(wartosc ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

/**
 * Uzupelnia wynik o SLOTY POCHODNE - te, ktore maja `zrodla`.
 *
 * Slot pochodny NIE MA WLASNEJ WARTOSCI: jego druzyny wynikaja z wynikow
 * slotow, z ktorych bierze. Dlatego funkcja liczy go przy KAZDYM zapisie
 * i nadpisuje to, co przyszlo w zadaniu. Inaczej zmiana wyniku slotu
 * zrodlowego zostawialaby pochodny z poprzednia druzyna - czyli oficjalny
 * wynik fazy przeczylby sam sobie.
 *
 * ZRODLO, KTOREGO NIE DA SIE ROZSTRZYGNAC, NIE WNOSI NIC - slot pochodny
 * zostaje wtedy pusty albo czesciowy. Tak ma byc: wynik wpisuje sie etapami,
 * wiec w chwili zapisywania gornego finalu dolnego jeszcze nie ma.
 *
 * Kolejnosc liczenia bierze sie z obchodu w glab, bo zrodlo samo moze byc
 * slotem pochodnym (cwiercfinal -> polfinal -> final). Cykli nie ma -
 * pilnuje tego grafZrodelPoprawny przy przyjmowaniu deklaracji - ale
 * znacznik `policzone` i tak chroni przed zapetleniem, bo ta funkcja dostaje
 * sloty takze z bazy, a tam deklaracja mogla wyladowac starsza wersja kodu.
 */
function deriveSlotResults(slots, result) {
  const lista = Array.isArray(slots) ? slots : [];
  const poKluczu = new Map(lista.map((s) => [s?.klucz, s]));
  const wynik = { ...(result || {}) };
  const policzone = new Set();

  function policz(klucz) {
    if (policzone.has(klucz)) return;

    policzone.add(klucz);

    const slot = poKluczu.get(klucz);
    const zrodla = slot?.zrodla || [];

    if (!zrodla.length) return;

    for (const zrodlo of zrodla) policz(zrodlo.z);

    const druzyny = [];

    for (const zrodlo of zrodla) {
      const druzyna = resolveSource(jakoLista(wynik[zrodlo.z]), zrodlo.bierze);

      // Ta sama druzyna z dwoch zrodel to blad deklaracji, nie powod do
      // wpisania jej dwa razy - zapis i tak odrzucilby powtorke w slocie.
      if (druzyna && !druzyny.includes(druzyna)) druzyny.push(druzyna);
    }

    const limit = Number(slot.limit);

    wynik[klucz] = Number.isFinite(limit)
      ? druzyny.slice(0, limit)
      : druzyny;
  }

  for (const slot of lista) policz(slot?.klucz);

  return wynik;
}

/** Czy ten slot ma wartosc wyliczana, a nie wpisywana recznie. */
/**
 * Sloty, ktore gracz WPISUJE sam - bez pochodnych.
 *
 * Jedno miejsce dla formularza, walidacji i zapisu: inaczej kazde z nich
 * odsiewaloby po swojemu i wystarczyloby, ze jedno przeoczy.
 */
function pickableSlots(sloty) {
  return (Array.isArray(sloty) ? sloty : []).filter(
    (slot) => slot && !isDerivedSlot(slot),
  );
}

function isDerivedSlot(slot) {
  return Boolean(slot?.zrodla?.length);
}

/**
 * Sloty jednej fazy: zadeklarowane w konfiguracji albo wyprowadzone ze stałych.
 *
 * Gdy deklaracji nie ma, płaskie nadpisania limitu z bazy (`{advancing: 4}`)
 * muszą wejść także TUTAJ, nie tylko do `limity`. Pierwsza wersja tego etapu
 * tego nie robiła i dawała dwie różne odpowiedzi na to samo pytanie:
 * `limity.advancing` równe 4, a `slot.limit` równe 6. Przeszło przez komplet
 * testów, bo nic jeszcze tych slotów nie czyta - złapało to dopiero
 * porównanie różnicowe ze starą implementacją.
 */
function slotyFazy(phase, zapisane) {
  if (!jestFaza(phase)) return [];

  const zadeklarowane = slotyZKonfiguracji(zapisane, phase);

  if (zadeklarowane) return zadeklarowane;

  return slotyDomyslne(phase).map((slot) => {
    const wartosc = Number(zapisane?.[slot.klucz]);

    return limitPoprawny(wartosc) ? { ...slot, limit: wartosc } : slot;
  });
}

function grupyFazy(phase, zapisane) {
  return slotyFazy(phase, zapisane).map((s) => s.klucz);
}

function czyOpcjonalna(phase, grupa, sloty) {
  if (Array.isArray(sloty)) {
    const slot = sloty.find((s) => s.klucz === grupa);

    if (slot) return slot.opcjonalny === true;
  }

  return (OPCJONALNE[phase] || []).includes(grupa);
}

function etykietaSlotu(grupa, sloty) {
  if (Array.isArray(sloty)) {
    const slot = sloty.find((s) => s.klucz === grupa);

    if (slot?.etykieta) return slot.etykieta;
  }

  return ETYKIETY_GRUP[grupa] || grupa;
}

// Limity jednej fazy: zapisane w bazie albo domyślne.
// Nieznane/niepoprawne klucze z bazy są ignorowane - konfiguracja nie może
// wprowadzić grupy, której dana faza nie zna.
//
// JEDNO ŹRÓDŁO PRAWDY. Limity są teraz POCHODNĄ slotów, a nie drugą ścieżką
// obok nich. Pierwsza wersja tego etapu liczyła je osobno i rozjechała się
// o płaskie nadpisania - ta sama liczba miała dwa źródła i nie dało się
// powiedzieć, które wygrywa.
//
// Gdy konfiguracja DEKLARUJE sloty, limit slotu jest jedyną wartością,
// a płaskie klucze obok deklaracji są pomijane.
function scalLimity(phase, zapisane) {
  const wynik = {};

  for (const slot of slotyFazy(phase, zapisane)) {
    wynik[slot.klucz] = slot.limit;
  }

  return wynik;
}

/**
 * Konfiguracja wszystkich faz eventu.
 *
 * @returns {Promise<{skonfigurowany: boolean, fazy: Record<string,{enabled:boolean, limity:object}>}>}
 *   skonfigurowany = czy event ma JAKIKOLWIEK zapisany wiersz. Gdy nie ma,
 *   wywołujący powinien uznać zestaw faz za nieokreślony i wyznaczyć go po
 *   śladach w danych (tak robi /api/events/:slug/summary), zamiast zakładać,
 *   że event nie ma żadnej fazy.
 */
async function getEventPickemConfig(pool, guildId, eventId) {
  const [rows] = await pool.query(
    `SELECT phase, enabled, config
       FROM event_pickem_phases
      WHERE guild_id = ? AND event_id = ?`,
    [guildId, eventId],
  );

  const fazy = {};

  for (const phase of FAZY) {
    fazy[phase] = {
      enabled: false,
      limity: { ...DOMYSLNE[phase] },
      sloty: slotyDomyslne(phase),
    };
  }

  for (const row of rows) {
    if (!jestFaza(row.phase)) continue;

    // mysql2 zwraca JSON już zparsowany, ale starsze zapisy mogą być stringiem
    let zapisane = row.config;

    if (typeof zapisane === "string") {
      try {
        zapisane = JSON.parse(zapisane);
      } catch {
        zapisane = null;
      }
    }

    fazy[row.phase] = {
      enabled: Number(row.enabled) === 1,
      limity: scalLimity(row.phase, zapisane),
      sloty: slotyFazy(row.phase, zapisane),
    };
  }

  return { skonfigurowany: rows.length > 0, fazy };
}

// Surowa konfiguracja fazy z bazy, już sparsowana. Wspólna dla limitów
// i slotów, żeby parsowanie JSON-a nie stało w dwóch miejscach.
async function odczytajConfig(pool, guildId, eventId, phase) {
  const [[row]] = await pool.query(
    `SELECT config FROM event_pickem_phases
      WHERE guild_id = ? AND event_id = ? AND phase = ? LIMIT 1`,
    [guildId, eventId, phase],
  );

  let zapisane = row?.config;

  if (typeof zapisane === "string") {
    try {
      zapisane = JSON.parse(zapisane);
    } catch {
      zapisane = null;
    }
  }

  return zapisane ?? null;
}

/**
 * Limity jednej fazy - to woła walidacja przy zapisie typu.
 *
 * Świadomie NIE sprawdza `enabled`: o tym, czy w danej fazie wolno teraz
 * typować, decyduje assertPredictionsAllowed (faza eventu) i deadline.
 * Tutaj chodzi wyłącznie o to, ile drużyn ma mieć poprawny typ.
 */
async function getPhaseLimits(pool, guildId, eventId, phase) {
  if (!jestFaza(phase)) return null;

  return scalLimity(phase, await odczytajConfig(pool, guildId, eventId, phase));
}

/**
 * Sloty jednej fazy prosto z bazy - odpowiednik getPhaseLimits.
 *
 * Potrzebne liczeniu punktów, które musi znać stawkę slotu, a nie tylko jego
 * limit. Nieznana faza daje pustą listę, więc wywołujący nie musi pytać
 * osobno, czy ta faza w ogóle istnieje.
 */
async function getPhaseSlots(pool, guildId, eventId, phase) {
  if (!jestFaza(phase)) return [];

  return slotyFazy(phase, await odczytajConfig(pool, guildId, eventId, phase));
}

/**
 * Stawka za trafienie w danym slocie: zadeklarowana albo domyślna.
 *
 * DLACZEGO TO JEST TUTAJ, A NIE W LICZENIU PUNKTÓW. Pierwsza wersja etapu 3
 * trzymała to rozstrzygnięcie jako domknięcie wewnątrz calculateScores,
 * a test przepisywał tę samą logikę u siebie. Sabotaż pokazał, czym to
 * naprawdę było: podmiana ciała na `return domyslna` - czyli zamiana całej
 * funkcji tego etapu w atrapę - przechodziła przez komplet testów, bo testy
 * sprawdzały SWOJĄ kopię, a nie kod, który liczy punkty.
 *
 * `domyslna` ma iść z SCORING.zasadyDlaTurnieju(eventId), nigdy z płaskich
 * stawek na dziś - inaczej ponowne przeliczenie przepisuje zamknięty ranking.
 */
function stawkaSlotu(sloty, klucz, domyslna) {
  const slot = (Array.isArray(sloty) ? sloty : []).find(
    (s) => s?.klucz === klucz,
  );

  return Number.isFinite(slot?.punkty) ? slot.punkty : domyslna;
}

/**
 * Zapisuje konfigurację faz eventu.
 *
 * @param {Array<{phase:string, enabled:boolean, limity:object}>} fazy
 */
async function setEventPickemConfig(pool, guildId, eventId, fazy) {
  // DEKLARACJA SLOTÓW MUSI PRZEŻYĆ ZAPIS Z PANELU.
  //
  // Panel administracyjny (server/routes/pickemConfig.js) wysyła wyłącznie
  // `{phase, enabled, limity}` - o slotach nie wie nic. Gdyby zapis szedł
  // prosto z tego, co przyszło, pierwsze kliknięcie "zapisz" skasowałoby
  // zadeklarowany format turnieju, bez błędu i bez śladu. Dlatego czytamy
  // to, co już stoi w bazie, i przenosimy deklarację dalej, chyba że
  // wywołujący podał własną.
  const [istniejace] = await pool.query(
    `SELECT phase, config FROM event_pickem_phases
      WHERE guild_id = ? AND event_id = ?`,
    [guildId, eventId],
  );

  const slotyWBazie = new Map();

  for (const row of istniejace) {
    let zapisane = row.config;

    if (typeof zapisane === "string") {
      try {
        zapisane = JSON.parse(zapisane);
      } catch {
        zapisane = null;
      }
    }

    const sloty = slotyZKonfiguracji(zapisane, row.phase);

    if (sloty) slotyWBazie.set(row.phase, sloty);
  }

  const wiersze = [];

  for (const wpis of fazy || []) {
    if (!jestFaza(wpis?.phase)) continue;

    const podane = slotyZKonfiguracji({ slots: wpis.sloty }, wpis.phase);
    const sloty = podane || slotyWBazie.get(wpis.phase) || null;

    const config = scalLimity(
      wpis.phase,
      sloty ? { slots: sloty } : wpis.limity,
    );

    if (sloty) config.slots = sloty;

    wiersze.push([
      guildId,
      eventId,
      wpis.phase,
      wpis.enabled ? 1 : 0,
      JSON.stringify(config),
    ]);
  }

  if (!wiersze.length) return { zapisane: 0 };

  await pool.query(
    `INSERT INTO event_pickem_phases (guild_id, event_id, phase, enabled, config)
     VALUES ?
     ON DUPLICATE KEY UPDATE
       enabled = VALUES(enabled),
       config = VALUES(config),
       updated_at = CURRENT_TIMESTAMP`,
    [wiersze],
  );

  return { zapisane: wiersze.length };
}

/**
 * Grupy do sprawdzenia w jednym typie.
 *
 * Źródłem są KLUCZE `limity`, nie stała DOMYSLNE. Dla sześciu dzisiejszych faz
 * to jest ta sama lista, bo `limity` zawsze pochodzi ze `scalLimity` - wszystkie
 * 25 miejsc w projekcie biorą je z getPhaseLimits i żadne nie składa tego
 * obiektu ręcznie. Dzięki temu zadeklarowane sloty są sprawdzane same z siebie,
 * bez zmiany sygnatury w 21 plikach, które wołają sprawdzTyp.
 *
 * Gdy `limity` nie jest obiektem (nieznana faza - getPhaseLimits oddaje wtedy
 * null), zostaje stara droga, która dla nieznanej fazy daje pustą listę
 * i komunikat "Nieznana faza typowania.".
 */
/**
 * Sloty odpowiadające grupom, które faktycznie sprawdzamy.
 *
 * DLACZEGO NIE PO PROSTU `slotyFazy(phase)`. Zestaw grup pochodzi z kluczy
 * `limity`, a te mogą opisywać format zadeklarowany w konfiguracji. Gdyby
 * unikalność brać z domyślnych slotów fazy, ich klucze nie pasowałyby do
 * sprawdzanych grup, nic by się nie zebrało i kontrola rozłączności
 * zniknęłaby po cichu - dokładnie ten rodzaj błędu, który przechodzi przez
 * testy, bo wszystko nadal "działa".
 *
 * Dlatego KAŻDA sprawdzana grupa dostaje tu swoją unikalność: zadeklarowaną,
 * gdy wywołujący podał sloty, a w przeciwnym razie domyślną dla fazy. Nigdy
 * brak. Dla sześciu dzisiejszych faz daje to jedną wspólną grupę albo jej
 * brak w Playoffs, czyli dokładnie dawne booleany.
 */
function slotyDoSprawdzenia(phase, grupy, sloty) {
  const podane = Array.isArray(sloty) ? sloty : [];

  return grupy.map((klucz) => {
    const slot = podane.find((s) => s.klucz === klucz);

    if (slot) return slot;

    return { klucz, unikalnosc: domyslnaUnikalnosc(phase) };
  });
}

/**
 * Komunikat o złamanej rozłączności albo null.
 *
 * Sloty o tej samej nazwie grupy muszą być wzajemnie rozłączne. Slot bez
 * nazwy nie podlega niczemu. Kilka grup obok siebie sprawdza się niezależnie,
 * więc jedna faza może mieć i część rozłączną, i część hierarchiczną.
 */
function bladUnikalnosci(sloty, wybory) {
  const grupy = new Map();

  for (const slot of sloty) {
    if (!slot.unikalnosc) continue;

    const lista = Array.isArray(wybory?.[slot.klucz]) ? wybory[slot.klucz] : [];
    const zebrane = grupy.get(slot.unikalnosc);

    if (zebrane) zebrane.push(...lista);
    else grupy.set(slot.unikalnosc, [...lista]);
  }

  for (const zebrane of grupy.values()) {
    if (new Set(zebrane).size !== zebrane.length) {
      // KOD, bo strona tlumaczy ten blad na piec jezykow. Dotad dokladala go
      // u siebie trasa double elim - jedyna, ktora rozlacznosc slotow
      // sprawdzala sama, obok sprawdzWynik.
      return {
        blad: "Drużyna nie może wystąpić w więcej niż jednej kategorii.",
        kod: "server.teamOneSlot",
      };
    }
  }

  return null;
}

function grupyDoSprawdzenia(phase, limity) {
  if (limity && typeof limity === "object") {
    const klucze = Object.keys(limity).filter((k) => k !== "slots");

    if (klucze.length) return klucze;
  }

  return grupyFazy(phase);
}

/**
 * Sprawdza typ gracza względem limitów fazy.
 *
 * @param {object} wybory klucz grupy -> tablica nazw drużyn
 * @param {Array} [sloty] zadeklarowane sloty - dla etykiet i opcjonalności.
 *   Pominięte = etykiety i opcjonalność ze stałych, czyli zachowanie sprzed
 *   wprowadzenia slotów.
 * @returns {{ok:true}|{ok:false, blad:string}}
 */
function sprawdzTyp(phase, limity, wybory, sloty) {
  const wszystkie = grupyDoSprawdzenia(phase, limity);

  if (!wszystkie.length) {
    return { ok: false, blad: "Nieznana faza typowania." };
  }

  // SLOTU POCHODNEGO SIE NIE TYPUJE, wiec nie wolno go tu WYMAGAC.
  //
  // Limity biora sie ze slotow (scalLimity), a wiec obejmuja takze sloty
  // pochodne. Bez tego odsiewu zadeklarowanie slotu pochodnego czynilo
  // cala faze NIEMOZLIWA DO WYSLANIA: walidacja zadala "wybierz dokladnie
  // 2" dla pola, ktorego nie ma w formularzu i ktorego z definicji nie
  // wypelnia gracz.
  //
  // Typ w slocie pochodnym nie niesie zadnej wlasnej informacji - wynika
  // z typow gracza w slotach zrodlowych. Przyjecie go byloby policzeniem
  // tego samego trafienia dwa razy.
  const pochodne = new Set(
    (Array.isArray(sloty) ? sloty : [])
      .filter(isDerivedSlot)
      .map((slot) => slot.klucz),
  );

  const grupy = wszystkie.filter((grupa) => !pochodne.has(grupa));

  for (const grupa of grupy) {
    const lista = Array.isArray(wybory?.[grupa]) ? wybory[grupa] : [];
    const limit = Number(limity[grupa] ?? 0);
    const etykieta = etykietaSlotu(grupa, sloty);

    if (czyOpcjonalna(phase, grupa, sloty)) {
      if (lista.length > limit) {
        return { ok: false, blad: `${etykieta}: maksymalnie ${limit}.` };
      }
    } else if (lista.length !== limit) {
      return { ok: false, blad: `${etykieta}: wybierz dokładnie ${limit}.` };
    }

    // Wewnątrz jednej grupy duplikat jest błędem zawsze - niezależnie
    // od tego, czy faza pozwala powtarzać drużyny między grupami.
    if (new Set(lista).size !== lista.length) {
      return { ok: false, blad: `${etykieta}: drużyny nie mogą się powtarzać.` };
    }
  }

  const bladGrup = bladUnikalnosci(
    slotyDoSprawdzenia(phase, grupy, sloty),
    wybory,
  );

  if (bladGrup) return { ok: false, blad: bladGrup.blad, kod: bladGrup.kod };

  return { ok: true };
}

/**
 * Sprawdza OFICJALNY WYNIK fazy wpisywany przez admina.
 *
 * Różni się od sprawdzTyp jedną rzeczą: limit jest maksimum, a nie liczbą
 * wymaganą. Admin wpisuje wynik etapami (najpierw znane 3-0, potem resztę),
 * więc częściowy wynik musi się zapisać - inaczej nie dałoby się prowadzić
 * turnieju na bieżąco.
 */
function sprawdzWynik(phase, limity, wybory, sloty) {
  const grupy = grupyDoSprawdzenia(phase, limity);

  if (!grupy.length) {
    return { ok: false, blad: "Nieznana faza typowania." };
  }

  for (const grupa of grupy) {
    const lista = Array.isArray(wybory?.[grupa]) ? wybory[grupa] : [];
    const limit = Number(limity[grupa] ?? 0);
    const etykieta = etykietaSlotu(grupa, sloty);

    if (lista.length > limit) {
      return { ok: false, blad: `${etykieta}: maksymalnie ${limit}.` };
    }

    if (new Set(lista).size !== lista.length) {
      return { ok: false, blad: `${etykieta}: drużyny nie mogą się powtarzać.` };
    }
  }

  const bladGrup = bladUnikalnosci(
    slotyDoSprawdzenia(phase, grupy, sloty),
    wybory,
  );

  if (bladGrup) return { ok: false, blad: bladGrup.blad, kod: bladGrup.kod };

  return { ok: true };
}

module.exports = {
  FAZY,
  FAZY_PO_KLUCZU,
  DOMYSLNE,
  getEventPickemConfig,
  getPhaseLimits,
  getPhaseSlots,
  setEventPickemConfig,
  deriveSlotResults,
  isDerivedSlot,
  pickableSlots,
  orderedSlotKeys,
  resolveSource,
  slotyFazy,
  stawkaSlotu,
  sprawdzTyp,
  sprawdzWynik,
};
