# Acta de entrega y validación final

**Proyecto:** Futgool Player App  
**Empresa:** CHIEKURO Software Engineering  
**Asignatura:** Ingeniería de Software (TI3043)  
**Versión entregada:** 1.0  
**Fecha de entrega:** `[COMPLETAR]`  
**Entorno:** http://13.59.94.133

> Esta acta debe ser completada y firmada por las personas reales que participaron. No se deben inventar nombres, firmas ni fechas.

---

## 1. Identificación

| Campo | Valor |
|---|---|
| Nombre del proyecto | Futgool Player App |
| Organización desarrolladora | CHIEKURO Software Engineering |
| Cliente / contraparte | `[COMPLETAR]` |
| Docente evaluador | `[COMPLETAR]` |
| Fecha de inicio | `[COMPLETAR]` |
| Fecha de entrega | `[COMPLETAR]` |
| Versión del frontend | 1.0.0 |
| Versión de la API | 2.0.0 |
| Repositorio | `[URL-GITHUB]` (pendiente) |
| Entorno desplegado | http://13.59.94.133 |

---

## 2. Alcance entregado

| Módulo | Entregado | Observación |
|---|---|---|
| M01 Autenticación y sesión | Sí | JWT, refresh rotativo, logout y cambio de contraseña |
| M02 Perfiles y directorio | Sí | Ficha, búsqueda, paginación y comparador |
| M03 Partidos e inscripciones | Sí | Ciclo completo y lista de espera |
| M04 Equipos y balanceo | Sí | Manual y heurístico |
| M05 Eventos y validación arbitral | Sí | Eventos pendientes y bloqueo de finalización |
| M06 Reputación y estadísticas | Sí | Ratings, evolución y H2H |
| M07 Torneos | Sí | Liga/eliminación, fixture y tabla |
| M08 Clanes y comunidad | Sí | Miembros, muro y desafíos |
| M09 Asistencia QR | Sí | Un solo uso, expiración y bitácora |
| M10 Asistente Chieku | Sí | Solo lectura, con fallback |
| M11 Administración y auditoría | Sí | Usuarios, roles y auditoría |
| M12 Frontend y experiencia | Sí | 18 pantallas, responsive |
| M13 Datos, seguridad y despliegue | Parcial | HTTPS/HSTS pendiente |

---

## 3. Evidencias entregadas

| Evidencia | Ubicación | Estado |
|---|---|---|
| Data Room | `futgool-player-app/data-room/` | Disponible |
| Documentación técnica | `docs/` y `10-entrega-cierre/documentacion-tecnica.md` | Disponible |
| Manual de usuario | `10-entrega-cierre/manual-usuario.md` | Disponible |
| Instalación y ejecución | `10-entrega-cierre/instalacion-ejecucion.md` | Disponible |
| Plan y casos de prueba | `09-calidad-seguridad/` | Disponible |
| Resultados de la suite | 108/108 | Disponible como salida de consola |
| Video E2E | `tests/selenium/artifacts/full-flow-20261205-124028.mp4` | Disponible |
| Cabeceras y health | `09-calidad-seguridad/evidencias/` | Disponible |
| Simulaciones de seguridad | `09-calidad-seguridad/evidencias/simulacion-2026-12-13.txt` | Disponible |
| Diagramas | `07-diseno-arquitectura/diagramas/` | Pendiente de dibujar |
| Capturas de pantalla | `08-desarrollo-modulos/capturas/` | Pendiente de tomar |
| Informe ZAP | `09-calidad-seguridad/evidencias/` | Pendiente de exportar |

---

## 4. Criterios de aceptación

| Criterio | Cumple | Observación |
|---|---|---|
| Los tres roles inician sesión y ven su dashboard | `[SÍ/NO]` | `[COMPLETAR]` |
| Un jugador no accede a administración | `[SÍ/NO]` | 403 verificado |
| El ciclo de partido funciona de principio a fin | `[SÍ/NO]` | `[COMPLETAR]` |
| Los eventos pendientes bloquean la finalización | `[SÍ/NO]` | `[COMPLETAR]` |
| El QR es de un solo uso | `[SÍ/NO]` | `[COMPLETAR]` |
| Los torneos generan fixture y tabla | `[SÍ/NO]` | `[COMPLETAR]` |
| Los clanes permiten miembros, muro y desafíos | `[SÍ/NO]` | `[COMPLETAR]` |
| Las pruebas de integración pasan | `[SÍ/NO]` | 108/108 |
| Las pruebas E2E pasan | `[SÍ/NO]` | 1/1 y 1/1 |
| La interfaz es usable en escritorio y móvil | `[SÍ/NO]` | `[COMPLETAR]` |
| Las cabeceras de seguridad están presentes | `[SÍ/NO]` | Verificado 2026-12-13 |
| El sistema está desplegado y accesible | `[SÍ/NO]` | http://13.59.94.133 |
| HTTPS está activo | `[SÍ/NO]` | Pendiente por dominio |

---

## 5. Funcionalidades pendientes o limitadas

| Elemento | Estado | Acción comprometida | Responsable | Fecha |
|---|---|---|---|---|
| HTTPS/HSTS | Pendiente | Dominio + Certbot | `[COMPLETAR]` | `[COMPLETAR]` |
| Repositorio GitHub | Pendiente | Publicar y enlazar | `[COMPLETAR]` | `[COMPLETAR]` |
| Diagramas UML | Pendiente | Dibujar y exportar | `[COMPLETAR]` | `[COMPLETAR]` |
| Capturas reales | Pendiente | Tomar y guardar | `[COMPLETAR]` | `[COMPLETAR]` |
| Informe ZAP | Pendiente | Exportar HTML/JSON | `[COMPLETAR]` | `[COMPLETAR]` |
| Pruebas unitarias | No implementadas | Agregar en una siguiente iteración | `[COMPLETAR]` | `[COMPLETAR]` |
| Pruebas de carga | No realizadas | Definir escenario y ejecutar | `[COMPLETAR]` | `[COMPLETAR]` |
| Alta disponibilidad | No implementada | ALB + Multi-AZ | `[COMPLETAR]` | `[COMPLETAR]` |

---

## 6. Declaración del equipo

Declaramos que:

1. La documentación entregada corresponde al sistema real desplegado.
2. No se presentan como realizadas las actividades sin evidencia.
3. Los diagramas fueron elaborados manualmente por integrantes del equipo, sin generación por IA.
4. El informe final fue redactado por el equipo, no generado por IA.
5. Las pruebas registradas se ejecutaron en el entorno autorizado del proyecto.
6. Las credenciales demo no corresponden a datos personales reales.
7. Las limitaciones declaradas son conocidas y están documentadas.

---

## 7. Firmas

### 7.1 Equipo desarrollador

| Nombre | Rol | Firma | Fecha |
|---|---|---|---|
| `[COMPLETAR]` | Líder de proyecto | | |
| `[COMPLETAR]` | Backend / Arquitecto | | |
| `[COMPLETAR]` | Frontend | | |
| `[COMPLETAR]` | QA / Seguridad | | |
| `[COMPLETAR]` | DBA / DevOps | | |

### 7.2 Cliente / contraparte

| Nombre | Cargo | Firma | Fecha |
|---|---|---|---|
| `[COMPLETAR]` | `[COMPLETAR]` | | |

### 7.3 Docente

| Nombre | Firma | Fecha |
|---|---|---|
| `[COMPLETAR]` | | |

---

## 8. Observaciones de la entrega

```text
[COMPLETAR: observaciones, acuerdos, condiciones o correcciones solicitadas en la entrega]
```

---

## 9. Anexos

- [ ] Data Room completo.
- [ ] Manual de usuario.
- [ ] Documentación técnica.
- [ ] Guía de instalación.
- [ ] Diagramas exportados.
- [ ] Capturas de pantalla.
- [ ] Informe ZAP.
- [ ] Video del recorrido completo.
- [ ] Enlace al repositorio.
