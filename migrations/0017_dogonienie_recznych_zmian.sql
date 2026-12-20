-- Migracja dogoniająca: zmiany schematu zrobione ręcznie na produkcji,
-- bez śladu w repo. Na produkcji NIC NIE ZMIENIA - jest tam już wszystko.
--
-- DLACZEGO ONA ISTNIEJE
--
-- README tego folderu mówi, że od 2026-07-02 każda zmiana schematu ma mieć
-- plik z numerem. Siedem zmian tę konwencję ominęło - wszystkie weszły na
-- produkcję przez `ALTER TABLE` z ręki, w sierpniu 2026, już PO jej
-- ustaleniu:
--
--   matches.lock_override        - commit 14ce7e4, 2026-08-10
--   events.auto_start_at         - commit 23db756, 2026-08-13
--   events.auto_start_phase      - tamże
--   events.auto_start_channel_id - tamże
--   events.auto_started_at       - tamże
--   events.idx_events_auto_start - tamże
--   match_maps.picked_by         - zmiana NOT NULL -> NULL plus komentarz;
--                                  migracja 0012 dodała obok kolumnę
--                                  `source`, ale `picked_by` zostawiła
--
-- Skutek był taki, że odtworzenie bazy od zera z samych migracji dawało
-- schemat BEZ tych siedmiu rzeczy - czyli kod sięgałby po kolumny, których
-- nie ma. Zauważone 2026-12-20, przy odświeżaniu schema.sql po migracji
-- 0016: brakowało ich w zrzucie, bo nikt ich tam nie dopisał, bo nie było
-- migracji, która by o tym przypominała.
--
-- Definicje przepisane co do znaku z `SHOW CREATE TABLE` na produkcji, nie
-- odtworzone z kodu - razem z pozycją kolumny (`AFTER`), żeby świeża baza
-- miała tę samą kolejność co produkcyjna.
--
-- DLACZEGO TA JEDNA JEST ODPORNA NA POWTÓRZENIE
--
-- Pozostałe migracje to goły `ALTER TABLE`, bo każda wchodziła na bazę,
-- o której wiadomo było, że zmiany jeszcze nie ma. Ta jest odwrotna: ma
-- wejść na bazę, o której NIE WIADOMO, czy już ją ma. Na produkcji wszystko
-- jest i goły `ALTER TABLE` wywaliłby się na "Duplicate column name"; na
-- świeżej bazie nie ma nic i wykonać się musi. Dlatego każdy krok pyta
-- najpierw information_schema i wykonuje się tylko wtedy, gdy trzeba.
--
-- MySQL 8.0 nie zna `ADD COLUMN IF NOT EXISTS` (to składnia MariaDB), a
-- procedury składowanej tu nie użyto celowo: wymagałaby `DELIMITER`, który
-- jest poleceniem KLIENTA, nie serwera, więc plik przestałby się wklejać
-- bez zmian do dowolnego narzędzia. Zestaw SET/PREPARE/EXECUTE to zwykłe
-- instrukcje rozdzielone średnikiem i działa wszędzie tak samo.
--
-- Produkcja: MySQL 8.0.46. Przed wykonaniem - pełny backup, tak jak mówi
-- README, nawet jeśli ta migracja z założenia niczego nie rusza.

-- ============================================================
-- matches.lock_override
-- ============================================================

SET @trzeba = (
  SELECT COUNT(*) = 0
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'matches'
    AND COLUMN_NAME = 'lock_override'
);

SET @sql = IF(
  @trzeba,
  'ALTER TABLE `matches`
     ADD COLUMN `lock_override` tinyint DEFAULT NULL
     AFTER `is_locked`',
  'DO 0'
);

PREPARE krok FROM @sql;
EXECUTE krok;
DEALLOCATE PREPARE krok;

-- ============================================================
-- events: cztery kolumny autostartu
--
-- Dodawane jedną instrukcją, w tej samej kolejności co na produkcji
-- (pozycje 8-11, zaraz za `deadline`). Warunek sprawdza pierwszą z nich:
-- weszły razem, jednym ALTER-em, więc albo są wszystkie, albo żadnej.
-- ============================================================

SET @trzeba = (
  SELECT COUNT(*) = 0
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'events'
    AND COLUMN_NAME = 'auto_start_at'
);

SET @sql = IF(
  @trzeba,
  'ALTER TABLE `events`
     ADD COLUMN `auto_start_at` datetime DEFAULT NULL AFTER `deadline`,
     ADD COLUMN `auto_start_phase` varchar(50) DEFAULT NULL AFTER `auto_start_at`,
     ADD COLUMN `auto_start_channel_id` varchar(32) DEFAULT NULL AFTER `auto_start_phase`,
     ADD COLUMN `auto_started_at` datetime DEFAULT NULL AFTER `auto_start_channel_id`',
  'DO 0'
);

PREPARE krok FROM @sql;
EXECUTE krok;
DEALLOCATE PREPARE krok;

-- ============================================================
-- events.idx_events_auto_start
--
-- Osobny warunek, bo indeks może nie istnieć nawet wtedy, gdy kolumny już
-- są - a wtedy harmonogram autostartu skanuje całą tabelę `events`.
-- ============================================================

SET @trzeba = (
  SELECT COUNT(*) = 0
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'events'
    AND INDEX_NAME = 'idx_events_auto_start'
);

SET @sql = IF(
  @trzeba,
  'ALTER TABLE `events`
     ADD KEY `idx_events_auto_start` (`guild_id`, `auto_started_at`, `auto_start_at`)',
  'DO 0'
);

PREPARE krok FROM @sql;
EXECUTE krok;
DEALLOCATE PREPARE krok;

-- ============================================================
-- match_maps.picked_by: NOT NULL -> NULL, plus komentarz
--
-- Jedyny krok, który nie DODAJE, tylko ZMIENIA istniejącą kolumnę, więc
-- warunek jest odwrotny: wykonaj, DOPÓKI kolumna jest NOT NULL. Dzięki temu
-- powtórzenie migracji nic nie robi, a MODIFY nie przepisze niepotrzebnie
-- całej tabeli.
--
-- Sens zmiany: NULL znaczy "nie wiemy, kto wybrał mapę". Wpis ręczny
-- administratora często nie niesie tej informacji, bo veto bywa podawane
-- przez komentatorów bez przypisania do drużyny. Przy NOT NULL trzeba by
-- zgadywać albo wymyślać czwartą wartość enuma.
-- ============================================================

SET @trzeba = (
  SELECT COUNT(*) = 1
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'match_maps'
    AND COLUMN_NAME = 'picked_by'
    AND IS_NULLABLE = 'NO'
);

SET @sql = IF(
  @trzeba,
  'ALTER TABLE `match_maps`
     MODIFY COLUMN `picked_by` enum(''TEAM_A'',''TEAM_B'',''DECIDER'') DEFAULT NULL
       COMMENT ''Kto wybral mape. NULL = nie wiemy (wpis reczny).''',
  'DO 0'
);

PREPARE krok FROM @sql;
EXECUTE krok;
DEALLOCATE PREPARE krok;

-- Po wykonaniu nie trzeba ruszać ../schema.sql: zrzut opisuje już stan
-- produkcyjny, czyli dokładnie to, do czego ta migracja doprowadza świeżą
-- bazę. Pilnuje tego test/schemaMigracje.test.js.
