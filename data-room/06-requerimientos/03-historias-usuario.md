# Historias de usuario

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Convención:** `Como <actor>, quiero <acción>, para <beneficio>`.  
**Criterios de aceptación:** formato Gherkin (Dado / Cuando / Entonces).  
**Estado:** `C` = cumplida y verificada; `P` = parcial.

---

## HU-01 — Registro de jugador

**Prioridad:** Alta · **RF:** RF-01 · **Estado:** C

Como visitante, quiero crear una cuenta de jugador con mis datos deportivos básicos, para poder inscribirme en partidos y construir mi historial.

**Criterios de aceptación**

- Dado un visitante en `/register`, cuando completa nombre, correo válido, contraseña de al menos 8 caracteres con letra y número, rol, posición y fecha, entonces la cuenta se crea y recibe una sesión válida.
- Dado un correo ya registrado, cuando intenta registrarse, entonces recibe un error de validación y no se duplica la cuenta.
- Dado un intento de registro con rol `admin`, cuando envía el formulario, entonces el backend no permite crear administradores desde el alta pública.

---

## HU-02 — Inicio de sesión

**Prioridad:** Alta · **RF:** RF-02 · **Estado:** C

Como usuario registrado, quiero iniciar sesión con mi correo y contraseña, para acceder a las funciones de mi rol.

**Criterios de aceptación**

- Dado un usuario activo con credenciales correctas, cuando inicia sesión, entonces recibe access token, refresh token, perfil, estadísticas y capacidades.
- Dado un usuario con contraseña incorrecta, cuando intenta entrar, entonces recibe `401 INVALID_CREDENTIALS` sin revelar si el correo existe.
- Dada una cuenta desactivada, cuando intenta entrar, entonces recibe `403 ACCOUNT_INACTIVE`.
- Dados 5 intentos fallidos del mismo correo e IP en 15 minutos, cuando intenta de nuevo, entonces recibe `429 TOO_MANY_ATTEMPTS`.

---

## HU-03 — Sesión persistente y renovación

**Prioridad:** Alta · **RF:** RF-03, RF-04 · **Estado:** C

Como usuario, quiero que mi sesión se renueve sin volver a escribir la contraseña, para no perder mi trabajo cuando el access token expira.

**Criterios de aceptación**

- Dado un access token vencido y un refresh válido, cuando el cliente llama a `/auth/refresh`, entonces recibe un access nuevo y un refresh rotado.
- Dado un refresh ya usado o revocado, cuando intenta reutilizarlo, entonces recibe `401 REFRESH_REVOKED` o `REFRESH_INVALID`.
- Dado un cierre de sesión, cuando se envía el refresh, entonces se revocan los refresh de la cuenta.
- Dado un refresh inválido, cuando la aplicación no puede renovar, entonces limpia la sesión y redirige a `/login`.

---

## HU-04 — Perfil deportivo

**Prioridad:** Alta · **RF:** RF-06 · **Estado:** C

Como jugador, quiero completar mi ficha deportiva, para que otros jugadores y organizadores conozcan mi posición, nivel y disponibilidad.

**Criterios de aceptación**

- Dado un usuario autenticado en `/app/profile`, cuando guarda posición, pie, altura, peso, ciudad, biografía y preferencias, entonces los datos persisten y se muestran al recargar.
- Dado un valor fuera de rango (altura 90 cm, dorsal 120), cuando guarda, entonces recibe un error por campo y no se actualiza.
- Dado que activa «busco equipo o clan», cuando otro usuario filtra el directorio, entonces puede encontrar su ficha.

---

## HU-05 — Directorio de jugadores con paginación

**Prioridad:** Alta · **RF:** RF-07 · **Estado:** C

Como usuario, quiero buscar jugadores y navegar por páginas, para encontrar personas por posición o ciudad sin cargar listas infinitas.

**Criterios de aceptación**

- Dado un directorio con 36 jugadores, cuando abre `/app/players`, entonces ve 20 tarjetas y el resumen «Mostrando 1–20 de 36».
- Dado que avanza a la página 2, cuando la carga termina, entonces ve 16 tarjetas y «Mostrando 21–36 de 36».
- Dado un filtro de posición o texto, cuando lo aplica, entonces la lista y el resumen se actualizan.
- Dado que hace scroll, cuando los filtros son sticky, entonces permanecen visibles.

---

## HU-06 — Comparación cara a cara

**Prioridad:** Media · **RF:** RF-09 · **Estado:** C

Como jugador, quiero comparar mi rendimiento con otro jugador, para conocer nuestras diferencias y enfrentamientos previos.

**Criterios de aceptación**

- Dado dos jugadores seleccionados, cuando abre `/app/compare`, entonces ve métricas lado a lado y el historial H2H.
- Dado que no hay enfrentamientos, cuando consulta, entonces se muestra un estado vacío explícito, no datos inventados.

---

## HU-07 — Crear un partido

**Prioridad:** Alta · **RF:** RF-11 · **Estado:** C

Como organizador, quiero crear un partido con fecha, cancha y cupos, para abrir la convocatoria a la comunidad.

**Criterios de aceptación**

- Dado un usuario autenticado en `/app/matches/new`, cuando completa título, fecha futura, cancha, capacidad y jugadores por equipo, entonces el partido se crea en estado `scheduled`.
- Dado un formulario con fecha inválida o capacidad fuera de rango, cuando envía, entonces ve errores por campo y no se crea nada.
- Dado un partido creado, cuando el organizador abre el detalle, entonces aparece como organizador y queda abierto a inscripciones.
- Dado que asigna un árbitro, cuando guarda, entonces solo puede elegir usuarios activos con rol `referee` o `admin`.

---

## HU-08 — Inscripción y lista de espera

**Prioridad:** Alta · **RF:** RF-13 · **Estado:** C

Como jugador, quiero inscribirme en un partido y, si está lleno, quedar en lista de espera, para no perder mi lugar.

**Criterios de aceptación**

- Dado un partido con cupo disponible, cuando el jugador se inscribe, entonces queda `confirmed`.
- Dado un partido lleno, cuando se inscribe, entonces queda en `waitlist` y la UI lo informa.
- Dado que se inscribe dos veces, cuando repite la acción, entonces la operación es idempotente y no duplica la inscripción.
- Dado que se desinscribe, cuando confirma, entonces su inscripción pasa a `cancelled` y se libera el cupo.

---

## HU-09 — Asistencia por QR

**Prioridad:** Alta · **RF:** RF-19 · **Estado:** C

Como árbitro u organizador, quiero validar la asistencia con un QR por equipo, para evitar suplantaciones y registros manuales.

**Criterios de aceptación**

- Dado un partido y un equipo, cuando el gestor genera el QR, entonces recibe el token una sola vez y el sistema guarda solo su hash.
- Dado un token válido y vigente, cuando el árbitro lo valida, entonces se marca la asistencia y el código queda usado.
- Dado el mismo token, cuando se intenta validar de nuevo, entonces recibe `QR_ALREADY_USED`.
- Dado un token expirado, revocado o de otro partido, cuando se valida, entonces recibe el error específico y queda registro en `qr_validations`.

---

## HU-10 — Equipos balanceados

**Prioridad:** Media · **RF:** RF-16, RF-17 · **Estado:** C

Como organizador, quiero generar equipos equilibrados, para evitar partidos desnivelados y discusiones.

**Criterios de aceptación**

- Dado un partido con suficientes confirmados, cuando previsualiza el balanceo, entonces ve equipos, promedios, diferencia y explicación del método.
- Dado que aplica el balanceo, cuando confirma, entonces todos los confirmados quedan asignados una sola vez.
- Dado que prefiere equipos manuales, cuando guarda la formación, entonces puede definir slot, nombre, color, capitán y plantilla.
- Dado un jugador ya asignado, cuando intenta ponerlo en otro equipo del mismo partido, entonces el sistema lo impide.

---

## HU-11 — Eventos y validación arbitral

**Prioridad:** Alta · **RF:** RF-18 · **Estado:** C

Como árbitro, quiero revisar y validar los goles y tarjetas, para que el resultado y las estadísticas sean confiables.

**Criterios de aceptación**

- Dado un partido en curso, cuando el gestor registra un gol, entonces queda `pending`.
- Dado un evento pendiente, cuando el árbitro asignado lo valida, entonces pasa a `validated` y cuenta para el marcador y las estadísticas.
- Dado un evento pendiente, cuando el árbitro lo rechaza, entonces no cuenta.
- Dado un partido con eventos pendientes, cuando el gestor intenta finalizarlo, entonces recibe `409 PENDING_EVENTS`.
- Dado un jugador sin permiso, cuando intenta validar, entonces recibe `403 FORBIDDEN`.

---

## HU-12 — Evaluar compañeros

**Prioridad:** Alta · **RF:** RF-20 · **Estado:** C

Como jugador, quiero evaluar a mis compañeros después de un partido, para construir una reputación deportiva basada en experiencias reales.

**Criterios de aceptación**

- Dado un partido finalizado y un participante confirmado, cuando evalúa a un compañero con 1–5 estrellas, entonces el rating se guarda.
- Dado el mismo partido, evaluador y evaluado, cuando envía otra evaluación, entonces se actualiza la existente.
- Dado que intenta evaluarse a sí mismo o a un no participante, cuando envía, entonces recibe un error.
- Dado un jugador con evaluaciones, cuando abre su ficha, entonces ve promedio, cantidad y evolución.

---

## HU-13 — Torneo con fixture y tabla

**Prioridad:** Media · **RF:** RF-21 a RF-25 · **Estado:** C

Como organizador de torneo, quiero inscribir equipos, generar el fixture y consultar la tabla, para operar la competencia sin planillas externas.

**Criterios de aceptación**

- Dado un torneo en borrador, cuando el creador agrega equipos con capitán y plantilla, entonces quedan inscritos.
- Dado un torneo con equipos suficientes, cuando genera el fixture, entonces se crean los partidos y el torneo pasa a `in_progress`.
- Dado un torneo con fixture generado, cuando intenta agregar un equipo, entonces recibe `409 TOURNAMENT_LOCKED`.
- Dado un partido de torneo finalizado, cuando se consulta la tabla, entonces los puntos se calculan con `points_win` y `points_draw`.

---

## HU-14 — Clan, miembros y muro

**Prioridad:** Media · **RF:** RF-26 a RF-28 · **Estado:** C

Como jugador, quiero crear o unirme a un clan y publicar en su muro, para coordinar a mi comunidad.

**Criterios de aceptación**

- Dado un usuario autenticado, cuando crea un clan con nombre y tag únicos, entonces queda como líder.
- Dado un clan abierto, cuando otro usuario se une, entonces queda activo; si es por solicitud, queda pendiente.
- Dado un miembro activo, cuando publica, entonces la publicación aparece en el muro.
- Dado un usuario que no pertenece al clan, cuando intenta publicar, entonces recibe `403 FORBIDDEN`.
- Dado el líder, cuando cambia el rol de un miembro o lo expulsa, entonces el cambio se refleja en la plantilla.

---

## HU-15 — Desafío entre clanes

**Prioridad:** Media · **RF:** RF-29 · **Estado:** C

Como líder de clan, quiero desafiar a otro clan, para organizar un partido competitivo.

**Criterios de aceptación**

- Dado un líder u oficial, cuando crea un desafío, entonces queda pendiente y el clan rival puede responder.
- Dado el líder del clan rival, cuando acepta, entonces se crea un partido real y el desafío queda aceptado.
- Dado un desafío pendiente entre los mismos clanes, cuando intenta crear otro, entonces recibe `409 CHALLENGE_PENDING`.
- Dado un miembro sin rol de liderazgo, cuando intenta crear un desafío, entonces recibe `403 FORBIDDEN`.

---

## HU-16 — Dashboard por rol

**Prioridad:** Alta · **RF:** RF-32 · **Estado:** C

Como usuario, quiero ver un panel adaptado a mi rol, para acceder rápido a lo que me corresponde.

**Criterios de aceptación**

- Dado un jugador, cuando entra a `/app`, entonces ve sus estadísticas, próximos partidos y recomendaciones.
- Dado un árbitro, cuando entra, entonces ve sus partidos asignados y la cola de eventos pendientes.
- Dado un administrador, cuando entra, entonces ve KPIs globales, reparto por rol, auditoría y QR.
- Dado un usuario, cuando navega, entonces el menú solo muestra las secciones permitidas.

---

## HU-17 — Administración de usuarios y auditoría

**Prioridad:** Alta · **RF:** RF-33 a RF-35 · **Estado:** C

Como administrador, quiero gestionar usuarios y revisar la auditoría, para mantener el orden y responder ante incidentes.

**Criterios de aceptación**

- Dado un administrador en `/app/admin?tab=users`, cuando busca un usuario, entonces puede cambiar su rol o activarlo/desactivarlo.
- Dado el propio administrador, cuando intenta cambiarse el rol o desactivarse, entonces la UI lo bloquea y el backend lo rechaza.
- Dado un jugador o árbitro, cuando llama a `/api/admin/users`, entonces recibe `403 FORBIDDEN`.
- Dado un administrador en `?tab=audit`, cuando consulta, entonces ve actor, acción, entidad y fecha.
- Dado un administrador en `?tab=qr`, cuando consulta, entonces ve las validaciones QR recientes.

---

## HU-18 — Asistente en lenguaje natural

**Prioridad:** Baja · **RF:** RF-30, RF-31 · **Estado:** C

Como usuario, quiero preguntar por partidos o jugadores en lenguaje natural, para encontrar información sin navegar por filtros.

**Criterios de aceptación**

- Dado un usuario autenticado, cuando pregunta «¿qué partidos hay mañana?», entonces recibe una respuesta breve y enlaces a los partidos.
- Dado que el proveedor de IA no responde, cuando consulta, entonces recibe un resumen determinista desde MySQL.
- Dado un usuario que supera 12 consultas por minuto, cuando insiste, entonces recibe un límite y no se satura el servicio.
- Dado que el asistente responde, entonces no crea, modifica ni elimina datos.

---

## HU-19 — Control de acceso efectivo en el backend

**Prioridad:** Alta · **RF:** RF-37 · **Estado:** C

Como responsable de seguridad, quiero que el backend rechace accesos indebidos aunque la interfaz los oculte, para proteger la información.

**Criterios de aceptación**

- Dado un jugador autenticado, cuando llama a `/api/admin/users`, entonces recibe `403 FORBIDDEN`.
- Dado un request sin token, cuando llama a `/api/auth/me`, entonces recibe `401 AUTH_REQUIRED`.
- Dado un token manipulado, cuando llama a `/api/auth/me`, entonces recibe `401 TOKEN_INVALID`.
- Dado un jugador, cuando intenta validar un evento o un QR, entonces recibe `403 FORBIDDEN`.

---

## HU-20 — Landing pública

**Prioridad:** Media · **RF:** RF-36 · **Estado:** C

Como visitante, quiero conocer la propuesta de Futgool y ver estadísticas de la comunidad, para decidir si me registro.

**Criterios de aceptación**

- Dado un visitante en `/`, cuando carga la página, entonces ve identidad, beneficios y estadísticas públicas reales.
- Dado que pulsa «Iniciar sesión» o «Crear cuenta», entonces llega al formulario correspondiente.
- Dado que ya tiene sesión, cuando visita la landing, entonces puede volver a su panel.

---

## Definition of Done

Una historia se considera terminada cuando:

1. El comportamiento está implementado en frontend y backend.
2. Los permisos se validan en el backend.
3. Existe al menos una prueba automatizada o una verificación manual registrada.
4. Los errores se muestran al usuario y no exponen trazas internas.
5. La documentación del módulo está actualizada.
6. El código compila y el build de producción termina sin errores.
7. No se agregaron datos ficticios ni botones decorativos.
