-- =====================================================================
-- FUTGOOL PLAYER APP - CHIEKURO Software Engineering
-- Esquema relacional MySQL 8 / MariaDB 10.4+ (XAMPP)
-- Ejecutar en phpMyAdmin o: mysql -u root < database/01_schema.sql
-- =====================================================================

DROP DATABASE IF EXISTS futgool;
CREATE DATABASE futgool CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE futgool;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW IF EXISTS v_player_h2h;
DROP VIEW IF EXISTS v_player_rating_history;
DROP VIEW IF EXISTS v_tournament_standings;
DROP VIEW IF EXISTS v_player_stats;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS login_attempts;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS clan_challenges;
DROP TABLE IF EXISTS clan_posts;
DROP TABLE IF EXISTS clan_members;
DROP TABLE IF EXISTS clans;
DROP TABLE IF EXISTS qr_validations;
DROP TABLE IF EXISTS qr_codes;
DROP TABLE IF EXISTS ratings;
DROP TABLE IF EXISTS match_events;
DROP TABLE IF EXISTS match_team_members;
DROP TABLE IF EXISTS match_teams;
DROP TABLE IF EXISTS match_registrations;
DROP TABLE IF EXISTS tournament_matches;
DROP TABLE IF EXISTS matches;
DROP TABLE IF EXISTS tournament_team_members;
DROP TABLE IF EXISTS tournament_teams;
DROP TABLE IF EXISTS tournaments;
DROP TABLE IF EXISTS player_profiles;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 1. Usuarios, roles y perfiles
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('player','referee','admin') NOT NULL DEFAULT 'player',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE player_profiles (
  user_id BIGINT UNSIGNED NOT NULL,
  position ENUM('portero','defensa','mediocampista','delantero','polivalente') NOT NULL DEFAULT 'polivalente',
  secondary_position ENUM('portero','defensa','mediocampista','delantero','polivalente') NULL,
  dominant_foot ENUM('derecha','izquierda','ambidiestro') NOT NULL DEFAULT 'derecha',
  birthdate DATE NULL,
  height_cm SMALLINT UNSIGNED NULL,
  weight_kg DECIMAL(5,2) NULL,
  city VARCHAR(80) NULL,
  bio VARCHAR(300) NULL,
  avatar_color CHAR(7) NOT NULL DEFAULT '#1FD18A',
  nickname VARCHAR(40) NULL,
  skill_level ENUM('principiante','intermedio','avanzado','competitivo') NOT NULL DEFAULT 'intermedio',
  availability VARCHAR(120) NULL,
  looking_for_team TINYINT(1) NOT NULL DEFAULT 0,
  preferred_number TINYINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_profiles_height CHECK (height_cm IS NULL OR (height_cm BETWEEN 100 AND 250)),
  CONSTRAINT chk_profiles_weight CHECK (weight_kg IS NULL OR (weight_kg BETWEEN 30 AND 250)),
  CONSTRAINT chk_profiles_number CHECK (preferred_number IS NULL OR (preferred_number BETWEEN 1 AND 99))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Clanes y comunidad
-- ---------------------------------------------------------------------
CREATE TABLE clans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  tag VARCHAR(8) NOT NULL,
  description VARCHAR(500) NULL,
  color CHAR(7) NOT NULL DEFAULT '#1FD18A',
  is_open TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_clans_name (name),
  UNIQUE KEY uq_clans_tag (tag),
  CONSTRAINT fk_clans_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE clan_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  clan_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  role ENUM('leader','officer','member') NOT NULL DEFAULT 'member',
  status ENUM('pending','active','rejected') NOT NULL DEFAULT 'pending',
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_clan_member (clan_id, user_id),
  KEY idx_clan_members_user (user_id, status),
  CONSTRAINT fk_clan_members_clan FOREIGN KEY (clan_id) REFERENCES clans(id) ON DELETE CASCADE,
  CONSTRAINT fk_clan_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE clan_posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  clan_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  content VARCHAR(1000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_clan_posts_clan (clan_id, created_at),
  CONSTRAINT fk_clan_posts_clan FOREIGN KEY (clan_id) REFERENCES clans(id) ON DELETE CASCADE,
  CONSTRAINT fk_clan_posts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Torneos
-- ---------------------------------------------------------------------
CREATE TABLE tournaments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  format ENUM('league','knockout') NOT NULL DEFAULT 'league',
  status ENUM('draft','open','in_progress','finished','cancelled') NOT NULL DEFAULT 'draft',
  max_teams TINYINT UNSIGNED NOT NULL DEFAULT 8,
  team_size TINYINT UNSIGNED NOT NULL DEFAULT 7,
  points_win TINYINT UNSIGNED NOT NULL DEFAULT 3,
  points_draw TINYINT UNSIGNED NOT NULL DEFAULT 1,
  start_date DATE NULL,
  end_date DATE NULL,
  location VARCHAR(150) NULL,
  rules TEXT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  champion_team_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tournaments_name (name),
  KEY idx_tournaments_status (status),
  CONSTRAINT fk_tournaments_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT chk_tournaments_teams CHECK (max_teams BETWEEN 2 AND 32),
  CONSTRAINT chk_tournaments_size CHECK (team_size BETWEEN 1 AND 20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tournament_teams (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tournament_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  clan_id BIGINT UNSIGNED NULL,
  captain_id BIGINT UNSIGNED NOT NULL,
  color CHAR(7) NOT NULL DEFAULT '#1FD18A',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tournament_team_name (tournament_id, name),
  UNIQUE KEY uq_tournament_clan (tournament_id, clan_id),
  KEY idx_tournament_teams_tournament (tournament_id),
  CONSTRAINT fk_tournament_teams_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
  CONSTRAINT fk_tournament_teams_clan FOREIGN KEY (clan_id) REFERENCES clans(id) ON DELETE SET NULL,
  CONSTRAINT fk_tournament_teams_captain FOREIGN KEY (captain_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tournament_team_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  team_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tournament_team_member (team_id, user_id),
  KEY idx_tournament_team_members_user (user_id),
  CONSTRAINT fk_ttm_team FOREIGN KEY (team_id) REFERENCES tournament_teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_ttm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE tournaments
  ADD CONSTRAINT fk_tournaments_champion FOREIGN KEY (champion_team_id) REFERENCES tournament_teams(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 4. Partidos, inscripciones y equipos
-- ---------------------------------------------------------------------
CREATE TABLE matches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(120) NOT NULL,
  description TEXT NULL,
  match_date DATETIME NOT NULL,
  location VARCHAR(150) NOT NULL,
  max_players TINYINT UNSIGNED NOT NULL DEFAULT 14,
  team_size TINYINT UNSIGNED NOT NULL DEFAULT 7,
  status ENUM('scheduled','in_progress','finished','cancelled') NOT NULL DEFAULT 'scheduled',
  home_score TINYINT UNSIGNED NULL,
  away_score TINYINT UNSIGNED NULL,
  organizer_id BIGINT UNSIGNED NOT NULL,
  referee_id BIGINT UNSIGNED NULL,
  tournament_id BIGINT UNSIGNED NULL,
  registration_closes_at DATETIME NULL,
  balance_meta JSON NULL,
  cancelled_reason VARCHAR(255) NULL,
  finished_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_matches_date (match_date, status),
  KEY idx_matches_status (status),
  KEY idx_matches_organizer (organizer_id),
  KEY idx_matches_referee (referee_id),
  KEY idx_matches_tournament (tournament_id),
  CONSTRAINT fk_matches_organizer FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_matches_referee FOREIGN KEY (referee_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE SET NULL,
  CONSTRAINT chk_matches_players CHECK (max_players BETWEEN 2 AND 40),
  CONSTRAINT chk_matches_team_size CHECK (team_size BETWEEN 1 AND 20),
  CONSTRAINT chk_matches_scores CHECK ((home_score IS NULL OR home_score >= 0) AND (away_score IS NULL OR away_score >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE match_registrations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  status ENUM('confirmed','waitlist','cancelled') NOT NULL DEFAULT 'confirmed',
  preferred_position ENUM('portero','defensa','mediocampista','delantero','polivalente') NOT NULL DEFAULT 'polivalente',
  checked_in TINYINT(1) NOT NULL DEFAULT 0,
  checked_in_at DATETIME NULL,
  registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cancelled_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_match_registration (match_id, user_id),
  KEY idx_match_registrations_user (user_id),
  KEY idx_match_registrations_status (match_id, status),
  CONSTRAINT fk_registrations_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_registrations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE match_teams (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(40) NOT NULL,
  color CHAR(7) NOT NULL DEFAULT '#1FD18A',
  slot TINYINT UNSIGNED NOT NULL,
  captain_id BIGINT UNSIGNED NULL,
  checked_in_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_match_team_slot (match_id, slot),
  KEY idx_match_teams_match (match_id),
  CONSTRAINT fk_match_teams_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_match_teams_captain FOREIGN KEY (captain_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_match_teams_slot CHECK (slot BETWEEN 1 AND 4)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE match_team_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id BIGINT UNSIGNED NOT NULL,
  team_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_match_team_member (match_id, user_id),
  KEY idx_match_team_members_team (team_id),
  CONSTRAINT fk_mtm_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_mtm_team FOREIGN KEY (team_id) REFERENCES match_teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_mtm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. Eventos y evaluaciones
-- ---------------------------------------------------------------------
CREATE TABLE match_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id BIGINT UNSIGNED NOT NULL,
  team_id BIGINT UNSIGNED NULL,
  player_id BIGINT UNSIGNED NOT NULL,
  assist_player_id BIGINT UNSIGNED NULL,
  type ENUM('goal','yellow_card','red_card','own_goal') NOT NULL,
  minute TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('pending','validated','rejected') NOT NULL DEFAULT 'pending',
  notes VARCHAR(255) NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  validated_by BIGINT UNSIGNED NULL,
  validated_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_events_match (match_id, status),
  KEY idx_events_player (player_id, status),
  KEY idx_events_team (team_id),
  CONSTRAINT fk_events_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_events_team FOREIGN KEY (team_id) REFERENCES match_teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_events_player FOREIGN KEY (player_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_events_assist FOREIGN KEY (assist_player_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_events_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_events_validator FOREIGN KEY (validated_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_events_minute CHECK (minute BETWEEN 0 AND 130)
  -- La regla "el asistente no puede ser el autor" se valida en la API.
  -- MySQL 8.4 no permite un CHECK sobre una columna con FK ON DELETE SET NULL.
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ratings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id BIGINT UNSIGNED NOT NULL,
  rater_id BIGINT UNSIGNED NOT NULL,
  rated_id BIGINT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  comment VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rating_once (match_id, rater_id, rated_id),
  KEY idx_ratings_rated (rated_id, created_at),
  KEY idx_ratings_match (match_id),
  CONSTRAINT fk_ratings_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ratings_rater FOREIGN KEY (rater_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ratings_rated FOREIGN KEY (rated_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_ratings_score CHECK (score BETWEEN 1 AND 5),
  CONSTRAINT chk_ratings_self CHECK (rater_id <> rated_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. Códigos QR y validaciones
-- ---------------------------------------------------------------------
CREATE TABLE qr_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id BIGINT UNSIGNED NOT NULL,
  team_id BIGINT UNSIGNED NOT NULL,
  purpose ENUM('team_checkin') NOT NULL DEFAULT 'team_checkin',
  token_hash CHAR(64) NOT NULL,
  token_prefix CHAR(8) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  used_by BIGINT UNSIGNED NULL,
  revoked_at DATETIME NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_qr_token_hash (token_hash),
  KEY idx_qr_team (team_id, used_at),
  KEY idx_qr_match (match_id),
  CONSTRAINT fk_qr_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_qr_team FOREIGN KEY (team_id) REFERENCES match_teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_qr_used_by FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_qr_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE qr_validations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  qr_id BIGINT UNSIGNED NULL,
  match_id BIGINT UNSIGNED NULL,
  team_id BIGINT UNSIGNED NULL,
  validated_by BIGINT UNSIGNED NOT NULL,
  result ENUM('success','expired','already_used','revoked','forbidden','invalid') NOT NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_qr_validations_date (created_at),
  CONSTRAINT fk_qrv_qr FOREIGN KEY (qr_id) REFERENCES qr_codes(id) ON DELETE SET NULL,
  CONSTRAINT fk_qrv_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL,
  CONSTRAINT fk_qrv_team FOREIGN KEY (team_id) REFERENCES match_teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_qrv_user FOREIGN KEY (validated_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. Fixture de torneos (vinculado a partidos reales)
-- ---------------------------------------------------------------------
CREATE TABLE tournament_matches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tournament_id BIGINT UNSIGNED NOT NULL,
  round_no TINYINT UNSIGNED NOT NULL,
  slot_no TINYINT UNSIGNED NOT NULL,
  home_team_id BIGINT UNSIGNED NULL,
  away_team_id BIGINT UNSIGNED NULL,
  home_score TINYINT UNSIGNED NULL,
  away_score TINYINT UNSIGNED NULL,
  penalty_home TINYINT UNSIGNED NULL,
  penalty_away TINYINT UNSIGNED NULL,
  status ENUM('scheduled','finished','cancelled') NOT NULL DEFAULT 'scheduled',
  winner_team_id BIGINT UNSIGNED NULL,
  match_id BIGINT UNSIGNED NULL,
  scheduled_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tournament_round_slot (tournament_id, round_no, slot_no),
  KEY idx_tm_match (match_id),
  KEY idx_tm_tournament (tournament_id, round_no),
  CONSTRAINT fk_tm_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
  CONSTRAINT fk_tm_home FOREIGN KEY (home_team_id) REFERENCES tournament_teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_tm_away FOREIGN KEY (away_team_id) REFERENCES tournament_teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_tm_winner FOREIGN KEY (winner_team_id) REFERENCES tournament_teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_tm_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 8. Desafíos entre clanes
-- ---------------------------------------------------------------------
CREATE TABLE clan_challenges (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  challenger_clan_id BIGINT UNSIGNED NOT NULL,
  opponent_clan_id BIGINT UNSIGNED NOT NULL,
  proposed_by BIGINT UNSIGNED NOT NULL,
  message VARCHAR(500) NULL,
  proposed_date DATETIME NOT NULL,
  location VARCHAR(150) NOT NULL,
  status ENUM('pending','accepted','rejected','cancelled','completed') NOT NULL DEFAULT 'pending',
  responded_by BIGINT UNSIGNED NULL,
  responded_at DATETIME NULL,
  match_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_challenges_opponent (opponent_clan_id, status),
  KEY idx_challenges_challenger (challenger_clan_id, status),
  CONSTRAINT fk_challenges_challenger FOREIGN KEY (challenger_clan_id) REFERENCES clans(id) ON DELETE CASCADE,
  CONSTRAINT fk_challenges_opponent FOREIGN KEY (opponent_clan_id) REFERENCES clans(id) ON DELETE CASCADE,
  CONSTRAINT fk_challenges_user FOREIGN KEY (proposed_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_challenges_responder FOREIGN KEY (responded_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_challenges_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL,
  CONSTRAINT chk_challenges_distinct CHECK (challenger_clan_id <> opponent_clan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 9. Auditoría y control de intentos de acceso
-- ---------------------------------------------------------------------
CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id BIGINT UNSIGNED NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_user (user_id, created_at),
  KEY idx_audit_action (action, created_at),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE login_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(190) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  success TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_login_attempts (email, ip_address, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Refresh tokens opacos: se guarda solo el hash SHA-256, nunca el token.
-- Rotan en cada uso y se revocan al cerrar sesión o cambiar contraseña.
CREATE TABLE refresh_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_refresh_token_hash (token_hash),
  KEY idx_refresh_user (user_id, revoked_at),
  KEY idx_refresh_expiry (expires_at),
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 10. Vistas de consulta consistente
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_player_stats AS
SELECT
  u.id AS user_id,
  COALESCE(mp.matches_played, 0) AS matches_played,
  COALESCE(ev.goals, 0) AS goals,
  COALESCE(ev.assists, 0) AS assists,
  COALESCE(ev.yellow_cards, 0) AS yellow_cards,
  COALESCE(ev.red_cards, 0) AS red_cards,
  COALESCE(rt.avg_rating, 0) AS avg_rating,
  COALESCE(rt.ratings_count, 0) AS ratings_count,
  COALESCE(res.wins, 0) AS wins,
  COALESCE(res.draws, 0) AS draws,
  COALESCE(res.losses, 0) AS losses,
  ROUND(COALESCE(ev.goals, 0) / NULLIF(mp.matches_played, 0), 2) AS goals_per_match,
  ROUND((COALESCE(ev.goals, 0) + COALESCE(ev.assists, 0)) / NULLIF(mp.matches_played, 0), 2) AS contributions_per_match
FROM users u
LEFT JOIN (
  SELECT mr.user_id, COUNT(*) AS matches_played
  FROM match_registrations mr
  JOIN matches m ON m.id = mr.match_id
  WHERE mr.status = 'confirmed' AND m.status = 'finished'
  GROUP BY mr.user_id
) mp ON mp.user_id = u.id
LEFT JOIN (
  SELECT player_id,
         SUM(kind = 'goal') AS goals,
         SUM(kind = 'assist') AS assists,
         SUM(kind = 'yellow') AS yellow_cards,
         SUM(kind = 'red') AS red_cards
  FROM (
    SELECT player_id, 'goal' AS kind FROM match_events WHERE status = 'validated' AND type = 'goal'
    UNION ALL
    SELECT assist_player_id, 'assist' FROM match_events WHERE status = 'validated' AND type = 'goal' AND assist_player_id IS NOT NULL
    UNION ALL
    SELECT player_id, 'yellow' FROM match_events WHERE status = 'validated' AND type = 'yellow_card'
    UNION ALL
    SELECT player_id, 'red' FROM match_events WHERE status = 'validated' AND type = 'red_card'
  ) e
  GROUP BY player_id
) ev ON ev.player_id = u.id
LEFT JOIN (
  SELECT rated_id, ROUND(AVG(score), 2) AS avg_rating, COUNT(*) AS ratings_count
  FROM ratings GROUP BY rated_id
) rt ON rt.rated_id = u.id
LEFT JOIN (
  SELECT mtm.user_id,
         SUM(CASE WHEN (mt.slot = 1 AND m.home_score > m.away_score) OR (mt.slot = 2 AND m.away_score > m.home_score) THEN 1 ELSE 0 END) AS wins,
         SUM(CASE WHEN m.home_score = m.away_score THEN 1 ELSE 0 END) AS draws,
         SUM(CASE WHEN (mt.slot = 1 AND m.home_score < m.away_score) OR (mt.slot = 2 AND m.away_score < m.home_score) THEN 1 ELSE 0 END) AS losses
  FROM match_team_members mtm
  JOIN match_teams mt ON mt.id = mtm.team_id
  JOIN matches m ON m.id = mtm.match_id
  WHERE m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL AND mt.slot IN (1, 2)
  GROUP BY mtm.user_id
) res ON res.user_id = u.id;

CREATE OR REPLACE VIEW v_player_rating_history AS
SELECT r.rated_id AS user_id, r.match_id, m.title AS match_title, m.match_date,
       ROUND(AVG(r.score), 2) AS avg_score, COUNT(*) AS ratings_count,
       MAX(r.created_at) AS last_rating_at
FROM ratings r
JOIN matches m ON m.id = r.match_id
GROUP BY r.rated_id, r.match_id, m.title, m.match_date;

CREATE OR REPLACE VIEW v_tournament_standings AS
SELECT x.tournament_id, x.team_id,
       SUM(x.played) AS played,
       SUM(x.wins) AS wins,
       SUM(x.draws) AS draws,
       SUM(x.losses) AS losses,
       SUM(x.goals_for) AS goals_for,
       SUM(x.goals_against) AS goals_against,
       SUM(x.goals_for) - SUM(x.goals_against) AS goal_difference,
       SUM(x.wins) * t.points_win + SUM(x.draws) * t.points_draw AS points
FROM (
  SELECT tm.tournament_id, tm.home_team_id AS team_id, 1 AS played,
         (tm.home_score > tm.away_score) AS wins,
         (tm.home_score = tm.away_score) AS draws,
         (tm.home_score < tm.away_score) AS losses,
         tm.home_score AS goals_for, tm.away_score AS goals_against
  FROM tournament_matches tm
  WHERE tm.status = 'finished' AND tm.home_team_id IS NOT NULL AND tm.away_team_id IS NOT NULL
  UNION ALL
  SELECT tm.tournament_id, tm.away_team_id AS team_id, 1 AS played,
         (tm.away_score > tm.home_score) AS wins,
         (tm.away_score = tm.home_score) AS draws,
         (tm.away_score < tm.home_score) AS losses,
         tm.away_score AS goals_for, tm.home_score AS goals_against
  FROM tournament_matches tm
  WHERE tm.status = 'finished' AND tm.home_team_id IS NOT NULL AND tm.away_team_id IS NOT NULL
) x
JOIN tournaments t ON t.id = x.tournament_id
GROUP BY x.tournament_id, x.team_id, t.points_win, t.points_draw;

CREATE OR REPLACE VIEW v_player_h2h AS
SELECT a.user_id AS player_a_id,
       b.user_id AS player_b_id,
       m.id AS match_id,
       m.match_date,
       m.title AS match_title,
       ta.slot AS slot_a,
       tb.slot AS slot_b,
       m.home_score,
       m.away_score,
       CASE
         WHEN (ta.slot = 1 AND m.home_score > m.away_score) OR (ta.slot = 2 AND m.away_score > m.home_score) THEN 'win'
         WHEN m.home_score = m.away_score THEN 'draw'
         ELSE 'loss'
       END AS result_for_a
FROM match_team_members a
JOIN match_team_members b ON b.match_id = a.match_id AND b.user_id <> a.user_id
JOIN match_teams ta ON ta.id = a.team_id
JOIN match_teams tb ON tb.id = b.team_id AND tb.id <> ta.id
JOIN matches m ON m.id = a.match_id
WHERE m.status = 'finished'
  AND m.home_score IS NOT NULL
  AND m.away_score IS NOT NULL
  AND ta.slot IN (1, 2)
  AND tb.slot IN (1, 2)
  AND ta.slot <> tb.slot;
