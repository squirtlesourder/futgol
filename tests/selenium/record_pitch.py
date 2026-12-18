"""Graba el video de demostración para el pitch comercial de Futgool.

No es una prueba: es un guion de venta. Recorre cinco momentos (panel del
jugador, partido lleno con lista de espera, equipos balanceados, validación
QR con rechazo de reutilización y tabla de torneo) con pausas para narrar.

Uso:
    python tests/selenium/record_pitch.py

Variables de entorno:
    FUTGOOL_BASE_URL   URL del frontend (por defecto https://... el desplegado)
    FUTGOOL_BROWSER    edge o chrome (por defecto edge si no hay chrome)
    FUTGOOL_HEADLESS   1/0 (por defecto 1)
    FUTGOOL_PITCH_OUT  carpeta de salida (por defecto tests/selenium/artifacts)

El video se guarda como pitch-<fecha>.mp4 y dura alrededor de 90 segundos.
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import time
import urllib.request
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

from recorder import ARTIFACTS, CdpRecorder, build_video

BASE_URL = os.getenv("FUTGOOL_BASE_URL", "http://13.59.94.133").rstrip("/")
API_URL = os.getenv("FUTGOOL_API_URL", BASE_URL + "/api").rstrip("/")
HEADLESS = os.getenv("FUTGOOL_HEADLESS", "1").lower() not in {"0", "false", "no"}
BROWSER = os.getenv("FUTGOOL_BROWSER", "edge").lower()
TIMEOUT = float(os.getenv("FUTGOOL_TIMEOUT", "25"))
OUT_DIR = Path(os.getenv("FUTGOOL_PITCH_OUT", str(ARTIFACTS)))

PLAYER = ("jugador@futgool.cl", "Jugador123!")
ADMIN = ("admin@futgool.cl", "Admin123!")
REFEREE = ("arbitro@futgool.cl", "Arbitro123!")

# Partido lleno con lista de espera visible (12/12 confirmados, 2 en espera).
MATCH_FULL = "Futgool Night"
# Partido de torneo con equipos, para generar el QR que validará el árbitro.
MATCH_QR = 10

TYPE_DELAY = float(os.getenv("FUTGOOL_PITCH_TYPE_DELAY", "0.045"))


# --------------------------------------------------------------------- API
def api(path: str, token: str | None = None, method: str = "GET", body: dict | None = None):
    request = urllib.request.Request(API_URL + path, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", "Bearer " + token)
    data = json.dumps(body).encode() if body is not None else None
    with urllib.request.urlopen(request, data, timeout=20) as response:
        return json.loads(response.read().decode())


def api_login(email: str, password: str) -> str:
    return api("/auth/login", method="POST", body={"email": email, "password": password})["data"][
        "access_token"
    ]


def prepare_qr_token() -> str:
    """Genera un QR nuevo (revoca el anterior si existe) y devuelve el token en claro."""
    token = api_login(*REFEREE)
    detail = api(f"/matches/{MATCH_QR}", token)["data"]
    team_id = detail["teams"][0]["id"]
    result = api(
        f"/matches/{MATCH_QR}/qr",
        token,
        method="POST",
        body={"team_id": team_id, "force": True},
    )
    code = result["data"]["token"]
    print(f"QR generado para el equipo {detail['teams'][0]['name']} (match {MATCH_QR}): {code[:12]}…")
    return code


# ------------------------------------------------------------------- driver
def make_driver():
    if BROWSER == "chrome":
        options = webdriver.ChromeOptions()
    else:
        options = webdriver.EdgeOptions()
    if HEADLESS:
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,900")
    options.add_argument("--force-device-scale-factor=1")
    options.add_argument("--no-first-run")
    options.add_argument("--no-default-browser-check")
    options.add_argument("--lang=es-CL")
    options.add_argument("--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable")
    options.add_experimental_option("excludeSwitches", ["enable-automation"])
    options.add_experimental_option("useAutomationExtension", False)
    driver = webdriver.Edge(options=options) if BROWSER != "chrome" else webdriver.Chrome(options=options)
    driver.set_window_size(1440, 900)
    return driver


class Pitch:
    def __init__(self, driver):
        self.d = driver
        self.wait = WebDriverWait(driver, TIMEOUT)

    def log(self, text: str) -> None:
        print(f"[{time.strftime('%H:%M:%S')}] {text}", flush=True)

    # ---------------------------------------------------------------- utils
    def hold(self, seconds: float) -> None:
        time.sleep(seconds)

    def type_in(self, element, text: str, delay: float | None = None) -> None:
        delay = TYPE_DELAY if delay is None else delay
        element.clear()
        for char in text:
            element.send_keys(char)
            time.sleep(delay)

    def highlight(self, element, ms: int = 420) -> None:
        self.d.execute_script(
            """
            const el = arguments[0];
            el.style.transition = 'box-shadow .2s ease';
            el.style.boxShadow = '0 0 0 3px #B8FF3D, 0 0 18px rgba(184,255,61,.55)';
            setTimeout(() => { el.style.boxShadow = ''; }, arguments[1]);
            """,
            element,
            ms,
        )

    def click(self, element, settle: float = 0.5) -> None:
        self.highlight(element)
        time.sleep(0.32)
        element.click()
        self.hold(settle)

    def scroll_by(self, pixels: int, settle: float = 0.9) -> None:
        self.d.execute_script("window.scrollBy({top: arguments[0], behavior: 'smooth'})", pixels)
        self.hold(settle)

    def scroll_to_text(self, text: str, settle: float = 1.0) -> None:
        self.d.execute_script(
            """
            const target = [...document.querySelectorAll('h1,h2,h3,h4,strong,p,span,div')]
              .find(el => el.children.length === 0 && el.textContent.includes(arguments[0]));
            if (target) target.scrollIntoView({block: 'center', behavior: 'smooth'});
            """,
            text,
        )
        self.hold(settle)

    def nav(self, label: str) -> None:
        self.log(f'nav {label}')
        link = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    f"//nav[contains(@aria-label, 'Navegaci')]//a[normalize-space()='{label}']",
                )
            )
        )
        self.click(link, settle=0.8)

    def click_tab(self, label: str, settle: float = 0.9) -> None:
        self.log(f'tab {label}')
        tab = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    "//div[@role='tablist']//button[@role='tab'"
                    f" and contains(normalize-space(.), '{label}')]",
                )
            )
        )
        self.click(tab, settle=settle)

    def button(self, text: str):
        return self.wait.until(
            EC.element_to_be_clickable((By.XPATH, f"//button[contains(normalize-space(.), '{text}')]"))
        )

    # ---------------------------------------------------------------- login
    def login(self, email: str, password: str) -> None:
        self.log(f'login {email}')
        email_input = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email']"))
        )
        self.click(email_input, settle=0.15)
        self.type_in(email_input, email, 0.05)
        self.hold(0.4)
        password_input = self.d.find_element(By.CSS_SELECTOR, "input[type='password']")
        self.click(password_input, settle=0.15)
        self.type_in(password_input, password, 0.08)
        self.hold(0.4)
        self.click(self.button("Entrar a Futgool"), settle=1.2)
        self.wait.until(EC.url_contains("/app"))
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".app-shell")))
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "h1")))
        self.d.execute_script("document.documentElement.style.scrollBehavior = 'auto'")

    def logout(self) -> None:
        self.log('logout')
        button = self.wait.until(
            EC.element_to_be_clickable((By.CSS_SELECTOR, "button[aria-label='Cerrar sesión']"))
        )
        self.click(button, settle=1.4)
        self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email']")))

    def open_match(self, title: str) -> None:
        self.log(f'open_match {title}')
        cards = self.wait.until(
            lambda d: [
                c
                for c in d.find_elements(By.CSS_SELECTOR, ".match-card")
                if title.lower() in c.text.lower()
            ]
        )
        self.scroll_to_text(title, settle=0.8)
        card = cards[0]
        self.click(card, settle=1.4)
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "[role='tablist']")))

    # ----------------------------------------------------------------- beats
    def run(self, qr_token: str) -> None:
        d = self.d

        # 0. Landing
        self.log("# 0. Landing")
        d.get(BASE_URL + "/")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "body")))
        self.hold(2.6)
        self.scroll_by(520, 1.0)
        self.scroll_by(-520, 0.7)

        # 1. Jugador: login y panel
        self.log("# 1. Jugador: login y panel")
        self.click(
            self.wait.until(
                EC.element_to_be_clickable((By.CSS_SELECTOR, "a.landing__nav-link"))
            ),
            settle=0.9,
        )
        self.login(*PLAYER)
        self.hold(1.2)
        self.scroll_by(520, 1.2)
        self.hold(0.6)
        self.scroll_by(-520, 0.9)
        self.hold(0.5)

        # 2. Partido lleno con lista de espera
        self.log("# 2. Partido lleno con lista de espera")
        self.nav("Partidos")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".match-card")))
        self.hold(2.0)
        self.open_match(MATCH_FULL)
        self.hold(2.0)
        self.scroll_to_text("Lista de espera", settle=0.9)
        self.hold(2.6)
        self.scroll_to_text("Cupo ocupado", settle=0.9)
        self.hold(1.2)
        self.d.execute_script("window.scrollTo({top: 0, behavior: 'smooth'})")
        self.hold(0.7)

        # 3. Administrador: equipos balanceados
        self.log("# 3. Administrador: equipos balanceados")
        self.logout()
        self.login(*ADMIN)
        self.hold(1.3)
        self.nav("Partidos")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".match-card")))
        self.hold(1.1)
        self.open_match(MATCH_FULL)
        self.hold(0.9)
        self.click_tab("Equipos", settle=0.9)
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".balance-team")))
        self.scroll_to_text("Diferencia de promedio", settle=0.9)
        self.hold(3.0)
        self.scroll_by(430, 0.9)
        self.hold(2.8)
        self.d.execute_script("window.scrollTo({top: 0, behavior: 'smooth'})")
        self.hold(0.8)

        # 4. ?rbitro: QR v?lido y rechazo del reutilizado
        self.log("# 4. Arbitro: QR valido y rechazo del reutilizado")
        self.logout()
        self.login(*REFEREE)
        self.hold(1.2)
        self.nav("Validar QR")
        qr_input = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[placeholder^='FTG']"))
        )
        self.log("qr input visible")
        self.hold(1.2)
        self.click(qr_input, settle=0.2)
        self.type_in(qr_input, qr_token, 0.026)
        self.log("token escrito")
        self.hold(0.7)
        self.click(self.button("Validar asistencia"), settle=1.0)
        self.log("click validar; esperando exito")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".qr-result--success")))
        self.log("exito visible")
        self.hold(3.4)
        self.click(self.button("Validar otro QR"), settle=0.9)
        qr_input = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[placeholder^='FTG']"))
        )
        self.click(qr_input, settle=0.2)
        self.type_in(qr_input, qr_token, 0.018)
        self.hold(0.6)
        self.click(self.button("Validar asistencia"), settle=1.0)
        self.log("segundo click; esperando rechazo")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".qr-result--error")))
        self.log("rechazo visible")
        self.hold(4.4)

        # 5. Jugador: tabla del torneo
        self.log("# 5. Jugador: tabla del torneo")
        self.logout()
        self.login(*PLAYER)
        self.hold(0.9)
        self.nav("Torneos")
        card = self.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, ".tournament-card")))
        self.hold(1.3)
        self.click(card, settle=1.1)
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "[role='tablist']")))
        self.hold(1.0)
        self.click_tab("Tabla", settle=1.0)
        self.hold(1.4)
        self.scroll_by(360, 0.9)
        self.hold(3.4)
        self.d.execute_script("window.scrollTo({top: 0, behavior: 'smooth'})")
        self.hold(1.2)

def main() -> int:
    print(f"Base URL: {BASE_URL} · navegador: {BROWSER} · headless: {HEADLESS}")
    try:
        qr_token = prepare_qr_token()
    except Exception as error:  # el QR es imprescindible para el beat 4
        print(f"No se pudo preparar el QR: {error}", file=sys.stderr)
        return 1

    frames_dir = Path(tempfile.mkdtemp(prefix="futgool-pitch-"))
    driver = make_driver()
    recorder = None
    started = time.time()
    try:
        recorder = CdpRecorder(driver, frames_dir)
        recorder.start()
        Pitch(driver).run(qr_token)
        recorder.stop()
        elapsed = time.time() - started
    except Exception as error:
        if recorder is not None:
            try:
                recorder.stop()
            except Exception:
                pass
        print(f"Fallo durante la grabación: {type(error).__name__}: {error}", file=sys.stderr)
        shutil.rmtree(frames_dir, ignore_errors=True)
        return 1
    finally:
        try:
            driver.quit()
        except Exception:
            pass

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    output = OUT_DIR / f"pitch-{stamp}.mp4"
    build_video(recorder.frames, output)
    shutil.rmtree(frames_dir, ignore_errors=True)
    size_mb = output.stat().st_size / (1024 * 1024)
    print(f"Video: {output} ({size_mb:.1f} MB, {len(recorder.frames)} fotogramas, {elapsed:.0f} s de grabación)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
