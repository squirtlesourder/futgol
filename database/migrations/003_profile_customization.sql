-- =====================================================================
-- 003 · Personalización del perfil de jugador
-- Añade campos de presentación deportiva sin romper los perfiles actuales.
-- Idempotente: comprueba information_schema antes de cada ALTER.
-- =====================================================================

SET @ddl := IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_profiles' AND COLUMN_NAME = 'secondary_position'),
  'SELECT 1',
  'ALTER TABLE player_profiles ADD COLUMN secondary_position ENUM(''portero'',''defensa'',''mediocampista'',''delantero'',''polivalente'') NULL AFTER position'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl := IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_profiles' AND COLUMN_NAME = 'nickname'),
  'SELECT 1',
  'ALTER TABLE player_profiles ADD COLUMN nickname VARCHAR(40) NULL AFTER avatar_color'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl := IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_profiles' AND COLUMN_NAME = 'skill_level'),
  'SELECT 1',
  'ALTER TABLE player_profiles ADD COLUMN skill_level ENUM(''principiante'',''intermedio'',''avanzado'',''competitivo'') NOT NULL DEFAULT ''intermedio'' AFTER nickname'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl := IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_profiles' AND COLUMN_NAME = 'availability'),
  'SELECT 1',
  'ALTER TABLE player_profiles ADD COLUMN availability VARCHAR(120) NULL AFTER skill_level'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl := IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_profiles' AND COLUMN_NAME = 'looking_for_team'),
  'SELECT 1',
  'ALTER TABLE player_profiles ADD COLUMN looking_for_team TINYINT(1) NOT NULL DEFAULT 0 AFTER availability'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl := IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_profiles' AND COLUMN_NAME = 'preferred_number'),
  'SELECT 1',
  'ALTER TABLE player_profiles ADD COLUMN preferred_number TINYINT UNSIGNED NULL AFTER looking_for_team'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- MySQL no admite ADD CONSTRAINT IF NOT EXISTS: se comprueba antes.
SET @has_number_check := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'player_profiles'
    AND CONSTRAINT_NAME = 'chk_profiles_number'
);
SET @ddl := IF(
  @has_number_check = 0,
  'ALTER TABLE player_profiles ADD CONSTRAINT chk_profiles_number CHECK (preferred_number IS NULL OR (preferred_number BETWEEN 1 AND 99))',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
