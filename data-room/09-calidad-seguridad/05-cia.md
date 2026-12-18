# Validación de confidencialidad, integridad y disponibilidad (CIA)

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha:** 2026-12-13  
**Alcance:** datos de cuenta, datos deportivos, resultados, QR, auditoría y disponibilidad del servicio.

> Este documento valida los tres atributos CIA con controles y evidencia real. No es una certificación ISO 27001; es una alineación académica con buenas prácticas de seguridad de la información.

---

## 1. Activos protegidos

| Activo | Descripción | Criticidad |
|---|---|---|
| Cuentas y credenciales | Email, hash de contraseña, rol, estado | Alta |
| Tokens de sesión | Access JWT y refresh opacos | Alta |
| Perfiles deportivos | Datos personales y deportivos | Media |
| Partidos y resultados | Marcadores, eventos, estados | Alta |
| Ratings y estadísticas | Reputación e historial | Media |
| QR de asistencia | Tokens, hashes, validaciones | Alta |
| Torneos y clanes | Equipos, fixture, miembros, muro | Media |
| Auditoría | Acciones sensibles e IP | Alta |
| Disponibilidad del servicio | SPA, API, base de datos | Alta |

---

## 2. Confidencialidad

**Objetivo:** que solo las personas autorizadas accedan a la información.

### Controles

| Control | Implementación | Evidencia |
|---|---|---|
| Hash de contraseñas | bcrypt coste 12 | `security.py`; seed con `$2b$` |
| Tokens de sesión | JWT firmado + refresh opaco con hash | `security.py`, `refresh_tokens` |
| Autorización por rol | `require_roles`, `permissions.py` | Suite; 403 documentado |
| Autorización por propiedad | Organizador, árbitro asignado, líder, creador | Routers |
| Mínimo privilegio | Jugador no accede a admin; árbitro solo a sus partidos | Matriz de permisos |
| Secretos fuera del frontend | Variables `FUTGOOL_*` solo en backend | `config.py`, `.env.example` |
| QR sin token en claro | SHA-256 en base; token mostrado una vez | `qr_service.py` |
| Datos personales mínimos | Solo ficha deportiva y cuenta | Modelo de datos |
| Cabeceras y CSP | Reducen XSS y clickjacking | Evidencia HTTP |
| Errores genéricos | No revelan si el correo existe | `INVALID_CREDENTIALS` |

### Validación

| Escenario | Resultado esperado | Resultado real |
|---|---|---|
| Sin token a `/admin/users` | 401 | 401 AUTH_REQUIRED |
| Jugador a `/admin/users` | 403 | 403 FORBIDDEN |
| Token manipulado | 401 | 401 TOKEN_INVALID |
| Contraseña incorrecta | 401 genérico | 401 INVALID_CREDENTIALS |
| QR reutilizado | 409 | 409 QR_ALREADY_USED |
| Acceso a base desde el navegador | Imposible | Solo API en loopback |

### Brechas

- Tokens en `localStorage` (riesgo ante XSS).
- HTTP sin TLS en el despliegue actual.
- `/api/docs` público.

### Riesgo residual

**Medio.** La autorización y el hash son sólidos, pero la falta de HTTPS y el almacenamiento de tokens en `localStorage` elevan el riesgo en producción real.

---

## 3. Integridad

**Objetivo:** que los datos no se alteren de forma no autorizada o inconsistente.

### Controles

| Control | Implementación | Evidencia |
|---|---|---|
| Claves foráneas | Esquema con `ON DELETE` explícito | `01_schema.sql` |
| Restricciones `CHECK` | Cupos, tamaños, minutos, puntajes, altura, peso | Esquema |
| Unicidad | Email, clan tag, inscripción, rating, QR hash | Esquema |
| Transacciones | Inscripciones, equipos, QR, torneos | Servicios y `db.transaction` |
| Eventos validados | Solo `validated` afecta marcador y stats | `match_events`, vistas |
| Ratings únicos | Sin autoevaluación ni duplicados | `ratings` |
| Bloqueo de torneo | No se editan equipos tras el fixture | `TOURNAMENT_LOCKED` |
| Auditoría | Acciones sensibles con actor y fecha | `audit_logs` |
| Estadísticas derivadas | Vistas, no tablas de agregados | `v_player_stats`, etc. |
| Validación de entrada | Tipos, longitudes, rangos | `validation.py` |

### Validación

| Escenario | Resultado esperado | Resultado real |
|---|---|---|
| Jugador en dos equipos del mismo partido | Rechazo | Restricción única |
| Rating duplicado | Actualización, no duplicado | Suite |
| Autoevaluación | Rechazo | Suite |
| Finalizar con eventos pendientes | 409 | Suite |
| QR usado dos veces | 409 | Suite |
| Equipo agregado tras fixture | 409 | Suite |
| Evento rechazado | No cuenta | Suite |
| Borrar partido | Arrastra dependencias; QR conserva historia | Esquema |

### Brechas

- No hay verificación criptográfica de integridad del build.
- Migraciones sin checksums.
- Sin pruebas de concurrencia masiva.

### Riesgo residual

**Bajo/Medio.** Las reglas de negocio y restricciones cubren los flujos principales; la brecha está en la verificación de artefactos y la concurrencia a escala.

---

## 4. Disponibilidad

**Objetivo:** que el servicio esté disponible y se recupere ante fallos.

### Controles

| Control | Implementación | Evidencia |
|---|---|---|
| Health check | `/api/health` con estado y base | `status: ok`, `database: up` |
| Supervisión | systemd reinicia la API | `deploy/systemd/` |
| Proxy | nginx sirve SPA y API | `deploy/nginx/` |
| Pool de conexiones | `pool_pre_ping`, `pool_recycle` | `db.py` |
| Timeout de conexión | 5 s para no colgar health | `db.py` |
| Backups | Snapshots de RDS | `deploy/README.md` |
| Restauración | Procedimiento documentado | `deploy/README.md` |
| Fallback del asistente | Resumen determinista sin IA | `assistant.py` |
| Entrada manual QR | Alternativa a la cámara | `QrValidate.jsx` |
| Estados de UI | Carga, error y vacío | Componentes |

### Validación

| Escenario | Resultado esperado | Resultado real |
|---|---|---|
| `/api/health` | 200 con `database: up` | 200 |
| SPA y assets | 200 | 200 |
| Ruta inexistente | 404 con cabeceras | 404 |
| API inexistente | 404 JSON | 404 |
| Base caída | 503 `DATABASE_UNAVAILABLE` | Documentado |
| Proveedor IA caído | Fallback local | Verificado manualmente |
| Reinicio de API | systemd la levanta | Configurado |
| Pérdida de instancia | Restaurar snapshot RDS | Documentado |

### Brechas

- Una sola EC2 y RDS Single-AZ: no hay alta disponibilidad.
- No hay Auto Scaling, ALB ni Multi-AZ.
- No hay monitoreo proactivo ni alertas.
- No hay CDN para assets.
- No se probócaída real de RDS en producción.

### Riesgo residual

**Medio/Alto para producción.** Para la demo académica es aceptable; para un cliente real se requiere alta disponibilidad, backups verificados y monitoreo.

---

## 5. Matriz resumen CIA

| Activo | Confidencialidad | Integridad | Disponibilidad |
|---|---|---|---|
| Cuentas | Alta | Alta | Media |
| Tokens | Alta | Alta | Media |
| Perfiles | Media | Alta | Media |
| Partidos | Media | Alta | Alta |
| Ratings | Media | Alta | Media |
| QR | Alta | Alta | Media |
| Torneos/clanes | Media | Alta | Media |
| Auditoría | Alta | Alta | Media |
| Servicio | Media | Media | Media |

Leyenda: Alta = control fuerte y evidencia; Media = control parcial o dependencia externa; Baja = brecha significativa.

---

## 6. Alineación con ISO/IEC 27000 (referencia académica)

> No se declara certificación. Solo se comparan prácticas con controles generales de seguridad de la información.

| Práctica | Control relacionado | Estado |
|---|---|---|
| Política de acceso | A.9 / control de acceso | Parcial: roles y propiedad |
| Gestión de identidades | A.9 | Parcial: sin MFA ni recuperación |
| Criptografía | A.10 | Parcial: bcrypt/JWT; falta TLS público |
| Seguridad de operaciones | A.12 | Parcial: logs y auditoría; sin alertas |
| Seguridad de comunicaciones | A.13 | Pendiente HTTPS/HSTS |
| Adquisición/desarrollo | A.14 | Buenas prácticas y pruebas |
| Gestión de incidentes | A.16 | Protocolo documentado; simulaciones acotadas |
| Continuidad | A.17 | Backups RDS; sin HA |
| Cumplimiento | A.18 | Datos mínimos y documentación |

---

## 7. Escenarios de validación CIA ejecutados

| ID | Escenario | C | I | A | Resultado |
|---|---|---|---|---|---|
| CIA-01 | Acceso sin token | ✔ | — | — | 401 |
| CIA-02 | Acceso de jugador a admin | ✔ | — | — | 403 |
| CIA-03 | Token manipulado | ✔ | — | — | 401 |
| CIA-04 | SQLi en login | ✔ | ✔ | — | 422, sin 500 |
| CIA-05 | QR reutilizado | ✔ | ✔ | — | 409 |
| CIA-06 | Evento pendiente al finalizar | — | ✔ | — | 409 |
| CIA-07 | Rating duplicado | — | ✔ | — | Actualización |
| CIA-08 | Health check | — | — | ✔ | 200 ok |
| CIA-09 | Cabeceras de seguridad | ✔ | — | — | CSP y headers |
| CIA-10 | Fallback del asistente | — | — | ✔ | Resumen local |

---

## 8. Conclusiones CIA

1. **Confidencialidad:** los controles de autenticación, autorización y hash son adecuados para el alcance académico. La brecha principal es HTTPS y el almacenamiento de tokens en `localStorage`.
2. **Integridad:** las restricciones, transacciones y reglas de negocio protegen los resultados y las estadísticas. Falta verificación de artefactos y pruebas de concurrencia.
3. **Disponibilidad:** el health check, systemd y los backups cubren la operación básica. La arquitectura de una sola EC2/RDS Single-AZ no es de alta disponibilidad.
4. **Prioridad de mejora:** HTTPS/HSTS, cookies `HttpOnly`, monitoreo con alertas y alta disponibilidad.

---

## 9. Checklist

- [x] Activos identificados.
- [x] Controles de confidencialidad.
- [x] Controles de integridad.
- [x] Controles de disponibilidad.
- [x] Evidencia de validación.
- [x] Riesgo residual declarado.
- [ ] HTTPS/HSTS.
- [ ] Pruebas de concurrencia.
- [ ] Monitoreo con alertas.
- [ ] Restauración de backup probada.
