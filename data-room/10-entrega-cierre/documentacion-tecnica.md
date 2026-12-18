# Documentación técnica

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Última actualización:** 2026-12-13  
**Audiencia:** equipo técnico, docente evaluador y responsables de mantenimiento.

> Este documento resume la implementación real. El detalle ampliado está en `../../docs/` y en las secciones 7, 8 y 9 del Data Room.

---

## 1. Visión general

Futgool es una aplicación web de tres capas:

```text
Navegador
  └─ SPA React + Vite
        └─ nginx (estático + proxy /api + cabeceras)
              └─ API FastAPI (uvicorn en 127.0.0.1:8000)
                    └─ MySQL 8 (Amazon RDS)
```

- El navegador nunca accede directamente a la base de datos.
- La API aplica autenticación, autorización, validación y reglas de negocio.
- nginx sirve el build y hace de proxy inverso.
- La API se ejecuta como servicio systemd.

---

## 2. Stack

| Capa | Tecnología | Versión |
|---|---|---|
| Frontend | React | 18.3.1 |
| Ruteo | React Router | 6.30.1 |
| Build | Vite | 5.4.14 |
| QR en cliente | `html5-qrcode` | 2.3.8 |
| Generación QR | `qrcode` | 1.5.4 |
| Backend | Python | 3.12 |
| Framework | FastAPI | >=0.115, <1.0 |
| Servidor | uvicorn | — |
| ORM | SQLAlchemy | >=2.0, <3.0 |
| Driver | PyMySQL | >=1.1, <2.0 |
| JWT | PyJWT | >=2.9, <3.0 |
| Hash | bcrypt | >=4.2, <6.0 |
| Configuración | pydantic-settings | >=2.4, <3.0 |
| Base de datos | MySQL 8 / MariaDB 10.4+ | InnoDB, utf8mb4 |
| Proxy | nginx | `server_tokens off` |
| Infraestructura | AWS EC2 Ubuntu 24.04 + RDS | — |
| Pruebas API | `unittest` + `TestClient` | — |
| Pruebas E2E | Selenium | 4.54.0 |

---

## 3. Estructura del repositorio

```text
futgool-player-app/
├── backend-py/           API FastAPI
│   ├── app/
│   │   ├── main.py       aplicación y routers
│   │   ├── config.py     variables FUTGOOL_*
│   │   ├── db.py         motor, pool y transacciones
│   │   ├── security.py   bcrypt, JWT y refresh
│   │   ├── deps.py       dependencias de autenticación
│   │   ├── permissions.py capacidades por rol
│   │   ├── validation.py validación de entrada
│   │   ├── audit.py      auditoría
│   │   ├── stats.py      estadísticas y vistas
│   │   ├── routers/      auth, players, matches, ratings,
│   │   │                 tournaments, clans, qr, admin,
│   │   │                 dashboard, assistant, public
│   │   └── services/     match, balance, tournament, qr
│   ├── requirements.txt
│   └── .env.example
├── backend/              implementación PHP histórica
├── database/
│   ├── 01_schema.sql     21 tablas y 4 vistas
│   ├── 02_seed.sql       datos demo
│   └── migrations/       migraciones numeradas
├── deploy/
│   ├── nginx/            sitio y snippets de cabeceras
│   ├── systemd/          servicios y timer de limpieza
│   ├── logrotate/
│   └── README.md         guía AWS, backups y operación
├── docs/                 documentación técnica original
├── frontend/
│   ├── src/
│   │   ├── pages/        18 pantallas
│   │   ├── components/   UI y dominio
│   │   ├── api/          cliente HTTP
│   │   ├── context/      Auth y Toast
│   │   └── styles/       CSS por capas
│   └── package.json
├── tests/
│   ├── api_smoke_py.py   108 aserciones de integración
│   └── selenium/         humo, recorrido completo y video
└── data-room/            esta documentación
```

---

## 4. Backend

### 4.1 Punto de entrada

`app/main.py` monta los routers bajo `/api` y registra el manejo uniforme de errores. La documentación interactiva queda en `/api/docs` y `/api/redoc`.

### 4.2 Configuración

Variables principales:

| Variable | Uso |
|---|---|
| `FUTGOOL_ENV` | `local` o `production` |
| `FUTGOOL_DB_HOST`, `PORT`, `NAME`, `USER`, `PASSWORD` | Conexión MySQL/RDS |
| `FUTGOOL_DB_SSL_CA` | CA para TLS con RDS |
| `FUTGOOL_JWT_SECRET` | Firma HS256 |
| `FUTGOOL_ACCESS_TTL_MIN` | Vida del access token (30) |
| `FUTGOOL_REFRESH_TTL_DAYS` | Vida del refresh (7) |
| `FUTGOOL_CORS_ORIGINS` | Orígenes permitidos |
| `FUTGOOL_ASSISTANT_*` | Proveedor de IA y límites |

Las variables se cargan con `pydantic-settings`; los secretos no se versionan.

### 4.3 Seguridad

- Contraseñas con bcrypt coste 12.
- Access JWT HS256 con `sub`, `role`, `iss`, `iat`, expiración y tipo.
- Refresh opaco de 7 días guardado como SHA-256.
- Rotación del refresh y revocación del anterior.
- Rate limit de login: 5 fallos por correo + IP en 15 minutos.
- Autorización por rol, propiedad y estado en cada router.
- Errores uniformes sin trazas internas.

### 4.4 Contrato de respuesta

Éxito:

```json
{ "success": true, "data": { } }
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Datos inválidos",
    "fields": { "email": "Formato inválido" }
  }
}
```

### 4.5 Routers y responsabilidad

| Router | Responsabilidad |
|---|---|
| `auth.py` | Registro, login, refresh, logout, perfil, contraseña |
| `players.py` | Directorio, ficha y comparación |
| `matches.py` | Partidos, inscripciones, equipos, eventos, asistencia |
| `ratings.py` | Evaluaciones |
| `tournaments.py` | Torneos, equipos, fixture y tabla |
| `clans.py` | Clanes, miembros, muro y desafíos |
| `qr.py` | Generación, revocación y validación de QR |
| `admin.py` | Usuarios, roles, estado, auditoría y métricas |
| `dashboard.py` | Dashboard por rol |
| `assistant.py` | Consultas de solo lectura |
| `public.py` | Health y estadísticas públicas |

### 4.6 Servicios de dominio

| Servicio | Regla que concentra |
|---|---|
| `match_service.py` | Estados, inscripción, lista de espera, eventos y finalización |
| `balance_service.py` | Formación equilibrada de equipos |
| `tournament_service.py` | Fixture de liga/eliminación y bloqueo |
| `qr_service.py` | Hash, expiración, uso único y bitácora |

### 4.7 Base de datos

- 21 tablas en seis grupos: identidad, comunidad, torneos, partidos, QR y control.
- 4 vistas: `v_player_stats`, `v_player_rating_history`, `v_tournament_standings`, `v_player_h2h`.
- Claves foráneas con `CASCADE`, `SET NULL` y `RESTRICT` según el caso.
- Restricciones `CHECK` para rangos y unicidad para evitar duplicados.
- Detalle en `07-diseno-arquitectura/02-modelo-datos.md`.

---

## 5. Frontend

### 5.1 Organización

| Carpeta | Contenido |
|---|---|
| `pages/` | 18 pantallas |
| `components/ui/` | Botones, campos, tabs, modales, alertas, skeletons |
| `components/` | Componentes de dominio: partido, equipos, QR, ratings |
| `api/` | Cliente HTTP, endpoints y manejo de errores |
| `context/` | `AuthContext` y `ToastContext` |
| `styles/` | Base, layout, componentes, features, páginas, responsive |

### 5.2 Sesión

- El access token y el refresh se guardan en `localStorage`.
- El cliente adjunta `Authorization: Bearer`.
- Ante `401 TOKEN_EXPIRED`, intenta `POST /auth/refresh` una sola vez.
- Si el refresh falla, limpia la sesión y redirige a `/login`.

### 5.3 Rutas protegidas

- `ProtectedRoute`: exige sesión.
- `GuestRoute`: impide volver al login si ya hay sesión.
- `RoleGate`: oculta acciones no permitidas.
- La seguridad real está en el backend; estas capas solo mejoran la experiencia.

### 5.4 Interfaz

- Tema oscuro, identidad por rol.
- Sidebar en escritorio, drawer y navegación inferior en móvil.
- Breakpoints en 1180, 980, 800, 680 y 520 px.
- Estados de carga, error, vacío y éxito.
- Detalle en `07-diseno-arquitectura/03-interfaces.md`.

---

## 6. Despliegue

| Elemento | Valor |
|---|---|
| URL | http://13.59.94.133 |
| Sistema | Ubuntu 24.04 en EC2 |
| Frontend | `/opt/futgool/frontend/dist` |
| API | `127.0.0.1:8000` |
| Servicio | `futgool-api` (systemd) |
| Proxy | nginx |
| Base | MySQL 8 en Amazon RDS |
| Logs | `/var/log/futgool/` |
| Limpieza | `futgool-cleanup.timer` |

### Cabeceras aplicadas

- `Content-Security-Policy` para SPA, Swagger y ReDoc.
- `X-Content-Type-Options: nosniff`.
- `X-Frame-Options: DENY`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy: camera=(self), geolocation=(), microphone=()`.
- `server_tokens off`.

### Límite conocido

El despliegue actual usa **HTTP sobre IP**. HTTPS y HSTS están pendientes de un dominio apuntando a la instancia y de Certbot. No se debe afirmar que el sitio es HTTPS.

---

## 7. Pruebas

| Suite | Comando | Resultado |
|---|---|---|
| Integración API | `python tests/api_smoke_py.py` desde `backend-py` | 108/108 |
| Selenium humo | `python tests/selenium/test_players_smoke.py` | 1/1 |
| Selenium completo | `python tests/selenium/test_full_flow.py` | 1/1 |
| Build | `npm run build` | Correcto |

La suite de integración usa `TestClient` y una base MySQL/MariaDB real; no hay mocks. No existen pruebas unitarias aisladas y así se declara en el plan de pruebas.

---

## 8. Operación y mantenimiento

### 8.1 Comandos útiles en la EC2

```bash
sudo systemctl status futgool-api
sudo systemctl restart futgool-api
sudo journalctl -u futgool-api -n 100 --no-pager
sudo tail -f /var/log/futgool/api.log
sudo nginx -t && sudo systemctl reload nginx
```

### 8.2 Backup

- RDS: snapshots automáticos y manuales antes de un cambio riesgoso.
- Antes de una demo: exportar `mysqldump` y guardar el archivo fuera de la instancia.
- Verificar la restauración en un entorno de prueba, no directamente en producción.

### 8.3 Actualización

1. Respaldar la base.
2. Subir el código o el build.
3. Aplicar migraciones numeradas.
4. Reiniciar `futgool-api`.
5. Revisar `/api/health`.
6. Ejecutar la suite de integración.
7. Revisar cabeceras y logs.

### 8.4 Errores conocidos

| Síntoma | Causa | Solución |
|---|---|---|
| `503 DATABASE_UNAVAILABLE` | RDS o credenciales | Revisar security group, endpoint y `.env` |
| `502 Bad Gateway` | API caída | `systemctl restart futgool-api` |
| Assets 404 tras deploy | Build no copiado | Copiar `dist` y recargar nginx |
| Cámara QR no abre | HTTP fuera de localhost | Usar entrada manual o HTTPS |
| CSP bloquea un recurso | Origen no permitido | Ajustar snippet con cuidado y justificar |

---

## 9. Decisiones técnicas relevantes

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| FastAPI + SQLAlchemy | Tipado, validación y SQL parametrizado | PHP histórico, menos mantenible para el alcance |
| MySQL relacional | Integridad y consultas de estadísticas | Documentos NoSQL, sin FK |
| Vistas para estadísticas | Evitar agregados huérfanos | Tablas de totales desnormalizadas |
| JWT corto + refresh rotativo | Reducir ventana de robo de sesión | Sesión única de larga duración |
| QR con hash y uso único | Evitar replay y fuga del token | Guardar el token en claro |
| nginx con CSP y proxy | Servir SPA y proteger cabeceras | Exponer uvicorn directamente |
| Cálculo de equipos por heurística | Explicable y ajustable | Optimizador complejo no verificable |
| Asistente de solo lectura | Evitar escrituras por IA | Permitir acciones automáticas |

El detalle y las alternativas están en `../../docs/08-decisions.md` y `../07-diseno-arquitectura/01-arquitectura.md`.

---

## 10. Referencias

| Documento | Contenido |
|---|---|
| `../../docs/01-architecture.md` | Arquitectura y capas |
| `../../docs/02-database.md` | Modelo de datos |
| `../../docs/03-screens-components.md` | Pantallas y componentes |
| `../../docs/04-api.md` | Endpoints, permisos y errores |
| `../../docs/05-install-run.md` | Instalación local |
| `../../docs/06-testing.md` | Pruebas y verificación |
| `../../docs/08-decisions.md` | Decisiones y límites |
| `../../deploy/README.md` | Despliegue AWS y operación |
| `../07-diseno-arquitectura/01-arquitectura.md` | Arquitectura del Data Room |
| `../09-calidad-seguridad/` | Calidad, OWASP, CIA e incidentes |
