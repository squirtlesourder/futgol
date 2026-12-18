-- =====================================================================
-- 004 · Jugadores demo adicionales para probar la paginación
-- =====================================================================
-- Agrega 16 perfiles para que el directorio supere los 20 jugadores y
-- muestre la segunda página. Es idempotente: se puede ejecutar dos veces.
-- Contraseña de todos: Jugador123!
-- =====================================================================
USE futgool;
SET NAMES utf8mb4;

INSERT IGNORE INTO users (name, email, password_hash, role, is_active, created_at) VALUES
('Valentina Reyes',   'valentina.reyes@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:00:00'),
('Ignacia Cortés',    'ignacia.cortes@futgool.cl',     '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:05:00'),
('Fernanda López',    'fernanda.lopez@futgool.cl',     '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:10:00'),
('Catalina Méndez',   'catalina.mendez@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:15:00'),
('Constanza Rivas',   'constanza.rivas@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:20:00'),
('Josefa Herrera',    'josefa.herrera@futgool.cl',     '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:25:00'),
('Antonia Silva',     'antonia.silva@futgool.cl',      '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:30:00'),
('Martina Fuentes',   'martina.fuentes@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:35:00'),
('Vicente Araya',     'vicente.araya@futgool.cl',      '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:40:00'),
('Lautaro Medina',    'lautaro.medina@futgool.cl',     '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:45:00'),
('Gaspar Rojas',      'gaspar.rojas@futgool.cl',       '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:50:00'),
('Emilio Vargas',     'emilio.vargas@futgool.cl',      '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 10:55:00'),
('Maximiliano Soto',  'maximiliano.soto@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 11:00:00'),
('Agustín Pérez',     'agustin.perez@futgool.cl',      '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 11:05:00'),
('Renato Castro',     'renato.castro@futgool.cl',      '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 11:10:00'),
('Fabián Morales',    'fabian.morales@futgool.cl',     '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player', 1, '2026-11-20 11:15:00');

INSERT IGNORE INTO player_profiles (
  user_id, position, secondary_position, dominant_foot, birthdate, height_cm, weight_kg,
  city, bio, avatar_color, nickname, skill_level, availability, looking_for_team, preferred_number
)
SELECT
  u.id, d.position, d.secondary_position, d.dominant_foot, d.birthdate, d.height_cm, d.weight_kg,
  d.city, d.bio, d.avatar_color, d.nickname, d.skill_level, d.availability, d.looking_for_team, d.preferred_number
FROM users u
JOIN (
  SELECT 'valentina.reyes@futgool.cl'  AS email, 'delantero'     AS position, 'mediocampista' AS secondary_position,
         'derecha'    AS dominant_foot, '1999-03-14' AS birthdate, 167 AS height_cm, 58.40 AS weight_kg,
         'Ñuñoa'      AS city, 'Delantera rápida, define con ambas piernas y ataca el espacio.' AS bio,
         '#B8FF3D'    AS avatar_color, 'Vale'  AS nickname, 'avanzado'      AS skill_level,
         'Lun/Mié/Vie 19:00-22:00' AS availability, 1 AS looking_for_team, 9 AS preferred_number
  UNION ALL SELECT 'ignacia.cortes@futgool.cl',  'mediocampista', 'defensa',       'izquierda',  '1998-07-21', 163, 55.20, 'Providencia', 'Volante creativa, pase filtrado y llegada al área rival.', '#FF6B8A', 'Nachi', 'intermedio',  'Mar/Jue 20:00-23:00', 1, 10
  UNION ALL SELECT 'fernanda.lopez@futgool.cl',  'portero',       'polivalente',   'derecha',    '2000-11-02', 170, 62.00, 'La Reina',    'Portera segura en el uno contra uno y con buen saque.', '#FFB03D', 'Fer',   'avanzado',    'Sáb/Dom 10:00-14:00', 1,  1
  UNION ALL SELECT 'catalina.mendez@futgool.cl', 'defensa',       'mediocampista', 'derecha',    '1996-05-09', 172, 63.50, 'Macul',       'Central ordenada, fuerte en el juego aéreo y salida clara.', '#5FB4FF', 'Cata',  'intermedio',  'Lun/Mié 20:00-23:00', 0,  4
  UNION ALL SELECT 'constanza.rivas@futgool.cl', 'delantero',     'mediocampista', 'izquierda',  '2001-09-18', 165, 56.80, 'San Miguel',  'Extremo eléctrica, encara y genera ventajas en banda.', '#B795FF', 'Coni',  'competitivo', 'Mar/Vie 19:00-22:00', 1, 11
  UNION ALL SELECT 'josefa.herrera@futgool.cl',  'mediocampista', 'delantero',     'derecha',    '1997-12-30', 168, 59.10, 'La Florida',  'Mediapunta con visión y disparo de media distancia.', '#00D4C8', 'Jo',    'avanzado',    'Mié/Sáb 18:00-22:00', 1,  8
  UNION ALL SELECT 'antonia.silva@futgool.cl',   'defensa',       'portero',       'izquierda',  '1999-08-12', 174, 64.30, 'Puente Alto', 'Lateral zurda con recorrido, buen centro y quite firme.', '#B8FF3D', 'Anto',  'intermedio',  'Lun/Jue 19:00-22:00', 0,  3
  UNION ALL SELECT 'martina.fuentes@futgool.cl', 'portero',       'defensa',       'derecha',    '2002-02-25', 169, 60.70, 'Ñuñoa',       'Portera joven, reflejos rápidos y liderazgo desde el fondo.', '#FF8C42', 'Marti', 'intermedio',  'Sáb/Dom 09:00-13:00', 1, 12
  UNION ALL SELECT 'vicente.araya@futgool.cl',   'delantero',     'mediocampista', 'derecha',    '1998-01-17', 180, 75.20, 'Santiago',    'Delantero de área, buen juego de espaldas y definición.', '#3D9BFF', 'Vicho', 'avanzado',    'Mar/Jue 20:00-23:00', 0,  9
  UNION ALL SELECT 'lautaro.medina@futgool.cl',  'mediocampista', 'defensa',       'izquierda',  '1996-06-04', 176, 72.80, 'Recoleta',    'Recuperador zurdo, salida limpia desde el fondo.', '#A77BFF', 'Lauti', 'competitivo', 'Lun/Mié/Vie 19:30-22:30', 1, 5
  UNION ALL SELECT 'gaspar.rojas@futgool.cl',    'defensa',       'delantero',     'derecha',    '1999-10-23', 183, 78.00, 'Independencia','Central fuerte, va bien al cruce y al ataque aéreo.', '#FFD84D', 'Gasp',  'intermedio',  'Sáb/Dom 11:00-15:00', 0,  6
  UNION ALL SELECT 'emilio.vargas@futgool.cl',   'portero',       'polivalente',   'ambidiestro','1997-04-08', 187, 81.50, 'La Cisterna', 'Portero experimentado, ordena la línea defensiva.', '#00D4C8', 'Emi',   'avanzado',    'Mar/Vie 20:00-23:00', 1,  1
  UNION ALL SELECT 'maximiliano.soto@futgool.cl','delantero',     'defensa',       'derecha',    '2000-12-11', 178, 74.60, 'San Bernardo','Delantero potente, presiona y define dentro del área.', '#FF6B8A', 'Max',   'intermedio',  'Lun/Jue 19:00-22:00', 1,  7
  UNION ALL SELECT 'agustin.perez@futgool.cl',   'mediocampista', 'delantero',     'derecha',    '1995-09-27', 175, 71.30, 'Providencia', 'Volante de llegada, aparece en el área rival.', '#B8FF3D', 'Agus',  'avanzado',    'Mié/Sáb 18:00-21:00', 0, 10
  UNION ALL SELECT 'renato.castro@futgool.cl',   'defensa',       'mediocampista', 'izquierda',  '2001-07-06', 181, 76.40, 'Ñuñoa',       'Lateral izquierdo con buen despliegue y temperamento.', '#5FB4FF', 'Rena',  'intermedio',  'Mar/Jue 20:00-23:00', 1,  2
  UNION ALL SELECT 'fabian.morales@futgool.cl',  'portero',       'delantero',     'derecha',    '1998-03-03', 184, 79.80, 'El Bosque',   'Portero con buen juego aéreo y salida rápida.', '#FFB03D', 'Fabi',  'principiante','Sáb/Dom 10:00-13:00', 1, 12
) AS d ON d.email = u.email;
