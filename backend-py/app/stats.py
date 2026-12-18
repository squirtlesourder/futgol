from __future__ import annotations

from typing import Any

from .db import fetch_all, fetch_one

# Los KPIs administrativos se calculan en una sola ida y vuelta a la base.
# Antes eran 13 consultas COUNT(*) separadas y se repetían en dos endpoints.
_KPIS_SQL = """
SELECT
  (SELECT COUNT(*) FROM users) AS users,
  (SELECT COUNT(*) FROM users WHERE role = 'player') AS players,
  (SELECT COUNT(*) FROM users WHERE role = 'referee') AS referees,
  (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
  (SELECT COUNT(*) FROM users WHERE is_active = 0) AS inactive_users,
  (SELECT COUNT(*) FROM matches) AS matches,
  (SELECT COUNT(*) FROM matches WHERE status = 'finished') AS finished_matches,
  (SELECT COUNT(*) FROM matches WHERE status = 'in_progress') AS live_matches,
  (SELECT COUNT(*) FROM tournaments) AS tournaments,
  (SELECT COUNT(*) FROM clans) AS clans,
  (SELECT COUNT(*) FROM ratings) AS ratings,
  (SELECT COUNT(*) FROM match_events WHERE status = 'pending') AS pending_events,
  (SELECT COUNT(*) FROM qr_codes
   WHERE used_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()) AS active_qr
"""


def admin_kpis() -> dict[str, int]:
    row = fetch_one(_KPIS_SQL) or {}
    return {key: int(value or 0) for key, value in row.items()}


def admin_audit_feed(limit: int = 12) -> list[dict[str, Any]]:
    return fetch_all(
        f"""
        SELECT a.id, a.action, a.entity_type, a.entity_id, a.created_at, u.name AS user_name
        FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at DESC LIMIT {int(limit)}
        """
    )


def admin_qr_feed(limit: int = 12) -> list[dict[str, Any]]:
    return fetch_all(
        f"""
        SELECT v.id, v.result, v.created_at, u.name AS validated_by_name, m.title, t.name AS team_name
        FROM qr_validations v
        JOIN users u ON u.id = v.validated_by
        LEFT JOIN matches m ON m.id = v.match_id
        LEFT JOIN match_teams t ON t.id = v.team_id
        ORDER BY v.created_at DESC LIMIT {int(limit)}
        """
    )


def admin_pending_events(limit: int = 20) -> list[dict[str, Any]]:
    return fetch_all(
        f"""
        SELECT e.id, e.match_id, e.type, e.minute, e.created_at,
               m.title AS match_title, m.match_date,
               p.name AS player_name, mt.name AS team_name, cb.name AS created_by_name
        FROM match_events e
        JOIN matches m ON m.id = e.match_id
        JOIN users p ON p.id = e.player_id
        LEFT JOIN match_teams mt ON mt.id = e.team_id
        LEFT JOIN users cb ON cb.id = e.created_by
        WHERE e.status = 'pending'
        ORDER BY e.created_at ASC LIMIT {int(limit)}
        """
    )
