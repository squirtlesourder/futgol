"""Graba un video MP4 del recorrido completo de Futgool.

Uso:
    python tests/selenium/record_full_flow.py

Salida:
    tests/selenium/artifacts/full-flow-<fecha>.mp4

El video va más pausado que la prueba normal: 1,2 s entre pasos y 0,06 s por
tecla. Se puede ajustar con FUTGOOL_STEP_PAUSE y FUTGOOL_TYPE_DELAY.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

os.environ.setdefault("FUTGOOL_STEP_PAUSE", "1.2")
os.environ.setdefault("FUTGOOL_TYPE_DELAY", "0.06")

import test_full_flow as flow  # noqa: E402
from recorder import run  # noqa: E402

if __name__ == "__main__":
    raise SystemExit(
        run(
            flow.FullFlowTest,
            "full-flow",
            step_pause=1.2,
            type_delay=0.06,
        )
    )
