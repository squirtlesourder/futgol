# Diagramas — carpeta de exportación

Esta carpeta debe contener **solo diagramas elaborados manualmente por el equipo**. No se aceptan imágenes generadas por IA ni archivos Mermaid/PlantUML/Graphviz.

---

## 1. Nombres esperados

| Archivo | Contenido |
|---|---|
| `CU-01-casos-uso-general.png` | Casos de uso general |
| `CU-02-casos-uso-jugador.png` | Casos de uso del jugador |
| `CU-03-casos-uso-arbitro.png` | Casos de uso del árbitro |
| `CU-04-casos-uso-admin.png` | Casos de uso del administrador |
| `CL-01-clases-dominio.png` | Diagrama de clases |
| `DS-01-secuencia-login.png` | Login |
| `DS-02-secuencia-refresh.png` | Refresh y revocación |
| `DS-03-secuencia-crear-partido.png` | Creación de partido |
| `DS-04-secuencia-inscripcion.png` | Inscripción y lista de espera |
| `DS-05-secuencia-validar-evento.png` | Validación de evento y finalización |
| `DS-06-secuencia-qr.png` | Generación y validación de QR |
| `DS-07-secuencia-fixture.png` | Generación de fixture |
| `DA-01-actividad-crear-partido.png` | Actividad de creación de partido |
| `DA-02-actividad-validar-qr.png` | Actividad de validación QR |
| `DA-03-actividad-generar-fixture.png` | Actividad de generación de fixture |
| `DC-01-componentes.png` | Componentes |
| `MR-01-modelo-relacional.png` | Modelo relacional |
| `AR-01-arquitectura-despliegue.png` | Arquitectura / despliegue |
| `ED-01-estados-partido.png` | Estados del partido |
| `UI-01-wireframe-dashboard.png` | Wireframe del dashboard |
| `UI-02-wireframe-detalle-partido.png` | Wireframe del detalle de partido |
| `UI-03-wireframe-qr.png` | Wireframe de validación QR |

---

## 2. Archivos fuente

Guardar también los editables en una subcarpeta `fuentes/`:

- `.drawio` para draw.io.
- `.uml` o `.vpp` para StarUML/Visual Paradigm.
- Cualquier otro formato nativo de la herramienta.

Los fuentes permiten demostrar autoría, edits y evolución. No borrarlos.

---

## 3. Formato de exportación

- PNG a 2× o SVG.
- Fondo blanco o transparente.
- Texto legible al 100 %.
- Sin bordes cortados.
- Sin sombras o efectos que dificulten la impresión.
- Una imagen por diagrama, no collages.

---

## 4. Reglas de contenido

- Los nombres de actores, clases, tablas y endpoints deben coincidir con el proyecto.
- Cada relación debe tener cardinalidad.
- Las decisiones y reglas de negocio se anotan al costado o en una leyenda.
- No se inventan módulos, tablas ni funciones.
- No se dibuja alta disponibilidad que no existe.
- El diagrama de despliegue debe indicar que el entorno actual usa HTTP sobre IP y que HTTPS/HSTS está pendiente.

---

## 5. Checklist antes de dar por cerrada la carpeta

- [ ] Todos los diagramas obligatorios están exportados.
- [ ] Los archivos fuente están en `fuentes/`.
- [ ] Los nombres coinciden con la tabla de arriba.
- [ ] No hay archivos Mermaid, PlantUML o Graphviz.
- [ ] No hay imágenes generadas por IA.
- [ ] Cada diagrama fue revisado por al menos dos integrantes.
- [ ] Cada diagrama se puede explicar en la defensa.
- [ ] La coherencia con el código y la base de datos fue verificada.
