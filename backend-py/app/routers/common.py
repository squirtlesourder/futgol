from __future__ import annotations

import json
from typing import Any

from fastapi import Request

from ..errors import ApiError


async def read_json(request: Request) -> dict[str, Any]:
    """Lee un cuerpo JSON y siempre devuelve un diccionario."""
    try:
        payload = await request.json()
    except Exception:
        raise ApiError(422, "INVALID_JSON", "El cuerpo de la solicitud debe ser JSON válido.")
    if payload is None:
        return {}
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_JSON", "El cuerpo de la solicitud debe ser un objeto JSON.")
    return payload


def as_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def as_bool(value: Any, default: bool = False) -> bool:
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "si", "sí", "on"}
    return bool(value)


def format_match(match: dict[str, Any]) -> dict[str, Any]:
    int_fields = (
        "id",
        "organizer_id",
        "referee_id",
        "tournament_id",
        "max_players",
        "team_size",
        "home_score",
        "away_score",
        "confirmed_count",
        "waitlist_count",
        "checked_in_count",
        "teams_count",
        "registered_count",
    )
    for field in int_fields:
        if field in match and match[field] is not None:
            match[field] = int(match[field])
    if isinstance(match.get("balance_meta"), str):
        try:
            match["balance_meta"] = json.loads(match["balance_meta"])
        except json.JSONDecodeError:
            match["balance_meta"] = None
    return match


def paged(items: list[dict[str, Any]], page: int, per_page: int, total: int) -> dict[str, Any]:
    pages = (total + per_page - 1) // per_page if per_page else 0
    return {
        "items": items,
        "pagination": {"page": page, "per_page": per_page, "total": total, "pages": pages},
    }
