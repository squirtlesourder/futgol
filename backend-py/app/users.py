from __future__ import annotations

import time
from typing import Any

from .db import fetch_one
from .errors import ApiError

# Los contadores públicos cambian poco y se piden en la landing y en el
# tablero del jugador. Una caché de 60 s evita repetir 5 COUNT(*) por visita.
_PUBLIC_STATS_TTL = 60
_public_stats_cache: tuple[float, dict[str, int]] | None = None

PROFILE_DEFAULTS = {
    "position": "polivalente",
    "secondary_position": None,
    "dominant_foot": "derecha",
    "birthdate": None,
    "height_cm": None,
    "weight_kg": None,
    "city": None,
    "bio": None,
    "avatar_color": "#1FD18A",
    "nickname": None,
    "skill_level": "intermedio",
    "availability": None,
    "looking_for_team": False,
    "preferred_number": None,
}


def load_user(user_id: int) -> dict[str, Any] | None:
    row = fetch_one(
        """
        SELECT u.id, u.name, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
               p.position, p.secondary_position, p.dominant_foot, p.birthdate, p.height_cm, p.weight_kg,
               p.city, p.bio, p.avatar_color, p.nickname, p.skill_level, p.availability,
               p.looking_for_team, p.preferred_number
        FROM users u
        LEFT JOIN player_profiles p ON p.user_id = u.id
        WHERE u.id = :id LIMIT 1
        """,
        {"id": user_id},
    )
    if not row or not int(row["is_active"] or 0):
        return None

    profile = {key: row.get(key) if row.get(key) is not None else default for key, default in PROFILE_DEFAULTS.items()}
    if profile["height_cm"] is not None:
        profile["height_cm"] = int(profile["height_cm"])
    if profile["weight_kg"] is not None:
        profile["weight_kg"] = float(profile["weight_kg"])
    if profile["preferred_number"] is not None:
        profile["preferred_number"] = int(profile["preferred_number"])
    profile["looking_for_team"] = bool(profile["looking_for_team"])

    return {
        "id": int(row["id"]),
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "is_active": bool(row["is_active"]),
        "last_login_at": row["last_login_at"],
        "created_at": row["created_at"],
        "profile": profile,
    }


def player_stats(user_id: int) -> dict[str, Any]:
    row = fetch_one("SELECT * FROM v_player_stats WHERE user_id = :id", {"id": user_id}) or {}
    for key in (
        "matches_played",
        "goals",
        "assists",
        "yellow_cards",
        "red_cards",
        "ratings_count",
        "wins",
        "draws",
        "losses",
    ):
        row[key] = int(row.get(key) or 0)
    for key in ("avg_rating", "goals_per_match", "contributions_per_match"):
        row[key] = float(row.get(key) or 0)
    row.setdefault("user_id", user_id)
    return row


def public_stats() -> dict[str, int]:
    from .db import fetch_scalar

    global _public_stats_cache

    now = time.monotonic()
    if _public_stats_cache and now - _public_stats_cache[0] < _PUBLIC_STATS_TTL:
        return dict(_public_stats_cache[1])

    stats = {
        "players": int(fetch_scalar("SELECT COUNT(*) FROM users WHERE role = 'player' AND is_active = 1") or 0),
        "matches": int(fetch_scalar("SELECT COUNT(*) FROM matches") or 0),
        "goals": int(fetch_scalar("SELECT COUNT(*) FROM match_events WHERE type = 'goal' AND status = 'validated'") or 0),
        "clans": int(fetch_scalar("SELECT COUNT(*) FROM clans") or 0),
        "tournaments": int(fetch_scalar("SELECT COUNT(*) FROM tournaments") or 0),
    }
    _public_stats_cache = (now, stats)
    return dict(stats)


def require_user(user_id: int) -> dict[str, Any]:
    user = load_user(user_id)
    if not user:
        raise ApiError(401, "AUTH_REQUIRED", "Debes iniciar sesión para realizar esta acción.")
    return user
