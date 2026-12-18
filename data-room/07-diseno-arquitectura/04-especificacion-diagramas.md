# Especificación para los diagramas (elaboración manual)

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Regla del examen:** los diagramas **no pueden ser generados por IA**, ni como imagen ni como código que los produzca (Mermaid, PlantUML, Graphviz, etc.).

> Este documento **no es un diagrama**. Es una ficha de levantamiento con los elementos que cada integrante debe dibujar, revisar y comprender. El equipo debe elaborar cada diagrama en draw.io, StarUML, Visual Paradigm, Lucidchart o una herramienta equivalente, y exportarlo a `diagramas/`.

---

## 1. Reglas obligatorias

1. Dibujar a mano, con la herramienta, sin generar la imagen automáticamente.
2. No usar Mermaid, PlantUML, Graphviz, scripts de dibujo ni asistentes de IA.
3. No copiar diagramas de internet ni de otro equipo.
4. Mantener los nombres exactos de actores, clases, tablas y rutas del proyecto.
5. Cada diagrama debe poder explicarse en la defensa: qué representa, qué decisión muestra y qué alternativa se descartó.
6. Guardar el archivo fuente de la herramienta (`.drawio`, `.uml`, etc.) además del export.
7. Exportar en PNG o SVG con fondo transparente o blanco, resolución legible.
8. Revisar que no haya elementos huérfanos, relaciones sin cardinalidad o nombres inconsistentes.

---

## 2. Inventario y nombres de archivo

| ID | Diagrama | Archivo esperado | Prioridad |
|---|---|---|---|
| CU-01 | Casos de uso general | `CU-01-casos-uso-general.png` | Obligatorio |
| CU-02 | Casos de uso del jugador | `CU-02-casos-uso-jugador.png` | Recomendado |
| CU-03 | Casos de uso del árbitro | `CU-03-casos-uso-arbitro.png` | Recomendado |
| CU-04 | Casos de uso del administrador | `CU-04-casos-uso-admin.png` | Recomendado |
| CL-01 | Clases del dominio | `CL-01-clases-dominio.png` | Obligatorio |
| DS-01 | Secuencia de login | `DS-01-secuencia-login.png` | Obligatorio |
| DS-02 | Secuencia de refresh | `DS-02-secuencia-refresh.png` | Recomendado |
| DS-03 | Secuencia de creación de partido | `DS-03-secuencia-crear-partido.png` | Obligatorio |
| DS-04 | Secuencia de inscripción y lista de espera | `DS-04-secuencia-inscripcion.png` | Recomendado |
| DS-05 | Secuencia de validación de evento y finalización | `DS-05-secuencia-validar-evento.png` | Obligatorio |
| DS-06 | Secuencia de generación y validación de QR | `DS-06-secuencia-qr.png` | Obligatorio |
| DS-07 | Secuencia de generación de fixture | `DS-07-secuencia-fixture.png` | Recomendado |
| DA-01 | Actividad de creación de partido | `DA-01-actividad-crear-partido.png` | Obligatorio |
| DA-02 | Actividad de validación QR | `DA-02-actividad-validar-qr.png` | Recomendado |
| DA-03 | Actividad de generación de fixture | `DA-03-actividad-generar-fixture.png` | Recomendado |
| DC-01 | Componentes | `DC-01-componentes.png` | Obligatorio |
| MR-01 | Modelo relacional | `MR-01-modelo-relacional.png` | Obligatorio |
| AR-01 | Arquitectura / despliegue | `AR-01-arquitectura-despliegue.png` | Obligatorio |
| ED-01 | Estados del partido | `ED-01-estados-partido.png` | Recomendado |
| UI-01 | Wireframe de dashboard | `UI-01-wireframe-dashboard.png` | Recomendado |
| UI-02 | Wireframe de detalle de partido | `UI-02-wireframe-detalle-partido.png` | Recomendado |
| UI-03 | Wireframe de validación QR | `UI-03-wireframe-qr.png` | Recomendado |

---

## 3. Convenciones gráficas

| Elemento | Convención |
|---|---|
| Actores | Figura de persona con nombre del rol; actor secundario a la derecha |
| Frontera del sistema | Rectángulo con el nombre «Futgool Player App» |
| Caso de uso | Elipse con verbo en infinitivo |
| Clase | Rectángulo con nombre, atributos y métodos |
| Relación | Línea con cardinalidad y rol; composición/agregación cuando aplique |
| Secuencia | Líneas de vida, mensajes numerados, fragmentos `alt/opt/loop` |
| Actividad | Nodo inicial, acciones, decisiones, fork/join, nodo final |
| Componente | Rectángulo con estereotipo `«component»` e interfaces |
| Entidad | Rectángulo con nombre de tabla; PK y FK marcadas |
| Despliegue | Nodo con artefactos y protocolos |

---

## 4. Diagrama de casos de uso

### CU-01 — Casos de uso general

**Objetivo:** mostrar el alcance funcional del sistema y qué actor inicia cada caso.

**Frontera:** «Futgool Player App».

**Actores primarios:**

- Visitante.
- Usuario autenticado (generalización de Jugador, Árbitro y Administrador).
- Jugador.
- Árbitro.
- Administrador.

**Actor secundario:**

- Proveedor de IA (DeepSeek/OpenAI), para el caso «Consultar asistente».

**Casos de uso y actor principal:**

| ID | Caso de uso | Actor principal | Módulo |
|---|---|---|---|
| CU-01 | Registrarse | Visitante | M01 |
| CU-02 | Iniciar sesión | Visitante / Usuario | M01 |
| CU-03 | Renovar sesión | Usuario | M01 |
| CU-04 | Cerrar sesión | Usuario | M01 |
| CU-05 | Editar perfil deportivo | Jugador / Árbitro / Admin | M02 |
| CU-06 | Buscar jugadores | Usuario | M02 |
| CU-07 | Ver ficha de jugador | Usuario | M02 |
| CU-08 | Comparar jugadores | Usuario | M02/M06 |
| CU-09 | Crear partido | Usuario | M03 |
| CU-10 | Editar partido | Organizador / Árbitro / Admin | M03 |
| CU-11 | Inscribirse o desinscribirse | Jugador | M03 |
| CU-12 | Marcar asistencia | Jugador / Gestor | M03 |
| CU-13 | Iniciar, finalizar o cancelar partido | Gestor | M03 |
| CU-14 | Formar equipos | Gestor | M04 |
| CU-15 | Registrar evento | Gestor | M05 |
| CU-16 | Validar o rechazar evento | Árbitro / Admin | M05 |
| CU-17 | Evaluar compañero | Participante confirmado | M06 |
| CU-18 | Crear torneo | Usuario | M07 |
| CU-19 | Inscribir equipos | Creador / Admin | M07 |
| CU-20 | Generar fixture | Creador / Admin | M07 |
| CU-21 | Consultar tabla | Usuario | M07 |
| CU-22 | Crear clan | Usuario | M08 |
| CU-23 | Unirse a clan | Jugador | M08 |
| CU-24 | Publicar en muro | Miembro | M08 |
| CU-25 | Desafiar clan | Líder / Oficial | M08 |
| CU-26 | Generar y validar QR | Gestor / Árbitro / Admin | M09 |
| CU-27 | Consultar asistente | Usuario | M10 |
| CU-28 | Consultar dashboard | Usuario | M11 |
| CU-29 | Administrar usuarios | Admin | M11 |
| CU-30 | Consultar auditoría | Admin | M11 |
| CU-31 | Ver landing pública | Visitante | M12 |

**Relaciones `«include»`:**

- CU-03 incluye validar refresh.
- CU-09, CU-10, CU-11, CU-14, CU-15, CU-18, CU-22 y CU-29 incluyen verificar sesión y permisos.
- CU-16 incluye verificar que el evento esté pendiente.
- CU-26 incluye verificar vigencia y uso del QR.
- CU-20 incluye materializar partidos del fixture.

**Relaciones `«extend»`:**

- CU-11 se extiende con «Quedar en lista de espera» cuando el cupo está lleno.
- CU-13 se extiende con «Rechazar finalización por eventos pendientes».
- CU-17 se extiende con «Actualizar evaluación existente».

**Generalizaciones:**

- Jugador, Árbitro y Administrador heredan de Usuario autenticado.
- Organizador, Líder y Oficial son roles de relación, no actores de cuenta; se muestran como notas o actores secundarios.

**Notas que deben aparecer:**

- «El backend verifica permisos en cada caso; la UI solo los oculta».
- «El asistente es de solo lectura».
- «El visitante no accede a casos autenticados».

---

### CU-02, CU-03, CU-04 — Vistas por actor

Si se dibujan, deben ser consistentes con CU-01:

- **Jugador:** registro, login, perfil, directorio, comparador, crear partido, inscribirse, evaluar, torneos, clanes, QR, asistente, dashboard.
- **Árbitro:** login, perfil, partidos asignados, iniciar/finalizar, eventos, validar QR, dashboard, torneos y clanes.
- **Administrador:** login, dashboard global, usuarios, roles, auditoría, QR global, cualquier partido/torneo, configuración.

No agregar casos que no existan en el código.

---

## 5. Diagrama de clases

### CL-01 — Clases del dominio

**Objetivo:** representar las entidades y servicios principales, sus atributos y relaciones, coherentes con el modelo relacional y la API.

**Clases de entidad sugeridas:**

| Clase | Atributos principales | Métodos de dominio |
|---|---|---|
| `Usuario` | id, nombre, email, passwordHash, rol, activo, ultimoAcceso | autenticar(), cambiarRol(), desactivar(), tieneCapacidad() |
| `PerfilDeportivo` | posicion, posicionSecundaria, pie, nacimiento, altura, peso, ciudad, bio, color, apodo, nivel, disponibilidad, buscaEquipo, dorsal | actualizar(), validarRangos() |
| `Partido` | id, titulo, fecha, cancha, cupos, tamanoEquipo, estado, marcadorLocal, marcadorVisita, cierreInscripcion | crear(), inscribir(), iniciar(), finalizar(), cancelar(), estaLleno() |
| `Inscripcion` | id, estado, posicionPreferida, checkIn | confirmar(), pasarAEspera(), cancelar() |
| `EquipoPartido` | id, slot, nombre, color, capitan, checkIn | asignarJugador(), quitarJugador() |
| `EventoPartido` | id, tipo, minuto, estado, autor, asistente | registrar(), validar(), rechazar() |
| `Evaluacion` | id, puntaje, comentario, fecha | crear(), actualizar(), validarRango() |
| `Torneo` | id, nombre, formato, estado, cupo, tamanoEquipo, puntosVictoria, puntosEmpate, fechas | crear(), inscribirEquipo(), generarFixture(), calcularTabla() |
| `EquipoTorneo` | id, nombre, color, capitan | agregarMiembro(), quitarMiembro() |
| `PartidoTorneo` | ronda, slot, local, visita, marcador, penales, ganador | registrarResultado() |
| `Clan` | id, nombre, tag, descripcion, color, abierto | crear(), unir(), publicar(), desafiar() |
| `MiembroClan` | rol, estado, fechaIngreso | aceptar(), rechazar(), cambiarRol() |
| `PublicacionClan` | contenido, fecha, autor | crear(), eliminar() |
| `DesafioClan` | estado, fecha, partido | crear(), aceptar(), rechazar() |
| `CodigoQR` | hash, prefijo, expira, usado, revocado | generar(), validar(), revocar() |
| `ValidacionQR` | resultado, ip, userAgent, fecha | registrar() |
| `TokenRefresh` | hash, expira, revocado, ip, userAgent | rotar(), revocar() |
| `RegistroAuditoria` | accion, entidad, detalle, ip, fecha | registrar() |

**Clases de servicio (pueden mostrarse como estereotipo `«service»`):**

- `ServicioAutenticacion`
- `ServicioPartidos`
- `ServicioBalanceo`
- `ServicioQR`
- `ServicioTorneos`
- `ServicioAsistente`
- `ServicioAuditoria`

**Relaciones y multiplicidades:**

| Relación | Multiplicidad | Tipo |
|---|---|---|
| Usuario — PerfilDeportivo | 1 — 0..1 | Composición |
| Usuario — TokenRefresh | 1 — 0..* | Composición |
| Usuario — Inscripcion | 1 — 0..* | Asociación |
| Partido — Inscripcion | 1 — 0..* | Composición |
| Partido — EquipoPartido | 1 — 0..4 | Composición |
| EquipoPartido — Usuario | 1 — 0..* | Asociación |
| Partido — EventoPartido | 1 — 0..* | Composición |
| Partido — Evaluacion | 1 — 0..* | Composición |
| Usuario — Evaluacion (evaluador/evaluado) | 1 — 0..* | Asociación |
| Torneo — EquipoTorneo | 1 — 2..32 | Composición |
| EquipoTorneo — Usuario | 1 — 0..* | Asociación |
| Torneo — PartidoTorneo | 1 — 0..* | Composición |
| PartidoTorneo — Partido | 0..1 — 1 | Asociación |
| Clan — MiembroClan | 1 — 0..* | Composición |
| Clan — PublicacionClan | 1 — 0..* | Composición |
| Clan — DesafioClan | 1 — 0..* | Asociación |
| DesafioClan — Partido | 0..1 — 1 | Asociación |
| Partido — CodigoQR | 1 — 0..* | Composición |
| CodigoQR — ValidacionQR | 1 — 0..* | Composición |
| Usuario — RegistroAuditoria | 0..1 — 0..* | Asociación |

**Restricciones que deben anotarse:**

- Un usuario no puede estar en dos equipos del mismo partido.
- Un rating es único por partido/evaluador/evaluado.
- Un evento solo cuenta si está validado.
- Un QR es de un solo uso.
- Un torneo se bloquea al generar el fixture.
- El administrador no puede cambiarse el rol ni desactivarse.

---

## 6. Diagramas de secuencia

### DS-01 — Login

**Participantes:** Usuario, SPA React, `AuthContext`, cliente API, `auth.py`, `security.py`, `db.py`, MySQL, `audit.py`.

**Mensajes en orden:**

1. Usuario ingresa correo y contraseña en `/login`.
2. SPA valida campos en cliente.
3. SPA envía `POST /api/auth/login`.
4. `auth.py` consulta usuario por email.
5. `security.py` verifica bcrypt.
6. Si la cuenta está inactiva, responde `403 ACCOUNT_INACTIVE`.
7. Si las credenciales fallan, registra intento y responde `401 INVALID_CREDENTIALS`.
8. Si hay 5 fallos en 15 minutos, responde `429 TOO_MANY_ATTEMPTS`.
9. Si es correcto, genera access JWT y refresh opaco.
10. Guarda hash SHA-256 del refresh en `refresh_tokens`.
11. Actualiza `last_login_at` y registra auditoría.
12. Responde usuario, estadísticas, permisos, tokens y expiración.
13. SPA guarda tokens y redirige a `/app`.

**Fragmentos:** `alt` credenciales válidas / inválidas / cuenta inactiva / demasiados intentos.

---

### DS-02 — Refresh y revocación

**Participantes:** SPA, cliente API, `auth.py`, `security.py`, `refresh_tokens`, MySQL.

**Mensajes:**

1. Una llamada autenticada recibe `401 TOKEN_EXPIRED`.
2. El cliente envía `POST /api/auth/refresh` con el refresh token.
3. El backend busca el hash y verifica expiración y revocación.
4. Si no existe o está revocado, responde `401 REFRESH_INVALID` / `REFRESH_REVOKED`.
5. Si es válido, revoca el refresh anterior.
6. Emite un access nuevo y un refresh rotado.
7. Guarda el nuevo hash.
8. Devuelve tokens y el cliente reintenta la petición original una vez.
9. Si el refresh falla, limpia la sesión y redirige a `/login`.

**Fragmento:** `opt` reintento único para evitar bucles.

---

### DS-03 — Creación de partido

**Participantes:** Organizador, SPA, `MatchForm`, cliente API, `matches.py`, `validation.py`, `db.py`, MySQL, `audit.py`.

**Mensajes:**

1. El organizador abre `/app/matches/new`.
2. La SPA consulta `GET /api/matches/referees`.
3. El organizador completa título, fecha, cancha, cupos, tamaño de equipo, cierre y árbitro.
4. La SPA valida en cliente.
5. Envía `POST /api/matches` con Bearer.
6. El backend valida JWT y payload.
7. Verifica fecha, cupos, cierre y árbitro activo.
8. Inserta el partido en estado `scheduled` con `organizer_id`.
9. Registra `match.created` en auditoría.
10. Responde el detalle.
11. La SPA muestra el toast y navega a `/app/matches/:id`.

**Fragmentos:** `alt` validación fallida / JWT inválido / regla de negocio incumplida / éxito.

---

### DS-04 — Inscripción y lista de espera

**Participantes:** Jugador, SPA, `MatchDetail`, `matches.py`, `match_service.py`, MySQL.

**Mensajes:**

1. El jugador abre el detalle de un partido.
2. Pulsa «Inscribirme».
3. La SPA envía `POST /api/matches/{id}/register`.
4. El backend verifica sesión, estado del partido y cierre de inscripción.
5. Comprueba si ya existe inscripción.
6. Si hay cupo, inserta o reactiva `confirmed`.
7. Si está lleno, inserta `waitlist`.
8. Responde estado y posición.
9. La SPA actualiza la lista y muestra el mensaje.
10. Si se desinscribe, `DELETE` pasa a `cancelled` y libera cupo.

**Fragmentos:** `alt` ya inscrito / cupo disponible / lista de espera / partido cerrado.

---

### DS-05 — Validación de evento y finalización

**Participantes:** Árbitro, SPA, `matches.py`, `match_service.py`, MySQL, `audit.py`.

**Mensajes:**

1. El árbitro abre un partido en curso.
2. Registra un gol: `POST /api/matches/{id}/events`.
3. El backend valida que el partido esté `in_progress` y que el jugador pertenezca al partido.
4. Inserta el evento en `pending`.
5. El evento aparece en la cola del dashboard.
6. El árbitro pulsa validar: `POST /api/matches/{id}/events/{eventId}/validate`.
7. El backend verifica que sea el árbitro asignado o admin.
8. Cambia a `validated` y registra `validated_by` y fecha.
9. El marcador y las estadísticas se recalculan desde eventos validados.
10. El árbitro intenta finalizar: `POST /api/matches/{id}/finalize`.
11. Si quedan eventos `pending`, responde `409 PENDING_EVENTS`.
12. Si no quedan, cambia a `finished` y registra auditoría.

**Fragmentos:** `alt` evento válido / rechazado / sin permiso; `opt` finalización bloqueada.

---

### DS-06 — Generación y validación de QR

**Participantes:** Gestor, SPA, `qr.py`, `qr_service.py`, MySQL, Árbitro, `qr_validations`.

**Mensajes:**

1. El gestor abre la pestaña «Asistencia QR» de un partido.
2. Envía `POST /api/matches/{id}/qr` con `team_id`.
3. El backend verifica permiso y que no exista un QR activo.
4. Genera un token aleatorio y calcula SHA-256.
5. Guarda hash, prefijo, expiración y creador.
6. Devuelve el token en claro **una sola vez**.
7. La SPA muestra el QR.
8. El árbitro escanea o pega el token en `/app/qr`.
9. Envía `POST /api/qr/validate`.
10. El backend busca el hash, verifica expiración, uso, revocación, partido y permiso.
11. Si es válido, marca asistencia y quema el código.
12. Registra el resultado en `qr_validations`.
13. Si se reutiliza, responde `409 QR_ALREADY_USED`.

**Fragmentos:** `alt` válido / expirado / usado / revocado / prohibido / partido cerrado.

---

### DS-07 — Generación de fixture

**Participantes:** Creador, SPA, `tournaments.py`, `tournament_service.py`, MySQL.

**Mensajes:**

1. El creador abre el torneo y pulsa «Generar fixture».
2. La SPA envía `POST /api/tournaments/{id}/generate`.
3. El backend verifica permiso, estado y cantidad de equipos.
4. Genera emparejamientos de liga o cuadro.
5. Inserta `tournament_matches`.
6. Materializa los partidos en `matches`.
7. Cambia el torneo a `in_progress` y bloquea equipos.
8. Responde el fixture y la tabla inicial.
9. Si ya estaba generado, responde `409 TOURNAMENT_LOCKED`.

---

## 7. Diagramas de actividad

### DA-01 — Creación de partido

**Carriles:** Organizador, SPA, API, Base de datos.

**Nodos:**

1. Inicio.
2. Abrir formulario.
3. Cargar árbitros.
4. Completar datos.
5. Decisión: ¿validación cliente OK?
   - No: mostrar errores y volver a completar.
   - Sí: enviar POST.
6. Decisión: ¿JWT válido?
   - No: 401 y redirigir a login.
   - Sí: validar payload.
7. Decisión: ¿payload y reglas OK?
   - No: 422 con errores y volver al formulario.
   - Sí: insertar partido.
8. Registrar auditoría.
9. Responder detalle.
10. Mostrar toast y navegar al detalle.
11. Fin.

**Nota:** el organizador no queda inscrito automáticamente.

---

### DA-02 — Validación QR

**Carriles:** Árbitro, SPA, API, Base de datos.

1. Inicio.
2. Abrir `/app/qr`.
3. Elegir cámara o entrada manual.
4. Enviar token.
5. Decisión: ¿token existe?
   - No: `QR_INVALID`.
   - Sí: verificar expiración.
6. Decisión: ¿expirado?
   - Sí: `QR_EXPIRED`.
   - No: verificar uso/revocación.
7. Decisión: ¿usado o revocado?
   - Sí: error específico.
   - No: verificar permiso y estado del partido.
8. Decisión: ¿autorizado?
   - No: `QR_FORBIDDEN`.
   - Sí: marcar asistencia y quemar código.
9. Registrar validación.
10. Mostrar resultado.
11. Fin.

---

### DA-03 — Generación de fixture

1. Inicio.
2. Verificar permiso y estado del torneo.
3. Decisión: ¿equipos suficientes?
   - No: error y fin.
   - Sí: decidir formato.
4. Si es liga, generar todos contra todos.
5. Si es eliminación, generar cuadro por rondas.
6. Insertar partidos del torneo.
7. Materializar partidos reales.
8. Cambiar estado a `in_progress`.
9. Bloquear equipos.
10. Devolver fixture y tabla.
11. Fin.

---

## 8. Diagrama de componentes (DC-01)

**Objetivo:** mostrar los componentes desplegables y sus interfaces.

**Componentes:**

| Componente | Responsabilidad | Interfaces |
|---|---|---|
| `SPA React` | Interfaz de usuario, rutas, estado de sesión | HTTP/JSON hacia nginx |
| `nginx` | Servir SPA, proxy `/api`, TLS, cabeceras, gzip | HTTP(S) público; loopback a uvicorn |
| `API FastAPI` | Autenticación, autorización, validación, negocio | REST/JSON; SQL a RDS |
| `Routers` | Exponer endpoints por dominio | Dependencias internas |
| `Services` | Reglas de partidos, balanceo, QR, torneos | Llamadas internas |
| `db.py` | Pool, SQL parametrizado, transacciones | MySQL protocol |
| `MySQL RDS` | Persistencia relacional | SQL/TLS |
| `Proveedor IA` | Respuestas del asistente | HTTPS/JSON |
| `systemd` | Supervisar la API | Señales de proceso |
| `Certbot` | Certificado TLS | HTTPS/ACME |

**Conectores:**

- SPA → nginx: HTTPS/JSON.
- nginx → API: HTTP en loopback.
- API → RDS: SQL + TLS.
- API → Proveedor IA: HTTPS/JSON.
- API → sistema de logs/auditoría: escritura local/DB.

**Notas:**

- El navegador no accede a RDS.
- Las claves de IA solo están en el backend.
- nginx no cachea respuestas autenticadas.

---

## 9. Modelo relacional (MR-01)

**Objetivo:** representar las 21 tablas, sus PK, FK y cardinalidades.

**Grupos que deben distinguirse visualmente:**

1. Identidad: `users`, `player_profiles`, `refresh_tokens`, `login_attempts`.
2. Comunidad: `clans`, `clan_members`, `clan_posts`, `clan_challenges`.
3. Torneos: `tournaments`, `tournament_teams`, `tournament_team_members`, `tournament_matches`.
4. Partidos: `matches`, `match_registrations`, `match_teams`, `match_team_members`, `match_events`, `ratings`.
5. QR: `qr_codes`, `qr_validations`.
6. Control: `audit_logs`.

**Relaciones obligatorias:** ver la tabla completa en `02-modelo-datos.md`, sección 3.

**Reglas de dibujo:**

- Marcar PK con `PK` y FK con `FK`.
- Indicar cardinalidad en ambos extremos.
- Nombrar las relaciones con verbos.
- Incluir las claves únicas importantes: email, clan tag, inscripción, rating, QR hash.
- Diferenciar `CASCADE`, `SET NULL` y `RESTRICT` con una leyenda.
- No omitir `tournament_matches` ni `clan_challenges`.
- No agregar tablas que no existan en `01_schema.sql`.

---

## 10. Arquitectura / despliegue (AR-01)

**Objetivo:** mostrar nodos, artefactos y protocolos del despliegue real.

**Nodos:**

1. Dispositivo del usuario (navegador).
2. AWS EC2 Ubuntu 24.04.
   - nginx.
   - SPA compilada en `/opt/futgool/frontend/dist`.
   - uvicorn/FastAPI en `127.0.0.1:8000`.
   - systemd `futgool-api`.
3. Amazon RDS MySQL 8.
4. Proveedor de IA.
5. Route 53 / Certbot (previsto, no activo en el despliegue actual).

**Artefactos:**

- `index.html`, JS y CSS con hash.
- `futgool-api.service`.
- `futgool.conf` y snippets de cabeceras.
- Esquema SQL y seed.
- Variables `FUTGOOL_*`.

**Protocolos:**

- HTTPS/JSON (cuando exista TLS) o HTTP/JSON en la demo actual.
- HTTP loopback nginx → uvicorn.
- SQL + TLS uvicorn → RDS.
- HTTPS/JSON API → proveedor IA.

**Nota obligatoria:** el diagrama debe indicar que el despliegue actual es HTTP sobre IP y que HTTPS/HSTS está pendiente. No dibujar una HA que no existe.

---

## 11. Diagrama de estados del partido (ED-01)

**Estados:** `scheduled`, `in_progress`, `finished`, `cancelled`.

**Transiciones:**

| Desde | Evento | Hacia | Condición |
|---|---|---|---|
| `scheduled` | iniciar | `in_progress` | Al menos 2 confirmados y gestor autorizado |
| `scheduled` | cancelar | `cancelled` | Gestor autorizado y motivo |
| `in_progress` | finalizar | `finished` | Sin eventos pendientes |
| `in_progress` | cancelar | `cancelled` | Gestor autorizado |
| `finished` | — | — | Estado final |
| `cancelled` | — | — | Estado final |

**Estados del QR (opcional):** activo, usado, expirado, revocado.

---

## 12. Diseños de interfaz (UI-01 a UI-03)

Los diseños de interfaz pueden entregarse de dos formas complementarias:

1. **Capturas reales** del sistema desplegado (obligatorias).
2. **Wireframes de baja fidelidad** dibujados a mano o en la herramienta, sin IA.

### UI-01 — Dashboard

Debe mostrar: sidebar, tarjeta de rol, KPIs, próximos partidos, accesos rápidos y estado de carga.

### UI-02 — Detalle de partido

Debe mostrar: cabecera con marcador, pestañas, lista de jugadores, equipos, eventos, QR y evaluaciones.

### UI-03 — Validación QR

Debe mostrar: selector de cámara, entrada manual, resultado y mensajes de error.

**Regla:** los wireframes no reemplazan las capturas reales; sirven para explicar la intención de diseño.

---

## 13. Coherencia entre diagramas

| Elemento | Debe coincidir en |
|---|---|
| Actores | CU-01, CU-02, CU-03, CU-04, DA-01, DA-02 |
| `Usuario`, `Partido`, `EventoPartido`, `Evaluacion` | CL-01, MR-01, DS-03, DS-05 |
| `CodigoQR`, `ValidacionQR` | CL-01, MR-01, DS-06, DA-02 |
| `Torneo`, `EquipoTorneo`, `PartidoTorneo` | CL-01, MR-01, DS-07, DA-03 |
| `Clan`, `MiembroClan`, `DesafioClan` | CL-01, MR-01, CU-01 |
| Nodos y componentes | DC-01, AR-01 |
| Estados del partido | ED-01, DS-05, DA-01 |
| Nombres de tablas | MR-01 y `database/01_schema.sql` |
| Nombres de endpoints | DS-01 a DS-07 y `docs/04-api.md` |

---

## 14. Checklist antes de exportar

- [ ] El diagrama fue dibujado por un integrante, no generado por IA.
- [ ] Los nombres coinciden con el código y la base de datos.
- [ ] Todas las relaciones tienen cardinalidad.
- [ ] No hay actores, clases o tablas inventadas.
- [ ] Las decisiones y reglas están anotadas.
- [ ] El diagrama se entiende sin explicación oral.
- [ ] Se guardó el archivo fuente editable.
- [ ] Se exportó PNG/SVG legible.
- [ ] Se revisó que no haya texto cortado ni superpuesto.
- [ ] Se puede explicar en la defensa qué muestra y por qué se diseñó así.
