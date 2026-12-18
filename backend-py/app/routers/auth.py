from __future__ import annotations

import random
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Request

from .. import audit, context
from ..db import execute, fetch_one, fetch_scalar, transaction
from ..deps import client_meta, get_current_user, session_payload
from ..errors import ApiError, ok
from ..permissions import ROLE_PROFILES, capabilities, role_profile
from ..security import (
    create_access_token,
    hash_password,
    issue_refresh_token,
    revoke_refresh_token,
    revoke_user_tokens,
    rotate_refresh_token,
    verify_password,
)
from ..users import load_user, player_stats
from ..validation import is_hex_color, validate
from .common import read_json

router = APIRouter(tags=["auth"])

AVATAR_COLORS = ["#B8FF3D", "#1FD18A", "#3D9BFF", "#FFB03D", "#FF6B8A", "#A77BFF", "#00D4C8"]


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _client(request: Request) -> tuple[str | None, str | None]:
    ip, user_agent = client_meta(request)
    context.client_ip.set(ip)
    context.client_user_agent.set(user_agent)
    return ip, user_agent


def _issue_session(user: dict[str, Any], ip: str | None, user_agent: str | None) -> dict[str, Any]:
    access_token, expires_in = create_access_token(int(user["id"]), user["role"])
    refresh_token, refresh_expires_at = issue_refresh_token(int(user["id"]), ip, user_agent)
    return {
        **session_payload(user, player_stats(int(user["id"]))),
        "access_token": access_token,
        "token_type": "Bearer",
        "expires_in": expires_in,
        "refresh_token": refresh_token,
        "refresh_expires_at": refresh_expires_at,
    }


@router.get("/roles")
def list_roles() -> dict[str, Any]:
    """Catálogo público de roles: la UI muestra la identidad de cada uno."""
    return ok(
        {
            "items": [
                {"role": role, **profile}
                for role, profile in ROLE_PROFILES.items()
            ]
        }
    )


@router.get("/public/stats")
def public_stats() -> dict[str, Any]:
    from ..users import public_stats as stats

    return ok(stats())


@router.get("/auth/csrf")
def csrf_compat() -> dict[str, Any]:
    """Compatibilidad: la API con JWT ya no usa CSRF, pero el cliente antiguo no falla."""
    return ok({"csrf_token": None, "deprecated": True, "auth": "bearer-jwt"})


@router.post("/auth/register")
async def register(request: Request) -> dict[str, Any]:
    ip, user_agent = _client(request)
    data = await read_json(request)
    clean = validate(
        data,
        {
            "name": "required|string|min:2|max:80",
            "email": "required|email|max:190",
            "password": "required|password|max:72",
            "role": "nullable|in:player,referee",
            "position": "nullable|in:portero,defensa,mediocampista,delantero,polivalente",
            "birthdate": "nullable|date",
        },
    )

    # Solo se puede elegir jugador o árbitro; el rol de administrador queda reservado.
    role = str(clean.get("role") or "player").lower()
    if role not in {"player", "referee"}:
        role = "player"

    email = str(clean["email"]).lower()
    if fetch_scalar("SELECT id FROM users WHERE email = :email", {"email": email}):
        raise ApiError(422, "EMAIL_TAKEN", "Ese correo ya está registrado.", {"email": "Ese correo ya está registrado."})

    password_hash = hash_password(clean["password"])
    with transaction() as conn:
        user_id, _ = execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (:name, :email, :hash, :role)",
            {"name": clean["name"], "email": email, "hash": password_hash, "role": role},
            conn,
        )
        execute(
            "INSERT INTO player_profiles (user_id, position, birthdate, avatar_color) VALUES (:id, :position, :birthdate, :color)",
            {
                "id": user_id,
                "position": clean.get("position") or "polivalente",
                "birthdate": clean.get("birthdate") or None,
                "color": random.choice(AVATAR_COLORS),
            },
            conn,
        )

    user = load_user(user_id)
    assert user is not None
    audit.log("auth.register", "user", user_id, user_id=user_id)
    return ok(_issue_session(user, ip, user_agent))


@router.post("/auth/login")
async def login(request: Request) -> dict[str, Any]:
    ip, user_agent = _client(request)
    data = await read_json(request)
    clean = validate(
        data,
        {"email": "required|email|max:190", "password": "required|string|max:72"},
    )
    email = str(clean["email"]).lower()

    attempts = int(
        fetch_scalar(
            """
            SELECT COUNT(*) FROM login_attempts
            WHERE email = :email AND ip_address = :ip AND success = 0 AND created_at > :since
            """,
            {"email": email, "ip": ip or "", "since": (datetime.now() - timedelta(minutes=15)).strftime("%Y-%m-%d %H:%M:%S")},
        )
        or 0
    )
    if attempts >= 5:
        raise ApiError(429, "TOO_MANY_ATTEMPTS", "Demasiados intentos fallidos. Espera 15 minutos antes de volver a intentarlo.")

    row = fetch_one("SELECT * FROM users WHERE email = :email LIMIT 1", {"email": email})
    valid = bool(row) and bool(int(row["is_active"] or 0)) and verify_password(clean["password"], row["password_hash"])

    execute(
        "INSERT INTO login_attempts (email, ip_address, success, created_at) VALUES (:email, :ip, :success, :now)",
        {"email": email, "ip": ip or "", "success": 1 if valid else 0, "now": _now()},
    )

    if not valid or row is None:
        raise ApiError(401, "INVALID_CREDENTIALS", "Correo o contraseña incorrectos.")

    execute("UPDATE users SET last_login_at = :now WHERE id = :id", {"now": _now(), "id": row["id"]})
    user = load_user(int(row["id"]))
    assert user is not None
    audit.log("auth.login", "user", int(user["id"]), user_id=int(user["id"]))
    return ok(_issue_session(user, ip, user_agent))


@router.post("/auth/refresh")
async def refresh(request: Request) -> dict[str, Any]:
    ip, user_agent = _client(request)
    data = await read_json(request)
    token = str(data.get("refresh_token") or "").strip()
    if not token:
        raise ApiError(401, "REFRESH_REQUIRED", "Falta el token de renovación.")
    rotated = rotate_refresh_token(token, ip, user_agent)
    user = load_user(int(rotated["user_id"]))
    if not user:
        raise ApiError(401, "AUTH_REQUIRED", "Tu cuenta no está disponible.")
    access_token, expires_in = create_access_token(int(user["id"]), user["role"])
    return ok(
        {
            **session_payload(user, player_stats(int(user["id"]))),
            "access_token": access_token,
            "token_type": "Bearer",
            "expires_in": expires_in,
            "refresh_token": rotated["refresh_token"],
            "refresh_expires_at": rotated["refresh_expires_at"],
        }
    )


@router.get("/auth/me")
def me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok(session_payload(user, player_stats(int(user["id"]))))


@router.post("/auth/logout")
async def logout(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    token = str(data.get("refresh_token") or "").strip()
    if token:
        try:
            revoke_refresh_token(token)
        except Exception:
            pass
    # Cerrar sesión invalida todos los refresh emitidos para la cuenta.
    revoke_user_tokens(int(user["id"]))
    audit.log("auth.logout", "user", int(user["id"]), user_id=int(user["id"]))
    return ok({"message": "Sesión cerrada correctamente."})


@router.put("/auth/profile")
async def update_profile(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)

    if "name" in data:
        clean_name = validate({"name": data.get("name")}, {"name": "required|string|min:2|max:80"})
        execute("UPDATE users SET name = :name WHERE id = :id", {"name": clean_name["name"], "id": user["id"]})

    profile_rules = {
        "position": "nullable|in:portero,defensa,mediocampista,delantero,polivalente",
        "secondary_position": "nullable|in:portero,defensa,mediocampista,delantero,polivalente",
        "dominant_foot": "nullable|in:derecha,izquierda,ambidiestro",
        "birthdate": "nullable|date",
        "height_cm": "nullable|int|min:100|max:250",
        "weight_kg": "nullable|numeric|min:30|max:250",
        "city": "nullable|string|max:80",
        "bio": "nullable|string|max:300",
        "avatar_color": "nullable|string|max:7",
        "nickname": "nullable|string|max:40",
        "skill_level": "nullable|in:principiante,intermedio,avanzado,competitivo",
        "availability": "nullable|string|max:120",
        "looking_for_team": "nullable|int|min:0|max:1",
        "preferred_number": "nullable|int|min:1|max:99",
    }
    provided = {key: data[key] for key in profile_rules if key in data}
    if provided:
        active_rules = {key: profile_rules[key] for key in provided}
        clean = validate(provided, active_rules)
        if "avatar_color" in provided and not is_hex_color(provided.get("avatar_color")):
            raise ApiError(
                422,
                "VALIDATION_ERROR",
                "El color debe tener formato hexadecimal.",
                {"avatar_color": "Usa un color como #1FD18A."},
            )
        # Las columnas NOT NULL conservan un valor válido aunque el cliente
        # envíe null explícito: evita un error 500 por restricción de MySQL.
        defaults = {
            "position": "polivalente",
            "dominant_foot": "derecha",
            "avatar_color": "#1FD18A",
            "skill_level": "intermedio",
            "looking_for_team": 0,
        }
        for column, fallback in defaults.items():
            if column in clean and clean[column] is None:
                clean[column] = fallback
        columns = list(provided.keys())
        assignments = ", ".join(f"{column} = :{column}" for column in columns)
        params = {column: clean.get(column) for column in columns}
        params["id"] = user["id"]
        _, rowcount = execute(f"UPDATE player_profiles SET {assignments} WHERE user_id = :id", params)
        if rowcount == 0:
            execute(
                "INSERT IGNORE INTO player_profiles (user_id, position) VALUES (:id, :position)",
                {"id": user["id"], "position": clean.get("position") or "polivalente"},
            )

    fresh = load_user(int(user["id"]))
    assert fresh is not None
    audit.log("profile.updated", "user", int(user["id"]), user_id=int(user["id"]))
    return ok(
        {
            **session_payload(fresh, player_stats(int(user["id"]))),
            "message": "Perfil actualizado correctamente.",
        }
    )


@router.put("/auth/password")
async def change_password(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    clean = validate(
        data,
        {"current_password": "required|string|max:72", "new_password": "required|password|max:72"},
    )

    current_hash = fetch_scalar("SELECT password_hash FROM users WHERE id = :id", {"id": user["id"]})
    if not verify_password(clean["current_password"], current_hash):
        raise ApiError(
            422,
            "WRONG_PASSWORD",
            "La contraseña actual no es correcta.",
            {"current_password": "Contraseña incorrecta."},
        )
    if verify_password(clean["new_password"], current_hash):
        raise ApiError(422, "SAME_PASSWORD", "La nueva contraseña debe ser distinta de la actual.")

    execute(
        "UPDATE users SET password_hash = :hash WHERE id = :id",
        {"hash": hash_password(clean["new_password"]), "id": user["id"]},
    )
    # Al cambiar la contraseña se cierran las demás sesiones.
    revoke_user_tokens(int(user["id"]))
    audit.log("profile.password_changed", "user", int(user["id"]), user_id=int(user["id"]))
    return ok({"message": "Contraseña actualizada. Vuelve a iniciar sesión en tus otros dispositivos."})


@router.get("/auth/permissions")
def my_permissions(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok({"role": user["role"], "permissions": capabilities(user["role"]), "role_profile": role_profile(user["role"])})
