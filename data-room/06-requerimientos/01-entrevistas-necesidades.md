# Entrevistas, preguntas y necesidades

**Proyecto:** Futgool Player App — CHIEKURO  
**Documento:** levantamiento de requerimientos  
**Versión:** 1.0  
**Estado:** instrumento y análisis listos; **registro de respuestas pendiente de completar con la entrevista real**.

> **Advertencia de honestidad:** este documento no declara que la entrevista ya ocurrió. Contiene el guion, el acta y la matriz de análisis para que el equipo registre una conversación efectivamente realizada. Las respuestas marcadas como *hipótesis de trabajo* provienen del alcance implementado y del informe CHIEKURO; deben confirmarse, corregirse o descartarse con el cliente. No se deben presentar como transcripción literal.

---

## 1. Objetivo

Identificar las necesidades del cliente y de los usuarios de la comunidad de fútbol, justificar el alcance de Futgool y obtener la información necesaria para redactar requerimientos funcionales, no funcionales e historias de usuario verificables.

---

## 2. Fuentes de información

| Fuente | Tipo | Uso | Estado |
|---|---|---|---|
| Informe CHIEKURO | Documento académico | Contexto, arquitectura objetivo y alcance inicial | Disponible |
| Prototipo funcional desplegado | Observación directa | Verificación de lo realmente implementado | Disponible en http://13.59.94.133 |
| Entrevista con el cliente | Fuente primaria | Necesidades, prioridades y validación | **Pendiente de registrar** |
| Pruebas de aceptación internas | Evidencia técnica | Confirmar comportamiento y límites | Disponible en `09-calidad-seguridad/` |

---

## 3. Mapa de interesados

| Interesado | Rol en el negocio | Necesidad general | Influencia |
|---|---|---|---|
| Organización deportiva / administrador de liga | Cliente | Ordenar la operación, reducir planillas manuales y tener trazabilidad | Alta |
| Jugador | Usuario final | Encontrar partidos, inscribirse, construir historial y participar en comunidad | Alta |
| Árbitro | Usuario operativo | Recibir partidos asignados, validar eventos y controlar asistencia | Media |
| Líder de clan | Usuario comunitario | Gestionar miembros, publicar y desafiar a otros clanes | Media |
| Organizador de torneo | Usuario operativo | Inscribir equipos, generar fixture y consultar tabla | Media |
| Docente / evaluador | Verificador | Comprobar coherencia entre requerimientos, diseño, código y pruebas | Alta |

---

## 4. Guion de entrevista semiestructurada

**Duración estimada:** 40–50 minutos.  
**Modalidad:** presencial o videollamada, con consentimiento para registrar.  
**Regla:** preguntar por hechos y ejemplos concretos, no por soluciones tecnológicas.

### 4.1 Apertura

1. ¿Cómo se organiza hoy la comunidad o liga de fútbol?
2. ¿Quiénes participan en la operación diaria y qué responsabilidad tiene cada uno?
3. ¿Qué herramientas usan actualmente (planillas, grupos de mensajería, papel, otra app)?

### 4.2 Proceso actual y dolores

4. Descríbanos paso a paso cómo se organiza un partido, desde la convocatoria hasta el resultado.
5. ¿Dónde se pierde más tiempo o se producen errores?
6. ¿Qué pasa cuando hay más jugadores que cupos?
7. ¿Cómo se confirma la asistencia y cómo se evita que alguien entre sin estar inscrito?
8. ¿Cómo se registran goles, tarjetas y resultados? ¿Quién los valida?
9. ¿Cómo se calculan las estadísticas y la reputación de un jugador?
10. ¿Cómo se organizan los torneos y quién administra los equipos?

### 4.3 Comunidad y competencia

11. ¿Existen clanes, equipos estables o comunidades? ¿Cómo funcionan?
12. ¿Qué problemas aparecen al coordinar desafíos entre clanes?
13. ¿Qué información debería ser pública y cuál debería quedar restringida?

### 4.4 Roles y seguridad

14. ¿Qué debe poder hacer un jugador, un árbitro y un administrador?
15. ¿Quién puede modificar un resultado o un evento?
16. ¿Qué haría si una persona entra a una cuenta ajena o manipula un QR?
17. ¿Qué datos personales se necesitan y cuáles no se deberían pedir?

### 4.5 Prioridad y aceptación

18. Si solo pudiéramos entregar tres funciones, ¿cuáles serían imprescindibles?
19. ¿Qué resultado mediría el éxito del sistema en tres meses?
20. ¿Qué condición haría que el cliente rechazara la entrega?
21. ¿Qué funciones quedan fuera del alcance de este semestre?
22. ¿Quién valida la entrega y qué evidencia necesita para firmar?

### 4.6 Cierre

23. ¿Hay algo que no hayamos preguntado y que sea importante?
24. ¿Podemos mostrar un prototipo y registrar sus observaciones en una segunda reunión?

---

## 5. Acta de entrevista

| Campo | Registro |
|---|---|
| Fecha | `[COMPLETAR AAAA-MM-DD]` |
| Hora de inicio / término | `[COMPLETAR]` |
| Modalidad | `[Presencial / Videollamada / Otro]` |
| Entrevistador(es) | `[COMPLETAR nombre(s)]` |
| Representante del cliente | `[COMPLETAR nombre, cargo y organización]` |
| Otros participantes | `[COMPLETAR]` |
| Consentimiento para registrar | `[Sí / No] — [medio: audio, acta, captura]` |
| Archivo de evidencia | `[COMPLETAR ruta o enlace]` |

### Resumen ejecutivo de la conversación

`[COMPLETAR: 5 a 10 líneas con las ideas principales, en palabras del equipo. No copiar respuestas inventadas.]`

### Acuerdos y compromisos

| N.º | Acuerdo | Responsable | Fecha comprometida | Estado |
|---|---|---|---|---|
| 1 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` | `[Pendiente/Hecho]` |
| 2 | `[COMPLETAR]` | `[COMPLETAR]` | `[COMPLETAR]` | `[Pendiente/Hecho]` |

### Firma de conformidad de la reunión

| Nombre | Cargo | Firma | Fecha |
|---|---|---|---|
| `[COMPLETAR]` | `[COMPLETAR]` |  |  |
| `[COMPLETAR]` | `[COMPLETAR]` |  |  |

---

## 6. Registro de preguntas y respuestas

> Completar la columna **Respuesta registrada** con lo que diga el cliente. La columna **Necesidad derivada** es un análisis del equipo y debe validarse.

| ID | Pregunta | Respuesta registrada | Necesidad derivada | RF asociado |
|---|---|---|---|---|
| P-01 | ¿Cómo se organiza hoy la operación? | `[COMPLETAR]` | Centralizar la operación en un solo sistema | RF-10, RF-32 |
| P-02 | ¿Dónde se pierde tiempo o se producen errores? | `[COMPLETAR]` | Evitar planillas paralelas y datos duplicados | RF-13, RF-14 |
| P-03 | ¿Cómo se maneja el exceso de jugadores? | `[COMPLETAR]` | Lista de espera automática | RF-13 |
| P-04 | ¿Cómo se confirma la asistencia? | `[COMPLETAR]` | Asistencia con QR y validación de roles | RF-14, RF-19 |
| P-05 | ¿Quién registra y valida los eventos? | `[COMPLETAR]` | Flujo de eventos pendientes y validación arbitral | RF-18 |
| P-06 | ¿Cómo se calculan estadísticas y reputación? | `[COMPLETAR]` | Estadísticas derivadas de eventos validados y ratings | RF-08, RF-20 |
| P-07 | ¿Cómo funcionan los torneos? | `[COMPLETAR]` | Torneos con equipos, fixture y tabla | RF-21 a RF-25 |
| P-08 | ¿Cómo se coordinan los clanes? | `[COMPLETAR]` | Clanes con muro, miembros y desafíos | RF-26 a RF-29 |
| P-09 | ¿Qué debe poder hacer cada rol? | `[COMPLETAR]` | Tres roles con permisos verificados en backend | RF-37 |
| P-10 | ¿Quién puede modificar resultados? | `[COMPLETAR]` | Solo árbitro asignado o administrador | RF-18, RF-37 |
| P-11 | ¿Qué datos personales se necesitan? | `[COMPLETAR]` | Pedir solo ficha deportiva y datos mínimos | RNF-14 |
| P-12 | ¿Qué es imprescindible? | `[COMPLETAR]` | Priorizar partidos, asistencia y resultados | RF-10 a RF-20 |
| P-13 | ¿Qué mide el éxito? | `[COMPLETAR]` | Menos tiempo de gestión y menos errores | RNF-09 |
| P-14 | ¿Qué condición rechazaría la entrega? | `[COMPLETAR]` | Fallas de permisos, datos inconsistentes o pérdida de información | RNF-01 a RNF-07 |
| P-15 | ¿Qué queda fuera del alcance? | `[COMPLETAR]` | Pagos, correo transaccional, app móvil nativa | Sección 9 |

---

## 7. Identificación de necesidades

| ID | Necesidad | Problema que resuelve | Evidencia | Prioridad | Requerimientos |
|---|---|---|---|---|---|
| N-01 | Centralizar la gestión de partidos | Convocatorias dispersas y cupos poco claros | Entrevista + observación | Alta | RF-10 a RF-15 |
| N-02 | Confirmar asistencia sin fraude | Suplantación o ingresos no registrados | Entrevista + riesgo identificado | Alta | RF-14, RF-19 |
| N-03 | Validar resultados con autoridad | Resultados cargados por cualquier usuario | Entrevista + reglas del negocio | Alta | RF-18, RF-37 |
| N-04 | Construir historial deportivo | Estadísticas dispersas o manuales | Entrevista + prototipo | Alta | RF-08, RF-20 |
| N-05 | Organizar torneos sin planillas | Fixture y tabla calculados a mano | Entrevista + prototipo | Media | RF-21 a RF-25 |
| N-06 | Dar comunidad a los jugadores | Coordinación informal en mensajería | Entrevista + prototipo | Media | RF-26 a RF-29 |
| N-07 | Diferenciar responsabilidades | Todos podían hacer todo | Entrevista + análisis de riesgo | Alta | RF-37 |
| N-08 | Tener trazabilidad de acciones sensibles | No había registro de cambios | Entrevista + auditoría | Alta | RF-40 |
| N-09 | Reducir la carga administrativa | Tareas repetitivas y errores de conteo | Entrevista + métricas | Media | RF-32, RF-35 |
| N-10 | Proteger datos y cuentas | Contraseñas débiles o accesos indebidos | Entrevista + OWASP | Alta | RF-02, RF-05, RNF-01 |
| N-11 | Consultar información rápido | Búsquedas manuales en listas largas | Observación del prototipo | Media | RF-07, RF-09, RF-30 |
| N-12 | Operar desde el navegador | Instalaciones y dispositivos heterogéneos | Entrevista + restricción técnica | Media | RNF-09, RNF-11 |

---

## 8. Hipótesis de trabajo (a validar)

Estas afirmaciones se derivan del alcance implementado y del informe CHIEKURO. **No son respuestas de la entrevista**; sirven para preparar la conversación y deben confirmarse:

| Hipótesis | Qué validar con el cliente | Si se confirma | Si se rechaza |
|---|---|---|---|
| El cliente necesita reducir el tiempo de organización de partidos | Tiempo actual por partido y número de personas involucradas | Mantener RF-10 a RF-15 | Reducir alcance o priorizar otra función |
| La validación arbitral es indispensable | Quién tiene autoridad sobre el resultado | Mantener RF-18 y RF-37 | Ajustar flujo de validación |
| Los QR resuelven la asistencia | Si el cliente usa QR o prefiere lista manual | Mantener RF-19 | Reemplazar por check-in simple |
| Los clanes son una necesidad real | Si existen grupos estables y desafíos | Mantener RF-26 a RF-29 | Pasar a mejora futura |
| El asistente en lenguaje natural aporta valor | Si el cliente lo usaría o prefiere filtros | Mantener RF-30 | Pasar a mejora futura |

---

## 9. Fuera del alcance identificado

- Pagos, cobros o suscripciones.
- Correo transaccional, verificación de email y recuperación de contraseña.
- Aplicación móvil nativa.
- Subida de imágenes o documentos.
- Federación con sistemas externos.
- Alta disponibilidad multi-zona y soporte 24/7.

---

## 10. Evidencia a adjuntar

- [ ] Acta firmada o captura de la reunión.
- [ ] Audio o video, si el cliente autorizó.
- [ ] Correos o mensajes de confirmación.
- [ ] Fotos del proceso actual (planillas, pizarras, grupos).
- [ ] Versión del prototipo mostrada durante la entrevista.

---

## 11. Checklist de este documento

- [ ] La entrevista fue realizada y está fechada.
- [ ] Las respuestas son literales o están parafraseadas con fidelidad.
- [ ] Cada necesidad tiene evidencia y prioridad.
- [ ] Cada necesidad se relaciona con al menos un RF.
- [ ] Las hipótesis están marcadas como tales y fueron validadas o descartadas.
- [ ] El cliente autorizó el uso de la evidencia.
- [ ] No se atribuyen frases al cliente que no haya dicho.
