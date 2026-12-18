from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Request

from .. import audit
from ..db import execute, fetch_all, fetch_one
from ..deps import get_current_user
from ..errors import ApiError, ok
from ..services import match_service
from ..validation import validate
from .common import read_json

router = APIRouter(tags=["ratings"])


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


@router.get("/matches/{match_id}/ratings")
def list_ratings(match_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    match = match_service.find(match_id)

    comments = fetch_all(
        """
        SELECT r.id, r.score, r.comment, r.created_at, r.updated_at,
               rated.id AS rated_id, rated.name AS rated_name, rpp.avatar_color AS rated_color,
               rater.id AS rater_id, rater.name AS rater_name
        FROM ratings r
        JOIN users rated ON rated.id = r.rated_id
        JOIN users rater ON rater.id = r.rater_id
        LEFT JOIN player_profiles rpp ON rpp.user_id = rated.id
        WHERE r.match_id = :match_id
        ORDER BY r.created_at DESC
        """,
        {"match_id": match_id},
    )
    summary = fetch_all(
        """
        SELECT r.rated_id, rated.name, rpp.avatar_color, ROUND(AVG(r.score),2) AS avg_score, COUNT(*) AS vote_count
        FROM ratings r JOIN users rated ON rated.id = r.rated_id
        LEFT JOIN player_profiles rpp ON rpp.user_id = rated.id
        WHERE r.match_id = :match_id GROUP BY r.rated_id, rated.name, rpp.avatar_color
        ORDER BY avg_score DESC
        """,
        {"match_id": match_id},
    )
    mine = fetch_all(
        "SELECT rated_id, score, comment FROM ratings WHERE match_id = :match_id AND rater_id = :rater_id",
        {"match_id": match_id, "rater_id": user["id"]},
    )
    for row in mine:
        row["rated_id"] = int(row["rated_id"])
        row["score"] = int(row["score"])

    aggregate = fetch_one(
        "SELECT ROUND(AVG(score),2) AS average, COUNT(*) AS total FROM ratings WHERE match_id = :match_id",
        {"match_id": match_id},
    ) or {}

    participants = fetch_all(
        """
        SELECT u.id, u.name, pp.position, pp.avatar_color,
               (SELECT score FROM ratings r WHERE r.match_id = mr.match_id AND r.rater_id = :rater_id AND r.rated_id = u.id LIMIT 1) AS my_score
        FROM match_registrations mr
        JOIN users u ON u.id = mr.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        WHERE mr.match_id = :match_id AND mr.status = 'confirmed'
        ORDER BY u.name
        """,
        {"match_id": match_id, "rater_id": user["id"]},
    )

    return ok(
        {
            "match": {
                "id": int(match["id"]),
                "title": match["title"],
                "status": match["status"],
                "match_date": match["match_date"],
            },
            "summary": summary,
            "comments": comments,
            "my_ratings": mine,
            "average": float(aggregate["average"]) if aggregate.get("average") is not None else None,
            "total": int(aggregate.get("total") or 0),
            "can_rate": match["status"] == "finished"
            and match_service.is_participant(match_id, int(user["id"])),
            "participants": participants,
        }
    )


@router.post("/matches/{match_id}/ratings")
async def upsert_rating(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if match["status"] != "finished":
        raise ApiError(409, "MATCH_NOT_FINISHED", "Solo puedes evaluar partidos finalizados.")
    if not match_service.is_participant(match_id, int(user["id"])):
        raise ApiError(403, "NOT_PARTICIPANT", "Solo los jugadores que participaron pueden evaluar este partido.")

    data = await read_json(request)
    clean = validate(
        data,
        {
            "rated_id": "required|int|min:1",
            "score": "required|int|min:1|max:5",
            "comment": "nullable|string|max:500",
        },
    )
    rated_id = int(clean["rated_id"])
    if rated_id == int(user["id"]):
        raise ApiError(422, "SELF_RATING", "No puedes evaluarte a ti mismo.")
    if not match_service.is_participant(match_id, rated_id):
        raise ApiError(422, "INVALID_RATED_PLAYER", "El jugador evaluado no participó en este partido.")

    now = _now()
    execute(
        """
        INSERT INTO ratings (match_id, rater_id, rated_id, score, comment, created_at)
        VALUES (:match_id, :rater_id, :rated_id, :score, :comment, :now)
        ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), updated_at = :now
        """,
        {
            "match_id": match_id,
            "rater_id": user["id"],
            "rated_id": rated_id,
            "score": int(clean["score"]),
            "comment": clean.get("comment") or None,
            "now": now,
        },
    )
    audit.log(
        "rating.saved",
        "rating",
        None,
        {"match_id": match_id, "rated_id": rated_id, "score": int(clean["score"])},
    )
    return ok({"message": "Evaluación guardada. Gracias por aportar al historial deportivo."})
