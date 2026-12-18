# Diseño de interfaces

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Alcance:** sistema visual, mapa de pantallas, estados, navegación por rol y criterios de usabilidad.  
**Capturas reales:** deben agregarse en `../08-desarrollo-modulos/capturas/`.

> Este documento describe la interfaz en texto. **No contiene imágenes ni mockups generados por IA.** Las capturas deben tomarse del sistema desplegado.

---

## 1. Principios de diseño

1. **Claridad operativa:** cada pantalla responde a una tarea concreta (inscribirse, validar, crear, consultar).
2. **Identidad por rol:** el color y la navegación cambian según jugador, árbitro o administrador.
3. **Datos reales:** no hay tarjetas con números inventados ni botones decorativos.
4. **Estado visible:** carga, error, vacío, éxito y deshabilitado están diseñados.
5. **Responsive:** la misma tarea se puede completar en escritorio y en móvil.
6. **Seguridad perceptible:** la UI oculta lo que no corresponde, pero el backend siempre vuelve a validar.

---

## 2. Sistema visual

### 2.1 Tema

| Elemento | Valor / criterio |
|---|---|
| Tema | Oscuro deportivo |
| Fondo base | `#070b08` (`--bg`) |
| Fondo suave | `#0a100c` (`--bg-soft`) |
| Texto principal | `#edf5ee` (`--text`) |
| Acento jugador | Lima `#B8FF3D` |
| Acento árbitro | Azul `#3D9BFF` |
| Acento admin | Violeta `#A77BFF` |
| Superficies | Tarjetas con borde sutil y contraste alto |
| Tipografía | Variables `--font` y `--mono` definidas en `styles/base.css` |
| Iconografía | SVGs propios y consistentes; sin dependencia de una librería pesada |

### 2.2 Componentes base

| Componente | Uso | Estados |
|---|---|---|
| `Button` / `LinkButton` | Acciones primarias, secundarias y destructivas | Normal, hover, focus, activo, deshabilitado, carga |
| `Input`, `Textarea`, `Select`, `Checkbox` | Formularios | Normal, foco, error, deshabilitado, ayuda |
| `SearchInput` | Búsqueda con limpieza | Normal, con texto, sin resultados |
| `Tabs` | Detalle de partido, torneo y admin | Activa, hover, foco |
| `Pagination` | Listados | Página actual, anterior/siguiente, resumen |
| `Modal` / `ConfirmDialog` | Configuración y acciones destructivas | Abierto, cerrado, foco atrapado |
| `Alert` | Errores y avisos | Info, éxito, advertencia, error |
| `Skeleton` / `Spinner` / `LoadingState` | Carga | Animación y texto accesible |
| `EmptyState` / `ErrorState` | Sin datos o fallo | Mensaje accionable |
| `Badge` / `RoleBadge` | Estado y rol | Variantes por color |
| `Stars` | Ratings | 1–5, interactivo y solo lectura |
| `StatTile` / `ProgressBar` | Métricas | Valor, etiqueta, tendencia |
| `Avatar` | Identidad sin imagen | Iniciales y color |

### 2.3 Componentes de dominio

`MatchCard`, `ScoreBoard`, `TeamPanel`, `EventTimeline`, `StandingsTable`, `FixtureList`, `BracketView`, `BalancePreview`, `QrPanel`, `RatingPanel`, `EventForm`, `PlayerCard`, `RatingChart`, `StatComparison`, `ClanCard`, `PostFeed`, `ChallengeList`.

---

## 3. Layout y navegación

### 3.1 Escritorio

- Sidebar fija a la izquierda con marca, navegación y tarjeta de identidad del rol.
- Contenido principal con ancho máximo y grids fluidos.
- Topbar contextual con título, acciones y cierre de sesión.
- En administración, pestañas en la URL (`?tab=overview|users|audit|qr`).

### 3.2 Móvil

- Sidebar convertida en drawer con overlay.
- Topbar móvil con menú y título.
- Barra de navegación inferior para accesos principales.
- Grids que se apilan y tablas con scroll horizontal controlado.
- Breakpoints: **1180, 980, 800, 680 y 520 px**.

### 3.3 Navegación por rol

| Sección | Jugador | Árbitro | Admin |
|---|---|---|---|
| Inicio / dashboard | Sí | Sí | Sí |
| Partidos | Sí | Sí | Sí |
| Partidos asignados | No | Sí | Sí |
| Jugadores / comparador | Sí | Sí | Sí |
| Torneos | Sí | Sí | Sí |
| Clanes | Sí | Sí | Sí |
| Validar QR | Sí (según partido) | Sí | Sí |
| Mi perfil | Sí | Sí | Sí |
| Administración | No (403) | No (403) | Sí |

---

## 4. Mapa de pantallas

| N.º | Ruta | Pantalla | Objetivo | Acciones principales |
|---|---|---|---|---|
| 1 | `/` | Landing | Presentar el producto y estadísticas públicas | Login, registro, ver demo |
| 2 | `/login` | Login | Iniciar sesión | Credenciales, mostrar/ocultar contraseña |
| 3 | `/register` | Registro | Crear cuenta de jugador o árbitro | Elegir rol, posición, fecha |
| 4 | `/app` | Dashboard | Resumen por rol | Accesos rápidos, cola o KPIs |
| 5 | `/app/matches` | Partidos | Buscar y filtrar | Filtros, crear, paginar |
| 6 | `/app/matches/new` | Crear partido | Formulario de alta | Guardar, asignar árbitro |
| 7 | `/app/matches/:id` | Detalle de partido | Centro operativo | Inscripción, asistencia, equipos, eventos, QR, ratings |
| 8 | `/app/matches/:id/edit` | Editar partido | Modificar datos | Guardar, cancelar |
| 9 | `/app/players` | Jugadores | Directorio deportivo | Buscar, filtrar, paginar, comparar |
| 10 | `/app/players/:id` | Ficha de jugador | Perfil y estadísticas | Ver historial, evolución, comparar |
| 11 | `/app/compare` | Comparador | H2H | Elegir jugadores, ver métricas |
| 12 | `/app/tournaments` | Torneos | Listado y creación | Crear, filtrar, paginar |
| 13 | `/app/tournaments/:id` | Detalle de torneo | Gestión completa | Equipos, fixture, tabla, reglas |
| 14 | `/app/clans` | Clanes | Directorio | Crear, buscar, unirse |
| 15 | `/app/clans/:id` | Detalle de clan | Comunidad | Unirse, publicar, gestionar, desafiar |
| 16 | `/app/qr` | Validar QR | Asistencia | Cámara o token manual |
| 17 | `/app/profile` | Mi perfil | Datos y seguridad | Editar ficha, cambiar contraseña |
| 18 | `/app/admin` | Administración | Gobierno | Usuarios, roles, auditoría, QR |
| 19 | `*` | 404 | Ruta inexistente | Volver al inicio |

---

## 5. Diseño de pantallas clave

### 5.1 Landing

- Hero con nombre, propuesta de valor y llamada a la acción.
- Estadísticas públicas reales: jugadores, partidos, goles, clanes y torneos.
- Secciones de beneficios: partidos, reputación, torneos, clanes, QR y administración.
- Navegación a login y registro.
- En móvil, el hero se apila y las tarjetas pasan a una columna.

### 5.2 Login y registro

- Formulario centrado, fondo oscuro y marca.
- Validación por campo y mensaje de error general.
- Registro con selección de rol `player` o `referee`; el rol admin no es visible.
- Enlace a login y viceversa; `GuestRoute` impide volver si ya hay sesión.

### 5.3 Dashboard

| Rol | Bloques |
|---|---|
| Jugador | Estadísticas propias, próximos partidos, recomendaciones, clanes y evaluaciones pendientes |
| Árbitro | Partidos asignados, cola de eventos pendientes, próximos encuentros y feed QR |
| Admin | KPIs globales, cola operativa, reparto por rol, auditoría reciente y feed QR |

Cada bloque tiene estado de carga, vacío y error. No se muestran acciones que el backend no permita.

### 5.4 Partidos

- Barra de filtros: estado, fecha desde/hasta, hora desde/hasta, cancha, torneo y texto.
- Presets **Hoy**, **Mañana** y **Fin de semana**.
- Tarjetas con fecha, cancha, cupos, marcador y estado.
- Paginación de 20 y resumen «Mostrando X–Y de N».
- Vista `?scope=referee` para árbitros y admin.

### 5.5 Detalle de partido

| Pestaña | Contenido | Acciones |
|---|---|---|
| Resumen | Marcador, información, cupos, mejores evaluados | — |
| Jugadores | Confirmados, lista de espera, asistencia | Inscribirse, desinscribirse, marcar asistencia |
| Equipos | Plantillas y balanceo | Previsualizar, aplicar, editar manual |
| Eventos | Timeline | Crear, validar, rechazar, eliminar |
| Asistencia QR | QR por equipo e historial | Generar, reemitir, revocar, validar |
| Evaluaciones | Estrellas y comentarios | Calificar compañeros |

### 5.6 Torneos

- Cabecera con formato, cupo, fechas, reglas y puntos.
- Pestañas **Equipos**, **Fixture** y **Tabla**.
- Formulario de equipo con capitán y plantilla.
- Al generar el fixture, la administración se bloquea y se explica el motivo.

### 5.7 Clanes

- Cabecera con tag, líder, descripción, miembros y nivel promedio.
- Muro con publicaciones y permisos.
- Plantilla con roles y solicitudes pendientes.
- Desafíos con estado y acciones según liderazgo.

### 5.8 Validación QR

- Escáner bajo demanda con `html5-qrcode`; no activa la cámara automáticamente.
- Entrada manual del token como alternativa.
- Resultado con partido, equipo, validador y jugadores presentes.
- Mensajes específicos: inválido, usado, expirado, revocado, prohibido o partido cerrado.

### 5.9 Administración

- Pestañas: Resumen, Usuarios, Auditoría y Validaciones QR.
- Tabla de usuarios con búsqueda, rol, estado y última actividad.
- Acciones de rol y activación con confirmación.
- El propio admin no puede cambiarse el rol ni desactivarse.
- La pestaña activa se conserva en la URL.

### 5.10 Mi perfil

- Formulario en dos columnas en escritorio y una en móvil.
- Validación por campo; errores junto al campo.
- Estadísticas y rating actual.
- Cambio de contraseña con verificación de la actual.
- El correo no se edita desde el perfil.

---

## 6. Estados de interfaz

| Estado | Comportamiento |
|---|---|
| Carga | Skeleton o spinner con texto accesible; no se muestra contenido obsoleto |
| Error | Mensaje claro, código si aplica y acción de reintentar |
| Vacío | Explica por qué no hay datos y cuál es el siguiente paso |
| Éxito | Toast o mensaje en línea; el dato se actualiza sin recargar toda la página |
| Deshabilitado | El botón se deshabilita mientras la petición está en curso |
| Sin permiso | 403 localizado o redirección; no se muestra un menú vacío |
| Sesión expirada | Intento de refresh; si falla, limpieza y redirección a login |

---

## 7. Accesibilidad y usabilidad

- Formularios con `label`, `hint`, `error` y `aria-invalid`.
- Foco visible en botones, enlaces, campos y pestañas.
- Contraste alto sobre fondo oscuro.
- Navegación por teclado en controles principales.
- Textos alternativos en iconos con significado.
- No se depende solo del color para indicar estado; se agrega texto o icono.
- Los mensajes de error indican qué corregir, no solo que algo falló.
- Las acciones destructivas usan confirmación.
- Las tablas tienen contenedor con scroll horizontal controlado.

---

## 8. Responsive

| Breakpoint | Cambio principal |
|---|---|
| > 1180 px | Sidebar fija, grids de 3–4 columnas |
| ≤ 1180 px | Se reduce el ancho del contenido y algunas columnas |
| ≤ 980 px | Grids de 2 columnas; sidebar más compacta |
| ≤ 800 px | Sidebar a drawer, topbar móvil, navegación inferior |
| ≤ 680 px | Formularios a una columna, tarjetas apiladas |
| ≤ 520 px | Tipografía y espaciados compactos; acciones a ancho completo |

Verificación documentada: sin overflow horizontal en las pantallas revisadas a ancho de escritorio y en el breakpoint de 800 px.

---

## 9. Capturas requeridas

La lista exacta, con rol, ruta, acción y nombre de archivo, está en `../08-desarrollo-modulos/capturas/README.md`.

Reglas para las capturas:

- Tomarlas del entorno desplegado, no de un mockup.
- Incluir la URL visible o un pie con fecha, rol y ruta.
- Usar 1440×900 o 1920×1080 en escritorio.
- Tomar al menos una captura móvil a 390×844.
- No mostrar datos personales reales ni secretos.
- Guardar como PNG con nombre descriptivo.
- No usar imágenes generadas por IA.

---

## 10. Criterios de aceptación de interfaz

1. Las 18 pantallas renderizan sin errores de consola.
2. La navegación cambia según el rol.
3. Un jugador que entra a `/app/admin` ve un 403 localizado.
4. Los formularios muestran errores por campo.
5. Los listados tienen paginación y resumen.
6. Las acciones destructivas piden confirmación.
7. La interfaz es usable a 800 px y en móvil.
8. No hay botones que no llamen a una acción real.
9. Los estados de carga, error y vacío existen.
10. Las capturas coinciden con el sistema desplegado.
