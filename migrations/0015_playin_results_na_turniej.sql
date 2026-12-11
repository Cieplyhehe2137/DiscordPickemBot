-- Wynik Play-In należy do TURNIEJU, nie do serwera.
--
-- playin_results ma klucz unikalny `uniq_guild_result` tylko po guild_id,
-- czyli jeden serwer może mieć w tej tabeli dokładnie jeden wiersz - na
-- zawsze, przez wszystkie turnieje. Pozostałe tabele wyników trzymają się
-- pary (guild_id, event_id):
--
--   swiss_results       UNIQUE (guild_id, event_id, stage)
--   playoffs_results    UNIQUE (guild_id, event_id)
--   doubleelim_results  UNIQUE (guild_id, event_id)
--   playin_results      UNIQUE (guild_id)              <- odstaje
--
-- Odczyty już teraz filtrują po (guild_id, event_id, active = 1) - tak robi
-- utils/playinRepository.js i handlers/matches/calculateScores.js - więc to
-- sam klucz został za wąski, a nie kod wokół niego.
--
-- Co to psuło: drugi turniej z fazą Play-In w tym samym serwerze nie dawał
-- się zapisać. Trasa zapisu wywalała się na ER_DUP_ENTRY i wracała jako
-- "Błąd bazy danych.", bo wiersz poprzedniego turnieju wciąż zajmował
-- jedyne miejsce. Ta sama usterka w playoffs_results i doubleelim_results
-- siedziała w kodzie (zwykły INSERT zamiast ON DUPLICATE KEY UPDATE) i
-- została poprawiona osobno; tutaj trzeba ruszyć klucz.
--
-- BEZPIECZEŃSTWO: w chwili pisania tabela ma JEDEN wiersz (serwer
-- 1221762685595553834, turniej iem-krakow-2026). Zawężenie klucza do pary
-- nie może więc natrafić na duplikat. Gdyby jednak w przyszłości istniały
-- dwa aktywne wiersze tego samego turnieju, ALTER TABLE przerwie się
-- błędem i nic nie zmieni - zamiast po cichu skasować jeden z nich.

ALTER TABLE `playin_results`
  DROP INDEX `uniq_guild_result`,
  ADD UNIQUE KEY `uniq_playin_results_event` (`guild_id`, `event_id`);
