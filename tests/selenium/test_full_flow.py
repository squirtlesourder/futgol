"""Recorrido E2E completo de Futgool con Selenium.

Recorre la app como jugador, administrador y árbitro sin crear datos de
negocio: landing, login, dashboard, partidos, jugadores, comparador, torneos,
clanes, perfil, panel de administración y validación QR. Los inicios y cierres
de sesión sí quedan registrados en la auditoría.

Uso:
    python tests/selenium/test_full_flow.py

Variables de entorno:
    FUTGOOL_BASE_URL        URL del frontend (por defecto http://127.0.0.1:5173)
    FUTGOOL_HEADLESS       1/0 para mostrar u ocultar el navegador (por defecto 1)
    FUTGOOL_BROWSER         chrome o edge (por defecto chrome)
    FUTGOOL_TIMEOUT         Segundos de espera explícita (por defecto 25)
    FUTGOOL_STEP_PAUSE      Pausa entre pasos, en segundos (por defecto 0)
    FUTGOOL_TYPE_DELAY      Pausa entre teclas al escribir (por defecto 0.03)
"""

from __future__ import annotations

import os
import time
import unittest

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

BASE_URL = os.getenv("FUTGOOL_BASE_URL", "http://127.0.0.1:5173").rstrip("/")
HEADLESS = os.getenv("FUTGOOL_HEADLESS", "1").lower() not in {"0", "false", "no"}
BROWSER = os.getenv("FUTGOOL_BROWSER", "chrome").lower()
TIMEOUT = float(os.getenv("FUTGOOL_TIMEOUT", "25"))
STEP_PAUSE = float(os.getenv("FUTGOOL_STEP_PAUSE", "0"))
TYPE_DELAY = float(os.getenv("FUTGOOL_TYPE_DELAY", "0.03"))

PLAYER = ("jugador@futgool.cl", "Jugador123!")
ADMIN = ("admin@futgool.cl", "Admin123!")
REFEREE = ("arbitro@futgool.cl", "Arbitro123!")

# El build desplegado usa "…" al final del placeholder; se busca por fragmento.
SEARCH_MATCHES = "cancha"
SEARCH_PLAYERS = "apodo"
SEARCH_ADMIN = "correo"


class FullFlowTest(unittest.TestCase):
    """Un solo recorrido largo, pensado también para grabarse en video."""

    @classmethod
    def setUpClass(cls):
        options = webdriver.EdgeOptions() if BROWSER == "edge" else webdriver.ChromeOptions()
        if HEADLESS:
            options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,900")
        options.add_argument("--disable-gpu")
        options.add_argument("--no-first-run")
        options.add_argument("--no-default-browser-check")
        options.add_argument("--lang=es-CL")
        # Chrome 158 bloquea HTTP plano con HTTPS-First; el despliegue es HTTP.
        options.add_argument(
            "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable"
        )
        cls.driver = (
            webdriver.Edge(options=options) if BROWSER == "edge" else webdriver.Chrome(options=options)
        )
        cls.driver.set_window_size(1440, 900)
        cls.wait = WebDriverWait(cls.driver, TIMEOUT)

    @classmethod
    def tearDownClass(cls):
        cls.driver.quit()

    # ------------------------------------------------------------------ utils

    def step(self, seconds: float | None = None) -> None:
        if seconds is None:
            seconds = float(os.getenv("FUTGOOL_STEP_PAUSE", str(STEP_PAUSE)))
        time.sleep(seconds)

    def type_slow(self, element, text: str, delay: float | None = None) -> None:
        if delay is None:
            delay = float(os.getenv("FUTGOOL_TYPE_DELAY", str(TYPE_DELAY)))
        element.clear()
        for character in text:
            element.send_keys(character)
            time.sleep(delay)

    def wait_heading(self, *fragments: str):
        heading = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "h1"))
        )
        text = heading.text.strip()
        self.assertTrue(
            any(fragment in text for fragment in fragments),
            f"Encabezado inesperado: {text!r}",
        )
        return heading

    def click_nav(self, label: str) -> None:
        link = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    f"//nav[@aria-label='Navegación principal']"
                    f"//a[normalize-space()='{label}']",
                )
            )
        )
        link.click()
        self.step()

    def click_tab(self, label: str) -> None:
        tab = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    f"//div[@role='tablist']//button[@role='tab'"
                    f" and contains(normalize-space(.), '{label}')]",
                )
            )
        )
        tab.click()
        self.step()

    def has_tab(self, label: str) -> bool:
        return bool(
            self.driver.find_elements(
                By.XPATH,
                f"//div[@role='tablist']//button[@role='tab'"
                f" and contains(normalize-space(.), '{label}')]",
            )
        )

    def wait_toast_gone(self) -> None:
        self.wait.until(lambda d: not d.find_elements(By.CSS_SELECTOR, ".toast"))

    def login(self, email: str, password: str) -> None:
        email_input = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email']"))
        )
        self.type_slow(email_input, email)
        self.type_slow(
            self.driver.find_element(By.CSS_SELECTOR, "input[type='password']"),
            password,
        )
        self.driver.find_element(
            By.XPATH, "//button[contains(., 'Entrar a Futgool')]"
        ).click()
        self.wait.until(EC.url_contains("/app"))
        # Espera al layout autenticado: durante la transición el h1 del login
        # sigue en el DOM unos milisegundos.
        self.wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, ".app-shell"))
        )
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "h1")))
        # base.css usa scroll-behavior: smooth y Selenium pulsa antes de que
        # termine la animación; se desactiva para que los clics sean estables.
        self.driver.execute_script(
            "document.documentElement.style.scrollBehavior = 'auto'"
        )
        self.step()

    def logout(self) -> None:
        self.driver.find_element(By.CSS_SELECTOR, "button[aria-label='Cerrar sesión']").click()
        self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email']"))
        )
        self.step()

    def search(self, placeholder_fragment: str, text: str) -> None:
        field = self.wait.until(
            EC.visibility_of_element_located(
                (
                    By.XPATH,
                    f"//input[contains(@placeholder, '{placeholder_fragment}')]",
                )
            )
        )
        self.type_slow(field, text)
        self.step(1.2)

    def clear_search(self) -> None:
        self.driver.find_element(
            By.XPATH, "//button[contains(@aria-label, 'Limpiar')]"
        ).click()
        self.step()

    # ------------------------------------------------------------------- test

    def test_full_flow(self):
        driver = self.driver

        # 0. Landing
        driver.get(f"{BASE_URL}/")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "body")))
        self.step(2.5)
        self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//a[normalize-space()='Iniciar sesión']")
            )
        ).click()

        # 1. Jugador: login y panel
        self.login(*PLAYER)
        self.wait_heading("Hola,")
        self.step(1.5)
        driver.execute_script("window.scrollTo(0, 650)")
        self.step(1.8)
        driver.execute_script("window.scrollTo(0, 0)")
        self.step()

        # 2. Partidos: filtros y detalle
        self.click_nav("Partidos")
        self.wait_heading("Partidos")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".match-card")))
        self.step(1.2)
        self.search(SEARCH_MATCHES, "Cancha")
        self.clear_search()
        Select(
            driver.find_element(By.CSS_SELECTOR, "select[aria-label='Filtrar por estado']")
        ).select_by_value("finished")
        self.step(1.5)

        self.wait.until(
            EC.element_to_be_clickable((By.CSS_SELECTOR, ".match-card"))
        ).click()
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "[role='tablist']")))
        self.step(1.5)
        for tab in ("Jugadores", "Equipos", "Eventos"):
            self.click_tab(tab)
        if self.has_tab("Evaluaciones"):
            self.click_tab("Evaluaciones")
        self.step()

        self.click_nav("Partidos")
        self.wait_heading("Partidos")
        self.step()

        # 3. Jugadores: búsqueda, filtro, paginación y ficha
        self.click_nav("Jugadores")
        self.wait_heading("Jugadores")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".player-card")))
        self.step(1.2)
        self.search(SEARCH_PLAYERS, "Carlos")
        self.clear_search()

        self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[normalize-space()='Portero']")
            )
        ).click()
        self.step(1.5)
        driver.find_element(By.XPATH, "//button[normalize-space()='Todos']").click()
        self.step(1.2)

        self.wait_toast_gone()
        page_two = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    "//button[contains(@class,'pagination__page') and normalize-space()='2']",
                )
            )
        )
        driver.execute_script("arguments[0].scrollIntoView({block: 'center'})", page_two)
        self.step(0.8)
        page_two.click()
        self.wait.until(
            lambda _: "Mostrando 21"
            in driver.find_element(By.CSS_SELECTOR, ".pagination__summary").text
        )
        self.step(1.8)
        driver.find_element(
            By.XPATH,
            "//button[contains(@class,'pagination__page') and normalize-space()='1']",
        ).click()
        self.wait.until(
            lambda _: "Mostrando 1"
            in driver.find_element(By.CSS_SELECTOR, ".pagination__summary").text
        )
        self.step()

        self.wait.until(
            EC.element_to_be_clickable((By.CSS_SELECTOR, ".player-card"))
        ).click()
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "h1")))
        self.step(1.8)

        # 4. Comparador
        self.click_nav("Jugadores")
        self.wait_heading("Jugadores")
        self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//a[normalize-space()='Comparar jugadores']")
            )
        ).click()
        self.wait_heading("Comparar jugadores")
        self.wait.until(
            lambda d: len(
                d.find_elements(
                    By.CSS_SELECTOR, "select[aria-label='Seleccionar jugador A'] option"
                )
            )
            > 2
        )
        Select(
            driver.find_element(
                By.CSS_SELECTOR, "select[aria-label='Seleccionar jugador A']"
            )
        ).select_by_index(1)
        self.step()
        Select(
            driver.find_element(
                By.CSS_SELECTOR, "select[aria-label='Seleccionar jugador B']"
            )
        ).select_by_index(2)
        self.wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, ".compare-hero"))
        )
        self.step(2)

        # 5. Torneos
        self.click_nav("Torneos")
        self.wait_heading("Torneos")
        self.wait.until(
            EC.element_to_be_clickable((By.CSS_SELECTOR, ".tournament-card"))
        ).click()
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "[role='tablist']")))
        self.step(1.5)
        for tab in ("Equipos", "Fixture", "Tabla"):
            self.click_tab(tab)
        self.step()

        # 6. Clanes
        self.click_nav("Clanes")
        self.wait_heading("Clanes")
        self.wait.until(
            EC.element_to_be_clickable((By.CSS_SELECTOR, ".clan-card"))
        ).click()
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "h1")))
        self.step(1.5)
        driver.execute_script("window.scrollTo(0, 600)")
        self.step(1.8)
        driver.execute_script("window.scrollTo(0, 0)")
        self.step()

        # 7. Perfil
        self.click_nav("Mi perfil")
        self.wait_heading("Mi perfil")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "form")))
        self.step(1.5)
        driver.execute_script("window.scrollTo(0, 500)")
        self.step(1.8)
        driver.execute_script("window.scrollTo(0, 0)")
        self.step()

        # 8. Administrador: panel y pestañas
        self.logout()
        self.login(*ADMIN)
        self.wait_heading("Control total")
        self.step(1.2)
        self.click_nav("Administración")
        self.wait_heading("Control de la comunidad")
        self.step(1.2)

        self.click_tab("Usuarios")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "table.data-table")))
        self.step(1.2)
        self.search(SEARCH_ADMIN, "carlos")
        self.clear_search()
        self.click_tab("Auditoría")
        self.step(1.8)
        self.click_tab("Validaciones QR")
        self.step(1.8)

        # 9. Árbitro: cabina, partidos asignados y QR
        self.logout()
        self.login(*REFEREE)
        self.wait_heading("Planilla de")
        self.step(1.5)
        self.click_nav("Partidos asignados")
        self.wait_heading("Partidos asignados")
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".match-card")))
        self.step(1.5)
        self.click_nav("Validar QR")
        self.wait_heading("Validar código QR")
        self.step(2.5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
