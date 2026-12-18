# Punto 8 — Desarrollo de módulos

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Estado:** módulos documentados; responsables, capturas y repositorio GitHub pendientes de completar.

---

## 1. Mapa de módulos

| ID | Módulo | Tipo | Backend | Frontend | Estado |
|---|---|---|---|---|---|
| M01 | Autenticación y sesión | Funcional | `routers/auth.py`, `security.py` | `Login.jsx`, `Register.jsx`, `AuthContext` | Terminado |
| M02 | Perfiles y directorio | Funcional | `routers/auth.py`, `players.py` | `Profile.jsx`, `Players.jsx`, `PlayerProfile.jsx`, `Compare.jsx` | Terminado |
| M03 | Partidos e inscripciones | Funcional | `routers/matches.py`, `services/match_service.py` | `Matches.jsx`, `MatchDetail.jsx`, `MatchForm.jsx` | Terminado |
| M04 | Equipos y balanceo | Funcional | `services/balance_service.py` | `TeamPanel`, `BalancePreview` | Terminado |
| M05 | Eventos y validación arbitral | Funcional | `routers/matches.py` | `EventTimeline`, `EventForm` | Terminado |
| M06 | Reputación y estadísticas | Funcional | `routers/ratings.py`, `stats.py` | `RatingPanel`, `RatingChart`, `StatComparison` | Terminado |
| M07 | Torneos | Funcional | `routers/tournaments.py`, `services/tournament_service.py` | `Tournaments.jsx`, `TournamentDetail.jsx` | Terminado |
| M08 | Clanes y comunidad | Funcional | `routers/clans.py` | `Clans.jsx`, `ClanDetail.jsx` | Terminado |
| M09 | Asistencia QR | Funcional | `routers/qr.py`, `services/qr_service.py` | `QrValidate.jsx`, `QrPanel` | Terminado |
| M10 | Asistente Chieku | Funcional | `routers/assistant.py` | `AssistantDock` | Terminado |
| M11 | Administración y auditoría | Funcional | `routers/admin.py`, `audit.py` | `Admin.jsx` | Terminado |
| M12 | Frontend y experiencia | Transversal | — | `App.jsx`, `components/`, `styles/` | Terminado |
| M13 | Datos y despliegue | Transversal | `database/`, `deploy/` | — | Parcial (HTTPS pendiente) |

---

## 2. Matriz de responsabilidades

> Completar con los nombres reales del equipo. Si el equipo es unipersonal, una misma persona puede cubrir varios roles, pero debe declararse con transparencia.

| Rol | Integrante | Responsabilidades | Módulos |
|---|---|---|---|
| Product Owner / Analista | `[COMPLETAR]` | Requerimientos, entrevista, priorización, validación | Punto 6 |
| Arquitecto / Backend | `[COMPLETAR]` | FastAPI, seguridad, base de datos, servicios | M01–M11, M13 |
| Desarrollador Frontend | `[COMPLETAR]` | SPA, componentes, estilos, accesibilidad | M02–M12 |
| QA / Pruebas | `[COMPLETAR]` | Plan, casos, ejecución, registro de errores | Punto 9 |
| Seguridad / DevOps | `[COMPLETAR]` | JWT, OWASP, nginx, despliegue, ZAP | M01, M09, M13 |
| DBA | `[COMPLETAR]` | Esquema, vistas, integridad, backups | M13 |
| Líder de proyecto | `[COMPLETAR]` | Planificación, avances, GitHub, actas | Punto 8 y 10 |

### Asignación por módulo

| Módulo | Responsable | Revisor | Evidencia de participación |
|---|---|---|---|
| M01 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M02 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M03 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M04 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M05 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M06 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M07 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M08 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M09 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M10 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M11 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M12 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |
| M13 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` |

---

## 3. Documentos del punto 8

| Documento | Contenido |
|---|---|
| `modulos.md` | Detalle de cada módulo: objetivo, funcionalidades, endpoints, tablas, tecnologías, evidencias y límites |
| `avances-versiones.md` | Registro de avances por etapa y versiones del software |
| `integracion-colaboracion.md` | Evidencias de integración, GitHub, ramas, commits y trabajo colaborativo |
| `capturas/README.md` | Lista exacta de capturas con ruta, rol y nombre de archivo |

---

## 4. Tecnologías por capa

| Capa | Tecnologías | Módulos |
|---|---|---|
| Frontend | React 18.3.1, React Router 6.30.1, Vite 5.4.14, CSS propio, `html5-qrcode`, `qrcode` | M02–M12 |
| Backend | Python 3.12, FastAPI, uvicorn, SQLAlchemy 2, PyMySQL, PyJWT, bcrypt, pydantic-settings | M01–M11 |
| Base de datos | MySQL 8 / MariaDB 10.4+, InnoDB, vistas, CHECK, FK, índices | M13 |
| Infraestructura | AWS EC2 Ubuntu 24.04, Amazon RDS, nginx, systemd, Certbot (previsto) | M13 |
| Pruebas | `unittest`, `httpx`/`TestClient`, Selenium 4.54, Chrome/Edge, ffmpeg | Punto 9 |

---

## 5. Checklist del punto 8

- [x] Documentación de cada módulo.
- [x] Funcionalidades por módulo.
- [x] Tecnologías utilizadas.
- [x] Registro de avances.
- [x] Evidencias de integración.
- [x] Registro de versiones.
- [ ] Responsable real de cada módulo.
- [ ] Capturas de pantalla reales.
- [ ] Enlace al repositorio GitHub.
- [ ] Evidencias de trabajo colaborativo (commits, ramas, PR, issues).
- [ ] Revisión de que cada módulo tenga al menos una prueba o verificación.
