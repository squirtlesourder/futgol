# Futgool Player App — CHIEKURO

Aplicación web full stack para gestionar partidos, torneos, clanes y reputación deportiva de una comunidad de fútbol. Implementada con la arquitectura del informe CHIEKURO: **React + FastAPI (Python) + Amazon RDS (MySQL 8) + JWT**, desplegada en **AWS EC2 Ubuntu** (HTTP sobre IP pública; HTTPS listo para configurar con dominio).

> **Estado:** funcional y desplegado en **http://13.59.94.133** (Elastic IP). Build de producción correcto, **108/108 aserciones** de la suite base aprobadas y verificación manual en navegador de los tres roles, filtros por fecha/hora, perfiles personalizados, clanes y asistente Chieku.
>
> El backend PHP/MySQL original se conserva en `backend/` solo como referencia histórica. La implementación activa es `backend-py/`.

---

## 1. Arquitectura

```text
Navegador (React 18 + Vite)
   │  HTTP(S) / JSON + Bearer JWT
   ▼
nginx (EC2 Ubuntu)
   ├─ /       → SPA React compilada
   └─ /api/   → uvicorn 127.0.0.1:8000 (FastAPI)
                     │ SQL + TLS          │ HTTPS (solo backend)
                     ▼                    ▼
              Amazon RDS for MySQL 8   DeepSeek / OpenAI
              21 tablas + 4 vistas     (asistente Chieku)
```

- La API es la única capa con acceso a la base de datos.
- El frontend nunca recibe credenciales de MySQL: usa un **access token JWT de 30 minutos** y un **refresh token opaco** rotativo.
- El asistente Chieku también vive en el backend: las claves de IA nunca llegan al navegador y, si el proveedor falla, responde con un resumen determinista calculado desde MySQL.
- En desarrollo, Vite sirve la SPA en `localhost:5173` y redirige `/api` a `127.0.0.1:8000`.
- En producción, nginx sirve la SPA y hace proxy de `/api` en el mismo dominio (sin CORS ni cookies de sesión).

Guía completa de despliegue: [`deploy/README.md`](deploy/README.md).

---

## 2. Stack

| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | React 18, React Router 6, Vite 5 | SPA responsive, rutas protegidas, dashboards por rol |
| Estilos | CSS propio modular | Tema oscuro deportivo, identidad visual por rol |
| Backend | Python 3.12+, FastAPI, SQLAlchemy 2, PyMySQL | API REST JSON, validación, permisos y auditoría |
| Base de datos | MySQL 8 / MariaDB 10.4+ (RDS) | Persistencia relacional, restricciones y vistas |
| Autenticación | PyJWT + bcrypt | Access token corto + refresh token rotativo revocable |
| Asistente | `urllib` + DeepSeek / OpenAI (server-side) | Búsqueda en lenguaje natural de solo lectura, con fallback local |
| Servidor | uvicorn + systemd + nginx | API en loopback, proxy inverso y TLS |
| QR | `qrcode` + `html5-qrcode` | Generación en frontend; token y validación en backend |

Dependencias Python en [`backend-py/requirements.txt`](backend-py/requirements.txt).

---

## 3. Inicio rápido local

Requisitos: Python 3.12+, MySQL 8 o MariaDB 10.4+ activo, Node.js 18+ y npm.

```powershell
# 1. Ubicarse en la raíz del proyecto
cd futgool-player-app

# 2. Configurar la API
Copy-Item backend-py\.env.example backend-py\.env

# 3. Crear la base e importar datos demo
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < "database\01_schema.sql"'
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < "database\02_seed.sql"'

# 4. Instalar dependencias y levantar la API (terminal 1)
cd backend-py
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 5. Levantar el frontend (terminal 2)
cd ..\frontend
npm install
npm run dev -- --host 127.0.0.1
```

Abrir **http://127.0.0.1:5173**. Documentación interactiva de la API: **http://127.0.0.1:8000/api/docs**.

El asistente Chieku es opcional en local: sin `FUTGOOL_DEEPSEEK_API_KEY` (o `FUTGOOL_OPENAI_API_KEY`) responde con el resumen determinista desde MySQL. Para respuestas generadas por IA, completa esas variables en `backend-py/.env`.

> `01_schema.sql` elimina y recrea la base `futgool`. No lo ejecutes sobre datos que quieras conservar.

### Credenciales demo

| Rol | Correo | Contraseña | Identidad visual |
|---|---|---|---|
| Administrador | `admin@futgool.cl` | `Admin123!` | Violeta · gobierno y auditoría |
| Árbitro | `arbitro@futgool.cl` | `Arbitro123!` | Azul · cabina arbitral |
| Jugador | `jugador@futgool.cl` | `Jugador123!` | Lima · panel deportivo |

Las contraseñas del seed son hashes bcrypt `$2b$` (coste 12). Cámbialas antes de publicar la app.

---

## 4. Tres roles con diferencias reales

La diferencia no es solo un badge: cambia la navegación, el dashboard, los datos que se piden a la API y las acciones permitidas. El backend expone el perfil y las capacidades del rol en `/api/auth/me`, `/api/roles` y `/api/auth/permissions`.

| Aspecto | Jugador | Árbitro | Administrador |
|---|---|---|---|
| Navegación | Partidos, jugadores, torneos, clanes, QR, perfil | + **Partidos asignados** y cola de validación | + **Administración** (usuarios, auditoría, QR global) |
| Dashboard | Estadísticas propias, próximos partidos, recomendaciones | Partidos asignados, eventos pendientes, feed QR | KPIs globales, cola operativa, auditoría, reparto por rol |
| Partidos | Se inscribe, cancela y evalúa | Inicia/finaliza sus partidos, registra y **valida eventos** | Gestiona cualquiera; supervisa la operación |
| Validar QR | No | Sí | Sí |
| Panel `/app/admin` | 403 localizado | 403 localizado | Completo (`?tab=overview\|users\|audit\|qr`) |
| Color de identidad | Lima `#B8FF3D` | Azul `#3D9BFF` | Violeta `#A77BFF` |

La UI oculta lo que no corresponde, pero **el backend vuelve a verificar cada permiso**: ocultar un botón no es seguridad.

---

## 5. Funcionalidades

### Cuenta y perfiles
- Registro e inicio de sesión con validación cliente/servidor.
- Perfil deportivo editable: posición y posición secundaria, apodo, nivel de juego, disponibilidad habitual, dorsal preferido, pie dominante, nacimiento, altura, peso, ciudad, biografía y color de avatar.
- Marca «Estoy buscando equipo o clan» visible en la ficha pública y filtrable en el directorio de jugadores.
- Cambio de contraseña con verificación de la actual; revoca las demás sesiones.
- Sesión persistente con access token de 30 min + refresh token de 7 días.

### Partidos
- Listado con filtros por estado, rango de fechas (`date_from`/`date_to`), ventana horaria (`time_from`/`time_to`), cancha, torneo y texto; presets **Hoy**, **Mañana** y **Fin de semana**. Vista `?scope=referee` para árbitros.
- Creación y edición por organizador, árbitro asignado o administrador.
- Inscripción, desinscripción, lista de espera y control de asistencia.
- Equipos manuales o generados con algoritmo de balanceo documentado.
- Eventos (goles, asistencias, tarjetas) con estado pendiente/validado/rechazado.
- Solo el árbitro asignado o un administrador valida eventos; no se puede finalizar con eventos pendientes.

### Reputación
- Calificaciones de 1 a 5 estrellas con comentario, una por partido/evaluador/evaluado.
- Solo participantes confirmados de partidos finalizados; sin autoevaluación.
- Promedios, evolución por partido y comparación cara a cara (H2H).

### Torneos
- Liga o eliminación directa, con reglas, cupo y tamaño de equipo.
- Equipos con capitán y miembros; bloqueo al generar el fixture.
- Fixture o cuadro con partidos reales y tabla de posiciones con puntos configurables.

### Clanes
- Creación, ingreso abierto o por solicitud, roles líder/oficial/miembro.
- Directorio con filtros por tipo de ingreso, pertenencia y orden, además de un resumen global de la comunidad.
- El líder edita nombre, color, tipo de ingreso y descripción desde un modal de configuración.
- Muro de publicaciones y desafíos; al aceptar se crea un partido real.

### Asistente Chieku
- Burbuja flotante disponible en toda la app para buscar **partidos y jugadores** en lenguaje natural.
- Interpreta fechas (“hoy”, “mañana”, “fin de semana”, “15 de noviembre”, “5/12”), posiciones y ciudades.
- Devuelve una respuesta breve y enlaces directos a la ficha del jugador o al detalle del partido.
- Solo lectura: nunca crea, modifica ni elimina datos.
- Si el proveedor de IA no está disponible, responde con un resumen determinista desde MySQL.
- Límite de 12 consultas por minuto y usuario; las claves del proveedor viven solo en el backend.

### Asistencia QR
- QR único por equipo; el token se muestra una sola vez y se guarda solo como SHA-256.
- Un solo uso, expiración, revocación y bitácora de intentos.
- Valida el organizador, el árbitro asignado, cualquier árbitro o un administrador.

### Administración
- Métricas globales, gestión de usuarios, cambio de rol y activación/desactivación.
- Auditoría de acciones sensibles y validaciones QR recientes.
- El administrador no puede cambiar su propio rol ni desactivarse.

---

## 6. Estructura del proyecto

```text
futgool-player-app/
├─ backend-py/                     # API activa (Python)
│  ├─ app/
│  │  ├─ main.py                   # FastAPI, CORS, handlers, /api/health
│  │  ├─ config.py                 # settings con prefijo FUTGOOL_
│  │  ├─ db.py                     # engine SQLAlchemy, fetch/execute, ping
│  │  ├─ security.py               # bcrypt, access JWT, refresh rotativo
│  │  ├─ permissions.py            # perfiles y matriz de capacidades por rol
│  │  ├─ deps.py / context.py      # usuario actual, IP y user-agent
│  │  ├─ validation.py / errors.py # validación y sobre JSON uniforme
│  │  ├─ audit.py / users.py       # auditoría y carga de usuarios
│  │  ├─ services/                 # partidos, balanceo, QR, torneos
│  │  └─ routers/                  # auth, dashboard, players, matches,
│  │                               # ratings, qr, tournaments, clans,
│  │                               # assistant y admin
│  ├─ .env.example
│  └─ requirements.txt
├─ backend/                        # PHP original (referencia, no se usa)
├─ database/
│  ├─ 01_schema.sql                # 21 tablas, restricciones y 4 vistas
│  ├─ 02_seed.sql                  # datos demo coherentes
│  └─ migrations/                  # SQL numerado (003 personalización de perfiles)
├─ deploy/
│  ├─ README.md                    # guía AWS EC2 + RDS + HTTPS
│  ├─ nginx/futgool.conf
│  └─ systemd/                     # unit y variables de entorno
├─ docs/                           # documentación técnica
├─ frontend/
│  ├─ src/
│  │  ├─ api/                      # cliente JWT y endpoints
│  │  ├─ components/               # layout, UI, piezas de dominio y AssistantDock
│  │  ├─ context/                  # AuthContext (JWT) y ToastContext
│  │  ├─ pages/                    # 18 pantallas
│  │  ├─ styles/                   # CSS dividido por responsabilidad
│  │  └─ utils/
│  ├─ .env.example
│  └─ vite.config.js
├─ tests/api_smoke_py.py           # 108 aserciones de integración
├─ tests/selenium/                 # prueba de humo E2E con Selenium
└─ README.md
```

---

## 7. Seguridad

- Contraseñas con **bcrypt** (coste 12); nunca se guardan ni registran en claro.
- **Access token JWT** firmado (HS256) con `sub`, `role`, `iss`, `iat` y expiración de 30 min.
- **Refresh token opaco** de 7 días, guardado como hash en `refresh_tokens`, rotado en cada uso y revocado al cerrar sesión o cambiar contraseña.
- Consultas SQL parametrizadas con SQLAlchemy/PyMySQL en todas las operaciones.
- Permisos verificados en cada endpoint, no solo en la interfaz.
- Validación de entrada en cliente y servidor; errores por campo.
- Límite de 5 intentos fallidos de login por email + IP en 15 minutos.
- QR: token aleatorio, almacenamiento solo como SHA-256, un solo uso, expiración y auditoría.
- Asistente: claves de IA solo en variables de entorno del backend, consultas de solo lectura y límite de 12 solicitudes por minuto y usuario.
- Estadísticas y resultados calculados desde eventos validados; el cliente no puede escribirlos.
- Errores internos sin trazas al usuario; se registran en el log de la API.
- CORS restringido a orígenes configurados; nginx oculta su versión y añade `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`, también en assets y respuestas de error.
- Secretos por variables de entorno (`FUTGOOL_*`), nunca en el repositorio.

Flujo JWT:

```text
POST /api/auth/login        → access_token (30 min) + refresh_token (7 días)
Llamadas autenticadas       → Authorization: Bearer <access_token>
401 por expiración          → POST /api/auth/refresh { refresh_token }
                            → nuevo access + refresh rotado (el anterior queda inválido)
POST /api/auth/logout       → revoca todos los refresh de la cuenta
```

---

## 8. Pruebas

```powershell
cd backend-py
python ..\tests\api_smoke_py.py
```

- Integración real contra la base configurada (sin mocks), usando `TestClient`.
- Resultado de la última ejecución: **108 aprobadas / 0 fallidas**.
- Cubre autenticación JWT, refresh y revocación, permisos por rol, ciclo completo de partido, QR de un solo uso, eventos con validación arbitral, ratings, torneos, clanes y administración.
- Crea datos con un sufijo aleatorio; para dejar la demo limpia, reimporta el esquema y el seed.

Pruebas E2E con Selenium:

```powershell
python -m pip install -r tests\selenium\requirements.txt
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"

# Humo de Jugadores (~12 s)
python tests\selenium\test_players_smoke.py

# Recorrido completo: jugador, admin y árbitro (~73 s)
python tests\selenium\test_full_flow.py
```

- El recorrido completo pasa por landing, dashboard, partidos, jugadores, comparador, torneos, clanes, perfil, administración y QR.
- No crea datos de negocio; los inicios de sesión sí quedan en la auditoría. El humo de Jugadores requiere más de 20 jugadores.
- Detalle y variables de entorno en [`tests/selenium/README.md`](tests/selenium/README.md).

La forma más simple en Windows: doble clic en `grabar-prueba-selenium.bat` (raíz del proyecto). Instala lo que falte, corre el recorrido completo, genera el video y abre la carpeta.

Para grabar desde la terminal (MP4, 15 fps) sin grabar el escritorio:

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
python tests\selenium\record_full_flow.py
# -> tests\selenium\artifacts\full-flow-<fecha>.mp4  (~2 min 10 s)
```

Verificación manual en navegador: los tres dashboards, navegación por rol, 403 de jugador en administración, inscripción y baja, cola de validación arbitral y refresh automático tras invalidar el access token. En la instancia desplegada se verificaron además los filtros de fecha/hora, los filtros de jugadores y clanes, la edición de perfil, el modal del líder de clan y el asistente con respuestas reales del proveedor. Detalle en [`docs/06-testing.md`](docs/06-testing.md).

---

## 9. Comandos útiles

```powershell
# API
cd backend-py
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend
cd frontend
npm run dev       # desarrollo en http://127.0.0.1:5173
npm run build     # build en frontend/dist
npm run preview   # preview del build en http://127.0.0.1:4173

# Suite de integración (base de datos cargada)
cd ..\backend-py
python ..\tests\api_smoke_py.py

# Restaurar datos demo
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < "database\01_schema.sql"'
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < "database\02_seed.sql"'
```

---

## 10. Documentación

| Documento | Contenido |
|---|---|
| [deploy/README.md](deploy/README.md) | Despliegue AWS: RDS, EC2, systemd, nginx, HTTPS, backups y operación |
| [docs/01-architecture.md](docs/01-architecture.md) | Arquitectura, capas, flujo de petición, JWT y permisos |
| [docs/02-database.md](docs/02-database.md) | Modelo de datos, relaciones, restricciones, vistas y seed |
| [docs/03-screens-components.md](docs/03-screens-components.md) | Pantallas, rutas, componentes y navegación por rol |
| [docs/04-api.md](docs/04-api.md) | Endpoints, contratos, errores y matriz de permisos |
| [docs/05-install-run.md](docs/05-install-run.md) | Instalación local, ejecución y errores comunes |
| [docs/06-testing.md](docs/06-testing.md) | Suite automática, verificación por rol y criterios de aceptación |
| [docs/07-staged-plan.md](docs/07-staged-plan.md) | Plan por etapas, estado y trabajo futuro |
| [docs/08-decisions.md](docs/08-decisions.md) | Decisiones, migración PHP → Python y límites conocidos |
| [docs/09-activity-create-match.md](docs/09-activity-create-match.md) | Diagrama de actividad del flujo de creación de partidos |

---

## 11. Alcance y límites conocidos

- Proyecto académico: no incluye correo transaccional, verificación de email ni recuperación de contraseña.
- No hay subida de imágenes; los avatares usan iniciales y color.
- La cámara del escáner QR requiere `localhost` o HTTPS (restricción del navegador); siempre existe la entrada manual del token.
- El despliegue de referencia es una sola EC2 + RDS Single-AZ. Para alta disponibilidad se necesita Auto Scaling + ALB + RDS Multi-AZ.
- No hay herramienta de migraciones versionadas; los cambios de esquema se aplican con SQL numerado y snapshot previo.
- Las vistas SQL son adecuadas para el volumen actual; a gran escala conviene materializar agregados o cachear.
- El asistente depende de un proveedor externo de IA; sin clave, sin cuota o sin red responde con el resumen determinista local.
- El despliegue actual usa HTTP sobre una Elastic IP (`13.59.94.133`), por lo que la dirección se mantiene aunque se detenga la instancia. HTTPS requiere un dominio apuntado a esa IP.
- El build de Vite emite una advertencia de tamaño de chunk (no es un error); puede resolverse con `manualChunks` o carga diferida.
