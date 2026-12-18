# Punto 7 — Diseño y arquitectura

**Proyecto:** Futgool Player App — CHIEKURO  
**Estado:** documentación técnica completa; diagramas pendientes de elaboración manual.

---

## 1. Documentos

| Documento | Contenido |
|---|---|
| `01-arquitectura.md` | Contexto, contenedores, componentes, flujos, patrones, atributos de calidad, despliegue y límites |
| `02-modelo-datos.md` | 21 tablas, relaciones, integridad, vistas y estados |
| `03-interfaces.md` | Sistema visual, mapa de 18 pantallas, layout, estados y accesibilidad |
| `04-especificacion-diagramas.md` | Fichas de casos de uso, clases, secuencia, actividad, componentes, modelo relacional, despliegue y estados |
| `diagramas/README.md` | Nombres, formato y reglas de exportación |

---

## 2. Diagramas requeridos y estado

| Diagrama | Archivo | Estado |
|---|---|---|
| Casos de uso general | `diagramas/CU-01-casos-uso-general.png` | Pendiente de dibujar |
| Casos de uso por actor | `CU-02`, `CU-03`, `CU-04` | Recomendado |
| Clases | `diagramas/CL-01-clases-dominio.png` | Pendiente de dibujar |
| Secuencia login | `diagramas/DS-01-secuencia-login.png` | Pendiente de dibujar |
| Secuencia refresh | `diagramas/DS-02-secuencia-refresh.png` | Recomendado |
| Secuencia crear partido | `diagramas/DS-03-secuencia-crear-partido.png` | Pendiente de dibujar |
| Secuencia inscripción | `diagramas/DS-04-secuencia-inscripcion.png` | Recomendado |
| Secuencia validar evento | `diagramas/DS-05-secuencia-validar-evento.png` | Pendiente de dibujar |
| Secuencia QR | `diagramas/DS-06-secuencia-qr.png` | Pendiente de dibujar |
| Secuencia fixture | `diagramas/DS-07-secuencia-fixture.png` | Recomendado |
| Actividad crear partido | `diagramas/DA-01-actividad-crear-partido.png` | Pendiente de dibujar |
| Actividad validar QR | `diagramas/DA-02-actividad-validar-qr.png` | Recomendado |
| Actividad generar fixture | `diagramas/DA-03-actividad-generar-fixture.png` | Recomendado |
| Componentes | `diagramas/DC-01-componentes.png` | Pendiente de dibujar |
| Modelo relacional | `diagramas/MR-01-modelo-relacional.png` | Pendiente de dibujar |
| Arquitectura / despliegue | `diagramas/AR-01-arquitectura-despliegue.png` | Pendiente de dibujar |
| Estados del partido | `diagramas/ED-01-estados-partido.png` | Recomendado |
| Wireframes | `UI-01`, `UI-02`, `UI-03` | Recomendado |

---

## 3. Reglas que no se pueden romper

1. **Nada de IA para diagramas.** No se permite Mermaid, PlantUML, Graphviz, scripts ni imágenes generadas.
2. **Nada de diagramas copiados.** Deben representar este proyecto.
3. **Coherencia total:** los nombres deben coincidir con `database/01_schema.sql`, `backend-py/app/` y `docs/04-api.md`.
4. **Cada diagrama debe tener su archivo fuente editable.**
5. **Cada integrante debe poder explicar los diagramas que presenta.**

> El archivo `../../docs/09-activity-create-match.md` contiene un diagrama Mermaid de referencia interna. **No se debe entregar como diagrama del Data Room.** Hay que redibujarlo a mano y exportarlo como `DA-01-actividad-crear-partido.png`.

---

## 4. Checklist del punto 7

- [x] Arquitectura documentada.
- [x] Patrones y decisiones justificadas.
- [x] Modelo de datos descrito.
- [x] Diseño de interfaces descrito.
- [x] Especificación de cada diagrama.
- [ ] Diagrama de casos de uso.
- [ ] Diagrama de clases.
- [ ] Diagramas de secuencia.
- [ ] Diagramas de actividad.
- [ ] Diagrama de componentes.
- [ ] Modelo relacional.
- [ ] Diagrama de arquitectura/despliegue.
- [ ] Capturas reales de interfaz.
- [ ] Revisión de coherencia entre todos los diagramas.
