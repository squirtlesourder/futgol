# -*- coding: utf-8 -*-
"""Genera en el Escritorio el guion de la demo en video para el pitch de Futgool.

Solo texto y tablas (sin imagenes ni diagramas). La fuente es el propio texto
Markdown incrustado, renderizado con el mismo pipeline de build_entregables.
"""
from __future__ import annotations

import sys
from pathlib import Path

from bs4 import BeautifulSoup
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

import build_entregables as B

DESKTOP = Path.home() / "OneDrive" / "Escritorio"
OUT = DESKTOP / "Guion-Demo-Futgool-Pitch.docx"

MD = r"""
# Guion de la demo en video

**Archivo del video:** `Demo-Futgool-Pitch.mp4` · **Duración:** 2 min 28 s · **Formato:** 1280 × 720, 24 fps, H.264 (yuv420p, perfiles estándar), sin audio audible (pista silenciosa para compatibilidad).

**Cómo se obtuvo:** se grabó ejecutando `tests/selenium/record_pitch.py` contra el entorno desplegado `http://13.59.94.133`. Muestra datos reales del entorno demo (36 jugadores, 16 partidos, 4 clanes y 2 torneos), no una maqueta.

## 1. Cómo encaja en el pitch de 5 minutos

| Bloque | Contenido | Tiempo | Reloj |
|---|---|---|---|
| 1 | Entrada y contexto | 0:25 | 0:00–0:25 |
| 2 | Parte 3 · Producto (3 imágenes de la app) | 0:35 | 0:25–1:00 |
| 3 | Parte 7 · Demo en video (este archivo) | 2:28 | 1:00–3:28 |
| 4 | Parte 8 · Seguridad y confianza | 0:40 | 3:28–4:08 |
| 5 | Cierre y sostenibilidad (Anexo de costos, parte 9) | 0:40 | 4:08–4:48 |
| | **Total** | **4:48** | margen de 12 s |

## 2. Guion momento a momento

| Reloj | En pantalla | Dur. | Qué decir |
|---|---|---|---|
| 0:00–0:13 | Portada de Futgool y cifras de la comunidad | 13 s | Futgool es la app que ordena el fútbol amateur: partidos, equipos, torneos, clanes y reputación deportiva en un solo lugar. Hoy la comunidad tiene 36 jugadores, 16 partidos, 4 clanes y 2 torneos en competencia. |
| 0:13–0:34 | Inicio de sesión del jugador y su panel (Inicio) | 21 s | Cada jugador entra con su cuenta y ve su propio panel: partidos, cuántos compañeros tiene por evaluar y su historial. La información sale de la base de datos, no de planillas paralelas. |
| 0:34–0:47 | Lista de partidos y detalle de un partido lleno (12/12 y 2 en espera) | 13 s | El cupo se ve en tiempo real. Este partido está completo: 12 confirmados y 2 en lista de espera, que se activa automáticamente cuando alguien cancela. |
| 0:47–1:04 | Cierre de sesión y entrada del administrador; lista de partidos | 17 s | Ahora entra el administrador: cada rol tiene su propio panel y sus propios permisos. No existe una cuenta que lo puede todo. |
| 1:04–1:18 | Detalle del partido → pestaña Equipos → balanceo: 2 equipos de 6, diferencia 0,00 | 14 s | Desde el mismo partido, el organizador arma los equipos con un clic: la app reparte por rendimiento ajustado y minimiza la diferencia. Resultado: dos equipos de 6, con diferencia cero. Equipos parejos sin discusiones. |
| 1:18–1:36 | Entrada del árbitro → Validar QR → token pegado | 18 s | Después entra el árbitro, con su propia cabina: partidos asignados, planilla y validación por QR. Aquí valida la asistencia de un equipo con un código de un solo uso. |
| 1:36–1:48 | Validación exitosa: equipo Los Cóndores, quién validó y a qué hora | 12 s | Al validar, el sistema marca a los jugadores presentes, registra quién lo validó y a qué hora, e inutiliza el código. Ese QR ya no sirve dos veces. |
| 1:48–2:02 | Segundo intento con el mismo código → Validación rechazada | 14 s | Si alguien intenta reutilizarlo, la app lo rechaza en el acto. Esa es la diferencia entre controlar la asistencia y solo pedir confianza. |
| 2:02–2:13 | Cierre de sesión y entrada del jugador | 11 s | Volvemos al jugador: su cuenta también le muestra cómo va su torneo. |
| 2:13–2:28 | Torneos → Copa CHIEKURO 2026 → pestaña Tabla | 15 s | La tabla se calcula sola: puntos, goles y diferencia. Sin planillas manuales. En resumen: menos trabajo para el organizador, más transparencia para el jugador y datos reales para decidir. Futgool ya está funcionando. |

**Dónde respirar:** los tres cambios de sesión (0:47–1:04, 1:18–1:36 y 2:02–2:13) son los tramos donde puedes callar o decir una sola frase; la narración importante está en los momentos de portada, lista de espera, equipos, QR y tabla.

## 3. Frases que conviene evitar

| No decir | Decir en cambio |
|---|---|
| "La app es 100 % segura" | "El acceso se valida por rol, la asistencia por QR de un solo uso y las acciones sensibles quedan en auditoría." |
| "Está certificada" | "Tenemos pruebas automatizadas: 108 de API y recorridos Selenium; el certificado HTTPS se activa cuando apuntemos el dominio." |
| "Cumple la ley de datos" | "Las contraseñas se guardan con hash y las sesiones se pueden revocar; la verificación formal de cumplimiento queda como trabajo futuro." |
| "Funciona por HTTPS" | "Hoy corre sobre la IP; HTTPS y HSTS se habilitan al apuntar el dominio." |

## 4. Costos de mantener la app encendida (cierre o anexo de la propuesta)

| Componente | Especificación | USD/mes aprox. |
|---|---|---|
| Cómputo | EC2 t3.small (2 vCPU, 2 GB) | 15,0 |
| Disco | EBS 20 GB gp3 | 2,5 |
| Base de datos | RDS PostgreSQL db.t3.micro | 13,0 |
| Almacenamiento | S3 para respaldos y archivos estáticos | 2,5 |
| Red | IP pública elástica y transferencia | 3,5 |
| Respaldos, dominio y monitoreo | Backups RDS, Route 53 y CloudWatch | 1,0–2,0 |
| **Total estimado** | | **≈ 37–40 USD/mes (≈ CLP 35.000–38.000)** |

Estimación con precios de lista bajo demanda en `us-east-1`. Se cubre con 2 planes de organizador o 1 plan de complejo. Va como anexo de la propuesta comercial (parte 9), no en la diapositiva de seguridad.

## 5. Ficha técnica y regrabación

- **Script de la demo:** `futgool-player-app/tests/selenium/record_pitch.py`
- **Grabador:** `tests/selenium/recorder.py` (captura CDP de la pestaña + ffmpeg)
- **Salida de esta toma:** `tests/selenium/artifacts/pitch-20261217-231926.mp4`
- **Comando (PowerShell):**

```
$env:FUTGOOL_BASE_URL="http://13.59.94.133"
$env:FUTGOOL_BROWSER="edge"
$env:FUTGOOL_HEADLESS="1"
$env:FUTGOOL_VIDEO_FPS="24"
$env:FUTGOOL_VIDEO_MAX_FRAME_SECONDS="6"
$env:FUTGOOL_VIDEO_SCALE="1280:720"
python tests\selenium\record_pitch.py
```

- El QR que se valida en el video lo genera el script con la cuenta del árbitro; queda usado al terminar la grabación.
- Para acortar una futura toma, baja los tiempos de `self.hold(...)` en `record_pitch.py`; no cambies los `FUTGOOL_VIDEO_*` para eso.
- La prueba de humo de Selenium (`test_players_smoke.py`) sigue pasando tras los cambios en el grabador.
"""


def main() -> int:
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.2)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)
    B.configure(doc)

    header = section.header.paragraphs[0]
    header.text = "CHIEKURO  ·  Futgool Player App  ·  Pitch comercial"
    header.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in header.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = B.GRAY

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = footer.add_run("Página ")
    r.font.size = Pt(8)
    r.font.color.rgb = B.GRAY
    B.add_field(footer, "PAGE")
    r = footer.add_run(" de ")
    r.font.size = Pt(8)
    r.font.color.rgb = B.GRAY
    B.add_field(footer, "NUMPAGES")
    for run in footer.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = B.GRAY

    html = B.md.convert(MD.strip())
    B.md.reset()
    soup = BeautifulSoup(html, "html.parser")
    for child in soup.children:
        B.render(child, doc)

    doc.core_properties.title = "Guion de la demo en video - Pitch Futgool"
    doc.core_properties.author = "CHIEKURO Software Engineering"
    doc.core_properties.subject = "Pitch comercial Futgool: demo grabada, narración y costos de operación"
    doc.core_properties.comments = "Solo texto y tablas. Sin diagramas ni imágenes."

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    print(f"DOCX generado: {OUT}")
    print(f"Tamaño: {OUT.stat().st_size / 1024:.1f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
