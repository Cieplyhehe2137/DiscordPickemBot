-- schema.sql
-- Snapshot rzeczywistego schematu produkcyjnej bazy (s25345_pickemdb).
-- Wygenerowane read-only przez SHOW CREATE TABLE, 2026-07-02.
-- event_teams dopisane 2026-11-15, po wykonaniu migracji 0014 na produkcji -
-- tez przez SHOW CREATE TABLE, nie z tresci migracji.
-- playin_results odswiezone 2026-12-18, po wykonaniu migracji 0015 na
-- produkcji - klucz uniq_guild_result(guild_id) zastapiony przez
-- uniq_playin_results_event(guild_id, event_id). Tak samo: SHOW CREATE TABLE.
-- Wszystkie 3 gildie (hyperland, luffastream, testserwer) dziela te sama baze.
-- To jest DOKUMENTACJA, nie plik do wykonania - nie ma tu zadnych zmian wzgledem stanu produkcji.
-- Odswiezone w calosci 2026-12-20 przez SHOW CREATE TABLE, po migracji 0016.
-- Dopisane: match_boosters (0016) i team_logos (0009, brakowalo od dawna).
-- Zaktualizowane: events (kolumny autostartu + idx_events_auto_start),
-- matches (lock_override), match_maps (picked_by dopuszcza NULL, doszedl
-- source + idx_match_maps_source, migracja 0012), sessions i
-- pending_match_edits (roznice kosmetyczne w zapisie SHOW CREATE TABLE).
-- Zdjety AUTO_INCREMENT: to licznik WIERSZY, nie schemat - jego wartosc
-- dezaktualizuje sie przy kazdym zapisie, wiec w pliku, ktory jest
-- dokumentacja, klamal w 39 tabelach na 46. Bez niego kazdy przyszly diff
-- tego pliku znaczy prawdziwa zmiane schematu.
-- Konwencja dla przyszlych zmian: migrations/NNNN_opis.sql (patrz migrations/README.md).

-- ============================================================
-- active_panels
-- ============================================================
CREATE TABLE `active_panels` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `phase` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `channel_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `message_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `deadline` datetime DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `reminded` tinyint DEFAULT NULL,
  `closed` tinyint DEFAULT NULL,
  `closed_at` datetime DEFAULT NULL,
  `stage` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stage_key` varchar(50) COLLATE utf8mb4_unicode_ci GENERATED ALWAYS AS (ifnull(`stage`,_utf8mb4'')) STORED,
  `match_deadline` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_panel_event_phase_stage_channel` (`event_id`,`phase`,`stage_key`,`channel_id`),
  KEY `idx_active_panels_lookup` (`guild_id`,`phase`,`stage`,`active`,`closed`,`deadline`),
  CONSTRAINT `fk_active_panels_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- admin_logs
-- ============================================================
CREATE TABLE `admin_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `user_id` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `displayname` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phase` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stage` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `details` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- admin_users
-- ============================================================
CREATE TABLE `admin_users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `discord_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `display_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `discord_id` (`discord_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- archive_files
-- ============================================================
CREATE TABLE `archive_files` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `filename` varchar(255) NOT NULL,
  `path` varchar(512) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_guild` (`guild_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- community_stats_posts
-- ============================================================
CREATE TABLE `community_stats_posts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(64) NOT NULL,
  `match_id` int NOT NULL,
  `stats_type` varchar(64) NOT NULL,
  `posted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_stats_post` (`guild_id`,`match_id`,`stats_type`),
  KEY `fk_community_stats_posts_match` (`match_id`),
  CONSTRAINT `fk_community_stats_posts_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- doubleelim_predictions
-- ============================================================
CREATE TABLE `doubleelim_predictions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `upper_final_a` text COLLATE utf8mb4_unicode_ci,
  `lower_final_a` text COLLATE utf8mb4_unicode_ci,
  `upper_final_b` text COLLATE utf8mb4_unicode_ci,
  `lower_final_b` text COLLATE utf8mb4_unicode_ci,
  `picks` json DEFAULT NULL,
  `user_id` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  `displayname` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `submitted_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_doubleelim_prediction` (`guild_id`,`event_id`,`user_id`),
  KEY `idx_doubleelim_predictions_user_time` (`user_id`,`submitted_at`),
  KEY `fk_doubleelim_predictions_event` (`event_id`),
  CONSTRAINT `fk_doubleelim_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- doubleelim_results
-- ============================================================
CREATE TABLE `doubleelim_results` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `upper_final_a` text COLLATE utf8mb4_unicode_ci,
  `lower_final_a` text COLLATE utf8mb4_unicode_ci,
  `upper_final_b` text COLLATE utf8mb4_unicode_ci,
  `lower_final_b` text COLLATE utf8mb4_unicode_ci,
  `picks` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_doubleelim_results_event` (`guild_id`,`event_id`),
  KEY `idx_doubleelim_results_active_id` (`active`,`id`),
  KEY `idx_doubleelim_results_event_active` (`guild_id`,`event_id`,`active`),
  KEY `fk_doubleelim_results_event` (`event_id`),
  CONSTRAINT `fk_doubleelim_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- doubleelim_scores
-- ============================================================
CREATE TABLE `doubleelim_scores` (
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `points` int DEFAULT NULL,
  `user_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id` int NOT NULL AUTO_INCREMENT,
  `displayname` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) DEFAULT '1',
  `event_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_doubleelim_scores_scope` (`guild_id`,`event_id`,`user_id`),
  KEY `fk_doubleelim_scores_event` (`event_id`),
  CONSTRAINT `fk_doubleelim_scores_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- events
-- ============================================================
CREATE TABLE `event_pickem_phases` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_id` int NOT NULL,
  `phase` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT '1',
  `config` json NOT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_event_phase` (`event_id`,`phase`),
  KEY `idx_epp_guild_event` (`guild_id`,`event_id`),
  CONSTRAINT `fk_event_pickem_phases_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `events` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `name` varchar(255) NOT NULL,
  `status` enum('UPCOMING','OPEN','CLOSED','FINISHED') DEFAULT 'UPCOMING',
  `is_archived` tinyint(1) DEFAULT '0',
  `deadline` datetime DEFAULT NULL,
  `auto_start_at` datetime DEFAULT NULL,
  `auto_start_phase` varchar(50) DEFAULT NULL,
  `auto_start_channel_id` varchar(32) DEFAULT NULL,
  `auto_started_at` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `phase` varchar(50) DEFAULT 'SWISS_STAGE_1',
  `is_open` tinyint(1) DEFAULT '0',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `external_tournament_id` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_guild_slug` (`guild_id`,`slug`),
  KEY `idx_events_auto_start` (`guild_id`,`auto_started_at`,`auto_start_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- event_teams
-- ============================================================
CREATE TABLE `event_teams` (
  `event_id` int NOT NULL,
  `team_id` int NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`event_id`,`team_id`),
  KEY `idx_event_teams_sort` (`event_id`,`sort_order`),
  KEY `idx_event_teams_team` (`team_id`),
  CONSTRAINT `fk_event_teams_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_event_teams_team` FOREIGN KEY (`team_id`) REFERENCES `teams` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- leaderboard
-- ============================================================
CREATE TABLE `leaderboard` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `event_id` int NOT NULL,
  `user_id` varchar(32) NOT NULL,
  `total_points` int NOT NULL DEFAULT '0',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_entry` (`guild_id`,`event_id`,`user_id`),
  KEY `idx_event` (`event_id`),
  KEY `idx_guild` (`guild_id`),
  CONSTRAINT `fk_leaderboard_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- live_match_scores
-- ============================================================
CREATE TABLE `live_match_scores` (
  `match_id` int NOT NULL,
  `score_a` int NOT NULL DEFAULT '0',
  `score_b` int NOT NULL DEFAULT '0',
  `current_map` int DEFAULT '1',
  `status` varchar(32) DEFAULT 'LIVE',
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`match_id`),
  CONSTRAINT `fk_live_match_scores_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- match_map_predictions
-- ============================================================
CREATE TABLE `match_map_predictions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `match_id` int NOT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int DEFAULT NULL,
  `user_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `map_no` tinyint NOT NULL,
  `pred_exact_a` int DEFAULT NULL,
  `pred_exact_b` int DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pred_map` (`match_id`,`user_id`,`map_no`),
  KEY `fk_match_map_predictions_event` (`event_id`),
  CONSTRAINT `fk_match_map_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_map_predictions_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- match_map_results
-- ============================================================
CREATE TABLE `match_map_results` (
  `id` int NOT NULL AUTO_INCREMENT,
  `match_id` int NOT NULL,
  `map_no` tinyint NOT NULL,
  `exact_a` int DEFAULT NULL,
  `exact_b` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_match_map` (`match_id`,`map_no`),
  KEY `fk_match_map_results_event` (`event_id`),
  CONSTRAINT `fk_match_map_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_map_results_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- match_points
-- ============================================================
CREATE TABLE `match_maps` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `event_id` int NOT NULL,
  `match_id` int NOT NULL,
  `map_no` int NOT NULL,
  `map_name` varchar(64) NOT NULL,
  `picked_by` enum('TEAM_A','TEAM_B','DECIDER') DEFAULT NULL COMMENT 'Kto wybral mape. NULL = nie wiemy (wpis reczny).',
  `source` varchar(32) NOT NULL DEFAULT 'manual' COMMENT 'manual | liquipedia',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_match_map` (`guild_id`,`event_id`,`match_id`,`map_no`),
  KEY `idx_match_maps_match` (`match_id`),
  KEY `idx_match_maps_event` (`event_id`),
  KEY `idx_match_maps_source` (`source`),
  CONSTRAINT `fk_match_maps_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_maps_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `match_points` (
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `match_id` int NOT NULL,
  `user_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `points` tinyint NOT NULL,
  `computed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `source` enum('series','map') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'series',
  `event_id` int NOT NULL,
  PRIMARY KEY (`match_id`,`user_id`,`source`),
  UNIQUE KEY `uniq_match_points_src` (`guild_id`,`match_id`,`user_id`,`source`),
  KEY `fk_match_points_event` (`event_id`),
  CONSTRAINT `fk_match_points_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pts_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- match_predictions
-- ============================================================
CREATE TABLE `match_predictions` (
  `match_id` int NOT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_id` int NOT NULL,
  `user_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pred_a` tinyint NOT NULL,
  `pred_b` tinyint NOT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `pred_exact_a` int DEFAULT NULL,
  `pred_exact_b` int DEFAULT NULL,
  PRIMARY KEY (`match_id`,`user_id`),
  KEY `idx_user` (`user_id`),
  KEY `idx_match_predictions_match` (`match_id`),
  KEY `fk_match_predictions_event` (`event_id`),
  CONSTRAINT `fk_match_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pred_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- match_results
-- ============================================================
CREATE TABLE `match_results` (
  `match_id` int NOT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int DEFAULT NULL,
  `res_a` int DEFAULT NULL,
  `res_b` int DEFAULT NULL,
  `finished_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `exact_a` int DEFAULT NULL,
  `exact_b` int DEFAULT NULL,
  PRIMARY KEY (`match_id`),
  UNIQUE KEY `uniq_match_results_match` (`match_id`),
  KEY `fk_match_results_event` (`event_id`),
  CONSTRAINT `fk_match_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_res_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- matches
-- ============================================================
CREATE TABLE `matches` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phase` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `match_no` int DEFAULT NULL,
  `team_a` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `team_b` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `best_of` tinyint NOT NULL DEFAULT '3',
  `start_time_utc` datetime DEFAULT NULL,
  `is_locked` tinyint(1) NOT NULL DEFAULT '0',
  `lock_override` tinyint DEFAULT NULL,
  `panel_channel_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `panel_message_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `event_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_matches_scope` (`guild_id`,`event_id`,`match_no`),
  KEY `idx_matches_lockwatch` (`is_locked`,`start_time_utc`),
  KEY `idx_matches_panel` (`panel_channel_id`,`panel_message_id`),
  KEY `fk_matches_event` (`event_id`),
  CONSTRAINT `fk_matches_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- mvp_candidates
-- ============================================================
CREATE TABLE `mvp_candidates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(64) NOT NULL,
  `event_id` int NOT NULL,
  `nickname` varchar(100) NOT NULL,
  `team_name` varchar(100) DEFAULT NULL,
  `image_url` text,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_mvp_candidates_active` (`guild_id`,`is_active`),
  KEY `idx_mvp_candidates_event` (`guild_id`,`event_id`),
  KEY `fk_mvp_candidates_event` (`event_id`),
  CONSTRAINT `fk_mvp_candidates_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- mvp_predictions
-- ============================================================
CREATE TABLE `mvp_predictions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(64) NOT NULL,
  `event_id` int NOT NULL,
  `user_id` varchar(64) NOT NULL,
  `username` varchar(100) NOT NULL,
  `candidate_id` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_mvp_prediction_event` (`guild_id`,`event_id`,`user_id`),
  KEY `fk_mvp_predictions_event` (`event_id`),
  CONSTRAINT `fk_mvp_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- mvp_results
-- ============================================================
CREATE TABLE `mvp_results` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(64) NOT NULL,
  `event_id` int NOT NULL,
  `candidate_id` int NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_mvp_result_event` (`guild_id`,`event_id`),
  KEY `idx_mvp_results_event` (`guild_id`,`event_id`),
  KEY `idx_mvp_results_active` (`guild_id`,`event_id`,`active`),
  KEY `fk_mvp_results_event` (`event_id`),
  CONSTRAINT `fk_mvp_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- mvp_scores
-- ============================================================
CREATE TABLE `mvp_scores` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(64) NOT NULL,
  `event_id` int NOT NULL,
  `user_id` varchar(64) NOT NULL,
  `displayname` varchar(100) NOT NULL,
  `points` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mvp_scores_user` (`guild_id`,`event_id`,`user_id`),
  KEY `idx_mvp_scores_event` (`guild_id`,`event_id`),
  KEY `fk_mvp_scores_event` (`event_id`),
  CONSTRAINT `fk_mvp_scores_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- phase_schedule_state
-- ============================================================
CREATE TABLE `pending_match_edits` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `user_id` varchar(32) NOT NULL,
  `match_id` int NOT NULL,
  `phase` varchar(50) DEFAULT NULL,
  `team_a` varchar(100) NOT NULL,
  `team_b` varchar(100) NOT NULL,
  `best_of` int NOT NULL,
  `match_no` int DEFAULT NULL,
  `start_time_utc` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pending_match_edit_user` (`guild_id`,`user_id`),
  KEY `idx_pending_match_edit_match` (`match_id`),
  CONSTRAINT `fk_pending_match_edits_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `phase_schedule_state` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(64) NOT NULL,
  `event_id` int DEFAULT NULL,
  `phase` varchar(64) NOT NULL,
  `schedule_complete` tinyint(1) NOT NULL DEFAULT '0',
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_phase_schedule` (`guild_id`,`event_id`,`phase`),
  KEY `fk_phase_schedule_state_event` (`event_id`),
  CONSTRAINT `fk_phase_schedule_state_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- playin_predictions
-- ============================================================
-- NIEUŻYWANA od 2026-11-29. Nic nie zapisuje do tej tabeli i nic z niej
-- nie czyta; na produkcji ma zero wierszy, przy czterech zakończonych
-- turniejach.
--
-- Historia: zapisywała ją tylko komenda /end_tournament, a turnieje
-- kończone są panelem (POST /api/events/:slug/end-tournament), który
-- czyści tabele typów i nie archiwizuje niczego. Czytał ją wyłącznie
-- handlers/stats/showMyCareer.js - handler nieosiągalny z Discorda,
-- usunięty jako martwy.
--
-- Kariera gracza na stronie liczona jest z żywych tabel przez
-- server/lib/playerCareer.js i tej tabeli nie dotyka.
--
-- Zostawiona, bo skasowanie tabeli z bazy to decyzja do podjęcia
-- osobno, a pusta tabela nic nie kosztuje.
CREATE TABLE `player_event_history` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `event_id` int NOT NULL,
  `user_id` varchar(32) NOT NULL,
  `event_name` varchar(255) NOT NULL,
  `final_rank` int DEFAULT NULL,
  `participant_count` int NOT NULL DEFAULT '0',
  `total_points` int NOT NULL DEFAULT '0',
  `series_points` int NOT NULL DEFAULT '0',
  `map_points` int NOT NULL DEFAULT '0',
  `predictions` int NOT NULL DEFAULT '0',
  `settled_matches` int NOT NULL DEFAULT '0',
  `winner_hits` int NOT NULL DEFAULT '0',
  `series_exacts` int NOT NULL DEFAULT '0',
  `settled_maps` int NOT NULL DEFAULT '0',
  `map_winner_hits` int NOT NULL DEFAULT '0',
  `exact_maps` int NOT NULL DEFAULT '0',
  `best_streak` int NOT NULL DEFAULT '0',
  `finished_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_player_event` (`guild_id`,`event_id`,`user_id`),
  KEY `idx_player_history` (`guild_id`,`user_id`),
  KEY `idx_event_history` (`guild_id`,`event_id`),
  KEY `fk_player_event_history_event` (`event_id`),
  CONSTRAINT `fk_player_event_history_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `playin_predictions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `teams` text COLLATE utf8mb4_unicode_ci,
  `picks` json DEFAULT NULL,
  `submitted_at` datetime DEFAULT NULL,
  `user_id` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  `displayname` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_playin_prediction` (`guild_id`,`event_id`,`user_id`),
  KEY `idx_playin_predictions_active` (`active`),
  KEY `fk_playin_predictions_event` (`event_id`),
  CONSTRAINT `fk_playin_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- playin_results
-- ============================================================
CREATE TABLE `playin_results` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `correct_teams` text COLLATE utf8mb4_unicode_ci,
  `picks` json DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_playin_results_event` (`guild_id`,`event_id`),
  KEY `idx_playin_results_active` (`active`),
  KEY `fk_playin_results_event` (`event_id`),
  CONSTRAINT `fk_playin_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- playin_scores
-- ============================================================
CREATE TABLE `playin_scores` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `points` int DEFAULT NULL,
  `user_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `displayname` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) DEFAULT '1',
  `event_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_playin_scores_scope` (`guild_id`,`event_id`,`user_id`),
  KEY `fk_playin_scores_event` (`event_id`),
  CONSTRAINT `fk_playin_scores_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- playoffs_predictions
-- ============================================================
CREATE TABLE `playoffs_predictions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `semifinalists` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `finalists` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `winner` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `third_place_winner` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `picks` json DEFAULT NULL,
  `user_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  `displayname` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `submitted_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_playoffs_prediction` (`guild_id`,`event_id`,`user_id`),
  KEY `idx_playoffs_predictions_active` (`active`),
  KEY `fk_playoffs_predictions_event` (`event_id`),
  CONSTRAINT `fk_playoffs_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- playoffs_results
-- ============================================================
CREATE TABLE `playoffs_results` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `correct_semifinalists` text COLLATE utf8mb4_unicode_ci,
  `correct_finalists` text COLLATE utf8mb4_unicode_ci,
  `correct_winner` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correct_third_place_winner` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `picks` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_playoffs_results_event` (`guild_id`,`event_id`),
  KEY `idx_playoffs_results_active_id` (`active`,`id`),
  KEY `fk_playoffs_results_event` (`event_id`),
  CONSTRAINT `fk_playoffs_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- playoffs_scores
-- ============================================================
CREATE TABLE `playoffs_scores` (
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `points` int DEFAULT NULL,
  `score` int DEFAULT NULL,
  `user_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id` int NOT NULL AUTO_INCREMENT,
  `displayname` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) DEFAULT '1',
  `event_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_playoffs_scores_scope` (`guild_id`,`event_id`,`user_id`),
  KEY `fk_playoffs_scores_event` (`event_id`),
  CONSTRAINT `fk_playoffs_scores_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- swiss_predictions
-- ============================================================
CREATE TABLE `swiss_predictions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pick_3_0` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pick_0_3` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `advancing` text COLLATE utf8mb4_unicode_ci,
  `picks` json DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  `submitted_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `stage` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `displayname` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_swiss_prediction` (`guild_id`,`event_id`,`user_id`,`stage`),
  KEY `idx_swiss_predictions_stage` (`stage`),
  KEY `idx_swiss_event` (`event_id`),
  CONSTRAINT `fk_swiss_predictions_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- swiss_results
-- ============================================================
CREATE TABLE `swiss_results` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` int NOT NULL,
  `correct_3_0` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correct_0_3` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correct_advancing` text COLLATE utf8mb4_unicode_ci,
  `picks` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `stage` enum('stage1','stage2','stage3') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_swiss_results_event_stage` (`guild_id`,`event_id`,`stage`),
  KEY `idx_swiss_results_active` (`active`),
  KEY `fk_swiss_results_event` (`event_id`),
  CONSTRAINT `fk_swiss_results_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- swiss_scores
-- ============================================================
CREATE TABLE `swiss_scores` (
  `username` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `points` int DEFAULT NULL,
  `user_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `swiss_number` int DEFAULT NULL,
  `stage` enum('stage1','stage2','stage3') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id` int NOT NULL AUTO_INCREMENT,
  `displayname` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) DEFAULT '1',
  `event_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_swiss_scores_scope` (`guild_id`,`event_id`,`user_id`,`stage`),
  KEY `fk_swiss_scores_event` (`event_id`),
  CONSTRAINT `fk_swiss_scores_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- teams
-- ============================================================
CREATE TABLE `teams` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `short_name` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `logo_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `external_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_guild_name` (`guild_id`,`name`),
  KEY `idx_guild_active` (`guild_id`,`active`),
  KEY `idx_guild_sort` (`guild_id`,`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- tournament_audit_log
-- ============================================================
CREATE TABLE `tournament_audit_log` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) NOT NULL,
  `actor_discord_id` varchar(32) NOT NULL,
  `action` varchar(32) NOT NULL,
  `old_value` varchar(64) DEFAULT NULL,
  `new_value` varchar(64) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- tournament_settings
-- ============================================================
CREATE TABLE `tournament_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tournament_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `hltv_event_id` int DEFAULT NULL,
  `hltv_urls` json DEFAULT NULL,
  `sync_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `sync_every_minutes` int NOT NULL DEFAULT '180',
  `last_synced_at` timestamp NULL DEFAULT NULL,
  `autolink_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `autolink_keywords` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date_from` date DEFAULT NULL,
  `date_to` date DEFAULT NULL,
  `preferred_organizers` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `autolink_mode` enum('once','always') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'once',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================

-- ============================================================
-- user_total_scores
-- ============================================================
CREATE TABLE `user_profiles` (
  `user_id` varchar(32) NOT NULL,
  `username` varchar(255) NOT NULL,
  `displayname` varchar(255) DEFAULT NULL,
  `avatar` varchar(255) DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `user_total_scores` (
  `guild_id` varchar(32) NOT NULL,
  `user_id` varchar(32) NOT NULL,
  `displayname` varchar(255) DEFAULT NULL,
  `total_points` int NOT NULL DEFAULT '0',
  `swiss_points` int NOT NULL DEFAULT '0',
  `playoffs_points` int NOT NULL DEFAULT '0',
  `playin_points` int NOT NULL DEFAULT '0',
  `doubleelim_points` int NOT NULL DEFAULT '0',
  `match_points` int NOT NULL DEFAULT '0',
  `correct_series` int NOT NULL DEFAULT '0',
  `correct_maps` int NOT NULL DEFAULT '0',
  `exact_maps` int NOT NULL DEFAULT '0',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`guild_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- sessions (migrations/0001_add_sessions_table.sql)
-- ============================================================
CREATE TABLE `sessions` (
  `session_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `expires` int unsigned NOT NULL,
  `data` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
  PRIMARY KEY (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- match_result_proposals
-- Propozycje wynikow z zewnetrznego dostawcy (migracja 0002).
-- Wynik NIE trafia stad wprost do match_results - admin zatwierdza.
-- ============================================================
CREATE TABLE `match_result_proposals` (
  `id` int NOT NULL AUTO_INCREMENT,
  `guild_id` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_id` int NOT NULL,
  `match_id` int NOT NULL,
  `source` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `external_match_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `res_a` tinyint NOT NULL,
  `res_b` tinyint NOT NULL,
  `payload` json DEFAULT NULL,
  `status` enum('PENDING','ACCEPTED','REJECTED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` timestamp NULL DEFAULT NULL,
  `resolved_by` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_proposal_match_source` (`guild_id`,`match_id`,`source`),
  KEY `idx_proposals_pending` (`guild_id`,`event_id`,`status`),
  KEY `fk_match_result_proposals_event` (`event_id`),
  KEY `fk_match_result_proposals_match` (`match_id`),
  CONSTRAINT `fk_match_result_proposals_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_result_proposals_match` FOREIGN KEY (`match_id`) REFERENCES `matches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- site_visits (migrations/0007_add_site_visits.sql)
-- Licznik odwiedzin. Zero danych identyfikujacych: do tabeli trafia
-- wylacznie nieodwracalny skrot z sola zmieniana co dobe, trzymana
-- poza baza (server/lib/visitorHash.js).
-- ============================================================
CREATE TABLE `site_visits` (
  `day` date NOT NULL,
  `visitor_hash` binary(16) NOT NULL,
  `first_seen_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`day`,`visitor_hash`),
  KEY `idx_site_visits_day` (`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- team_logos (migrations/0009_add_team_logos.sql)
-- Loga druzyn pobrane ze zrodel zewnetrznych. Tabela pomocnicza:
-- teams.logo_url zostaje zrodlem prawdy dla strony, a tu laduja
-- kandydaci do recznego zatwierdzenia.
-- ============================================================
CREATE TABLE `team_logos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_key` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `canonical_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `logo_url` text COLLATE utf8mb4_unicode_ci,
  `source` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pandascore',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_team_logos_name_key` (`name_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- match_boosters (migrations/0016_pickem_booster.sql)
-- Pick'Em Booster: jeden na dobe, przypiety do jednego meczu.
-- Brak wiersza JEST wygasnieciem - nie ma zadnego sprzatania.
-- Oba klucze unikalne sa nosne: uniq_booster_dzien pilnuje jednego
-- na dobe, uniq_booster_mecz - jednego na mecz. Kolumna `dzien`
-- trzymana wprost, bo MySQL nie zrobi UNIQUE na wyrazeniu z innej
-- tabeli; dzien liczony jest wedlug Europe/Warsaw (server/lib/
-- boosterDay.js), tak jak blokada typowania.
-- ============================================================
CREATE TABLE `match_boosters` (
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
