# Capturas de pantalla — lista de evidencia

**Proyecto:** Futgool Player App — CHIEKURO  
**Entorno:** http://13.59.94.133  
**Estado:** carpeta preparada; capturas pendientes de tomar.

> Las capturas deben ser del sistema real desplegado. No se aceptan mockups, imágenes generadas por IA ni capturas de otro proyecto.

---

## 1. Reglas

- Resolución de escritorio: 1440×900 o 1920×1080.
- Resolución móvil: 390×844 (al menos una).
- Formato PNG.
- Incluir la URL visible o un pie con fecha, rol y ruta.
- No mostrar correos personales, contraseñas, tokens QR activos ni datos reales.
- Usar datos demo.
- Nombre de archivo exacto de la tabla.
- Una captura por evidencia; no collages.
- Si una pantalla tiene pestañas, capturar la pestaña relevante.

---

## 2. Capturas obligatorias

| N.º | Archivo | Rol | Ruta | Acción / estado | Qué demuestra |
|---|---|---|---|---|---|
| 01 | `01-landing.png` | Visitante | `/` | Página completa | Identidad y estadísticas públicas |
| 02 | `02-login.png` | Visitante | `/login` | Formulario vacío | Autenticación |
| 03 | `03-registro.png` | Visitante | `/register` | Formulario con rol | Alta pública sin admin |
| 04 | `04-dashboard-jugador.png` | Jugador | `/app` | Dashboard cargado | Personalización por rol |
| 05 | `05-dashboard-arbitro.png` | Árbitro | `/app` | Dashboard con cola de eventos | Flujo arbitral |
| 06 | `06-dashboard-admin.png` | Admin | `/app` | KPIs y auditoría | Gobierno global |
| 07 | `07-partidos-listado.png` | Jugador | `/app/matches` | Filtros y tarjetas | Búsqueda y paginación |
| 08 | `08-partido-detalle-resumen.png` | Jugador | `/app/matches/1` | Pestaña Resumen | Marcador y cupos |
| 09 | `09-partido-jugadores.png` | Jugador | `/app/matches/1` | Pestaña Jugadores | Inscripción y asistencia |
| 10 | `10-partido-equipos.png` | Organizador | `/app/matches/1` | Pestaña Equipos | Balanceo |
| 11 | `11-partido-eventos.png` | Árbitro | `/app/matches/1` | Pestaña Eventos | Validación arbitral |
| 12 | `12-partido-qr.png` | Organizador | `/app/matches/1` | Pestaña QR | Token e historial |
| 13 | `13-partido-evaluaciones.png` | Jugador | `/app/matches/1` | Pestaña Evaluaciones | Ratings |
| 14 | `14-crear-partido.png` | Organizador | `/app/matches/new` | Formulario completo | Validación y creación |
| 15 | `15-jugadores-pagina1.png` | Jugador | `/app/players` | «Mostrando 1–20 de 36» | Paginación |
| 16 | `16-jugadores-pagina2.png` | Jugador | `/app/players?page=2` | «Mostrando 21–36 de 36» | Paginación |
| 17 | `17-filtros-sticky.png` | Jugador | `/app/players` | Scroll con filtros fijos | Usabilidad |
| 18 | `18-ficha-jugador.png` | Jugador | `/app/players/3` | Ficha y estadísticas | Historial deportivo |
| 19 | `19-comparador.png` | Jugador | `/app/compare` | Dos jugadores | H2H |
| 20 | `20-torneos-listado.png` | Jugador | `/app/tournaments` | Listado | Torneos |
| 21 | `21-torneo-equipos.png` | Organizador | `/app/tournaments/1` | Pestaña Equipos | Inscripción |
| 22 | `22-torneo-fixture.png` | Organizador | `/app/tournaments/1` | Pestaña Fixture | Generación |
| 23 | `23-torneo-tabla.png` | Jugador | `/app/tournaments/1` | Pestaña Tabla | Puntos configurables |
| 24 | `24-clanes-listado.png` | Jugador | `/app/clans` | Directorio | Comunidad |
| 25 | `25-clan-detalle.png` | Líder | `/app/clans/1` | Muro y miembros | Roles de clan |
| 26 | `26-clan-desafio.png` | Líder | `/app/clans/1` | Desafío pendiente | Integración clan–partido |
| 27 | `27-qr-validar.png` | Árbitro | `/app/qr` | Escáner y token manual | Asistencia |
| 28 | `28-perfil.png` | Jugador | `/app/profile` | Formulario | Edición de perfil |
| 29 | `29-admin-usuarios.png` | Admin | `/app/admin?tab=users` | Tabla de usuarios | Gestión de roles |
| 30 | `30-admin-auditoria.png` | Admin | `/app/admin?tab=audit` | Auditoría | Trazabilidad |
| 31 | `31-admin-qr.png` | Admin | `/app/admin?tab=qr` | Validaciones QR | Control |
| 32 | `32-403-jugador.png` | Jugador | `/app/admin` | Panel 403 | Autorización |
| 33 | `33-asistente.png` | Jugador | `/app` | Burbuja abierta con respuesta | Asistente |
| 34 | `34-movil-dashboard.png` | Jugador | `/app` | 390×844 | Responsive |
| 35 | `35-movil-menu.png` | Jugador | `/app` | Drawer abierto | Navegación móvil |

---

## 3. Capturas de evidencia técnica

| N.º | Archivo | Contenido | Cómo obtenerla |
|---|---|---|---|
| 36 | `36-health.png` | `/api/health` con `status: ok`, `database: up` | Navegador o `curl` |
| 37 | `37-cabeceras.png` | CSP y cabeceras de seguridad | DevTools → Network → Headers |
| 38 | `38-suite-108.png` | Resultado 108/108 | Terminal |
| 39 | `39-selenium-humo.png` | Resultado 1/1 | Terminal |
| 40 | `40-selenium-completo.png` | Resultado 1/1 | Terminal |
| 41 | `41-build.png` | `npm run build` exitoso | Terminal |
| 42 | `42-video.png` | Video del recorrido completo | Reproductor o explorador |
| 43 | `43-github-commits.png` | Historial de commits | GitHub (pendiente) |
| 44 | `44-github-pr.png` | Pull request y revisión | GitHub (pendiente) |
| 45 | `45-kanban.png` | Tablero de avances | GitHub Projects/Trello (pendiente) |

---

## 4. Capturas de diagramas

Los diagramas no son capturas de pantalla. Se guardan en `../../07-diseno-arquitectura/diagramas/` con los nombres definidos allí.

---

## 5. Cómo tomar una captura útil

1. Iniciar sesión con el rol correcto.
2. Navegar a la ruta indicada.
3. Esperar a que termine la carga.
4. Mostrar el estado relevante (pestaña, filtro, página, modal).
5. Verificar que la URL sea visible o agregar un pie con fecha, rol y ruta.
6. Ocultar datos sensibles.
7. Guardar con el nombre exacto.
8. Revisar que el texto se lea y no haya recortes.

### Pie sugerido

```text
Futgool · [rol] · [ruta] · [fecha] · evidencia de [requerimiento]
```

---

## 6. Checklist

- [ ] Las 35 capturas funcionales están tomadas.
- [ ] Las 10 capturas técnicas están tomadas.
- [ ] Hay al menos una captura móvil.
- [ ] Los nombres coinciden con la tabla.
- [ ] No hay datos sensibles.
- [ ] Las capturas corresponden al despliegue actual.
- [ ] Las imágenes están enlazadas desde `modulos.md` o el informe.
- [ ] No hay imágenes generadas por IA.
