# Validación del cliente y control de cambios

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Estado:** protocolo y registro listos; **firma del cliente pendiente**.

> **Honestidad:** este documento no afirma que el cliente ya validó el sistema. Contiene el protocolo, la pauta de demostración y las plantillas para registrar una validación real. Los cambios de la sección 4 sí ocurrieron y están respaldados por código, documentación y pruebas; se indica su origen.

---

## 1. Objetivo

1. Verificar con el cliente que el prototipo resuelve las necesidades identificadas.
2. Registrar observaciones, aceptaciones y cambios solicitados.
3. Controlar que cada cambio tenga análisis, aprobación, implementación, prueba y documentación.
4. Dejar evidencia firmada o registrada de la conformidad.

---

## 2. Protocolo de validación

### 2.1 Antes de la sesión

- [ ] Confirmar fecha, hora y participantes.
- [ ] Preparar el entorno desplegado (http://13.59.94.133) y datos demo.
- [ ] Verificar las credenciales de los tres roles.
- [ ] Tener a mano el guion de demostración y la lista de requerimientos.
- [ ] Preparar una hoja de observaciones o grabación autorizada.
- [ ] Avisar que se usarán datos de demostración y que no se crearán datos reales.

### 2.2 Guion de demostración (30–40 minutos)

| Paso | Rol | Acción | Requerimiento | Tiempo |
|---|---|---|---|---|
| 1 | Visitante | Abrir landing, revisar propuesta y estadísticas | RF-36 | 2 min |
| 2 | Jugador | Registrarse o iniciar sesión; ver dashboard | RF-01, RF-02, RF-32 | 3 min |
| 3 | Jugador | Editar perfil deportivo y recargar | RF-06 | 3 min |
| 4 | Jugador | Buscar jugadores, filtrar y pasar a página 2 | RF-07 | 2 min |
| 5 | Jugador | Comparar dos jugadores | RF-09 | 2 min |
| 6 | Jugador | Crear un partido y abrir el detalle | RF-11 | 3 min |
| 7 | Jugador | Inscribirse, ver lista de espera y desinscribirse | RF-13 | 3 min |
| 8 | Organizador | Previsualizar y aplicar balanceo | RF-17 | 3 min |
| 9 | Árbitro | Iniciar partido, registrar y validar un evento | RF-15, RF-18 | 4 min |
| 10 | Árbitro | Generar y validar un QR; intentar reutilizarlo | RF-19 | 3 min |
| 11 | Jugador | Evaluar a un compañero y ver su ficha | RF-20 | 2 min |
| 12 | Organizador | Crear torneo, equipos, fixture y tabla | RF-21 a RF-25 | 4 min |
| 13 | Líder | Crear clan, publicar y desafiar | RF-26 a RF-29 | 3 min |
| 14 | Admin | Revisar KPIs, usuarios, auditoría y QR | RF-33 a RF-35 | 4 min |
| 15 | Todos | Cerrar con preguntas y acuerdos | — | 3 min |

### 2.3 Criterios de aceptación de la sesión

- El cliente reconoce que el flujo mostrado corresponde a su operación.
- Cada requerimiento prioritario tiene un resultado: aceptado, aceptado con observaciones o rechazado.
- Las observaciones se registran con responsable y fecha comprometida.
- El cliente firma o confirma por correo el acta.
- Los cambios rechazados o fuera de alcance se documentan como tales.

### 2.4 Después de la sesión

- [ ] Transcribir observaciones el mismo día.
- [ ] Clasificar cada observación: error, mejora, cambio de alcance o duda.
- [ ] Estimar impacto y actualizar el registro de cambios.
- [ ] Comunicar al cliente qué se implementará y qué no.
- [ ] Adjuntar evidencia en este Data Room.

---

## 3. Acta de validación

| Campo | Registro |
|---|---|
| Fecha | `[COMPLETAR AAAA-MM-DD]` |
| Modalidad | `[Presencial / Videollamada]` |
| Versión demostrada | `[COMPLETAR, por ejemplo v1.0 desplegada]` |
| URL / entorno | `[http://13.59.94.133 u otro]` |
| Participantes del equipo | `[COMPLETAR nombres]` |
| Participantes del cliente | `[COMPLETAR nombres y cargos]` |
| Evidencia | `[Acta firmada / correo / grabación autorizada]` |

### Resultado por requerimiento

| Requerimiento | Resultado | Observación del cliente | Acción acordada |
|---|---|---|---|
| RF-01 a RF-05 | `[Aceptado / Con observaciones / Rechazado]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-06 a RF-09 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-10 a RF-15 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-16, RF-17 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-18 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-19 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-20 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-21 a RF-25 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-26 a RF-29 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-30, RF-31 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-32 a RF-36 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |
| RF-37 a RF-40 | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` |

### Observaciones abiertas

| N.º | Observación | Tipo | Prioridad | Responsable | Fecha comprometida | Estado |
|---|---|---|---|---|---|---|
| 1 | `[COMPLETAR]` | `[Error/Mejora/Cambio/Duda]` | `[Alta/Media/Baja]` | `[COMPLETAR]` | `[COMPLETAR]` | `[Abierta]` |
| 2 | `[COMPLETAR]` | `[ ]` | `[ ]` | `[COMPLETAR]` | `[COMPLETAR]` | `[Abierta]` |

### Conformidad

| Nombre | Cargo | Firma | Fecha |
|---|---|---|---|
| `[COMPLETAR]` | `[COMPLETAR]` |  |  |
| `[COMPLETAR]` | `[COMPLETAR]` |  |  |
| `[COMPLETAR]` | `[COMPLETAR]` |  |  |

---

## 4. Registro de cambios reales

> Estos cambios están respaldados por el repositorio, la documentación o el despliegue. La columna **Origen** distingue lo solicitado por el cliente (pendiente de registrar) de lo detectado en revisión interna, instrucción académica o auditoría.

| ID | Cambio | Origen | Motivo | Impacto | Implementación | Prueba / evidencia | Estado |
|---|---|---|---|---|---|---|---|
| CH-01 | Reemplazar sesiones/CSRF por JWT + refresh rotativo | Decisión de arquitectura | Separar API y SPA; reducir estado en servidor | Alto | `security.py`, `refresh_tokens` | Suite de auth; refresh y revocación | Cerrado |
| CH-02 | Agregar paginación de 20 en Jugadores, Partidos, Clanes y Torneos | Revisión de usabilidad / rendimiento | Evitar listas largas y mejorar la navegación | Medio | Backend `page`/`per_page`; componentes `Pagination` | Selenium: 20 + 16 jugadores | Cerrado |
| CH-03 | Agregar 16 jugadores demo | Necesidad de probar página 2 | Validar paginación con más de 20 registros | Bajo | `database/02_seed.sql`; total 36 | `/api/public/stats` = 36 | Cerrado |
| CH-04 | Filtros sticky y resumen «Mostrando X–Y de N» | Revisión de usabilidad | Mantener contexto al hacer scroll y claridad de página | Bajo | `pages/Players.jsx`, CSS | Selenium smoke | Cerrado |
| CH-05 | Diferenciar dashboards y navegación por rol | Requerimiento de roles | Evitar que todos vean lo mismo | Alto | `permissions.py`, `dashboard.py`, frontend | Verificación manual de 3 roles | Cerrado |
| CH-06 | Bloquear en backend el acceso de jugador/árbitro a administración | Hallazgo de seguridad | La UI no es un control de seguridad | Alto | `require_roles("admin")` | 403 documentado; simulación 2026-12-13 | Cerrado |
| CH-07 | Impedir que el admin se cambie el rol o se desactive | Riesgo operativo | Evitar bloqueo total del sistema | Medio | Router de admin y UI | Suite de administración | Cerrado |
| CH-08 | Rotar y revocar refresh tokens | Hallazgo de seguridad | Evitar reutilización de sesiones | Alto | `refresh_tokens`, `security.py` | Suite de auth | Cerrado |
| CH-09 | QR de un solo uso con hash SHA-256 y bitácora | Requerimiento de asistencia | Evitar fraude y conservar evidencia | Alto | `qr_service.py`, `qr_codes`, `qr_validations` | Suite y validación manual | Cerrado |
| CH-10 | Bloquear finalización con eventos pendientes | Consistencia de resultados | Evitar actas incompletas | Alto | Router de partidos | Suite de partidos | Cerrado |
| CH-11 | Ocultar versión de nginx (`server_tokens off`) | Auditoría ZAP | Reducir huella tecnológica | Bajo | `deploy/nginx/futgool.conf` | Cabeceras 2026-12-13 | Cerrado |
| CH-12 | Agregar CSP para SPA, Swagger y ReDoc | Auditoría ZAP | Mitigar XSS y clickjacking | Alto | `deploy/nginx/snippets/` | Cabeceras 2026-12-13 | Cerrado |
| CH-13 | Repetir cabeceras de seguridad en assets y errores | Auditoría ZAP | nginx no hereda `add_header` si el location define uno | Medio | `futgool.conf` | 404 y assets con cabeceras | Cerrado |
| CH-14 | Personalización ampliada de perfil | Revisión funcional | Mejorar ficha deportiva y búsqueda | Medio | Migración 003, `auth.py`, `Profile.jsx` | Verificación manual | Cerrado |
| CH-15 | Asistente con fallback determinista y límite de consultas | Riesgo de dependencia externa | Evitar que la app quede inutilizable sin IA | Medio | `assistant.py` | Verificación manual | Cerrado |
| CH-16 | Prueba Selenium de humo y recorrido completo con video | Necesidad de evidencia | Demostrar funcionamiento real y reproducibilidad | Medio | `tests/selenium/` | 1/1 + 1/1; video 2:10 | Cerrado |
| CH-17 | Actualizar documentación y guías de operación | Cierre de etapas | Que otra persona pueda instalar y evaluar | Medio | `README.md`, `docs/`, `deploy/` | Revisión documental | Cerrado |

### Cambios pendientes de origen cliente

| ID | Cambio | Estado | Acción |
|---|---|---|---|
| CH-C01 | `[COMPLETAR: cambio solicitado por el cliente]` | `[Pendiente]` | Registrar en la validación |
| CH-C02 | `[COMPLETAR]` | `[Pendiente]` | Registrar en la validación |

---

## 5. Procedimiento de control de cambios

1. **Registrar** la solicitud con ID, fecha, solicitante y descripción.
2. **Clasificar** como error, mejora, cambio de alcance o duda.
3. **Analizar impacto** en alcance, tiempo, datos, seguridad y pruebas.
4. **Aprobar o rechazar** con criterio explícito.
5. **Implementar** en una rama o cambio identificable.
6. **Probar** el comportamiento y las regresiones.
7. **Actualizar** documentación, versión y trazabilidad.
8. **Comunicar** al solicitante y cerrar con evidencia.

### Criterios de prioridad

| Prioridad | Criterio | Ejemplo |
|---|---|---|
| Alta | Afecta seguridad, integridad de datos o un flujo imprescindible | Acceso indebido, QR reutilizable, pérdida de resultados |
| Media | Afecta usabilidad o una función importante | Paginación, filtros, perfil |
| Baja | Mejora estética o función secundaria | Texto, orden de columnas, animación |

---

## 6. Evidencia de validación interna ya disponible

| Evidencia | Fecha | Resultado |
|---|---|---|
| Suite de integración API | Última ejecución documentada | 108/108 aserciones |
| Selenium humo de Jugadores | 2026-12-05 | 1/1; página 2 con 16 tarjetas |
| Selenium recorrido completo | 2026-12-05 | 1/1; video de 2:10 |
| Verificación manual de 12 rutas | Documentada en `docs/06-testing.md` | Sin errores de consola |
| Cabeceras HTTP | 2026-12-13 | CSP y cabeceras presentes |
| Simulación de acceso indebido | 2026-12-13 | 401/403/422 según caso |

---

## 7. Checklist

- [ ] La sesión de validación fue realizada.
- [ ] El cliente vio el prototipo desplegado.
- [ ] Cada requerimiento prioritario tiene resultado.
- [ ] Las observaciones tienen responsable y fecha.
- [ ] Los cambios de alcance fueron aprobados o rechazados explícitamente.
- [ ] El acta está firmada o confirmada por correo.
- [ ] Los cambios implementados tienen prueba y documentación.
- [ ] Los cambios pendientes están declarados en el estado final.
