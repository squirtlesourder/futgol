# Casos de prueba y resultados

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha de evidencia:** 2026-12-05 (Selenium) y 2026-12-13 (despliegue y seguridad).

---

## 1. Resumen de resultados

| Suite | Tipo | Resultado | Evidencia |
|---|---|---|---|
| `tests/api_smoke_py.py` | Integración API + MySQL | **108/108 aprobadas** | Salida de consola |
| `tests/selenium/test_players_smoke.py` | E2E de humo | **1/1 correcta** | Video `players-smoke-20261205-124212.mp4` |
| `tests/selenium/test_full_flow.py` | E2E de recorrido completo | **1/1 correcta** | Video `full-flow-20261205-124028.mp4` (2:10) |
| Verificación manual | 12 rutas y 3 roles | Sin errores de consola | `docs/06-testing.md` |
| Cabeceras HTTP | Configuración nginx | CSP y headers presentes | `evidencias/cabeceras-http-2026-12-13.txt` |
| Simulación de seguridad | Acceso, token, SQLi, credenciales | 401 / 403 / 422 / 401 | `evidencias/simulacion-2026-12-13.txt` |
| Build | Vite producción | Correcto | `npm run build` |
| Health | SPA + API + base | `status: ok`, `database: up` | `evidencias/estado-despliegue-2026-12-13.txt` |

---

## 2. Casos de prueba

### 2.1 Autenticación y sesión

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-AUTH-01 | M01 | Visitante | Registro con datos válidos | Cuenta creada y sesión | Aprobado | Suite auth |
| TC-AUTH-02 | M01 | Correo existente | Registro con el mismo correo | Error de validación, sin duplicado | Aprobado | Suite auth |
| TC-AUTH-03 | M01 | Usuario activo | Login correcto | Tokens, perfil y permisos | Aprobado | Suite auth |
| TC-AUTH-04 | M01 | Usuario activo | Contraseña incorrecta | `401 INVALID_CREDENTIALS` | Aprobado | Suite auth |
| TC-AUTH-05 | M01 | Cuenta desactivada | Login | `403 ACCOUNT_INACTIVE` | Aprobado | Suite auth |
| TC-AUTH-06 | M01 | Refresh válido | `POST /auth/refresh` | Access nuevo y refresh rotado | Aprobado | Suite auth |
| TC-AUTH-07 | M01 | Refresh ya usado | Reutilizar refresh | `401 REFRESH_REVOKED` / `INVALID` | Aprobado | Suite auth |
| TC-AUTH-08 | M01 | Sesión activa | Logout | Refresh revocado | Aprobado | Suite auth |
| TC-AUTH-09 | M01 | 5 fallos en 15 min | Sexto intento | `429 TOO_MANY_ATTEMPTS` | Aprobado según suite/documentación | Suite auth |
| TC-AUTH-10 | M01 | Sesión activa | Cambiar contraseña con actual correcta | Cambio y revocación de otras sesiones | Aprobado | Manual + API |

### 2.2 Perfiles y jugadores

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-PROF-01 | M02 | Jugador | Editar ficha y recargar | Datos persisten | Aprobado | Manual |
| TC-PROF-02 | M02 | Dos jugadores | Abrir comparador | Métricas y H2H | Aprobado | Manual |
| TC-PROF-03 | M02 | Jugador | Valor fuera de rango (altura/dorsal) | Error por campo | Aprobado | Manual/API |

### 2.3 Partidos e inscripciones

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-MATCH-01 | M03 | Sesión | Crear partido válido | `scheduled` y organizador asignado | Aprobado | Suite partido |
| TC-MATCH-02 | M03 | Sesión | Fecha inválida o cupo fuera de rango | `422` con errores por campo | Aprobado | Suite partido |
| TC-MATCH-03 | M03 | Partido con cupo | Inscribirse | `confirmed` | Aprobado | Suite partido |
| TC-MATCH-04 | M03 | Partido lleno | Inscribirse dos veces | `waitlist` e idempotencia | Aprobado | Suite partido |
| TC-MATCH-05 | M03 | Confirmados suficientes | Previsualizar y aplicar balanceo | Equipos y todos asignados | Aprobado | Suite partido |
| TC-MATCH-06 | M04 | Equipos existentes | Duplicar jugador en otro equipo | Rechazo por restricción | Aprobado | Suite partido |
| TC-MATCH-07 | M03 | Partido en curso | Finalizar | `finished` | Aprobado | Suite partido |
| TC-MATCH-08 | M03 | Partido finalizado | Mutar inscripción/evento | `409 MATCH_FINISHED` | Aprobado | Suite partido |

### 2.4 Eventos y ratings

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-EVT-01 | M05 | Partido en curso | Registrar gol | Evento `pending` | Aprobado | Suite partido |
| TC-EVT-02 | M05 | Evento pendiente | Validar como árbitro | `validated`, marcador actualizado | Aprobado | Suite partido |
| TC-EVT-03 | M05 | Evento pendiente | Finalizar partido | `409 PENDING_EVENTS` | Aprobado | Suite partido |
| TC-EVT-04 | M05 | Jugador sin permiso | Validar evento | `403 FORBIDDEN` | Aprobado | Suite partido |
| TC-RATE-01 | M06 | Partido finalizado | Evaluar compañero | Rating guardado | Aprobado | Suite partido |
| TC-RATE-02 | M06 | Partido finalizado | Autoevaluarse o evaluar no participante | Error | Aprobado | Suite partido |
| TC-RATE-03 | M06 | Rating existente | Enviar de nuevo | Actualización, sin duplicado | Aprobado | Suite partido |

### 2.5 QR

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-QR-01 | M09 | Gestor autorizado | Generar QR | Token una vez, hash guardado | Aprobado | Suite + manual |
| TC-QR-02 | M09 | QR vigente | Validar como árbitro | Asistencia marcada y código usado | Aprobado | Suite + manual |
| TC-QR-03 | M09 | QR usado | Reutilizar | `409 QR_ALREADY_USED` | Aprobado | Suite |
| TC-QR-04 | M09 | QR expirado/revocado | Validar | Error específico | Aprobado según suite/documentación | Suite |
| TC-QR-05 | M09 | Jugador sin permiso | Generar/validar | `403 FORBIDDEN` | Aprobado | Suite |

### 2.6 Torneos

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-TOUR-01 | M07 | Sesión | Crear torneo y equipos | Torneo `draft/open` con equipos | Aprobado | Suite torneo |
| TC-TOUR-02 | M07 | Equipos suficientes | Generar fixture | Partidos creados y estado `in_progress` | Aprobado | Suite torneo |
| TC-TOUR-03 | M07 | Fixture generado | Agregar equipo | `409 TOURNAMENT_LOCKED` | Aprobado | Suite torneo |
| TC-TOUR-04 | M07 | Partido finalizado | Consultar tabla | Puntos según `points_win`/`points_draw` | Aprobado | Suite torneo |
| TC-TOUR-05 | M07 | Intruso | Administrar torneo ajeno | `403 FORBIDDEN` | Aprobado | Suite torneo |

### 2.7 Clanes

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-CLAN-01 | M08 | Sesión | Crear clan y unirse | Creador líder; miembro activo o pendiente | Aprobado | Suite clanes |
| TC-CLAN-02 | M08 | No miembro | Publicar en muro | `403 FORBIDDEN` | Aprobado | Suite clanes |
| TC-CLAN-03 | M08 | Líder | Desafiar y aceptar | Partido real creado | Aprobado | Suite clanes |
| TC-CLAN-04 | M08 | Líder | Cambiar rol/expulsar | Cambios reflejados | Aprobado | Manual/suite |

### 2.8 Administración

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-ADMIN-01 | M11 | Jugador/árbitro | `GET /admin/users` | `403 FORBIDDEN` | Aprobado | Suite + simulación |
| TC-ADMIN-02 | M11 | Admin | Cambiar rol de otro usuario | Rol actualizado | Aprobado | Suite admin |
| TC-ADMIN-03 | M11 | Admin | Cambiarse el rol o desactivarse | Rechazo | Aprobado | Suite admin |
| TC-ADMIN-04 | M11 | Admin | Consultar auditoría | Acciones con actor y fecha | Aprobado | Suite admin |
| TC-ADMIN-05 | M11 | Admin | Ver stats y QR | Métricas e historial | Aprobado | Manual + suite |

### 2.9 Interfaz y E2E

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-UI-01 | M12 | 36 jugadores | Abrir Jugadores, página 1 y 2 | 20 + 16 tarjetas, resumen correcto | Aprobado | Selenium humo |
| TC-UI-02 | M12 | Tres roles | Abrir dashboard de cada uno | Contenido distinto y correcto | Aprobado | Manual + video |
| TC-UI-03 | M12 | Visitante | Abrir landing | Renderiza y muestra stats | Aprobado | Manual |
| TC-UI-04 | M12 | Jugador | Abrir `/app/admin` | 403 localizado | Aprobado | Manual |
| TC-UI-05 | M12 | Sesión | Navegar 12 rutas | Sin errores de consola | Aprobado | Manual |
| TC-UI-06 | M12 | Viewport 800 px | Reducir ventana | Drawer y grids apilados | Aprobado | Manual |
| TC-UI-07 | M12 | Sesión | Scroll en Jugadores | Filtros sticky visibles | Aprobado | Selenium |
| TC-UI-08 | M12 | Sesión | Recorrido completo 3 roles | 10 flujos sin fallos | Aprobado | Selenium full flow |

### 2.10 Asistente

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-ASSIST-01 | M10 | Sesión | Preguntar por partidos de mañana | Respuesta breve con enlaces | Aprobado | Manual |
| TC-ASSIST-02 | M10 | Sin clave o proveedor caído | Consultar | Fallback determinista | Aprobado | Manual |
| TC-ASSIST-03 | M10 | >12 consultas/min | Insistir | Límite aplicado | Aprobado según implementación | Revisión |

### 2.11 Seguridad y configuración

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-SEC-01 | M01/M11 | Sin token | `GET /admin/users` | `401 AUTH_REQUIRED` | Aprobado | Simulación 2026-12-13 |
| TC-SEC-02 | M01 | Token manipulado | `GET /auth/me` | `401 TOKEN_INVALID` | Aprobado | Simulación 2026-12-13 |
| TC-SEC-03 | M01 | Payload SQLi | `POST /auth/login` | `422` o `401`, nunca `500` | Aprobado | Simulación 2026-12-13 |
| TC-SEC-04 | M01 | Credenciales inválidas | Login con cuenta inexistente | `401 INVALID_CREDENTIALS` | Aprobado | Simulación 2026-12-13 |
| TC-SEC-05 | M13 | nginx | `curl -I /`, assets y 404 | CSP y cabeceras presentes | Aprobado | Evidencia HTTP |
| TC-SEC-06 | M13 | nginx | Revisar `Server` | `nginx` sin versión | Aprobado | Evidencia HTTP |
| TC-SEC-07 | M13 | HTTPS | Revisar HSTS | Debe estar activo en producción con TLS | **Pendiente** | Sin dominio/TLS |
| TC-SEC-08 | M13 | ZAP | Escaneo baseline | Sin hallazgos altos abiertos | Parcial | Informe ZAP pendiente de adjuntar |

### 2.12 Build e integridad

| ID | Módulo | Precondición | Pasos | Resultado esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| TC-BUILD-01 | M12 | Dependencias | `npm run build` | Build correcto | Aprobado | Salida de consola |
| TC-INT-01 | Todos | Base importada | Ejecutar suite | 108/108 | Aprobado | Consola |
| TC-INT-02 | M13 | Base importada | Contar usuarios/partidos/ratings | Coincide con seed | Aprobado | SQL |
| TC-INT-03 | M13 | Despliegue | `/api/health` | `status ok`, `database up` | Aprobado | Evidencia |

---

## 3. Detalle de ejecución

### 3.1 Suite de integración

```powershell
cd futgool-player-app\backend-py
python ..\tests\api_smoke_py.py
```

Resultado documentado: **108 aprobadas / 0 fallidas**.

Cobertura por bloque:

| Bloque | Aserciones |
|---|---|
| Autenticación, JWT y permisos | 38 |
| Ciclo completo de partido | 38 |
| Torneo y fixture | 13 |
| Clanes y desafíos | 7 |
| Registro y administración | 12 |

### 3.2 Selenium de humo

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
python tests\selenium\test_players_smoke.py
```

Resultado: **1 prueba / 1 correcta**. Valida login, 20 tarjetas, resumen, sticky y página 2 con 16 tarjetas.

### 3.3 Selenium de recorrido completo

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
python tests\selenium\test_full_flow.py
```

Resultado: **1 prueba / 1 correcta**. Recorre landing, jugador, partidos, jugadores, comparador, torneos, clanes, perfil, admin y árbitro.

### 3.4 Grabación de video

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
python tests\selenium\record_full_flow.py
```

Artefacto: `tests/selenium/artifacts/full-flow-20261205-124028.mp4` (2:10, 4,48 MB).

### 3.5 Cabeceras y health

```powershell
curl.exe -s -I http://13.59.94.133
curl.exe -s http://13.59.94.133/api/health
curl.exe -s http://13.59.94.133/api/public/stats
```

Evidencias guardadas en `evidencias/`.

---

## 4. Resultados por requerimiento

| Grupo | Casos | Aprobados | Pendientes |
|---|---|---|---|
| Autenticación | 10 | 10 | 0 |
| Perfiles | 3 | 3 | 0 |
| Partidos | 8 | 8 | 0 |
| Eventos/ratings | 7 | 7 | 0 |
| QR | 5 | 5 | 0 |
| Torneos | 5 | 5 | 0 |
| Clanes | 4 | 4 | 0 |
| Administración | 5 | 5 | 0 |
| Interfaz/E2E | 8 | 8 | 0 |
| Asistente | 3 | 3 | 0 |
| Seguridad | 8 | 6 | 2 (HSTS e informe ZAP) |
| Build/integridad | 3 | 3 | 0 |

---

## 5. Limitaciones de la evidencia

1. No hay pruebas unitarias; la suite es de integración.
2. No se probó concurrencia masiva ni carga.
3. La cámara QR no se probó en todos los dispositivos; sí la entrada manual y el endpoint.
4. No se adjunta aún el informe ZAP exportado.
5. HTTPS/HSTS no está activo en el despliegue actual.
6. La suite deja datos de prueba; se recomienda reimportar el seed antes de la demo.
7. Las fechas de las capturas y videos deben coincidir con la versión presentada.

---

## 6. Checklist de cierre

- [x] Casos funcionales definidos.
- [x] Casos de seguridad definidos.
- [x] Resultados de la suite.
- [x] Resultados de Selenium.
- [x] Evidencia manual.
- [x] Evidencia de cabeceras.
- [x] Evidencia de simulación.
- [ ] Informe ZAP adjunto.
- [ ] Prueba de carga.
- [ ] Capturas de pantalla enlazadas.
