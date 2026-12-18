# Buenas prácticas OWASP aplicadas

**Proyecto:** Futgool Player App — CHIEKURO  
**Referencia:** OWASP Top 10:2021 y OWASP ASVS (revisión selectiva)  
**Fecha:** 2026-12-13  
**Alcance:** API FastAPI, SPA React, nginx, MySQL/RDS y configuración de despliegue.

> Este documento describe controles implementados y brechas reales. No declara una certificación ni un pentest formal. El informe ZAP debe adjuntarse en `evidencias/`.

---

## 1. Resumen

| Categoría OWASP | Estado | Comentario |
|---|---|---|
| A01 Broken Access Control | **Mitigado** | Autorización en backend, roles y propiedad; 403 probado |
| A02 Cryptographic Failures | **Parcial** | bcrypt, JWT y hashes; HTTPS/HSTS pendiente |
| A03 Injection | **Mitigado** | SQL parametrizado y validación; prueba SQLi |
| A04 Insecure Design | **Parcial** | Reglas de negocio y límites; falta threat model formal |
| A05 Security Misconfiguration | **Parcial** | CSP y headers; HSTS y Swagger público |
| A06 Vulnerable Components | **Parcial** | Dependencias declaradas; falta auditoría automatizada |
| A07 Auth Failures | **Mitigado** | JWT corto, refresh rotativo, rate limit; sin MFA |
| A08 Integrity Failures | **Parcial** | FK, CHECK, transacciones y auditoría; sin CI firmado |
| A09 Logging/Monitoring | **Parcial** | Auditoría y health; sin alertas centralizadas |
| A10 SSRF | **Mitigado** | Proveedor fijo por configuración, sin URL de usuario |

---

## 2. A01 — Broken Access Control

**Riesgo:** que un usuario acceda a datos o acciones de otro rol o de otro propietario.

**Controles implementados**

- `require_roles("admin")` en todos los endpoints `/admin/*`.
- Verificación de propiedad en partidos, torneos, clanes, QR y ratings.
- El backend no confía en la UI: aunque el botón esté oculto, el endpoint vuelve a validar.
- `403 FORBIDDEN` para rol insuficiente; `401 AUTH_REQUIRED` sin sesión.
- El administrador no puede cambiarse el rol ni desactivarse.
- Los guards `ProtectedRoute`, `GuestRoute` y `RoleGate` solo mejoran la UX.

**Evidencia**

- Suite de autenticación y administración.
- Simulación 2026-12-13: jugador → `/admin/users` → `403`.
- Sin token → `401`; token manipulado → `401`.

**Brecha**

- La autorización está distribuida en routers; no hay un motor central de políticas. Es aceptable para el tamaño actual, pero requiere disciplina y pruebas al agregar endpoints.

**Recomendación**

- Mantener una matriz de permisos y un test por endpoint nuevo.
- Considerar políticas declarativas si el número de reglas crece.

---

## 3. A02 — Cryptographic Failures

**Riesgo:** exposición de contraseñas, tokens o datos en tránsito.

**Controles implementados**

- Contraseñas con **bcrypt coste 12**; nunca se almacenan ni registran en claro.
- Access token **JWT HS256** con `sub`, `role`, `iss`, `iat` y expiración de 30 minutos.
- Refresh token opaco de 7 días, guardado como **SHA-256** y rotado en cada uso.
- Tokens QR guardados solo como **SHA-256**; el token en claro se muestra una vez.
- Conexión API → RDS con TLS y CA configurable (`FUTGOOL_DB_SSL_CA`).
- Secretos en variables de entorno, no en el repositorio.

**Evidencia**

- `security.py`, `config.py`, esquema de `refresh_tokens` y `qr_codes`.
- Suite de auth y QR.

**Brecha**

- El despliegue actual usa **HTTP sobre IP**, sin HTTPS ni HSTS.
- El access y el refresh se guardan en `localStorage`, expuestos ante un XSS.
- El secreto JWT por defecto debe cambiarse en producción.

**Recomendación**

- Configurar dominio, Certbot, HTTPS y HSTS.
- Evaluar cookie `HttpOnly` + `Secure` + `SameSite` para el refresh.
- Rotar el secreto JWT y las credenciales de RDS.

---

## 4. A03 — Injection

**Riesgo:** SQL injection, command injection o XSS.

**Controles implementados**

- SQLAlchemy con `text()` y parámetros vinculados en todas las consultas.
- No se concatenan datos de usuario en SQL.
- Validación de tipos, longitudes y formatos en `validation.py`.
- Errores uniformes sin trazas internas.
- React escapa el contenido por defecto; no se usa `dangerouslySetInnerHTML` en las pantallas revisadas.
- CSP restringe scripts a `'self'`.

**Evidencia**

- Simulación 2026-12-13: payload SQLi en login → `422 VALIDATION_ERROR`; no `500`.
- Revisión de routers y `db.py`.

**Brecha**

- No hay un análisis SAST automatizado.
- La CSP permite `style-src 'unsafe-inline'` por los estilos; no permite scripts inline.

**Recomendación**

- Agregar `ruff`/`bandit` y `npm audit` al flujo de revisión.
- Revisar cualquier nuevo uso de HTML sin escapar.

---

## 5. A04 — Insecure Design

**Riesgo:** reglas de negocio que permiten abuso aunque el código “funcione”.

**Controles implementados**

- Separación de roles y capacidades.
- Reglas de estado del partido: no finalizar con eventos pendientes.
- QR de un solo uso, expiración y revocación.
- Lista de espera cuando el cupo está lleno.
- Una evaluación por partido/evaluador/evaluado; sin autoevaluación.
- Torneo bloqueado al generar el fixture.
- Límite de intentos de login y de consultas del asistente.
- Asistente de solo lectura.

**Evidencia**

- Suite de partidos, QR, ratings, torneos y clanes.
- Documento de requerimientos y reglas de negocio.

**Brecha**

- No hay un threat model formal ni un catálogo de abusos por caso de uso.
- No hay pruebas de concurrencia para dobles inscripciones o dobles asignaciones a gran escala.

**Recomendación**

- Hacer una sesión de threat modeling por módulo.
- Agregar pruebas de concurrencia en inscripciones, QR y equipos.

---

## 6. A05 — Security Misconfiguration

**Riesgo:** cabeceras ausentes, versiones expuestas, CORS abierto, debug activo.

**Controles implementados**

- `server_tokens off`.
- CSP para SPA, Swagger y ReDoc.
- `X-Content-Type-Options: nosniff`.
- `X-Frame-Options: DENY`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy: camera=(self), geolocation=(), microphone=()`.
- Cabeceras también en assets y errores.
- CORS restringido a orígenes configurados.
- API escucha en `127.0.0.1`, no expuesta directamente.
- `client_max_body_size 2m`.
- Bloqueo de `.env`, `.git` y `.htaccess`.

**Evidencia**

- `evidencias/cabeceras-http-2026-12-13.txt`.
- `deploy/nginx/futgool.conf` y snippets.

**Brecha**

- HSTS no está activo porque no hay HTTPS.
- `/api/docs` y `/api/redoc` son públicos; exponen el contrato de la API.
- No hay un pipeline que verifique la configuración en cada despliegue.

**Recomendación**

- Activar HSTS con `max-age` y `includeSubDomains` después de TLS.
- Restringir Swagger/ReDoc en producción o protegerlos con autenticación.
- Agregar verificación automatizada de cabeceras.

---

## 7. A06 — Vulnerable and Outdated Components

**Riesgo:** dependencias con vulnerabilidades conocidas.

**Controles implementados**

- Dependencias declaradas con rangos en `requirements.txt` y `package.json`.
- Stack actual: React 18.3.1, Vite 5.4.14, FastAPI >=0.115, SQLAlchemy >=2.0, PyJWT >=2.9, bcrypt >=4.2.
- `npm audit` y `pip-audit` pueden ejecutarse manualmente.

**Evidencia**

- Archivos de dependencias.
- Revisión de versiones en `08-desarrollo-modulos/avances-versiones.md`.

**Brecha**

- No hay auditoría automatizada ni política de actualización.
- No se generó un SBOM.

**Recomendación**

- Ejecutar `pip-audit` y `npm audit` antes de cada entrega.
- Fijar versiones exactas en producción y revisar CVEs.
- Generar un SBOM si el docente lo solicita.

---

## 8. A07 — Identification and Authentication Failures

**Riesgo:** fuerza bruta, secuestro de sesión, credenciales débiles.

**Controles implementados**

- bcrypt coste 12.
- Contraseña mínima de 8 caracteres con letra y número.
- Access token corto (30 min) y refresh rotativo (7 días).
- Revocación en logout y cambio de contraseña.
- Límite de 5 intentos por correo + IP en 15 minutos.
- Mensaje genérico `INVALID_CREDENTIALS` para no revelar si el correo existe.
- Cuenta desactivada no puede iniciar sesión.
- No se permite crear administradores desde el alta pública.

**Evidencia**

- Suite de autenticación (38 aserciones).
- `login_attempts`, `refresh_tokens`, `security.py`.

**Brecha**

- No hay MFA.
- No hay recuperación de contraseña ni verificación de correo.
- El token está en `localStorage`.

**Recomendación**

- Agregar MFA para administradores.
- Implementar recuperación de contraseña con token de un solo uso.
- Evaluar cookies `HttpOnly`.

---

## 9. A08 — Software and Data Integrity Failures

**Riesgo:** datos inconsistentes, resultados manipulados o código no verificado.

**Controles implementados**

- Claves foráneas, `CHECK`, únicos e índices.
- Transacciones en inscripciones, equipos, QR y torneos.
- Solo eventos `validated` afectan marcador y estadísticas.
- Ratings únicos y sin autoevaluación.
- Auditoría de acciones sensibles.
- El cliente no puede escribir estadísticas ni resultados directamente.
- Seed y esquema versionados como SQL.

**Evidencia**

- `database/01_schema.sql`, `docs/02-database.md`.
- Suite de partidos, ratings y torneos.

**Brecha**

- No hay CI que firme artefactos ni verifique integridad del build.
- Las migraciones son SQL numerado, sin checksums.
- No hay verificación de dependencias con hashes.

**Recomendación**

- Agregar CI con pruebas y build reproducible.
- Versionar migraciones con checksums.
- Firmar o verificar artefactos de despliegue.

---

## 10. A09 — Security Logging and Monitoring Failures

**Riesgo:** no detectar ni investigar incidentes.

**Controles implementados**

- `audit_logs` con actor, acción, entidad, detalle, IP y fecha.
- `login_attempts` para fuerza bruta.
- `qr_validations` para intentos de QR.
- Logs de API y health check.
- El administrador puede consultar auditoría y QR.
- La auditoría no rompe la operación principal si falla.

**Evidencia**

- Esquema y `audit.py`.
- Panel `/app/admin?tab=audit`.
- Suite de administración.

**Brecha**

- No hay alertas automáticas ni centralización de logs.
- No hay retención definida ni dashboard de seguridad en tiempo real.
- No hay correlación de eventos.

**Recomendación**

- Enviar logs a CloudWatch o un colector central.
- Definir alertas para 429, 403 repetidos, QR inválidos y cambios de rol.
- Definir retención y acceso a logs.

---

## 11. A10 — Server-Side Request Forgery (SSRF)

**Riesgo:** que el servidor haga peticiones a URLs controladas por el usuario.

**Controles implementados**

- El asistente usa un endpoint fijo configurado en `FUTGOOL_ASSISTANT_BASE_URL` o el proveedor por defecto.
- El usuario no puede enviar una URL al backend.
- Las claves del proveedor solo viven en el servidor.
- El asistente es de solo lectura.

**Evidencia**

- `config.py`, `routers/assistant.py`.

**Brecha**

- No hay restricción de egreso a nivel de red.
- Una mala configuración de `ASSISTANT_BASE_URL` podría apuntar a un destino interno.

**Recomendación**

- Validar que la URL configurada sea del proveedor permitido.
- Restringir egreso con security groups o proxy.
- No aceptar URLs desde el cliente.

---

## 12. Revisión ASVS selectiva

| Control | Estado | Evidencia |
|---|---|---|
| Autenticación con contraseña segura | Cumple | bcrypt, política mínima |
| Gestión de sesión con expiración | Cumple | JWT 30 min + refresh 7 días |
| Control de acceso a nivel de función | Cumple | `require_roles`, 403 |
| Control de acceso a nivel de dato | Parcial | Verificación de propiedad en routers |
| Validación de entrada | Cumple | `validation.py` |
| Codificación de salida | Cumple | React escapa por defecto |
| Consultas parametrizadas | Cumple | SQLAlchemy |
| Comunicaciones TLS | Pendiente | HTTP en demo |
| Cabeceras de seguridad | Cumple | CSP y headers |
| Registro de eventos de seguridad | Parcial | Auditoría, sin alertas |
| Protección contra fuerza bruta | Cumple | 5/15 min |
| Gestión de secretos | Parcial | Variables de entorno; sin Secrets Manager |

---

## 13. Evidencia y alcance

| Elemento | Estado |
|---|---|
| Escaneo ZAP baseline | Realizado; informe pendiente de adjuntar |
| Correcciones de cabeceras | Desplegadas y verificadas |
| Prueba de SQLi | Controlada, no explotada |
| Prueba de acceso indebido | Controlada, 403 |
| Prueba de token manipulado | Controlada, 401 |
| Pentest formal | No realizado |
| Certificación OWASP | No aplica |

---

## 14. Checklist OWASP

- [x] Autorización verificada en backend.
- [x] Consultas parametrizadas.
- [x] Contraseñas con bcrypt.
- [x] JWT corto y refresh rotativo.
- [x] Rate limiting de login.
- [x] CSP y cabeceras.
- [x] Auditoría de acciones sensibles.
- [x] QR de un solo uso.
- [x] Errores sin trazas internas.
- [ ] HTTPS/HSTS.
- [ ] Auditoría de dependencias automatizada.
- [ ] Alertas y monitoreo centralizado.
- [ ] Informe ZAP adjunto.
- [ ] Pruebas de concurrencia.
