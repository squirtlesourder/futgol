# Despliegue en AWS — EC2 Ubuntu + Amazon RDS + JWT

Guía operativa para llevar Futgool Player App desde el entorno local hasta la arquitectura del informe CHIEKURO:

```text
Internet
   │ HTTPS 443
   ▼
┌───────────────────────────── Amazon EC2 (Ubuntu 24.04 LTS) ─────────────────────────────┐
│  nginx                                                                                   │
│   ├─ /            → /opt/futgool/frontend/dist   (SPA React, archivos estáticos)         │
│   └─ /api/        → 127.0.0.1:8000               (reverse proxy)                         │
│                                                                                          │
│  systemd: futgool-api.service  → uvicorn (FastAPI) 127.0.0.1:8000                        │
└───────────────────────────────────────┬──────────────────────────────────────────────────┘
                                        │ MySQL 3306 + TLS
                                        ▼
                        ┌───────────────────────────────┐
                        │ Amazon RDS for MySQL 8.0      │
                        │ base futgool, 21 tablas + 4 vistas │
                        └───────────────────────────────┘
```

La API es la única capa que habla con RDS. nginx sirve la SPA y reenvía `/api`. El navegador nunca recibe credenciales de base de datos: solo un JWT de acceso de corta duración y un refresh token opaco.

> **Costo y alcance:** esta guía asume una cuenta AWS con permisos para EC2, RDS, VPC y Route 53. No se incluye Terraform ni CloudFormation; los pasos son comandos de consola y de instancia para que el despliegue sea reproducible y auditable en el contexto académico.

---

## 0. Requisitos previos

| Recurso | Valor sugerido | Notas |
|---|---|---|
| Cuenta AWS | — | Región de ejemplo: `us-east-1` |
| Dominio | `futgool.cl` + `www` | Puede ser un subdominio, ej. `app.futgool.cl` |
| Instancia EC2 | `t3.small`, Ubuntu 24.04 LTS | 2 vCPU / 2 GB; sirve para la demo y tráfico bajo |
| Almacenamiento EC2 | 20 GB gp3 | Suficiente para SO, venv, build y logs |
| Amazon RDS | MySQL 8.0, `db.t3.micro`, 20 GB gp3 | Single-AZ para demo; Multi-AZ para producción real |
| Elastic IP | 1 | Evita cambiar la IP al reiniciar la instancia |
| Certificado | Let's Encrypt (Certbot) | Gratuito y renovable automáticamente |

Herramientas locales: `ssh`, `scp`, `mysql` cliente (o el de la EC2), `git`, Node.js 20+ para compilar el frontend.

---

## 1. Crear la base de datos en Amazon RDS

### 1.1 Grupo de subredes y security group

1. **RDS → Subnet groups → Create DB subnet group**: seleccionar al menos dos subredes privadas de la VPC (una por AZ).
2. **EC2 → Security groups → Create**:
   - Nombre: `futgool-rds-sg`.
   - Regla de entrada: tipo **MySQL/Aurora (3306)**, origen **el security group de la EC2** (`futgool-ec2-sg`), no `0.0.0.0/0`.
   - Regla de salida: por defecto.

### 1.2 Crear la instancia

**RDS → Create database**:

| Campo | Valor |
|---|---|
| Engine | MySQL 8.0.x |
| Template | Free tier / Dev-Test según la cuenta |
| DB identifier | `futgool-db` |
| Usuario maestro | `futgool_admin` |
| Contraseña | Generada y guardada en un gestor de secretos |
| Instance class | `db.t3.micro` |
| Storage | 20 GB gp3, autoscaling desactivado para demo |
| VPC | La misma de la EC2 |
| Subnet group | El creado en 1.1 |
| Public access | **No** |
| VPC security group | `futgool-rds-sg` |
| Backup retention | 7 días |
| Encryption | Activada (AWS KMS) |
| Deletion protection | Activada en producción |

Anotar el **endpoint** (`futgool-db.xxxxxxxx.us-east-1.rds.amazonaws.com`) y el puerto (`3306`).

### 1.3 Usuario de aplicación con privilegios mínimos

Conectarse al RDS desde la EC2 (paso 2) y ejecutar:

```sql
CREATE DATABASE IF NOT EXISTS futgool
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'futgool_app'@'%' IDENTIFIED BY 'UNA_CLAVE_LARGA_Y_UNICA';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX,
      REFERENCES, DROP, CREATE VIEW, SHOW VIEW
  ON futgool.* TO 'futgool_app'@'%';
FLUSH PRIVILEGES;
```

La API no necesita `GRANT ALL` ni privilegios de administración de servidor.

### 1.4 Importar esquema y datos

Desde la EC2, con el bundle de CA de RDS:

```bash
sudo mkdir -p /etc/ssl/certs
sudo curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
  -o /etc/ssl/certs/rds-global-bundle.pem

mysql --protocol=TCP \
  -h futgool-db.xxxxxxxx.us-east-1.rds.amazonaws.com \
  -u futgool_admin -p \
  --ssl-ca=/etc/ssl/certs/rds-global-bundle.pem \
  < /opt/futgool/database/01_schema.sql

mysql --protocol=TCP \
  -h futgool-db.xxxxxxxx.us-east-1.rds.amazonaws.com \
  -u futgool_admin -p \
  --ssl-ca=/etc/ssl/certs/rds-global-bundle.pem \
  < /opt/futgool/database/02_seed.sql
```

> El cliente `mysql-client` de Ubuntu es MariaDB y valida el CA con `--ssl-ca`. Si usas el cliente oficial de MySQL 8, añade `--ssl-mode=VERIFY_IDENTITY`; si usas MariaDB y quieres forzar la verificación del nombre, añade `--ssl-verify-server-cert`.

> `01_schema.sql` hace `DROP DATABASE IF EXISTS futgool`. **Nunca** lo ejecutes sobre una base con datos reales. En producción usa migraciones incrementales y backups verificados.

Verificar:

```sql
USE futgool;
SELECT COUNT(*) FROM users;    -- 20
SELECT COUNT(*) FROM matches;  -- 11
SELECT COUNT(*) FROM ratings;  -- 166
```

Las contraseñas del seed son hashes bcrypt `$2b$`; cámbialas en el primer acceso real.

---

## 2. Preparar la instancia EC2

### 2.1 Lanzar la instancia

- AMI: **Ubuntu Server 24.04 LTS**.
- Tipo: `t3.small`.
- Key pair: guardar la clave privada en un lugar seguro.
- Security group `futgool-ec2-sg`:
  - Entrada **22/tcp** desde tu IP (no desde `0.0.0.0/0`).
  - Entrada **80/tcp** y **443/tcp** desde `0.0.0.0/0`.
  - Salida por defecto.
- Asociar una **Elastic IP**.

### 2.2 Paquetes del sistema

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y python3.12 python3.12-venv python3-pip \
  nginx mysql-client git curl unzip certbot python3-certbot-nginx
```

### 2.3 Usuario y directorios

```bash
sudo useradd --system --create-home --home-dir /home/futgool --shell /usr/sbin/nologin futgool
sudo mkdir -p /opt/futgool /var/log/futgool /etc/futgool
sudo chown -R futgool:futgool /opt/futgool /var/log/futgool
sudo chmod 750 /etc/futgool
```

### 2.4 Subir el código

Opción A — repositorio Git:

```bash
sudo -u futgool git clone https://github.com/tu-usuario/futgool-player-app.git /opt/futgool
```

Opción B — desde tu equipo local:

```bash
scp -r futgool-player-app ubuntu@TU_IP:/tmp/futgool-player-app
ssh ubuntu@TU_IP
sudo cp -r /tmp/futgool-player-app/. /opt/futgool/
sudo chown -R futgool:futgool /opt/futgool
```

### 2.5 Entorno virtual y dependencias

```bash
sudo -u futgool python3.12 -m venv /opt/futgool/venv
sudo -u futgool /opt/futgool/venv/bin/pip install --upgrade pip
sudo -u futgool /opt/futgool/venv/bin/pip install -r /opt/futgool/backend-py/requirements.txt
```

---

## 3. Configurar y arrancar la API

### 3.1 Archivo de entorno

```bash
sudo cp /opt/futgool/deploy/systemd/futgool.env.example /etc/futgool/futgool.env
sudo nano /etc/futgool/futgool.env
```

Completar como mínimo:

```env
FUTGOOL_ENV=production
FUTGOOL_DB_HOST=futgool-db.xxxxxxxx.us-east-1.rds.amazonaws.com
FUTGOOL_DB_PORT=3306
FUTGOOL_DB_NAME=futgool
FUTGOOL_DB_USER=futgool_app
FUTGOOL_DB_PASSWORD=LA_CLAVE_DEL_USUARIO_DE_APLICACION
FUTGOOL_DB_SSL_CA=/etc/ssl/certs/rds-global-bundle.pem
FUTGOOL_JWT_SECRET=GENERAR_UNO_NUEVO
FUTGOOL_ACCESS_TOKEN_MINUTES=30
FUTGOOL_REFRESH_TOKEN_DAYS=7
FUTGOOL_CORS_ORIGINS=https://futgool.cl,https://www.futgool.cl
```

Generar el secreto JWT:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

Proteger el archivo:

```bash
sudo chown root:futgool /etc/futgool/futgool.env
sudo chmod 640 /etc/futgool/futgool.env
```

> Nunca subas `/etc/futgool/futgool.env` al repositorio. En una organización, usa **AWS Secrets Manager** y un `EnvironmentFile` generado al arrancar (ver §8).

### 3.2 Instalar el servicio systemd

```bash
sudo cp /opt/futgool/deploy/systemd/futgool-api.service /etc/systemd/system/
sudo cp /opt/futgool/deploy/systemd/futgool-cleanup.service /etc/systemd/system/
sudo cp /opt/futgool/deploy/systemd/futgool-cleanup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now futgool-api
sudo systemctl enable --now futgool-cleanup.timer
sudo systemctl status futgool-api
```

La limpieza diaria borra intentos de login antiguos, refresh tokens expirados,
auditoría de más de 180 días y QR históricos. Se puede ejecutar a demanda con
`sudo systemctl start futgool-cleanup.service`.

Verificación local en la instancia:

```bash
curl -s http://127.0.0.1:8000/api/health
```

Debe devolver `{"success":true,"data":{"status":"ok","database":"up",...}}`. Si `database` no es `up`, revisar el security group del RDS, el endpoint, el usuario y el CA.

### 3.3 Logs

```bash
sudo tail -f /var/log/futgool/api.log
sudo tail -f /var/log/futgool/api.error.log
sudo journalctl -u futgool-api -n 100 --no-pager
```

La rotación diaria se instala con:

```bash
sudo cp /opt/futgool/deploy/logrotate/futgool /etc/logrotate.d/futgool
sudo chmod 644 /etc/logrotate.d/futgool
sudo logrotate -d /etc/logrotate.d/futgool
```

---

## 4. nginx y HTTPS

### 4.1 Instalar la configuración

```bash
sudo mkdir -p /etc/nginx/snippets
sudo cp /opt/futgool/deploy/nginx/snippets/*.conf /etc/nginx/snippets/
sudo cp /opt/futgool/deploy/nginx/futgool.conf /etc/nginx/sites-available/futgool
sudo ln -sf /etc/nginx/sites-available/futgool /etc/nginx/sites-enabled/futgool
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Editar `server_name` en `/etc/nginx/sites-available/futgool` con el dominio real.

Verificar que la versión de nginx no se expone y que la CSP está activa:

```bash
curl -sI http://127.0.0.1/ | grep -Ei 'server:|content-security|x-content|x-frame'
```

Debe aparecer `Server: nginx` (sin número de versión) y `Content-Security-Policy`.

### 4.2 DNS y certificado

1. En Route 53 (o el proveedor DNS), crear un registro **A** `futgool.cl` → Elastic IP y otro para `www`.
2. Esperar la propagación (puede tardar minutos).
3. Emitir el certificado:

```bash
sudo certbot --nginx -d futgool.cl -d www.futgool.cl
```

Certbot reescribe el bloque para escuchar en 443 y añade la redirección desde 80. Renovación automática:

```bash
sudo systemctl list-timers | grep certbot
sudo certbot renew --dry-run
```

### 4.3 Comprobaciones

```bash
curl -I https://futgool.cl
curl -s https://futgool.cl/api/health
curl -s -X POST https://futgool.cl/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"jugador@futgool.cl","password":"Jugador123!"}'
```

---

## 5. Compilar y publicar el frontend

El cliente usa `VITE_API_URL` si está definido; por defecto llama a `/api` en el mismo origen. **En esta arquitectura no hace falta definirlo**: nginx ya enruta `/api` a la API.

Compilar en local o en la EC2 (requiere Node.js; en la EC2 puede instalarse solo para el build y retirarse después):

```bash
cd /opt/futgool/frontend
sudo -u futgool npm ci
sudo -u futgool npm run build
```

El build queda en `/opt/futgool/frontend/dist`. nginx ya apunta a ese directorio:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Si prefieres no instalar Node.js en el servidor, compila en tu equipo y sube el resultado:

```bash
npm run build
scp -r dist/* ubuntu@TU_IP:/tmp/futgool-dist/
ssh ubuntu@TU_IP 'sudo rsync -a --delete /tmp/futgool-dist/ /opt/futgool/frontend/dist/ && sudo chown -R futgool:futgool /opt/futgool/frontend/dist'
```

Verificar que nginx puede leer `index.html` y `assets/`:

```bash
curl -I https://futgool.cl/
curl -I https://futgool.cl/assets/$(ls /opt/futgool/frontend/dist/assets | head -n 1)
```

---

## 6. Verificación posterior al despliegue

### 6.1 Suite de humo

La suite usa `TestClient` y la base configurada en el entorno del proceso. En la EC2:

```bash
cd /opt/futgool/backend-py
sudo -u futgool FUTGOOL_ENV=production \
  /opt/futgool/venv/bin/python ../tests/api_smoke_py.py
```

> La suite **crea datos** con un sufijo aleatorio. Ejecútala contra una base de staging o reimporta el seed después. No la apuntes a producción con datos reales.

### 6.2 Checklist funcional mínimo

- [ ] `GET /api/health` → `success: true`, `database: "up"`.
- [ ] Login de los tres roles demo y `/api/auth/me` con Bearer.
- [ ] El dashboard muestra contenido distinto para jugador, árbitro y administrador.
- [ ] Un jugador recibe `403 FORBIDDEN` en `/api/admin/users`.
- [ ] Un árbitro ve su cola de eventos y valida uno.
- [ ] El QR se genera, se valida una vez y el segundo intento devuelve `QR_ALREADY_USED`.
- [ ] Recargar la SPA en una ruta profunda (`/app/tournaments/1`) no da 404.
- [ ] El refresh token renueva el acceso y el logout lo revoca.

### 6.3 Seguridad

- [ ] RDS sin acceso público; puerto 3306 solo desde `futgool-ec2-sg`.
- [ ] SSH solo desde tu IP; idealmente con Session Manager en vez de puerto 22.
- [ ] `/etc/futgool/futgool.env` con permisos `640 root:futgool`.
- [ ] HTTPS forzado; sin HTTP plano salvo la redirección de Certbot.
- [ ] `FUTGOOL_JWT_SECRET` distinto del valor de ejemplo y rotado si hubo exposición.
- [ ] Contraseñas demo cambiadas.
- [ ] Backups de RDS activos y restauración probada una vez.

---

## 7. Actualizaciones y operación

### 7.1 Desplegar una nueva versión

```bash
sudo -u futgool git -C /opt/futgool pull --ff-only
sudo -u futgool /opt/futgool/venv/bin/pip install -r /opt/futgool/backend-py/requirements.txt
sudo systemctl restart futgool-api

cd /opt/futgool/frontend
sudo -u futgool npm ci
sudo -u futgool npm run build
sudo systemctl reload nginx
```

### 7.2 Migraciones de base de datos

No hay herramienta de migraciones en este entregable. Para cambios de esquema:

1. Escribir un archivo numerado en `database/migrations/` (ej. `003_add_table_x.sql`).
2. Probarlo en staging.
3. Hacer un snapshot manual de RDS antes de aplicarlo.
4. Aplicarlo con el cliente `mysql` y TLS.

### 7.3 Backups

- RDS: backups automáticos con retención de 7–35 días y snapshots manuales antes de cambios riesgosos.
- Restauración: **RDS → Snapshots → Restore snapshot**; la instancia restaurada recibe un endpoint nuevo. Actualizar `FUTGOOL_DB_HOST` y reiniciar la API.
- Verificar la restauración al menos una vez: un backup que nunca se probó no es un backup.

### 7.4 Monitoreo

- **CloudWatch** para CPU, conexiones y almacenamiento de RDS y EC2.
- Alarmas básicas: CPU > 80 % por 10 min, almacenamiento libre < 20 %, `DatabaseConnections` cerca del límite.
- Logs de la API en `/var/log/futgool/`; rotación diaria con `/etc/logrotate.d/futgool` (14 días comprimidos).
- Limpieza diaria de tablas operativas con `futgool-cleanup.timer` (§3.2).

### 7.5 Secrets Manager (opcional, recomendado)

En lugar de escribir la contraseña en `/etc/futgool/futgool.env`:

1. Guardar las credenciales en **AWS Secrets Manager** (`futgool/prod/db`).
2. Dar a la instancia un rol IAM con `secretsmanager:GetSecretValue` sobre ese secreto.
3. Generar el `EnvironmentFile` al arrancar con un script y `jq`, o usar un `ExecStartPre` que exporte las variables.
4. Rotar la contraseña de RDS y el secreto de forma periódica.

---

## 8. Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `DATABASE_UNAVAILABLE` en `/api/health` | RDS inaccesible, credenciales o CA incorrectos | Revisar security group, endpoint, usuario y `FUTGOOL_DB_SSL_CA` |
| `Access denied for user 'futgool_app'` | Contraseña o host incorrectos | Revisar `/etc/futgool/futgool.env`; el usuario RDS debe permitir `'%'` desde la EC2 |
| `Permission denied` al leer `/etc/futgool/futgool.env` | El directorio quedó `root:root 750` y el usuario del servicio no puede atravesarlo | `chgrp futgool /etc/futgool && chmod 750 /etc/futgool && chown root:futgool /etc/futgool/futgool.env && chmod 640 /etc/futgool/futgool.env` |
| `RuntimeError: requires the httpx2 package` al correr `tests/api_smoke_py.py` | Faltan dependencias de test en el venv de la EC2 | `/opt/futgool/venv/bin/pip install httpx2` |
| `SSL connection error` | Falta el bundle de CA o `ssl-mode` incompatible | Descargar `global-bundle.pem` y apuntar `FUTGOOL_DB_SSL_CA` |
| `502 Bad Gateway` en `/api/*` | uvicorn no está corriendo o escucha en otra interfaz | `systemctl status futgool-api`; debe escuchar `127.0.0.1:8000` |
| `404` al recargar `/app/...` | nginx no tiene el `try_files` de la SPA | Revisar `location /` en `deploy/nginx/futgool.conf` |
| El login funciona pero las siguientes llamadas dan 401 | Reloj desfasado o JWT secret distinto entre workers | Sincronizar hora (`timedatectl`), un solo `EnvironmentFile` |
| `CORS policy` | Origen no listado | Agregar el dominio exacto a `FUTGOOL_CORS_ORIGINS` |
| Certbot falla | DNS no apunta a la Elastic IP o puerto 80 cerrado | Verificar registro A y security group |
| `413 Request Entity Too Large` | Cuerpo mayor a 2 MB | La app no sube archivos; revisar el cliente o ajustar `client_max_body_size` |
| El build apunta a `localhost` | `VITE_API_URL` quedó definido en el `.env` de build | Eliminarlo para usar `/api` en el mismo origen y recompilar |

---

## 9. Archivos de despliegue incluidos

| Archivo | Destino | Función |
|---|---|---|
| `deploy/systemd/futgool-api.service` | `/etc/systemd/system/` | Unit de uvicorn con reinicio automático y endurecimiento básico |
| `deploy/systemd/futgool-cleanup.service` | `/etc/systemd/system/` | Limpieza diaria de tablas operativas |
| `deploy/systemd/futgool-cleanup.timer` | `/etc/systemd/system/` | Dispara la limpieza cada día a las 04:15 UTC |
| `deploy/logrotate/futgool` | `/etc/logrotate.d/futgool` | Rotación diaria de logs de la API |
| `deploy/systemd/futgool.env.example` | `/etc/futgool/futgool.env` | Plantilla de variables; completar y proteger |
| `deploy/nginx/futgool.conf` | `/etc/nginx/sites-available/futgool` | SPA + reverse proxy `/api` + gzip + cabeceras de seguridad |
| `deploy/nginx/snippets/*.conf` | `/etc/nginx/snippets/` | Cabeceras comunes, CSP de la SPA y CSP de Swagger/ReDoc |
| `frontend/.env.example` | `frontend/.env` (solo si se usa otro origen) | Define `VITE_API_URL` |

---

## 10. Límites conocidos de esta guía

- Single-AZ y una sola instancia EC2: es una arquitectura de demo, no de alta disponibilidad. Para producción real se recomienda Auto Scaling Group + ALB + RDS Multi-AZ.
- No incluye WAF, rate limiting global ni CDN (CloudFront). La API ya limita intentos de login por email+IP, pero un despliegue público debería añadir AWS WAF y límites en el balanceador.
- No incluye pipeline CI/CD. Los pasos de §7.1 se pueden automatizar con GitHub Actions + SSM Run Command.
- Los backups de RDS protegen la base, no los archivos de la EC2. El frontend y la API son reproducibles desde el repositorio; los logs no se respaldan.
