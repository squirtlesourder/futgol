# Protocolo de respuesta ante incidentes y simulaciones

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha:** 2026-12-13  
**Alcance:** incidentes de seguridad y privacidad en el entorno académico autorizado.

> Las simulaciones de este documento se ejecutaron únicamente contra el despliegue propio (`http://13.59.94.133`), con datos demo y sin acciones destructivas. No se realizaron ataques a terceros ni pruebas de denegación de servicio.

---

## 1. Objetivo

Definir cómo detectar, contener, erradicar y aprender de un incidente de seguridad, y demostrar que el equipo puede ejecutar simulaciones controladas en un entorno autorizado.

---

## 2. Roles del equipo de respuesta

> Completar con nombres reales. Si el equipo es pequeño, una persona puede cubrir varios roles, pero debe declararse.

| Rol | Responsabilidad | Integrante |
|---|---|---|
| Coordinador de incidente | Dirige la respuesta, decide severidad y comunicación | `[COMPLETAR]` |
| Responsable de seguridad | Analiza causa, contiene y propone remediación | `[COMPLETAR]` |
| Responsable técnico | Aplica cambios en API, base o infraestructura | `[COMPLETAR]` |
| Responsable de comunicación | Informa a usuarios/cliente y documenta | `[COMPLETAR]` |
| Responsable legal/ético | Verifica obligaciones y límites de la simulación | `[COMPLETAR]` |

---

## 3. Clasificación de severidad

| Nivel | Descripción | Ejemplos | Primera respuesta | Resolución objetivo |
|---|---|---|---|---|
| S1 — Crítico | Compromiso total, pérdida de datos o servicio caído | RDS comprometida, acceso admin indebido, borrado masivo | Inmediata | 4 h |
| S2 — Alto | Acceso no autorizado limitado o integridad grave | QR reutilizable, evento validado por usuario indebido, token robado | 1 h | 24 h |
| S3 — Medio | Configuración débil o fuga limitada | CSP ausente, versión de servidor expuesta, error 500 repetido | 4 h | 72 h |
| S4 — Bajo | Hallazgo informativo o mejora | Cabecera menor, texto confuso, advertencia de build | 1 día | Sprint |

---

## 4. Fases del protocolo

### 4.1 Preparación

- Inventario de activos y dependencias.
- Roles y contactos actualizados.
- Acceso a logs, auditoría y backups.
- Entorno de simulación autorizado y aislado.
- Guías de contención y restauración.

### 4.2 Detección

Fuentes:

- Alertas de health check o disponibilidad.
- Logs de API y nginx.
- `audit_logs`, `login_attempts`, `qr_validations`.
- Reporte de usuario o cliente.
- Resultado de ZAP o revisión de dependencias.

### 4.3 Clasificación

- Confirmar si es un incidente real o un falso positivo.
- Asignar severidad S1–S4.
- Designar coordinador.
- Abrir registro `INC-AAAA-NN`.

### 4.4 Contención

- Revocar sesiones y refresh tokens afectados.
- Desactivar cuentas comprometidas.
- Bloquear IP o ruta si corresponde.
- Rotar secretos JWT, claves de IA o credenciales de RDS.
- Aislar la instancia si hay compromiso.
- Preservar evidencia antes de borrar.

### 4.5 Erradicación

- Corregir la causa raíz.
- Aplicar parche y desplegar.
- Verificar que el vector ya no funcione.
- Actualizar reglas y pruebas.

### 4.6 Recuperación

- Restaurar servicio y datos desde backup si fue necesario.
- Verificar integridad y funcionamiento.
- Monitorear durante 24–72 h.
- Confirmar con el cliente.

### 4.7 Lecciones aprendidas

- Reunión post-incidente.
- Causa raíz, impacto, tiempo de detección y resolución.
- Acciones correctivas con responsable y fecha.
- Actualización de pruebas, documentación y controles.

---

## 5. Playbooks

### 5.1 Credenciales comprometidas

1. Revocar todos los refresh tokens del usuario.
2. Forzar cambio de contraseña.
3. Revisar `audit_logs` y `login_attempts`.
4. Notificar al usuario.
5. Rotar secretos si el compromiso es de infraestructura.

### 5.2 Robo de sesión / account takeover

1. Desactivar la cuenta.
2. Revocar tokens.
3. Revisar IP y user-agent de accesos.
4. Restablecer contraseña por canal seguro.
5. Auditar acciones realizadas durante el acceso.

### 5.3 Fraude de QR

1. Revocar el QR afectado.
2. Revisar `qr_validations` y asistencias.
3. Confirmar con el árbitro/organizador.
4. Reemitir códigos si corresponde.
5. Reforzar validación de permisos y estado del partido.

### 5.4 Compromiso de base de datos

1. Aislar RDS y rotar credenciales.
2. Revocar accesos y sesiones.
3. Restaurar desde snapshot verificado.
4. Revisar logs de conexión y auditoría.
5. Notificar según corresponda.

### 5.5 XSS o inyección de contenido

1. Identificar el punto de entrada.
2. Retirar el contenido malicioso.
3. Revisar CSP y escape de salida.
4. Agregar prueba de regresión.
5. Rotar sesiones si hubo robo de tokens.

### 5.6 Fuerza bruta

1. Confirmar el patrón en `login_attempts`.
2. Bloquear IP o cuenta temporalmente.
3. Verificar que el límite de 5/15 min esté activo.
4. Notificar a usuarios afectados si hubo acceso.

### 5.7 Dependencia vulnerable

1. Identificar CVE y versión afectada.
2. Evaluar explotabilidad en el contexto.
3. Actualizar o mitigar.
4. Ejecutar suite y build.
5. Documentar en el registro de errores.

### 5.8 Denegación de servicio

1. Confirmar si es tráfico anómalo o fallo interno.
2. Aplicar rate limiting o bloqueo en nginx.
3. Escalar recursos si es posible.
4. Comunicar estado.
5. Analizar causa y agregar protección.

---

## 6. Evidencia y cadena de custodia

Guardar:

- Fecha y hora (zona horaria).
- IP, user-agent y usuario afectado.
- Request/response relevantes, sin secretos.
- Capturas de logs y auditoría.
- Cambios aplicados y responsable.
- Hash del artefacto si aplica.

No borrar logs ni datos antes de preservar la evidencia. No incluir contraseñas, tokens en claro ni datos personales innecesarios en el informe.

---

## 7. Comunicación

### 7.1 Plantilla interna

```text
INCIDENTE: INC-AAAA-NN
Severidad: S?
Detectado: fecha/hora
Impacto: ...
Acciones tomadas: ...
Estado: contenido / erradicado / recuperado / cerrado
Responsable: ...
Próxima actualización: ...
```

### 7.2 Plantilla al cliente

```text
Estimado cliente:
Detectamos un incidente que afectó [servicio/función] el [fecha].
Hicimos [contención] y [recuperación]. El servicio se encuentra [estado].
Le solicitamos [acción: cambiar contraseña, revisar accesos].
Adjuntamos el detalle y las medidas para evitar recurrencia.
```

---

## 8. Simulaciones en entorno autorizado

### 8.1 Reglas de autorización

- Solo contra el despliegue propio.
- Solo con datos demo.
- Sin denegación de servicio.
- Sin borrar ni alterar datos de negocio.
- Sin atacar servicios de terceros.
- Registrar todo y detener si el servicio se degrada.
- Contar con autorización escrita del responsable del proyecto.

### 8.2 Escenarios planificados

| ID | Escenario | Método | Resultado esperado | ¿Ejecutado? |
|---|---|---|---|---|
| SIM-01 | Acceso sin token | `curl` a `/admin/users` | 401 | Sí |
| SIM-02 | Escalamiento de rol | Login jugador + `/admin/users` | 403 | Sí |
| SIM-03 | Token manipulado | Alterar JWT y llamar `/auth/me` | 401 | Sí |
| SIM-04 | Inyección SQL | Payload en email de login | 422/401, sin 500 | Sí |
| SIM-05 | Credenciales inválidas | Login con cuenta inexistente | 401 | Sí |
| SIM-06 | QR reutilizado | Validar dos veces | 409 | Validado por suite, no en producción |
| SIM-07 | Fuerza bruta | 5 intentos fallidos | 429 | Validado por suite/documentación |
| SIM-08 | XSS en muro | Publicar `<script>` | Contenido escapado | Pendiente de registrar |
| SIM-09 | Sesión expirada | Access inválido + refresh válido | Renovación | Verificado manualmente |
| SIM-10 | Cambio de rol no autorizado | Admin intenta autodegradarse | Rechazo | Validado por suite |

### 8.3 Resultados reales del 2026-12-13

**Entorno:** `http://13.59.94.133/api` (despliegue propio).  
**Evidencia cruda:** `evidencias/simulacion-2026-12-13.txt`.

| ID | Petición | Resultado | Interpretación |
|---|---|---|---|
| SIM-01 | `GET /admin/users` sin token | `401 AUTH_REQUIRED` | La API no expone administración sin sesión |
| SIM-02 | `GET /admin/users` con token de jugador | `403 FORBIDDEN` | El backend impide el escalamiento |
| SIM-03 | `GET /auth/me` con JWT alterado | `401 TOKEN_INVALID` | La firma se valida correctamente |
| SIM-04 | `POST /auth/login` con payload SQLi | `422 VALIDATION_ERROR` | Validación de email; no hay error 500 |
| SIM-05 | `POST /auth/login` con cuenta inexistente | `401 INVALID_CREDENTIALS` | No revela si el correo existe |
| SIM-11 | `GET /ruta-inexistente` | `404` | Manejo controlado de rutas |

### 8.4 Conclusión de las simulaciones

- Los controles de autenticación y autorización responden como se espera.
- No se observaron errores 500 ni trazas internas.
- No se modificaron datos de negocio.
- La simulación se limita a controles de acceso y validación; no es un pentest completo.
- Quedan pendientes: XSS en muro, fuerza bruta en producción y QR replay en un partido de prueba.

---

## 9. Plantilla de registro de incidente

| Campo | Valor |
|---|---|
| ID | `INC-AAAA-NN` |
| Fecha y hora | `[COMPLETAR]` |
| Detectado por | `[COMPLETAR]` |
| Severidad | `[S1/S2/S3/S4]` |
| Activo afectado | `[COMPLETAR]` |
| Descripción | `[COMPLETAR]` |
| Causa raíz | `[COMPLETAR]` |
| Contención | `[COMPLETAR]` |
| Erradicación | `[COMPLETAR]` |
| Recuperación | `[COMPLETAR]` |
| Evidencia | `[COMPLETAR ruta]` |
| Acciones correctivas | `[COMPLETAR]` |
| Responsable | `[COMPLETAR]` |
| Estado | `[Abierto/Contenido/Cerrado]` |

---

## 10. Checklist del protocolo

- [x] Roles definidos (nombres pendientes).
- [x] Severidades y tiempos.
- [x] Fases de respuesta.
- [x] Playbooks por tipo de incidente.
- [x] Evidencia y cadena de custodia.
- [x] Plantillas de comunicación.
- [x] Simulaciones controladas ejecutadas.
- [ ] Completar nombres y contactos.
- [ ] Registrar SIM-06, SIM-07 y SIM-08 con evidencia propia.
- [ ] Probar restauración de backup.
- [ ] Definir alertas y monitoreo.
