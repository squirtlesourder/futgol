"""Graba un video MP4 de la prueba de humo de Jugadores.

Uso:
    python tests/selenium/record_players_smoke.py

Salida:
    tests/selenium/artifacts/players-smoke-<fecha>.mp4
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

# Deja visible el resumen de la página 2 al final del video.
os.environ.setdefault("FUTGOOL_EVIDENCE_PAUSE", "1.5")

import test_players_smoke as smoke  # noqa: E402
from recorder import run  # noqa: E402

if __name__ == "__main__":
    raise SystemExit(run(smoke.PlayersSmokeTest, "players-smoke", evidence_pause=1.5))
