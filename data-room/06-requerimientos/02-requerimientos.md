# Requerimientos del software

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha:** 2026-12-13  
**Fuente:** alcance implementado, informe CHIEKURO, pruebas de integración y verificación manual.

---

## 1. Alcance

Futgool es una aplicación web para administrar una comunidad de fútbol: cuentas y perfiles deportivos, partidos e inscripciones, equipos, eventos y validación arbitral, reputación, torneos, clanes, asistencia por QR y administración con auditoría.

**Objetivo general:** centralizar la operación de partidos y la reputación deportiva en una sola plataforma, con permisos diferenciados y trazabilidad de las acciones sensibles.

**Objetivos específicos:**

1. Reducir la coordinación manual de partidos, cupos y asistencia.
2. Evitar que usuarios sin autoridad modifiquen resultados o eventos.
3. Construir un historial deportivo verificable a partir de eventos validados.
4. Permitir torneos y clanes sin planillas externas.
5. Proteger las cuentas y los datos con autenticación, autorización y auditoría.

---

## 2. Actores

| Actor | Descripción | Capacidades principales |
|---|---|---|
| Visitante | Persona sin sesión | Ver landing, estadísticas públicas, registrarse e iniciar sesión |
| Jugador (`player`) | Usuario deportivo | Inscribirse, evaluar, crear partidos/clanes/torneos, editar su perfil |
| Árbitro (`referee`) | Autoridad del partido | Gestionar partidos asignados, validar eventos y QR |
| Administrador (`admin`) | Gobierno de la plataforma | Gestionar usuarios, roles, auditoría y cualquier partido/torneo |
| Organizador | Relación, no rol de cuenta | Usuario que creó un partido, torneo o clan y lo administra |
| Líder / oficial de clan | Rol dentro de un clan | Aceptar miembros, publicar, desafiar y gestionar el clan |
| Sistema | Componentes automáticos | Calcular estadísticas, tabla, balanceo, auditoría y fallback del asistente |

---

## 3. Requerimientos funcionales

> **Estado:** `C` = cumplido y verificado; `P` = parcial; `F` = futuro / fuera de alcance.

### 3.1 Cuenta, sesión y perfil

| ID | Requerimiento | Actor | Prioridad | Estado | Módulo |
|---|---|---|---|---|---|
| RF-01 | Registrar una cuenta pública con nombre, correo, contraseña, rol `player` o `referee`, posición y fecha de nacimiento. El alta pública no puede crear administradores. | Visitante | Alta | C | M01 |
| RF-02 | Iniciar sesión con correo y contraseña; entregar access token JWT de 30 minutos, refresh token de 7 días, perfil, estadísticas y capacidades. | Todos | Alta | C | M01 |
| RF-03 | Renovar la sesión con un refresh token opaco, rotándolo y revocando el anterior. | Todos | Alta | C | M01 |
| RF-04 | Cerrar sesión y revocar los refresh tokens de la cuenta. | Todos | Alta | C | M01 |
| RF-05 | Cambiar la contraseña verificando la actual, con mínimo 8 caracteres, una letra y un número; revocar las demás sesiones. | Autenticado | Alta | C | M01 |
| RF-06 | Editar la ficha deportiva: nombre, posición principal y secundaria, apodo, nivel, disponibilidad, dorsal, pie dominante, nacimiento, altura, peso, ciudad, biografía, color de avatar y marca «busco equipo/clan». | Autenticado | Alta | C | M02 |
| RF-07 | Listar y buscar jugadores con filtros por texto, posición, ciudad, nivel y disponibilidad; paginar de 20 en 20. | Autenticado | Alta | C | M02 |
| RF-08 | Ver la ficha pública de un jugador con estadísticas, historial, evolución del rating y comparación. | Autenticado | Media | C | M02/M06 |
| RF-09 | Comparar dos jugadores con métricas lado a lado y historial cara a cara (H2H). | Autenticado | Media | C | M02/M06 |

### 3.2 Partidos, inscripciones y equipos

| ID | Requerimiento | Actor | Prioridad | Estado | Módulo |
|---|---|---|---|---|---|
| RF-10 | Listar partidos con filtros por estado, fecha, ventana horaria, cancha, torneo y texto; paginar de 20 en 20 y ofrecer la vista `scope=referee`. | Autenticado | Alta | C | M03 |
| RF-11 | Crear un partido con título, descripción, fecha/hora, cancha, cupos, jugadores por equipo, cierre de inscripción y árbitro opcional. | Autenticado | Alta | C | M03 |
| RF-12 | Editar un partido solo si el usuario es organizador, árbitro asignado o administrador. | Organizador / árbitro / admin | Alta | C | M03 |
| RF-13 | Inscribirse y desinscribirse; si el cupo está lleno, pasar a lista de espera; la operación debe ser idempotente. | Autenticado | Alta | C | M03 |
| RF-14 | Marcar asistencia propia o ajena según permiso; la operación debe ser idempotente. | Jugador / gestor | Alta | C | M03 |
| RF-15 | Iniciar, finalizar y cancelar un partido con reglas de estado; iniciar exige al menos 2 confirmados y finalizar exige que no queden eventos pendientes. | Gestor | Alta | C | M03/M05 |
| RF-16 | Guardar equipos manuales con slot, nombre, color, capitán y plantilla. | Gestor | Media | C | M04 |
| RF-17 | Previsualizar y aplicar un balanceo automático de equipos con explicación del método, porteros, rating ajustado y respaldo. | Gestor | Media | C | M04 |
| RF-18 | Registrar goles, asistencias, tarjetas y autogoles como eventos pendientes; solo el árbitro asignado o un administrador puede validarlos o rechazarlos. | Gestor / árbitro / admin | Alta | C | M05 |
| RF-19 | Generar un QR por equipo, mostrarlo una sola vez, guardarlo como hash SHA-256, validarlo una sola vez y permitir revocación con bitácora. | Gestor / árbitro / admin | Alta | C | M09 |
| RF-20 | Evaluar de 1 a 5 estrellas con comentario a compañeros de partidos finalizados; sin autoevaluación y con una evaluación por partido/evaluador/evaluado. | Participante confirmado | Alta | C | M06 |

### 3.3 Torneos

| ID | Requerimiento | Actor | Prioridad | Estado | Módulo |
|---|---|---|---|---|---|
| RF-21 | Crear torneos de liga o eliminación directa con reglas, cupo, tamaño de equipo, fechas, ubicación y puntos de victoria/empate configurables. | Autenticado | Media | C | M07 |
| RF-22 | Inscribir equipos con nombre, color, capitán y plantilla; un clan no puede repetirse en el mismo torneo. | Creador / admin | Media | C | M07 |
| RF-23 | Generar fixture de liga o cuadro de eliminación y materializar los partidos reales. | Creador / admin | Media | C | M07 |
| RF-24 | Calcular la tabla de posiciones con puntos configurables, goles a favor/en contra y diferencia. | Autenticado | Media | C | M07 |
| RF-25 | Bloquear la inscripción y edición de equipos después de generar el fixture; responder `TOURNAMENT_LOCKED`. | Sistema | Media | C | M07 |

### 3.4 Clanes y comunidad

| ID | Requerimiento | Actor | Prioridad | Estado | Módulo |
|---|---|---|---|---|---|
| RF-26 | Crear un clan con nombre, tag, descripción, color y tipo de ingreso abierto o por solicitud; el creador queda como líder. | Autenticado | Media | C | M08 |
| RF-27 | Unirse a un clan abierto o solicitar ingreso; el líder u oficial acepta o rechaza; el líder puede cambiar roles y expulsar miembros. | Jugador / líder / oficial | Media | C | M08 |
| RF-28 | Publicar en el muro solo si se es miembro activo; eliminar la publicación propia o si se es líder, oficial o administrador. | Miembro / líder / admin | Media | C | M08 |
| RF-29 | Crear desafíos entre clanes y aceptarlos o rechazarlos; al aceptar se crea un partido real. | Líder / oficial | Media | C | M08 |

### 3.5 Asistente, paneles y administración

| ID | Requerimiento | Actor | Prioridad | Estado | Módulo |
|---|---|---|---|---|---|
| RF-30 | Consultar partidos y jugadores en lenguaje natural, interpretando fechas, posiciones y ciudades, con enlaces directos. | Autenticado | Baja | C | M10 |
| RF-31 | Responder con un resumen determinista desde MySQL si el proveedor de IA no está disponible o no hay clave. | Sistema | Baja | C | M10 |
| RF-32 | Mostrar un dashboard distinto por rol: jugador (estadísticas y recomendaciones), árbitro (partidos y cola de eventos) y admin (KPIs, auditoría y QR). | Todos | Alta | C | M11 |
| RF-33 | Listar usuarios, cambiar rol y activar/desactivar cuentas; el administrador no puede cambiarse el rol ni desactivarse a sí mismo. | Admin | Alta | C | M11 |
| RF-34 | Registrar y consultar auditoría de acciones sensibles con actor, acción, entidad, detalle, IP y fecha. | Admin / sistema | Alta | C | M11 |
| RF-35 | Mostrar métricas globales: usuarios, partidos, torneos, clanes, ratings, eventos pendientes, QR activos y validaciones recientes. | Admin | Media | C | M11 |
| RF-36 | Mostrar una landing pública con identidad, propuesta de valor y estadísticas de la comunidad. | Visitante | Media | C | M12 |

### 3.6 Seguridad y control transversal

| ID | Requerimiento | Actor | Prioridad | Estado | Módulo |
|---|---|---|---|---|---|
| RF-37 | Verificar permisos en cada endpoint del backend, no solo en la interfaz; distinguir rol, propiedad y estado del recurso. | Sistema | Alta | C | M01/M11 |
| RF-38 | Validar la entrada en cliente y servidor, devolver errores uniformes `{success:false, error:{code,message,fields?}}` y no exponer trazas internas. | Sistema | Alta | C | M01/M12 |
| RF-39 | Limitar a 5 intentos fallidos de login por correo + IP en 15 minutos y a 12 consultas por minuto por usuario en el asistente. | Sistema | Alta | C | M01/M10 |
| RF-40 | Registrar intentos de login, validaciones QR y acciones sensibles para análisis y respuesta ante incidentes. | Sistema | Alta | C | M01/M09/M11 |

---

## 4. Reglas de negocio

| ID | Regla | Verificación |
|---|---|---|
| RN-01 | El correo es único y el rol público solo puede ser `player` o `referee`. | Restricción de base y validación de API |
| RN-02 | La contraseña debe tener al menos 8 caracteres, una letra y un número. | `validation.py` y pruebas |
| RN-03 | El access token dura 30 minutos; el refresh, 7 días y se rota en cada uso. | Configuración y suite de auth |
| RN-04 | Un refresh usado o revocado no puede reutilizarse. | Suite de auth |
| RN-05 | Una cuenta desactivada no puede iniciar sesión. | Suite de administración |
| RN-06 | Un partido se inicia con al menos 2 confirmados y no se finaliza con eventos pendientes. | Suite de partidos |
| RN-07 | Solo el árbitro asignado o un administrador valida eventos; si no hay árbitro, el organizador puede hacerlo. | Router de partidos y matriz de permisos |
| RN-08 | Un jugador no puede estar en dos equipos del mismo partido. | Restricción única de base |
| RN-09 | Cada QR es de un solo uso, tiene expiración y se guarda solo como hash. | Servicio QR y pruebas |
| RN-10 | No se permite autoevaluación ni evaluar a quien no participó. | Suite de ratings |
| RN-11 | Un rating es único por partido, evaluador y evaluado; un segundo envío actualiza. | Restricción única y suite |
| RN-12 | Un torneo se bloquea al generar el fixture. | Servicio de torneos y pruebas |
| RN-13 | El líder no puede abandonar su clan; debe transferir el liderazgo o eliminarlo según corresponda. | Router de clanes |
| RN-14 | Un desafío aceptado crea un partido real y no puede duplicarse mientras esté pendiente. | Servicio de clanes y pruebas |
| RN-15 | El administrador no puede cambiar su propio rol ni desactivarse. | Router de admin y UI |
| RN-16 | Las estadísticas se calculan desde eventos validados, inscripciones y ratings; no se escriben directamente desde el cliente. | Vistas SQL y servicios |
| RN-17 | Los datos sensibles (contraseñas, tokens QR y refresh) nunca se guardan en claro. | Esquema y `security.py` |
| RN-18 | El asistente es de solo lectura: no crea, modifica ni elimina datos. | Router del asistente |

---

## 5. Requerimientos no funcionales

| ID | Categoría | Requerimiento y criterio verificable | Verificación | Estado |
|---|---|---|---|---|
| RNF-01 | Seguridad / autenticación | Contraseñas con bcrypt coste 12; JWT HS256 con `sub`, `role`, `iss`, `iat` y expiración; refresh opaco rotativo. | Revisión de código y suite de auth | C |
| RNF-02 | Seguridad / autorización | Todo endpoint valida rol, propiedad o estado; un jugador no accede a `/admin/*`. | Suite (403) y prueba manual | C |
| RNF-03 | Seguridad / inyección | Todas las consultas usan parámetros de SQLAlchemy/PyMySQL; no se concatenan datos de usuario. | Revisión de código y prueba de login con payload | C |
| RNF-04 | Validación | Validación en cliente y servidor con mensajes por campo y límites de longitud. | Pruebas funcionales y revisión | C |
| RNF-05 | Seguridad / abuso | 5 intentos fallidos por correo+IP en 15 minutos; 12 consultas/minuto por usuario en el asistente. | Revisión y pruebas de auth | C |
| RNF-06 | Seguridad / cabeceras | `server_tokens off`, CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`, también en assets y errores. | Evidencia HTTP 2026-12-13 | C |
| RNF-07 | Disponibilidad | `/api/health` informa estado, versión, entorno y base; systemd reinicia la API y nginx sirve la SPA. | `estado-despliegue-2026-12-13.txt` | C |
| RNF-08 | Rendimiento | Listados principales paginados de 20 en 20; respuestas JSON; bundle de producción generado sin errores. | Pruebas y build | C |
| RNF-09 | Usabilidad | Interfaz responsive con breakpoints 1180, 980, 800, 680 y 520 px; estados de carga, error y vacío. | Verificación manual | C |
| RNF-10 | Accesibilidad | Formularios con `label`, `hint`, `error` y `aria-invalid`; foco visible; navegación por teclado en controles principales. | Revisión de componentes y verificación manual | P |
| RNF-11 | Compatibilidad | Navegadores modernos de escritorio; Selenium validado con Chrome 158 y Edge. | Pruebas E2E | C |
| RNF-12 | Mantenibilidad | Separación en capas (rutas, servicios, acceso a datos), configuración por entorno y documentación técnica. | Revisión de estructura | C |
| RNF-13 | Auditabilidad | Acciones sensibles registradas en `audit_logs`; validaciones QR en `qr_validations`; intentos en `login_attempts`. | Esquema y consultas de admin | C |
| RNF-14 | Privacidad | Solo datos deportivos y de cuenta; no se piden datos sensibles; secretos en variables de entorno. | Revisión de modelo y configuración | C |
| RNF-15 | Portabilidad | Funciona con MySQL 8 y MariaDB 10.4+; configuración por `FUTGOOL_*`; despliegue en Ubuntu 24.04. | Guía de instalación y despliegue | C |
| RNF-16 | Respaldo | RDS con snapshots y procedimiento de restauración documentado; reimportación local de esquema y seed. | `deploy/README.md` | C |
| RNF-17 | Observabilidad | Logs de API, health check y auditoría; errores internos sin trazas al usuario. | Revisión y health | C |
| RNF-18 | Escalabilidad | La arquitectura actual es una sola EC2 + RDS Single-AZ; soporta demo y tráfico bajo, no alta disponibilidad. | Documento de arquitectura | P |
| RNF-19 | Seguridad / transporte | HTTPS con HSTS y renovación automática. El despliegue actual usa HTTP sobre IP; falta dominio y certificado. | Revisión de nginx | F |
| RNF-20 | Documentación | README, arquitectura, base de datos, API, instalación, pruebas, decisiones y guía de despliegue. | Revisión de `docs/` y `deploy/` | C |

---

## 6. Requerimientos de información

| Entidad | Datos mínimos | Retención / regla |
|---|---|---|
| Usuario | Nombre, correo, hash de contraseña, rol, estado, último acceso | Mientras la cuenta exista |
| Perfil | Posición, pie, fecha, altura, peso, ciudad, biografía, preferencias | Editable por el titular |
| Partido | Fecha, cancha, cupos, estado, organizador, árbitro, torneo | Histórico |
| Inscripción | Partido, usuario, estado, check-in | Histórico |
| Evento | Tipo, minuto, autor, asistente, estado de validación | Solo cuenta si está validado |
| Rating | Partido, evaluador, evaluado, puntaje, comentario | Único por combinación |
| QR | Hash, prefijo, expiración, uso, revocación | El token en claro no se almacena |
| Auditoría | Actor, acción, entidad, detalle, IP, fecha | Consultable por admin |

---

## 7. Supuestos y restricciones

- El cliente tiene conectividad a internet y usa un navegador moderno.
- La cámara del escáner QR requiere `localhost` o HTTPS; siempre existe la entrada manual del token.
- El asistente depende de un proveedor externo de IA; sin clave o sin red usa el resumen determinista.
- El despliegue de referencia es una sola instancia EC2 y RDS Single-AZ.
- No hay correo transaccional ni recuperación de contraseña.
- No hay subida de imágenes; los avatares usan iniciales y color.
- El proyecto es académico y no procesa pagos reales.

---

## 8. Fuera de alcance

- Pagos, facturación y suscripciones.
- Verificación de correo y recuperación de contraseña.
- Aplicación móvil nativa.
- Subida de imágenes, documentos o video.
- Integraciones con federaciones o sistemas de terceros.
- Notificaciones push o por correo.
- Alta disponibilidad multi-zona y soporte 24/7.
- Módulo de sanciones o suspensiones disciplinarias.

---

## 9. Criterios globales de aceptación

1. Los tres roles inician sesión y reciben un dashboard distinto.
2. Un jugador no puede acceder a funciones de administración ni validar eventos.
3. Un partido puede recorrerse de principio a fin: crear, inscribir, formar equipos, registrar eventos, validar, finalizar y evaluar.
4. Un QR se valida una sola vez y no puede reutilizarse.
5. Un torneo genera fixture y tabla sin edición manual de la tabla.
6. Un clan permite unirse, publicar y desafiar; el desafío aceptado crea un partido.
7. Las pruebas de integración pasan 108/108 y el build de producción termina sin errores.
8. Las cabeceras de seguridad están presentes en la SPA, los assets y los errores.
9. La documentación permite instalar y ejecutar el proyecto desde cero.
10. Las limitaciones conocidas están declaradas y no se ocultan.

---

## 10. Trazabilidad resumida

| Grupo | Requerimientos | Módulos | Evidencia principal |
|---|---|---|---|
| Cuenta y sesión | RF-01 a RF-05 | M01 | Suite de auth, 38 aserciones |
| Perfiles y jugadores | RF-06 a RF-09 | M02, M06 | Verificación manual y suite |
| Partidos | RF-10 a RF-15 | M03 | Suite de partido, 38 aserciones |
| Equipos | RF-16, RF-17 | M04 | Suite de balanceo |
| Eventos | RF-18 | M05 | Suite de validación arbitral |
| QR | RF-19 | M09 | Suite y prueba manual |
| Reputación | RF-20 | M06 | Suite de ratings y H2H |
| Torneos | RF-21 a RF-25 | M07 | Suite de torneo, 13 aserciones |
| Clanes | RF-26 a RF-29 | M08 | Suite de clanes, 7 aserciones |
| Asistente | RF-30, RF-31 | M10 | Verificación manual y fallback |
| Paneles y admin | RF-32 a RF-36 | M11, M12 | Suite de administración, 12 aserciones |
| Seguridad transversal | RF-37 a RF-40 | M01, M09, M11 | Suite y simulaciones 2026-12-13 |

El detalle completo está en `05-trazabilidad.md`.
