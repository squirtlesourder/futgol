# Arquitectura del software

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha:** 2026-12-13  
**Documento relacionado:** `../../docs/01-architecture.md` (referencia técnica detallada).

---

## 1. Resumen

Futgool es una aplicación web de tres capas desplegada en AWS:

- **Presentación:** SPA React 18 + React Router 6 + Vite 5, servida por nginx.
- **Aplicación:** API REST FastAPI sobre uvicorn, con Python 3.12, SQLAlchemy 2, PyJWT y bcrypt.
- **Datos:** MySQL 8 en Amazon RDS (MariaDB 10.4+ compatible en local), 21 tablas y 4 vistas.
- **Servicios externos:** proveedor de IA (DeepSeek/OpenAI) solo desde el backend, con fallback local.

El navegador nunca se conecta a MySQL ni recibe credenciales de base de datos. La API es la única capa con acceso a la base y concentra autenticación, autorización, validación y auditoría.

---

## 2. Vista de contexto

```text
┌────────────────┐        HTTP/JSON        ┌─────────────────────────────┐
│ Jugador        │ ──────────────────────► │ Futgool Player App          │
│ Árbitro        │ ◄────────────────────── │ (SPA + API + base de datos) │
│ Administrador  │                         └──────────────┬──────────────┘
└────────────────┘                                        │
                                                          │ HTTPS (solo backend)
                                                          ▼
                                              ┌──────────────────────────┐
                                              │ DeepSeek / OpenAI        │
                                              │ Asistente Chieku         │
                                              └──────────────────────────┘
```

**Actores externos:** usuarios de la comunidad, proveedor de IA y servicios de AWS (EC2, RDS, Route 53, Certbot/Let's Encrypt cuando exista dominio).

**Sistemas externos:** ninguno de negocio. No hay pagos, correo transaccional ni federación de identidades.

---

## 3. Vista de contenedores

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Navegador                                                              │
│ React 18 + Vite · rutas protegidas · localStorage (access + refresh)   │
│ CSS responsive · html5-qrcode · fetch con Bearer JWT                   │
└───────────────────────────────┬────────────────────────────────────────┘
                                │ HTTP(S) /api/*
                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│ EC2 Ubuntu 24.04                                                       │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ nginx                                                              │ │
│ │  /        → /opt/futgool/frontend/dist (SPA)                       │ │
│ │  /api/    → 127.0.0.1:8000 (proxy inverso)                        │ │
│ │  CSP, cabeceras de seguridad, gzip, server_tokens off              │ │
│ └───────────────────────────────┬────────────────────────────────────┘ │
│                                 │ loopback                             │
│ ┌───────────────────────────────▼────────────────────────────────────┐ │
│ │ uvicorn + FastAPI (systemd: futgool-api)                          │ │
│ │  routers → services → db.py → SQLAlchemy/PyMySQL                  │ │
│ │  security · validation · permissions · audit · stats              │ │
│ └───────────────────────────────┬────────────────────────────────────┘ │
└─────────────────────────────────┼──────────────────────────────────────┘
                                  │ SQL + TLS (CA de RDS)
                                  ▼
                    ┌──────────────────────────────┐
                    │ Amazon RDS for MySQL 8       │
                    │ 21 tablas + 4 vistas        │
                    └──────────────────────────────┘
```

---

## 4. Vista de componentes del backend

| Componente | Archivo | Responsabilidad |
|---|---|---|
| Arranque y middleware | `app/main.py` | FastAPI, CORS, manejadores de error, `/api/health` |
| Configuración | `app/config.py` | Settings con prefijo `FUTGOOL_`, cacheado con `lru_cache` |
| Acceso a datos | `app/db.py` | Engine, pool, `fetch_all`, `fetch_one`, `execute`, transacciones, ping |
| Seguridad | `app/security.py` | bcrypt, JWT, refresh opaco, hash de tokens |
| Autorización | `app/permissions.py`, `app/deps.py` | Perfiles de rol, capacidades, usuario actual |
| Validación | `app/validation.py` | Reglas declarativas, errores por campo |
| Errores | `app/errors.py` | `ApiError` y contrato uniforme |
| Auditoría | `app/audit.py` | Registro de acciones sensibles sin romper la operación |
| Estadísticas | `app/stats.py` | Consultas de métricas y vistas |
| Servicios | `app/services/` | Partidos, balanceo, QR y torneos |
| Routers | `app/routers/` | Auth, dashboard, players, matches, ratings, qr, tournaments, clans, assistant, admin |
| Limpieza | `app/cleanup.py` | Tareas de mantenimiento de tokens/QR |

### Routers

| Router | Prefijo | Funciones |
|---|---|---|
| `auth.py` | `/auth` | Registro, login, refresh, logout, perfil, contraseña, permisos |
| `dashboard.py` | `/dashboard` | Payload distinto por rol |
| `players.py` | `/players` | Directorio, ficha, comparación |
| `matches.py` | `/matches` | CRUD, inscripciones, asistencia, estados, equipos, eventos |
| `ratings.py` | `/matches/{id}/ratings` | Evaluaciones y resumen |
| `qr.py` | `/matches/{id}/qr`, `/qr` | Generación, historial, validación y revocación |
| `tournaments.py` | `/tournaments` | Torneos, equipos, fixture y tabla |
| `clans.py` | `/clans` | Clanes, miembros, muro y desafíos |
| `assistant.py` | `/assistant` | Estado y chat en lenguaje natural |
| `admin.py` | `/admin` | Usuarios, roles, estado, métricas y auditoría |
| `common.py` | `/roles`, `/public/stats` | Catálogo público |

---

## 5. Vista de componentes del frontend

| Grupo | Componentes | Responsabilidad |
|---|---|---|
| Layout | `AppLayout`, `ProtectedRoute`, `GuestRoute`, `Logo`, `RoleGate` | Shell, navegación, guardas y render por rol |
| UI | `Button`, `Input`, `Select`, `Modal`, `Tabs`, `Pagination`, `Alert`, `Skeleton`, `Stars`, `StatTile` | Primitivas accesibles y consistentes |
| Dominio | `MatchCard`, `ScoreBoard`, `TeamPanel`, `EventTimeline`, `StandingsTable`, `FixtureList`, `BracketView`, `BalancePreview`, `QrPanel`, `RatingPanel`, `PlayerCard`, `RatingChart`, `StatComparison`, `ClanCard`, `PostFeed`, `ChallengeList` | Piezas de negocio reutilizables |
| Contextos | `AuthContext`, `ToastContext` | Sesión, refresh automático, notificaciones |
| API | `src/api/` | Cliente HTTP con Bearer, endpoints y manejo de errores |
| Páginas | `src/pages/` | 18 pantallas: landing, login, registro, dashboard, partidos, jugadores, comparador, torneos, clanes, QR, perfil, admin y 404 |

### Rutas principales

| Ruta | Pantalla | Acceso |
|---|---|---|
| `/` | Landing | Público |
| `/login`, `/register` | Autenticación | Solo invitados |
| `/app` | Dashboard | Autenticado |
| `/app/matches`, `/app/matches/new`, `/app/matches/:id` | Partidos | Autenticado |
| `/app/players`, `/app/players/:id`, `/app/compare` | Jugadores | Autenticado |
| `/app/tournaments`, `/app/tournaments/:id` | Torneos | Autenticado |
| `/app/clans`, `/app/clans/:id` | Clanes | Autenticado |
| `/app/qr` | Validación QR | Autenticado |
| `/app/profile` | Mi perfil | Autenticado |
| `/app/admin` | Administración | Solo admin |
| `*` | 404 | Público |

---

## 6. Flujo de una petición

1. El usuario interactúa con la SPA.
2. `AuthContext` adjunta `Authorization: Bearer <access_token>`.
3. nginx recibe `/api/*` y hace proxy a `127.0.0.1:8000`.
4. FastAPI resuelve dependencias: settings, usuario actual, permisos.
5. El router valida el payload con `validation.py`.
6. El router llama a un servicio o directamente a `db.py`.
7. SQLAlchemy ejecuta SQL parametrizado contra MySQL/RDS.
8. Se escribe auditoría si la acción es sensible.
9. La respuesta sigue el contrato `{success, data}` o `{success:false, error}`.
10. El frontend actualiza el estado, muestra un toast o redirige.

### Flujo de autenticación

```text
POST /auth/login
  → verifica email, estado y bcrypt
  → crea access JWT (30 min) + refresh opaco (7 días)
  → guarda hash SHA-256 del refresh en refresh_tokens
  → devuelve tokens, usuario, estadísticas, permisos y perfil de rol

Llamada autenticada
  → Authorization: Bearer <access>
  → valida firma, issuer y expiración
  → carga usuario y capacidades

401 TOKEN_EXPIRED
  → POST /auth/refresh { refresh_token }
  → valida hash, expiración y revocación
  → revoca el anterior y emite uno nuevo
  → reintenta la petición original una vez

Logout / cambio de contraseña
  → revoca todos los refresh de la cuenta
```

---

## 7. Patrones y decisiones de diseño

| Patrón / decisión | Dónde se aplica | Justificación |
|---|---|---|
| Arquitectura en capas | Routers → servicios → `db.py` → MySQL | Separar HTTP, negocio y persistencia; facilitar pruebas y mantenimiento |
| Service Layer | `services/match_service.py`, `balance_service.py`, `qr_service.py`, `tournament_service.py` | Concentrar reglas complejas fuera de los routers |
| Dependency Injection | `Depends(get_current_user)`, `Depends(require_roles(...))` | Componer autenticación y autorización sin repetir código |
| Guard / autorización declarativa | `require_roles`, `permissions.py` | Verificar permisos en el backend, no solo en la UI |
| DTO / validación declarativa | `validation.py`, settings de Pydantic | Validar entrada y devolver errores por campo |
| Data Access Layer | `db.py` con `fetch_all`, `fetch_one`, `execute`, `transaction` | Centralizar SQL parametrizado, serialización y pool |
| Strategy + fallback | Asistente: proveedor IA vs resumen determinista | Evitar dependencia total de un servicio externo |
| Read models con vistas SQL | `v_player_stats`, `v_tournament_standings`, `v_player_h2h`, `v_player_rating_history` | Evitar agregados duplicados y estadísticas huérfanas |
| Stateless API + Bearer JWT | Toda la API | Escalar horizontalmente sin sesiones en memoria |
| SPA con rutas protegidas | `ProtectedRoute`, `GuestRoute`, `RoleGate` | Mejorar UX sin confundir la UI con un control de seguridad |
| Configuración por entorno | `FUTGOOL_*`, `.env.example`, systemd | Evitar secretos en el repositorio y facilitar el despliegue |
| Auditoría transversal | `audit.py`, `audit_logs` | Trazabilidad de acciones sensibles |
| Transacciones | Inscripciones, equipos, QR, torneos | Evitar dobles asignaciones y estados inconsistentes |

### Decisiones relevantes

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| FastAPI + SQLAlchemy | PHP/MySQL del prototipo inicial | Cumplir la arquitectura del informe y separar API/SPA |
| JWT + refresh rotativo | Sesiones de servidor con CSRF | API stateless y cliente SPA |
| Bearer en `localStorage` | Cookie `HttpOnly` | Simplicidad académica; se reconoce el riesgo ante XSS y se mitiga con CSP |
| MySQL en RDS | Base local | Persistencia gestionada, backups y acceso restringido |
| nginx + uvicorn en loopback | Exponer uvicorn directamente | TLS, cabeceras, compresión y superficie mínima |
| Vista SQL para estadísticas | Tabla de agregados | Evitar inconsistencias entre resultados y estadísticas |
| Fallback determinista del asistente | Depender solo de IA | Disponibilidad y costo predecible |

---

## 8. Atributos de calidad

| Atributo | Decisión arquitectónica | Límite actual |
|---|---|---|
| Seguridad | bcrypt, JWT corto, refresh rotativo, autorización backend, CSP, consultas parametrizadas | HTTP sin HSTS; token en `localStorage` |
| Integridad | FK, CHECK, únicos, transacciones, eventos validados, auditoría | Sin migraciones versionadas formales |
| Disponibilidad | systemd, health check, RDS gestionado | Una EC2 y RDS Single-AZ; no HA |
| Rendimiento | Paginación 20, índices, pool de conexiones, gzip | Sin cache distribuida ni CDN |
| Usabilidad | SPA responsive, estados de carga/error/vacío, identidad por rol | Cámara QR requiere HTTPS o localhost |
| Mantenibilidad | Capas, servicios, documentación, configuración por entorno | Cobertura E2E acotada a Selenium |
| Observabilidad | Logs, health, auditoría | Sin métricas/alertas CloudWatch implementadas |
| Portabilidad | MySQL/MariaDB, variables de entorno, Ubuntu | Dependencia de AWS para el despliegue de referencia |

---

## 9. Despliegue

| Elemento | Configuración |
|---|---|
| Región / instancia | AWS EC2 `t3.small`, Ubuntu 24.04 LTS |
| IP | Elastic IP `13.59.94.133` |
| Frontend | Build Vite en `/opt/futgool/frontend/dist` |
| API | `uvicorn app.main:app --host 127.0.0.1 --port 8000` |
| Servicio | `systemd/futgool-api.service` |
| Proxy | nginx `deploy/nginx/futgool.conf` |
| Base de datos | Amazon RDS MySQL 8, acceso desde el security group de la EC2 |
| TLS | Certbot preparado; pendiente de dominio apuntado a la IP |
| Backups | Snapshots de RDS y reimportación local de esquema/seed |
| Secretos | Variables `FUTGOOL_*` en el entorno del servicio |

---

## 10. Límites y riesgos arquitectónicos

1. **HTTPS pendiente:** el despliegue actual usa HTTP sobre IP; sin dominio no se puede emitir certificado ni activar HSTS.
2. **Una sola instancia:** no hay Auto Scaling, ALB ni RDS Multi-AZ; es una arquitectura de demo.
3. **Tokens en `localStorage`:** expuestos ante un XSS; la CSP reduce el riesgo, pero una cookie `HttpOnly` sería más robusta.
4. **Sin migraciones versionadas:** los cambios de esquema se aplican con SQL numerado y snapshot previo.
5. **Asistente dependiente de terceros:** sin clave o sin red se usa el fallback; la calidad de las respuestas generadas no está garantizada.
6. **Cámara QR:** requiere `localhost` o HTTPS; la entrada manual es el respaldo.
7. **Sin CI/CD:** las pruebas se ejecutan manualmente; no hay pipeline automatizado.
8. **Sin observabilidad avanzada:** no hay métricas, trazas distribuidas ni alertas.
