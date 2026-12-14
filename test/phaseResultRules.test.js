// Ktore druzyny wolno kliknac w ktorej kategorii wyniku fazy.
//
// ZGLOSZONE Z PANELU: po wpisaniu czterech polfinalistow PGL Major Singapore
// nie dalo sie zaznaczyc ANI JEDNEGO finalisty. Wszyscy kandydaci byli
// wyszarzeni, a podpowiedz kazala "odznaczyc ich wyzej" - czyli zrobic
// dokladnie to, co serwer odrzuca ("finalista musi byc polfinalista").
//
// Panel mial jedna blokade na wszystkie fazy: druzyna zajeta w innej
// kategorii tego etapu jest nieklikalna. W Swissie to prawda (serwer
// odrzuca caly zapis), ale w playoffach zaleznosc jest ODWROTNA - finalisci
// pochodza z polfinalistow, zwyciezca z finalistow. Jedna regula na dwie
// przeciwne sytuacje.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../web/src/lib/phaseResultRules.js";

const { sprawdzWynik, DOMYSLNE } = require("../utils/eventPickemConfig");

const CZTERY = ["FURIA", "G2", "Natus Vincere", "1win"];

const GRUPY = {
  stage1: ["x3_0", "x0_3", "advancing"],
  playin: ["teams"],
  playoffs: ["semifinalists", "finalists", "winner", "third"],
  doubleelim: ["upperFinalA", "lowerFinalA", "upperFinalB", "lowerFinalB"],
};

/* ============================================================
   ZGODNOSC Z SERWEREM
   ============================================================ */

test("tabela unikalnosci zgadza sie z tym, co NAPRAWDE robi serwer", async () => {
  // Nie porownanie dwoch kopii tekstu, tylko zachowania: dla kazdej fazy
  // wkladamy te sama druzyne do dwoch kategorii i pytamy walidacje serwera,
  // czy to przejdzie. Kopia w froncie ma mowic to samo.
  const { UNIKALNE_MIEDZY_GRUPAMI } = await import(MODUL);

  for (const [faza, grupy] of Object.entries(GRUPY)) {
    if (grupy.length < 2) continue;

    const wybory = {};

    // Ta sama druzyna w dwoch pierwszych grupach, reszta pusta.
    wybory[grupy[0]] = ["FURIA"];
    wybory[grupy[1]] = ["FURIA"];

    const wynik = sprawdzWynik(faza, DOMYSLNE[faza], wybory);

    assert.equal(
      UNIKALNE_MIEDZY_GRUPAMI[faza],
      !wynik.ok,
      `faza ${faza}: front i serwer inaczej patrza na te sama druzyne w dwoch kategoriach`,
    );
  }
});

test("playoffy jako JEDYNE pozwalaja na te sama druzyne w dwoch kategoriach", async () => {
  const { UNIKALNE_MIEDZY_GRUPAMI } = await import(MODUL);

  const luzne = Object.entries(UNIKALNE_MIEDZY_GRUPAMI)
    .filter(([, unikalne]) => !unikalne)
    .map(([faza]) => faza);

  assert.deepEqual(luzne, ["playoffs"]);
});

/* ============================================================
   SWISS: KATEGORIE SA ROZLACZNE
   ============================================================ */

test("druzyna 3-0 jest nieklikalna w 0-3", async () => {
  const { powodBlokady } = await import(MODUL);

  const wartosci = { x3_0: ["FURIA"], x0_3: [], advancing: [] };

  assert.equal(
    powodBlokady({
      faza: "stage1",
      grupa: "x0_3",
      nazwa: "FURIA",
      wartosci,
      grupy: GRUPY.stage1,
    }),
    "zajeta",
  );

  assert.equal(
    powodBlokady({
      faza: "stage1",
      grupa: "x0_3",
      nazwa: "G2",
      wartosci,
      grupy: GRUPY.stage1,
    }),
    null,
  );
});

/* ============================================================
   PLAYOFFY: KATEGORIE SA ZAGNIEZDZONE
   ============================================================ */

test("po wpisaniu czterech polfinalistow DA SIE zaznaczyc finalistow", async () => {
  // Doslownie sytuacja ze zgloszenia.
  const { powodBlokady } = await import(MODUL);

  const wartosci = {
    semifinalists: CZTERY,
    finalists: [],
    winner: [],
    third: [],
  };

  const klikalni = CZTERY.filter(
    (nazwa) =>
      powodBlokady({
        faza: "playoffs",
        grupa: "finalists",
        nazwa,
        wartosci,
        grupy: GRUPY.playoffs,
      }) === null,
  );

  assert.deepEqual(
    klikalni,
    CZTERY,
    "kazdy polfinalista musi dac sie zaznaczyc jako finalista",
  );
});

test("finalista SPOZA polfinalistow jest nieklikalny", async () => {
  // Serwer odrzuca taki zapis ("Finalists must be semifinalists"), wiec
  // panel ma nie pozwolic go zlozyc.
  const { powodBlokady } = await import(MODUL);

  assert.equal(
    powodBlokady({
      faza: "playoffs",
      grupa: "finalists",
      nazwa: "Vitality",
      wartosci: { semifinalists: CZTERY, finalists: [] },
      grupy: GRUPY.playoffs,
    }),
    "najpierwWyzej",
  );
});

test("zwyciezca bierze sie z finalistow, nie z polfinalistow", async () => {
  const { powodBlokady } = await import(MODUL);

  const wartosci = {
    semifinalists: CZTERY,
    finalists: ["FURIA", "G2"],
    winner: [],
    third: [],
  };

  const pytaj = (nazwa) =>
    powodBlokady({
      faza: "playoffs",
      grupa: "winner",
      nazwa,
      wartosci,
      grupy: GRUPY.playoffs,
    });

  assert.equal(pytaj("FURIA"), null);
  assert.equal(pytaj("Natus Vincere"), "najpierwWyzej");
});

test("trzecie miejsce to polfinalista, ale NIE zwyciezca", async () => {
  const { powodBlokady } = await import(MODUL);

  const wartosci = {
    semifinalists: CZTERY,
    finalists: ["FURIA", "G2"],
    winner: ["FURIA"],
    third: [],
  };

  const pytaj = (nazwa) =>
    powodBlokady({
      faza: "playoffs",
      grupa: "third",
      nazwa,
      wartosci,
      grupy: GRUPY.playoffs,
    });

  assert.equal(pytaj("Natus Vincere"), null, "przegrany polfinalista");
  assert.equal(pytaj("G2"), null, "przegrany finalista tez moze byc trzeci");
  assert.equal(pytaj("FURIA"), "toZwyciezca");
  assert.equal(pytaj("Vitality"), "najpierwWyzej", "spoza polfinalistow");
});

test("juz zaznaczonej druzyny nigdy nie blokujemy", async () => {
  // Blokada na zaznaczonej druzynie odbiera jedyny sposob poprawienia
  // pomylki: trzeba byloby wyczyscic caly formularz.
  const { powodBlokady } = await import(MODUL);

  const wartosci = {
    semifinalists: CZTERY,
    finalists: ["FURIA", "G2"],
    winner: ["FURIA"],
    third: ["FURIA"],
  };

  for (const grupa of GRUPY.playoffs) {
    for (const nazwa of wartosci[grupa]) {
      assert.equal(
        powodBlokady({
          faza: "playoffs",
          grupa,
          nazwa,
          wartosci,
          grupy: GRUPY.playoffs,
        }),
        null,
        `${grupa}/${nazwa} musi dac sie odznaczyc`,
      );
    }
  }
});

/* ============================================================
   ODZNACZANIE CIAGNIE ZA SOBA KATEGORIE ZALEZNE
   ============================================================ */

test("odznaczony polfinalista znika tez z finalistow i ze zwyciezcy", async () => {
  const { poOdznaczeniu } = await import(MODUL);

  const nowe = poOdznaczeniu({
    faza: "playoffs",
    grupa: "semifinalists",
    nazwa: "FURIA",
    wartosci: {
      semifinalists: CZTERY,
      finalists: ["FURIA", "G2"],
      winner: ["FURIA"],
      third: ["FURIA"],
    },
  });

  assert.deepEqual(nowe.semifinalists, ["G2", "Natus Vincere", "1win"]);
  assert.deepEqual(nowe.finalists, ["G2"]);
  assert.deepEqual(nowe.winner, [], "zwyciezca wisi na finalistach");
  assert.deepEqual(nowe.third, [], "trzecie miejsce wisi na polfinalistach");
});

test("stan po odznaczeniu przechodzi walidacje serwera", async () => {
  // Sedno kaskady: formularz nigdy nie ma stanu, ktorego zapis odrzuci.
  const { poOdznaczeniu } = await import(MODUL);

  const nowe = poOdznaczeniu({
    faza: "playoffs",
    grupa: "finalists",
    nazwa: "G2",
    wartosci: {
      semifinalists: CZTERY,
      finalists: ["FURIA", "G2"],
      winner: ["G2"],
      third: [],
    },
  });

  assert.deepEqual(nowe.winner, []);

  const wynik = sprawdzWynik("playoffs", DOMYSLNE.playoffs, nowe);

  assert.equal(wynik.ok, true, wynik.blad);
});

test("w Swissie odznaczenie rusza TYLKO swoja kategorie", async () => {
  const { poOdznaczeniu } = await import(MODUL);

  const nowe = poOdznaczeniu({
    faza: "stage1",
    grupa: "x3_0",
    nazwa: "FURIA",
    wartosci: {
      x3_0: ["FURIA", "G2"],
      x0_3: ["Vitality", "Spirit"],
      advancing: ["FURIA", "G2", "1win"],
    },
  });

  assert.deepEqual(nowe.x3_0, ["G2"]);
  assert.deepEqual(nowe.x0_3, ["Vitality", "Spirit"]);
  assert.deepEqual(
    nowe.advancing,
    ["FURIA", "G2", "1win"],
    "Swiss nie ma kategorii zaleznych - nic poza ta jedna nie moze sie ruszyc",
  );
});

/* ============================================================
   PANEL UZYWA TYCH REGUL
   ============================================================ */

test("panel nie ma juz wlasnej blokady na wszystkie fazy", async () => {
  const fs = require("node:fs");
  const path = require("node:path");

  const kod = fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "web",
      "src",
      "components",
      "admin",
      "PhaseResultsAdmin.jsx",
    ),
    "utf8",
  );

  assert.match(kod, /from "\.\.\/\.\.\/lib\/phaseResultRules\.js"/);

  assert.doesNotMatch(
    kod,
    /function zajeteGdzieIndziej/,
    "wrocila jedna blokada dla wszystkich faz",
  );
});

/* ============================================================
   ZAPISANE NAZWY SPOZA ROSTERU
   ============================================================ */

// ZGLOSZONE Z PANELU: Swiss Stage 1 pokazywal "Druzyny 3-0  2/2", a zaznaczony
// byl JEDEN kafelek. Zmierzone na produkcji: zapisane sa tam "Ninjas in
// Pyjamas, FlyQuest", a FlyQuest nie ma juz w rosterze turnieju - wiec nie
// rysuje sie dla niego zaden kafelek. Nazwa liczyla sie do limitu, ale nie
// dalo sie jej odznaczyc, wiec kategoria zostawala pelna na zawsze.
//
// CZYM TO MOZE SIE ZEPSUC, a czego nie widac na ekranie:
//
//   porownanie po identyfikatorze zamiast po nazwie -> wynik fazy trzyma
//       SAME NAZWY, wiec kazda zapisana nazwa wyszlaby "spoza rosteru",
//   kafelek spoza rosteru rysowany jako nieklikalny -> znowu nie da sie
//       tego odznaczyc, czyli dokladnie ten sam blad,
//   nazwy spoza rosteru odsiane z `wybrane` -> licznik przestaje zgadzac
//       sie z tym, co naprawde jest zapisane w bazie.

test("nazwa bez druzyny w rosterze jest wykryta", async () => {
  const { nazwySpozaRosteru } = await import(MODUL);

  assert.deepEqual(
    nazwySpozaRosteru({
      wybrane: ["Ninjas in Pyjamas", "FlyQuest"],
      teams: [{ id: 1, name: "Ninjas in Pyjamas" }],
    }),
    ["FlyQuest"],
    "to jest przypadek zgloszony z panelu PGL Major Singapore",
  );
});

test("pusty roster znaczy, ze spoza rosteru jest KAZDA nazwa", async () => {
  const { nazwySpozaRosteru } = await import(MODUL);

  // Trzy turnieje na produkcji maja roster pusty - ponowny import czysci go
  // kaskada. Wtedy panel nie rysuje ani jednego kafelka, a wynik fazy ma
  // komplet nazw, ktorych bez tego nie da sie ruszyc.
  assert.deepEqual(
    nazwySpozaRosteru({ wybrane: ["FURIA", "Spirit"], teams: [] }),
    ["FURIA", "Spirit"],
  );
});

test("komplet w rosterze nie zglasza niczego", async () => {
  const { nazwySpozaRosteru } = await import(MODUL);

  assert.deepEqual(
    nazwySpozaRosteru({
      wybrane: ["G2", "FURIA"],
      teams: [{ name: "FURIA" }, { name: "G2" }, { name: "1win" }],
    }),
    [],
    "kolejnosc w rosterze nie ma znaczenia",
  );
});

test("porownuje po NAZWIE, bo tylko nazwy sa zapisane", async () => {
  const { nazwySpozaRosteru } = await import(MODUL);

  // swiss_results trzyma liste nazw, nie identyfikatorow. Druzyna z tego
  // samego turnieju, ale innym `id`, nadal jest w rosterze.
  assert.deepEqual(
    nazwySpozaRosteru({
      wybrane: ["MOUZ"],
      teams: [{ id: 999, name: "MOUZ" }],
    }),
    [],
  );
});

test("brak danych nie wywraca sie na undefined", async () => {
  const { nazwySpozaRosteru } = await import(MODUL);

  assert.deepEqual(nazwySpozaRosteru(), []);
  assert.deepEqual(nazwySpozaRosteru({}), []);
  assert.deepEqual(nazwySpozaRosteru({ wybrane: ["X"] }), ["X"]);
  assert.deepEqual(nazwySpozaRosteru({ teams: [{ name: "X" }] }), []);

  // Dziurawy roster (null zamiast wiersza) zdarza sie przy niepelnym imporcie.
  assert.deepEqual(
    nazwySpozaRosteru({ wybrane: ["X"], teams: [null, { name: "X" }] }),
    [],
  );
});

test("panel rysuje te nazwy jako KLIKALNE kafelki", () => {
  const fs = require("node:fs");
  const path = require("node:path");

  const kod = fs
    .readFileSync(
      path.join(
        __dirname,
        "..",
        "web",
        "src",
        "components",
        "admin",
        "PhaseResultsAdmin.jsx",
      ),
      "utf8",
    )
    .replace(/\r\n/g, "\n");

  assert.match(kod, /nazwySpozaRosteru\(\{ wybrane, teams \}\)/);

  // Kafelek MUSI wolac przelacz - bez tego nadal nie da sie tej nazwy zdjac.
  assert.match(
    kod,
    /pozaRosterem\.map\([\s\S]{0,600}?onClick=\{\(\) => przelacz\(/,
    "kafelek spoza rosteru nie odznacza nazwy",
  );

  // I NIE moze byc wyszarzony: to jedyna droga do poprawienia zapisu.
  assert.doesNotMatch(
    kod,
    /pozaRosterem\.map\([\s\S]{0,600}?disabled/,
    "kafelek spoza rosteru jest nieklikalny, czyli blad wraca",
  );
});
