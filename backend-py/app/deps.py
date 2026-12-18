from __future__ import annotations

from typing import Any, Callable

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import context
from .errors import ApiError
from .permissions import capabilities, role_profile
from .security import decode_access_token
from .users import load_user

bearer_scheme = HTTPBearer(auto_error=False)


def client_meta(request: Request) -> tuple[str | None, str | None]:
    forwarded = request.headers.get("x-forwarded-for")
    ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else None)
    return ip, request.headers.get("user-agent")


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    ip, user_agent = client_meta(request)
    context.client_ip.set(ip)
    context.client_user_agent.set(user_agent)

    if credentials is None or not credentials.credentials:
        raise ApiError(401, "AUTH_REQUIRED", "Debes iniciar sesión para realizar esta acción.")
    payload = decode_access_token(credentials.credentials)
    user = load_user(int(payload["sub"]))
    if not user:
        raise ApiError(401, "AUTH_REQUIRED", "Tu cuenta no está disponible. Inicia sesión nuevamente.")
    context.current_user_id.set(int(user["id"]))
    context.current_user_role.set(user["role"])
    return user


def require_roles(*roles: str) -> Callable[..., dict[str, Any]]:
    def dependency(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if user["role"] not in roles:
            raise ApiError(403, "FORBIDDEN", "No tienes permisos para realizar esta acción.")
        return user

    return dependency


def require_capability(capability: str) -> Callable[..., dict[str, Any]]:
    def dependency(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if not capabilities(user["role"]).get(capability):
            raise ApiError(403, "FORBIDDEN", "Tu rol no permite realizar esta acción.")
        return user

    return dependency


def session_payload(user: dict[str, Any], stats: dict[str, Any] | None = None) -> dict[str, Any]:
    return {
        "user": user,
        "stats": stats,
        "permissions": capabilities(user["role"]),
        "role_profile": role_profile(user["role"]),
    }
