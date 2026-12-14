// Nazwy typujących: JEDNA lista tabel, dwa zasięgi.
//
// Nazwa gracza spoza strony leży w tabelach fazowych - bot zapisuje ją
// przy oddawaniu typu. Czytają to dwa kształty zapytań:
//
//   na turniej  - ranking jednego turnieju (server/lib/leaderboardData.js
//                 i leaderboardDays.js), każda gałąź ze slugiem;
//   globalnie   - zestawienia po wszystkich turniejach (upsets.js, a przez
//                 nie publicOverview.js i rivals.js).
//
// CZEGO PILNUJE TEN PLIK. Zeby obie wersje bralo z tej samej listy ośmiu
// tabel. Wariant globalny stał wcześniej wypisany ręcznie w upsets.js.
//
// DLACZEGO TO GROŹNY DUPLIKAT. Pominięcie jednej kopii przy dokładaniu
// dziewiątej fazy NIE wywaliłoby zapytania - po prostu część graczy
// widziałaby surowe id zamiast nicku, i to tylko na połowie ekranów. Taka
// usterka nie krzyczy; trzeba porównać dwa ekrany obok siebie, żeby ją
// zobaczyć. Dokładnie tak wyszła poprzednia: ESL Pro League S24, miejsce 3,
// Sikor96 - bieżący ranking pokazywał nick, a ranking dzień po dniu
// 529315982007861258.

const test = require("node:test");
const assert = require("node:assert/strict");

const MODUL = "../server/lib/participantNames.js";
const UPSETS = "../server/routes/upsets.js";

const OSIEM = [
  "swiss_predictions",
  "swiss_scores",
  "playoffs_predictions",
  "playoffs_scores",
  "playin_predictions",
  "playin_scores",
  "doubleelim_predictions",
  "doubleelim_scores",
];

function tabele(sql) {
  return (
    sql.match(/FROM (swiss|playoffs|playin|doubleelim)_(predictions|scores)/g) ||
  []
  )
    .map((s) => s.replace("FROM ", ""))
    .sort();
}

test("oba zasiegi czytaja te same osiem tabel", async () => {
  const { unionNazw } = await import(MODUL);

  const naTurniej = tabele(unionNazw({ naTurniej: true }));
  const globalnie = tabele(unionNazw({ naTurniej: false }));

  assert.deepEqual(naTurniej, [...OSIEM].sort());
  assert.deepEqual(globalnie, [...OSIEM].sort());
});

test("wariant na turniej ma znacznik w KAZDEJ galezi", async () => {
  const { unionNazw } = await import(MODUL);

  const sql = unionNazw({ naTurniej: true });

  assert.equal(
    (sql.match(/\?/g) || []).length,
    OSIEM.length,
    "liczba znacznikow rozjechala sie z liczba galezi",
  );

  // Pierwsza galaz tez - map podaje callbackowi indeks, wiec latwo tu
  // o wariant, w ktorym warunek wchodzi do siedmiu galezi z osmiu.
  const pierwsza = sql.split("UNION ALL")[0];

  assert.match(
    pierwsza,
    /event_id = \(SELECT id FROM events WHERE slug = \? LIMIT 1\)/,
    "pierwsza galaz nie filtruje po turnieju",
  );
});

test("wariant globalny nie ma ani jednego znacznika", async () => {
  const { unionNazw } = await import(MODUL);

  const sql = unionNazw({ naTurniej: false });

  assert.equal((sql.match(/\?/g) || []).length, 0);

  assert.ok(
    !sql.includes("event_id ="),
    "wariant globalny filtruje po turnieju",
  );
});

test("parametry NAZWY_SQL zgadzaja sie z liczba znacznikow", async () => {
  const { NAZWY_SQL, nazwyParams } = await import(MODUL);

  // Osiem galezi nazw plus galaz match_points, ktora nazwy nie wnosi,
  // ale ma wlasny znacznik.
  const znacznikow = (NAZWY_SQL.match(/\?/g) || []).length;

  assert.equal(znacznikow, OSIEM.length + 1);
  assert.equal(nazwyParams("slug").length, znacznikow);
});

test("upsets sklada zapytanie z tej samej funkcji, nie z wlasnej kopii", async () => {
  const { unionNazw } = await import(MODUL);
  const { SQL_NAZWY } = await import(UPSETS);

  // Nie "ma te same tabele", tylko "zawiera DOKLADNIE ten tekst": inaczej
  // powrot do recznie wypisanej osemki przeszedlby niezauwazony, dopoki
  // ktos nie dopisalby dziewiatej fazy.
  assert.ok(
    SQL_NAZWY.includes(unionNazw({ naTurniej: false })),
    "upsets.js znowu ma wlasna kopie galezi UNION-a",
  );

  // I nadal oddaje kolumne pod nazwa, ktorej oczekuja publicOverview.js
  // oraz rivals.js.
  assert.match(SQL_NAZWY, /MAX\(nazwa\) AS displayname/);
});
