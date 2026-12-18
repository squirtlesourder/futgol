# Registro de avances y versiones

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión de referencia:** frontend `1.0.0`; API `2.0.0`  
**Última actualización:** 2026-12-13

> Las fechas marcadas `[COMPLETAR]` deben tomarse del historial real de reuniones o commits. Las fechas de evidencia (2026-12-05 y 2026-12-13) sí corresponden a artefactos existentes.

---

## 1. Resumen de avances

| Etapa | Objetivo | Entregable | Estado | Evidencia |
|---|---|---|---|---|
| 0 | Análisis y decisiones iniciales | Alcance, roles, arquitectura objetivo | Completada | `docs/07-staged-plan.md` |
| 1 | Diseño de base de datos | 21 tablas, 4 vistas, seed | Completada | `database/01_schema.sql`, `02_seed.sql` |
| 2 | Backend y autenticación inicial (PHP) | API base, login, permisos, auditoría | Completada y reemplazada | `backend/` histórico |
| 3 | Partidos, inscripciones y equipos | Ciclo operativo | Completada | `docs/07-staged-plan.md` |
| 4 | Reputación, torneos, clanes y QR | Funciones comunitarias | Completada | Servicios y suites |
| 5 | Frontend React | 18 pantallas, rutas, responsive | Completada | `frontend/src/` |
| 6 | Endurecimiento y pruebas | Suite, verificación manual | Completada | `docs/06-testing.md` |
| 7 | Documentación inicial | README y docs | Completada | `docs/` |
| 8 | Migración a Python + RDS + JWT | FastAPI, JWT, refresh, suite 108 | Completada | `backend-py/`, `tests/api_smoke_py.py` |
| 9 | Despliegue AWS y documentación final | EC2, nginx, systemd, guía | Completada | http://13.59.94.133, `deploy/` |
| 10 | Paginación, filtros y evidencia E2E | 20 por página, 36 jugadores, video | Completada | Selenium, `/api/public/stats` |
| 11 | Correcciones ZAP y cabeceras | CSP, `server_tokens off`, headers | Completada | Evidencia HTTP 2026-12-13 |

---

## 2. Registro cronológico de avances

| Fecha | Avance | Responsable | Evidencia | Estado |
|---|---|---|---|---|
| `[COMPLETAR]` | Constitución del equipo y definición de roles | `[COMPLETAR]` | Acta | Completado |
| `[COMPLETAR]` | Entrevista y levantamiento inicial | `[COMPLETAR]` | `06-requerimientos/` | Pendiente de fecha real |
| `[COMPLETAR]` | Modelo relacional y seed | `[COMPLETAR]` | `database/` | Completado |
| `[COMPLETAR]` | Autenticación y permisos | `[COMPLETAR]` | `backend-py/app/security.py` | Completado |
| `[COMPLETAR]` | Ciclo de partido | `[COMPLETAR]` | `routers/matches.py` | Completado |
| `[COMPLETAR]` | Ratings, torneos, clanes y QR | `[COMPLETAR]` | Servicios y routers | Completado |
| `[COMPLETAR]` | Frontend de 18 pantallas | `[COMPLETAR]` | `frontend/src/pages/` | Completado |
| `[COMPLETAR]` | Migración a FastAPI + JWT | `[COMPLETAR]` | `backend-py/` | Completado |
| `[COMPLETAR]` | Despliegue en EC2 + RDS | `[COMPLETAR]` | http://13.59.94.133 | Completado |
| 2026-12-05 | Grabación de prueba Selenium de humo | `[COMPLETAR]` | `artifacts/players-smoke-20261205-124212.mp4` | Completado |
| 2026-12-05 | Grabación del recorrido completo | `[COMPLETAR]` | `artifacts/full-flow-20261205-124028.mp4` | Completado |
| 2026-12-13 | Verificación de cabeceras y health | `[COMPLETAR]` | `09-calidad-seguridad/evidencias/` | Completado |
| 2026-12-13 | Simulaciones controladas de acceso y token | `[COMPLETAR]` | `09-calidad-seguridad/evidencias/simulacion-2026-12-13.txt` | Completado |

---

## 3. Versiones del software

### 3.1 Criterio de versionado

Se usa un esquema tipo SemVer simplificado:

- **Mayor:** cambio de arquitectura o contrato que rompe compatibilidad.
- **Menor:** nueva funcionalidad compatible.
- **Parche:** corrección de error, seguridad o documentación.

### 3.2 Historial

| Versión | Fecha | Alcance | Evidencia | Estado |
|---|---|---|---|---|
| `v0.1.0` | `[COMPLETAR]` | Análisis, alcance y modelo de datos | Esquema importable | Histórica |
| `v0.2.0` | `[COMPLETAR]` | Auth, partidos, inscripciones y equipos (PHP) | Suite PHP 70 aserciones | Histórica |
| `v0.3.0` | `[COMPLETAR]` | Ratings, torneos, clanes y QR | Servicios y seed | Histórica |
| `v0.4.0` | `[COMPLETAR]` | SPA React de 18 pantallas | Build de producción | Histórica |
| `v0.5.0` | `[COMPLETAR]` | Pruebas y documentación inicial | `docs/` | Histórica |
| `v0.6.0` | `[COMPLETAR]` | Migración a FastAPI + JWT + RDS | Suite 108/108 | Histórica |
| `v1.0.0` | `[COMPLETAR]` | Despliegue AWS y entrega | http://13.59.94.133 | Actual |
| `v1.1.0` | `[COMPLETAR]` | Paginación de 20, 36 jugadores, sticky filters | Selenium + API stats | Actual |
| `v1.1.1` | `[COMPLETAR]` | Correcciones ZAP y cabeceras | Evidencia HTTP 2026-12-13 | Actual |

> El frontend declara `"version": "1.0.0"` en `package.json`. El endpoint `/api/health` informa `version: 2.0.0` para la API Python, que corresponde a la segunda implementación del backend (la primera fue PHP). No es una contradicción: son versiones de artefactos distintos. Si se desea unificar, actualizar ambos y documentar la equivalencia.

### 3.3 Versiones de dependencias principales

| Componente | Versión |
|---|---|
| React | 18.3.1 |
| React Router | 6.30.1 |
| Vite | 5.4.14 |
| `html5-qrcode` | 2.3.8 |
| `qrcode` | 1.5.4 |
| FastAPI | >=0.115, <1.0 |
| SQLAlchemy | >=2.0, <3.0 |
| PyMySQL | >=1.1, <2.0 |
| PyJWT | >=2.9, <3.0 |
| bcrypt | >=4.2, <6.0 |
| pydantic-settings | >=2.4, <3.0 |
| Selenium | 4.54.0 |
| Python | 3.12 |

---

## 4. Tablero de avances (equivalente Kanban)

> Si el equipo usó Trello, GitHub Projects, Notion o un tablero físico, adjuntar captura. Esta tabla es el registro mínimo.

| Backlog | En curso | En revisión | Terminado |
|---|---|---|---|
| `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` | Modelo de datos |
| | | | Auth y JWT |
| | | | Partidos e inscripciones |
| | | | Equipos y balanceo |
| | | | Eventos y validación |
| | | | Ratings y estadísticas |
| | | | Torneos |
| | | | Clanes |
| | | | QR |
| | | | Asistente |
| | | | Administración |
| | | | Despliegue |
| | | | Pruebas y video |
| | | | Correcciones ZAP |

**Evidencia del tablero:** `[COMPLETAR captura o enlace]`.

---

## 5. Hitos de evidencia

| Hito | Fecha | Artefacto | Dónde se presenta |
|---|---|---|---|
| Suite de integración aprobada | Última ejecución | 108/108 | `09-calidad-seguridad/02-casos-resultados.md` |
| Prueba Selenium de humo | 2026-12-05 | Video 0,57 MB | `tests/selenium/artifacts/` |
| Recorrido completo | 2026-12-05 | Video 4,48 MB, 2:10 | `tests/selenium/artifacts/` |
| Despliegue accesible | 2026-12-13 | `/api/health` ok | `evidencias/estado-despliegue-2026-12-13.txt` |
| Cabeceras de seguridad | 2026-12-13 | CSP y headers | `evidencias/cabeceras-http-2026-12-13.txt` |
| Simulación de acceso indebido | 2026-12-13 | 401/403/422 | `evidencias/simulacion-2026-12-13.txt` |

---

## 6. Control de versiones y GitHub

**Estado actual:** no hay repositorio Git inicializado en el workspace. Esto es un requisito pendiente del punto 8.

### 6.1 Acciones para publicar

1. Crear el repositorio remoto (GitHub, organización del equipo).
2. Inicializar Git en la raíz del proyecto.
3. Crear `.gitignore` para `node_modules/`, `.venv/`, `.env`, `__pycache__/`, `dist/`, `artifacts/*.mp4` si no se quieren versionar.
4. Hacer un commit inicial con el estado actual.
5. Crear una rama `main` y etiquetar `v1.0.0`.
6. Subir y verificar que el README se vea correctamente.
7. Reemplazar `[URL-GITHUB]` en `integracion-colaboracion.md`.

### 6.2 Convención de commits

| Prefijo | Uso | Ejemplo |
|---|---|---|
| `feat:` | Nueva funcionalidad | `feat: paginacion de jugadores` |
| `fix:` | Corrección | `fix: QR reutilizable` |
| `docs:` | Documentación | `docs: matriz de trazabilidad` |
| `test:` | Pruebas | `test: selenium recorrido completo` |
| `refactor:` | Refactorización | `refactor: servicio de torneos` |
| `chore:` | Mantenimiento | `chore: actualizar dependencias` |

### 6.3 Etiquetas

```text
v0.1.0  modelo de datos
v0.2.0  auth + partidos
v0.3.0  comunidad + torneos
v0.4.0  frontend
v0.6.0  migracion Python/JWT
v1.0.0  despliegue y entrega
v1.1.0  paginacion y evidencias
v1.1.1  correcciones ZAP
```

> Las etiquetas solo deben crearse cuando el repositorio exista y los commits correspondan a los artefactos reales. No inventar hashes.

---

## 7. Pendientes de este registro

- [ ] Fechas reales de cada etapa.
- [ ] Nombres de responsables.
- [ ] Captura del tablero Kanban.
- [ ] Enlace al repositorio GitHub.
- [ ] Tags y commits reales.
- [ ] Unificar la versión del frontend y la API o explicar la diferencia en la defensa.
