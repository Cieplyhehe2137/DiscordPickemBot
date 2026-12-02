// Dwie kontrole uprawnien bota - i to, ze nie wolno ich scalic.
//
// SKAD SIE TO WZIELO. Kontrola uprawnien byla przepisana w 36 miejscach:
//
//   22 jako nazwana funkcja lokalna (10 x `hasAdminPerms`, 12 x `isAdmin`)
//   14 wpisana wprost w `if`, bez zadnej funkcji - dlatego audyt duplikatow
//      szukajacy powtorzonych deklaracji ich nie zobaczyl
//
// Ale to nie byla jedna funkcja w 36 kopiach. To byly DWIE rozne kontrole:
//
//   A  sam Administrator              -> utils/isAdmin.js
//   B  Administrator ALBO ManageGuild -> utils/canManageGuild.js
//
// PULAPKA, KTORA BYLA TU NAPRAWDE. Trzy handlery blokady meczu
// (matchLockManager, matchLockSelect, matchLockSet) mialy kontrole B pod
// nazwa `isAdmin` - identyczna z nazwa kontroli A w pliku obok. Scalenie
// duplikatow "po nazwie" zaciesniloby uprawnienia do blokowania meczow
// i nie zapalilo zadnego testu: zaden test nie ma pod reka osoby
// z ManageGuild bez Administratora. Dowiedzialby sie o tym ktos, komu
// przestal dzialac przycisk.
//
// Dlatego B nosi teraz wszedzie nazwe `hasAdminPerms`, a `isAdmin` znaczy
// wylacznie "sam Administrator".
//
// CZEGO PILNUJE TEN PLIK:
//
//   1. zachowania obu kontroli;
//   2. tego, ze NAPRAWDE sie roznia - istnieje osoba, ktora jedna
//      wpuszcza, a druga nie. Gdyby ta roznica zniknela, caly podzial
//      jest pozorny i test ma to powiedziec;
//   3. tego, ze `memberPermissions` nie pojawia sie NIGDZIE poza tymi
//      dwoma modulami - czyli ze kontrola nie zostala znow przepisana
//      wprost w handlerze;
//   4. tego, ze trzy handlery blokady meczu stoja przy wariancie
//      SZERSZYM - bo to jest dokladnie to miejsce, w ktorym zacieśnienie
//      przeszloby niezauwazone.
//
// setDefaultMemberPermissions w commands/* to inny mechanizm - prog
// widocznosci komendy ustawiany po stronie Discorda, nie kontrola w czasie
// dzialania - i celowo nie jest tu ruszany ani sprawdzany.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { PermissionFlagsBits } = require("discord.js");

const isAdmin = require("../utils/isAdmin");
const hasAdminPerms = require("../utils/canManageGuild");

const KORZEN = path.join(__dirname, "..");

/** Udaje interakcje osoby z podanym zestawem uprawnien. */
function ktos(...flagi) {
  return {
    memberPermissions: {
      has: (flaga) => flagi.includes(flaga),
    },
  };
}

const ADMIN = () => ktos(PermissionFlagsBits.Administrator);
const MANAGER = () => ktos(PermissionFlagsBits.ManageGuild);
const OBOJE = () =>
  ktos(PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageGuild);
const NIKT = () => ktos();

/* ============================================================
   1. ZACHOWANIE
   ============================================================ */

test("isAdmin wpuszcza TYLKO Administratora", () => {
  assert.equal(isAdmin(ADMIN()), true);
  assert.equal(isAdmin(OBOJE()), true);

  assert.equal(
    isAdmin(MANAGER()),
    false,
    "samo ManageGuild nie jest Administratorem",
  );

  assert.equal(isAdmin(NIKT()), false);
});

test("hasAdminPerms wpuszcza Administratora ALBO ManageGuild", () => {
  assert.equal(hasAdminPerms(ADMIN()), true);
  assert.equal(hasAdminPerms(MANAGER()), true);
  assert.equal(hasAdminPerms(OBOJE()), true);
  assert.equal(hasAdminPerms(NIKT()), false);
});

test("obie kontrole znosza brak interakcji i brak uprawnien", () => {
  // memberPermissions jest nullem w rozmowie prywatnej. Oba moduly maja
  // zwracac false, a nie undefined - wszystkie wywolania stoja dzis
  // w `if (!...)`, ale nastepne moze porownac wynik wprost.
  for (const f of [isAdmin, hasAdminPerms]) {
    assert.equal(f(null), false);
    assert.equal(f(undefined), false);
    assert.equal(f({}), false);
    assert.equal(f({ memberPermissions: null }), false);
  }
});

test("te dwie kontrole NAPRAWDE sie roznia", () => {
  // Kontrola odwrotna do calego podzialu. Gdyby kiedys zaczely wpuszczac
  // ten sam zbior osob, utrzymywanie dwoch modulow przestaje mieć sens -
  // i wtedy ten test ma zgasnac i o tym powiedziec.
  const osoba = MANAGER();

  assert.notEqual(
    isAdmin(osoba),
    hasAdminPerms(osoba),
    "osoba z samym ManageGuild ma byc odrzucona przez isAdmin " +
      "i wpuszczona przez hasAdminPerms - inaczej podzial jest pozorny",
  );
});

/* ============================================================
   2. KONTROLA NIE WROCILA DO HANDLEROW
   ============================================================ */

/** Wszystkie pliki .js w podanych katalogach, rekurencyjnie. */
function pliki(katalog) {
  const wynik = [];

  if (!fs.existsSync(katalog)) return wynik;

  for (const wpis of fs.readdirSync(katalog, { withFileTypes: true })) {
    const sciezka = path.join(katalog, wpis.name);

    if (wpis.isDirectory()) wynik.push(...pliki(sciezka));
    else if (wpis.name.endsWith(".js")) wynik.push(sciezka);
  }

  return wynik;
}

test("memberPermissions nie pojawia sie poza dwoma modulami", () => {
  const WOLNE = [
    path.join(KORZEN, "utils", "isAdmin.js"),
    path.join(KORZEN, "utils", "canManageGuild.js"),
  ];

  const winowajcy = [];

  for (const katalog of ["handlers", "commands", "utils", "rules", "services"]) {
    for (const plik of pliki(path.join(KORZEN, katalog))) {
      if (WOLNE.includes(plik)) continue;

      const tresc = fs.readFileSync(plik, "utf8");

      // setDefaultMemberPermissions to inny mechanizm - nie liczy sie.
      const bezProgu = tresc.replace(/setDefaultMemberPermissions/g, "");

      if (bezProgu.includes("memberPermissions")) {
        winowajcy.push(path.relative(KORZEN, plik).replace(/\\/g, "/"));
      }
    }
  }

  assert.deepEqual(
    winowajcy,
    [],
    "kontrola uprawnien wrocila wprost do: " +
      winowajcy.join(", ") +
      " - ma wolac utils/isAdmin albo utils/canManageGuild",
  );
});

/* ============================================================
   3. BLOKADA MECZU STOI PRZY WARIANCIE SZERSZYM
   ============================================================ */

test("handlery blokady meczu uzywaja SZERSZEJ kontroli", () => {
  // To jest to jedno miejsce, w ktorym zacieśnienie uprawnien przeszloby
  // niezauwazone - patrz naglowek tego pliku.
  const BLOKADA = [
    "handlers/matches/matchLockManager.js",
    "handlers/matches/matchLockSelect.js",
    "handlers/matches/matchLockSet.js",
    "handlers/matches/matchAdminLockToggle.js",
  ];

  for (const wzgledny of BLOKADA) {
    const tresc = fs.readFileSync(path.join(KORZEN, wzgledny), "utf8");

    assert.ok(
      tresc.includes('require("../../utils/canManageGuild")'),
      `${wzgledny} ma uzywac canManageGuild (Administrator ALBO ManageGuild), ` +
        "a nie isAdmin - inaczej blokowanie meczow przestaje dzialac dla " +
        "osob z samym Zarzadzaniem serwerem",
    );

    assert.ok(
      !tresc.includes('require("../../utils/isAdmin")'),
      `${wzgledny} siega po wezsza kontrole isAdmin`,
    );
  }
});
