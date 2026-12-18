-- =====================================================================
-- FUTGOOL PLAYER APP - DATOS DEMO
-- Contraseñas:
--   admin@futgool.cl     / Admin123!
--   arbitro@futgool.cl   / Arbitro123!
--   jugador@futgool.cl   / Jugador123!  (jugadores demo)
-- =====================================================================
USE futgool;
SET NAMES utf8mb4;

-- Usuarios ------------------------------------------------------------
INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES
(1,  'Administrador CHIEKURO', 'admin@futgool.cl',    '$2b$12$F4xowAwZ28z8UGmkevICYOfR8BTCmu8gstcoyrz6SOZmKveBjdaH6', 'admin',   '2026-08-01 10:00:00'),
(2,  'Benjamín Mora Torres',   'arbitro@futgool.cl',  '$2b$12$XilXh3YslhVfCmdBU4XDN.hKY3W1U8xWU7X5m0n1DFYXUXvfd6vdq', 'referee', '2026-08-01 10:00:00'),
(3,  'Carlos Fuentes',         'jugador@futgool.cl',  '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:00:00'),
(4,  'Oscar Pichun',           'oscar@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:05:00'),
(5,  'Vicente García',         'vicente@futgool.cl',  '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:10:00'),
(6,  'Matías Rojas',           'matias@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:15:00'),
(7,  'Diego Soto',             'diego@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:20:00'),
(8,  'Felipe Muñoz',           'felipe@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:25:00'),
(9,  'Javier Contreras',       'javier@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:30:00'),
(10, 'Nicolás Vega',           'nicolas@futgool.cl',  '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:35:00'),
(11, 'Álvaro Díaz',            'alvaro@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:40:00'),
(12, 'Sebastián Torres',       'sebastian@futgool.cl','$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:45:00'),
(13, 'Ignacio Herrera',        'ignacio@futgool.cl',  '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:50:00'),
(14, 'Rodrigo Silva',          'rodrigo@futgool.cl',  '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 11:55:00'),
(15, 'Camilo Paredes',         'camilo@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 12:00:00'),
(16, 'Tomás Aguirre',          'tomas@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 12:05:00'),
(17, 'Bruno Salinas',          'bruno@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 12:10:00'),
(18, 'Martín Cáceres',         'martin@futgool.cl',   '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 12:15:00'),
(19, 'Lucas Fuenzalida',       'lucas@futgool.cl',    '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 12:20:00'),
(20, 'Eduardo Navarrete',      'eduardo@futgool.cl',  '$2b$12$QWaU3US9SdckkjWXVVW4x.0WQYsM.HiHocUUzrwTfv4y9cNS7m6/S', 'player',  '2026-08-02 12:25:00');

INSERT INTO player_profiles (user_id, position, dominant_foot, birthdate, height_cm, city, bio, avatar_color) VALUES
(3,  'delantero',      'derecha',    '1998-04-12', 178, 'Santiago',  'Capitán de Los Cóndores. Siempre listo para el próximo partido.', '#B8FF3D'),
(4,  'mediocampista',  'izquierda',  '1997-09-03', 174, 'Santiago',  'Motor del mediocampo, visión de juego y pases filtrados.', '#1FD18A'),
(5,  'defensa',        'derecha',    '1999-01-22', 182, 'Puente Alto','Central ordenado, fuerte en el juego aéreo.', '#3D9BFF'),
(6,  'portero',        'derecha',    '2000-06-15', 185, 'La Florida','Atajadas imposibles y salida rápida con los pies.', '#FFB03D'),
(7,  'mediocampista',  'derecha',    '1996-11-08', 176, 'Santiago',  'Recuperador incansable, juego simple y efectivo.', '#A77BFF'),
(8,  'delantero',      'izquierda',  '2001-02-17', 171, 'Macul',     'Velocidad y definición. Le gusta el uno contra uno.', '#FF6B8A'),
(9,  'defensa',        'izquierda',  '1995-07-30', 180, 'San Miguel','Lateral con recorrido y buen centro.', '#00D4C8'),
(10, 'mediocampista',  'derecha',    '1998-12-05', 173, 'Santiago',  'El cerebro de Barrio Sur. Último pase y llegada al área.', '#FFD84D'),
(11, 'portero',        'ambidiestro','1999-03-19', 183, 'Nunoa',     'Portero de reflejos, especialista en penales.', '#FF8C42'),
(12, 'delantero',      'derecha',    '2000-08-25', 169, 'Santiago',  'Goleador de racha. Vive dentro del área.', '#FF4D6D'),
(13, 'defensa',        'derecha',    '1997-05-14', 177, 'La Cisterna','Marcador aguerrido, no regala ninguna pelota.', '#4DA3FF'),
(14, 'mediocampista',  'izquierda',  '1996-10-01', 175, 'Santiago',  'Técnico y creativo, aparece en los momentos difíciles.', '#B48CFF'),
(15, 'delantero',      'derecha',    '2002-01-09', 168, 'Santiago',  'Joven promesa de Atlético Volcán.', '#B8FF3D'),
(16, 'defensa',        'izquierda',  '1998-03-28', 181, 'San Bernardo','Zaguero zurdo con buen despliegue.', '#1FD18A'),
(17, 'mediocampista',  'derecha',    '2001-09-11', 172, 'Santiago',  'Ida y vuelta permanente.', '#FFB03D'),
(18, 'delantero',      'izquierda',  '1999-12-24', 170, 'Recoleta',  'Extremo eléctrico, le encanta encarar.', '#FF6B8A'),
(19, 'defensa',        'derecha',    '2000-02-02', 179, 'Santiago',  'Defensa versátil, puede jugar de lateral o central.', '#00D4C8'),
(20, 'portero',        'derecha',    '1995-11-16', 186, 'Independencia','Portero experimentado, liderazgo desde el fondo.', '#A77BFF');

-- Clanes --------------------------------------------------------------
INSERT INTO clans (id, name, tag, description, color, is_open, created_by) VALUES
(1, 'Los Cóndores', 'CDR', 'Clan fundador de Futgool. Fútbol, amistad y competencia sana desde el barrio.', '#B8FF3D', 1, 3),
(2, 'Barrio Sur FC', 'BSF', 'La garra del sur de Santiago. Comunidad y desafíos todos los meses.', '#3D9BFF', 1, 9),
(3, 'Atlético Volcán', 'ATV', 'Un clan que juega como un volcán: intensidad y presión los 90 minutos.', '#FF6B8A', 0, 14);

INSERT INTO clan_members (clan_id, user_id, role, status) VALUES
(1,3,'leader','active'),(1,4,'officer','active'),(1,5,'member','active'),(1,6,'member','active'),(1,7,'member','active'),(1,8,'member','active'),(1,19,'member','pending'),
(2,9,'leader','active'),(2,10,'officer','active'),(2,11,'member','active'),(2,12,'member','active'),(2,13,'member','active'),
(3,14,'leader','active'),(3,15,'officer','active'),(3,16,'member','active'),(3,17,'member','active'),(3,18,'member','active');

INSERT INTO clan_posts (clan_id, user_id, content, created_at) VALUES
(1,3,'¡Buen triunfo el sábado! Esta semana entrenamos el jueves a las 20:00 en la cancha 2.','2026-10-12 10:15:00'),
(1,5,'Llevo los petos nuevos. Nos vemos.','2026-10-12 11:02:00'),
(2,9,'Subimos al segundo lugar de la Copa CHIEKURO. ¡Vamos Barrio Sur!','2026-10-13 18:40:00'),
(2,10,'Gran partido de todos. El próximo desafío es nuestro.','2026-10-13 19:05:00'),
(3,14,'Entrenamiento confirmado para el martes. No falten.','2026-10-14 09:20:00');

-- Torneo -------------------------------------------------------------
INSERT INTO tournaments (id, name, description, format, status, max_teams, team_size, points_win, points_draw, start_date, end_date, location, rules, created_by) VALUES
(1, 'Copa CHIEKURO 2026', 'Primera copa oficial de la comunidad Futgool. Formato todos contra todos a una rueda.', 'league', 'in_progress', 8, 4, 3, 1, '2026-09-12', '2026-11-15', 'Complejo Deportivo La Pintana', 'Fair play obligatorio. Cada equipo presenta 4 jugadores. Victoria 3 puntos, empate 1. Desempate: diferencia de goles, goles a favor y enfrentamiento directo.', 1);

INSERT INTO tournament_teams (id, tournament_id, name, clan_id, captain_id, color) VALUES
(1,1,'Los Cóndores',1,3,'#B8FF3D'),
(2,1,'Barrio Sur FC',2,9,'#3D9BFF'),
(3,1,'Deportivo Andes',NULL,7,'#FFB03D'),
(4,1,'Atlético Volcán',3,14,'#FF6B8A');

INSERT INTO tournament_team_members (team_id, user_id) VALUES
(1,3),(1,4),(1,5),(1,6),
(2,9),(2,10),(2,11),(2,12),
(3,7),(3,8),(3,13),(3,14),
(4,15),(4,16),(4,17),(4,18);

-- Partidos ------------------------------------------------------------
INSERT INTO matches (id, title, description, match_date, location, max_players, team_size, status, home_score, away_score, organizer_id, referee_id, tournament_id, registration_closes_at, finished_at) VALUES
(1,'Pichanga del viernes','Partido abierto de la comunidad. Nivel intermedio, se juega con petos.','2026-09-04 20:00:00','Cancha El Vergel, Santiago',14,7,'finished',4,3,3,2,NULL,'2026-09-04 18:00:00','2026-09-04 21:45:00'),
(2,'Clásico de barrio','Revancha del mes. Los equipos se arman en cancha.','2026-09-18 20:30:00','Cancha Los Aromos, Ñuñoa',14,7,'finished',2,2,4,2,NULL,'2026-09-18 18:30:00','2026-09-18 22:15:00'),
(3,'Partido de revancha','Cierre de la serie mensual. Habrá árbitro y planilla oficial.','2026-10-02 21:00:00','Complejo La Pintana',14,7,'finished',5,1,5,2,NULL,'2026-10-02 19:00:00','2026-10-02 22:50:00'),
(4,'Pichanga sábado','Partido de fin de semana con equipos ya balanceados por rating.','2026-10-31 18:00:00','Cancha El Vergel, Santiago',14,7,'scheduled',NULL,NULL,3,2,NULL,'2026-10-31 16:00:00',NULL),
(5,'Futgool Night','Partido nocturno para estrenar la app. Cupos limitados.','2026-11-06 21:00:00','Complejo Deportivo La Pintana',12,6,'scheduled',NULL,NULL,4,NULL,NULL,'2026-11-06 19:00:00',NULL),
(6,'Copa CHIEKURO · Fecha 1 · Los Cóndores vs Barrio Sur FC','Partido oficial de la Copa CHIEKURO 2026.','2026-09-12 18:00:00','Complejo Deportivo La Pintana',8,4,'finished',3,1,1,2,1,'2026-09-12 16:00:00','2026-09-12 19:10:00'),
(7,'Copa CHIEKURO · Fecha 1 · Deportivo Andes vs Atlético Volcán','Partido oficial de la Copa CHIEKURO 2026.','2026-09-12 20:00:00','Complejo Deportivo La Pintana',8,4,'finished',2,2,1,2,1,'2026-09-12 18:00:00','2026-09-12 21:10:00'),
(8,'Copa CHIEKURO · Fecha 2 · Los Cóndores vs Deportivo Andes','Partido oficial de la Copa CHIEKURO 2026.','2026-10-10 18:00:00','Complejo Deportivo La Pintana',8,4,'finished',1,0,1,2,1,'2026-10-10 16:00:00','2026-10-10 19:05:00'),
(9,'Copa CHIEKURO · Fecha 2 · Barrio Sur FC vs Atlético Volcán','Partido oficial de la Copa CHIEKURO 2026.','2026-10-10 20:00:00','Complejo Deportivo La Pintana',8,4,'finished',4,2,1,2,1,'2026-10-10 18:00:00','2026-10-10 21:15:00'),
(10,'Copa CHIEKURO · Fecha 3 · Los Cóndores vs Atlético Volcán','Partido oficial de la Copa CHIEKURO 2026.','2026-11-08 18:00:00','Complejo Deportivo La Pintana',8,4,'scheduled',NULL,NULL,1,2,1,'2026-11-08 16:00:00',NULL),
(11,'Copa CHIEKURO · Fecha 3 · Barrio Sur FC vs Deportivo Andes','Partido oficial de la Copa CHIEKURO 2026.','2026-11-08 20:00:00','Complejo Deportivo La Pintana',8,4,'scheduled',NULL,NULL,1,2,1,'2026-11-08 16:00:00',NULL);

INSERT INTO tournament_matches (id, tournament_id, round_no, slot_no, home_team_id, away_team_id, home_score, away_score, status, winner_team_id, match_id, scheduled_at) VALUES
(1,1,1,1,1,2,3,1,'finished',1,6,'2026-09-12 18:00:00'),
(2,1,1,2,3,4,2,2,'finished',NULL,7,'2026-09-12 20:00:00'),
(3,1,2,1,1,3,1,0,'finished',1,8,'2026-10-10 18:00:00'),
(4,1,2,2,2,4,4,2,'finished',2,9,'2026-10-10 20:00:00'),
(5,1,3,1,1,4,NULL,NULL,'scheduled',NULL,10,'2026-11-08 18:00:00'),
(6,1,3,2,2,3,NULL,NULL,'scheduled',NULL,11,'2026-11-08 20:00:00');

-- Equipos de partido --------------------------------------------------
INSERT INTO match_teams (id, match_id, name, color, slot, captain_id, checked_in_at) VALUES
(1,1,'Cóndores FC','#B8FF3D',1,3,'2026-09-04 19:40:00'),
(2,1,'Barrio Sur','#3D9BFF',2,10,'2026-09-04 19:42:00'),
(3,2,'Equipo A','#B8FF3D',1,3,'2026-09-18 20:10:00'),
(4,2,'Equipo B','#FF6B8A',2,8,'2026-09-18 20:12:00'),
(5,3,'Revancha A','#1FD18A',1,4,'2026-10-02 20:40:00'),
(6,3,'Revancha B','#FFB03D',2,3,'2026-10-02 20:41:00'),
(7,6,'Los Cóndores','#B8FF3D',1,3,'2026-09-12 17:40:00'),
(8,6,'Barrio Sur FC','#3D9BFF',2,9,'2026-09-12 17:42:00'),
(9,7,'Deportivo Andes','#FFB03D',1,7,'2026-09-12 19:40:00'),
(10,7,'Atlético Volcán','#FF6B8A',2,14,'2026-09-12 19:41:00'),
(11,8,'Los Cóndores','#B8FF3D',1,3,'2026-10-10 17:40:00'),
(12,8,'Deportivo Andes','#FFB03D',2,7,'2026-10-10 17:42:00'),
(13,9,'Barrio Sur FC','#3D9BFF',1,9,'2026-10-10 19:40:00'),
(14,9,'Atlético Volcán','#FF6B8A',2,14,'2026-10-10 19:41:00'),
(15,4,'Cóndores FC','#B8FF3D',1,3,NULL),
(16,4,'Barrio Sur','#3D9BFF',2,10,NULL),
(17,10,'Los Cóndores','#B8FF3D',1,3,NULL),
(18,10,'Atlético Volcán','#FF6B8A',2,14,NULL),
(19,11,'Barrio Sur FC','#3D9BFF',1,9,NULL),
(20,11,'Deportivo Andes','#FFB03D',2,7,NULL);

INSERT INTO match_team_members (match_id, team_id, user_id) VALUES
(1,1,3),(1,1,4),(1,1,5),(1,1,6),(1,1,7),(1,1,8),(1,1,9),
(1,2,10),(1,2,11),(1,2,12),(1,2,13),(1,2,14),(1,2,15),(1,2,16),
(2,3,3),(2,3,6),(2,3,9),(2,3,12),(2,3,15),(2,3,4),(2,3,7),
(2,4,5),(2,4,8),(2,4,11),(2,4,14),(2,4,16),(2,4,10),(2,4,13),
(3,5,4),(3,5,5),(3,5,6),(3,5,8),(3,5,10),(3,5,12),(3,5,14),
(3,6,3),(3,6,7),(3,6,9),(3,6,11),(3,6,13),(3,6,15),(3,6,16),
(6,7,3),(6,7,4),(6,7,5),(6,7,6),(6,8,9),(6,8,10),(6,8,11),(6,8,12),
(7,9,7),(7,9,8),(7,9,13),(7,9,14),(7,10,15),(7,10,16),(7,10,17),(7,10,18),
(8,11,3),(8,11,4),(8,11,5),(8,11,6),(8,12,7),(8,12,8),(8,12,13),(8,12,14),
(9,13,9),(9,13,10),(9,13,11),(9,13,12),(9,14,15),(9,14,16),(9,14,17),(9,14,18),
(4,15,3),(4,15,4),(4,15,5),(4,15,6),(4,15,7),(4,15,8),(4,15,9),
(4,16,10),(4,16,11),(4,16,12),(4,16,13),(4,16,14),(4,16,15),(4,16,16),
(10,17,3),(10,17,4),(10,17,5),(10,17,6),(10,18,15),(10,18,16),(10,18,17),(10,18,18),
(11,19,9),(11,19,10),(11,19,11),(11,19,12),(11,20,7),(11,20,8),(11,20,13),(11,20,14);

-- Inscripciones: todos los integrantes de equipos quedan confirmados.
INSERT INTO match_registrations (match_id, user_id, status, preferred_position, checked_in, checked_in_at)
SELECT mtm.match_id, mtm.user_id, 'confirmed', COALESCE(pp.position,'polivalente'),
       IF(m.status = 'finished', 1, 0), IF(m.status = 'finished', m.match_date, NULL)
FROM match_team_members mtm
JOIN matches m ON m.id = mtm.match_id
LEFT JOIN player_profiles pp ON pp.user_id = mtm.user_id;

-- Inscripciones adicionales para el partido 5 (sin equipos aún).
INSERT INTO match_registrations (match_id, user_id, status, preferred_position) VALUES
(5,3,'confirmed','delantero'),(5,4,'confirmed','mediocampista'),(5,5,'confirmed','defensa'),
(5,6,'confirmed','portero'),(5,9,'confirmed','defensa'),(5,10,'confirmed','mediocampista'),
(5,11,'confirmed','portero'),(5,12,'confirmed','delantero'),(5,15,'confirmed','delantero'),
(5,16,'confirmed','defensa'),(5,17,'confirmed','mediocampista'),(5,18,'confirmed','delantero'),
(5,19,'waitlist','defensa'),(5,20,'waitlist','portero');

-- Lista de espera del partido 4 (ya tiene 14 confirmados).
INSERT INTO match_registrations (match_id, user_id, status, preferred_position) VALUES
(4,19,'waitlist','defensa'),(4,20,'waitlist','portero');

-- Eventos -------------------------------------------------------------
INSERT INTO match_events (match_id, team_id, player_id, assist_player_id, type, minute, status, created_by, validated_by, validated_at) VALUES
(1,1,3,4,'goal',12,'validated',2,2,'2026-09-04 22:00:00'),
(1,2,10,12,'goal',20,'validated',2,2,'2026-09-04 22:00:00'),
(1,1,8,7,'goal',33,'validated',2,2,'2026-09-04 22:00:00'),
(1,2,12,10,'goal',45,'validated',2,2,'2026-09-04 22:00:00'),
(1,1,9,3,'goal',58,'validated',2,2,'2026-09-04 22:00:00'),
(1,2,15,14,'goal',70,'validated',2,2,'2026-09-04 22:00:00'),
(1,1,3,8,'goal',82,'validated',2,2,'2026-09-04 22:00:00'),
(1,1,5,NULL,'yellow_card',40,'validated',2,2,'2026-09-04 22:00:00'),
(1,2,11,NULL,'yellow_card',55,'validated',2,2,'2026-09-04 22:00:00'),
(1,2,13,NULL,'red_card',88,'validated',2,2,'2026-09-04 22:00:00'),
(2,3,12,3,'goal',18,'validated',2,2,'2026-09-18 22:30:00'),
(2,3,15,6,'goal',52,'validated',2,2,'2026-09-18 22:30:00'),
(2,4,5,10,'goal',35,'validated',2,2,'2026-09-18 22:30:00'),
(2,4,8,14,'goal',77,'validated',2,2,'2026-09-18 22:30:00'),
(2,3,9,NULL,'yellow_card',63,'validated',2,2,'2026-09-18 22:30:00'),
(2,4,11,NULL,'yellow_card',81,'validated',2,2,'2026-09-18 22:30:00'),
(3,5,4,6,'goal',8,'validated',2,2,'2026-10-02 23:10:00'),
(3,5,8,10,'goal',21,'validated',2,2,'2026-10-02 23:10:00'),
(3,5,10,12,'goal',44,'validated',2,2,'2026-10-02 23:10:00'),
(3,5,12,14,'goal',66,'validated',2,2,'2026-10-02 23:10:00'),
(3,5,14,4,'goal',79,'validated',2,2,'2026-10-02 23:10:00'),
(3,6,3,7,'goal',31,'validated',2,2,'2026-10-02 23:10:00'),
(3,6,7,NULL,'yellow_card',58,'validated',2,2,'2026-10-02 23:10:00'),
(3,6,13,NULL,'yellow_card',84,'validated',2,2,'2026-10-02 23:10:00'),
(6,7,3,4,'goal',14,'validated',2,2,'2026-09-12 19:30:00'),
(6,7,4,3,'goal',29,'validated',2,2,'2026-09-12 19:30:00'),
(6,7,5,6,'goal',61,'validated',2,2,'2026-09-12 19:30:00'),
(6,8,10,9,'goal',47,'validated',2,2,'2026-09-12 19:30:00'),
(6,8,9,NULL,'yellow_card',70,'validated',2,2,'2026-09-12 19:30:00'),
(7,9,7,8,'goal',11,'validated',2,2,'2026-09-12 21:30:00'),
(7,9,14,13,'goal',55,'validated',2,2,'2026-09-12 21:30:00'),
(7,10,15,16,'goal',23,'validated',2,2,'2026-09-12 21:30:00'),
(7,10,16,15,'goal',74,'validated',2,2,'2026-09-12 21:30:00'),
(7,9,13,NULL,'yellow_card',40,'validated',2,2,'2026-09-12 21:30:00'),
(7,10,18,NULL,'yellow_card',66,'validated',2,2,'2026-09-12 21:30:00'),
(8,11,4,3,'goal',38,'validated',2,2,'2026-10-10 19:25:00'),
(8,12,8,NULL,'yellow_card',72,'validated',2,2,'2026-10-10 19:25:00'),
(8,12,13,NULL,'yellow_card',80,'validated',2,2,'2026-10-10 19:25:00'),
(9,13,9,10,'goal',9,'validated',2,2,'2026-10-10 21:35:00'),
(9,13,10,12,'goal',26,'validated',2,2,'2026-10-10 21:35:00'),
(9,13,11,9,'goal',49,'validated',2,2,'2026-10-10 21:35:00'),
(9,13,12,10,'goal',68,'validated',2,2,'2026-10-10 21:35:00'),
(9,14,15,17,'goal',33,'validated',2,2,'2026-10-10 21:35:00'),
(9,14,17,18,'goal',57,'validated',2,2,'2026-10-10 21:35:00'),
(9,13,11,NULL,'yellow_card',44,'validated',2,2,'2026-10-10 21:35:00'),
(9,14,16,NULL,'yellow_card',62,'validated',2,2,'2026-10-10 21:35:00'),
(9,14,18,NULL,'red_card',86,'validated',2,2,'2026-10-10 21:35:00');

-- Evaluaciones demo: cada jugador evalúa a 3 compañeros por partido finalizado.
INSERT INTO ratings (match_id, rater_id, rated_id, score, comment)
SELECT a.match_id, a.user_id, b.user_id,
       3 + MOD(a.user_id * 3 + b.user_id + a.match_id, 3),
       CASE WHEN MOD(a.user_id + b.user_id + a.match_id, 5) = 0
            THEN 'Buen partido, mucha entrega y buen compañerismo.' ELSE NULL END
FROM match_team_members a
JOIN match_team_members b ON b.match_id = a.match_id AND b.team_id = a.team_id AND b.user_id <> a.user_id
JOIN matches m ON m.id = a.match_id AND m.status = 'finished'
WHERE MOD(CAST(b.user_id AS SIGNED) - CAST(a.user_id AS SIGNED) + 50, 7) < 3;

-- Algunas evaluaciones entre rivales (Head-to-Head).
INSERT INTO ratings (match_id, rater_id, rated_id, score, comment)
SELECT a.match_id, a.user_id, b.user_id,
       3 + MOD(a.user_id + b.user_id, 3),
       'Buen rival, partido intenso y limpio.'
FROM match_team_members a
JOIN match_team_members b ON b.match_id = a.match_id AND b.team_id <> a.team_id
JOIN matches m ON m.id = a.match_id AND m.status = 'finished'
WHERE MOD(a.user_id + b.user_id + a.match_id, 13) = 0;

-- Desafío entre clanes pendiente.
INSERT INTO clan_challenges (challenger_clan_id, opponent_clan_id, proposed_by, message, proposed_date, location, status) VALUES
(1,2,3,'Les proponemos un duelo amistoso para cerrar el mes. Llevamos árbitro y planilla oficial.','2026-11-22 19:00:00','Cancha El Vergel, Santiago','pending');

-- Ajuste de AUTO_INCREMENT posterior a IDs explícitos.
ALTER TABLE users AUTO_INCREMENT = 21;
ALTER TABLE matches AUTO_INCREMENT = 12;
ALTER TABLE match_teams AUTO_INCREMENT = 21;
ALTER TABLE tournament_teams AUTO_INCREMENT = 5;
ALTER TABLE clans AUTO_INCREMENT = 4;
