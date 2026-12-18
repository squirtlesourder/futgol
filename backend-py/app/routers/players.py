from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from ..db import fetch_all, fetch_one
from ..deps import get_current_user
from ..errors import ApiError, ok
from ..users import player_stats
from ..validation import int_query
from .common import paged

router = APIRouter(tags=["players"])

POSITIONS = {"portero", "defensa", "mediocampista", "delantero", "polivalente"}


def _format_player(player: dict[str, Any]) -> dict[str, Any]:
    for field in (
        "id",
        "matches_played",
        "goals",
        "assists",
        "ratings_count",
        "wins",
        "draws",
        "losses",
        "height_cm",
        "preferred_number",
    ):
        if field in player and player[field] is not None:
            player[field] = int(player[field])
    for field in ("avg_rating", "weight_kg"):
        if field in player and player[field] is not None:
            player[field] = float(player[field])
    if "looking_for_team" in player:
        player["looking_for_team"] = bool(player["looking_for_team"])
    player["avatar_color"] = player.get("avatar_color") or "#1FD18A"
    player["position"] = player.get("position") or "polivalente"
    player["skill_level"] = player.get("skill_level") or "intermedio"
    return player


@router.get("/players")
def list_players(
    request: Request,
    _: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    search = (request.query_params.get("search") or "").strip()
    position = request.query_params.get("position") or ""
    skill = request.query_params.get("skill_level") or ""
    looking = request.query_params.get("looking_for_team") or ""
    sort = request.query_params.get("sort") or "rating"
    page = int_query(request.query_params.get("page"), 1, 1, 10000)
    per_page = int_query(request.query_params.get("per_page"), 20, 1, 60)
    offset = (page - 1) * per_page

    where = ["u.role = 'player'", "u.is_active = 1"]
    params: dict[str, Any] = {}
    if search:
        where.append("(u.name LIKE :search OR pp.city LIKE :search OR pp.nickname LIKE :search OR pp.availability LIKE :search)")
        params["search"] = f"%{search}%"
    if position in POSITIONS:
        where.append("(pp.position = :position OR pp.secondary_position = :position)")
        params["position"] = position
    if skill in {"principiante", "intermedio", "avanzado", "competitivo"}:
        where.append("pp.skill_level = :skill")
        params["skill"] = skill
    if looking in {"1", "true"}:
        where.append("pp.looking_for_team = 1")
    where_sql = " AND ".join(where)
    order = {
        "name": "u.name ASC",
        "recent": "u.created_at DESC",
        "experience": "matches_played DESC, avg_rating DESC",
    }.get(sort, "avg_rating DESC, matches_played DESC, u.name ASC")

    total = int(
        fetch_one(
            f"SELECT COUNT(*) AS total FROM users u LEFT JOIN player_profiles pp ON pp.user_id = u.id WHERE {where_sql}",
            params,
        )["total"]
        or 0
    )
    items = fetch_all(
        f"""
        SELECT u.id, u.name, pp.position, pp.secondary_position, pp.city, pp.avatar_color, pp.bio,
               pp.nickname, pp.skill_level, pp.availability, pp.looking_for_team, pp.preferred_number,
               COALESCE(s.matches_played,0) AS matches_played, COALESCE(s.goals,0) AS goals,
               COALESCE(s.assists,0) AS assists, COALESCE(s.avg_rating,0) AS avg_rating,
               COALESCE(s.ratings_count,0) AS ratings_count, COALESCE(s.wins,0) AS wins,
               COALESCE(s.draws,0) AS draws, COALESCE(s.losses,0) AS losses
        FROM users u
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats s ON s.user_id = u.id
        WHERE {where_sql}
        ORDER BY {order}
        LIMIT {per_page} OFFSET {offset}
        """,
        params,
    )
    return ok(paged([_format_player(player) for player in items], page, per_page, total))


@router.get("/players/{player_id}/compare/{other_id}")
def compare_players(
    player_id: int,
    other_id: int,
    _: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    if player_id == other_id:
        raise ApiError(422, "SAME_PLAYER", "Selecciona dos jugadores distintos.")

    query = """
        SELECT u.id, u.name, pp.position, pp.secondary_position, pp.city, pp.avatar_color,
               pp.nickname, pp.skill_level, pp.availability, pp.looking_for_team, pp.preferred_number,
               COALESCE(s.matches_played,0) AS matches_played, COALESCE(s.goals,0) AS goals,
               COALESCE(s.assists,0) AS assists, COALESCE(s.avg_rating,0) AS avg_rating,
               COALESCE(s.ratings_count,0) AS ratings_count, COALESCE(s.wins,0) AS wins,
               COALESCE(s.draws,0) AS draws, COALESCE(s.losses,0) AS losses
        FROM users u
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats s ON s.user_id = u.id
        WHERE u.id = :id AND u.is_active = 1
    """
    player_a = fetch_one(query, {"id": player_id})
    player_b = fetch_one(query, {"id": other_id})
    if not player_a or not player_b:
        raise ApiError(404, "PLAYER_NOT_FOUND", "Uno de los jugadores no existe.")

    h2h = fetch_all(
        """
        SELECT match_id, match_date, match_title, slot_a, slot_b, home_score, away_score, result_for_a
        FROM v_player_h2h WHERE player_a_id = :a AND player_b_id = :b
        ORDER BY match_date DESC
        """,
        {"a": player_id, "b": other_id},
    )
    summary = {"matches": len(h2h), "wins_a": 0, "draws": 0, "wins_b": 0}
    for match in h2h:
        if match["result_for_a"] == "win":
            summary["wins_a"] += 1
        elif match["result_for_a"] == "loss":
            summary["wins_b"] += 1
        else:
            summary["draws"] += 1

    enough = len(h2h) >= 2
    if len(h2h) == 0:
        message = "Aún no hay enfrentamientos directos registrados entre estos jugadores."
    elif len(h2h) == 1:
        message = "Solo hay 1 enfrentamiento directo; el historial aún es limitado."
    else:
        message = None

    return ok(
        {
            "player_a": _format_player(player_a),
            "player_b": _format_player(player_b),
            "stats_a": player_stats(player_id),
            "stats_b": player_stats(other_id),
            "h2h": h2h,
            "h2h_summary": summary,
            "enough_data": enough,
            "h2h_message": message,
        }
    )


@router.get("/players/{player_id}")
def show_player(player_id: int, me: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    player = fetch_one(
        """
        SELECT u.id, u.name, u.email, u.role, u.created_at,
               pp.position, pp.secondary_position, pp.dominant_foot, pp.birthdate, pp.height_cm, pp.weight_kg,
               pp.city, pp.bio, pp.avatar_color, pp.nickname, pp.skill_level, pp.availability,
               pp.looking_for_team, pp.preferred_number
        FROM users u LEFT JOIN player_profiles pp ON pp.user_id = u.id
        WHERE u.id = :id AND u.is_active = 1 LIMIT 1
        """,
        {"id": player_id},
    )
    if not player:
        raise ApiError(404, "PLAYER_NOT_FOUND", "El jugador no existe.")
    if int(me["id"]) != player_id:
        player.pop("email", None)

    player = _format_player(player)
    stats = player_stats(player_id)
    stats["win_rate"] = round((stats["wins"] / stats["matches_played"]) * 100, 1) if stats["matches_played"] > 0 else 0

    recent_matches = fetch_all(
        """
        SELECT m.id, m.title, m.match_date, m.home_score, m.away_score, m.status, m.tournament_id,
               mt.name AS my_team_name, mt.slot AS my_slot,
               (SELECT GROUP_CONCAT(x.name ORDER BY x.slot SEPARATOR ' vs ') FROM match_teams x WHERE x.match_id = m.id) AS teams_label
        FROM match_registrations mr
        JOIN matches m ON m.id = mr.match_id
        LEFT JOIN match_team_members mtm ON mtm.match_id = m.id AND mtm.user_id = mr.user_id
        LEFT JOIN match_teams mt ON mt.id = mtm.team_id
        WHERE mr.user_id = :id AND mr.status = 'confirmed' AND m.status = 'finished'
        ORDER BY m.match_date DESC LIMIT 10
        """,
        {"id": player_id},
    )
    ratings = fetch_all(
        """
        SELECT r.score, r.comment, r.created_at, m.id AS match_id, m.title AS match_title,
               m.match_date, u.id AS rater_id, u.name AS rater_name
        FROM ratings r
        JOIN matches m ON m.id = r.match_id
        JOIN users u ON u.id = r.rater_id
        WHERE r.rated_id = :id ORDER BY r.created_at DESC LIMIT 15
        """,
        {"id": player_id},
    )
    rating_history = fetch_all(
        "SELECT match_id, match_title, match_date, avg_score, ratings_count FROM v_player_rating_history WHERE user_id = :id ORDER BY match_date ASC",
        {"id": player_id},
    )
    clans = fetch_all(
        """
        SELECT c.id, c.name, c.tag, c.color, cm.role, cm.status
        FROM clan_members cm JOIN clans c ON c.id = cm.clan_id
        WHERE cm.user_id = :id AND cm.status = 'active' ORDER BY c.name
        """,
        {"id": player_id},
    )

    return ok(
        {
            "player": player,
            "stats": stats,
            "recent_matches": recent_matches,
            "ratings": ratings,
            "rating_history": rating_history,
            "clans": clans,
            "is_me": int(me["id"]) == player_id,
        }
    )
