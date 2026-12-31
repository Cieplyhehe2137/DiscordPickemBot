-- 0019: typy i wyniki pozostalych faz w jednej kolumnie JSON.
--
-- PO CO. Migracja 0018 dala kolumne `picks` fazie Double Elimination i to
-- jedyna faza, w ktorej format NIE jest ograniczony schematem bazy. Piec
-- pozostalych faz (stage1, stage2, stage3, playin, playoffs) trzyma typ
-- w stalych kolumnach, po jednej na slot:
--
--   swiss_predictions     pick_3_0, pick_0_3, advancing
--   playoffs_predictions  semifinalists, finalists, winner, third_place_winner
--   playin_predictions    teams
--
-- Nazwa kolumny JEST kluczem slotu, wiec zadeklarowany slot o nowym kluczu
-- nie ma tam gdzie trafic. Kolumna `picks` trzyma typ pod kluczem slotu:
--
--   {"x3_0": ["Spirit", "G2"], "groupA_winner": ["FURIA"]}
--
-- Dopiero po tej migracji format turnieju jest konfiguracja, a nie
-- schematem bazy - we wszystkich szesciu fazach, nie w jednej.
--
-- CO TA MIGRACJA ROBI: doklada jedna pusta kolumne do szesciu tabel.
-- NIE RUSZA ANI JEDNEGO ISTNIEJACEGO WIERSZA.
--
-- Przepisywania starych danych nie ma celowo, dokladnie jak w 0018. Odczyt
-- bierze `picks`, gdy jest, a gdy go nie ma - czyta stare kolumny, tak jak
-- przed zmiana. Wiersze sprzed migracji czytaja sie wiec bez konwersji,
-- a ranking, ktory jest zamrozony i ktorego nie da sie odtworzyc ze zrodel,
-- nie ma jak drgnac. Dotyczy to 1728 typow Swissa, 438 Playoffs i 221
-- Play-In (stan na 2026-12-31).
--
-- STARE KOLUMNY ZOSTAJA i sa dalej zapisywane. Bot i API stoja na dwoch
-- hostach i wdrazaja sie osobno, wiec jest okno, w ktorym jedno juz pisze
-- JSON, a drugie jeszcze czyta kolumny. Dopoki obie kopie ida razem, kazda
-- wersja kodu widzi komplet. Zdjecie kolumn to osobna decyzja, do podjecia
-- dopiero po turnieju przeprowadzonym na nowym zapisie.
--
-- CZEGO TA MIGRACJA NIE ZALATWIA, i to jest ta sama granica co w 0018:
-- statystyki typow, eksport klasyfikacji i podglad typow w panelu nadal
-- skladaja sie z nazw kolumn i wlasnych tablic podpisow. Dla znanych slotow
-- widza komplet - bo zapis wypelnia kolumny dalej - ale slot o nowym kluczu
-- nie mialby tam skad wziac podpisu. Trasa `adminUserPhasePicks` sklada typ
-- do poprawki z mapy kolumn (`Object.keys(opis.kolumny)`), wiec slotu
-- o nowym kluczu administrator jeszcze nie poprawi. To osobna robota, do
-- zrobienia razem z pierwszym formatem, ktory takiego slotu uzyje.
--
-- CZEGO TA MIGRACJA NIE DOTYKA SWIADOMIE: `swiss_results.stage`
-- i `swiss_scores.stage` to `enum('stage1','stage2','stage3')`. Format
-- z czwartym etapem Swissa wymaga rozszerzenia tych dwoch enumow - osobna
-- zmiana, bo dotyczy zestawu faz, a nie ksztaltu typu.
--
-- PRZED WYKONANIEM: pelny backup (handlers/admin/backupDatabase.js).
-- PO WYKONANIU: odswiezyc ../schema.sql.
--
-- KOLEJNOSC WDROZENIA JEST SZTYWNA, tak samo jak przy 0018: najpierw ta
-- migracja, potem restart API i bota. Nowy kod czyta `picks` w SELECT,
-- wiec przy odwrotnej kolejnosci kazdy odczyt tych faz konczy sie
-- "Unknown column 'picks' in 'field list'" i trasa oddaje 500.
--
-- Powtorzenie tej migracji skonczy sie bledem "Duplicate column name
-- 'picks'" i nic nie popsuje - kolumna juz jest.

ALTER TABLE `swiss_predictions`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `advancing`;

ALTER TABLE `swiss_results`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `correct_advancing`;

ALTER TABLE `playoffs_predictions`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `third_place_winner`;

ALTER TABLE `playoffs_results`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `correct_third_place_winner`;

ALTER TABLE `playin_predictions`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `teams`;

ALTER TABLE `playin_results`
  ADD COLUMN `picks` JSON DEFAULT NULL AFTER `correct_teams`;
