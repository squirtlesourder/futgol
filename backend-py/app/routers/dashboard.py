from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends

from ..db import fetch_all
from ..deps import get_current_user
from ..errors import ok
from ..permissions import capabilities, role_profile
from ..stats import admin_audit_feed, admin_kpis, admin_pending_events, admin_qr_feed
from ..users import player_stats, public_stats

router = APIRouter(tags=["dashboard"])


def _ts(minutes: int = 0) -> str:
    return (datetime.now() + timedelta(minutes=minutes)).strftime("%Y-%m-%d %H:%M:%S")


def _upcoming_matches(user_id: int) -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT m.id, m.title, m.match_date, m.location, m.status, m.max_players, m.team_size,
               m.home_score, m.away_score, u.name AS organizer_name, t.name AS tournament_name,
               (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') AS confirmed_count,
               (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status IN ('confirmed','waitlist')) AS registered_count,
               (SELECT COUNT(*) FROM match_teams mt WHERE mt.match_id = m.id) AS teams_count,
               mr.status AS my_status
        FROM matches m
        JOIN users u ON u.id = m.organizer_id
        LEFT JOIN tournaments t ON t.id = m.tournament_id
        LEFT JOIN match_registrations mr ON mr.match_id = m.id AND mr.user_id = :id
        WHERE m.status = 'scheduled' AND m.match_date >= :since
        ORDER BY m.match_date ASC LIMIT 6
        """,
        {"id": user_id, "since": _ts(-120)},
    )


def _recent_results() -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT m.id, m.title, m.match_date, m.home_score, m.away_score, m.location,
               (SELECT GROUP_CONCAT(mt.name ORDER BY mt.slot SEPARATOR ' vs ') FROM match_teams mt WHERE mt.match_id = m.id) AS teams_label
        FROM matches m WHERE m.status = 'finished'
        ORDER BY m.match_date DESC LIMIT 5
        """
    )


def _pending_ratings(user_id: int) -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT m.id, m.title, m.match_date,
               (SELECT COUNT(*) FROM match_registrations p
                WHERE p.match_id = m.id AND p.status = 'confirmed' AND p.user_id <> :id
                  AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.match_id = m.id AND r.rater_id = :id AND r.rated_id = p.user_id)) AS pending_count
        FROM matches m
        JOIN match_registrations mr ON mr.match_id = m.id AND mr.user_id = :id AND mr.status = 'confirmed'
        WHERE m.status = 'finished'
          AND EXISTS (SELECT 1 FROM match_registrations p
                      WHERE p.match_id = m.id AND p.status = 'confirmed' AND p.user_id <> :id
                        AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.match_id = m.id AND r.rater_id = :id AND r.rated_id = p.user_id))
        ORDER BY m.match_date DESC LIMIT 5
        """,
        {"id": user_id},
    )


def _recommended_matches(user_id: int) -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT m.id, m.title, m.match_date, m.location, m.max_players, m.team_size,
               (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') AS confirmed_count,
               u.name AS organizer_name
        FROM matches m
        JOIN users u ON u.id = m.organizer_id
        WHERE m.status = 'scheduled' AND m.match_date >= :now
          AND NOT EXISTS (SELECT 1 FROM match_registrations r WHERE r.match_id = m.id AND r.user_id = :id AND r.status IN ('confirmed','waitlist'))
          AND (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') < m.max_players
        ORDER BY m.match_date ASC LIMIT 4
        """,
        {"id": user_id, "now": _ts()},
    )


def _my_clans(user_id: int) -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT c.id, c.name, c.tag, c.color, cm.role, cm.status,
               (SELECT COUNT(*) FROM clan_members x WHERE x.clan_id = c.id AND x.status = 'active') AS member_count
        FROM clan_members cm JOIN clans c ON c.id = cm.clan_id
        WHERE cm.user_id = :id AND cm.status = 'active' ORDER BY c.name
        """,
        {"id": user_id},
    )


def _tournaments() -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT t.id, t.name, t.format, t.status, t.start_date, t.end_date,
               (SELECT COUNT(*) FROM tournament_teams tt WHERE tt.tournament_id = t.id) AS team_count,
               ct.name AS champion_name
        FROM tournaments t LEFT JOIN tournament_teams ct ON ct.id = t.champion_team_id
        WHERE t.status IN ('open','in_progress') ORDER BY t.start_date ASC LIMIT 4
        """
    )


def _referee_sections(user_id: int) -> dict[str, Any]:
    assigned = fetch_all(
        """
        SELECT m.id, m.title, m.match_date, m.location, m.status, m.home_score, m.away_score,
               m.max_players, m.team_size, u.name AS organizer_name,
               (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') AS confirmed_count,
               (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed' AND r.checked_in = 1) AS checked_in_count,
               (SELECT COUNT(*) FROM match_events e WHERE e.match_id = m.id AND e.status = 'pending') AS pending_events,
               (SELECT COUNT(*) FROM qr_codes q WHERE q.match_id = m.id AND q.used_at IS NULL AND q.revoked_at IS NULL AND q.expires_at > NOW()) AS active_qr
        FROM matches m
        JOIN users u ON u.id = m.organizer_id
        WHERE m.referee_id = :id AND m.status IN ('scheduled','in_progress')
        ORDER BY FIELD(m.status,'in_progress','scheduled'), m.match_date ASC
        LIMIT 10
        """,
        {"id": user_id},
    )
    pending_events = fetch_all(
        """
        SELECT e.id, e.match_id, e.type, e.minute, e.notes, e.created_at,
               m.title AS match_title, m.match_date,
               p.name AS player_name, a.name AS assist_name, mt.name AS team_name, cb.name AS created_by_name
        FROM match_events e
        JOIN matches m ON m.id = e.match_id
        JOIN users p ON p.id = e.player_id
        LEFT JOIN users a ON a.id = e.assist_player_id
        LEFT JOIN match_teams mt ON mt.id = e.team_id
        LEFT JOIN users cb ON cb.id = e.created_by
        WHERE m.referee_id = :id AND e.status = 'pending' AND m.status = 'in_progress'
        ORDER BY e.created_at ASC, e.id ASC
        LIMIT 20
        """,
        {"id": user_id},
    )
    recent_validations = fetch_all(
        """
        SELECT v.id, v.result, v.created_at, m.title AS match_title, t.name AS team_name
        FROM qr_validations v
        LEFT JOIN matches m ON m.id = v.match_id
        LEFT JOIN match_teams t ON t.id = v.team_id
        WHERE v.validated_by = :id
        ORDER BY v.created_at DESC LIMIT 8
        """,
        {"id": user_id},
    )
    return {
        "assigned_matches": assigned,
        "pending_events_queue": pending_events,
        "recent_validations": recent_validations,
    }


def _admin_sections() -> dict[str, Any]:
    return {
        "admin_kpis": admin_kpis(),
        "audit_feed": admin_audit_feed(),
        "qr_feed": admin_qr_feed(),
        "pending_events_queue": admin_pending_events(),
    }


@router.get("/dashboard")
def dashboard(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    role = user["role"]
    user_id = int(user["id"])

    # Cada rol recibe solo las secciones que su tablero realmente dibuja.
    # Antes todos los roles pagaban las 6 consultas del jugador y los 5
    # contadores de public_stats, y el admin sumaba 13 COUNT(*) extra.
    if role == "player":
        sections: dict[str, Any] = {
            "upcoming_matches": _upcoming_matches(user_id),
            "recent_results": _recent_results(),
            "pending_ratings": _pending_ratings(user_id),
            "recommended_matches": _recommended_matches(user_id),
            "my_clans": _my_clans(user_id),
            "tournaments": _tournaments(),
        }
        sections["summary"] = public_stats()
        section_order = ["upcoming_matches", "recommended_matches", "pending_ratings", "my_clans", "tournaments"]
    elif role == "referee":
        sections = {
            "upcoming_matches": _upcoming_matches(user_id),
            "my_clans": _my_clans(user_id),
            **_referee_sections(user_id),
        }
        section_order = ["assigned_matches", "pending_events_queue", "recent_validations", "upcoming_matches"]
    else:
        sections = {
            "upcoming_matches": _upcoming_matches(user_id),
            **_admin_sections(),
        }
        section_order = ["admin_kpis", "pending_events_queue", "audit_feed", "qr_feed", "upcoming_matches"]

    return ok(
        {
            **sections,
            "role": role,
            "role_profile": role_profile(role),
            "permissions": capabilities(role),
            "stats": player_stats(user_id),
            "sections": section_order,
        }
    )
