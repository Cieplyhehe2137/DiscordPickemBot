// Jedna odmowa - jedno brzmienie.
//
// ZASTANE: bot wysyla dwie odmowy, zanim cokolwiek zrobi ("to dziala tylko na
// serwerze", "nie masz uprawnien"). Oba zdania byly wpisane z palca w kazdym
// handlerze z osobna, wiec rozjechaly sie na siedem i dwa brzmienia, w trzech
// roznych emoji. Klikniecie dwoch przyciskow w TYM SAMYM panelu dawalo te sama
// odmowe napisana inaczej.
//
// CZEGO PILNUJE TEN PLIK, a czego nie widac w zadnym tescie jednostkowym:
//
//   powrot zdania wpisanego recznie -> znowu zaczyna sie rozjezdzanie,
//   splaszczenie odmow, ktore nazywaja KONKRETNA akcje ("Tylko administrator
//       moze przywracac backup.") -> uzytkownik traci informacje, ktorej
//       wspolne zdanie nie niesie,
//   sklejenie isAdmin z hasAdminPerms -> to SA DWA ROZNE sprawdzenia
//       (Administrator vs Administrator LUB Zarzadzanie serwerem) i sklejenie
//       ich po cichu zmienia, kto moze klikac. Tego nie widac po tekscie
//       odmowy, bo tekst jest wlasnie ten sam.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const KORZEN = path.join(__dirname, "..");

const {
  GUILD_ONLY,
  ADMIN_ONLY,
  replyGuildOnly,
  replyAdminOnly,
} = require("../utils/interactionGuards");

function czytaj(...czesci) {
  return fs.readFileSync(path.join(...czesci), "utf8").replace(/\r\n/g, "\n");
}

/** Wszystkie pliki handlerow i komend, rekurencyjnie. */
function plikiBota() {
  const out = [];

  for (const katalog of ["handlers", "commands"]) {
    const stos = [path.join(KORZEN, katalog)];

    while (stos.length) {
      const biezacy = stos.pop();

      for (const wpis of fs.readdirSync(biezacy, { withFileTypes: true })) {
        const pelna = path.join(biezacy, wpis.name);

        if (wpis.isDirectory()) {
          stos.push(pelna);
        } else if (wpis.name.endsWith(".js")) {
          out.push({
            nazwa: path.relative(KORZEN, pelna).replace(/\\/g, "/"),
            kod: czytaj(pelna),
          });
        }
      }
    }
  }

  return out;
}

/** Udaje klikniecie w wiadomosci prywatnej: bez guildId i bez uprawnien. */
function fakeInteraction() {
  const zapis = {};

  return {
    zapis,
    interaction: {
      guildId: null,
      customId: "test",
      user: { id: "1" },
      values: ["x"],
      memberPermissions: { has: () => false },
      isButton: () => true,
      isStringSelectMenu: () => true,
      deferred: false,
      replied: false,
      reply: async (x) => {
        zapis.reply = x;
        return "oddane-przez-reply";
      },
      deferReply: async () => {},
      deferUpdate: async () => {},
    },
  };
}

/* ============================================================
   SAME ODMOWY
   ============================================================ */

test("odmowa 'tylko na serwerze' ma tresc i jest ulotna", async () => {
  const { interaction, zapis } = fakeInteraction();

  await replyGuildOnly(interaction);

  assert.equal(zapis.reply.content, GUILD_ONLY);
  assert.equal(zapis.reply.ephemeral, true);
  assert.match(zapis.reply.content, /tylko na serwerze/);
});

test("odmowa 'brak uprawnien' ma tresc i jest ulotna", async () => {
  const { interaction, zapis } = fakeInteraction();

  await replyAdminOnly(interaction);

  assert.equal(zapis.reply.content, ADMIN_ONLY);
  assert.equal(zapis.reply.ephemeral, true);
});

// Miejsca wywolania robia `return replyGuildOnly(interaction)` - gdyby helper
// polykal wynik, handler zwracalby undefined zamiast obietnicy z reply.
test("helper oddaje to, co interaction.reply", async () => {
  const a = fakeInteraction();
  const b = fakeInteraction();

  assert.equal(await replyGuildOnly(a.interaction), "oddane-przez-reply");
  assert.equal(await replyAdminOnly(b.interaction), "oddane-przez-reply");
});

/* ============================================================
   ZRODLO TEKSTU
   ============================================================ */

test("zadne zdanie nie wraca wpisane recznie", () => {
  // Brzmienia, ktore wczesniej krazyly po plikach. Kazde z nich znaczy
  // dokladnie to, co GUILD_ONLY albo ADMIN_ONLY.
  const STARE = [
    "Ta akcja działa tylko na serwerze",
    "Ta funkcja działa tylko na serwerze",
    "Ta komenda działa tylko na serwerze",
    "Operacja dostępna tylko na serwerze",
    "Tylko administracja.",
    "Brak uprawnień.",
  ];

  const winne = [];

  for (const { nazwa, kod } of plikiBota()) {
    for (const zdanie of STARE) {
      // Interesuje nas TYLKO literal w kodzie, nie komentarz.
      const wLiterale = new RegExp('"[^"\\n]*' + zdanie.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '[^"\\n]*"');

      if (wLiterale.test(kod)) {
        winne.push(nazwa + ": " + zdanie);
      }
    }
  }

  assert.deepEqual(
    winne,
    [],
    "odmowa wpisana z palca zamiast wspolnej stalej:\n  " + winne.join("\n  "),
  );
});

test("odmowy nazywajace konkretna akcje ZOSTAJA", () => {
  // To nie sa warianty wspolnego zdania - niosa informacje, ktorej z niego
  // nie da sie odtworzyc. Gdyby ktos "posprzatal" i je, uzytkownik przestalby
  // wiedziec, czego dokladnie nie wolno mu zrobic.
  const MUSZA_ZOSTAC = [
    "Tylko administrator może przywracać backup.",
    "Tylko administracja może ustawiać oficjalne wyniki.",
    "Brak uprawnień (Administrator / Zarządzanie serwerem).",
  ];

  const caly = plikiBota()
    .map((p) => p.kod)
    .join("\n");

  for (const zdanie of MUSZA_ZOSTAC) {
    assert.ok(
      caly.includes(zdanie),
      "zniknelo zdanie, ktore nazywa konkretna akcje: " + zdanie,
    );
  }
});

test("kto uzywa odmowy, ten ja importuje", () => {
  const winne = [];

  for (const { nazwa, kod } of plikiBota()) {
    const uzywa = /\b(replyGuildOnly|replyAdminOnly|GUILD_ONLY|ADMIN_ONLY)\b/.test(kod);
    const importuje = /require\("\.\.?\/(\.\.\/)?utils\/interactionGuards"\)/.test(kod);

    if (uzywa && !importuje) {
      winne.push(nazwa);
    }
  }

  assert.deepEqual(winne, [], "uzycie bez importu: " + winne.join(", "));
});

/* ============================================================
   DWA ROZNE SPRAWDZENIA UPRAWNIEN
   ============================================================ */

// Odmowa brzmi tak samo, ale przepuszcza kogo innego. Tekst tego nie zdradza,
// wiec tylko ten test stoi miedzy tym a cichym rozszerzeniem uprawnien.
test("isAdmin i hasAdminPerms to NIE jest to samo", () => {
  const isAdmin = require("../utils/isAdmin");
  const hasAdminPerms = require("../utils/canManageGuild");

  const tylkoZarzadzanie = {
    memberPermissions: {
      has: (flaga) => String(flaga) === String(require("discord.js").PermissionFlagsBits.ManageGuild),
    },
  };

  assert.equal(
    isAdmin(tylkoZarzadzanie),
    false,
    "isAdmin ma wymagac Administratora, a nie Zarzadzania serwerem",
  );

  assert.equal(
    hasAdminPerms(tylkoZarzadzanie),
    true,
    "hasAdminPerms ma wpuszczac takze Zarzadzanie serwerem",
  );
});

test("handler w wiadomosci prywatnej odmawia, a nie wybucha", async () => {
  // Prawdziwe handlery, nie atrapy. W DM nie ma guildId, wiec kazdy z nich
  // musi skonczyc na odmowie - zanim dotknie bazy.
  const CELE = [
    "handlers/teams/teamsExport.js",
    "handlers/admin/confirmEndPickem.js",
    "handlers/swiss/openSwissResultsDropdown.js",
    "handlers/playin/openPlayinResultsDropdown.js",
    "handlers/doubleelim/openDoubleElimResultsDropdown.js",
    // Ten plik mial import wstawiony W CIELE FUNKCJI (patrz test nizej),
    // wiec nie mial prawa odmowic - rzucalby ReferenceError.
    "handlers/admin/confirmRestoreBackup.js",
  ];

  for (const plik of CELE) {
    const { interaction, zapis } = fakeInteraction();
    const mod = require(path.join(KORZEN, plik));
    const fn = typeof mod === "function" ? mod : mod.execute;

    await fn(interaction);

    assert.equal(
      zapis.reply?.content,
      GUILD_ONLY,
      plik + " nie oddal wspolnej odmowy (dostalem: " + JSON.stringify(zapis.reply) + ")",
    );
  }
});

// Import W CIELE FUNKCJI wyglada niewinnie: plik ma skladnie, moduł sie laduje,
// testy przechodza. Dopiero klikniecie trafia na ReferenceError, bo `const`
// w bloku nie istnieje w linii, ktora go wola. Zdarzylo sie dokladnie to:
// wstawka `require("fs")` w srodku funkcji wygladala jak ostatni import pliku.
test("import odmowy stoi na gorze pliku, nie w srodku funkcji", () => {
  const winne = [];

  for (const { nazwa, kod } of plikiBota()) {
    const imp = kod.indexOf('require("../../utils/interactionGuards")');
    const impKrotki = kod.indexOf('require("../utils/interactionGuards")');
    const gdzie = imp !== -1 ? imp : impKrotki;

    if (gdzie === -1) continue;

    // Pierwszy znak funkcji w pliku - import musi byc PRZED nim.
    const pierwszaFunkcja = Math.min(
      ...[
        kod.indexOf("module.exports ="),
        kod.search(/^(async )?function /m),
        kod.search(/^const \w+ = async \(/m),
      ].filter((i) => i !== -1),
    );

    if (Number.isFinite(pierwszaFunkcja) && gdzie > pierwszaFunkcja) {
      winne.push(nazwa);
    }

    // I nie moze byc wciety - wciecie znaczy, ze siedzi w jakims bloku.
    const poczatekLinii = kod.lastIndexOf("\n", kod.lastIndexOf("const {", gdzie)) + 1;
    const wciecie = kod.slice(poczatekLinii, kod.lastIndexOf("const {", gdzie));

    if (wciecie.trim() !== "" || wciecie.length > 0) {
      winne.push(nazwa + " (wciety o " + wciecie.length + ")");
    }
  }

  assert.deepEqual(
    winne,
    [],
    "import odmowy nie stoi w naglowku pliku: " + winne.join(", "),
  );
});
