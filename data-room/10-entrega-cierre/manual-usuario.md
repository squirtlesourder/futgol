# Manual de usuario

**Producto:** Futgool Player App  
**Empresa:** CHIEKURO Software Engineering  
**Versión:** 1.0  
**Entorno de demostración:** http://13.59.94.133  
**Última actualización:** 2026-12-13

> Este manual describe el uso real del sistema desplegado. Las capturas deben agregarse desde `../08-desarrollo-modulos/capturas/` cuando estén tomadas. Las credenciales son demo y deben cambiarse antes de un uso real.

---

## 1. Qué es Futgool

Futgool es una aplicación web para organizar partidos de fútbol amateur, formar equipos, registrar resultados, evaluar jugadores, competir en torneos y coordinar clanes. Tiene tres roles:

| Rol | Para quién | Qué puede hacer |
|---|---|---|
| Jugador | Personas que juegan | Inscribirse, ver estadísticas, evaluar, unirse a clanes, consultar torneos |
| Árbitro | Quien arbitra | Ver partidos asignados, iniciar/finalizar, registrar y validar eventos, validar QR |
| Administrador | Quien gobierna la plataforma | Gestionar usuarios, roles, auditoría, QR y visión global |

---

## 2. Acceso

### 2.1 Crear una cuenta

1. Abrir `http://13.59.94.133`.
2. Pulsar **Crear cuenta**.
3. Elegir rol **Jugador** o **Árbitro**. El rol administrador no se puede elegir desde el registro.
4. Completar nombre, correo, contraseña y, si es jugador, posición y fecha de nacimiento.
5. Aceptar y esperar la confirmación. La sesión se inicia automáticamente.

**Reglas de contraseña:** mínimo 8 caracteres, con al menos una letra y un número.

### 2.2 Iniciar sesión

1. Abrir `http://13.59.94.133/login`.
2. Ingresar correo y contraseña.
3. Pulsar **Entrar**.

Si la cuenta está desactivada, el sistema muestra un mensaje específico. Si se falla cinco veces en quince minutos, el acceso se bloquea temporalmente.

### 2.3 Cuentas demo

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@futgool.cl` | `Admin123!` |
| Árbitro | `arbitro@futgool.cl` | `Arbitro123!` |
| Jugador | `jugador@futgool.cl` | `Jugador123!` |

### 2.4 Cerrar sesión

Usar el botón de salida en la barra superior o en el menú lateral. El sistema revoca la sesión y vuelve a la pantalla de inicio de sesión.

---

## 3. Navegación general

- **Escritorio:** menú lateral fijo a la izquierda, barra superior con título y acciones.
- **Móvil:** botón de menú que abre un panel lateral; además hay navegación inferior.
- El color de identidad cambia según el rol: lima para jugador, azul para árbitro, violeta para administrador.
- Las opciones que el rol no permite no se muestran; si se intenta entrar por URL, aparece un mensaje de acceso denegado.

---

## 4. Uso como jugador

### 4.1 Dashboard

Al entrar en **Inicio** se muestra:

- estadísticas propias: partidos, goles, asistencias, tarjetas y rating;
- próximos partidos;
- recomendaciones de partidos;
- clanes y evaluaciones pendientes.

### 4.2 Buscar y filtrar partidos

1. Ir a **Partidos**.
2. Usar los filtros de estado, fecha, hora, cancha, torneo o texto.
3. Usar los atajos **Hoy**, **Mañana** o **Fin de semana**.
4. Cambiar de página con los controles inferiores.

Cada tarjeta muestra fecha, cancha, cupos, marcador y estado.

### 4.3 Inscribirse a un partido

1. Abrir el partido.
2. Ir a la pestaña **Jugadores**.
3. Pulsar **Inscribirme**.

Si hay cupo, la inscripción queda **confirmada**. Si el partido está lleno, queda en **lista de espera**. Si ya estaba inscrito, el sistema no duplica la inscripción.

Para darse de baja, usar **Desinscribirme** en la misma pestaña.

### 4.4 Marcar asistencia

En la pestaña **Jugadores**, usar el control de asistencia del partido. La acción es idempotente: repetirla no genera duplicados.

### 4.5 Ver equipos y eventos

- **Equipos:** muestra las plantillas formadas y el balanceo.
- **Eventos:** muestra goles y tarjetas. Un evento pendiente no afecta el marcador hasta que el árbitro lo valida.

### 4.6 Evaluar compañeros

1. Abrir un partido finalizado.
2. Ir a **Evaluaciones**.
3. Elegir de 1 a 5 estrellas y, opcionalmente, un comentario.
4. Enviar.

Solo se puede evaluar a participantes del partido, no a uno mismo, y una sola vez por partido y evaluado. Si se vuelve a enviar, se actualiza la evaluación.

### 4.7 Consultar jugadores y comparar

1. Ir a **Jugadores**.
2. Buscar por nombre, posición, ciudad, nivel o disponibilidad.
3. Abrir una ficha para ver estadísticas e historial.
4. Usar **Comparar** para enfrentar dos jugadores y ver su historial cara a cara.

### 4.8 Torneos

1. Ir a **Torneos**.
2. Abrir un torneo para ver **Equipos**, **Fixture** y **Tabla**.
3. La tabla usa los puntos definidos por el organizador (victoria y empate).

### 4.9 Clanes

1. Ir a **Clanes**.
2. Abrir un clan para ver su muro, miembros y desafíos.
3. Si el clan es abierto, **Unirse**; si es cerrado, enviar solicitud.
4. Si se es líder u oficial, se pueden aceptar miembros, cambiar roles y desafiar a otro clan.

### 4.10 Validar un QR

1. Ir a **Validar QR**.
2. Activar la cámara o pegar el token manualmente.
3. Enviar.

La cámara solo funciona en `localhost` o HTTPS; si no está disponible, usar la entrada manual. El resultado indica el partido, el equipo y los jugadores presentes. Un código usado, vencido o revocado muestra un mensaje específico.

### 4.11 Editar el perfil

1. Ir a **Mi perfil**.
2. Editar posición, pie, altura, peso, ciudad, biografía, apodo, nivel, disponibilidad, dorsal y preferencia de equipo.
3. Guardar.

El correo no se edita desde el perfil. Para cambiar la contraseña se debe ingresar la actual.

---

## 5. Uso como árbitro

### 5.1 Dashboard arbitral

Muestra los partidos asignados, la cola de eventos pendientes y los próximos encuentros.

### 5.2 Ver partidos asignados

1. Ir a **Partidos**.
2. Activar la vista de árbitro (`?scope=referee`) o usar el acceso directo del dashboard.

### 5.3 Iniciar un partido

Abrir el partido y pulsar **Iniciar**. Se requiere que el gestor esté autorizado y que existan jugadores confirmados suficientes.

### 5.4 Registrar un evento

1. Abrir el partido en curso.
2. Ir a **Eventos**.
3. Elegir jugador, tipo (gol, tarjeta amarilla, tarjeta roja, autogol), minuto y, si aplica, asistente.
4. Guardar.

El evento queda **pendiente** hasta que se valide.

### 5.5 Validar o rechazar eventos

En la pestaña **Eventos**, usar **Validar** o **Rechazar** en cada evento pendiente. Solo el árbitro asignado o un administrador puede hacerlo.

### 5.6 Finalizar un partido

Pulsar **Finalizar**. Si quedan eventos pendientes, el sistema bloquea la acción e indica cuántos faltan. Cuando todos están resueltos, el partido pasa a **finalizado** y las estadísticas se recalculan.

### 5.7 Asistencia por QR

Generar el QR desde el detalle del partido o validarlo desde **Validar QR**. Cada código es de un solo uso y tiene vencimiento.

---

## 6. Uso como administrador

### 6.1 Dashboard global

Muestra KPIs de jugadores, partidos, goles, clanes y torneos, además de la cola operativa, el reparto por rol, la auditoría reciente y las validaciones QR.

### 6.2 Gestionar usuarios

1. Ir a **Administración**.
2. Pestaña **Usuarios**.
3. Buscar por nombre o correo.
4. Cambiar rol o activar/desactivar una cuenta.

El administrador no puede cambiarse su propio rol ni desactivarse, para evitar dejar el sistema sin gobierno.

### 6.3 Consultar auditoría

Pestaña **Auditoría**. Muestra las acciones sensibles con actor, entidad, detalle y fecha.

### 6.4 Consultar validaciones QR

Pestaña **QR**. Muestra el historial de intentos y su resultado.

### 6.5 Supervisar partidos y torneos

El administrador puede abrir cualquier partido o torneo y realizar las mismas acciones que el organizador o el árbitro, incluida la validación de eventos.

---

## 7. Asistente Chieku

- Abrir la burbuja del asistente en la esquina inferior.
- Escribir una consulta en lenguaje natural, por ejemplo «¿qué partidos hay mañana?» o «busco delanteros en Santiago».
- La respuesta incluye enlaces directos.
- El asistente es de solo lectura: no crea, modifica ni elimina datos.
- Si el proveedor de IA no está disponible, responde con un resumen local.
- Hay un límite de consultas por minuto por usuario.

---

## 8. Mensajes y estados frecuentes

| Mensaje | Significado | Qué hacer |
|---|---|---|
| `401 AUTH_REQUIRED` | No hay sesión | Iniciar sesión |
| `401 TOKEN_EXPIRED` | La sesión venció | El sistema renueva solo; si falla, volver a entrar |
| `401 INVALID_CREDENTIALS` | Correo o contraseña incorrectos | Revisar los datos |
| `403 ACCOUNT_INACTIVE` | La cuenta está desactivada | Contactar al administrador |
| `403 FORBIDDEN` | El rol no permite la acción | Usar la cuenta correcta |
| `409 PENDING_EVENTS` | Hay eventos sin validar | Validarlos antes de finalizar |
| `409 QR_ALREADY_USED` | El código ya se usó | Pedir un código nuevo |
| `409 MATCH_FINISHED` | El partido ya terminó | No se puede modificar |
| `422 VALIDATION_ERROR` | Datos inválidos | Revisar los campos marcados |
| `429 TOO_MANY_ATTEMPTS` | Demasiados intentos | Esperar quince minutos |
| `503 DATABASE_UNAVAILABLE` | La base no responde | Avisar al administrador |
| «No se pudo conectar con el servidor» | La API no está disponible | Reintentar o avisar |

---

## 9. Recomendaciones de uso

1. Usar Chrome o Edge actualizados.
2. No compartir la contraseña ni el token QR.
3. Tomar el QR solo en el momento de la validación.
4. Revisar el partido antes de finalizarlo.
5. Si se usa un proyector, aumentar el zoom del navegador en lugar de cambiar la resolución.
6. En móvil, usar la navegación inferior para las tareas principales.

---

## 10. Preguntas frecuentes

**¿Puedo cambiar mi correo?**  
No desde el perfil. Un administrador debe gestionarlo.

**¿Por qué no veo Administración?**  
Porque el rol no lo permite. Es una restricción del backend, no solo un botón oculto.

**¿Por qué no puedo finalizar el partido?**  
Quedan eventos pendientes. Validarlos o rechazarlos primero.

**¿Por qué la cámara no abre?**  
Porque el sitio usa HTTP sobre una IP. Usar la entrada manual del token o acceder por `localhost`.

**¿Se puede repetir una evaluación?**  
Sí, se actualiza, pero no se crea un duplicado.

**¿Qué pasa si el partido está lleno?**  
La inscripción queda en lista de espera.

**¿Dónde veo mi historial?**  
En **Mi perfil** y en la ficha de jugador, con estadísticas y evolución del rating.

---

## 11. Soporte

| Canal | Estado |
|---|---|
| Correo de soporte | `[COMPLETAR]` |
| Responsable de soporte | `[COMPLETAR]` |
| Horario de atención | `[COMPLETAR]` |

> Completar estos datos antes de entregar el manual al cliente.
