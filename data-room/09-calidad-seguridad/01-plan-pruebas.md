# Plan de pruebas

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha:** 2026-12-13  
**Responsable:** `[COMPLETAR nombre del responsable de QA]`

---

## 1. Objetivo

Verificar que Futgool cumple los requerimientos funcionales y no funcionales, que los permisos se aplican en el backend, que los datos mantienen integridad y que el sistema resiste usos indebidos básicos.

---

## 2. Alcance

### Incluido

- Autenticación, JWT, refresh, logout y cambio de contraseña.
- Autorización por rol, propiedad y estado.
- Registro y perfil.
- Partidos, inscripciones, lista de espera y asistencia.
- Equipos manuales y balanceo.
- Eventos y validación arbitral.
- Ratings, promedio y H2H.
- Torneos, fixture y tabla.
- Clanes, miembros, muro y desafíos.
- QR: generación, validación, expiración, reutilización y revocación.
- Administración, auditoría y métricas.
- Asistente y fallback.
- Interfaz responsive y rutas protegidas.
- Cabeceras de seguridad y configuración de nginx.
- Build de producción.

### Excluido

- Pruebas unitarias de funciones aisladas: **no existen**; la suite es de integración.
- Pruebas de carga con decenas de usuarios concurrentes.
- Pruebas de penetración formales más allá de ZAP y las simulaciones controladas.
- Cámara física en todos los dispositivos.
- Pagos, correo transaccional y recuperación de contraseña (fuera de alcance).
- Alta disponibilidad multi-zona.

---

## 3. Estrategia

| Nivel | Tipo | Herramienta | Alcance | Evidencia |
|---|---|---|---|---|
| 1 | Integración API + MySQL | `unittest`, `TestClient` | 108 aserciones sobre flujos reales | Salida de consola |
| 2 | E2E de humo | Selenium 4.54 + Chrome/Edge | Login, Jugadores, paginación y sticky | Video MP4 |
| 3 | E2E de recorrido completo | Selenium 4.54 | 3 roles, 10 flujos, 18 pantallas | Video MP4 |
| 4 | Verificación manual | Navegador + DevTools | Rutas, pestañas, responsive, consola, red | Registro en `docs/06-testing.md` |
| 5 | Seguridad de configuración | OWASP ZAP + `curl` | Cabeceras, CSP, versión de servidor | Capturas y evidencia HTTP |
| 6 | Simulación controlada | `curl` + API | Acceso indebido, token manipulado, SQLi, credenciales inválidas | `evidencias/simulacion-2026-12-13.txt` |
| 7 | Build | Vite | Compilación de producción | Salida de `npm run build` |
| 8 | Integridad de datos | SQL | Conteos, restricciones, vistas | Consultas de verificación |

### Pirámide aplicada

```text
        ┌─────────────────────┐
        │ Manual / exploratoria│  12 rutas, 3 roles
        ├─────────────────────┤
        │ E2E Selenium         │  2 pruebas, video
        ├─────────────────────┤
        │ Integración API      │  108 aserciones
        ├─────────────────────┤
        │ Configuración/seguridad │  ZAP + curl
        └─────────────────────┘
```

> No se declaran pruebas unitarias porque el proyecto no las tiene. La base de la verificación es la suite de integración contra una base real.

---

## 4. Entornos

| Entorno | URL | Base de datos | Uso |
|---|---|---|---|
| Local | http://127.0.0.1:5173 | MySQL/MariaDB local | Desarrollo y suite |
| API local | http://127.0.0.1:8000/api | MySQL/MariaDB local | Swagger y pruebas |
| Desplegado | http://13.59.94.133 | MySQL 8 en RDS | Demo, Selenium y seguridad |
| Documentación API | http://13.59.94.133/api/docs | — | Revisión de contrato |

### Credenciales demo

| Rol | Correo | Contraseña |
|---|---|---|
| Admin | `admin@futgool.cl` | `Admin123!` |
| Árbitro | `arbitro@futgool.cl` | `Arbitro123!` |
| Jugador | `jugador@futgool.cl` | `Jugador123!` |

> Las credenciales son académicas y deben cambiarse antes de publicar la aplicación.

---

## 5. Datos de prueba

- 36 jugadores (20 en página 1, 16 en página 2).
- 16 partidos.
- 32 goles.
- 4 clanes.
- 2 torneos.
- 166 ratings en el seed original.
- Casos límite: lista de espera, partido finalizado, clan cerrado, torneo con fixture, eventos pendientes.

La suite crea datos con un sufijo aleatorio (`RUN_ID`) y no los elimina. Antes de una demo se reimporta el seed.

---

## 6. Criterios de entrada

- Base de datos importada con `01_schema.sql` y `02_seed.sql`.
- API y frontend en ejecución, o despliegue accesible.
- Credenciales demo válidas.
- Dependencias instaladas (`requirements.txt`, `package.json`, `tests/selenium/requirements.txt`).
- Navegador Chrome o Edge disponible.
- Variables de entorno configuradas.

## 7. Criterios de salida

- 108/108 aserciones de integración aprobadas.
- Selenium de humo 1/1.
- Selenium de recorrido completo 1/1.
- Build de producción sin errores.
- Sin errores de consola en las rutas verificadas.
- Cabeceras de seguridad presentes.
- Ningún hallazgo crítico o alto abierto sin mitigación documentada.
- Errores conocidos registrados con impacto y estado.

---

## 8. Tipos de prueba

### 8.1 Funcional

- Flujo completo por rol.
- CRUD y reglas de estado.
- Paginación, filtros y búsqueda.
- Persistencia tras recargar.
- Mensajes de error por campo.

### 8.2 Seguridad

- Sin token → 401.
- Token manipulado → 401.
- Jugador en admin → 403.
- Jugador valida evento/QR → 403.
- Refresh reutilizado → 401.
- QR reutilizado → 409.
- Login con payload SQLi → 422/401, nunca 500.
- Límite de intentos → 429.
- Cabeceras CSP y anti-clickjacking.
- `Server` sin versión.

### 8.3 Integridad

- Un jugador no queda en dos equipos.
- Un rating no se duplica.
- Un QR no se reutiliza.
- No se finaliza con eventos pendientes.
- Un torneo se bloquea al generar fixture.
- Las estadísticas solo cuentan eventos validados.

### 8.4 Usabilidad y compatibilidad

- Responsive a 800 px y móvil.
- Navegación por teclado en controles principales.
- Estados de carga, error y vacío.
- Sin overflow horizontal.
- Chrome y Edge.

### 8.5 Regresión

- Después de cada cambio, ejecutar la suite completa y el build.
- Reimportar el seed si la suite dejó datos.
- Verificar los tres roles.

---

## 9. Organización y cronograma

| Fase | Actividad | Duración estimada | Responsable |
|---|---|---|---|
| Preparación | Entorno, datos, credenciales | 30 min | QA |
| Integración | Suite API | 5–10 min | QA |
| E2E | Selenium humo y completo | 3–5 min | QA |
| Manual | 12 rutas y 3 roles | 60 min | QA + equipo |
| Seguridad | ZAP + `curl` + simulaciones | 60 min | Seguridad |
| Regresión | Repetir suite y build | 20 min | QA |
| Cierre | Registrar resultados y errores | 30 min | QA |

---

## 10. Riesgos y limitaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Suite de integración depende de MySQL | No corre sin base | Documentar requisitos y reimportar seed |
| Suite deja datos | Demo contaminada | Reimportar esquema y seed |
| Selenium depende de red y navegador | Falso negativo | Ejecutar contra local o verificar URL |
| Cámara QR no probada en hardware | Cobertura incompleta | Validar entrada manual y endpoint |
| Sin pruebas de carga | Rendimiento desconocido | Declarar límite y recomendar prueba futura |
| Sin pruebas unitarias | Menor aislamiento de fallos | No afirmar que existen; mantener integración |
| ZAP no reemplaza pentest | Cobertura de seguridad parcial | Documentar alcance y hallazgos |
| HTTPS pendiente | Tráfico sin cifrar | Configurar dominio y Certbot |

---

## 11. Entregables

| Entregable | Documento |
|---|---|
| Plan de pruebas | Este documento |
| Casos y resultados | `02-casos-resultados.md` |
| Registro de errores y correcciones | `03-errores-correcciones.md` |
| OWASP | `04-owasp.md` |
| CIA | `05-cia.md` |
| Protocolo y simulaciones de incidentes | `06-incidentes.md` |
| Evidencias crudas | `evidencias/` |

---

## 12. Checklist de entrada y salida

- [x] Plan escrito y alcance delimitado.
- [x] Casos de prueba definidos.
- [x] Suite de integración ejecutable.
- [x] Pruebas E2E ejecutables.
- [x] Evidencia de resultados.
- [x] Registro de errores.
- [x] Revisión OWASP.
- [x] Validación CIA.
- [x] Protocolo de incidentes.
- [x] Simulaciones controladas.
- [ ] Informe ZAP exportado y adjunto.
- [ ] Prueba de carga (futura).
- [ ] Pruebas unitarias (futuras).
