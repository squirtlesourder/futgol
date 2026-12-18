# Instalación y ejecución

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Última actualización:** 2026-12-13  
**Alcance:** entorno local, build de producción y despliegue en AWS.

> Los comandos de este documento corresponden a los archivos reales del repositorio. El detalle ampliado del despliegue está en `../../deploy/README.md`; la guía local original, en `../../docs/05-install-run.md`.

---

## 1. Requisitos

| Herramienta | Versión probada | Notas |
|---|---|---|
| Python | 3.12 | 3.11+ funciona |
| MySQL / MariaDB | MariaDB 10.4.32 local; MySQL 8 en RDS | Debe estar iniciado |
| Node.js | 20+ | Node 18+ funciona |
| npm | 10+ | Incluido con Node |
| Navegador | Chrome, Edge o Firefox actual | La cámara QR requiere `localhost` o HTTPS |
| Git | Opcional | Para versionar y publicar el repositorio |

Dependencias Python: `fastapi`, `uvicorn[standard]`, `SQLAlchemy`, `PyMySQL`, `PyJWT`, `bcrypt`, `pydantic-settings`, `email-validator`.

---

## 2. Instalación local

### 2.1 Obtener el proyecto

```powershell
cd C:\ruta\donde\esta\el\proyecto
cd futgool-player-app
```

### 2.2 Configurar la API

```powershell
Copy-Item backend-py\.env.example backend-py\.env
```

Editar `backend-py\.env`:

```env
FUTGOOL_ENV=local
FUTGOOL_DB_HOST=127.0.0.1
FUTGOOL_DB_PORT=3306
FUTGOOL_DB_NAME=futgool
FUTGOOL_DB_USER=root
FUTGOOL_DB_PASSWORD=
FUTGOOL_JWT_SECRET=un-secreto-local-de-desarrollo
```

- `root` sin contraseña es el valor por defecto de XAMPP.
- Generar un secreto real con `python -c "import secrets; print(secrets.token_urlsafe(64))"`.
- `.env` no se versiona.

### 2.3 Crear la base de datos

**Opción A — phpMyAdmin**

1. Abrir `http://localhost/phpmyadmin`.
2. Pestaña **Importar**.
3. Ejecutar `database/01_schema.sql`.
4. Ejecutar `database/02_seed.sql`.

**Opción B — consola**

```powershell
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < "database\01_schema.sql"'
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < "database\02_seed.sql"'
```

Verificar:

```powershell
cmd /c 'C:\xampp\mysql\bin\mysql.exe -u root -N -e "USE futgool; SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM matches; SELECT COUNT(*) FROM ratings;"'
```

Salida esperada del seed: `20`, `11`, `166`.

> `01_schema.sql` elimina y recrea la base. No ejecutarlo sobre datos que se quieran conservar.

Si MySQL no está activo en XAMPP:

```powershell
& 'C:\xampp\mysql\bin\mysqld.exe' --defaults-file='C:\xampp\mysql\bin\my.ini' --console
```

### 2.4 Levantar la API

```powershell
cd backend-py
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Comprobar:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Debe responder `success: true` con `database: "up"`. Documentación interactiva: `http://127.0.0.1:8000/api/docs`.

### 2.5 Levantar el frontend

En otra terminal:

```powershell
cd futgool-player-app\frontend
npm install
npm run dev -- --host 127.0.0.1
```

Abrir `http://127.0.0.1:5173`. Vite redirige `/api` a `http://127.0.0.1:8000`; no hace falta definir `VITE_API_URL`.

### 2.6 Iniciar sesión

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@futgool.cl` | `Admin123!` |
| Árbitro | `arbitro@futgool.cl` | `Arbitro123!` |
| Jugador | `jugador@futgool.cl` | `Jugador123!` |

Rutas de prueba:

- `http://127.0.0.1:5173/app`
- `http://127.0.0.1:5173/app/matches?scope=referee`
- `http://127.0.0.1:5173/app/matches/1`
- `http://127.0.0.1:5173/app/tournaments/1`
- `http://127.0.0.1:5173/app/clans/1`
- `http://127.0.0.1:5173/app/admin`

---

## 3. Build de producción

```powershell
cd frontend
npm run build
npm run preview
```

El build queda en `frontend/dist`. `npm run preview` sirve en `http://127.0.0.1:4173`, pero **no aplica el proxy `/api`**.

Para probar el build contra la API:

**Opción A — mismo origen (recomendado, igual que AWS)**  
Servir `frontend/dist` con nginx y hacer proxy de `/api` a `127.0.0.1:8000`. Es lo que hace `deploy/nginx/futgool.conf`.

**Opción B — API en otro origen**  
Crear `frontend/.env.production`:

```env
VITE_API_URL=http://127.0.0.1:8000/api
```

Volver a compilar y agregar el origen exacto a `FUTGOOL_CORS_ORIGINS`.

---

## 4. Pruebas

Con la base importada:

```powershell
cd backend-py
python ..\tests\api_smoke_py.py
```

Resultado esperado: **108 aprobadas / 0 fallidas**. La suite usa `TestClient`; no requiere uvicorn, pero sí la base de datos.

E2E:

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
python tests\selenium\test_players_smoke.py
python tests\selenium\test_full_flow.py
```

Resultado esperado: **1/1** en cada una.

---

## 5. Despliegue en AWS

Resumen del procedimiento; el detalle está en `../../deploy/README.md`.

### 5.1 Base de datos

1. Crear un subnet group con al menos dos subredes privadas.
2. Crear el security group `futgool-rds-sg`; permitir 3306 **solo** desde el security group de la EC2.
3. Crear RDS MySQL 8 (`db.t3.micro`, 20 GB, sin acceso público, cifrado, backup 7 días).
4. Crear el usuario de aplicación con privilegios mínimos.
5. Importar `01_schema.sql` y `02_seed.sql` con TLS y el bundle de CA de RDS.

### 5.2 Instancia EC2

1. Ubuntu Server 24.04 LTS, `t3.small`.
2. Security group: 22 desde la IP del equipo; 80 y 443 desde Internet.
3. Asociar Elastic IP.
4. Instalar Python, nginx, git, cliente MySQL y dependencias del sistema.

### 5.3 Aplicación

```bash
sudo mkdir -p /opt/futgool
sudo chown -R ubuntu:ubuntu /opt/futgool
# Subir o clonar el proyecto en /opt/futgool

cd /opt/futgool/backend-py
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

cd /opt/futgool/frontend
npm ci
npm run build
```

### 5.4 Variables de producción

```bash
sudo cp /opt/futgool/deploy/systemd/futgool.env.example /etc/futgool/futgool.env
sudo nano /etc/futgool/futgool.env
```

Definir al menos:

```env
FUTGOOL_ENV=production
FUTGOOL_DB_HOST=<endpoint-rds>
FUTGOOL_DB_NAME=futgool
FUTGOOL_DB_USER=futgool_app
FUTGOOL_DB_PASSWORD=<clave-segura>
FUTGOOL_DB_SSL_CA=/etc/ssl/certs/rds-global-bundle.pem
FUTGOOL_JWT_SECRET=<secreto-de-64-bytes>
FUTGOOL_CORS_ORIGINS=https://app.futgool.cl
```

### 5.5 systemd y nginx

```bash
sudo cp /opt/futgool/deploy/systemd/futgool-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now futgool-api

sudo cp /opt/futgool/deploy/nginx/futgool.conf /etc/nginx/sites-available/futgool.conf
sudo ln -s /etc/nginx/sites-available/futgool.conf /etc/nginx/sites-enabled/futgool.conf
sudo nginx -t
sudo systemctl reload nginx
```

Verificar:

```bash
curl -s http://127.0.0.1:8000/api/health
curl -s -I http://<dominio-o-ip>/
```

### 5.6 HTTPS (pendiente en el despliegue actual)

1. Apuntar un dominio a la Elastic IP.
2. Instalar Certbot.
3. Emitir el certificado.
4. Redirigir 80 → 443.
5. Activar HSTS solo cuando HTTPS funcione de forma estable.

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d app.futgool.cl -d www.app.futgool.cl
```

> El despliegue evaluado responde en **HTTP sobre `13.59.94.133`**. No afirmar que HTTPS está activo hasta ejecutar este paso y verificar el candado y HSTS.

---

## 6. Operación

```bash
sudo systemctl status futgool-api
sudo systemctl restart futgool-api
sudo journalctl -u futgool-api -n 100 --no-pager
sudo tail -f /var/log/futgool/api.log
sudo nginx -t && sudo systemctl reload nginx
```

### Backup antes de un cambio

```bash
mysqldump --single-transaction --routines --triggers \
  -h <endpoint-rds> -u futgool_admin -p futgool > futgool-backup.sql
```

Guardar el archivo fuera de la instancia y verificar la restauración en un entorno de prueba.

---

## 7. Errores comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| «No se pudo conectar con el servidor» | API no está corriendo | Levantar uvicorn |
| `503 DATABASE_UNAVAILABLE` | MySQL detenido o credenciales | Revisar servicio y `FUTGOOL_DB_*` |
| `Unknown database 'futgool'` | Esquema no importado | Importar `01_schema.sql` y `02_seed.sql` |
| `Access denied for user` | Usuario o contraseña incorrectos | Ajustar variables de entorno |
| `ModuleNotFoundError: fastapi` | Dependencias no instaladas | Activar venv y `pip install -r requirements.txt` |
| `401 TOKEN_EXPIRED` | Access de 30 min vencido | El cliente renueva; si falla, volver a entrar |
| `403 FORBIDDEN` | Rol sin permiso | Usar la cuenta correcta |
| `CORS policy` | Origen no permitido | Agregar el origen exacto a `FUTGOOL_CORS_ORIGINS` |
| `EADDRINUSE` | Puerto ocupado | Cerrar el proceso o cambiar puerto |
| Cámara QR no abre | HTTP fuera de localhost | Usar entrada manual o HTTPS |
| `502 Bad Gateway` | API caída detrás de nginx | Reiniciar `futgool-api` |
| Assets 404 tras deploy | Build no copiado | Copiar `dist` y recargar nginx |
| `nginx: [emerg]` | Configuración inválida | `nginx -t` y revisar el archivo |
| Build advierte chunk grande | Bundle > 500 kB | Advertencia; aplicar code splitting si se requiere |

---

## 8. Checklist de instalación

- [ ] Python, MySQL/MariaDB, Node y npm disponibles.
- [ ] `.env` configurado y fuera del repositorio.
- [ ] Esquema y seed importados.
- [ ] `/api/health` responde `database: up`.
- [ ] Frontend carga y el proxy `/api` funciona.
- [ ] Login con los tres roles.
- [ ] Suite de integración 108/108.
- [ ] Selenium humo y recorrido completo 1/1.
- [ ] Build de producción correcto.
- [ ] Cabeceras de seguridad presentes.
- [ ] HTTPS y HSTS (si hay dominio).
