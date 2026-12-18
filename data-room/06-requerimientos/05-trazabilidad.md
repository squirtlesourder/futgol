# Matriz de trazabilidad

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Propósito:** demostrar que cada necesidad tiene requerimiento, historia, módulo, implementación y prueba.

---

## 1. Necesidades → requerimientos

| Necesidad | Requerimientos | Historias |
|---|---|---|
| N-01 Centralizar partidos | RF-10, RF-11, RF-12, RF-13, RF-14, RF-15 | HU-07, HU-08 |
| N-02 Asistencia sin fraude | RF-14, RF-19 | HU-09 |
| N-03 Validar resultados | RF-18, RF-37 | HU-11, HU-19 |
| N-04 Historial deportivo | RF-08, RF-20 | HU-06, HU-12 |
| N-05 Torneos | RF-21 a RF-25 | HU-13 |
| N-06 Comunidad | RF-26 a RF-29 | HU-14, HU-15 |
| N-07 Responsabilidades | RF-32, RF-37 | HU-16, HU-19 |
| N-08 Trazabilidad | RF-34, RF-40 | HU-17 |
| N-09 Menos carga administrativa | RF-32, RF-35 | HU-16, HU-17 |
| N-10 Proteger cuentas | RF-01 a RF-05, RNF-01 | HU-01, HU-02, HU-03 |
| N-11 Consulta rápida | RF-07, RF-09, RF-30 | HU-05, HU-06, HU-18 |
| N-12 Operar en navegador | RNF-09, RNF-11 | HU-20 |

---

## 2. Requerimientos funcionales → módulo → implementación → prueba

| RF | Módulo | Implementación principal | Endpoint / pantalla | Prueba o evidencia | Estado |
|---|---|---|---|---|---|
| RF-01 | M01 | `routers/auth.py` register | `POST /auth/register`, `/register` | Suite auth | C |
| RF-02 | M01 | `security.py`, login | `POST /auth/login`, `/login` | Suite auth | C |
| RF-03 | M01 | refresh rotativo | `POST /auth/refresh` | Suite auth | C |
| RF-04 | M01 | logout y revocación | `POST /auth/logout` | Suite auth | C |
| RF-05 | M01 | cambio de contraseña | `PUT /auth/password` | Verificación manual | C |
| RF-06 | M02 | `auth.py`, `Profile.jsx` | `PUT /auth/profile` | Manual + API | C |
| RF-07 | M02 | `players.py`, paginación | `GET /players`, `/app/players` | Selenium + suite | C |
| RF-08 | M02/M06 | ficha y estadísticas | `GET /players/{id}` | Manual | C |
| RF-09 | M02/M06 | comparación H2H | `GET /players/{id}/compare/{other}` | Manual + suite | C |
| RF-10 | M03 | `matches.py` listado | `GET /matches`, `/app/matches` | Suite + Selenium | C |
| RF-11 | M03 | creación de partido | `POST /matches`, `/app/matches/new` | Suite partido | C |
| RF-12 | M03 | edición con permisos | `PUT /matches/{id}` | Suite partido | C |
| RF-13 | M03 | inscripción y espera | `POST/DELETE /matches/{id}/register` | Suite partido | C |
| RF-14 | M03 | asistencia idempotente | `POST /matches/{id}/attendance` | Suite partido | C |
| RF-15 | M03/M05 | estados del partido | `start`, `finalize`, `cancel` | Suite partido | C |
| RF-16 | M04 | equipos manuales | `POST /matches/{id}/teams/manual` | Suite partido | C |
| RF-17 | M04 | balanceo | `GET/POST /matches/{id}/balance` | Suite partido | C |
| RF-18 | M05 | eventos y validación | `POST /matches/{id}/events` y `validate` | Suite partido | C |
| RF-19 | M09 | QR hash y un solo uso | `POST /matches/{id}/qr`, `POST /qr/validate` | Suite + manual | C |
| RF-20 | M06 | ratings 1–5 | `GET/POST /matches/{id}/ratings` | Suite partido | C |
| RF-21 | M07 | creación de torneo | `POST /tournaments` | Suite torneo | C |
| RF-22 | M07 | equipos y plantillas | `POST /tournaments/{id}/teams` | Suite torneo | C |
| RF-23 | M07 | fixture / cuadro | `POST /tournaments/{id}/generate` | Suite torneo | C |
| RF-24 | M07 | tabla de posiciones | Vista `v_tournament_standings` | Suite torneo | C |
| RF-25 | M07 | bloqueo de torneo | Validación `TOURNAMENT_LOCKED` | Suite torneo | C |
| RF-26 | M08 | crear clan | `POST /clans` | Suite clanes | C |
| RF-27 | M08 | membresías y roles | `join`, `respond`, `role`, `delete` | Suite clanes | C |
| RF-28 | M08 | muro | `POST/DELETE /clans/{id}/posts` | Suite clanes | C |
| RF-29 | M08 | desafíos | `POST /clans/challenges` y `respond` | Suite clanes | C |
| RF-30 | M10 | asistente | `POST /assistant/chat` | Manual | C |
| RF-31 | M10 | fallback | `assistant.py` | Manual | C |
| RF-32 | M11 | dashboard por rol | `GET /dashboard`, `/app` | Manual 3 roles | C |
| RF-33 | M11 | usuarios y roles | `/admin/users` y mutaciones | Suite admin | C |
| RF-34 | M11 | auditoría | `GET /admin/audit` | Suite admin | C |
| RF-35 | M11 | métricas | `GET /admin/stats` | Suite admin | C |
| RF-36 | M12 | landing | `/`, `GET /public/stats` | Manual | C |
| RF-37 | M01/M11 | autorización | `permissions.py`, `require_roles` | Suite + simulación 2026-12-13 | C |
| RF-38 | M01/M12 | validación y errores | `validation.py`, `errors.py` | Suite + simulación | C |
| RF-39 | M01/M10 | rate limiting | login y asistente | Suite + revisión | C |
| RF-40 | M01/M09/M11 | auditoría e intentos | `audit.py`, tablas de control | Suite + BD | C |

Leyenda: `C` = cumplido y verificado; `P` = parcial; `F` = futuro.

---

## 3. Requerimientos no funcionales → evidencia

| RNF | Evidencia | Dónde se verifica |
|---|---|---|
| RNF-01 | bcrypt coste 12, JWT HS256, refresh rotativo | `security.py`; suite auth |
| RNF-02 | 403 para jugador/árbitro en admin | Suite; simulación 2026-12-13 |
| RNF-03 | Consultas parametrizadas | `db.py`, routers; payload SQLi → 422 |
| RNF-04 | Errores por campo y límites | `validation.py`; formularios |
| RNF-05 | 5 intentos/15 min; 12 consultas/min | `auth.py`, `assistant.py` |
| RNF-06 | CSP y cabeceras | `evidencias/cabeceras-http-2026-12-13.txt` |
| RNF-07 | Health y systemd | `evidencias/estado-despliegue-2026-12-13.txt` |
| RNF-08 | Paginación y build | Suite; `npm run build` |
| RNF-09 | Breakpoints y responsive | `docs/03-screens-components.md`; manual |
| RNF-10 | Labels y `aria-invalid` | Componentes UI; revisión |
| RNF-11 | Chrome 158 / Edge | Selenium |
| RNF-12 | Capas y documentación | `docs/01-architecture.md` |
| RNF-13 | `audit_logs`, `qr_validations`, `login_attempts` | Esquema; admin |
| RNF-14 | Datos mínimos y secretos | Esquema; `.env.example` |
| RNF-15 | MySQL/MariaDB y `FUTGOOL_*` | `docs/05-install-run.md` |
| RNF-16 | Snapshots y restauración | `deploy/README.md` |
| RNF-17 | Logs y health | `main.py`, `db.py` |
| RNF-18 | Límite declarado | `docs/08-decisions.md` |
| RNF-19 | Pendiente HTTPS/HSTS | `deploy/nginx/futgool.conf` |
| RNF-20 | Documentación | `README.md`, `docs/`, `deploy/` |

---

## 4. Historias → pruebas

| Historia | Casos de prueba | Evidencia |
|---|---|---|
| HU-01 | TC-AUTH-01, TC-AUTH-02 | Suite auth |
| HU-02 | TC-AUTH-03, TC-AUTH-04, TC-AUTH-05 | Suite auth |
| HU-03 | TC-AUTH-06, TC-AUTH-07 | Suite auth |
| HU-04 | TC-PROF-01 | Manual |
| HU-05 | TC-UI-01 | Selenium smoke |
| HU-06 | TC-PROF-02 | Manual |
| HU-07 | TC-MATCH-01, TC-MATCH-02 | Suite partido |
| HU-08 | TC-MATCH-03, TC-MATCH-04 | Suite partido |
| HU-09 | TC-QR-01, TC-QR-02, TC-QR-03 | Suite + manual |
| HU-10 | TC-MATCH-05, TC-MATCH-06 | Suite partido |
| HU-11 | TC-EVT-01, TC-EVT-02, TC-EVT-03 | Suite partido |
| HU-12 | TC-RATE-01, TC-RATE-02 | Suite partido |
| HU-13 | TC-TOUR-01 a TC-TOUR-04 | Suite torneo |
| HU-14 | TC-CLAN-01, TC-CLAN-02 | Suite clanes |
| HU-15 | TC-CLAN-03 | Suite clanes |
| HU-16 | TC-UI-02 | Manual 3 roles |
| HU-17 | TC-ADMIN-01 a TC-ADMIN-04 | Suite admin |
| HU-18 | TC-ASSIST-01 | Manual |
| HU-19 | TC-SEC-01 a TC-SEC-04 | Simulación 2026-12-13 |
| HU-20 | TC-UI-03 | Manual |

---

## 5. Cobertura de pruebas por bloque

| Bloque | Aserciones | Requerimientos cubiertos |
|---|---|---|
| Autenticación, JWT y permisos | 38 | RF-01 a RF-05, RF-32, RF-37, RF-39 |
| Ciclo completo de partido | 38 | RF-10 a RF-20 |
| Torneo y fixture | 13 | RF-21 a RF-25 |
| Clanes y desafíos | 7 | RF-26 a RF-29 |
| Registro y administración | 12 | RF-01, RF-33 a RF-35, RF-40 |
| **Total** | **108** | — |

---

## 6. Huecos de trazabilidad declarados

| Hueco | Impacto | Acción |
|---|---|---|
| Entrevista formal no registrada | N-01 a N-12 no tienen fuente primaria fechada | Completar `01-entrevistas-necesidades.md` |
| Validación del cliente no firmada | No hay aceptación formal | Completar `04-validacion-cambios.md` |
| Diagramas no dibujados | Punto 7 incompleto | Dibujar a mano y exportar |
| Repositorio GitHub no publicado | Punto 8 incompleto | Publicar y enlazar |
| Informe ZAP no adjunto | Punto 9 parcial | Exportar HTML/JSON de ZAP |
| HTTPS/HSTS no configurados | RNF-19 pendiente | Configurar dominio y Certbot |
| Simulaciones de incidentes acotadas | Punto 9 parcial | Ejecutar el plan de `06-incidentes.md` |
