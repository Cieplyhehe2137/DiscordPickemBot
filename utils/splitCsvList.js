// utils/splitCsvList.js
//
// Lista nazw trzymana w bazie jako jedna kolumna tekstowa, rozdzielona
// przecinkami - tak zapisane sa sklady faz w tabelach wynikow.
//
// Kontrakt, ktory ma znaczenie przy czytaniu starych wierszy:
//   brak wartosci (null, undefined, pusty napis) -> pusta tablica,
//   biale znaki wokol nazw obcinane,
//   puste odcinki wypadaja, wiec "A, , B" i "A,B" daja to samo.
//
// Bylo w trzech kopiach: doubleelimRepository, playinRepository
// i playoffsRepository.
//
// Odpowiednik po stronie API stoi w server/lib/teamListText.js
// (splitTeamsCsv) - osobno, bo server jest modulem ESM, a bot CJS.

module.exports = function splitCsvList(wartosc) {
  if (!wartosc) return [];

  return String(wartosc)
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
};
