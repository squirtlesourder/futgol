from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from .config import settings
from .db import execute, fetch_one
from .errors import ApiError

ACCESS_TYPE = "access"


def hash_password(password: str) -> str:
    if len(password.encode("utf-8")) > 72:
        raise ApiError(422, "PASSWORD_TOO_LONG", "La contraseña no puede superar los 72 bytes.")
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=settings.password_cost)).decode("utf-8")


def verify_password(password: str, password_hash: str | None) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: int, role: str) -> tuple[str, int]:
    now = datetime.now(timezone.utc)
    expires = now + timedelta(minutes=settings.access_token_minutes)
    payload = {
        "sub": str(user_id),
        "role": role,
        "type": ACCESS_TYPE,
        "iss": settings.jwt_issuer,
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
        "jti": secrets.token_urlsafe(16),
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return token, settings.access_token_minutes * 60


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            issuer=settings.jwt_issuer,
            options={"require": ["exp", "sub", "type"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise ApiError(401, "TOKEN_EXPIRED", "Tu sesión expiró. Vuelve a iniciar sesión.") from exc
    except jwt.InvalidTokenError as exc:
        raise ApiError(401, "TOKEN_INVALID", "El token de sesión no es válido.") from exc
    if payload.get("type") != ACCESS_TYPE:
        raise ApiError(401, "TOKEN_INVALID", "El token de sesión no es válido.")
    return payload


def _hash_refresh(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_refresh_token(user_id: int, ip: str | None = None, user_agent: str | None = None) -> tuple[str, str]:
    token = secrets.token_urlsafe(48)
    expires = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_days)
    token_hash = _hash_refresh(token)
    expires_sql = expires.strftime("%Y-%m-%d %H:%M:%S")
    execute(
        """
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip_address, user_agent)
        VALUES (:user_id, :token_hash, :expires_at, :ip, :user_agent)
        """,
        {
            "user_id": user_id,
            "token_hash": token_hash,
            "expires_at": expires_sql,
            "ip": (ip or "")[:45] or None,
            "user_agent": (user_agent or "")[:255] or None,
        },
    )
    return token, expires_sql


def rotate_refresh_token(
    token: str,
    ip: str | None = None,
    user_agent: str | None = None,
) -> dict[str, Any]:
    token_hash = _hash_refresh(token)
    row = fetch_one(
        """
        SELECT rt.*, u.id AS uid, u.role, u.is_active
        FROM refresh_tokens rt
        JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = :token_hash LIMIT 1
        """,
        {"token_hash": token_hash},
    )
    if not row:
        raise ApiError(401, "REFRESH_INVALID", "La sesión ya no es válida. Inicia sesión nuevamente.")
    if row["revoked_at"] is not None:
        raise ApiError(401, "REFRESH_REVOKED", "La sesión fue cerrada. Inicia sesión nuevamente.")
    if not int(row["is_active"] or 0):
        raise ApiError(403, "ACCOUNT_INACTIVE", "Tu cuenta está desactivada.")
    if str(row["expires_at"]) < datetime.now().strftime("%Y-%m-%d %H:%M:%S"):
        raise ApiError(401, "REFRESH_EXPIRED", "La sesión expiró. Inicia sesión nuevamente.")

    # Rotacion: el refresh anterior se invalida en cuanto se usa.
    execute(
        "UPDATE refresh_tokens SET revoked_at = :now WHERE id = :id AND revoked_at IS NULL",
        {"now": datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "id": row["id"]},
    )
    new_token, expires_at = issue_refresh_token(int(row["user_id"]), ip, user_agent)
    return {
        "user_id": int(row["user_id"]),
        "refresh_token": new_token,
        "refresh_expires_at": expires_at,
    }


def revoke_refresh_token(token: str) -> None:
    execute(
        "UPDATE refresh_tokens SET revoked_at = :now WHERE token_hash = :token_hash AND revoked_at IS NULL",
        {"now": datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "token_hash": _hash_refresh(token)},
    )


def revoke_user_tokens(user_id: int) -> None:
    execute(
        "UPDATE refresh_tokens SET revoked_at = :now WHERE user_id = :user_id AND revoked_at IS NULL",
        {"now": datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "user_id": user_id},
    )
