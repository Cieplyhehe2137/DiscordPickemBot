// Kraków 2027 jako konfiguracja - etap 5 planu (PLAN_DOUBLE_ELIM_BRACKET.md).
//
// CO PLAN OBIECYWAŁ, A CZEGO NIE DA SIĘ DOTRZYMAĆ
//
// Etap 5 brzmiał: "sam wiersz konfiguracji dla turnieju, ZERO ZMIAN W KODZIE",
// a tabelka w sekcji 1 nazywała sloty `ub_winner`, `ub_final_loser`
// i `lb_advancing`. Sprawdzone: na tych kluczach format nie działa, bo typy
// fazy siedzą w CZTERECH STAŁYCH KOLUMNACH (upper_final_a, lower_final_a,
// upper_final_b, lower_final_b), po jednej na klucz domyślny.
//
//   - gracz: sprawdzTyp pyta o grupę, której formularz nie przysyła, więc
//     każdy zapis leci błędem i fazy nie da się wytypować,
//   - administrator: savePhasePrediction iteruje po kolumnach, więc typ
//     wpisany za gracza wchodzi jako puste napisy i PRZEPADA BEZ BŁĘDU.
//
// Dlatego etap 5 przywraca niezmiennik z sekcji 3 planu ("konfiguracja nie
// może wprowadzić grupy, której dana faza nie zna") i wyraża Kraków 2027 na
// kluczach, które faza zna. Klucz jest nazwą MIEJSCA W BAZIE; nazwą dla
// człowieka jest `etykieta`, i to ona stoi na ekranie.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  slotyFazy,
  sprawdzTyp,
  sprawdzWynik,
  stawkaSlotu,
} = require("../utils/eventPickemConfig");

const MODUL_DRABINKI = "../web/src/lib/bracket.js";
const MODUL_SLOTOW = "../web/src/lib/phaseSlots.js";

// WIERSZ KONFIGURACJI DLA KRAKOWA 2027
//
// Dokładnie to, co trafia do event_pickem_phases.config dla fazy doubleelim.
// Trzy sloty zamiast czterech: czwarty nie jest wymieniony, więc go nie ma.
const KRAKOW_2027 = {
  slots: [
    {
      klucz: "upperFinalA",
      etykieta: "Zwycięzca Upper Bracket",
      limit: 1,
      punkty: 12,
      unikalnosc: "awans",
      wchodzi_do: "Półfinał",
    },
    {
      klucz: "lowerFinalA",
      etykieta: "Przegrany finału Upper Bracket",
      limit: 1,
      punkty: 8,
      unikalnosc: "awans",
      wchodzi_do: "Ćwierćfinał",
    },
    {
      klucz: "upperFinalB",
      etykieta: "Awansujące z Lower Bracket",
      limit: 4,
      punkty: 4,
      unikalnosc: "awans",
      wchodzi_do: "Ćwierćfinał",
    },
  ],
};

const SLOTY = slotyFazy("doubleelim", KRAKOW_2027);

const LIMITY = Object.fromEntries(SLOTY.map((s) => [s.klucz, s.limit]));

const TYP_POPRAWNY = {
  upperFinalA: ["Spirit"],
  lowerFinalA: ["G2"],
  upperFinalB: ["FURIA", "Astralis", "MOUZ", "Falcons"],
};

// FORMAT WCHODZI W CAŁOŚCI

test("deklaracja Krakowa 2027 jest przyjmowana", () => {
  assert.deepEqual(
    SLOTY.map((s) => s.klucz),
    ["upperFinalA", "lowerFinalA", "upperFinalB"],
    "deklaracja odpadla i wrocily sloty domyslne",
  );

  assert.deepEqual(
    SLOTY.map((s) => s.limit),
    [1, 1, 4],
  );

  assert.deepEqual(SLOTY.map((s) => s.etykieta), [
    "Zwycięzca Upper Bracket",
    "Przegrany finału Upper Bracket",
    "Awansujące z Lower Bracket",
  ]);

  assert.ok(
    SLOTY.every((s) => s.zadeklarowany),
    "sloty nie sa oznaczone jako pochodzace z deklaracji",
  );
});

test("czwarty slot domyslny ZNIKA, skoro deklaracja go nie wymienia", () => {
  // Bez tego formularz pokazywalby czwarte pole z limitem 2 (bo `?? 2`),
  // zadal dwoch druzyn do zapisu i jeszcze liczyl za nie punkty.
  assert.equal(LIMITY.lowerFinalB, undefined);
  assert.equal(SLOTY.length, 3);
});

test("TEN SAM format na kluczach z planu jest juz PRZYJMOWANY", () => {
  // Tabelka z sekcji 1 planu, co do znaku.
  //
  // DO ETAPU 2 TEN TEST GLOSIL COS ODWROTNEGO i mial racje: zadnej z tych
  // kolumn nie bylo w bazie, wiec typ nie mial gdzie usiasc i przepadalby
  // bez bledu. Migracja 0018 przeniosla typy tej fazy do kolumny `picks`
  // jako JSON pod kluczem slotu - powod odrzucania zniknal, wiec zniknelo
  // odrzucanie. Dla pozostalych pieciu faz, ktore nadal pisza do wypisanych
  // kolumn, pilnuje tego "FAZA NA KOLUMNACH nadal odrzuca nowy klucz".
  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "ub_winner", etykieta: "Zwycięzca UB", limit: 1 },
      { klucz: "ub_final_loser", etykieta: "Przegrany finału UB", limit: 1 },
      { klucz: "lb_advancing", etykieta: "Awans z LB", limit: 4 },
    ],
  });

  assert.deepEqual(
    sloty.map((s) => s.klucz),
    ["ub_winner", "ub_final_loser", "lb_advancing"],
    "format z planu nadal jest odrzucany",
  );

  assert.deepEqual(
    sloty.map((s) => s.etykieta),
    ["Zwycięzca UB", "Przegrany finału UB", "Awans z LB"],
    "etykiety z deklaracji nie przeszly",
  );

  assert.deepEqual(sloty.map((s) => s.limit), [1, 1, 4]);
});

// TYPOWANIE

test("typ zgodny z formatem przechodzi", () => {
  const wynik = sprawdzTyp("doubleelim", LIMITY, TYP_POPRAWNY, SLOTY);

  assert.equal(wynik.ok, true, wynik.blad);
});

test("zla liczba druzyn jest odrzucana NAZWA Z DEKLARACJI", () => {
  const wynik = sprawdzTyp(
    "doubleelim",
    LIMITY,
    { ...TYP_POPRAWNY, upperFinalA: ["Spirit", "G2"] },
    SLOTY,
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /Zwycięzca Upper Bracket/);
  assert.match(wynik.blad, /1/);
});

test("ta sama druzyna dwa razy jest odrzucana", () => {
  // Wszystkie trzy sloty sa w grupie "awans", wiec druzyna moze wejsc
  // tylko raz w calej fazie.
  const wynik = sprawdzTyp(
    "doubleelim",
    LIMITY,
    { ...TYP_POPRAWNY, lowerFinalA: ["Spirit"] },
    SLOTY,
  );

  assert.equal(wynik.ok, false);
  assert.match(wynik.blad, /więcej niż jednej kategorii/);
});

test("sciezka admina czyta ten sam format", () => {
  assert.equal(sprawdzWynik("doubleelim", LIMITY, TYP_POPRAWNY, SLOTY).ok, true);
});

// PUNKTY

test("stawki ida z deklaracji, nie z regulaminu", () => {
  assert.equal(stawkaSlotu(SLOTY, "upperFinalA", 99), 12);
  assert.equal(stawkaSlotu(SLOTY, "lowerFinalA", 99), 8);
  assert.equal(stawkaSlotu(SLOTY, "upperFinalB", 99), 4);
});

test("slot spoza deklaracji spada do stawki z regulaminu", () => {
  assert.equal(stawkaSlotu(SLOTY, "lowerFinalB", 99), 99);
});

// DRABINKA

test("drabinka rysuje dwie rundy w kolejnosci z deklaracji", async () => {
  const { zbudujDrabinke, KOLUMNY_DOUBLE_ELIM, maPozycjeWejscia } =
    await import(MODUL_DRABINKI);

  assert.equal(maPozycjeWejscia(SLOTY), true);

  const kolumny = zbudujDrabinke({
    sloty: SLOTY,
    results: {
      upper_final_a: ["Spirit"],
      lower_final_a: ["G2"],
      upper_final_b: ["FURIA", "Astralis", "MOUZ", "Falcons"],
    },
    prediction: {
      upper_final_a: ["Spirit"],
      lower_final_a: ["Vitality"],
      upper_final_b: ["FURIA", "Astralis", "MOUZ", "Falcons"],
    },
    kolumny: KOLUMNY_DOUBLE_ELIM,
  });

  assert.deepEqual(
    kolumny.map((k) => k.wchodzi_do),
    ["Półfinał", "Ćwierćfinał"],
    "kolumny poszly alfabetycznie zamiast za deklaracja",
  );

  assert.deepEqual(kolumny.map((k) => k.pozycje.length), [1, 2]);

  // Trafione: Spirit + cztery z Lower Bracket. Nietrafione: Vitality.
  assert.equal(kolumny[0].trafienia, 1);
  assert.equal(kolumny[1].trafienia, 4);

  // Stala tu jeszcze proba `p.zapisywalny` - slot bez wlasnej kolumny nie
  // mial gdzie trzymac typu. Migracja 0018 dala kolumne `picks` z typem pod
  // kluczem slotu, wiec miejsce ma kazdy slot i flaga zniknela.
  assert.ok(
    kolumny.every((k) => k.pozycje.every((p) => !("zapisywalny" in p))),
    "flaga zapisywalnosci wrocila, a nie ma juz slotu bez miejsca",
  );
});

// FORMULARZ: TA SAMA REGUŁA ROZŁĄCZNOŚCI, CO NA SERWERZE
//
// Formularz blokuje drużyny sam, bo musi to zrobić ZANIM gracz kliknie
// zapis. To druga implementacja reguły serwera i właśnie dlatego jest tu
// zestawiona z serwerową: gdyby się rozjechały, formularz przepuszczałby
// typ, który serwer odrzuca, albo blokował wybór, który serwer przyjmie.

test("blokada formularza zgadza sie z sprawdzTyp w KAZDYM ukladzie grup", async () => {
  const { zajetaWTejSamejGrupie } = await import(MODUL_SLOTOW);

  // Trzy uklady, bo blokada ma cztery rozne odpowiedzi i jeden uklad
  // sprawdza tylko jedna z nich. Pierwsza wersja tego testu miala wylacznie
  // uklad "wszystko w jednej grupie" - i przepuszczala zepsucie, ktore
  // grupe calkiem ignoruje, bo przy jednej grupie to nie robi roznicy.
  const uklady = [
    {
      nazwa: "jedna grupa",
      slots: [
        { klucz: "upperFinalA", limit: 1, unikalnosc: "awans" },
        { klucz: "lowerFinalA", limit: 1, unikalnosc: "awans" },
        { klucz: "upperFinalB", limit: 2, unikalnosc: "awans" },
      ],
    },
    {
      nazwa: "dwie rozlaczne grupy",
      slots: [
        { klucz: "upperFinalA", limit: 1, unikalnosc: "gora" },
        { klucz: "lowerFinalA", limit: 1, unikalnosc: "gora" },
        { klucz: "upperFinalB", limit: 1, unikalnosc: "dol" },
        { klucz: "lowerFinalB", limit: 1, unikalnosc: "dol" },
      ],
    },
    {
      nazwa: "grupa obok slotu bez grupy",
      slots: [
        { klucz: "upperFinalA", limit: 1, unikalnosc: "awans" },
        { klucz: "lowerFinalA", limit: 1, unikalnosc: "awans" },
        { klucz: "upperFinalB", limit: 1, unikalnosc: null },
      ],
    },
  ];

  const druzyny = ["Spirit", "G2", "FURIA", "Astralis", "MOUZ"];

  // Licznik na KAZDA galaz. Test, ktory nie dotknal jakiejs galezi, niczego
  // o niej nie mowi - a wyglada tak samo zielono.
  const galezie = {
    zajeta_w_tej_samej_grupie: 0,
    zajeta_w_innej_grupie: 0,
    juz_w_tym_slocie: 0,
    slot_bez_grupy: 0,
  };

  for (const uklad of uklady) {
    const sloty = slotyFazy("doubleelim", { slots: uklad.slots });
    const limity = Object.fromEntries(sloty.map((s) => [s.klucz, s.limit]));

    // Kilka stanow formularza, zeby pytanie padalo takze o druzyne, ktora
    // gracz ma juz w TYM slocie.
    const stany = [
      Object.fromEntries(sloty.map((s) => [s.klucz, []])),
      Object.fromEntries(
        sloty.map((s, nr) => [s.klucz, nr === 0 ? ["Spirit"] : []]),
      ),
      Object.fromEntries(
        sloty.map((s, nr) => [s.klucz, nr < 2 ? [druzyny[nr]] : []]),
      ),
    ];

    for (const wybory of stany) {
      for (const slot of sloty) {
        for (const team of druzyny) {
          const front = zajetaWTejSamejGrupie(sloty, wybory, slot, team);

          // Policz galaz, w ktora ten przypadek trafia.
          if ((wybory[slot.klucz] || []).includes(team)) {
            galezie.juz_w_tym_slocie++;
          } else if (!slot.unikalnosc) {
            galezie.slot_bez_grupy++;
          } else if (
            sloty.some(
              (inny) =>
                inny.klucz !== slot.klucz &&
                inny.unikalnosc === slot.unikalnosc &&
                (wybory[inny.klucz] || []).includes(team),
            )
          ) {
            galezie.zajeta_w_tej_samej_grupie++;
          } else if (
            sloty.some(
              (inny) =>
                inny.klucz !== slot.klucz &&
                inny.unikalnosc !== slot.unikalnosc &&
                (wybory[inny.klucz] || []).includes(team),
            )
          ) {
            galezie.zajeta_w_innej_grupie++;
          }

          // CO POWIEDZIALBY SERWER. Budujemy komplet tak, zeby jedynym
          // mozliwym powodem odmowy byla rozlacznosc: slot pod probe ma
          // dokladnie tyle druzyn, ile limit, a dopelniacze sa unikalne
          // w calej probie.
          const proba = {};

          for (const s of sloty) proba[s.klucz] = [...(wybory[s.klucz] || [])];

          proba[slot.klucz] = [
            ...new Set([...proba[slot.klucz], team]),
          ].slice(-slot.limit);

          const zapas = [];

          for (let n = 1; n <= 40; n++) zapas.push(`Zapas${n}`);

          for (const s of sloty) {
            while (proba[s.klucz].length < s.limit) {
              proba[s.klucz].push(zapas.pop());
            }
          }

          const wynik = sprawdzTyp("doubleelim", limity, proba, sloty);

          const serwerOdrzuca =
            !wynik.ok && /więcej niż jednej kategorii/.test(wynik.blad);

          assert.equal(
            front,
            serwerOdrzuca,
            `${uklad.nazwa}: rozjazd na ${slot.klucz} / ${team} - formularz ` +
              `${front ? "blokuje" : "przepuszcza"}, serwer ` +
              `${serwerOdrzuca ? "odrzuca" : "przyjmuje"}`,
          );
        }
      }
    }
  }

  for (const [nazwa, ile] of Object.entries(galezie)) {
    assert.ok(ile > 0, `galaz "${nazwa}" nie byla sprawdzona ani razu`);
  }
});

test("druzyna juz wybrana W TYM slocie nie jest blokowana", async () => {
  // Inaczej nie dalo by sie jej odkliknac.
  const { zajetaWTejSamejGrupie } = await import(MODUL_SLOTOW);

  assert.equal(
    zajetaWTejSamejGrupie(SLOTY, { upperFinalA: ["Spirit"] }, SLOTY[0], "Spirit"),
    false,
    "slot blokuje wlasny wybor",
  );
});

test("rozne grupy NIE blokuja sie nawzajem", async () => {
  const { zajetaWTejSamejGrupie } = await import(MODUL_SLOTOW);

  const sloty = slotyFazy("doubleelim", {
    slots: [
      { klucz: "upperFinalA", limit: 1, unikalnosc: "gora" },
      { klucz: "upperFinalB", limit: 1, unikalnosc: "dol" },
    ],
  });

  assert.equal(
    zajetaWTejSamejGrupie(sloty, { upperFinalA: ["Spirit"] }, sloty[1], "Spirit"),
    false,
    "slot z innej grupy zostal zablokowany",
  );
});

test("komplet slotu: opcjonalny moze byc pusty, zwykly nie", async () => {
  const { slotGotowy } = await import(MODUL_SLOTOW);

  assert.equal(slotGotowy(SLOTY[0], { upperFinalA: [] }), false);
  assert.equal(slotGotowy(SLOTY[0], { upperFinalA: ["Spirit"] }), true);
  assert.equal(slotGotowy(SLOTY[2], { upperFinalB: ["A", "B"] }), false);

  const opcjonalny = { klucz: "x", limit: 2, opcjonalny: true };

  assert.equal(slotGotowy(opcjonalny, { x: [] }), true);
  assert.equal(slotGotowy(opcjonalny, { x: ["A"] }), false);
  assert.equal(slotGotowy(opcjonalny, { x: ["A", "B"] }), true);
});

// PUNKTACJA NIE ZALEŻY OD POZYCJI WEJŚCIA

test("wynik punktowy jest identyczny z wchodzi_do i bez niego", () => {
  const bez = slotyFazy("doubleelim", {
    slots: KRAKOW_2027.slots.map(({ wchodzi_do, ...reszta }) => reszta),
  });

  for (const klucz of ["upperFinalA", "lowerFinalA", "upperFinalB"]) {
    assert.equal(stawkaSlotu(SLOTY, klucz, 99), stawkaSlotu(bez, klucz, 99));
  }

  assert.equal(
    sprawdzTyp("doubleelim", LIMITY, TYP_POPRAWNY, bez).ok,
    sprawdzTyp("doubleelim", LIMITY, TYP_POPRAWNY, SLOTY).ok,
  );
});

// PODPIĘCIE: CZY FORMAT W OGÓLE DOCHODZI NA EKRAN
//
// Testy na tekście źródła, jak reszta testów komponentów w tym projekcie.
// Każde z tych zepsuć przeszło pierwszą wersję testów etapu 5 i żadne nie
// rzuca błędu - format po prostu nie dociera i ekran wygląda jak dawniej.

function zrodlo(...czesci) {
  const fs = require("node:fs");
  const path = require("node:path");

  return fs
    .readFileSync(path.join(__dirname, "..", ...czesci), "utf8")
    .replace(/\r\n/g, "\n");
}

test("trasa formularza ODDAJE sloty tej fazy", () => {
  const kod = zrodlo("server", "lib", "phaseForms.js");

  assert.match(
    kod,
    /await getPhaseSlots\(pool, event\.guild_id, event\.id, phase\)/,
    "trasa nie pobiera slotow tej fazy",
  );

  assert.match(kod, /^\s*sloty:$/m, "sloty nie wchodza do odpowiedzi");
});

test("formularz rysuje sie ZE SLOTOW, a nie z czterech pol w kodzie", () => {
  const kod = zrodlo("web", "src", "pages", "DoubleElimPickemPage.jsx");

  assert.match(
    kod,
    /const podane = Array\.isArray\(data\?\.sloty\) \? data\.sloty : \[\];/,
    "formularz nie czyta slotow z odpowiedzi",
  );

  // Lista nazywa sie `doTypowania`, bo sloty POCHODNE sa z niej wyciete -
  // ich wartosc wynika z typow gracza w slotach zrodlowych. Nadal idzie ze
  // slotow z odpowiedzi, i o to tu chodzi.
  assert.match(
    kod,
    /\{doTypowania\.map\(\(slot\) => \(/,
    "pola nie ida ze slotow",
  );

  assert.match(
    kod,
    /const doTypowania = useMemo\(\(\) => pickableSlots\(sloty\), \[sloty\]\);/,
    "lista pol nie bierze sie ze slotow z odpowiedzi",
  );

  assert.match(
    kod,
    /title=\{slot\.etykieta \|\| slot\.klucz\}/,
    "tytul pola nie idzie z etykiety slotu",
  );

  assert.match(
    kod,
    /limit=\{Number\(slot\.limit\)\}/,
    "limit pola nie idzie ze slotu",
  );

  // Cztery stany wpisane w kod maja zniknac - inaczej format o trzech
  // slotach dalej mialby czwarte pole.
  for (const stary of [
    "setUpperFinalA",
    "setLowerFinalA",
    "setUpperFinalB",
    "setLowerFinalB",
  ]) {
    assert.equal(kod.includes(stary), false, `zostal stan ${stary}`);
  }
});

test("formularz wysyla typ po kluczu slotu I cztery stare pola", () => {
  // DAWNIEJ PISAL TYLKO DO KOLUMN, bo trasa czytala cztery stale nazwy
  // i typ slotu bez kolumny by przepadl.
  //
  // Od migracji 0018 trasa przyjmuje `wybory` po kluczu slotu - i tylko to
  // uniesie slot bez wlasnej kolumny. Cztery stare pola ida DALEJ, bo
  // strona wdraza sie przed API (Cloudflare Pages z main, API recznie):
  // przez chwile nowa strona rozmawia ze starym API, ktore zna tylko je.
  const kod = zrodlo("web", "src", "pages", "DoubleElimPickemPage.jsx");

  assert.match(
    kod,
    /saveDoubleElimPickem\(slug, \{ \.\.\.prediction, wybory: doZapisu \}\)/,
    "zadanie nie niesie obu ksztaltow naraz",
  );

  assert.match(
    kod,
    /for \(const \[klucz, kolumna\] of Object\.entries\(KOLUMNY_DOUBLE_ELIM\)\)/,
    "cztery stare pola przestaly byc wysylane - stare API nie zapisze typu",
  );
});

test("przycisk zapisu pilnuje kompletu, bo miejsca pilnowac juz nie trzeba", () => {
  const kod = zrodlo("web", "src", "pages", "DoubleElimPickemPage.jsx");

  // Blokada na slot bez kolumny zniknela razem z samym problemem.
  assert.equal(
    /brakMiejscaNaTyp/.test(kod),
    false,
    "wrocila blokada na slot bez kolumny, a kazdy slot ma juz miejsce",
  );

  // Komplet liczony po polach, KTORE GRACZ WIDZI. Gdyby liczyl wszystkie
  // sloty, zadeklarowanie slotu pochodnego blokowaloby przycisk na zawsze.
  assert.match(
    kod,
    /!doTypowania\.every\(\(slot\) => slotGotowy\(slot, wybory\)\) \|\|/,
    "zapis nie sprawdza, czy kazde pole do wpisania ma komplet",
  );
});

test("blokada w formularzu idzie ze WSPOLNEJ reguly", () => {
  // Gdyby regula wrocila do komponentu, nie dalo by sie jej zestawic
  // z serwerowa - a to zestawienie jest jedyna ochrona przed rozjazdem.
  const kod = zrodlo("web", "src", "pages", "DoubleElimPickemPage.jsx");

  assert.match(kod, /from "\.\.\/lib\/phaseSlots\.js"/);
  assert.match(kod, /isBlocked=\{blokadaSlotu\(sloty, wybory, slot\)\}/);
});

test("wiersz formatu ustepuje nazwie z deklaracji", () => {
  const kod = zrodlo("web", "src", "components", "PhaseFormat.jsx");

  assert.match(
    kod,
    /if \(etykiety\.has\(grupa\)\) return/,
    "nazwa z deklaracji nie wygrywa z tablica",
  );

  assert.match(
    kod,
    /\.filter\(\(s\) => s\.zadeklarowany && s\.etykieta\)/,
    "wiersz bierze nazwy takze ze slotow domyslnych",
  );

  // Kolejnosc tez ma isc z deklaracji - format moze ustawic sloty inaczej
  // niz tablica GRUPY.
  assert.match(kod, /const grupy = podane \? podane\.map\(\(s\) => s\.klucz\) : GRUPY\[faza\];/);
});

test("strony faz PODAJA sloty wierszowi formatu", () => {
  for (const strona of [
    "DoubleElimPickemPage.jsx",
    "PlayinPickemPage.jsx",
    "PlayoffsPickemPage.jsx",
  ]) {
    const kod = zrodlo("web", "src", "pages", strona);

    // Jedna linia albo zawinieta przez prettiera - bez roznicy. Pilnujemy
    // tego, ZE wiersz formatu dostaje sloty, nie tego, jak jest zlamany.
    assert.match(
      kod,
      /<PhaseFormat\s+faza="\w+"\s+limity=\{data\?\.limity\}\s+sloty=\{data\?\.sloty\}\s*\/>/,
      `${strona} nie podaje slotow`,
    );
  }
});

test("slot domyslny NIE udaje zadeklarowanego", () => {
  // Inaczej wiersz formatu pisalby "Upper Final A: 2" takze tam, gdzie dzis
  // stoi przetlumaczone "2 druzyny awansujace".
  for (const faza of ["stage1", "playoffs", "doubleelim"]) {
    assert.ok(
      slotyFazy(faza).every((s) => s.zadeklarowany === false),
      `faza ${faza}: sloty domyslne oznaczone jako zadeklarowane`,
    );
  }
});
