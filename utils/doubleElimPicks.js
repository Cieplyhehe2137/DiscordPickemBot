// utils/doubleElimPicks.js
//
// JEDNO MIEJSCE, KTÓRE WIE, JAK TYPY FAZY DOUBLE ELIM LEŻĄ W BAZIE.
//
// SKĄD TO SIĘ WZIĘŁO. Typy i wyniki tej fazy siedziały w czterech stałych
// kolumnach - `upper_final_a`, `lower_final_a`, `upper_final_b`,
// `lower_final_b` - po jednej na slot. Nazwa kolumny BYŁA kluczem slotu,
// więc format o pięciu slotach nie miał gdzie trzymać piątego, a format
// o innych nazwach nie miał gdzie trzymać niczego. Etap 5 planu drabinki
// (PLAN_DOUBLE_ELIM_BRACKET.md) zatrzymał się dokładnie na tej granicy.
//
// Od migracji 0018 obowiązującym zapisem jest kolumna `picks` (JSON),
// w której typ stoi pod KLUCZEM SLOTU:
//
//   { "upperFinalA": ["Spirit", "G2"], "lb_advancing": ["FURIA", "MOUZ"] }
//
// Liczba i nazwy slotów przestają zależeć od schematu bazy.
//
// CZTERY STARE KOLUMNY ZOSTAJĄ I SĄ DALEJ ZAPISYWANE. Nie jest to
// zapomniany kawałek - to warunek bezpiecznego wdrożenia. Bot i API stoją
// na dwóch różnych hostach i wdrażają się osobno, więc jest okno, w którym
// jedno już pisze JSON, a drugie jeszcze czyta kolumny. Gdyby kolumny
// przestały się wypełniać od razu, w tym oknie typy wyglądałyby na puste.
// Dopóki obie kopie idą razem, każda wersja kodu widzi komplet.
//
// Zdjęcie kolumn to osobna, późniejsza decyzja - do podjęcia dopiero wtedy,
// gdy przez nowy zapis przejdzie prawdziwy turniej. Kolumny mieszczą tylko
// cztery stare klucze; slot o nowym kluczu żyje wyłącznie w `picks` i to
// jest w porządku, bo starszy kod takiego formatu i tak nie obsłuży.
//
// ODCZYT BIERZE `picks`, GDY JEST, a kolumny traktuje jako zapas. Dzięki
// temu wiersze zapisane przed tą zmianą czytają się bez żadnej konwersji -
// migracja dokłada pustą kolumnę i nie rusza ani jednego istniejącego
// wiersza (migrations/0018_double_elim_picks_json.sql).
//
// OPIS SAMEGO ZAPISU LEŻY JUŻ W utils/slotPicks.js. Migracja 0019 dała
// kolumnę `picks` pozostałym sześciu tabelom, więc dokładnie ten sam
// kształt obowiązuje teraz w każdej fazie, a nie tylko tutaj. Ten plik
// został jako nazwana instancja dla Double Elim: trzynaście plików czyta
// z niego cztery kolumny zgodności tej fazy i nie musi wiedzieć, skąd
// pochodzi opis. Eksporty są te same co przed wydzieleniem i pilnuje
// tego test.

const { createPickStore } = require("./slotPicks");

const {
  KOLUMNY_ZGODNOSCI,
  KOLUMNY_SQL,
  POLA_ODCZYTU,
  czytajTypy,
  grupyTypow,
  wartosciZapisu,
  parametryZapisu,
} = createPickStore({
  upperFinalA: "upper_final_a",
  lowerFinalA: "lower_final_a",
  upperFinalB: "upper_final_b",
  lowerFinalB: "lower_final_b",
});

module.exports = {
  KOLUMNY_ZGODNOSCI,
  KOLUMNY_SQL,
  POLA_ODCZYTU,
  czytajTypy,
  grupyTypow,
  wartosciZapisu,
  parametryZapisu,
};
