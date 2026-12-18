"""Suite de humo de la API Python Futgool (JWT + FastAPI + RDS/MySQL).

Uso (desde backend-py):
    python ..\\tests\\api_smoke_py.py

No requiere un servidor levantado: usa TestClient, pero si requiere la base
de datos cargada con database/01_schema.sql y database/02_seed.sql.
Las pruebas crean datos con sufijo aleatorio y no borran informacion.
"""

from __future__ import annotations

import random
import string
import sys
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend-py"
sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

RUN_ID = datetime.now().strftime("%H%M%S") + "".join(random.choices(string.digits, k=3))

PASS = 0
FAIL = 0
FAILURES: list[str] = []


def check(label: str, condition: bool, detail: str = "") -> None:
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"  [OK]   {label}")
    else:
        FAIL += 1
        FAILURES.append(label)
        print(f"  [FAIL] {label} {detail}")


def status(label: str, response, expected: int) -> None:
    check(label, response.status_code == expected, f"-> esperado {expected}, recibido {response.status_code}. {response.text[:300]}")


def future(days: int = 3, hour: int = 19) -> str:
    return (datetime.now() + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0).strftime("%Y-%m-%d %H:%M:%S")


class Api:
    def __init__(self, client: TestClient) -> None:
        self.client = client
        self.token: str | None = None
        self.refresh: str | None = None
        self.user: dict = {}

    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    def call(self, method: str, path: str, body=None):
        return self.client.request(method, f"/api{path}", json=body, headers=self.headers())

    def login(self, email: str, password: str):
        response = self.call("POST", "/auth/login", {"email": email, "password": password})
        if response.status_code == 200:
            data = response.json()["data"]
            self.token = data["access_token"]
            self.refresh = data.get("refresh_token")
            self.user = data["user"]
        return response


def main() -> int:
    client = TestClient(app, raise_server_exceptions=False)
    print(f"\n=== FUTGOOL PYTHON API SMOKE TESTS (run {RUN_ID}) ===\n")

    # ------------------------------------------------------------------
    print("1) Autenticacion, JWT y permisos por rol")
    anon = Api(client)
    status("Sin token, /auth/me rechaza con 401", anon.call("GET", "/auth/me"), 401)
    status("Ruta inexistente devuelve 404", anon.call("GET", "/no-existe"), 404)
    status("Login con clave incorrecta devuelve 401", anon.call("POST", "/auth/login", {"email": "admin@futgool.cl", "password": "mala"}), 401)

    admin = Api(client)
    referee = Api(client)
    player3 = Api(client)
    player4 = Api(client)
    player5 = Api(client)
    player6 = Api(client)
    player9 = Api(client)
    player14 = Api(client)

    accounts = [
        (admin, "admin@futgool.cl", "Admin123!"),
        (referee, "arbitro@futgool.cl", "Arbitro123!"),
        (player3, "jugador@futgool.cl", "Jugador123!"),
        (player4, "oscar@futgool.cl", "Jugador123!"),
        (player5, "vicente@futgool.cl", "Jugador123!"),
        (player6, "matias@futgool.cl", "Jugador123!"),
        (player9, "javier@futgool.cl", "Jugador123!"),
        (player14, "rodrigo@futgool.cl", "Jugador123!"),
    ]
    for session, email, password in accounts:
        status(f"Login {email}", session.login(email, password), 200)

    me = player3.call("GET", "/auth/me")
    status("GET /auth/me jugador", me, 200)
    check("El JWT identifica al jugador 3", me.json()["data"]["user"]["id"] == 3)
    permissions = me.json()["data"]["permissions"]
    check("El jugador no puede validar eventos", permissions["validate_events"] is False)
    check("El jugador no puede administrar usuarios", permissions["admin_users"] is False)

    referee_me = referee.call("GET", "/auth/me").json()["data"]
    check("El arbitro si puede validar eventos", referee_me["permissions"]["validate_events"] is True)
    check("El arbitro no puede administrar usuarios", referee_me["permissions"]["admin_users"] is False)
    check("El arbitro tiene perfil visual propio", referee_me["role_profile"]["tone"] == "blue")

    admin_me = admin.call("GET", "/auth/me").json()["data"]
    check("El admin administra usuarios y auditoria", admin_me["permissions"]["admin_users"] and admin_me["permissions"]["view_audit"])
    check("El admin tiene perfil visual propio", admin_me["role_profile"]["tone"] == "violet")

    status("GET /roles es publico", anon.call("GET", "/roles"), 200)
    roles = anon.call("GET", "/roles").json()["data"]["items"]
    check("El catalogo expone 3 roles distintos", len({item["role"] for item in roles}) == 3)

    status("Jugador no puede listar usuarios admin", player3.call("GET", "/admin/users"), 403)
    status("Arbitro no puede listar usuarios admin", referee.call("GET", "/admin/users"), 403)
    status("Admin si puede listar usuarios", admin.call("GET", "/admin/users"), 200)

    # Refresh rotation + logout revocation
    rotation = Api(client)
    status("Login para probar refresh", rotation.login("rodrigo@futgool.cl", "Jugador123!"), 200)
    old_refresh = rotation.refresh
    refreshed = rotation.call("POST", "/auth/refresh", {"refresh_token": old_refresh})
    status("POST /auth/refresh renueva el par de tokens", refreshed, 200)
    check("El refresh token rota", refreshed.json()["data"]["refresh_token"] != old_refresh)
    status("Un refresh ya usado no se reutiliza", rotation.call("POST", "/auth/refresh", {"refresh_token": old_refresh}), 401)
    rotation.token = refreshed.json()["data"]["access_token"]
    rotation.refresh = refreshed.json()["data"]["refresh_token"]
    status("POST /auth/logout cierra la sesion", rotation.call("POST", "/auth/logout", {"refresh_token": rotation.refresh}), 200)
    status("El refresh revocado deja de servir", rotation.call("POST", "/auth/refresh", {"refresh_token": rotation.refresh}), 401)

    # Dashboard diferenciado
    dash_player = player3.call("GET", "/dashboard")
    dash_referee = referee.call("GET", "/dashboard")
    dash_admin = admin.call("GET", "/dashboard")
    status("Dashboard jugador", dash_player, 200)
    status("Dashboard arbitro", dash_referee, 200)
    status("Dashboard admin", dash_admin, 200)
    player_data = dash_player.json()["data"]
    referee_data = dash_referee.json()["data"]
    admin_data = dash_admin.json()["data"]
    check("Dashboard jugador muestra inscripciones y ratings", "pending_ratings" in player_data and "my_clans" in player_data)
    check("Dashboard arbitro muestra cola de validacion", "pending_events_queue" in referee_data and "assigned_matches" in referee_data)
    check("Dashboard admin muestra KPIs y auditoria", "admin_kpis" in admin_data and "audit_feed" in admin_data)
    check("Cada rol recibe un headline distinto", len({player_data["role_profile"]["headline"], referee_data["role_profile"]["headline"], admin_data["role_profile"]["headline"]}) == 3)

    # ------------------------------------------------------------------
    print("\n2) Ciclo completo de un partido")
    match_body = {
        "title": f"Smoke Test Match {RUN_ID}",
        "description": "Partido creado por la prueba automatizada.",
        "match_date": future(4, 19),
        "location": "Cancha de Pruebas, Santiago",
        "max_players": 10,
        "team_size": 5,
        "referee_id": 2,
    }
    created = admin.call("POST", "/matches", match_body)
    status("Admin crea partido", created, 200)
    match_id = created.json()["data"]["match"]["id"]
    check("El partido nuevo queda programado", created.json()["data"]["match"]["status"] == "scheduled")

    status("Jugador 3 se inscribe", player3.call("POST", f"/matches/{match_id}/register", {"position": "delantero"}), 200)
    status("Jugador 4 se inscribe", player4.call("POST", f"/matches/{match_id}/register", {"position": "mediocampista"}), 200)
    status("Jugador 5 se inscribe", player5.call("POST", f"/matches/{match_id}/register", {"position": "defensa"}), 200)
    status("Jugador 6 se inscribe", player6.call("POST", f"/matches/{match_id}/register", {"position": "portero"}), 200)
    duplicate = player3.call("POST", f"/matches/{match_id}/register", {})
    check("Inscripcion duplicada es idempotente", duplicate.status_code == 200 and duplicate.json()["data"]["status"] == "confirmed")

    status("Jugador marca su asistencia", player3.call("POST", f"/matches/{match_id}/attendance", {"checked_in": True}), 200)
    status("Repetir asistencia no falla", player3.call("POST", f"/matches/{match_id}/attendance", {"checked_in": True}), 200)
    status("Jugador no puede marcar asistencia ajena", player3.call("POST", f"/matches/{match_id}/attendance", {"user_id": 4, "checked_in": True}), 403)

    preview = admin.call("GET", f"/matches/{match_id}/balance/preview?team_count=2")
    status("Preview de balanceo disponible", preview, 200)
    check("El balanceo entrega 2 equipos", len(preview.json()["data"]["teams"]) == 2)
    check("El balanceo documenta su metodo", len(preview.json()["data"]["explanation"]) >= 1)

    applied = admin.call("POST", f"/matches/{match_id}/balance", {"team_count": 2, "strategy": "balanced"})
    status("Admin aplica equipos balanceados", applied, 200)
    teams = applied.json()["data"]["teams"]
    check("Se persisten 2 equipos", len(teams) == 2)
    check("Todos los confirmados tienen equipo", sum(len(team["members"]) for team in teams) == 4)
    team1 = teams[0]["id"]

    status("Jugador no puede generar QR", player3.call("POST", f"/matches/{match_id}/qr", {"team_id": team1}), 403)
    qr_response = admin.call("POST", f"/matches/{match_id}/qr", {"team_id": team1})
    status("Admin genera QR de equipo", qr_response, 200)
    qr_token = qr_response.json()["data"]["token"]
    check("El token QR se entrega una sola vez", bool(qr_token))
    status("Jugador no puede validar QR", player3.call("POST", "/qr/validate", {"token": qr_token}), 403)
    status("Arbitro valida QR", referee.call("POST", "/qr/validate", {"token": qr_token}), 200)
    status("El QR no puede reutilizarse", referee.call("POST", "/qr/validate", {"token": qr_token}), 409)
    status("Token invalido devuelve 404", referee.call("POST", "/qr/validate", {"token": "FTG-invalido"}), 404)

    status("Admin inicia el partido", admin.call("POST", f"/matches/{match_id}/start", {}), 200)
    event_body = {"player_id": 3, "type": "goal", "minute": 12, "team_id": team1}
    event_response = admin.call("POST", f"/matches/{match_id}/events", event_body)
    status("Admin registra evento pendiente", event_response, 200)
    pending_events = [event for event in event_response.json()["data"]["events"] if event["status"] == "pending"]
    check("El evento queda pendiente de validacion", len(pending_events) >= 1)
    pending_id = pending_events[0]["id"]
    status("Jugador no puede registrar eventos", player3.call("POST", f"/matches/{match_id}/events", event_body), 403)
    status("No se puede finalizar con eventos pendientes", admin.call("POST", f"/matches/{match_id}/finalize", {"home_score": 2, "away_score": 1}), 409)
    status("Jugador no puede validar eventos", player3.call("POST", f"/matches/{match_id}/events/{pending_id}/validate", {"status": "validated"}), 403)
    status("Arbitro valida el evento", referee.call("POST", f"/matches/{match_id}/events/{pending_id}/validate", {"status": "validated"}), 200)
    status("Admin finaliza el partido", admin.call("POST", f"/matches/{match_id}/finalize", {"home_score": 2, "away_score": 1}), 200)

    rating = player3.call("POST", f"/matches/{match_id}/ratings", {"rated_id": 4, "score": 5, "comment": "Excelente partido del equipo."})
    status("Participante evalua a companero", rating, 200)
    status("No se permite autoevaluacion", player3.call("POST", f"/matches/{match_id}/ratings", {"rated_id": 3, "score": 5}), 422)
    status("No se evalua a no participante", player3.call("POST", f"/matches/{match_id}/ratings", {"rated_id": 19, "score": 5}), 422)
    ratings_list = player3.call("GET", f"/matches/{match_id}/ratings")
    status("Historial de evaluaciones disponible", ratings_list, 200)
    check(
        "La evaluacion guardada aparece en el historial",
        any(row["rated_id"] == 4 for row in ratings_list.json()["data"]["comments"]),
    )
    status("Historial del partido incluye permisos", admin.call("GET", f"/matches/{match_id}"), 200)
    status("Comparador de jugadores disponible", player3.call("GET", "/players/3/compare/4"), 200)

    # ------------------------------------------------------------------
    print("\n3) Torneo y fixture")
    tournament_body = {
        "name": f"Smoke Cup {RUN_ID}",
        "description": "Torneo de prueba automatizada.",
        "format": "league",
        "max_teams": 4,
        "team_size": 2,
        "start_date": (datetime.now() + timedelta(days=5)).strftime("%Y-%m-%d"),
        "end_date": (datetime.now() + timedelta(days=20)).strftime("%Y-%m-%d"),
        "location": "Cancha de Pruebas",
        "rules": "Reglas de prueba automatizada.",
        "points_win": 2,
        "points_draw": 1,
    }
    t_created = admin.call("POST", "/tournaments", tournament_body)
    status("Admin crea torneo", t_created, 200)
    tournament_id = t_created.json()["data"]["tournament"]["id"]

    status("Admin agrega equipo A", admin.call("POST", f"/tournaments/{tournament_id}/teams", {"name": f"Equipo A {RUN_ID}", "captain_id": 3, "member_ids": [4], "color": "#B8FF3D"}), 200)
    status("Admin agrega equipo B", admin.call("POST", f"/tournaments/{tournament_id}/teams", {"name": f"Equipo B {RUN_ID}", "captain_id": 5, "member_ids": [6], "color": "#3D9BFF"}), 200)
    status("Jugador ajeno no administra el torneo", player14.call("POST", f"/tournaments/{tournament_id}/teams", {"name": "Intruso", "captain_id": 14}), 403)

    generated = admin.call("POST", f"/tournaments/{tournament_id}/generate", {})
    status("Se genera el fixture", generated, 200)
    generated_data = generated.json()["data"]
    check("El fixture tiene partidos", len(generated_data["fixtures"]) >= 1)
    check("El torneo pasa a in_progress", generated_data["tournament"]["status"] == "in_progress")
    check("La tabla tiene 2 equipos", len(generated_data["standings"]) == 2)

    fixture_match_id = generated_data["fixtures"][0]["match_id"]
    check("El fixture materializa un partido real", isinstance(fixture_match_id, int) and fixture_match_id > 0)
    status("Inicia partido de torneo", admin.call("POST", f"/matches/{fixture_match_id}/start", {}), 200)
    status("Finaliza partido de torneo", admin.call("POST", f"/matches/{fixture_match_id}/finalize", {"home_score": 3, "away_score": 1}), 200)
    t_after = admin.call("GET", f"/tournaments/{tournament_id}")
    status("Torneo se consulta tras finalizar", t_after, 200)
    standings = t_after.json()["data"]["standings"]
    check("Puntos personalizados se aplican (victoria = 2)", standings[0]["points"] == 2)

    # ------------------------------------------------------------------
    print("\n4) Clanes y desafios")
    post_response = player3.call("POST", "/clans/1/posts", {"content": f"Publicacion automatizada {RUN_ID}"})
    status("Lider publica en su clan", post_response, 200)
    posts = [post for post in post_response.json()["data"]["posts"] if RUN_ID in post["content"]]
    check("La publicacion queda registrada", len(posts) == 1)
    if posts:
        status("Lider elimina su publicacion", player3.call("DELETE", f"/clans/1/posts/{posts[0]['id']}"), 200)
    status("No miembro no puede publicar", player14.call("POST", "/clans/1/posts", {"content": "No deberia publicarse."}), 403)

    challenge = player14.call(
        "POST",
        "/clans/challenges",
        {
            "challenger_clan_id": 3,
            "opponent_clan_id": 1,
            "proposed_date": future(8, 20),
            "location": "Cancha de Pruebas",
            "message": f"Desafio automatizado {RUN_ID}",
        },
    )
    status("Oficial crea desafio entre clanes", challenge, 200)
    challenge_id = challenge.json()["data"]["id"]
    accepted = player3.call("POST", f"/clans/challenges/{challenge_id}/respond", {"accept": True})
    status("Lider rival acepta el desafio", accepted, 200)
    check("El desafio aceptado crea un partido", accepted.json()["data"]["match_id"] > 0)

    # ------------------------------------------------------------------
    print("\n5) Registro y administracion")
    new_email = f"smoke-{RUN_ID}@futgool.cl"
    newuser = Api(client)
    register = newuser.call("POST", "/auth/register", {"name": "Usuario Smoke", "email": new_email, "password": "Smoke123!", "position": "defensa"})
    status("Registro publico crea cuenta", register, 200)
    new_user_id = register.json()["data"]["user"]["id"]
    check("La cuenta nueva nace como jugador", register.json()["data"]["user"]["role"] == "player")
    status("No se puede registrar el mismo correo", admin.call("POST", "/auth/register", {"name": "Duplicado", "email": new_email, "password": "Smoke123!"}), 422)

    status("Admin cambia rol a arbitro", admin.call("PUT", f"/admin/users/{new_user_id}/role", {"role": "referee"}), 200)
    status("Admin desactiva la cuenta", admin.call("PUT", f"/admin/users/{new_user_id}/active", {}), 200)
    blocked_users = admin.call("GET", "/admin/users").json()["data"]["items"]
    new_row = next(row for row in blocked_users if row["id"] == new_user_id)
    check("La cuenta desactivada se refleja en admin", new_row["is_active"] is False)
    blocked = Api(client)
    status("Cuenta desactivada no puede iniciar sesion", blocked.login(new_email, "Smoke123!"), 401)
    status("Admin reactiva la cuenta", admin.call("PUT", f"/admin/users/{new_user_id}/active", {}), 200)

    stats = admin.call("GET", "/admin/stats")
    status("Admin consulta estadisticas globales", stats, 200)
    check("Las estadisticas incluyen KPIs y auditoria", "users" in stats.json()["data"] and "audit" in stats.json()["data"])
    audit = admin.call("GET", "/admin/audit")
    status("Admin consulta auditoria paginada", audit, 200)
    check("La auditoria registra acciones", audit.json()["data"]["pagination"]["total"] > 0)

    # ------------------------------------------------------------------
    print(f"\n=== RESULTADO: {PASS} aprobadas / {FAIL} fallidas ===")
    if FAILURES:
        print("Fallidas:")
        for label in FAILURES:
            print(f"  - {label}")
    return 1 if FAIL else 0


if __name__ == "__main__":
    raise SystemExit(main())
