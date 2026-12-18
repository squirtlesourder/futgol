# Documentación de módulos

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Convención:** cada módulo declara objetivo, funcionalidades, implementación, endpoints, tablas, tecnologías, evidencia, dependencias y límites.

> El nombre del responsable debe completarse en `README.md`. Las capturas deben guardarse en `capturas/` con los nombres indicados allí.

---

## M01 — Autenticación y sesión

**Objetivo:** permitir el acceso seguro, mantener la sesión y revocarla cuando corresponda.

**Funcionalidades**

- Registro público de jugador o árbitro.
- Login con correo y contraseña.
- Access JWT de 30 minutos y refresh opaco de 7 días.
- Rotación del refresh y revocación del anterior.
- Logout con revocación de todos los refresh de la cuenta.
- Cambio de contraseña con verificación de la actual.
- Consulta de perfil, rol y capacidades.
- Límite de 5 intentos fallidos por correo + IP en 15 minutos.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/auth.py`, `app/security.py`, `app/deps.py`, `app/permissions.py` |
| Base de datos | `users`, `refresh_tokens`, `login_attempts`, `player_profiles`, `audit_logs` |
| Frontend | `pages/Login.jsx`, `pages/Register.jsx`, `context/AuthContext.jsx`, `api/client.js` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| POST | `/auth/register` | Alta pública |
| POST | `/auth/login` | Inicio de sesión |
| POST | `/auth/refresh` | Rotación de tokens |
| GET | `/auth/me` | Usuario, estadísticas y capacidades |
| POST | `/auth/logout` | Revocación |
| PUT | `/auth/password` | Cambio de contraseña |
| GET | `/auth/permissions` | Capacidades del rol |
| GET | `/auth/csrf` | Compatibilidad obsoleta |

**Tecnologías:** FastAPI, PyJWT, bcrypt, SQLAlchemy, React Context.

**Evidencia:** suite de autenticación (38 aserciones), simulación 2026-12-13 (`401`, `403`, `422`), video del recorrido completo.

**Dependencias:** base de datos disponible; configuración `FUTGOOL_JWT_SECRET`.

**Límites:** no hay recuperación de contraseña ni verificación de correo; el token se guarda en `localStorage`.

---

## M02 — Perfiles y directorio de jugadores

**Objetivo:** construir la identidad deportiva y permitir encontrar jugadores.

**Funcionalidades**

- Ficha editable con posición, posición secundaria, pie, nacimiento, altura, peso, ciudad, biografía, color, apodo, nivel, disponibilidad, dorsal y «busco equipo/clan».
- Directorio con búsqueda, filtros por posición, ciudad, nivel y disponibilidad.
- Paginación de 20 y resumen «Mostrando X–Y de N».
- Ficha pública con estadísticas, historial y evolución.
- Comparador cara a cara (H2H).

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/auth.py` (perfil), `app/routers/players.py`, `app/stats.py` |
| Base de datos | `users`, `player_profiles`, vistas `v_player_stats`, `v_player_h2h`, `v_player_rating_history` |
| Frontend | `pages/Profile.jsx`, `Players.jsx`, `PlayerProfile.jsx`, `Compare.jsx` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| PUT | `/auth/profile` | Actualizar ficha |
| GET | `/players` | Directorio paginado |
| GET | `/players/{id}` | Ficha y estadísticas |
| GET | `/players/{id}/compare/{otherId}` | Comparación H2H |

**Tecnologías:** React, React Router, SQL, vistas MySQL.

**Evidencia:** Selenium de Jugadores (20 + 16 tarjetas, sticky, página 2), verificación manual de perfil y comparador.

**Dependencias:** M01 para sesión; M06 para estadísticas.

**Límites:** no hay subida de imágenes; el avatar usa iniciales y color.

---

## M03 — Partidos e inscripciones

**Objetivo:** gestionar el ciclo operativo de un partido y sus inscripciones.

**Funcionalidades**

- Listado con filtros por estado, fecha, hora, cancha, torneo y texto; paginación y `scope=referee`.
- Creación y edición con permisos.
- Inscripción, baja, lista de espera y asistencia idempotente.
- Inicio, finalización y cancelación con reglas de estado.
- Vista de detalle con pestañas de resumen, jugadores, equipos, eventos, QR y evaluaciones.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/matches.py`, `app/services/match_service.py` |
| Base de datos | `matches`, `match_registrations`, `match_teams`, `match_team_members` |
| Frontend | `pages/Matches.jsx`, `MatchDetail.jsx`, `MatchForm.jsx` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/matches` | Listado y filtros |
| POST | `/matches` | Crear |
| GET | `/matches/{id}` | Detalle |
| PUT | `/matches/{id}` | Editar |
| POST | `/matches/{id}/register` | Inscribirse |
| DELETE | `/matches/{id}/register` | Baja |
| POST | `/matches/{id}/attendance` | Asistencia |
| POST | `/matches/{id}/start` | Iniciar |
| POST | `/matches/{id}/finalize` | Finalizar |
| POST | `/matches/{id}/cancel` | Cancelar |
| GET | `/referees` | Listar árbitros |

**Tecnologías:** FastAPI, SQLAlchemy, React, filtros y paginación.

**Evidencia:** suite de partido (38 aserciones), recorrido Selenium, verificación manual de inscripción y baja.

**Dependencias:** M01, M04, M05, M06, M09.

**Límites:** no hay notificaciones; la lista de espera no reordena automáticamente por prioridad.

---

## M04 — Equipos y balanceo

**Objetivo:** formar equipos equilibrados o manuales y dejar registro de la formación.

**Funcionalidades**

- Equipos manuales con slot, nombre, color, capitán y plantilla.
- Previsualización del balanceo con promedios, diferencia y explicación.
- Algoritmo con rating ajustado, porteros, serpentina, intercambios y respaldo.
- Validación de que cada confirmado quede en un solo equipo.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/services/balance_service.py`, `app/routers/matches.py` |
| Base de datos | `matches.balance_meta`, `match_teams`, `match_team_members` |
| Frontend | `components/BalancePreview`, `TeamPanel` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/matches/{id}/balance/preview` | Previsualizar |
| POST | `/matches/{id}/balance` | Aplicar |
| POST | `/matches/{id}/teams/manual` | Guardar equipos manuales |

**Tecnologías:** Python, SQL, React.

**Evidencia:** suite de partido; verificación manual.

**Dependencias:** M03 (confirmados) y M06 (ratings).

**Límites:** el algoritmo es una heurística explicable, no un optimizador matemático global.

---

## M05 — Eventos y validación arbitral

**Objetivo:** registrar goles, asistencias y tarjetas, y validar su impacto en el resultado.

**Funcionalidades**

- Registro de eventos en partido en curso.
- Estado `pending`, `validated` o `rejected`.
- Validación exclusiva del árbitro asignado o administrador.
- Cola de eventos pendientes en el dashboard arbitral.
- Bloqueo de finalización con eventos pendientes.
- Estadísticas calculadas solo desde eventos validados.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/matches.py`, `app/services/match_service.py`, `app/stats.py` |
| Base de datos | `match_events`, vistas de estadísticas |
| Frontend | `components/EventTimeline`, `EventForm`, `MatchDetail.jsx` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| POST | `/matches/{id}/events` | Crear evento |
| POST | `/matches/{id}/events/{eventId}/validate` | Validar o rechazar |
| DELETE | `/matches/{id}/events/{eventId}` | Eliminar |

**Tecnologías:** FastAPI, SQL, React.

**Evidencia:** suite de partido (evento pendiente → validado → finalizado), verificación manual de la cola arbitral.

**Dependencias:** M03, M06, M11 (dashboard).

**Límites:** no hay carga de actas ni exportación a PDF.

---

## M06 — Reputación y estadísticas

**Objetivo:** construir un historial deportivo verificable y comparar jugadores.

**Funcionalidades**

- Ratings de 1 a 5 con comentario.
- Una evaluación por partido/evaluador/evaluado; sin autoevaluación.
- Promedio, cantidad y evolución por partido.
- Estadísticas de partidos, goles, asistencias, tarjetas, victorias/empates/derrotas.
- Comparación H2H.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/ratings.py`, `app/stats.py` |
| Base de datos | `ratings`, `v_player_stats`, `v_player_rating_history`, `v_player_h2h` |
| Frontend | `components/RatingPanel`, `RatingChart`, `StatComparison`, `pages/PlayerProfile.jsx` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/matches/{id}/ratings` | Evaluaciones del partido |
| POST | `/matches/{id}/ratings` | Crear o actualizar evaluación |
| GET | `/players/{id}` | Estadísticas |
| GET | `/players/{id}/compare/{otherId}` | H2H |

**Tecnologías:** SQL, vistas, React, SVG/CSS para gráficas.

**Evidencia:** suite de ratings y H2H; verificación manual.

**Dependencias:** M03, M05.

**Límites:** no hay moderación de comentarios ni historial de sanciones.

---

## M07 — Torneos

**Objetivo:** administrar torneos de liga o eliminación con fixture y tabla.

**Funcionalidades**

- Creación con formato, reglas, cupo, tamaño de equipo, fechas y puntos configurables.
- Equipos con capitán y plantilla.
- Fixture de liga o cuadro de eliminación.
- Materialización de partidos reales.
- Tabla de posiciones calculada.
- Bloqueo de equipos al generar el fixture.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/tournaments.py`, `app/services/tournament_service.py` |
| Base de datos | `tournaments`, `tournament_teams`, `tournament_team_members`, `tournament_matches`, `matches`, `v_tournament_standings` |
| Frontend | `pages/Tournaments.jsx`, `TournamentDetail.jsx`, `StandingsTable`, `FixtureList`, `BracketView` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/tournaments` | Listado paginado |
| POST | `/tournaments` | Crear |
| GET | `/tournaments/{id}` | Detalle |
| PUT | `/tournaments/{id}` | Editar / publicar |
| POST | `/tournaments/{id}/teams` | Agregar equipo |
| POST | `/tournaments/{id}/teams/{teamId}/members` | Agregar miembros |
| DELETE | `/tournaments/{id}/teams/{teamId}/members/{userId}` | Quitar miembro |
| DELETE | `/tournaments/{id}/teams/{teamId}` | Eliminar equipo |
| POST | `/tournaments/{id}/generate` | Generar fixture |

**Tecnologías:** Python, SQL, React.

**Evidencia:** suite de torneo (13 aserciones), recorrido Selenium de pestañas Equipos/Fixture/Tabla.

**Dependencias:** M03 (partidos), M08 (clanes), M11 (admin).

**Límites:** no hay programación automática de fechas ni gestión de árbitros por ronda.

---

## M08 — Clanes y comunidad

**Objetivo:** dar identidad y coordinación a grupos estables de jugadores.

**Funcionalidades**

- Creación con nombre, tag, descripción, color y tipo de ingreso.
- Ingreso abierto o por solicitud.
- Roles líder, oficial y miembro.
- Muro de publicaciones.
- Desafíos entre clanes; al aceptar se crea un partido real.
- Directorio con filtros y resumen global.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/clans.py` |
| Base de datos | `clans`, `clan_members`, `clan_posts`, `clan_challenges` |
| Frontend | `pages/Clans.jsx`, `ClanDetail.jsx`, `ClanCard`, `PostFeed`, `ChallengeList` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/clans` | Directorio |
| POST | `/clans` | Crear |
| GET | `/clans/{id}` | Detalle |
| PUT | `/clans/{id}` | Editar |
| POST | `/clans/{id}/join` | Unirse o solicitar |
| DELETE | `/clans/{id}/leave` | Salir |
| POST | `/clans/{id}/members/{memberId}/respond` | Aceptar/rechazar |
| PUT | `/clans/{id}/members/{memberId}/role` | Cambiar rol |
| DELETE | `/clans/{id}/members/{memberId}` | Expulsar |
| POST | `/clans/{id}/posts` | Publicar |
| DELETE | `/clans/{id}/posts/{postId}` | Eliminar publicación |
| POST | `/clans/challenges` | Crear desafío |
| POST | `/clans/challenges/{id}/respond` | Aceptar/rechazar |

**Tecnologías:** FastAPI, SQL, React.

**Evidencia:** suite de clanes (7 aserciones), verificación manual del modal del líder.

**Dependencias:** M01, M03.

**Límites:** no hay chat en tiempo real ni notificaciones.

---

## M09 — Asistencia QR

**Objetivo:** registrar asistencia con un código de un solo uso y bitácora de intentos.

**Funcionalidades**

- Generación de token por equipo; se muestra una sola vez.
- Almacenamiento solo como SHA-256.
- Expiración, uso único y revocación.
- Validación por organizador, árbitro asignado, cualquier árbitro o admin.
- Bitácora con resultado, IP y user-agent.
- Entrada manual cuando la cámara no está disponible.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/qr.py`, `app/services/qr_service.py` |
| Base de datos | `qr_codes`, `qr_validations`, `match_registrations` |
| Frontend | `pages/QrValidate.jsx`, `QrPanel`, `html5-qrcode` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| POST | `/matches/{id}/qr` | Generar |
| GET | `/matches/{id}/qr` | Historial |
| POST | `/qr/validate` | Validar |
| POST | `/qr/{id}/revoke` | Revocar |

**Tecnologías:** Python `secrets`/hashlib, SQL, React, `html5-qrcode`, `qrcode`.

**Evidencia:** suite de QR, verificación manual, simulación de reutilización documentada en el plan de pruebas.

**Dependencias:** M03, M05 (asistencia), M11 (auditoría).

**Límites:** la cámara requiere `localhost` o HTTPS; en HTTP se usa la entrada manual.

---

## M10 — Asistente Chieku

**Objetivo:** permitir consultas en lenguaje natural sobre partidos y jugadores.

**Funcionalidades**

- Interpretación de fechas, posiciones y ciudades.
- Respuesta breve con enlaces directos.
- Solo lectura.
- Fallback determinista desde MySQL si el proveedor falla.
- Límite de 12 consultas por minuto y usuario.
- Claves de IA solo en el backend.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/assistant.py`, `app/config.py` |
| Base de datos | Consultas de lectura a `matches`, `users`, `player_profiles` |
| Frontend | `components/AssistantDock` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/assistant/status` | Disponibilidad del proveedor |
| POST | `/assistant/chat` | Consulta |

**Tecnologías:** `urllib`, DeepSeek/OpenAI, React.

**Evidencia:** verificación manual con respuestas reales y fallback.

**Dependencias:** M01, M02, M03.

**Límites:** depende de un proveedor externo; sin clave usa el resumen local. No garantiza precisión semántica total.

---

## M11 — Administración, dashboard y auditoría

**Objetivo:** gobernar usuarios, supervisar la operación y responder ante incidentes.

**Funcionalidades**

- Dashboard distinto por rol.
- Métricas globales.
- Listado de usuarios, cambio de rol y activación/desactivación.
- Bloqueo de autodegradación del admin.
- Auditoría de acciones sensibles.
- Historial de validaciones QR.
- Cola operativa y reparto por rol.

**Implementación**

| Capa | Archivos |
|---|---|
| Backend | `app/routers/admin.py`, `dashboard.py`, `audit.py`, `stats.py` |
| Base de datos | `users`, `audit_logs`, `qr_validations`, `login_attempts`, `refresh_tokens` |
| Frontend | `pages/Dashboard.jsx`, `Admin.jsx` |

**Endpoints**

| Método | Ruta | Función |
|---|---|---|
| GET | `/dashboard` | Dashboard por rol |
| GET | `/admin/users` | Usuarios |
| PUT | `/admin/users/{id}/role` | Cambiar rol |
| PUT | `/admin/users/{id}/active` | Activar/desactivar |
| GET | `/admin/stats` | Métricas |
| GET | `/admin/audit` | Auditoría |

**Tecnologías:** FastAPI, SQL, React.

**Evidencia:** suite de administración (12 aserciones), verificación manual de tres dashboards y 403.

**Dependencias:** todos los módulos que generan datos.

**Límites:** no hay panel de alertas en tiempo real ni acciones masivas.

---

## M12 — Frontend y experiencia transversal

**Objetivo:** ofrecer una SPA consistente, responsive y accesible.

**Funcionalidades**

- 18 pantallas y rutas protegidas.
- Layout desktop/móvil con drawer y navegación inferior.
- Identidad visual por rol.
- Componentes UI y de dominio reutilizables.
- Estados de carga, error y vacío.
- Cliente HTTP con refresh automático y evento de sesión expirada.
- Formularios con validación y errores por campo.

**Implementación**

| Capa | Archivos |
|---|---|
| Rutas | `src/App.jsx` |
| Layout | `components/AppLayout`, `ProtectedRoute`, `GuestRoute`, `RoleGate` |
| UI | `components/ui/` |
| Dominio | `components/` |
| Estilos | `styles/base.css`, `layout.css`, `components.css`, `features.css`, `pages-core.css`, `pages-extra.css`, `readability.css`, `responsive.css` |
| API | `src/api/` |
| Contextos | `context/AuthContext.jsx`, `ToastContext.jsx` |

**Tecnologías:** React 18, React Router 6, Vite 5, CSS propio.

**Evidencia:** build de producción, verificación manual, Selenium de humo y recorrido completo.

**Dependencias:** todos los módulos backend.

**Límites:** sin SSR; bundle principal advertido por tamaño; sin pruebas unitarias de componentes.

---

## M13 — Datos, seguridad y despliegue

**Objetivo:** sostener la persistencia, la configuración y la operación del sistema.

**Funcionalidades**

- Esquema de 21 tablas, 4 vistas, restricciones e índices.
- Seed coherente y migraciones SQL numeradas.
- Configuración por variables `FUTGOOL_*`.
- nginx con CSP, cabeceras y `server_tokens off`.
- systemd para la API.
- Guía de AWS EC2 + RDS + Certbot.
- Backups y restauración.

**Implementación**

| Capa | Archivos |
|---|---|
| Esquema | `database/01_schema.sql`, `02_seed.sql`, `migrations/` |
| Configuración | `backend-py/.env.example`, `config.py` |
| Proxy | `deploy/nginx/futgool.conf`, `snippets/` |
| Servicio | `deploy/systemd/` |
| Guía | `deploy/README.md` |

**Tecnologías:** MySQL 8/MariaDB, nginx, systemd, Ubuntu, AWS.

**Evidencia:** `/api/health`, cabeceras HTTP 2026-12-13, despliegue en `13.59.94.133`.

**Dependencias:** todos los módulos.

**Límites:** HTTPS/HSTS pendiente; una sola EC2 y RDS Single-AZ; sin CI/CD ni migraciones automáticas.

---

## Resumen de integración

| Módulo | Depende de | Es usado por |
|---|---|---|
| M01 | M13 | Todos |
| M02 | M01, M06 | M03, M08, M10, M11 |
| M03 | M01, M04, M05, M06, M09 | M07, M11, M12 |
| M04 | M03, M06 | M03 |
| M05 | M03 | M06, M11 |
| M06 | M03, M05 | M02, M03, M04 |
| M07 | M03, M08 | M11, M12 |
| M08 | M01, M03 | M07, M11 |
| M09 | M03, M05 | M03, M11 |
| M10 | M01, M02, M03 | M12 |
| M11 | Todos | M12 |
| M12 | Todos | Usuario final |
| M13 | — | Todos |

---

## Evidencias pendientes por módulo

| Módulo | Captura requerida | Prueba requerida |
|---|---|---|
| M01 | Login y registro | Suite auth + 401/403 |
| M02 | Directorio y ficha | Selenium + manual |
| M03 | Listado y detalle | Suite partido |
| M04 | Balanceo | Suite partido |
| M05 | Eventos y cola arbitral | Suite partido |
| M06 | Ratings y comparador | Suite partido |
| M07 | Fixture y tabla | Suite torneo |
| M08 | Clan y muro | Suite clanes |
| M09 | QR y resultado | Suite + manual |
| M10 | Asistente | Manual |
| M11 | Admin y auditoría | Suite admin |
| M12 | Dashboard y móvil | Manual |
| M13 | Health y cabeceras | Evidencia 2026-12-13 |
