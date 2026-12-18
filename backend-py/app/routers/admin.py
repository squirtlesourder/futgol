from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from .. import audit
from ..db import execute, fetch_all, fetch_one, fetch_scalar
from ..deps import require_roles
from ..errors import ApiError, ok
from ..stats import admin_audit_feed, admin_kpis, admin_qr_feed
from ..validation import int_query
from .common import paged, read_json

router = APIRouter(tags=["admin"], dependencies=[Depends(require_roles("admin"))])


@router.get("/admin/users")
def list_users(request: Request) -> dict[str, Any]:
    search = (request.query_params.get("search") or "").strip()
    role = request.query_params.get("role") or ""
    page = int_query(request.query_params.get("page"), 1, 1, 10000)
    per_page = int_query(request.query_params.get("per_page"), 50, 1, 100)
    offset = (page - 1) * per_page
    where = ["1=1"]
    params: dict[str, Any] = {}
    if search:
        where.append("(u.name LIKE :search OR u.email LIKE :search)")
        params["search"] = f"%{search}%"
    if role in {"player", "referee", "admin"}:
        where.append("u.role = :role")
        params["role"] = role
    where_sql = " AND ".join(where)

    total = int(
        fetch_one(f"SELECT COUNT(*) AS total FROM users u WHERE {where_sql}", params)["total"]
    )
    items = fetch_all(
        f"""
        SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.last_login_at,
               pp.position, pp.avatar_color,
               COALESCE(s.matches_played,0) AS matches_played, COALESCE(s.avg_rating,0) AS avg_rating,
               COALESCE(s.goals,0) AS goals, COALESCE(s.assists,0) AS assists
        FROM users u
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats s ON s.user_id = u.id
        WHERE {where_sql} ORDER BY FIELD(u.role,'admin','referee','player'), u.name
        LIMIT {per_page} OFFSET {offset}
        """,
        params,
    )
    for item in items:
        item["id"] = int(item["id"])
        item["is_active"] = bool(item["is_active"])
        item["matches_played"] = int(item["matches_played"] or 0)
        item["avg_rating"] = float(item["avg_rating"] or 0)
        item["goals"] = int(item["goals"] or 0)
        item["assists"] = int(item["assists"] or 0)
    return ok(paged(items, page, per_page, total))


@router.put("/admin/users/{user_id}/role")
async def update_role(user_id: int, request: Request, admin: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    if user_id == int(admin["id"]):
        raise ApiError(409, "SELF_ROLE", "No puedes cambiar tu propio rol.")
    data = await read_json(request)
    role = str(data.get("role") or "")
    if role not in {"player", "referee", "admin"}:
        raise ApiError(422, "VALIDATION_ERROR", "Rol no válido.")
    user = fetch_one("SELECT id, role FROM users WHERE id = :id", {"id": user_id})
    if not user:
        raise ApiError(404, "USER_NOT_FOUND", "El usuario no existe.")
    execute("UPDATE users SET role = :role WHERE id = :id", {"role": role, "id": user_id})
    if role == "player":
        execute(
            "INSERT IGNORE INTO player_profiles (user_id, position) VALUES (:id, 'polivalente')",
            {"id": user_id},
        )
    audit.log("admin.role_changed", "user", user_id, {"from": user["role"], "to": role})
    return ok({"message": "Rol actualizado correctamente."})


@router.put("/admin/users/{user_id}/active")
def toggle_active(user_id: int, admin: dict[str, Any] = Depends(require_roles("admin"))) -> dict[str, Any]:
    if user_id == int(admin["id"]):
        raise ApiError(409, "SELF_DEACTIVATE", "No puedes desactivar tu propia cuenta.")
    user = fetch_one("SELECT id, is_active FROM users WHERE id = :id", {"id": user_id})
    if not user:
        raise ApiError(404, "USER_NOT_FOUND", "El usuario no existe.")
    active = not bool(user["is_active"])
    execute("UPDATE users SET is_active = :active WHERE id = :id", {"active": 1 if active else 0, "id": user_id})
    audit.log(f"admin.user_{'activated' if active else 'deactivated'}", "user", user_id)
    if not active:
        from ..security import revoke_user_tokens

        revoke_user_tokens(user_id)
    return ok({"message": "Cuenta activada." if active else "Cuenta desactivada."})


@router.get("/admin/stats")
def admin_stats() -> dict[str, Any]:
    # Comparte las mismas consultas que /dashboard para no duplicar SQL.
    return ok(
        {
            **admin_kpis(),
            "audit": admin_audit_feed(),
            "qr_validations": admin_qr_feed(),
        }
    )


@router.get("/admin/audit")
def audit_log(request: Request) -> dict[str, Any]:
    page = int_query(request.query_params.get("page"), 1, 1, 10000)
    per_page = 50
    offset = (page - 1) * per_page
    total = int(fetch_scalar("SELECT COUNT(*) FROM audit_logs") or 0)
    items = fetch_all(
        f"""
        SELECT a.*, u.name AS user_name FROM audit_logs a
        LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at DESC LIMIT {per_page} OFFSET {offset}
        """
    )
    return ok(paged(items, page, per_page, total))
