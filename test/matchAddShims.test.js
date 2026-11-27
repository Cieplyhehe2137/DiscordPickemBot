// Podkladki przeplywu "Dodaj mecz" - czy kazda wola SWOJA funkcje.
//
// handlers/matches/matchAdd*.js to szesc plikow po trzy linie: wyciagaja
// jedna funkcje z matchAddFlow.js i wystawiaja ja jako handler. Powstaja
// przez skopiowanie poprzedniego - i dokladnie tak powstal blad, ktory ten
// plik ma zamykac.
//
// CO BYLO ZLE (znalezione 2026-11-27 przy przegladzie martwego kodu):
// matchAddCancel.js byl kopia matchAddTeamBSelect.js RAZEM z importem
// i naglowkiem, wiec przycisk "Anuluj" wolal onTeamBSelect, czyli funkcje
// DODAJACA mecz. onTeamBSelect czyta `interaction.values[0]`, a przycisk
// nie ma `values`, wiec klikniecie konczylo sie TypeError i komunikatem
// "Wystapil blad podczas obslugi interakcji". Ten sam customId nosi tez
// przycisk "Zakoncz" po dodaniu meczu. Funkcja onCancel byla przez to
// martwa: istniala, byla poprawna i nie dalo sie jej uruchomic.
//
// Nic tego nie zglaszalo: plik sie parsuje, handler sie rejestruje, mapa
// wskazuje istniejacy plik, a eksport jest funkcja. Rozjazd jest tylko
// w ZNACZENIU nazwy, wiec widzi go dopiero ktos, kto klika.
//
// Test czyta zrodla, a nie wola modulow: matchAddFlow.js ciagnie discord.js
// i warstwe bazy, a ten plik ma sprawdzac nazwy, nie startowac bota.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");
const KATALOG = path.join(KORZEN, "handlers", "matches");

function czytaj(wzgledna) {
  return fs.readFileSync(path.join(KORZEN, wzgledna), "utf8");
}

/** Nazwa funkcji, ktorej podkladka MA uzywac, wyprowadzona z nazwy pliku. */
function oczekiwanaNazwa(plik) {
  const reszta = plik.replace(/^matchAdd/, "").replace(/\.js$/, "");

  return "on" + reszta;
}

/** Podkladka: `const { X } = require("./matchAddFlow"); module.exports = X;` */
function podkladki() {
  const wynik = [];

  for (const nazwa of fs.readdirSync(KATALOG)) {
    if (!/^matchAdd.+\.js$/.test(nazwa)) continue;
    if (nazwa === "matchAddFlow.js") continue;

    const tresc = czytaj(path.posix.join("handlers", "matches", nazwa));

    const m = /const\s*\{\s*([A-Za-z_$][\w$]*)\s*\}\s*=\s*require\(\s*["']\.\/matchAddFlow["']\s*\)/.exec(
      tresc,
    );

    if (!m) continue;

    const eksport = /module\.exports\s*=\s*([A-Za-z_$][\w$]*)\s*;/.exec(tresc);

    wynik.push({
      plik: nazwa,
      importuje: m[1],
      eksportuje: eksport ? eksport[1] : null,
    });
  }

  return wynik;
}

/** Cialo funkcji z matchAddFlow.js, po nazwie. */
function cialoFunkcji(nazwa) {
  const zrodlo = czytaj("handlers/matches/matchAddFlow.js");

  const naglowek = new RegExp(
    "(?:async\\s+)?function\\s+" + nazwa + "\\s*\\(",
  );

  const m = naglowek.exec(zrodlo);

  if (!m) return null;

  const start = zrodlo.indexOf("{", m.index);

  let glebokosc = 0;

  for (let i = start; i < zrodlo.length; i += 1) {
    if (zrodlo[i] === "{") glebokosc += 1;
    else if (zrodlo[i] === "}") {
      glebokosc -= 1;

      if (glebokosc === 0) return zrodlo.slice(start, i + 1);
    }
  }

  return null;
}

/* ===============================
   NAZWY
   =============================== */

test("kazda podkladka bierze funkcje o swojej nazwie", () => {
  const lista = podkladki();

  assert.ok(lista.length >= 6, `znalazlem tylko ${lista.length} podkladek`);

  for (const p of lista) {
    assert.equal(
      p.importuje,
      oczekiwanaNazwa(p.plik),
      `${p.plik} wyciaga ${p.importuje}, a powinno ${oczekiwanaNazwa(p.plik)}`,
    );

    assert.equal(
      p.eksportuje,
      p.importuje,
      `${p.plik} importuje ${p.importuje}, a wystawia ${p.eksportuje}`,
    );
  }
});

test("zadne dwie podkladki nie wystawiaja tej samej funkcji", () => {
  // To jest odcisk tego bledu: cancel i teamBSelect wystawialy onTeamBSelect.
  const lista = podkladki();

  const widziane = new Map();

  for (const p of lista) {
    const poprzednia = widziane.get(p.importuje);

    assert.equal(
      poprzednia,
      undefined,
      `${p.plik} i ${poprzednia} wystawiaja te sama funkcje ${p.importuje}`,
    );

    widziane.set(p.importuje, p.plik);
  }
});

test("kazda wyciagana funkcja naprawde istnieje i jest eksportowana", () => {
  const zrodlo = czytaj("handlers/matches/matchAddFlow.js");

  const eksport = zrodlo.slice(
    zrodlo.indexOf("module.exports = {"),
  );

  for (const p of podkladki()) {
    assert.ok(
      cialoFunkcji(p.importuje),
      `matchAddFlow.js nie ma funkcji ${p.importuje}`,
    );

    assert.ok(
      new RegExp(`\\b${p.importuje}\\b`).test(eksport),
      `matchAddFlow.js nie eksportuje ${p.importuje}`,
    );
  }
});

/* ===============================
   PRZYCISK KONTRA SELECT
   =============================== */

test("handler spod PRZYCISKU nie czyta interaction.values", () => {
  // Sedno sprawy. Przycisk nie ma `values`, wiec funkcja czytajaca
  // `interaction.values` pod przyciskiem wywala sie na pierwszym uzyciu.
  // matchAddFlow.js sam to opisuje w komentarzu nad buildAfterAddRow -
  // i mimo tego komentarza blad zostal popelniony.
  const buttonMap = czytaj("maps/buttonMap.js");

  const zPrzycisku = new Set();

  for (const m of buttonMap.matchAll(/["']?([\w:]+)["']?\s*:\s*["'](matchAdd\w+)["']/g)) {
    zPrzycisku.add(m[2]);
  }

  assert.ok(zPrzycisku.size > 0, "buttonMap nie ma zadnego handlera matchAdd");

  for (const p of podkladki()) {
    const nazwaHandlera = p.plik.replace(/\.js$/, "");

    if (!zPrzycisku.has(nazwaHandlera)) continue;

    const cialo = cialoFunkcji(p.importuje);

    assert.ok(cialo, `nie znalazlem ciala ${p.importuje}`);

    assert.ok(
      !cialo.includes("interaction.values"),
      `${nazwaHandlera} siedzi pod przyciskiem, a ${p.importuje} czyta ` +
        "interaction.values - klikniecie skonczy sie TypeError",
    );
  }
});

test("handler spod SELECTA wolno czytac interaction.values", () => {
  // Kontrola odwrotna: gdyby powyzszy test przechodzil, bo zadna funkcja
  // nie czyta juz `values`, przestalby czegokolwiek pilnowac.
  const selectMap = czytaj("maps/selectMap.js");

  const zSelecta = new Set();

  for (const m of selectMap.matchAll(/["']?([\w:]+)["']?\s*:\s*["'](matchAdd\w+)["']/g)) {
    zSelecta.add(m[2]);
  }

  const czytajaceValues = [...zSelecta].filter((nazwa) => {
    const p = podkladki().find((x) => x.plik === nazwa + ".js");

    if (!p) return false;

    const cialo = cialoFunkcji(p.importuje);

    return cialo && cialo.includes("interaction.values");
  });

  assert.ok(
    czytajaceValues.length > 0,
    "zadna funkcja spod selecta nie czyta interaction.values - test wyzej " +
      "nie ma czego odroznic",
  );
});
