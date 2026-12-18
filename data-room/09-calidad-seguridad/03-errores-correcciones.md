# Registro de errores y correcciones

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha:** 2026-12-13

> Este registro incluye defectos, hallazgos de seguridad, brechas de usabilidad y problemas de entorno realmente detectados durante el desarrollo y las pruebas. No se inventan errores para “completar” la lista.

---

## 1. Escala de severidad

| Nivel | Criterio | Tiempo de respuesta esperado |
|---|---|---|
| Crítica | Compromiso de datos, acceso no autorizado total o caída del servicio | Inmediato |
| Alta | Permiso indebido, integridad de resultados o QR reutilizable | Mismo día |
| Media | Función importante con error o mala experiencia | Sprint actual |
| Baja | Detalle visual, texto o mejora menor | Backlog |

---

## 2. Registro

| ID | Tipo | Severidad | Descripción | Causa raíz | Corrección | Prueba / evidencia | Estado |
|---|---|---|---|---|---|---|---|
| E-01 | Defecto de seguridad | Alta | La UI ocultaba administración, pero el backend no impedía que un jugador o árbitro llamara a `/admin/*`. | La autorización se apoyaba en la navegación del frontend. | `require_roles("admin")` en los routers de administración; guard de rol en la SPA. | Suite admin; simulación 2026-12-13: jugador → `403 FORBIDDEN`. | Cerrado |
| E-02 | Defecto de seguridad | Alta | Un refresh token podía reutilizarse después de renovar la sesión. | No se revocaba el token anterior. | Rotación: se revoca el refresh usado y se guarda el nuevo hash. | Suite auth: refresh usado → `401`; logout revoca. | Cerrado |
| E-03 | Defecto de seguridad | Alta | Un QR de asistencia podía validarse más de una vez. | El código no se marcaba como usado en la misma transacción. | `used_at`, validación atómica y `QR_ALREADY_USED`. | Suite QR; verificación manual. | Cerrado |
| E-04 | Defecto de integridad | Alta | Se podía finalizar un partido con eventos pendientes, dejando el acta incompleta. | La regla solo existía en la UI. | Validación en backend con `409 PENDING_EVENTS`. | Suite partido: evento pendiente → finalización bloqueada. | Cerrado |
| E-05 | Defecto operativo | Media | Un administrador podía cambiarse el rol o desactivarse y dejar el sistema sin gobierno. | No había protección del propio admin. | Bloqueo en UI y en router; no se permite autodegradación. | Suite admin. | Cerrado |
| E-06 | Hallazgo ZAP | Baja | La cabecera `Server` revelaba la versión de nginx. | `server_tokens` por defecto. | `server_tokens off;` en `futgool.conf`. | Evidencia HTTP: `Server: nginx` sin versión. | Cerrado |
| E-07 | Hallazgo ZAP | Alta | Faltaba `Content-Security-Policy` en la SPA y en Swagger/ReDoc. | nginx no configuraba CSP. | Snippets `futgool-csp-app.conf` y `futgool-csp-docs.conf`. | Evidencia HTTP 2026-12-13. | Cerrado |
| E-08 | Hallazgo ZAP | Media | Las cabeceras de seguridad no se aplicaban a assets y respuestas de error. | nginx no hereda `add_header` si el `location` define uno propio. | Se incluyeron los snippets en `/assets/` y en los `location` de docs. | `curl -I /assets/no-existe.js` y `/api/no-existe`. | Cerrado |
| E-09 | Brecha de usabilidad | Media | Los listados largos no tenían paginación; la página se volvía pesada. | Crecimiento de datos sin control de página. | Paginación de 20 en Jugadores, Partidos, Clanes y Torneos. | Selenium: «Mostrando 1–20 de 36» y 20 tarjetas. | Cerrado |
| E-10 | Brecha de usabilidad | Baja | Al hacer scroll se perdían los filtros y no se sabía cuántos registros se veían. | Filtros no sticky y sin resumen. | `position: sticky` y resumen «Mostrando X–Y de N». | Selenium smoke. | Cerrado |
| E-11 | Brecha funcional | Media | La ficha de perfil era limitada para describir al jugador. | Modelo inicial con pocos campos. | Migración 003: posición secundaria, apodo, nivel, disponibilidad, dorsal, pie, «busco equipo». | Verificación manual y `/auth/me`. | Cerrado |
| E-12 | Riesgo de disponibilidad | Media | El asistente dependía totalmente del proveedor de IA; sin clave o sin red no respondía. | Acoplamiento al servicio externo. | Fallback determinista desde MySQL y límite de 12 consultas/minuto. | Verificación manual con y sin proveedor. | Cerrado |
| E-13 | Brecha de arquitectura | Alta | El prototipo inicial usaba PHP/XAMPP, pero la arquitectura objetivo era Python + RDS + JWT. | Diferencia entre el entorno local y el informe. | Migración a `backend-py/` con FastAPI, SQLAlchemy, JWT y refresh. | Suite 108/108; despliegue EC2. | Cerrado |
| E-14 | Error de entorno | Media | La suite fallaba en la EC2 porque el venv del servidor no tenía las dependencias de prueba de `TestClient`. | El venv de producción se instaló solo con `requirements.txt` de runtime. | Instalar las dependencias de prueba en un venv aparte o ejecutar la suite en local contra la base. | `deploy/README.md`, sección de errores. | Cerrado |
| E-15 | Limitación técnica | Media | La cámara QR no funciona en HTTP fuera de `localhost`. | Restricción de seguridad del navegador. | Entrada manual del token como alternativa siempre disponible. | Verificación manual. | Mitigado |
| E-16 | Advertencia de build | Baja | Vite advierte por el tamaño del chunk principal (~740 KB). | Bundle monolítico sin code splitting. | Se documentó; pendiente `manualChunks` o carga diferida. | `npm run build`. | Abierto (mejora) |
| E-17 | Datos de prueba | Baja | La suite deja registros con sufijo aleatorio y puede contaminar la demo. | No hay limpieza automática. | Reimportar `01_schema.sql` y `02_seed.sql` antes de la demo. | `docs/06-testing.md`. | Mitigado |
| E-18 | Cobertura | Media | No existen pruebas unitarias; solo integración y E2E acotado. | El proyecto se validó contra flujos reales. | Se declara la limitación; se recomienda agregar unitarias y CI. | Plan de pruebas. | Abierto (mejora) |
| E-19 | Seguridad de transporte | Alta | El despliegue actual usa HTTP sobre IP; no hay HSTS. | No hay dominio apuntando a la IP. | Guía de Certbot lista; falta ejecutar con dominio. | `deploy/README.md`. | Abierto |
| E-20 | Evidencia | Media | No se adjunta el informe ZAP exportado. | El escaneo se usó para corregir, pero no se guardó el HTML/JSON en el repositorio. | Exportar el informe y guardarlo en `evidencias/`. | Pendiente. | Abierto |

---

## 3. Detalle de hallazgos ZAP y correcciones

Los hallazgos típicos de un escaneo baseline de OWASP ZAP que coinciden con las correcciones aplicadas:

| Hallazgo ZAP | Riesgo | Corrección aplicada | Verificación |
|---|---|---|---|
| Server Leaks Version Information via `Server` Header | Bajo | `server_tokens off` | `Server: nginx` |
| Content Security Policy (CSP) Header Not Set | Medio/Alto | CSP para SPA, Swagger y ReDoc | Cabecera CSP en `/` |
| Missing Anti-clickjacking Header | Medio | `X-Frame-Options: DENY` y `frame-ancestors 'none'` | Cabeceras |
| X-Content-Type-Options Header Missing | Bajo | `X-Content-Type-Options: nosniff` | Cabeceras |
| Referrer-Policy no configurada | Bajo | `strict-origin-when-cross-origin` | Cabeceras |
| Permissions-Policy no configurada | Bajo | `camera=(self), geolocation=(), microphone=()` | Cabeceras |
| Cabeceras ausentes en assets/errores | Medio | Inclusión de snippets en cada `location` con `add_header` | 404 de asset y API |

**Evidencia cruda:** `evidencias/cabeceras-http-2026-12-13.txt`.

---

## 4. Evidencias de corrección

| Corrección | Antes | Después | Evidencia |
|---|---|---|---|
| Autorización admin | UI ocultaba, API permitía | `403 FORBIDDEN` | Simulación 2026-12-13 |
| Refresh | Reutilizable | Rotado y revocado | Suite auth |
| QR | Reutilizable | Un solo uso | Suite QR |
| Finalización | Permitía eventos pendientes | `409 PENDING_EVENTS` | Suite partido |
| Admin | Podía autodegradarse | Bloqueado | Suite admin |
| Versión de nginx | `nginx/1.x` | `nginx` | Evidencia HTTP |
| CSP | Ausente | Presente en SPA y docs | Evidencia HTTP |
| Paginación | Sin límite | 20 por página | Selenium |
| Filtros | Se perdían al hacer scroll | Sticky | Selenium |
| Perfil | Campos limitados | Ficha ampliada | Manual |

---

## 5. Errores abiertos y acciones

| ID | Acción | Responsable | Fecha objetivo | Estado |
|---|---|---|---|---|
| E-16 | Implementar code splitting o `manualChunks` | `[COMPLETAR]` | `[COMPLETAR]` | Abierto |
| E-18 | Agregar pruebas unitarias y CI | `[COMPLETAR]` | `[COMPLETAR]` | Abierto |
| E-19 | Configurar dominio, Certbot y HSTS | `[COMPLETAR]` | `[COMPLETAR]` | Abierto |
| E-20 | Exportar y adjuntar informe ZAP | `[COMPLETAR]` | `[COMPLETAR]` | Abierto |

---

## 6. Lecciones aprendidas

1. **La UI no es seguridad.** Ocultar un botón no reemplaza la verificación en el backend.
2. **Los tokens deben rotar.** Un refresh reutilizable amplía la ventana de un robo de sesión.
3. **Los códigos de un solo uso necesitan transacción.** Marcar “usado” después de validar deja una ventana de carrera.
4. **Las reglas de negocio deben estar en el servidor.** La finalización con eventos pendientes es un ejemplo.
5. **nginx requiere cuidado con `add_header`.** Un `location` con su propio `add_header` pierde la herencia.
6. **La evidencia debe guardarse.** Corregir sin exportar el informe ZAP deja un hueco documental.
7. **Declarar límites es parte de la calidad.** No afirmar pruebas que no existen ni HTTPS que no está activo.

---

## 7. Checklist

- [x] Errores con severidad y causa.
- [x] Correcciones con prueba.
- [x] Evidencia de seguridad.
- [x] Hallazgos ZAP mapeados.
- [ ] Informe ZAP adjunto.
- [ ] Errores abiertos con responsable y fecha.
- [ ] Revisión de que no haya errores críticos ocultos.
