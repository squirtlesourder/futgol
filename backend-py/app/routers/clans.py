from __future__ import annotations

import re
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Request

from .. import audit
from ..db import execute, fetch_all, fetch_one, fetch_scalar, transaction
from ..deps import get_current_user
from ..errors import ApiError, ok
from ..validation import int_query, is_hex_color, validate
from .common import as_bool, paged, read_json

router = APIRouter(tags=["clans"])


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _dt(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%d %H:%M:%S")


def _show(clan_id: int, user: dict[str, Any]) -> dict[str, Any]:
    clan = fetch_one(
        """
        SELECT c.*, u.name AS creator_name,
               (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'active') AS member_count,
               (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'pending') AS pending_count,
               COALESCE((
                 SELECT AVG(s.avg_rating) FROM clan_members m
                 JOIN v_player_stats s ON s.user_id = m.user_id
                 WHERE m.clan_id = c.id AND m.status = 'active' AND s.avg_rating > 0
               ), 0) AS avg_rating,
               COALESCE(
                 (SELECT MAX(p.created_at) FROM clan_posts p WHERE p.clan_id = c.id),
                 c.created_at
               ) AS last_activity
        FROM clans c JOIN users u ON u.id = c.created_by WHERE c.id = :id
        """,
        {"id": clan_id},
    )
    if not clan:
        raise ApiError(404, "CLAN_NOT_FOUND", "El clan no existe.")
    clan["id"] = int(clan["id"])
    clan["member_count"] = int(clan["member_count"] or 0)
    clan["pending_count"] = int(clan["pending_count"] or 0)
    clan["avg_rating"] = float(clan["avg_rating"] or 0)

    mine = fetch_one(
        "SELECT role, status FROM clan_members WHERE clan_id = :id AND user_id = :user_id",
        {"id": clan_id, "user_id": user["id"]},
    )
    is_leader = bool(mine and mine["status"] == "active" and mine["role"] == "leader")
    is_officer = bool(mine and mine["status"] == "active" and mine["role"] in {"leader", "officer"})

    members = fetch_all(
        """
        SELECT m.id, m.role, m.status, m.joined_at, u.id AS user_id, u.name,
               pp.position, pp.avatar_color, COALESCE(s.avg_rating,0) AS avg_rating,
               COALESCE(s.matches_played,0) AS matches_played
        FROM clan_members m
        JOIN users u ON u.id = m.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats s ON s.user_id = u.id
        WHERE m.clan_id = :id AND (m.status = 'active' OR :officer = 1)
        ORDER BY FIELD(m.role,'leader','officer','member'), FIELD(m.status,'active','pending'), u.name
        """,
        {"id": clan_id, "officer": 1 if is_officer else 0},
    )
    for member in members:
        member["id"] = int(member["id"])
        member["user_id"] = int(member["user_id"])
        member["avg_rating"] = float(member["avg_rating"] or 0)
        member["matches_played"] = int(member["matches_played"] or 0)

    posts = fetch_all(
        """
        SELECT p.id, p.content, p.created_at, u.id AS user_id, u.name, pp.avatar_color
        FROM clan_posts p JOIN users u ON u.id = p.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        WHERE p.clan_id = :id ORDER BY p.created_at DESC LIMIT 40
        """,
        {"id": clan_id},
    )
    for post in posts:
        post["id"] = int(post["id"])
        post["user_id"] = int(post["user_id"])

    challenges = fetch_all(
        """
        SELECT ch.*, c1.name AS challenger_name, c1.tag AS challenger_tag, c1.color AS challenger_color,
               c2.name AS opponent_name, c2.tag AS opponent_tag, c2.color AS opponent_color,
               u.name AS proposed_by_name, m.title AS match_title
        FROM clan_challenges ch
        JOIN clans c1 ON c1.id = ch.challenger_clan_id
        JOIN clans c2 ON c2.id = ch.opponent_clan_id
        JOIN users u ON u.id = ch.proposed_by
        LEFT JOIN matches m ON m.id = ch.match_id
        WHERE ch.challenger_clan_id = :id OR ch.opponent_clan_id = :id
        ORDER BY FIELD(ch.status,'pending','accepted','completed','rejected','cancelled'), ch.proposed_date DESC
        """,
        {"id": clan_id},
    )
    for challenge in challenges:
        for field in ("id", "challenger_clan_id", "opponent_clan_id", "proposed_by", "match_id", "responded_by"):
            if challenge.get(field) is not None:
                challenge[field] = int(challenge[field])

    return {
        "clan": clan,
        "members": members,
        "posts": posts,
        "challenges": challenges,
        "my_membership": mine,
        "permissions": {
            "is_member": bool(mine and mine["status"] == "active"),
            "is_leader": is_leader,
            "is_officer": is_officer,
            "can_post": bool(mine and mine["status"] == "active"),
            "can_manage_members": is_officer,
            "can_challenge": is_officer,
        },
    }


def _require_officer(clan_id: int, user: dict[str, Any]) -> None:
    if user["role"] == "admin":
        return
    role = fetch_scalar(
        "SELECT role FROM clan_members WHERE clan_id = :id AND user_id = :user_id AND status = 'active'",
        {"id": clan_id, "user_id": user["id"]},
    )
    if role not in {"leader", "officer"}:
        raise ApiError(403, "FORBIDDEN", "Solo el líder o un oficial del clan puede realizar esta acción.")


def _require_leader(clan_id: int, user: dict[str, Any]) -> None:
    if user["role"] == "admin":
        return
    role = fetch_scalar(
        "SELECT role FROM clan_members WHERE clan_id = :id AND user_id = :user_id AND status = 'active'",
        {"id": clan_id, "user_id": user["id"]},
    )
    if role != "leader":
        raise ApiError(403, "FORBIDDEN", "Solo el líder del clan puede realizar esta acción.")


@router.get("/clans")
def list_clans(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    search = (request.query_params.get("search") or "").strip()
    membership = request.query_params.get("membership") or "all"
    access = request.query_params.get("access") or ""
    sort = request.query_params.get("sort") or "activity"
    page = int_query(request.query_params.get("page"), 1, 1, 10000)
    per_page = int_query(request.query_params.get("per_page"), 20, 1, 60)
    offset = (page - 1) * per_page

    where = ["1=1"]
    params: dict[str, Any] = {"user_id": user["id"]}
    if search:
        where.append("(c.name LIKE :search OR c.tag LIKE :search OR c.description LIKE :search)")
        params["search"] = f"%{search}%"
    if access == "open":
        where.append("c.is_open = 1")
    elif access == "request":
        where.append("c.is_open = 0")
    if membership == "mine":
        where.append("mine.status = 'active'")
    elif membership == "pending":
        where.append("mine.status = 'pending'")
    elif membership == "none":
        where.append("mine.status IS NULL")

    order = {
        "members": "member_count DESC, c.name ASC",
        "name": "c.name ASC",
        "newest": "c.created_at DESC",
    }.get(sort, "last_activity DESC, member_count DESC, c.name ASC")

    where_sql = " AND ".join(where)
    total = int(
        fetch_scalar(
            f"""
            SELECT COUNT(*)
            FROM clans c
            LEFT JOIN clan_members mine ON mine.clan_id = c.id AND mine.user_id = :user_id
            WHERE {where_sql}
            """,
            params,
        )
        or 0
    )
    items = fetch_all(
        f"""
        SELECT c.*, u.name AS creator_name,
               (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'active') AS member_count,
               (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'pending') AS pending_count,
               COALESCE((
                 SELECT AVG(s.avg_rating) FROM clan_members m
                 JOIN v_player_stats s ON s.user_id = m.user_id
                 WHERE m.clan_id = c.id AND m.status = 'active' AND s.avg_rating > 0
               ), 0) AS avg_rating,
               COALESCE(
                 (SELECT MAX(p.created_at) FROM clan_posts p WHERE p.clan_id = c.id),
                 c.created_at
               ) AS last_activity,
               mine.status AS my_status, mine.role AS my_role
        FROM clans c
        JOIN users u ON u.id = c.created_by
        LEFT JOIN clan_members mine ON mine.clan_id = c.id AND mine.user_id = :user_id
        WHERE {where_sql}
        ORDER BY {order}
        LIMIT {per_page} OFFSET {offset}
        """,
        params,
    )
    for item in items:
        item["id"] = int(item["id"])
        item["member_count"] = int(item["member_count"] or 0)
        item["pending_count"] = int(item["pending_count"] or 0)
        item["avg_rating"] = float(item["avg_rating"] or 0)
    summary = fetch_one(
        """
        SELECT COUNT(*) AS clans,
               COALESCE(SUM(is_open), 0) AS open_clans,
               (SELECT COUNT(*) FROM clan_members WHERE status = 'active') AS members,
               (SELECT COUNT(*) FROM clan_members WHERE user_id = :user_id AND status = 'active') AS my_clans,
               (SELECT COUNT(*) FROM clan_members WHERE user_id = :user_id AND status = 'pending') AS pending_requests
        FROM clans
        """,
        {"user_id": user["id"]},
    ) or {}
    for key in ("clans", "open_clans", "members", "my_clans", "pending_requests"):
        summary[key] = int(summary.get(key) or 0)
    return ok(
        {
            **paged(items, page, per_page, total),
            "summary": summary,
            "filters": {"membership": membership, "access": access, "sort": sort},
        }
    )


@router.post("/clans")
async def create_clan(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    clean = validate(
        data,
        {
            "name": "required|string|min:3|max:80",
            "tag": "required|string|min:2|max:8",
            "description": "nullable|string|max:500",
            "color": "nullable|string|max:7",
            "is_open": "nullable|int|min:0|max:1",
        },
    )
    tag = re.sub(r"[^A-Za-z0-9]", "", str(clean["tag"])).upper()
    if len(tag) < 2:
        raise ApiError(422, "VALIDATION_ERROR", "El tag debe tener al menos 2 letras o números.", {"tag": "Tag inválido."})
    color = clean.get("color") or "#1FD18A"
    if not is_hex_color(color):
        color = "#1FD18A"

    if fetch_scalar(
        "SELECT id FROM clans WHERE name = :name OR tag = :tag",
        {"name": clean["name"], "tag": tag},
    ):
        raise ApiError(422, "CLAN_EXISTS", "Ya existe un clan con ese nombre o tag.")

    with transaction() as conn:
        clan_id, _ = execute(
            "INSERT INTO clans (name, tag, description, color, is_open, created_by) VALUES (:name, :tag, :description, :color, :is_open, :created_by)",
            {
                "name": clean["name"],
                "tag": tag,
                "description": clean.get("description") or None,
                "color": color,
                "is_open": clean.get("is_open", 1),
                "created_by": user["id"],
            },
            conn,
        )
        execute(
            "INSERT INTO clan_members (clan_id, user_id, role, status) VALUES (:clan_id, :user_id, 'leader', 'active')",
            {"clan_id": clan_id, "user_id": user["id"]},
            conn,
        )
    audit.log("clan.created", "clan", clan_id)
    return ok(_show(clan_id, user))


@router.get("/clans/{clan_id}")
def get_clan(clan_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok(_show(clan_id, user))


@router.put("/clans/{clan_id}")
async def update_clan(
    clan_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    _require_leader(clan_id, user)
    data = await read_json(request)
    clean = validate(
        data,
        {
            "description": "nullable|string|max:500",
            "color": "nullable|string|max:7",
            "is_open": "nullable|int|min:0|max:1",
        },
    )
    updates: dict[str, Any] = {}
    if "description" in data:
        updates["description"] = clean.get("description") or None
    if "color" in data:
        color = clean.get("color") or "#1FD18A"
        updates["color"] = color if is_hex_color(color) else "#1FD18A"
    if "is_open" in data:
        updates["is_open"] = 1 if int(clean.get("is_open") or 0) else 0
    if not updates:
        raise ApiError(422, "VALIDATION_ERROR", "No hay cambios para guardar.")

    assignments = ", ".join(f"{column} = :{column}" for column in updates)
    updates["id"] = clan_id
    execute(f"UPDATE clans SET {assignments} WHERE id = :id", updates)
    audit.log("clan.updated", "clan", clan_id, {"fields": sorted(updates.keys() - {"id"})})
    return ok({**_show(clan_id, user), "message": "Clan actualizado correctamente."})


@router.post("/clans/{clan_id}/join")
def join_clan(clan_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    clan = fetch_one("SELECT * FROM clans WHERE id = :id", {"id": clan_id})
    if not clan:
        raise ApiError(404, "CLAN_NOT_FOUND", "El clan no existe.")
    existing = fetch_one(
        "SELECT * FROM clan_members WHERE clan_id = :clan_id AND user_id = :user_id",
        {"clan_id": clan_id, "user_id": user["id"]},
    )
    if existing and existing["status"] in {"pending", "active"}:
        return ok(
            {
                "status": existing["status"],
                "message": "Ya eres miembro del clan." if existing["status"] == "active" else "Tu solicitud ya está pendiente.",
            }
        )
    status = "active" if int(clan["is_open"]) == 1 else "pending"
    if existing:
        execute(
            "UPDATE clan_members SET status = :status, role = 'member', joined_at = :now WHERE id = :id",
            {"status": status, "now": _now(), "id": existing["id"]},
        )
    else:
        execute(
            "INSERT INTO clan_members (clan_id, user_id, role, status) VALUES (:clan_id, :user_id, 'member', :status)",
            {"clan_id": clan_id, "user_id": user["id"], "status": status},
        )
    audit.log("clan.joined", "clan", clan_id, {"status": status})
    return ok(
        {
            "status": status,
            "message": (
                "Te uniste al clan. Ya puedes publicar en el muro."
                if status == "active"
                else "Solicitud enviada. El líder debe aprobarla."
            ),
        }
    )


@router.delete("/clans/{clan_id}/leave")
def leave_clan(clan_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    member = fetch_one(
        "SELECT * FROM clan_members WHERE clan_id = :clan_id AND user_id = :user_id",
        {"clan_id": clan_id, "user_id": user["id"]},
    )
    if not member:
        raise ApiError(404, "NOT_MEMBER", "No perteneces a este clan.")
    if member["role"] == "leader":
        raise ApiError(409, "LEADER_CANNOT_LEAVE", "El líder no puede abandonar el clan mientras siga siendo líder.")
    execute("DELETE FROM clan_members WHERE id = :id", {"id": member["id"]})
    audit.log("clan.left", "clan", clan_id)
    return ok({"message": "Saliste del clan."})


@router.post("/clans/{clan_id}/members/{member_id}/respond")
async def respond_member(
    clan_id: int,
    member_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    _require_officer(clan_id, user)
    data = await read_json(request)
    accept = as_bool(data.get("accept"))
    member = fetch_one(
        "SELECT * FROM clan_members WHERE id = :member_id AND clan_id = :clan_id",
        {"member_id": member_id, "clan_id": clan_id},
    )
    if not member or member["status"] != "pending":
        raise ApiError(404, "PENDING_NOT_FOUND", "La solicitud no existe o ya fue revisada.")
    execute(
        "UPDATE clan_members SET status = :status WHERE id = :id",
        {"status": "active" if accept else "rejected", "id": member_id},
    )
    audit.log(
        f"clan.member_{'approved' if accept else 'rejected'}",
        "clan",
        clan_id,
        {"user_id": int(member["user_id"])},
    )
    return ok({"message": "Solicitud aprobada." if accept else "Solicitud rechazada."})


@router.put("/clans/{clan_id}/members/{member_id}/role")
async def update_member_role(
    clan_id: int,
    member_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    _require_leader(clan_id, user)
    data = await read_json(request)
    role = str(data.get("role") or "")
    if role not in {"officer", "member"}:
        raise ApiError(422, "VALIDATION_ERROR", "Rol no válido.")
    member = fetch_one(
        "SELECT * FROM clan_members WHERE id = :member_id AND clan_id = :clan_id AND role <> 'leader'",
        {"member_id": member_id, "clan_id": clan_id},
    )
    if not member:
        raise ApiError(404, "MEMBER_NOT_FOUND", "El miembro no existe o es el líder.")
    execute("UPDATE clan_members SET role = :role WHERE id = :id", {"role": role, "id": member_id})
    audit.log("clan.member_role", "clan", clan_id, {"member_id": member_id, "role": role})
    return ok({"message": "Rol del miembro actualizado."})


@router.delete("/clans/{clan_id}/members/{member_id}")
def remove_member(clan_id: int, member_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    _require_officer(clan_id, user)
    member = fetch_one(
        "SELECT * FROM clan_members WHERE id = :member_id AND clan_id = :clan_id AND role <> 'leader'",
        {"member_id": member_id, "clan_id": clan_id},
    )
    if not member:
        raise ApiError(404, "MEMBER_NOT_FOUND", "El miembro no existe o es el líder.")
    execute("DELETE FROM clan_members WHERE id = :id", {"id": member_id})
    audit.log("clan.member_removed", "clan", clan_id, {"user_id": int(member["user_id"])})
    return ok({"message": "Miembro eliminado del clan."})


@router.post("/clans/{clan_id}/posts")
async def create_post(
    clan_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    member = fetch_scalar(
        "SELECT 1 FROM clan_members WHERE clan_id = :clan_id AND user_id = :user_id AND status = 'active'",
        {"clan_id": clan_id, "user_id": user["id"]},
    )
    if not member:
        raise ApiError(403, "NOT_MEMBER", "Debes ser miembro activo para publicar.")
    data = await read_json(request)
    clean = validate(data, {"content": "required|string|min:2|max:1000"})
    execute(
        "INSERT INTO clan_posts (clan_id, user_id, content, created_at) VALUES (:clan_id, :user_id, :content, :now)",
        {"clan_id": clan_id, "user_id": user["id"], "content": clean["content"], "now": _now()},
    )
    audit.log("clan.post_created", "clan", clan_id)
    return ok(_show(clan_id, user))


@router.delete("/clans/{clan_id}/posts/{post_id}")
def delete_post(
    clan_id: int,
    post_id: int,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    post = fetch_one(
        "SELECT * FROM clan_posts WHERE id = :post_id AND clan_id = :clan_id",
        {"post_id": post_id, "clan_id": clan_id},
    )
    if not post:
        raise ApiError(404, "POST_NOT_FOUND", "La publicación no existe.")
    role = fetch_scalar(
        "SELECT role FROM clan_members WHERE clan_id = :clan_id AND user_id = :user_id AND status = 'active'",
        {"clan_id": clan_id, "user_id": user["id"]},
    )
    if int(post["user_id"]) != int(user["id"]) and role not in {"leader", "officer"} and user["role"] != "admin":
        raise ApiError(403, "FORBIDDEN", "No puedes eliminar esta publicación.")
    execute("DELETE FROM clan_posts WHERE id = :id", {"id": post_id})
    audit.log("clan.post_deleted", "clan", clan_id, {"post_id": post_id})
    return ok(_show(clan_id, user))


@router.post("/clans/challenges")
async def create_challenge(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    clean = validate(
        data,
        {
            "challenger_clan_id": "required|int|min:1",
            "opponent_clan_id": "required|int|min:1",
            "proposed_date": "required|datetime",
            "location": "required|string|min:3|max:150",
            "message": "nullable|string|max:500",
        },
    )
    challenger_id = int(clean["challenger_clan_id"])
    opponent_id = int(clean["opponent_clan_id"])
    if challenger_id == opponent_id:
        raise ApiError(422, "SAME_CLAN", "Un clan no puede desafiarse a sí mismo.")
    if _dt(clean["proposed_date"]) < datetime.now():
        raise ApiError(422, "DATE_IN_PAST", "La fecha del desafío debe ser futura.")
    _require_officer(challenger_id, user)

    if not fetch_one("SELECT id, name FROM clans WHERE id = :id", {"id": opponent_id}):
        raise ApiError(422, "CLAN_NOT_FOUND", "El clan rival no existe.")
    pending = fetch_scalar(
        """
        SELECT id FROM clan_challenges
        WHERE status = 'pending' AND ((challenger_clan_id = :challenger AND opponent_clan_id = :opponent)
           OR (challenger_clan_id = :opponent AND opponent_clan_id = :challenger))
        """,
        {"challenger": challenger_id, "opponent": opponent_id},
    )
    if pending:
        raise ApiError(409, "CHALLENGE_PENDING", "Ya existe un desafío pendiente entre estos clanes.")

    challenge_id, _ = execute(
        """
        INSERT INTO clan_challenges (challenger_clan_id, opponent_clan_id, proposed_by, message, proposed_date, location, status)
        VALUES (:challenger, :opponent, :proposed_by, :message, :proposed_date, :location, 'pending')
        """,
        {
            "challenger": challenger_id,
            "opponent": opponent_id,
            "proposed_by": user["id"],
            "message": clean.get("message") or None,
            "proposed_date": clean["proposed_date"],
            "location": clean["location"],
        },
    )
    audit.log("clan.challenge_created", "clan_challenge", challenge_id)
    return ok({"id": challenge_id, "message": "Desafío enviado. El clan rival debe aceptarlo."})


@router.post("/clans/challenges/{challenge_id}/respond")
async def respond_challenge(
    challenge_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    challenge = fetch_one("SELECT * FROM clan_challenges WHERE id = :id", {"id": challenge_id})
    if not challenge:
        raise ApiError(404, "CHALLENGE_NOT_FOUND", "El desafío no existe.")
    if challenge["status"] != "pending":
        raise ApiError(409, "CHALLENGE_REVIEWED", "Este desafío ya fue respondido.")
    _require_officer(int(challenge["opponent_clan_id"]), user)

    data = await read_json(request)
    accept = as_bool(data.get("accept"))
    if not accept:
        execute(
            "UPDATE clan_challenges SET status = 'rejected', responded_by = :user_id, responded_at = :now WHERE id = :id",
            {"user_id": user["id"], "now": _now(), "id": challenge_id},
        )
        audit.log("clan.challenge_rejected", "clan_challenge", challenge_id)
        return ok({"message": "Desafío rechazado."})

    clans = fetch_all(
        "SELECT * FROM clans WHERE id IN (:challenger, :opponent)",
        {"challenger": challenge["challenger_clan_id"], "opponent": challenge["opponent_clan_id"]},
    )
    by_id = {int(clan["id"]): clan for clan in clans}
    home = by_id.get(int(challenge["challenger_clan_id"]))
    away = by_id.get(int(challenge["opponent_clan_id"]))
    if not home or not away:
        raise ApiError(409, "CLAN_MISSING", "Uno de los clanes ya no existe.")

    title = f"Clan War · {home['name']} vs {away['name']}"[:120]
    proposed = _dt(str(challenge["proposed_date"]))
    with transaction() as conn:
        match_id, _ = execute(
            """
            INSERT INTO matches (title, description, match_date, location, max_players, team_size, status,
                                 organizer_id, registration_closes_at)
            VALUES (:title, :description, :match_date, :location, 20, 10, 'scheduled', :organizer_id, :closes)
            """,
            {
                "title": title,
                "description": "Desafío oficial entre clanes Futgool. " + (challenge.get("message") or ""),
                "match_date": challenge["proposed_date"],
                "location": challenge["location"],
                "organizer_id": user["id"],
                "closes": (proposed - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M:%S"),
            },
            conn,
        )
        execute(
            """
            UPDATE clan_challenges SET status = 'accepted', responded_by = :user_id,
                   responded_at = :now, match_id = :match_id WHERE id = :id
            """,
            {"user_id": user["id"], "now": _now(), "match_id": match_id, "id": challenge_id},
            conn,
        )
    audit.log("clan.challenge_accepted", "clan_challenge", challenge_id, {"match_id": match_id})
    return ok(
        {
            "message": "Desafío aceptado. Se creó el partido para coordinar la inscripción.",
            "match_id": match_id,
        }
    )
