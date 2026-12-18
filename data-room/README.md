# Data Room — CHIEKURO · Futgool Player App

**Empresa:** CHIEKURO Software Engineering  
**Producto:** Futgool Player App  
**Asignatura:** Ingeniería de Software (TI3043)  
**Versión del Data Room:** 1.0  
**Fecha de esta revisión:** 2026-12-13  
**Entorno desplegado:** http://13.59.94.133  
**Repositorio técnico local:** `futgool-player-app/`

---

## 1. Propósito

Este Data Room reúne la documentación y las evidencias de los puntos **6 a 10** de la lista entregada por el docente:

| Punto | Carpeta | Contenido | Categoría del Data Room |
|---|---|---|---|
| 6 | `06-requerimientos/` | Entrevistas, necesidades, RF, RNF, historias, validación y cambios | Requerimientos del software (categoría 5) |
| 7 | `07-diseno-arquitectura/` | Casos de uso, clases, secuencia, actividades, componentes, modelo relacional, interfaces, arquitectura y patrones | Diseño y arquitectura (categoría 6) |
| 8 | `08-desarrollo-modulos/` | Módulos, responsables, funcionalidades, capturas, tecnologías, avances, GitHub, integración y versiones | Desarrollo de módulos (categoría 7) |
| 9 | `09-calidad-seguridad/` | Plan y casos de prueba, resultados, errores, OWASP, CIA, incidentes y simulaciones | Calidad y seguridad (categoría 8) |
| 10 | `10-entrega-cierre/` | Manual de usuario, documentación técnica, instalación, acta, estado final y conclusiones | Entrega y cierre (categoría 9) |

> El PDF del docente numera estas secciones como 6, 7, 8, 9 y 10 en las páginas 9–11, aunque el listado general del Data Room las presenta como categorías 5–9. Se usó la numeración 6–10 porque es la que aparece en la lista de verificación del profesor.

La documentación se apoya en el proyecto real: código, base de datos, despliegue, pruebas y videos que existen en este repositorio. No se presentan como realizadas las actividades que aún no tienen evidencia (entrevistas formales, validación firmada del cliente, repositorio GitHub y simulaciones de incidentes más allá de las pruebas controladas registradas).

---

## 2. Estado de evidencias

| Evidencia | Estado | Ubicación / acción |
|---|---|---|
| Documentación de requerimientos | **Disponible** | `06-requerimientos/` |
| Entrevista formal con el cliente | **Pendiente de completar** | Guion y acta en `06-requerimientos/01-entrevistas-necesidades.md` |
| Validación firmada del cliente | **Pendiente de completar** | Plantilla en `06-requerimientos/04-validacion-cambios.md` |
| Arquitectura y patrones | **Disponible** | `07-diseno-arquitectura/01-arquitectura.md` |
| Diagramas UML y modelo relacional | **Pendiente: elaboración manual** | Especificación en `07-diseno-arquitectura/04-especificacion-diagramas.md`; exportar a `07-diseno-arquitectura/diagramas/` |
| Diseños de interfaz | **Parcial** | Inventario y sistema visual en `07-diseno-arquitectura/03-interfaces.md`; capturas reales en `08-desarrollo-modulos/capturas/` |
| Documentación de módulos | **Disponible** | `08-desarrollo-modulos/modulos.md` |
| Responsables por módulo | **Pendiente de nombres reales** | Matriz en `08-desarrollo-modulos/README.md` |
| Capturas de pantalla | **Pendiente de tomar** | Lista exacta en `08-desarrollo-modulos/capturas/README.md` |
| Registro de avances y versiones | **Disponible** | `08-desarrollo-modulos/avances-versiones.md` |
| Enlace a GitHub | **Pendiente: no existe repositorio** | Plan de publicación en `08-desarrollo-modulos/integracion-colaboracion.md` |
| Plan y casos de prueba | **Disponible** | `09-calidad-seguridad/01-plan-pruebas.md` y `02-casos-resultados.md` |
| Resultados de pruebas | **Disponible** | 108/108 aserciones API; Selenium 1/1 humo y 1/1 recorrido completo |
| Registro de errores y correcciones | **Disponible** | `09-calidad-seguridad/03-errores-correcciones.md` |
| OWASP y CIA | **Disponible** | `09-calidad-seguridad/04-owasp.md` y `05-cia.md` |
| Protocolo de incidentes | **Disponible** | `09-calidad-seguridad/06-incidentes.md` |
| Simulaciones de seguridad | **Parcial y real** | Evidencias del 2026-12-13 en `09-calidad-seguridad/evidencias/` |
| Manual de usuario | **Disponible** | `10-entrega-cierre/manual-usuario.md` |
| Documentación técnica e instalación | **Disponible** | `10-entrega-cierre/documentacion-tecnica.md` e `instalacion-ejecucion.md` |
| Acta de entrega y validación final | **Pendiente de firma** | Plantillas en `10-entrega-cierre/` |

---

## 3. Reglas de honestidad y uso de IA

1. **El informe final no se genera con IA.** Este Data Room no reemplaza el informe; solo organiza documentación de apoyo.
2. **Los diagramas no se generan con IA.** No se incluyen Mermaid, PlantUML, Graphviz, código de dibujo ni imágenes creadas automáticamente. Cada diagrama debe dibujarlo un integrante en draw.io, StarUML, Visual Paradigm o una herramienta equivalente.
3. **No se inventan evidencias.** Las entrevistas, actas, firmas, capturas y simulaciones deben corresponder a actividades realmente realizadas. Las plantillas incluyen campos `[COMPLETAR]` para que el equipo los llene con datos reales.
4. **La documentación debe ser revisada y comprendida** por quienes la presentan. El docente puede pedir explicaciones o modificaciones en la defensa.
5. **Los documentos existentes en `docs/` son referencia técnica**, no evidencia automática del Data Room. En particular, `docs/09-activity-create-match.md` contiene un diagrama Mermaid de referencia interna: **no debe entregarse como diagrama del Data Room**; hay que redibujarlo a mano.

---

## 4. Checklist maestro

### Punto 6 — Requerimientos

- [ ] Entrevista con el cliente realizada, con fecha, participantes y registro.
- [x] Preguntas y respuestas: guion y matriz de análisis.
- [x] Identificación de necesidades.
- [x] Requerimientos funcionales.
- [x] Requerimientos no funcionales.
- [x] Historias de usuario con criterios de aceptación.
- [x] Documentación de requerimientos y trazabilidad.
- [ ] Validación del cliente firmada.
- [x] Registro de modificaciones reales solicitadas durante el desarrollo.

### Punto 7 — Diseño y arquitectura

- [x] Documentación de arquitectura.
- [x] Patrones y decisiones de diseño.
- [x] Inventario de clases, entidades y relaciones.
- [x] Especificación de casos de uso, secuencia y actividades.
- [ ] Diagrama de casos de uso dibujado a mano.
- [ ] Diagrama de clases dibujado a mano.
- [ ] Diagramas de secuencia dibujados a mano.
- [ ] Diagrama de actividades dibujado a mano.
- [ ] Diagrama de componentes dibujado a mano.
- [ ] Modelo relacional dibujado a mano.
- [ ] Diseños de interfaz exportados como imágenes reales.

### Punto 8 — Desarrollo de módulos

- [x] Documentación de cada módulo.
- [x] Funcionalidades por módulo.
- [x] Tecnologías por módulo.
- [x] Registro de avances.
- [x] Evidencias de integración.
- [x] Registro de versiones.
- [ ] Nombre del responsable de cada módulo.
- [ ] Capturas de pantalla reales.
- [ ] Repositorio GitHub publicado y enlazado.
- [ ] Evidencias de trabajo colaborativo (commits, ramas, PR, issues).

### Punto 9 — Calidad y seguridad

- [x] Plan de pruebas.
- [x] Casos de prueba.
- [x] Resultados de pruebas.
- [x] Registro de errores detectados.
- [x] Evidencias de correcciones.
- [x] Evidencias de seguridad implementada.
- [x] Buenas prácticas OWASP aplicadas.
- [x] Validación CIA.
- [x] Protocolo de respuesta ante incidentes.
- [x] Simulaciones controladas de seguridad en entorno autorizado.
- [ ] Informe ZAP exportado (HTML/JSON) adjunto.

### Punto 10 — Entrega y cierre

- [x] Manual de usuario.
- [x] Documentación técnica.
- [x] Instrucciones de instalación y ejecución.
- [ ] Acta de entrega firmada.
- [x] Estado final de los módulos.
- [ ] Validación final del proyecto firmada.
- [x] Funcionalidades pendientes.
- [x] Conclusiones.
- [x] Recomendaciones y mejoras futuras.

---

## 5. Cómo completar el Data Room antes de entregar

1. **Completar la entrevista** en `06-requerimientos/01-entrevistas-necesidades.md` con lo conversado realmente con el cliente. Adjuntar acta, audio o captura de la reunión.
2. **Firmar la validación** en `06-requerimientos/04-validacion-cambios.md` después de mostrar el prototipo.
3. **Dibujar los diagramas a mano** siguiendo `07-diseno-arquitectura/04-especificacion-diagramas.md` y exportarlos a `07-diseno-arquitectura/diagramas/`.
4. **Tomar las capturas** de `08-desarrollo-modulos/capturas/README.md` con la URL visible y el rol correspondiente.
5. **Publicar el repositorio GitHub** y reemplazar `[URL-GITHUB]` en `08-desarrollo-modulos/integracion-colaboracion.md`.
6. **Asignar responsables** reales en `08-desarrollo-modulos/README.md`.
7. **Adjuntar el informe ZAP** en `09-calidad-seguridad/evidencias/`.
8. **Firmar el acta** en `10-entrega-cierre/acta-entrega.md` y la validación final.
9. Revisar que ningún documento afirme algo que no se pueda demostrar en la defensa.

---

## 6. Datos base del proyecto

| Dato | Valor |
|---|---|
| URL desplegada | http://13.59.94.133 |
| API health | `GET /api/health` → `status: ok`, `version: 2.0.0`, `environment: production`, `database: up` |
| Estadísticas públicas (2026-12-13) | 36 jugadores, 16 partidos, 32 goles, 4 clanes, 2 torneos |
| Frontend | React 18.3.1, React Router 6.30.1, Vite 5.4.14 |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, PyMySQL, PyJWT, bcrypt |
| Base de datos | MySQL 8 / MariaDB 10.4+, 21 tablas y 4 vistas |
| Pruebas API | 108 aserciones de integración, 108 aprobadas |
| Pruebas E2E | Selenium 4.54.0; humo 1/1 y recorrido completo 1/1 |
| Video completo | `tests/selenium/artifacts/full-flow-20261205-124028.mp4` (2:10, 4,5 MB) |
| Credenciales demo | `admin@futgool.cl / Admin123!`, `arbitro@futgool.cl / Arbitro123!`, `jugador@futgool.cl / Jugador123!` |

---

## 7. Convenciones de identificadores

| Prefijo | Uso | Ejemplo |
|---|---|---|
| `N-` | Necesidad | `N-03` |
| `RF-` | Requerimiento funcional | `RF-12` |
| `RNF-` | Requerimiento no funcional | `RNF-05` |
| `RN-` | Regla de negocio | `RN-09` |
| `HU-` | Historia de usuario | `HU-07` |
| `CU-` | Caso de uso | `CU-04` |
| `TC-` | Caso de prueba | `TC-AUTH-02` |
| `E-` | Error detectado | `E-05` |
| `M-` | Módulo | `M03` |
| `INC-` | Incidente simulado | `INC-2026-01` |


---

## 8. Documentación técnica de referencia

| Documento | Uso |
|---|---|
| `../README.md` | Visión general, instalación, credenciales y pruebas |
| `../docs/01-architecture.md` | Arquitectura, capas, JWT y permisos |
| `../docs/02-database.md` | Modelo de datos |
| `../docs/03-screens-components.md` | Pantallas y componentes |
| `../docs/04-api.md` | Endpoints, errores y matriz de permisos |
| `../docs/05-install-run.md` | Instalación local |
| `../docs/06-testing.md` | Pruebas y verificación |
| `../docs/07-staged-plan.md` | Etapas y avances |
| `../docs/08-decisions.md` | Decisiones y límites |
| `../deploy/README.md` | Despliegue AWS, backups y operación |
| `../tests/selenium/README.md` | Pruebas E2E y grabación de video |

---

## 9. Mapa completo de documentos

### Punto 6 — Requerimientos
- `06-requerimientos/01-entrevistas-necesidades.md`
- `06-requerimientos/02-requerimientos.md`
- `06-requerimientos/03-historias-usuario.md`
- `06-requerimientos/04-validacion-cambios.md`
- `06-requerimientos/05-trazabilidad.md`

### Punto 7 — Diseño y arquitectura
- `07-diseno-arquitectura/01-arquitectura.md`
- `07-diseno-arquitectura/02-modelo-datos.md`
- `07-diseno-arquitectura/03-interfaces.md`
- `07-diseno-arquitectura/04-especificacion-diagramas.md`
- `07-diseno-arquitectura/diagramas/README.md`

### Punto 8 — Desarrollo de módulos
- `08-desarrollo-modulos/modulos.md`
- `08-desarrollo-modulos/avances-versiones.md`
- `08-desarrollo-modulos/integracion-colaboracion.md`
- `08-desarrollo-modulos/capturas/README.md`

### Punto 9 — Calidad y seguridad
- `09-calidad-seguridad/01-plan-pruebas.md`
- `09-calidad-seguridad/02-casos-resultados.md`
- `09-calidad-seguridad/03-errores-correcciones.md`
- `09-calidad-seguridad/04-owasp.md`
- `09-calidad-seguridad/05-cia.md`
- `09-calidad-seguridad/06-incidentes.md`
- `09-calidad-seguridad/evidencias/README.md`

### Punto 10 — Entrega y cierre
- `10-entrega-cierre/manual-usuario.md`
- `10-entrega-cierre/documentacion-tecnica.md`
- `10-entrega-cierre/instalacion-ejecucion.md`
- `10-entrega-cierre/acta-entrega.md`
- `10-entrega-cierre/estado-final-conclusiones.md`

---

## 10. Entregables en Word

Los Markdown son la fuente; estos `.docx` son los archivos que se entregan. Todos contienen solo texto con formato y tablas: **cero imágenes, cero diagramas y cero partes multimedia**.

| Archivo | Contenido | Páginas | Tablas |
|---|---|---|---|
| `Data-Room-Futgool.docx` | Data Room completo (31 documentos + anexo de evidencias) | 175 | 205 |
| `Entregables-Informe-Futgool.docx` | Requerimientos, historias, cambios, manual, documentación técnica e instalación en un solo archivo | 44 | 39 |
| `Manual-Usuario-Futgool.docx` | Manual de usuario | 8 | 5 |
| `Documentacion-Tecnica-Futgool.docx` | Documentación técnica | 8 | 11 |
| `Instalacion-Ejecucion-Futgool.docx` | Instrucciones de instalación y ejecución | 8 | 4 |

Los índices son automáticos. Si Word muestra el índice desactualizado, pulsar `F9` sobre él (o `Ctrl+E`, `F9`, "Actualizar toda la tabla").

### Conteo de requerimientos

| Tipo | Cantidad | Rango |
|---|---|---|
| Requerimientos funcionales | 40 | `RF-01` a `RF-40` |
| Reglas de negocio | 18 | `RN-01` a `RN-18` |
| Requerimientos no funcionales | 20 | `RNF-01` a `RNF-20` |
| Historias de usuario | 20 | `HU-01` a `HU-20` |
| Cambios ejecutados | 17 | `CH-01` a `CH-17` |

> Aclaración: el Data Room tiene **18 reglas de negocio** y **20 requerimientos no funcionales**. Si el informe pide "18 no funcionales", lo más probable es que la tabla se refiera a las reglas de negocio. No conviene mezclarlas: las reglas de negocio restringen el dominio y los RNF son atributos de calidad.
