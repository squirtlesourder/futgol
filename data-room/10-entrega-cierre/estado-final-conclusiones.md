# Estado final, conclusiones y recomendaciones

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Fecha de corte:** 2026-12-13  
**Entorno evaluado:** http://13.59.94.133

> Este documento declara con honestidad qué está terminado, qué está limitado y qué falta. No se presentan como completas las actividades sin evidencia.

---

## 1. Estado final por módulo

| Módulo | Estado | Qué funciona | Límite conocido |
|---|---|---|---|
| M01 Autenticación y sesión | Terminado | Registro, login, refresh rotativo, logout, cambio de contraseña, rate limit | Sin MFA ni recuperación de contraseña |
| M02 Perfiles y directorio | Terminado | Ficha, búsqueda, filtros, paginación, comparador | Sin subida de imágenes |
| M03 Partidos e inscripciones | Terminado | CRUD, filtros, inscripción, lista de espera, estados | Sin notificaciones |
| M04 Equipos y balanceo | Terminado | Equipos manuales y balanceo heurístico explicable | No es optimizador global |
| M05 Eventos y validación | Terminado | Eventos pendientes, validación, bloqueo de finalización | Sin acta PDF |
| M06 Reputación y estadísticas | Terminado | Ratings, promedio, evolución y H2H | Sin moderación de comentarios |
| M07 Torneos | Terminado | Liga/eliminación, fixture, tabla y bloqueo | Sin programación automática de fechas |
| M08 Clanes y comunidad | Terminado | Miembros, roles, muro y desafíos | Sin chat en tiempo real |
| M09 Asistencia QR | Terminado | Generación, hash, un solo uso, expiración, revocación y bitácora | Cámara limitada a localhost/HTTPS |
| M10 Asistente Chieku | Terminado | Consultas de solo lectura con fallback | Depende de proveedor externo; precisión no garantizada |
| M11 Administración y auditoría | Terminado | Dashboard por rol, usuarios, roles, auditoría y QR | Sin alertas en tiempo real |
| M12 Frontend y experiencia | Terminado | 18 pantallas, responsive, estados y accesibilidad básica | Bundle principal grande; sin pruebas de componentes |
| M13 Datos y despliegue | Parcial | 21 tablas, 4 vistas, nginx, systemd y RDS | HTTPS/HSTS pendiente; una EC2 y RDS Single-AZ |

---

## 2. Evidencia de cierre

| Evidencia | Resultado | Ubicación |
|---|---|---|
| Health del despliegue | `status: ok`, `database: up`, versión 2.0.0 | `../09-calidad-seguridad/evidencias/estado-despliegue-2026-12-13.txt` |
| Estadísticas públicas | 36 jugadores, 16 partidos, 32 goles, 4 clanes, 2 torneos | Igual que el health |
| Cabeceras de seguridad | CSP, nosniff, DENY, Referrer-Policy, Permissions-Policy, `Server: nginx` | `../09-calidad-seguridad/evidencias/cabeceras-http-2026-12-13.txt` |
| Suite de integración | 108/108 aserciones | `../09-calidad-seguridad/02-casos-resultados.md` |
| Selenium humo | 1/1 | `tests/selenium/` |
| Selenium recorrido completo | 1/1, video 2:10 | `tests/selenium/artifacts/full-flow-20261205-124028.mp4` |
| Simulación de acceso | 401/403/401/422/401 | `../09-calidad-seguridad/evidencias/simulacion-2026-12-13.txt` |
| Build de producción | Correcto | `frontend/dist` |

---

## 3. Pendientes críticos antes de una entrega definitiva

| Pendiente | Impacto | Acción |
|---|---|---|
| Entrevista formal con el cliente | Requerimiento del punto 6 sin evidencia | Realizar y adjuntar acta |
| Validación firmada | Requerimiento del punto 6 | Mostrar el sistema y firmar |
| Diagramas UML y relacional | Requerimiento del punto 7 | Dibujar a mano y exportar |
| Capturas reales | Requerimiento del punto 8 | Tomar según la lista |
| Responsables por módulo | Requerimiento del punto 8 | Completar la matriz |
| Repositorio GitHub | Requerimiento del punto 8 | Publicar y enlazar |
| Informe ZAP | Requerimiento del punto 9 | Exportar HTML/JSON |
| HTTPS/HSTS | Seguridad y producción | Dominio + Certbot |
| Acta de entrega | Cierre del punto 10 | Completar y firmar |

---

## 4. Conclusiones

### 4.1 Sobre el producto

1. **El alcance funcional se cumplió.** Los trece módulos cubren autenticación, perfiles, partidos, equipos, eventos, reputación, torneos, clanes, QR, asistente, administración, interfaz y despliegue.
2. **La seguridad se aplica en el backend.** La simulación del 2026-12-13 confirmó 401 sin token, 403 con rol insuficiente, 401 con token manipulado y 422 ante un payload de inyección, sin errores 500.
3. **La integridad de datos está protegida.** Restricciones, unicidad, transacciones y vistas evitan duplicados y estadísticas huérfanas.
4. **La experiencia es coherente.** La interfaz cambia por rol, tiene estados de carga, error y vacío, y se adapta a escritorio y móvil.
5. **La operación es reproducible.** El despliegue está documentado, con health check, systemd, nginx y guía de backups.

### 4.2 Sobre el proceso

1. **La migración de PHP a FastAPI + RDS + JWT** fue una decisión acertada: mejoró la seguridad, el tipado y la mantenibilidad.
2. **La suite de integración de 108 aserciones** dio confianza para refactorizar y desplegar.
3. **Las pruebas E2E con video** demostraron el flujo real de los tres roles, más allá de la API.
4. **La documentación por capas** permitió separar requerimientos, diseño, desarrollo, calidad y entrega.
5. **La honestidad documental** evitó declarar pruebas, diagramas o firmas que no existen.

### 4.3 Sobre las limitaciones

1. **No hay pruebas unitarias.** La base es integración y E2E acotado. Es una deuda técnica declarada.
2. **No hay CI/CD.** Las regresiones se detectan al ejecutar manualmente la suite y el build.
3. **HTTPS está pendiente.** El tráfico de la demo no está cifrado.
4. **La arquitectura no es de alta disponibilidad.** Una sola EC2 y RDS Single-AZ implican un punto único de fallo.
5. **La cobertura de seguridad es acotada.** ZAP y las simulaciones no reemplazan un pentest formal.

---

## 5. Recomendaciones y mejoras futuras

### 5.1 Corto plazo

| Mejora | Beneficio | Esfuerzo |
|---|---|---|
| Dominio + Certbot + HSTS | Cifrado y confianza | Bajo |
| Exportar y adjuntar ZAP | Evidencia de seguridad | Bajo |
| Repositorio GitHub con historial | Trazabilidad y colaboración | Bajo |
| Capturas y diagramas | Completitud del Data Room | Medio |
| Reimportar el seed antes de la demo | Datos limpios | Bajo |

### 5.2 Mediano plazo

| Mejora | Beneficio |
|---|---|
| Pruebas unitarias de servicios | Aislamiento de fallos |
| CI con suite, build y análisis | Detección temprana de regresiones |
| `pip-audit`, `npm audit` y `bandit` | Dependencias y código más seguros |
| Cookies `HttpOnly` para el refresh | Menor impacto de XSS |
| Code splitting del bundle | Mejor carga inicial |
| Alertas sobre 403/429/QR inválidos | Detección de abuso |

### 5.3 Largo plazo

| Mejora | Beneficio |
|---|---|
| ALB + Multi-AZ + Auto Scaling | Alta disponibilidad |
| Monitoreo centralizado (CloudWatch) | Observabilidad |
| MFA para administradores | Protección de cuentas privilegiadas |
| Recuperación de contraseña y verificación de correo | Autoservicio seguro |
| Notificaciones y chat en tiempo real | Mejor coordinación |
| Aplicación móvil o PWA | Uso en cancha |
| Moderación de comentarios y sanciones | Comunidad más sana |

---

## 6. Lecciones aprendidas

1. **La seguridad no se delega a la interfaz.** Ocultar un botón no protege un endpoint.
2. **Los tokens deben rotar y revocarse.** Un refresh reutilizable amplía el daño de un robo.
3. **Las reglas de negocio pertenecen al servidor.** La finalización con eventos pendientes lo demostró.
4. **Las restricciones de base de datos son una red de seguridad.** No reemplazan la validación, pero evitan inconsistencias.
5. **La evidencia debe capturarse en el momento.** Corregir sin guardar el informe deja un hueco.
6. **Documentar los límites es parte de la calidad.** Es mejor declarar lo que falta que simular lo que no existe.
7. **La reproducibilidad vale más que la improvisación.** Una guía de instalación y un health check ahorran horas.

---

## 7. Declaración final

El proyecto **Futgool Player App** se entrega como una aplicación funcional, desplegada y documentada, con evidencia real de pruebas de integración, recorrido E2E, cabeceras de seguridad y simulaciones controladas.

Se declaran explícitamente como pendientes la entrevista y validación formal del cliente, los diagramas manuales, las capturas de pantalla, el repositorio GitHub, el informe ZAP y HTTPS/HSTS.

El equipo asume la responsabilidad de completar estos puntos antes de la entrega definitiva y de poder explicar cada artefacto en la defensa.

---

## 8. Checklist de cierre

- [x] Estado final por módulo.
- [x] Evidencia de cierre.
- [x] Pendientes críticos declarados.
- [x] Conclusiones del producto.
- [x] Conclusiones del proceso.
- [x] Limitaciones honestas.
- [x] Recomendaciones a corto, mediano y largo plazo.
- [x] Lecciones aprendidas.
- [ ] Firma del acta de entrega.
- [ ] Validación final del cliente.
