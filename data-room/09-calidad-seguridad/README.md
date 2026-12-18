# Punto 9 — Calidad y seguridad

**Proyecto:** Futgool Player App — CHIEKURO  
**Versión:** 1.0  
**Estado:** plan, casos, resultados, errores, OWASP, CIA, protocolo y simulaciones documentados.

---

## 1. Documentos

| Documento | Contenido |
|---|---|
| `01-plan-pruebas.md` | Alcance, estrategia, entornos, criterios y riesgos |
| `02-casos-resultados.md` | 60+ casos, resultados y comandos de ejecución |
| `03-errores-correcciones.md` | Errores, hallazgos ZAP, causas y evidencias |
| `04-owasp.md` | OWASP Top 10:2021 y ASVS selectivo |
| `05-cia.md` | Confidencialidad, integridad y disponibilidad |
| `06-incidentes.md` | Protocolo, playbooks y simulaciones |
| `evidencias/` | Cabeceras, health, simulación y hashes |

---

## 2. Resultados principales

| Prueba | Resultado |
|---|---|
| Integración API + MySQL | 108/108 aserciones |
| Selenium humo | 1/1 |
| Selenium recorrido completo | 1/1; video 2:10 |
| Verificación manual | 12 rutas sin errores de consola |
| Cabeceras | CSP y headers presentes |
| Simulación de acceso | 401/403/422 según caso |
| Build | Correcto |

---

## 3. Controles de seguridad destacados

- bcrypt coste 12.
- Access JWT de 30 min + refresh rotativo de 7 días.
- Autorización en backend por rol, propiedad y estado.
- Consultas SQL parametrizadas.
- Límite de 5 intentos de login por 15 min.
- QR de un solo uso con hash SHA-256.
- Auditoría de acciones sensibles.
- CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy` y `Permissions-Policy`.
- `Server: nginx` sin versión.
- Errores sin trazas internas.

---

## 4. Brechas declaradas

| Brecha | Impacto | Acción |
|---|---|---|
| HTTPS/HSTS pendiente | Tráfico sin cifrar | Dominio + Certbot |
| Informe ZAP no adjunto | Evidencia incompleta | Exportar HTML/JSON |
| Sin pruebas unitarias | Menor aislamiento | Agregar unitarias |
| Sin pruebas de carga | Rendimiento desconocido | Prueba de concurrencia |
| Sin alertas centralizadas | Detección tardía | CloudWatch o colector |
| Una EC2 / RDS Single-AZ | Sin alta disponibilidad | ALB + Multi-AZ |
| Tokens en `localStorage` | Riesgo ante XSS | Evaluar cookie `HttpOnly` |

---

## 5. Checklist del punto 9

- [x] Plan de pruebas.
- [x] Casos de prueba.
- [x] Resultados.
- [x] Registro de errores.
- [x] Evidencias de correcciones.
- [x] Seguridad implementada.
- [x] OWASP.
- [x] CIA.
- [x] Protocolo de incidentes.
- [x] Simulaciones controladas.
- [ ] Informe ZAP adjunto.
- [ ] Pruebas de carga.
- [ ] Pruebas unitarias.
- [ ] HTTPS/HSTS.
