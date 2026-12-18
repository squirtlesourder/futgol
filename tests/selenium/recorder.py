"""Grabador de video para las pruebas Selenium de Futgool.

Selenium no graba video de escritorio por sí solo. Este módulo captura los
fotogramas de la pestaña con el protocolo DevTools de Chrome (CDP) y los une
en un MP4 con el ffmpeg que incluye imageio-ffmpeg.

Se usa desde record_players_smoke.py y record_full_flow.py.
"""

from __future__ import annotations

import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.request
from datetime import datetime
from pathlib import Path

import websocket

HERE = Path(__file__).resolve().parent
ARTIFACTS = HERE / "artifacts"

FPS = int(os.getenv("FUTGOOL_VIDEO_FPS", "15"))
MAX_FRAME_SECONDS = float(os.getenv("FUTGOOL_VIDEO_MAX_FRAME_SECONDS", "2.5"))
MIN_FRAME_SECONDS = 0.05
VIDEO_MAX_WIDTH = int(os.getenv("FUTGOOL_VIDEO_MAX_WIDTH", "1440"))
VIDEO_MAX_HEIGHT = int(os.getenv("FUTGOOL_VIDEO_MAX_HEIGHT", "900"))


class CdpRecorder:
    """Captura los fotogramas visibles de la pestaña vía Page.startScreencast."""

    def __init__(
        self,
        driver,
        frames_dir: Path,
        max_width: int | None = None,
        max_height: int | None = None,
    ):
        self.driver = driver
        self.frames_dir = frames_dir
        self.frames: list[tuple[float, Path]] = []
        self.max_width = VIDEO_MAX_WIDTH if max_width is None else max_width
        self.max_height = VIDEO_MAX_HEIGHT if max_height is None else max_height
        self._stop = threading.Event()
        self._ws: websocket.WebSocket | None = None
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        options = self.driver.capabilities.get("goog:chromeOptions") or self.driver.capabilities.get(
            "ms:edgeOptions"
        )
        if not options or "debuggerAddress" not in options:
            raise RuntimeError("El navegador no expuso debuggerAddress; usa Chrome o Edge")
        address = options["debuggerAddress"]
        with urllib.request.urlopen(f"http://{address}/json/list", timeout=10) as response:
            targets = json.load(response)
        page = next(target for target in targets if target["type"] == "page")
        # Chrome escucha en 127.0.0.1; "localhost" puede resolverse a ::1.
        ws_url = page["webSocketDebuggerUrl"].replace("localhost", "127.0.0.1")
        self._ws = websocket.create_connection(ws_url, timeout=5)
        self._ws.settimeout(0.5)
        self._ws.send(json.dumps({"id": 1, "method": "Page.enable"}))
        self._ws.send(
            json.dumps(
                {
                    "id": 2,
                    "method": "Page.startScreencast",
                    "params": {
                        "format": "jpeg",
                        "quality": 85,
                        "maxWidth": self.max_width,
                        "maxHeight": self.max_height,
                        "everyNthFrame": 1,
                    },
                }
            )
        )
        self._thread = threading.Thread(target=self._receive, daemon=True)
        self._thread.start()

    def _receive(self) -> None:
        assert self._ws is not None
        while not self._stop.is_set():
            try:
                raw = self._ws.recv()
            except websocket.WebSocketTimeoutException:
                continue
            except Exception:
                break
            try:
                message = json.loads(raw)
            except ValueError:
                continue
            if message.get("method") != "Page.screencastFrame":
                continue
            params = message["params"]
            timestamp = float(params["metadata"].get("timestamp", time.time()))
            path = self.frames_dir / f"frame_{len(self.frames) + 1:06d}.jpg"
            path.write_bytes(base64.b64decode(params["data"]))
            self.frames.append((timestamp, path))
            try:
                self._ws.send(
                    json.dumps(
                        {
                            "id": 10_000 + len(self.frames),
                            "method": "Page.screencastFrameAck",
                            "params": {"sessionId": params["sessionId"]},
                        }
                    )
                )
            except Exception:
                break

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=5)
        if self._ws is not None:
            try:
                self._ws.send(json.dumps({"id": 3, "method": "Page.stopScreencast"}))
            except Exception:
                pass
            try:
                self._ws.close()
            except Exception:
                pass


def expand_frames(
    frames: list[tuple[float, Path]],
    sequence_dir: Path,
    fps: int | None = None,
    max_frame_seconds: float | None = None,
) -> int:
    """Repite cada fotograma según su duración para obtener FPS constante."""
    fps = FPS if fps is None else fps
    max_frame_seconds = MAX_FRAME_SECONDS if max_frame_seconds is None else max_frame_seconds
    sequence_dir.mkdir(parents=True, exist_ok=True)
    sequence = 0
    for index, (timestamp, path) in enumerate(frames):
        if index + 1 < len(frames):
            duration = frames[index + 1][0] - timestamp
        else:
            # Mantiene el estado final en pantalla aunque no haya cambios.
            duration = 1.5
        duration = max(MIN_FRAME_SECONDS, min(max_frame_seconds, duration))
        repeats = max(1, round(duration * fps))
        for _ in range(repeats):
            sequence += 1
            destination = sequence_dir / f"seq_{sequence:06d}.jpg"
            try:
                os.link(path, destination)
            except OSError:
                shutil.copyfile(path, destination)
    return sequence


def build_video(
    frames: list[tuple[float, Path]],
    output: Path,
    max_frame_seconds: float = MAX_FRAME_SECONDS,
) -> Path:
    """Convierte fotogramas con marca de tiempo en un MP4 a FPS constante."""
    if len(frames) < 2:
        raise RuntimeError("No se capturaron fotogramas suficientes para el video")

    try:
        import imageio_ffmpeg

        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise RuntimeError(
                "Falta ffmpeg: instala imageio-ffmpeg o añade ffmpeg al PATH"
            )

    sequence_dir = Path(tempfile.mkdtemp(prefix="futgool-seq-"))
    try:
        expand_frames(frames, sequence_dir, fps=FPS, max_frame_seconds=max_frame_seconds)

        output.parent.mkdir(parents=True, exist_ok=True)
        # libx264 exige dimensiones pares. Si se pide una escala (p. ej.
        # FUTGOOL_VIDEO_SCALE=1280:720) se normaliza con letterbox mínimo.
        scale = os.getenv("FUTGOOL_VIDEO_SCALE", "").strip()
        if scale:
            filters = (
                f"scale={scale}:force_original_aspect_ratio=decrease:flags=lanczos"
                ":in_range=full:out_range=tv,"
                f"pad={scale}:(ow-iw)/2:(oh-ih)/2:color=black,"
                "setsar=1,format=yuv420p,"
                "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709"
            )
        else:
            filters = (
                "scale=trunc(iw/2)*2:trunc(ih/2)*2:in_range=full:out_range=tv,"
                "setsar=1,format=yuv420p,"
                "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709"
            )
        command = [
            ffmpeg,
            "-y",
            "-loglevel",
            "error",
            "-framerate",
            str(FPS),
            "-i",
            str(sequence_dir / "seq_%06d.jpg"),
            "-vf",
            filters,
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            "-profile:v",
            "high",
            "-level",
            "4.0",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-colorspace",
            "bt709",
            "-color_range",
            "tv",
            "-movflags",
            "+faststart",
            str(output),
        ]
        subprocess.run(command, check=True)
    finally:
        shutil.rmtree(sequence_dir, ignore_errors=True)
    return output


def run(
    base_class: type[unittest.TestCase],
    prefix: str,
    step_pause: float | None = None,
    type_delay: float | None = None,
    evidence_pause: float | None = None,
) -> int:
    """Ejecuta la prueba con grabación y devuelve el código de salida."""
    if step_pause is not None:
        os.environ["FUTGOOL_STEP_PAUSE"] = str(step_pause)
    if type_delay is not None:
        os.environ["FUTGOOL_TYPE_DELAY"] = str(type_delay)
    if evidence_pause is not None:
        os.environ["FUTGOOL_EVIDENCE_PAUSE"] = str(evidence_pause)

    class Recording(base_class):
        frames_dir: Path
        recorder: CdpRecorder

        @classmethod
        def setUpClass(cls):
            super().setUpClass()
            cls.frames_dir = Path(tempfile.mkdtemp(prefix="futgool-frames-"))
            cls.recorder = CdpRecorder(cls.driver, cls.frames_dir)
            cls.recorder.start()

        @classmethod
        def tearDownClass(cls):
            try:
                cls.recorder.stop()
            finally:
                super().tearDownClass()

    suite = unittest.TestLoader().loadTestsFromTestCase(Recording)
    result = unittest.TextTestRunner(verbosity=2).run(suite)

    recorder = getattr(Recording, "recorder", None)
    if recorder is None:
        print("No se pudo iniciar el grabador; no hay video.", file=sys.stderr)
        return 1

    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    output = ARTIFACTS / f"{prefix}-{stamp}.mp4"
    try:
        build_video(recorder.frames, output)
    except Exception as error:  # el video es evidencia; no ocultar el fallo real
        print(f"No se pudo generar el video: {error}", file=sys.stderr)
        shutil.rmtree(recorder.frames_dir, ignore_errors=True)
        return 1

    size_mb = output.stat().st_size / (1024 * 1024)
    print(f"\nVideo: {output} ({size_mb:.1f} MB, {len(recorder.frames)} fotogramas)")
    shutil.rmtree(recorder.frames_dir, ignore_errors=True)
    return 0 if result.wasSuccessful() else 1
