# Integración de módulos y trabajo colaborativo

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Estado:** integración técnica verificada; repositorio GitHub y evidencia de colaboración **pendientes**.

---

## 1. Arquitectura de integración

```text
┌──────────────────────────────────────────────────────────────┐
│ SPA React                                                    │
│  pages → components → api/client → AuthContext               │
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTP/JSON + Bearer JWT
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ FastAPI                                                      │
│  routers → services → db.py → SQLAlchemy → MySQL             │
│  security · validation · permissions · audit                 │
└───────────────────────────┬──────────────────────────────────┘
                            │ SQL
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ MySQL 8 / RDS                                                │
│  21 tablas · 4 vistas · restricciones · índices              │
└──────────────────────────────────────────────────────────────┘
```

### Contrato de integración

- Formato JSON.
- Autenticación `Authorization: Bearer <access_token>`.
- Respuesta exitosa `{ "success": true, "data": ... }`.
- Error `{ "success": false, "error": { "code", "message", "fields"? } }`.
- Fechas `YYYY-MM-DD` o `YYYY-MM-DD HH:MM:SS`.
- Paginación `?page=1&per_page=20` y `pagination: { page, per_page, total, pages }`.
- Renovación con `POST /auth/refresh`; el refresh anterior se invalida.

---

## 2. Dependencias entre módulos

| Módulo | Consume | Expone |
|---|---|---|
| M01 Auth | `users`, `refresh_tokens` | Tokens, usuario, capacidades |
| M02 Perfiles | `users`, `player_profiles`, vistas | Directorio, ficha, comparación |
| M03 Partidos | M01, M04, M05, M06, M09 | CRUD, inscripciones, estados |
| M04 Equipos | M03, M06 | Equipos, balanceo |
| M05 Eventos | M03 | Eventos validados, marcador |
| M06 Reputación | M03, M05 | Ratings, estadísticas, H2H |
| M07 Torneos | M03, M08 | Fixture, tabla |
| M08 Clanes | M01, M03 | Miembros, muro, desafíos |
| M09 QR | M03, M05 | Asistencia, bitácora |
| M10 Asistente | M01, M02, M03 | Consultas de solo lectura |
| M11 Admin | Todos | KPIs, usuarios, auditoría |
| M12 Frontend | Todos | Interfaz |
| M13 Datos/Infra | — | Persistencia, despliegue |

### Puntos críticos de integración

1. **Sesión:** el cliente debe renovar el access token y reintentar una sola vez.
2. **Permisos:** cada router vuelve a validar rol, propiedad y estado.
3. **Inscripción:** el cupo y la lista de espera se calculan en una transacción.
4. **Equipos:** un jugador no puede quedar en dos equipos del mismo partido.
5. **Eventos:** solo los validados afectan marcador y estadísticas.
6. **QR:** el token se guarda como hash y se quema en una transacción.
7. **Torneo:** al generar el fixture se materializan partidos y se bloquean equipos.
8. **Auditoría:** las acciones sensibles se registran sin romper la operación principal.

---

## 3. Evidencias de integración existentes

| Evidencia | Alcance | Resultado | Ubicación |
|---|---|---|---|
| Suite de integración API | FastAPI + MySQL real, sin mocks | 108/108 aserciones | `tests/api_smoke_py.py` |
| Selenium humo | Login, Jugadores, paginación, sticky | 1/1 | `tests/selenium/test_players_smoke.py` |
| Selenium recorrido completo | 3 roles, 10 flujos, 18 pantallas | 1/1 | `tests/selenium/test_full_flow.py` |
| Video del recorrido | Evidencia visual real | 2:10, 4,48 MB | `tests/selenium/artifacts/full-flow-20261205-124028.mp4` |
| Verificación manual | 12 rutas y acciones | Sin errores de consola | `docs/06-testing.md` |
| Health del despliegue | SPA + nginx + API + base | `status: ok`, `database: up` | `09-calidad-seguridad/evidencias/` |
| Cabeceras HTTP | SPA, assets y errores | CSP y headers presentes | `09-calidad-seguridad/evidencias/` |

### Flujo integrado demostrado

1. El jugador inicia sesión y recibe JWT.
2. Consulta partidos y se inscribe.
3. El organizador forma equipos.
4. El árbitro inicia el partido, registra y valida un evento.
5. El partido se finaliza y se evalúa a un compañero.
6. El rating aparece en la ficha y en el comparador.
7. El administrador ve la auditoría y las validaciones QR.
8. El jugador consulta el asistente y recibe enlaces reales.

---

## 4. Estado del repositorio GitHub

**Estado actual:** el workspace no es un repositorio Git y no existe un enlace público. Es un requisito pendiente del punto 8.

> No se debe inventar una URL, un commit, una rama o un pull request. Primero se publica el repositorio real y luego se reemplaza `[URL-GITHUB]`.

### 4.1 Acciones para publicar

1. Crear el repositorio en GitHub con el nombre `futgool-player-app`.
2. En la raíz del proyecto, inicializar Git.
3. Crear un `.gitignore` adecuado.
4. Revisar que no se suban secretos ni archivos pesados innecesarios.
5. Hacer el commit inicial.
6. Crear la rama `main`.
7. Agregar el remoto y subir.
8. Crear el tag `v1.0.0`.
9. Verificar que el README y la documentación se rendericen.
10. Reemplazar `[URL-GITHUB]` en este documento.

### 4.2 `.gitignore` mínimo recomendado

```gitignore
# Python
__pycache__/
*.py[cod]
.venv/
venv/

# Node
node_modules/
frontend/dist/

# Entorno y secretos
.env
*.pem
*.key

# Pruebas y artefactos pesados
tests/selenium/artifacts/*.mp4
.pytest_cache/
.coverage

# Sistema
.DS_Store
Thumbs.db
```

> Si se decide versionar los videos, usar Git LFS o subirlos como release, no como archivos normales del repositorio.

### 4.3 Verificación de secretos antes de publicar

- [ ] `backend-py/.env` no está versionado.
- [ ] No hay claves de DeepSeek/OpenAI en el código.
- [ ] No hay contraseñas de RDS en archivos versionados.
- [ ] No hay archivo `.pem` de AWS.
- [ ] El seed solo contiene credenciales demo académicas.
- [ ] `git status` no muestra archivos inesperados.

---

## 5. Estrategia de trabajo colaborativo

### 5.1 Ramas

| Rama | Uso |
|---|---|
| `main` | Versión estable y desplegable |
| `develop` | Integración de cambios |
| `feat/<modulo>` | Nueva funcionalidad |
| `fix/<error>` | Corrección |
| `docs/<tema>` | Documentación |
| `test/<tema>` | Pruebas |

### 5.2 Flujo recomendado

1. Crear una rama desde `develop`.
2. Implementar el cambio con commits pequeños y descriptivos.
3. Ejecutar pruebas locales.
4. Abrir un pull request con descripción, evidencia y riesgos.
5. Revisar al menos por otra persona (si el equipo lo permite).
6. Integrar a `develop` y luego a `main`.
7. Etiquetar la versión cuando corresponda.

### 5.3 Convención de commits

```text
feat: agregar paginacion de 20 en jugadores
fix: impedir reutilizacion de QR
docs: completar matriz de trazabilidad
test: agregar recorrido Selenium de tres roles
refactor: separar servicio de torneos
chore: actualizar dependencias
```

### 5.4 Checklist de pull request

- [ ] El cambio tiene un objetivo claro.
- [ ] No rompe permisos ni reglas de negocio.
- [ ] Se agregó o actualizó una prueba.
- [ ] Se actualizó la documentación.
- [ ] No se subieron secretos.
- [ ] El build o la suite pasan.
- [ ] Se describió el impacto y el riesgo.
- [ ] Otro integrante revisó (si aplica).

---

## 6. Evidencias de colaboración que deben adjuntarse

| Evidencia | Cómo obtenerla | Estado |
|---|---|---|
| Historial de commits | Captura de `git log --oneline --graph` o GitHub | Pendiente |
| Ramas | Captura de GitHub → Branches | Pendiente |
| Pull requests | Captura de PR con revisión y comentarios | Pendiente |
| Issues | Captura de issues y su cierre | Pendiente |
| Tablero Kanban | Captura de GitHub Projects/Trello | Pendiente |
| Reuniones | Actas y acuerdos | Pendiente |
| Reparto de tareas | Matriz RACI o responsible | Pendiente |
| Releases | Tag y notas de versión | Pendiente |

### 6.1 Si el equipo es unipersonal

No se debe simular colaboración inexistente. En ese caso:

- Declarar que el proyecto fue desarrollado por una persona.
- Mostrar igualmente commits incrementales, ramas y tags.
- Explicar cómo se separaron las responsabilidades y cómo se revisó el propio trabajo.
- Usar issues o un checklist personal como evidencia de planificación.
- No inventar revisores ni comentarios de terceros.

---

## 7. Riesgos de integración

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Sin repositorio Git | No hay historial ni evidencia de colaboración | Publicar antes de la entrega |
| Sin CI/CD | Las regresiones se detectan tarde | Ejecutar suite y build antes de cada demo |
| Contrato API cambiante | El frontend falla | Versionar endpoints y probar integración |
| Permisos solo en UI | Escalamiento de privilegios | Validar siempre en backend |
| Tokens en `localStorage` | Riesgo ante XSS | CSP y revisión de dependencias |
| Una sola EC2/RDS | Caída total | Backups y guía de recuperación |
| Video pesado | Repositorio lento | Git LFS o release |
| Secretos en el repo | Compromiso de credenciales | `.gitignore` y revisión previa |

---

## 8. Checklist del punto 8

- [x] Integración frontend–API–base de datos documentada.
- [x] Dependencias entre módulos.
- [x] Pruebas de integración.
- [x] Evidencia E2E con video.
- [x] Registro de avances y versiones.
- [ ] Repositorio GitHub publicado.
- [ ] Enlace `[URL-GITHUB]` reemplazado.
- [ ] Historial de commits y ramas.
- [ ] Pull requests o evidencia equivalente.
- [ ] Tablero Kanban.
- [ ] Responsables reales por módulo.
- [ ] Capturas de pantalla.
