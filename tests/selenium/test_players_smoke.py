"""Prueba de humo Selenium para Futgool.

Valida el flujo principal sin crear datos:
1. Login con una cuenta demo.
2. Navegación al directorio de Jugadores.
3. Paginación de 20 elementos por página.
4. Filtros fijos (position: sticky) al hacer scroll.

Uso:
    python tests/selenium/test_players_smoke.py

Variables de entorno:
    FUTGOOL_BASE_URL        URL del frontend (por defecto http://127.0.0.1:5173)
    FUTGOOL_TEST_EMAIL      Correo de prueba (por defecto jugador@futgool.cl)
    FUTGOOL_TEST_PASSWORD   Contraseña (por defecto Jugador123!)
    FUTGOOL_HEADLESS       1/0 para mostrar u ocultar el navegador (por defecto 1)
    FUTGOOL_BROWSER         chrome o edge (por defecto chrome)
    FUTGOOL_TIMEOUT        Segundos de espera explícita (por defecto 20)
"""

from __future__ import annotations

import os
import re
import time
import unittest

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

BASE_URL = os.getenv("FUTGOOL_BASE_URL", "http://127.0.0.1:5173").rstrip("/")
EMAIL = os.getenv("FUTGOOL_TEST_EMAIL", "jugador@futgool.cl")
PASSWORD = os.getenv("FUTGOOL_TEST_PASSWORD", "Jugador123!")
HEADLESS = os.getenv("FUTGOOL_HEADLESS", "1").lower() not in {"0", "false", "no"}
BROWSER = os.getenv("FUTGOOL_BROWSER", "chrome").lower()
TIMEOUT = float(os.getenv("FUTGOOL_TIMEOUT", "20"))


class PlayersSmokeTest(unittest.TestCase):
    """Login + listado paginado + filtros fijos."""

    @classmethod
    def setUpClass(cls):
        if BROWSER == "edge":
            options = webdriver.EdgeOptions()
        else:
            options = webdriver.ChromeOptions()

        if HEADLESS:
            options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,900")
        options.add_argument("--disable-gpu")
        options.add_argument("--no-first-run")
        options.add_argument("--no-default-browser-check")
        options.add_argument("--lang=es-CL")
        # Chrome 158 bloquea la navegación a HTTP plano con su modo HTTPS-First
        # y devuelve net::ERR_BLOCKED_BY_CLIENT. El despliegue actual es HTTP.
        options.add_argument(
            "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable"
        )

        cls.driver = (
            webdriver.Edge(options=options)
            if BROWSER == "edge"
            else webdriver.Chrome(options=options)
        )
        cls.driver.set_window_size(1440, 900)
        cls.wait = WebDriverWait(cls.driver, TIMEOUT)

    @classmethod
    def tearDownClass(cls):
        cls.driver.quit()

    def test_login_pagination_and_sticky_filters(self):
        driver = self.driver

        # 1. Login
        driver.get(f"{BASE_URL}/login")
        email_input = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "input[type='email']"))
        )
        email_input.clear()
        email_input.send_keys(EMAIL)
        driver.find_element(By.CSS_SELECTOR, "input[type='password']").send_keys(PASSWORD)
        driver.find_element(By.XPATH, "//button[contains(., 'Entrar a Futgool')]").click()

        self.wait.until(EC.url_contains("/app"))
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "h1")))

        # base.css usa scroll-behavior: smooth; con scroll animado Selenium
        # calcula el punto de clic antes de que termine y falla con
        # "element click intercepted". Se desactiva para la prueba.
        driver.execute_script(
            "document.documentElement.style.scrollBehavior = 'auto'"
        )

        # 2. Ir a Jugadores desde la barra lateral
        players_link = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    "//a[contains(@class,'side-nav__link') and @href='/app/players']",
                )
            )
        )
        players_link.click()
        self.wait.until(EC.url_contains("/app/players"))
        heading = self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "h1")))
        self.assertEqual(heading.text.strip(), "Jugadores")

        grid = self.wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, ".player-grid"))
        )
        self.wait.until(lambda _: len(grid.find_elements(By.XPATH, "./*")) > 0)

        # 3. Primera página: 20 elementos y resumen de paginación
        summary = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, ".pagination__summary"))
        ).text
        match = re.search(r"Mostrando\s+1[–-]20\s+de\s+(\d+)", summary)
        self.assertIsNotNone(match, f"Resumen inesperado en página 1: {summary!r}")
        total = int(match.group(1))
        self.assertGreater(
            total,
            20,
            "La prueba necesita más de 20 jugadores para validar la página 2",
        )
        self.assertEqual(len(grid.find_elements(By.XPATH, "./*")), 20)

        # 4. Los filtros deben quedar fijos al hacer scroll
        filters = driver.find_element(By.CSS_SELECTOR, ".page--sticky-filters .filters")
        position = driver.execute_script(
            "return getComputedStyle(arguments[0]).position", filters
        )
        self.assertEqual(position, "sticky")

        driver.execute_script("window.scrollTo(0, 900)")
        self.wait.until(lambda _: driver.execute_script("return window.scrollY") >= 800)
        top = driver.execute_script(
            "return arguments[0].getBoundingClientRect().top", filters
        )
        self.assertGreaterEqual(top, 0, "Los filtros se salieron por arriba del viewport")
        self.assertLessEqual(top, 30, f"Los filtros no quedaron fijos (top={top}px)")

        # 5. Página 2: cambia el resumen y se mantiene el máximo de 20 tarjetas
        # El aviso de bienvenida aparece abajo a la derecha y puede tapar el
        # paginador; se espera a que desaparezca antes de pulsar.
        self.wait.until(lambda d: not d.find_elements(By.CSS_SELECTOR, ".toast"))
        page_two = self.wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    "//button[contains(@class,'pagination__page') and normalize-space()='2']",
                )
            )
        )
        driver.execute_script("arguments[0].scrollIntoView({block: 'center'})", page_two)
        page_two.click()

        self.wait.until(
            lambda _: "Mostrando 21"
            in driver.find_element(By.CSS_SELECTOR, ".pagination__summary").text
        )
        summary_two = driver.find_element(
            By.CSS_SELECTOR, ".pagination__summary"
        ).text
        match_two = re.search(
            r"Mostrando\s+21[–-](\d+)\s+de\s+(\d+)", summary_two
        )
        self.assertIsNotNone(match_two, f"Resumen inesperado en página 2: {summary_two!r}")
        self.assertEqual(int(match_two.group(2)), total)
        self.assertEqual(int(match_two.group(1)), min(40, total))
        self.assertEqual(
            driver.find_element(By.CSS_SELECTOR, ".pagination__page--active").text.strip(),
            "2",
        )

        grid_page_two = driver.find_element(By.CSS_SELECTOR, ".player-grid")
        cards_page_two = len(grid_page_two.find_elements(By.XPATH, "./*"))
        self.assertGreater(cards_page_two, 0)
        self.assertLessEqual(cards_page_two, 20)

        # Solo para grabar evidencia: deja visible el resumen de la página 2.
        pause = float(os.getenv("FUTGOOL_EVIDENCE_PAUSE", "0"))
        if pause > 0:
            active_page = driver.find_element(
                By.CSS_SELECTOR, ".pagination__page--active"
            )
            driver.execute_script(
                "arguments[0].scrollIntoView({block: 'center'})", active_page
            )
            time.sleep(pause)


if __name__ == "__main__":
    unittest.main(verbosity=2)
