from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from ..db import execute, fetch_all, fetch_one, fetch_scalar, transaction
from ..errors import ApiError


def find(match_id: int) -> dict[str, Any]:
    match = fetch_one(
        """
        SELECT m.*, u.name AS organizer_name, r.name AS referee_name,
               t.name AS tournament_name, t.format AS tournament_format
        FROM matches m
        JOIN users u ON u.id = m.organizer_id
        LEFT JOIN users r ON r.id = m.referee_id
        LEFT JOIN tournaments t ON t.id = m.tournament_id
        WHERE m.id = :id LIMIT 1
        """,
        {"id": match_id},
    )
    if not match:
        raise ApiError(404, "MATCH_NOT_FOUND", "El partido no existe.")
    for key in ("id", "organizer_id", "max_players", "team_size"):
        match[key] = int(match[key])
    for key in ("referee_id", "tournament_id", "home_score", "away_score"):
        match[key] = int(match[key]) if match[key] is not None else None
    if isinstance(match.get("balance_meta"), str):
        try:
            match["balance_meta"] = json.loads(match["balance_meta"])
        except json.JSONDecodeError:
            match["balance_meta"] = None
    return match


def can_manage(match: dict[str, Any], user: dict[str, Any]) -> bool:
    return (
        user["role"] == "admin"
        or int(match["organizer_id"]) == int(user["id"])
        or (match["referee_id"] is not None and int(match["referee_id"]) == int(user["id"]))
    )


def can_validate(match: dict[str, Any], user: dict[str, Any]) -> bool:
    if user["role"] == "admin":
        return True
    if match["referee_id"] is not None:
        return int(match["referee_id"]) == int(user["id"])
    return int(match["organizer_id"]) == int(user["id"])


def can_validate_qr(match: dict[str, Any], user: dict[str, Any]) -> bool:
    return can_manage(match, user) or user["role"] == "referee"


def is_participant(match_id: int, user_id: int) -> bool:
    value = fetch_scalar(
        """
        SELECT 1 FROM match_registrations WHERE match_id = :match_id AND user_id = :user_id AND status = 'confirmed'
        UNION
        SELECT 1 FROM match_team_members WHERE match_id = :match_id AND user_id = :user_id LIMIT 1
        """,
        {"match_id": match_id, "user_id": user_id},
    )
    return bool(value)


def participant_ids(match_id: int) -> list[int]:
    rows = fetch_all(
        "SELECT DISTINCT user_id FROM match_registrations WHERE match_id = :id AND status = 'confirmed'",
        {"id": match_id},
    )
    return [int(row["user_id"]) for row in rows]


def permissions(match: dict[str, Any], user: dict[str, Any]) -> dict[str, bool]:
    manage = can_manage(match, user)
    return {
        "can_manage": manage,
        "can_validate": can_validate(match, user),
        "can_validate_qr": can_validate_qr(match, user),
        "can_balance": manage and match["status"] == "scheduled",
        "can_start": manage and match["status"] == "scheduled",
        "can_finalize": manage and match["status"] == "in_progress",
        "can_cancel": manage and match["status"] in {"scheduled", "in_progress"},
        "can_rate": match["status"] == "finished" and is_participant(int(match["id"]), int(user["id"])),
    }


def persist_teams(match_id: int, preview: dict[str, Any]) -> list[dict[str, Any]]:
    with transaction() as conn:
        execute("DELETE FROM match_teams WHERE match_id = :match_id", {"match_id": match_id}, conn)
        for team in preview["teams"]:
            captain = team["players"][0]["user_id"] if team["players"] else None
            team_id, _ = execute(
                "INSERT INTO match_teams (match_id, name, color, slot, captain_id) VALUES (:m, :n, :c, :s, :cap)",
                {
                    "m": match_id,
                    "n": team["name"],
                    "c": team["color"],
                    "s": team["slot"],
                    "cap": captain,
                },
                conn,
            )
            for player in team["players"]:
                execute(
                    "INSERT INTO match_team_members (match_id, team_id, user_id) VALUES (:m, :t, :u)",
                    {"m": match_id, "t": team_id, "u": player["user_id"]},
                    conn,
                )

        meta = {
            "method": preview["method"],
            "strategy": preview["strategy"],
            "spread": preview["spread"],
            "sample_size": preview["sample_size"],
            "fallback": preview["fallback"],
            "explanation": preview["explanation"],
            "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        execute(
            "UPDATE matches SET balance_meta = :meta WHERE id = :id",
            {"meta": json.dumps(meta, ensure_ascii=False), "id": match_id},
            conn,
        )
    return teams(match_id)


def persist_manual(match_id: int, manual_teams: list[dict[str, Any]]) -> list[dict[str, Any]]:
    with transaction() as conn:
        execute("DELETE FROM match_teams WHERE match_id = :match_id", {"match_id": match_id}, conn)
        for index, team in enumerate(manual_teams):
            captain = team["user_ids"][0] if team["user_ids"] else None
            team_id, _ = execute(
                "INSERT INTO match_teams (match_id, name, color, slot, captain_id) VALUES (:m, :n, :c, :s, :cap)",
                {
                    "m": match_id,
                    "n": team["name"],
                    "c": team["color"],
                    "s": index + 1,
                    "cap": captain,
                },
                conn,
            )
            for user_id in team["user_ids"]:
                execute(
                    "INSERT INTO match_team_members (match_id, team_id, user_id) VALUES (:m, :t, :u)",
                    {"m": match_id, "t": team_id, "u": user_id},
                    conn,
                )
        meta = {
            "method": "manual",
            "strategy": "manual",
            "explanation": ["Equipos definidos manualmente por el organizador."],
            "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        execute(
            "UPDATE matches SET balance_meta = :meta WHERE id = :id",
            {"meta": json.dumps(meta, ensure_ascii=False), "id": match_id},
            conn,
        )
    return teams(match_id)


def teams(match_id: int) -> list[dict[str, Any]]:
    result = fetch_all(
        """
        SELECT mt.*, u.name AS captain_name
        FROM match_teams mt
        LEFT JOIN users u ON u.id = mt.captain_id
        WHERE mt.match_id = :match_id ORDER BY mt.slot
        """,
        {"match_id": match_id},
    )
    member_rows = fetch_all(
        """
        SELECT mtm.team_id, u.id, u.name, COALESCE(pp.position, 'polivalente') AS position,
               pp.avatar_color, COALESCE(ps.avg_rating, 0) AS avg_rating,
               COALESCE(ps.ratings_count, 0) AS ratings_count,
               COALESCE(ps.goals, 0) AS goals, COALESCE(ps.assists, 0) AS assists
        FROM match_team_members mtm
        JOIN users u ON u.id = mtm.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats ps ON ps.user_id = u.id
        WHERE mtm.match_id = :match_id ORDER BY mtm.team_id, u.name
        """,
        {"match_id": match_id},
    )
    members_by_team: dict[int, list[dict[str, Any]]] = {}
    for member in member_rows:
        member["id"] = int(member["id"])
        member["avg_rating"] = float(member["avg_rating"])
        member["ratings_count"] = int(member["ratings_count"])
        member["goals"] = int(member["goals"])
        member["assists"] = int(member["assists"])
        members_by_team.setdefault(int(member.pop("team_id")), []).append(member)

    for team in result:
        team["id"] = int(team["id"])
        team["slot"] = int(team["slot"])
        team["captain_id"] = int(team["captain_id"]) if team["captain_id"] is not None else None
        members = members_by_team.get(team["id"], [])
        team["members"] = members
        team["average"] = round(sum(float(m["avg_rating"]) for m in members) / len(members), 2) if members else 0
    return result
