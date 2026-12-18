from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from .. import audit
from ..db import execute, fetch_all, fetch_one, fetch_scalar, transaction
from ..deps import get_current_user
from ..errors import ApiError, ok
from ..services import tournament_service
from ..validation import int_query, is_hex_color, validate
from .common import as_int, paged, read_json

router = APIRouter(tags=["tournaments"])

STATUSES = {"draft", "open", "in_progress", "finished", "cancelled"}


def _show(tournament_id: int, user: dict[str, Any]) -> dict[str, Any]:
    tournament = fetch_one(
        """
        SELECT t.*, u.name AS creator_name, ct.name AS champion_name, ct.color AS champion_color
        FROM tournaments t JOIN users u ON u.id = t.created_by
        LEFT JOIN tournament_teams ct ON ct.id = t.champion_team_id
        WHERE t.id = :id LIMIT 1
        """,
        {"id": tournament_id},
    )
    if not tournament:
        raise ApiError(404, "TOURNAMENT_NOT_FOUND", "El torneo no existe.")
    for field in ("id", "max_teams", "team_size", "points_win", "points_draw", "champion_team_id"):
        tournament[field] = int(tournament[field]) if tournament.get(field) is not None else None

    teams = fetch_all(
        """
        SELECT tt.*, u.name AS captain_name,
               (SELECT COUNT(*) FROM tournament_team_members m WHERE m.team_id = tt.id) AS member_count
        FROM tournament_teams tt JOIN users u ON u.id = tt.captain_id
        WHERE tt.tournament_id = :id ORDER BY tt.id
        """,
        {"id": tournament_id},
    )
    members_by_team: dict[int, list[dict[str, Any]]] = {}
    member_rows = fetch_all(
        """
        SELECT ttm.team_id, u.id, u.name, pp.position, pp.avatar_color,
               (ttm.user_id = tt.captain_id) AS is_captain
        FROM tournament_team_members ttm
        JOIN users u ON u.id = ttm.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        JOIN tournament_teams tt ON tt.id = ttm.team_id
        WHERE tt.tournament_id = :id
        ORDER BY ttm.team_id, is_captain DESC, u.name
        """,
        {"id": tournament_id},
    )
    for member in member_rows:
        members_by_team.setdefault(int(member.pop("team_id")), []).append(member)

    for team in teams:
        team["id"] = int(team["id"])
        team["captain_id"] = int(team["captain_id"])
        team["clan_id"] = int(team["clan_id"]) if team["clan_id"] is not None else None
        team["member_count"] = int(team["member_count"] or 0)
        team["members"] = members_by_team.get(team["id"], [])

    fixtures = tournament_service.fixtures(tournament_id)
    standings = tournament_service.standings(tournament_id)
    rounds: dict[int, list[dict[str, Any]]] = {}
    for fixture in fixtures:
        rounds.setdefault(int(fixture["round_no"]), []).append(fixture)

    can_manage = user["role"] == "admin" or int(tournament["created_by"]) == int(user["id"])
    return {
        "tournament": tournament,
        "teams": teams,
        "standings": standings,
        "fixtures": fixtures,
        "bracket": rounds,
        "round_count": max(rounds.keys()) if rounds else 0,
        "permissions": {
            "can_manage": can_manage,
            "can_generate": (
                tournament["status"] in {"draft", "open"}
                and len(fixtures) == 0
                and len(teams) >= 2
                and can_manage
            ),
        },
    }


def _require_manage(tournament_id: int, user: dict[str, Any]) -> dict[str, Any]:
    tournament = fetch_one("SELECT * FROM tournaments WHERE id = :id", {"id": tournament_id})
    if not tournament:
        raise ApiError(404, "TOURNAMENT_NOT_FOUND", "El torneo no existe.")
    if user["role"] != "admin" and int(tournament["created_by"]) != int(user["id"]):
        raise ApiError(403, "FORBIDDEN", "No puedes administrar este torneo.")
    if tournament["status"] not in {"draft", "open"}:
        raise ApiError(409, "TOURNAMENT_LOCKED", "El torneo ya está en juego o finalizado.")
    return tournament


def _assert_users_available(tournament_id: int, user_ids: list[int]) -> None:
    if not user_ids:
        return
    params = {f"u{index}": value for index, value in enumerate(user_ids)}
    placeholders = ", ".join(f":u{index}" for index in range(len(user_ids)))
    total = int(
        fetch_scalar(
            f"SELECT COUNT(*) FROM users WHERE id IN ({placeholders}) AND is_active = 1",
            params,
        )
        or 0
    )
    if total != len(user_ids):
        raise ApiError(422, "INVALID_USER", "Uno de los jugadores no existe o está inactivo.")

    params["tournament_id"] = tournament_id
    row = fetch_one(
        f"""
        SELECT u.name FROM tournament_team_members m
        JOIN tournament_teams t ON t.id = m.team_id
        JOIN users u ON u.id = m.user_id
        WHERE t.tournament_id = :tournament_id AND m.user_id IN ({placeholders}) LIMIT 1
        """,
        params,
    )
    if row:
        raise ApiError(
            422,
            "PLAYER_ALREADY_IN_TOURNAMENT",
            f"{row['name']} ya pertenece a otro equipo de este torneo.",
        )


@router.get("/tournaments")
def list_tournaments(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    status = request.query_params.get("status") or ""
    page = int_query(request.query_params.get("page"), 1, 1, 10000)
    per_page = int_query(request.query_params.get("per_page"), 20, 1, 60)
    offset = (page - 1) * per_page
    where = ["1=1"]
    params: dict[str, Any] = {}
    if status in STATUSES:
        where.append("t.status = :status")
        params["status"] = status
    where_sql = " AND ".join(where)

    total = int(fetch_scalar(f"SELECT COUNT(*) FROM tournaments t WHERE {where_sql}", params) or 0)
    items = fetch_all(
        f"""
        SELECT t.*, u.name AS creator_name, ct.name AS champion_name, ct.color AS champion_color,
               (SELECT COUNT(*) FROM tournament_teams tt WHERE tt.tournament_id = t.id) AS team_count,
               (SELECT COUNT(*) FROM tournament_matches tm WHERE tm.tournament_id = t.id) AS fixture_count
        FROM tournaments t
        JOIN users u ON u.id = t.created_by
        LEFT JOIN tournament_teams ct ON ct.id = t.champion_team_id
        WHERE {where_sql}
        ORDER BY FIELD(t.status,'in_progress','open','draft','finished','cancelled'), t.start_date DESC
        LIMIT {per_page} OFFSET {offset}
        """,
        params,
    )
    for item in items:
        item["id"] = int(item["id"])
        item["team_count"] = int(item["team_count"] or 0)
        item["fixture_count"] = int(item["fixture_count"] or 0)
        item["max_teams"] = int(item["max_teams"] or 0)
        item["team_size"] = int(item["team_size"] or 0)
        item["can_manage"] = user["role"] == "admin" or int(item["created_by"]) == int(user["id"])
    return ok(paged(items, page, per_page, total))


@router.post("/tournaments")
async def create_tournament(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    clean = validate(
        data,
        {
            "name": "required|string|min:4|max:120",
            "description": "nullable|string|max:2000",
            "format": "required|in:league,knockout",
            "max_teams": "nullable|int|min:2|max:32",
            "team_size": "nullable|int|min:1|max:20",
            "start_date": "nullable|date",
            "end_date": "nullable|date",
            "location": "nullable|string|max:150",
            "rules": "nullable|string|max:3000",
            "points_win": "nullable|int|min:0|max:9",
            "points_draw": "nullable|int|min:0|max:9",
        },
    )
    if clean.get("end_date") and clean.get("start_date") and str(clean["end_date"]) < str(clean["start_date"]):
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "La fecha de término no puede ser anterior al inicio.",
            {"end_date": "Debe ser posterior al inicio."},
        )
    max_teams = clean.get("max_teams") or 8
    team_size = clean.get("team_size") or 7
    if team_size * 2 > 40:
        raise ApiError(422, "VALIDATION_ERROR", "El tamaño de equipo es demasiado grande.")

    tournament_id, _ = execute(
        """
        INSERT INTO tournaments (name, description, format, status, max_teams, team_size, points_win, points_draw,
                                 start_date, end_date, location, rules, created_by)
        VALUES (:name, :description, :format, 'draft', :max_teams, :team_size, :points_win, :points_draw,
                :start_date, :end_date, :location, :rules, :created_by)
        """,
        {
            "name": clean["name"],
            "description": clean.get("description") or None,
            "format": clean["format"],
            "max_teams": max_teams,
            "team_size": team_size,
            "points_win": clean.get("points_win", 3),
            "points_draw": clean.get("points_draw", 1),
            "start_date": clean.get("start_date") or None,
            "end_date": clean.get("end_date") or None,
            "location": clean.get("location") or None,
            "rules": clean.get("rules") or None,
            "created_by": user["id"],
        },
    )
    audit.log("tournament.created", "tournament", tournament_id)
    return ok(_show(tournament_id, user))


@router.put("/tournaments/{tournament_id}")
async def update_tournament(
    tournament_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    tournament = fetch_one("SELECT * FROM tournaments WHERE id = :id", {"id": tournament_id})
    if not tournament:
        raise ApiError(404, "TOURNAMENT_NOT_FOUND", "El torneo no existe.")
    if user["role"] != "admin" and int(tournament["created_by"]) != int(user["id"]):
        raise ApiError(403, "FORBIDDEN", "No puedes administrar este torneo.")
    if tournament["status"] == "finished":
        raise ApiError(409, "TOURNAMENT_FINISHED", "Un torneo finalizado no se puede editar.")

    data = await read_json(request)
    rules = {
        "name": "required|string|min:4|max:120",
        "description": "nullable|string|max:2000",
        "format": "required|in:league,knockout",
        "max_teams": "required|int|min:2|max:32",
        "team_size": "required|int|min:1|max:20",
        "start_date": "nullable|date",
        "end_date": "nullable|date",
        "location": "nullable|string|max:150",
        "rules": "nullable|string|max:3000",
        "points_win": "nullable|int|min:0|max:9",
        "points_draw": "nullable|int|min:0|max:9",
        "status": "nullable|in:draft,open,cancelled",
    }
    fields = {key: data[key] for key in rules if key in data}
    if not fields:
        raise ApiError(422, "VALIDATION_ERROR", "No hay campos para actualizar.")
    clean = validate(fields, {key: rules[key] for key in fields})

    if clean.get("format") and clean["format"] != tournament["format"]:
        fixtures = int(
            fetch_scalar(
                "SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = :id",
                {"id": tournament_id},
            )
            or 0
        )
        if fixtures > 0:
            raise ApiError(409, "FORMAT_LOCKED", "No puedes cambiar el formato después de generar el fixture.")

    columns = list(fields.keys())
    assignments = ", ".join(f"{column} = :{column}" for column in columns)
    params = {column: (clean.get(column) if clean.get(column) != "" else None) for column in columns}
    params["id"] = tournament_id
    execute(f"UPDATE tournaments SET {assignments} WHERE id = :id", params)
    audit.log("tournament.updated", "tournament", tournament_id)
    return ok(_show(tournament_id, user))


@router.get("/tournaments/{tournament_id}")
def get_tournament(tournament_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok(_show(tournament_id, user))


@router.post("/tournaments/{tournament_id}/teams")
async def add_team(
    tournament_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    tournament = _require_manage(tournament_id, user)
    data = await read_json(request)
    clean = validate(
        data,
        {
            "name": "required|string|min:2|max:80",
            "clan_id": "nullable|int|min:1",
            "captain_id": "nullable|int|min:1",
            "color": "nullable|string|max:7",
            "member_ids": "nullable|array",
        },
    )
    count = int(
        fetch_scalar("SELECT COUNT(*) FROM tournament_teams WHERE tournament_id = :id", {"id": tournament_id})
        or 0
    )
    if count >= int(tournament["max_teams"]):
        raise ApiError(422, "TOURNAMENT_FULL", "El torneo alcanzó el máximo de equipos.")

    captain_id = as_int(clean.get("captain_id")) or int(user["id"])
    raw_members = clean.get("member_ids")
    member_ids = [int(value) for value in raw_members] if isinstance(raw_members, list) else []
    member_ids = list(dict.fromkeys([captain_id, *member_ids]))
    _assert_users_available(tournament_id, member_ids)

    clan_id = as_int(clean.get("clan_id"))
    if clan_id and not fetch_scalar("SELECT id FROM clans WHERE id = :id", {"id": clan_id}):
        raise ApiError(422, "INVALID_CLAN", "El clan indicado no existe.")

    color = clean.get("color") or "#1FD18A"
    if not is_hex_color(color):
        color = "#1FD18A"

    with transaction() as conn:
        team_id, _ = execute(
            "INSERT INTO tournament_teams (tournament_id, name, clan_id, captain_id, color) VALUES (:t, :n, :c, :cap, :color)",
            {
                "t": tournament_id,
                "n": clean["name"],
                "c": clan_id or None,
                "cap": captain_id,
                "color": color,
            },
            conn,
        )
        for member_id in member_ids:
            execute(
                "INSERT INTO tournament_team_members (team_id, user_id) VALUES (:team_id, :user_id)",
                {"team_id": team_id, "user_id": member_id},
                conn,
            )

    audit.log("tournament.team_added", "tournament", tournament_id, {"team_id": team_id})
    return ok(_show(tournament_id, user))


@router.post("/tournaments/{tournament_id}/teams/{team_id}/members")
async def add_members(
    tournament_id: int,
    team_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    _require_manage(tournament_id, user)
    team = fetch_one(
        "SELECT * FROM tournament_teams WHERE id = :team_id AND tournament_id = :tournament_id",
        {"team_id": team_id, "tournament_id": tournament_id},
    )
    if not team:
        raise ApiError(404, "TEAM_NOT_FOUND", "El equipo no pertenece al torneo.")
    data = await read_json(request)
    raw_ids = data.get("user_ids") or []
    if not isinstance(raw_ids, list) or not raw_ids:
        raise ApiError(422, "VALIDATION_ERROR", "Selecciona al menos un jugador.")
    user_ids = list(dict.fromkeys(int(value) for value in raw_ids))
    _assert_users_available(tournament_id, user_ids)
    for member_id in user_ids:
        execute(
            "INSERT IGNORE INTO tournament_team_members (team_id, user_id) VALUES (:team_id, :user_id)",
            {"team_id": team_id, "user_id": member_id},
        )
    audit.log("tournament.members_added", "tournament", tournament_id, {"team_id": team_id, "count": len(user_ids)})
    return ok(_show(tournament_id, user))


@router.delete("/tournaments/{tournament_id}/teams/{team_id}/members/{user_id}")
def remove_member(
    tournament_id: int,
    team_id: int,
    user_id: int,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    _require_manage(tournament_id, user)
    team = fetch_one(
        "SELECT * FROM tournament_teams WHERE id = :team_id AND tournament_id = :tournament_id",
        {"team_id": team_id, "tournament_id": tournament_id},
    )
    if not team:
        raise ApiError(404, "TEAM_NOT_FOUND", "El equipo no pertenece al torneo.")
    if int(team["captain_id"]) == user_id:
        raise ApiError(409, "CAPTAIN_LOCKED", "No puedes quitar al capitán del equipo.")
    execute(
        "DELETE FROM tournament_team_members WHERE team_id = :team_id AND user_id = :user_id",
        {"team_id": team_id, "user_id": user_id},
    )
    audit.log("tournament.member_removed", "tournament", tournament_id, {"team_id": team_id, "user_id": user_id})
    return ok(_show(tournament_id, user))


@router.delete("/tournaments/{tournament_id}/teams/{team_id}")
def delete_team(
    tournament_id: int,
    team_id: int,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    _require_manage(tournament_id, user)
    fixtures = int(
        fetch_scalar(
            "SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = :id",
            {"id": tournament_id},
        )
        or 0
    )
    if fixtures > 0:
        raise ApiError(409, "FIXTURE_EXISTS", "No puedes eliminar equipos después de generar el fixture.")
    execute(
        "DELETE FROM tournament_teams WHERE id = :team_id AND tournament_id = :tournament_id",
        {"team_id": team_id, "tournament_id": tournament_id},
    )
    audit.log("tournament.team_deleted", "tournament", tournament_id, {"team_id": team_id})
    return ok(_show(tournament_id, user))


@router.post("/tournaments/{tournament_id}/generate")
def generate_fixture(tournament_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    _require_manage(tournament_id, user)
    fixtures = tournament_service.generate(tournament_id)
    audit.log("tournament.fixture_generated", "tournament", tournament_id, {"fixtures": len(fixtures)})
    return ok(_show(tournament_id, user))
