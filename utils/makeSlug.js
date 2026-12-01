// utils/makeSlug.js
//
// Nazwa turnieju -> czesc adresu na stronie (events.slug).
//
// To jest funkcja, ktorej wynik LADUJE W ADRESIE URL, wiec zmiana jej
// regul zmienia adresy istniejacych turniejow. Dlatego kopie byly
// scalone tylko po sprawdzeniu, ze sa identyczne co do znaku.
//
// `ł` osobno, bo NFD go NIE rozklada - to osobny znak, a nie "l" ze
// znakiem laczacym. Bez tej linii wpadlby do `[^a-z0-9]+` i zostalby
// myslnikiem: "Wisła Kraków" dalaby "wis-a-krakow" zamiast "wisla-krakow".
// Zmierzone sabotazem, nie zgadniete.
//
// 80 znakow, bo tyle miesci kolumna slug.
//
// Zwraca pusty napis dla nazwy bez liter i cyfr - wolajacy podstawiaja
// wtedy `event-${Date.now()}`.
//
// Bylo w dwoch kopiach: commands/startPickem.js i (zaparkowana, nieuzywana
// na miejscu) utils/pickemAutoStart.js.
//
// UWAGA: to nie to samo co normalizeTeamName w utils/matchProposals.js.
// Tamta skleja nazwe druzyny bez myslnikow i bez limitu dlugosci, do
// porownywania nazw od dostawcy wynikow. Rozne zadania, rozne wyniki.

module.exports = function makeSlug(name) {
  return String(name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
};
