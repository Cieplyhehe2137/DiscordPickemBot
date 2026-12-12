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
