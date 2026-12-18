# Pruebas E2E con Selenium

Dos recorridos sobre un navegador real, sin crear datos de negocio (los inicios de sesión quedan en la auditoría):

| Prueba | Archivo | Qué cubre | Duración |
| --- | --- | --- | --- |
| Humo de Jugadores | `test_players_smoke.py` | Login, 20 tarjetas por página, página 2 y filtros fijos | ~12 s |
| Recorrido completo | `test_full_flow.py` | Landing, jugador, admin y árbitro por toda la app | ~73 s |

El video de entrega se graba con el recorrido completo y ritmo pausado: **~2 min 10 s**.

## Requisitos

- Python 3.10 o superior.
- Google Chrome o Microsoft Edge instalados.
- Selenium 4.6 o superior (incluye Selenium Manager, que descarga el driver solo).

```powershell
python -m pip install -r tests/selenium/requirements.txt
```

## Ejecución

Contra el sitio desplegado:

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
python tests/selenium/test_players_smoke.py
python tests/selenium/test_full_flow.py
```

Contra un entorno local (Vite en `5173` y FastAPI en `8000`), omite la línea de `FUTGOOL_BASE_URL`.

Para ver el navegador en pantalla:

```powershell
$env:FUTGOOL_HEADLESS = "0"
python tests/selenium/test_full_flow.py
```

El recorrido completo recorre, en este orden:

1. Landing pública y login como jugador.
2. Dashboard del jugador.
3. Partidos: búsqueda, filtro por estado y detalle con pestañas.
4. Jugadores: búsqueda, filtro por posición, paginación y ficha.
5. Comparador de dos jugadores.
6. Torneos: equipos, fixture y tabla.
7. Clanes: muro y plantilla.
8. Perfil propio.
9. Administrador: panel, usuarios, auditoría y QR.
10. Árbitro: cabina, partidos asignados y validación QR.

## Variables de entorno

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `FUTGOOL_BASE_URL` | `http://127.0.0.1:5173` | URL del frontend |
| `FUTGOOL_TEST_EMAIL` | `jugador@futgool.cl` | Correo de la cuenta demo |
| `FUTGOOL_TEST_PASSWORD` | `Jugador123!` | Contraseña de la cuenta demo |
| `FUTGOOL_HEADLESS` | `1` | `0` para mostrar el navegador |
| `FUTGOOL_BROWSER` | `chrome` | `chrome` o `edge` |
| `FUTGOOL_TIMEOUT` | `20` / `25` | Segundos de espera explícita |
| `FUTGOOL_STEP_PAUSE` | `0` | Pausa entre pasos del recorrido completo |
| `FUTGOOL_TYPE_DELAY` | `0.03` | Pausa entre teclas al escribir |
| `FUTGOOL_EVIDENCE_PAUSE` | `0` | Pausa final del humo de Jugadores para el video |

## Qué necesita el entorno

- **Más de 20 jugadores.** La prueba valida la página 2; con 20 o menos falla a propósito con un mensaje claro. El seed actual tiene 36.
- **El aviso de bienvenida desaparece.** Se espera a que el toast se cierre antes de pulsar el paginador, porque aparece abajo a la derecha y puede taparlo.

## Dos detalles del navegador

La prueba ya los resuelve, pero conviene saberlos si se copia el patrón:

- **HTTP plano y Chrome 158.** El modo HTTPS-First devuelve `net::ERR_BLOCKED_BY_CLIENT` al abrir un sitio HTTP. Se desactiva con
  `--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable`. Cuando el sitio tenga HTTPS y dominio, este flag deja de ser necesario.
- **Scroll animado.** `base.css` define `scroll-behavior: smooth`. Selenium calcula el punto de clic antes de que termine la animación y lanza
  `ElementClickInterceptedException`. La prueba fija `scrollBehavior = 'auto'` tras el login.

## Doble clic (Windows)

En la raíz del proyecto está `grabar-prueba-selenium.bat`. Al abrirlo:

1. Comprueba Python e instala las dependencias la primera vez.
2. Ejecuta el recorrido completo contra `http://13.59.94.133`.
3. Genera el MP4 y abre la carpeta `tests\selenium\artifacts`.

## Grabar un video de la prueba

Selenium no graba video de escritorio por sí solo (solo en móvil con Appium). El módulo `recorder.py` captura los fotogramas de la página con el protocolo DevTools de Chrome y los convierte en MP4 con el ffmpeg que incluye `imageio-ffmpeg`. No graba el escritorio: solo la pestaña, sin ventanas ni datos de otras aplicaciones.

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"

# Recorrido completo, pausado (~2 min 10 s)
python tests/selenium/record_full_flow.py

# Humo de Jugadores (~14 s)
python tests/selenium/record_players_smoke.py
```

Salidas:

```text
tests/selenium/artifacts/full-flow-20261205-123500.mp4
tests/selenium/artifacts/players-smoke-20261205-121001.mp4
```

- El recorrido completo usa 1,2 s entre pasos y 0,06 s por tecla. Se puede ajustar con `FUTGOOL_STEP_PAUSE` y `FUTGOOL_TYPE_DELAY`.
- Corre la misma prueba y genera el video aunque alguna aserción falle (sirve como evidencia del fallo).
- El video queda a 15 fps, H.264 y resolución del viewport (1422×748 con la ventana de 1440×900).
- El humo de Jugadores mantiene 1,5 s el resumen `Mostrando 21-36 de 36` al final; se controla con `FUTGOOL_EVIDENCE_PAUSE` (0 lo desactiva).
- Requiere `websocket-client` e `imageio-ffmpeg`, ya incluidos en `requirements.txt`.

Si prefieres grabar el escritorio completo con OBS o la Barra de juegos de Windows, ejecuta la prueba con `FUTGOOL_HEADLESS=0` y graba mientras corre. La ventaja del script es que no depende de la resolución ni de lo que haya en pantalla.

### Video para el pitch comercial

`record_pitch.py` no es una prueba: es un guion de venta de cinco momentos (panel del jugador, partido lleno con lista de espera, equipos balanceados, QR válido y rechazo del reutilizado, tabla del torneo). Corre con Edge o Chrome y el grabador admite ahora:

- `FUTGOOL_VIDEO_FPS` (por defecto 15; para el pitch se usó 24).
- `FUTGOOL_VIDEO_MAX_FRAME_SECONDS` (por defecto 2,5; para el pitch se usó 6).
- `FUTGOOL_VIDEO_SCALE` (p. ej. `1280:720`; normaliza a dimensiones pares con relleno mínimo).
- `FUTGOOL_VIDEO_MAX_WIDTH` / `FUTGOOL_VIDEO_MAX_HEIGHT` (por defecto 1440/900).
- `FUTGOOL_PITCH_OUT` (carpeta de salida) y `FUTGOOL_PITCH_TYPE_DELAY` (ritmo al escribir).

```powershell
$env:FUTGOOL_BASE_URL = "http://13.59.94.133"
$env:FUTGOOL_BROWSER = "edge"
$env:FUTGOOL_HEADLESS = "1"
$env:FUTGOOL_VIDEO_FPS = "24"
$env:FUTGOOL_VIDEO_MAX_FRAME_SECONDS = "6"
$env:FUTGOOL_VIDEO_SCALE = "1280:720"
python tests\selenium\record_pitch.py
```

Salida: `tests/selenium/artifacts/pitch-<fecha>.mp4` (~2 min 28 s, 1280×720, sin audio). El guion de narración, las marcas de tiempo y los costos de operación están en el Escritorio: `Guion-Demo-Futgool-Pitch.docx`.

## Resultado esperado

```text
test_login_pagination_and_sticky_filters ... ok
----------------------------------------------------------------------
Ran 1 test in 12.456s

OK
```

```text
test_full_flow (recorder.run.<locals>.Recording.test_full_flow) ... ok
----------------------------------------------------------------------
Ran 1 test in 127.937s

OK
Video: ...\artifacts\full-flow-20261205-124028.mp4 (4.5 MB, 743 fotogramas)
```

## Selectores usados

Se apoyan en estructura y textos estables, no en clases generadas por el bundler:

- `input[type='email']` y `input[type='password']` en el login.
- Enlace `a[href='/app/players']` de la barra lateral.
- `.player-grid`, `.pagination__summary`, `.pagination__page` y `.pagination__page--active`.
- `.page--sticky-filters .filters` para comprobar el `position: sticky`.

Si se renombra alguno de esos contenedores en el frontend, hay que actualizar el test.
