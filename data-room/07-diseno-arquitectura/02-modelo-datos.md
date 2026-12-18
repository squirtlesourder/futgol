# Modelo de datos

**Proyecto:** Futgool Player App — CHIEKURO  
**Motor:** MySQL 8 / MariaDB 10.4+  
**Esquema:** `database/01_schema.sql`  
**Datos demo:** `database/02_seed.sql`  
**Volumen:** 21 tablas, 4 vistas.

> Este documento describe el modelo en texto y tablas. **El diagrama relacional debe dibujarlo un integrante del equipo**; no se incluye una imagen generada por IA. La especificación para dibujarlo está en `04-especificacion-diagramas.md`.

---

## 1. Convenciones

- Motor InnoDB, `utf8mb4`, `utf8mb4_unicode_ci`.
- Claves primarias `BIGINT UNSIGNED AUTO_INCREMENT`, salvo tablas 1:1 como `player_profiles` (`user_id`).
- Fechas `DATETIME` o `DATE`; importes no aplican.
- Booleanos con `TINYINT(1)`.
- Borrado explícito: `CASCADE` para dependencias, `SET NULL` para referencias históricas y `RESTRICT` para creadores.
- Datos sensibles: `password_hash` (bcrypt) y `token_hash` (SHA-256). Nunca se guardan contraseñas, tokens QR ni refresh tokens en claro.
- JSON solo en `matches.balance_meta` y `audit_logs.details`.

---

## 2. Grupos de tablas

### 2.1 Identidad y acceso

| Tabla | Propósito | Columnas clave | Reglas |
|---|---|---|---|
| `users` | Cuenta, rol y estado | `id`, `name`, `email`, `password_hash`, `role`, `is_active`, `last_login_at` | `email` único; rol `player/referee/admin`; índices por rol y estado |
| `player_profiles` | Ficha deportiva 1:1 | `user_id`, `position`, `secondary_position`, `dominant_foot`, `birthdate`, `height_cm`, `weight_kg`, `city`, `bio`, `avatar_color`, `nickname`, `skill_level`, `availability`, `looking_for_team`, `preferred_number` | PK/FK `user_id`; checks de altura 100–250, peso 30–250 y dorsal 1–99 |
| `refresh_tokens` | Sesiones JWT | `id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `ip_address`, `user_agent` | `token_hash` único; hash SHA-256; revocación lógica |
| `login_attempts` | Anti fuerza bruta | `id`, `email`, `ip_address`, `success`, `created_at` | Índice para la ventana de 15 minutos |

### 2.2 Comunidad

| Tabla | Propósito | Columnas clave | Reglas |
|---|---|---|---|
| `clans` | Clan | `id`, `name`, `tag`, `description`, `color`, `is_open`, `created_by` | `name` y `tag` únicos; creador con `RESTRICT` |
| `clan_members` | Pertenencia y rol | `id`, `clan_id`, `user_id`, `role`, `status`, `joined_at` | Único `(clan_id, user_id)`; rol `leader/officer/member`; estado `pending/active/rejected` |
| `clan_posts` | Muro | `id`, `clan_id`, `user_id`, `content`, `created_at` | Contenido 2–1000; índice por clan y fecha |
| `clan_challenges` | Desafío entre clanes | `id`, `challenger_clan_id`, `opponent_clan_id`, `status`, `match_id`, `created_by`, `created_at` | Clanes distintos; al aceptar enlaza un partido |

### 2.3 Torneos

| Tabla | Propósito | Columnas clave | Reglas |
|---|---|---|---|
| `tournaments` | Torneo | `id`, `name`, `description`, `format`, `status`, `max_teams`, `team_size`, `points_win`, `points_draw`, `start_date`, `end_date`, `location`, `rules`, `created_by`, `champion_team_id` | `name` único; formato `league/knockout`; estado `draft/open/in_progress/finished/cancelled`; cupo 2–32; tamaño 1–20 |
| `tournament_teams` | Equipo inscrito | `id`, `tournament_id`, `name`, `clan_id`, `captain_id`, `color` | Nombre único por torneo; un clan por torneo; capitán con `RESTRICT` |
| `tournament_team_members` | Plantilla | `id`, `team_id`, `user_id`, `joined_at` | Único `(team_id, user_id)` |
| `tournament_matches` | Fixture / cuadro | `id`, `tournament_id`, `round_no`, `slot_no`, `home_team_id`, `away_team_id`, `home_score`, `away_score`, `penalties_home`, `penalties_away`, `winner_team_id`, `match_id` | Único `(tournament_id, round_no, slot_no)`; enlaza al partido real |

### 2.4 Partidos

| Tabla | Propósito | Columnas clave | Reglas |
|---|---|---|---|
| `matches` | Partido | `id`, `title`, `description`, `match_date`, `location`, `capacity`, `team_size`, `status`, `home_score`, `away_score`, `organizer_id`, `referee_id`, `tournament_id`, `registration_closes_at`, `balance_meta` | Estado `scheduled/in_progress/finished/cancelled`; cupos 2–40; equipo 1–20; organizador `RESTRICT`; árbitro `SET NULL` |
| `match_registrations` | Inscripción | `id`, `match_id`, `user_id`, `status`, `preferred_position`, `checked_in`, `registered_at` | Único `(match_id, user_id)`; estado `confirmed/waitlist/cancelled` |
| `match_teams` | Equipo del partido | `id`, `match_id`, `slot`, `name`, `color`, `captain_id`, `checked_in` | Único `(match_id, slot)`; slot 1–4 |
| `match_team_members` | Jugador asignado | `id`, `match_id`, `team_id`, `user_id` | Único `(match_id, user_id)`; impide dos equipos en el mismo partido |
| `match_events` | Goles y tarjetas | `id`, `match_id`, `team_id`, `player_id`, `assist_id`, `type`, `minute`, `status`, `created_by`, `validated_by`, `validated_at` | Tipo `goal/yellow_card/red_card/own_goal`; minuto 0–130; estado `pending/validated/rejected`; asistente distinto del autor |
| `ratings` | Evaluación 1–5 | `id`, `match_id`, `rater_id`, `rated_id`, `score`, `comment`, `created_at` | Único `(match_id, rater_id, rated_id)`; score 1–5; sin autoevaluación |

### 2.5 Asistencia QR

| Tabla | Propósito | Columnas clave | Reglas |
|---|---|---|---|
| `qr_codes` | Código por equipo | `id`, `match_id`, `team_id`, `token_hash`, `token_prefix`, `expires_at`, `used_at`, `revoked_at`, `created_by` | `token_hash` único; token en claro solo se devuelve al generar |
| `qr_validations` | Bitácora de intentos | `id`, `qr_id`, `match_id`, `team_id`, `validated_by`, `result`, `ip_address`, `user_agent`, `created_at` | Resultado `success/expired/already_used/revoked/forbidden/invalid`; referencias históricas con `SET NULL` |

### 2.6 Control y auditoría

| Tabla | Propósito | Columnas clave | Reglas |
|---|---|---|---|
| `audit_logs` | Acciones sensibles | `id`, `user_id`, `action`, `entity_type`, `entity_id`, `details`, `ip_address`, `created_at` | Detalle JSON; consultable por admin |

`refresh_tokens` y `login_attempts` también cumplen fines de control, pero se documentan en **2.1 Identidad y acceso** para no duplicar el conteo de tablas.

---

## 3. Relaciones

| Relación | Cardinalidad | Implementación | Borrado |
|---|---|---|---|
| `users` — `player_profiles` | 1 — 0..1 | PK/FK `user_id` | `CASCADE` |
| `users` — `refresh_tokens` | 1 — N | FK `user_id` | `CASCADE` |
| `users` — `login_attempts` | 1 — N (por email/IP) | Sin FK, por email | Histórico |
| `users` — `clans` | 1 — N (creador) | FK `created_by` | `RESTRICT` |
| `clans` — `clan_members` | 1 — N | FK `clan_id` | `CASCADE` |
| `users` — `clan_members` | 1 — N | FK `user_id` | `CASCADE` |
| `clans` — `clan_posts` | 1 — N | FK `clan_id` | `CASCADE` |
| `users` — `clan_posts` | 1 — N | FK `user_id` | `CASCADE` |
| `clans` — `clan_challenges` | 1 — N (retador y rival) | Dos FK a `clans` | `CASCADE` |
| `clan_challenges` — `matches` | 0..1 — 1 | FK `match_id` | `SET NULL` |
| `tournaments` — `tournament_teams` | 1 — N | FK `tournament_id` | `CASCADE` |
| `clans` — `tournament_teams` | 0..1 — N | FK `clan_id` | `SET NULL` |
| `users` — `tournament_teams` | 1 — N (capitán) | FK `captain_id` | `RESTRICT` |
| `tournament_teams` — `tournament_team_members` | 1 — N | FK `team_id` | `CASCADE` |
| `users` — `tournament_team_members` | 1 — N | FK `user_id` | `CASCADE` |
| `tournaments` — `tournament_matches` | 1 — N | FK `tournament_id` | `CASCADE` |
| `tournament_matches` — `matches` | 0..1 — 1 | FK `match_id` | `SET NULL` |
| `users` — `matches` | 1 — N (organizador) | FK `organizer_id` | `RESTRICT` |
| `users` — `matches` | 0..1 — N (árbitro) | FK `referee_id` | `SET NULL` |
| `matches` — `match_registrations` | 1 — N | FK `match_id` | `CASCADE` |
| `users` — `match_registrations` | 1 — N | FK `user_id` | `CASCADE` |
| `matches` — `match_teams` | 1 — N | FK `match_id` | `CASCADE` |
| `match_teams` — `match_team_members` | 1 — N | FK `team_id` | `CASCADE` |
| `matches` — `match_team_members` | 1 — N | FK `match_id` | `CASCADE` |
| `users` — `match_team_members` | 1 — N | FK `user_id` | `CASCADE` |
| `matches` — `match_events` | 1 — N | FK `match_id` | `CASCADE` |
| `match_teams` — `match_events` | 0..1 — N | FK `team_id` | `SET NULL` |
| `users` — `match_events` | 0..1 — N (autor y asistente) | FK `player_id`, `assist_id` | `SET NULL` |
| `matches` — `ratings` | 1 — N | FK `match_id` | `CASCADE` |
| `users` — `ratings` | 1 — N (evaluador y evaluado) | FK `rater_id`, `rated_id` | `CASCADE` |
| `matches` — `qr_codes` | 1 — N | FK `match_id` | `CASCADE` |
| `match_teams` — `qr_codes` | 1 — N | FK `team_id` | `CASCADE` |
| `qr_codes` — `qr_validations` | 1 — N | FK `qr_id` | `SET NULL` |
| `matches` — `qr_validations` | 1 — N | FK `match_id` | `SET NULL` |
| `users` — `audit_logs` | 0..1 — N | FK `user_id` | `SET NULL` |

---

## 4. Restricciones de integridad

| Regla | Implementación |
|---|---|
| Un jugador no puede estar dos veces en el mismo equipo ni en dos equipos del mismo partido | `uq_match_team_member (match_id, user_id)` |
| Un equipo de torneo no repite nombre ni clan dentro del torneo | `uq_tournament_team_name`, `uq_tournament_clan` |
| Un rating no se repite para el mismo partido/evaluador/evaluado | `uq_rating (match_id, rater_id, rated_id)` |
| No hay autoevaluación | Validación en API + `CHECK`/lógica |
| Un evento no tiene como asistente al mismo jugador que anota | Validación en API |
| El cupo y el tamaño de equipo están acotados | `CHECK` en `matches` y `tournaments` |
| El minuto del evento está entre 0 y 130 | `CHECK` |
| El puntaje del rating está entre 1 y 5 | `CHECK` |
| El creador de partido/torneo/clan no se borra si tiene datos activos | `ON DELETE RESTRICT` |
| Borrar un partido arrastra inscripciones, equipos, eventos, ratings y QR | `ON DELETE CASCADE` |
| Las validaciones QR conservan historia aunque se borre el código | `ON DELETE SET NULL` |

---

## 5. Vistas

### `v_player_stats`

Calcula por usuario:

- partidos jugados (inscripción `confirmed` en partido `finished`);
- goles, asistencias, amarillas y rojas (solo eventos `validated`);
- promedio de rating y cantidad de evaluaciones;
- victorias, empates y derrotas según el slot del equipo (1 = local, 2 = visita);
- goles por partido y contribuciones por partido.

**Decisión:** no hay tabla de agregados; el dato se deriva de inscripciones, eventos y ratings para evitar estadísticas huérfanas.

### `v_player_rating_history`

Agrupa ratings por jugador y partido: promedio, cantidad y fecha de la última evaluación. Alimenta la gráfica de evolución.

### `v_tournament_standings`

Convierte cada partido finalizado en dos filas (local y visita) y suma:

- jugados, ganados, empatados, perdidos;
- goles a favor/en contra y diferencia;
- puntos = victorias × `points_win` + empates × `points_draw`.

Permite puntajes personalizados sin cambiar código.

### `v_player_h2h`

Cruza dos jugadores que participaron en el mismo partido finalizado, en equipos distintos, y devuelve el resultado desde la perspectiva del jugador A (`win/draw/loss`).

---

## 6. Datos demo

`02_seed.sql` crea:

- 20 cuentas: 18 jugadores, 1 árbitro y 1 administrador.
- 3 clanes con miembros, publicaciones y un desafío pendiente.
- 1 torneo de liga con 4 equipos y fixture de 6 partidos.
- 11 partidos en distintos estados, con equipos, inscripciones, eventos y 166 evaluaciones.
- Casos límite: lista de espera, partido finalizado con eventos validados, clan cerrado y partido de torneo.

> El entorno desplegado tiene además 16 jugadores demo adicionales para probar la paginación: **36 jugadores, 16 partidos, 32 goles, 4 clanes y 2 torneos** (verificado el 2026-12-13 en `/api/public/stats`).

---

## 7. Diccionario resumido de estados

| Entidad | Campo | Valores |
|---|---|---|
| Usuario | `role` | `player`, `referee`, `admin` |
| Perfil | `position` | `portero`, `defensa`, `mediocampista`, `delantero`, `polivalente` |
| Perfil | `skill_level` | `principiante`, `intermedio`, `avanzado`, `competitivo` |
| Clan miembro | `role` | `leader`, `officer`, `member` |
| Clan miembro | `status` | `pending`, `active`, `rejected` |
| Torneo | `format` | `league`, `knockout` |
| Torneo | `status` | `draft`, `open`, `in_progress`, `finished`, `cancelled` |
| Partido | `status` | `scheduled`, `in_progress`, `finished`, `cancelled` |
| Inscripción | `status` | `confirmed`, `waitlist`, `cancelled` |
| Evento | `type` | `goal`, `yellow_card`, `red_card`, `own_goal` |
| Evento | `status` | `pending`, `validated`, `rejected` |
| QR validación | `result` | `success`, `expired`, `already_used`, `revoked`, `forbidden`, `invalid` |

---

## 8. Relación con los diagramas

| Diagrama | Qué debe mostrar |
|---|---|
| Modelo relacional | Las 21 tablas, PK, FK, cardinalidades, claves únicas y los grupos de identidad, comunidad, torneos, partidos, QR y control. |
| Diagrama de clases | Entidades principales con atributos y métodos de dominio: Usuario, Perfil, Partido, Inscripción, Equipo, Evento, Rating, Torneo, EquipoTorneo, Clan, MiembroClan, Publicación, Desafío, QR, Auditoría. |
| Diagrama de componentes | nginx, SPA, API, routers, servicios, `db.py`, RDS y proveedor de IA. |

La coherencia es obligatoria: los nombres del diagrama deben coincidir con las tablas, clases y rutas reales.
