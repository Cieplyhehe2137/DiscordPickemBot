-- Pick'Em Booster: jeden mnożnik ×2 na dobę, przypisany do jednego meczu.
--
-- ZASADA. Gracz dostaje jeden Booster dziennie i przypina go do wybranego
-- meczu, zanim ten się zacznie. Jeśli trafi zwycięzcę serii, WSZYSTKIE
-- punkty za ten mecz liczą się podwójnie - te za serię i te za mapy.
-- Jeśli nie trafi, dostaje punkty normalnie, tak jak bez Boostera.
-- Booster nie odbiera więc nigdy niczego; strategia polega na zgadnięciu,
-- który mecz da najwięcej, a nie na ryzyku.
--
-- CO PILNUJE BAZA, A NIE KOD.
--
--   uniq_booster_dzien  (guild_id, event_id, user_id, dzien)
--       Jeden Booster na dobę. To jest CAŁA reguła "1 na dzień" - nie ma
--       żadnego licznika do zerowania ani zadania, które coś wygasza.
--       Niewykorzystany Booster przepada przez to, że nie ma wiersza:
--       brak wiersza JEST wygaśnięciem.
--
--   uniq_booster_mecz   (guild_id, event_id, user_id, match_id)
--       Jeden Booster na mecz. Przy jednym na dobę i meczu należącym do
--       jednej doby to teoretycznie nadmiarowe, ale kosztuje jeden indeks
--       i zamyka drogę, gdyby kiedyś doszedł drugi Booster dziennie.
--
-- DLACZEGO `dzien` STOI W TABELI, SKORO WYNIKA Z MECZU. Doba, do której
-- Booster należy, to doba STARTU MECZU liczona w Europe/Warsaw - tej samej
-- strefie, w której utils/matchLock.js zamyka typowanie. Gdyby trzymać
-- ją tylko w matches.start_time_utc, klucz unikalny nie mógłby jej pilnować
-- (MySQL nie zrobi UNIQUE po wyrażeniu z innej tabeli), a reguła "1 na
-- dzień" spadłaby z powrotem na kod aplikacji - czyli na dwa miejsca naraz,
-- bot i API, dokładnie tam, gdzie ten projekt już raz się rozjechał przy
-- zapisie wyników faz.
--
-- UWAGA NA STREFĘ. server/lib/leaderboardDays.js grupuje dni po
-- DATE_FORMAT(start_time_utc, '%Y-%m-%d'), czyli po dacie UTC, a nie
-- warszawskiej. Dla meczu startującego między północą a 01:00/02:00 czasu
-- polskiego te dwie doby się różnią. Booster trzyma się strefy, którą gracz
-- przeżywa i którą stosuje blokada typowania; różnica dotyczy wyłącznie
-- tego, w której kolumnie widoku "dzień po dniu" taki mecz się pokaże.
--
-- KOLACJA. guild_id i user_id dostają utf8mb4_unicode_ci - tak jak matches,
-- match_points, match_predictions i match_results, z którymi ta tabela się
-- łączy. events.guild_id ma w tej bazie INNĄ kolację (utf8mb4_0900_ai_ci),
-- więc porównanie z nią wymaga CAST po obu stronach, inaczej MySQL zwraca
-- błąd 1267.
--
-- BEZPIECZEŃSTWO: sama CREATE TABLE, bez zmian w istniejących tabelach.
-- Dopóki nie ruszy kod aktywacji, tabela zostaje pusta, a naliczanie
-- punktów zachowuje się identycznie jak dotąd.

CREATE TABLE IF NOT EXISTS `match_boosters` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_id` int NOT NULL,
  `user_id` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `match_id` int NOT NULL,
  `dzien` date NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_booster_dzien` (`guild_id`,`event_id`,`user_id`,`dzien`),
  UNIQUE KEY `uniq_booster_mecz` (`guild_id`,`event_id`,`user_id`,`match_id`),
  KEY `idx_booster_mecz` (`match_id`),
  KEY `fk_booster_event` (`event_id`),
  CONSTRAINT `fk_booster_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_booster_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
