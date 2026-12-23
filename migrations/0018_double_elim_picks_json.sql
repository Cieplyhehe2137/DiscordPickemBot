-- 0018: typy i wyniki fazy Double Elimination w jednej kolumnie JSON.
--
-- PO CO. Typy tej fazy leżały w czterech stałych kolumnach, po jednej na
-- slot (upper_final_a, lower_final_a, upper_final_b, lower_final_b). Nazwa
-- kolumny BYŁA kluczem slotu, więc format o pięciu slotach nie miał gdzie
-- trzymać piątego. Kolumna `picks` trzyma typ pod kluczem slotu:
--
--   {"upperFinalA": ["Spirit", "G2"], "lb_advancing": ["FURIA", "MOUZ"]}
--
-- CO TA MIGRACJA ROBI: dokłada jedną pustą kolumnę do dwóch tabel.
-- NIE RUSZA ANI JEDNEGO ISTNIEJĄCEGO WIERSZA.
--
-- Przepisywania starych danych nie ma celowo. Odczyt bierze `picks`, gdy
-- jest, a gdy go nie ma - czyta cztery stare kolumny, dokładnie tak jak
-- przed zmianą (utils/doubleElimPicks.js). Wiersze sprzed migracji czytają
-- się więc bez żadnej konwersji, a ranking, który jest zamrożony i którego
-- nie da się odtworzyć ze źródeł, nie ma jak drgnąć.
--
-- Skryptu przepisującego stare wiersze NIE MA i celowo nikt go nie pisał:
-- nie miałby dziś czego naprawić, a skrypt, którego nikt nie uruchamia,
-- zdąży się zdezaktualizować, zanim się przyda. Będzie potrzebny dopiero,
-- gdyby kiedyś zdejmować stare kolumny - i wtedy warto go napisać pod
-- stan, który wtedy zastanie, a nie pod dzisiejszy.
--
-- CZTERY STARE KOLUMNY ZOSTAJĄ i są dalej zapisywane. Bot i API stoją na
-- dwóch hostach i wdrażają się osobno, więc jest okno, w którym jedno już
-- pisze JSON, a drugie jeszcze czyta kolumny. Dopóki obie kopie idą razem,
-- każda wersja kodu widzi komplet. Zdjęcie kolumn to osobna decyzja, do
-- podjęcia dopiero po turnieju przeprowadzonym na nowym zapisie.
--
-- CZEGO TA MIGRACJA NIE ZAŁATWIA. Statystyki typów, eksport klasyfikacji
-- i podgląd typów w panelu nadal składają się z nazw kolumn i własnych
-- tablic podpisów. Dla czterech starych slotów widzą komplet - bo zapis
-- wypełnia kolumny dalej - ale slot o nowym kluczu nie miałby tam skąd
-- wziąć podpisu. To osobna robota, do zrobienia razem z pierwszym
-- formatem, który takiego slotu użyje.
--
-- PRZED WYKONANIEM: pełny backup (handlers/admin/backupDatabase.js).
-- PO WYKONANIU: odświeżyć ../schema.sql.
--
-- Powtórzenie tej migracji skończy się błędem "Duplicate column name
-- 'picks'" i nic nie popsuje - kolumna już jest.

ALTER TABLE `doubleelim_predictions`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `lower_final_b`;

ALTER TABLE `doubleelim_results`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `lower_final_b`;
