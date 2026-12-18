# Evidencias de calidad y seguridad

**Fecha de captura:** 2026-12-13  
**Entorno:** http://13.59.94.133  
**Tipo:** evidencia real del despliegue propio, sin datos de terceros.

---

## 1. Archivos

| Archivo | Contenido | Comando de origen |
|---|---|---|
| `cabeceras-http-2026-12-13.txt` | Cabeceras de `/`, asset inexistente y API inexistente | `curl.exe -s -I <url>` |
| `estado-despliegue-2026-12-13.txt` | `/api/health` y `/api/public/stats` | `curl.exe -s <url>` |
| `simulacion-2026-12-13.txt` | Acceso sin token, escalamiento, token manipulado, SQLi y credenciales inválidas | `curl.exe` contra `/api` |

---

## 2. Interpretación

### 2.1 Cabeceras

Se verificó:

- `Server: nginx` sin número de versión.
- `Content-Security-Policy` con `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'` y `script-src 'self'`.
- `X-Content-Type-Options: nosniff`.
- `X-Frame-Options: DENY`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy: camera=(self), geolocation=(), microphone=()`.

Las cabeceras aparecen en la SPA, en un asset inexistente (404) y en una ruta de API inexistente (404).

### 2.2 Estado

- `/api/health`: `status: ok`, `version: 2.0.0`, `environment: production`, `database: up`.
- `/api/public/stats`: 36 jugadores, 16 partidos, 32 goles, 4 clanes y 2 torneos.

### 2.3 Simulación

| Caso | Resultado |
|---|---|
| Sin token a `/admin/users` | `401 AUTH_REQUIRED` |
| Jugador a `/admin/users` | `403 FORBIDDEN` |
| JWT alterado en `/auth/me` | `401 TOKEN_INVALID` |
| Payload SQLi en login | `422 VALIDATION_ERROR` |
| Credenciales inválidas | `401 INVALID_CREDENTIALS` |
| Ruta inexistente | `404` |

No se modificaron datos de negocio. No se realizaron ataques de denegación de servicio.

---

## 3. Integridad de la evidencia

Hashes SHA-256 al 2026-12-13:

```text
DC8CE91B4307FE28FE4F6D46C4C985F1EB58B1FA75953F2EB304126393305D09  cabeceras-http-2026-12-13.txt
764B76E3A2500AAC735E1D5FC69F8E4850952E6A124C52C447597BCD92EA4C8F  estado-despliegue-2026-12-13.txt
F06EB9C3C56A05A8C5C6AE4585BB74F036A8AF344880C44DCA37AFB630E94B5E  simulacion-2026-12-13.txt
```

Si los archivos se actualizan, recalcular los hashes y anotar la nueva fecha.

---

## 4. Evidencia pendiente

| Evidencia | Acción |
|---|---|
| Informe ZAP HTML/JSON | Exportar desde ZAP y guardar como `zap-baseline-AAAA-MM-DD.html` |
| Capturas de pantalla | Guardar en `../../08-desarrollo-modulos/capturas/` |
| Resultado de la suite | Captura de consola `108/108` |
| Resultado Selenium | Captura de consola `1/1` |
| Video | Enlazar `../../../tests/selenium/artifacts/full-flow-20261205-124028.mp4` |
| Restauración de backup | Registrar prueba y fecha |

---

## 5. Reglas

- No editar los archivos de evidencia después de la captura.
- No incluir tokens, contraseñas ni datos personales.
- No presentar capturas de otro entorno como si fueran del despliegue.
- Si se repite una prueba, crear un archivo con la nueva fecha.
- Mantener los hashes junto a los archivos.
