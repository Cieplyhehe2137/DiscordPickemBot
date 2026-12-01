// utils/formatDateForInput.js
//
// Data z bazy w postaci, ktora mozna wstawic do pola modala Discorda
// i oddac uzytkownikowi do poprawienia: "YYYY-MM-DD HH:mm" w czasie
// warszawskim.
//
// DWIE RZECZY, KTORE LATWO ZEPSUC:
//
// 1. Baza oddaje "2026-11-29 20:00:00" bez strefy, a to jest UTC.
//    Stad `.replace(" ", "T") + "Z"` - bez tego Date czyta napis
//    jako czas lokalny i godzina przesuwa sie o strefe.
//
// 2. Locale "sv-SE" nie jest kaprysem: szwedzki format to wlasnie
//    "YYYY-MM-DD HH:mm", czyli dokladnie to, czego oczekuje pole
//    modala. Z "pl-PL" wyszloby "29.11.2026".
//
// Pusta wartosc i niepoprawna data daja pusty napis, zeby pole modala
// bylo puste, a nie zawieralo "Invalid Date".
//
// Bylo w dwoch kopiach: editMatchPhase i editMatchSelect.

const STREFA = "Europe/Warsaw";

module.exports = function formatDateForInput(value) {
  if (!value) return "";

  const utcDate = new Date(String(value).replace(" ", "T") + "Z");

  if (Number.isNaN(utcDate.getTime())) return "";

  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: STREFA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  return formatter.format(utcDate).replace(",", "");
};
