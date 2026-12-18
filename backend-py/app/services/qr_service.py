from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta
from typing import Any

from .. import audit
from ..config import settings
from ..context import client_ip, client_user_agent
from ..db import execute, fetch_all, fetch_one, transaction
from ..errors import ApiError
from . import match_service


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def generate(match_id: int, team_id: int, user: dict[str, Any], force: bool = False) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(
            403,
            "FORBIDDEN",
            "Solo el organizador, el árbitro asignado o un administrador pueden generar QR.",
        )
    if match["status"] not in {"scheduled", "in_progress"}:
        raise ApiError(409, "MATCH_CLOSED", "No se pueden generar QR para un partido finalizado o cancelado.")

    team_exists = fetch_one(
        "SELECT id FROM match_teams WHERE id = :team_id AND match_id = :match_id",
        {"team_id": team_id, "match_id": match_id},
    )
    if not team_exists:
        raise ApiError(422, "TEAM_NOT_IN_MATCH", "El equipo no pertenece a este partido.")

    active_id = fetch_one(
        """
        SELECT id FROM qr_codes
        WHERE team_id = :team_id AND used_at IS NULL AND revoked_at IS NULL
          AND expires_at > NOW()
        LIMIT 1
        """,
        {"team_id": team_id},
    )
    if active_id and not force:
        raise ApiError(
            409,
            "QR_ACTIVE",
            "Ya existe un QR activo para este equipo. Reemítelo si necesitas uno nuevo.",
        )

    with transaction() as conn:
        if active_id:
            execute(
                "UPDATE qr_codes SET revoked_at = :now WHERE id = :id",
                {"now": _now(), "id": active_id["id"]},
                conn,
            )
        token = "FTG-" + secrets.token_hex(24)
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        prefix = token[4:12]
        expires = (datetime.now() + timedelta(minutes=settings.qr_ttl_minutes)).strftime("%Y-%m-%d %H:%M:%S")
        qr_id, _ = execute(
            """
            INSERT INTO qr_codes (match_id, team_id, token_hash, token_prefix, expires_at, created_by)
            VALUES (:match_id, :team_id, :hash, :prefix, :expires, :created_by)
            """,
            {
                "match_id": match_id,
                "team_id": team_id,
                "hash": token_hash,
                "prefix": prefix,
                "expires": expires,
                "created_by": user["id"],
            },
            conn,
        )

    audit.log("qr.generated", "qr_code", qr_id, {"match_id": match_id, "team_id": team_id})
    return {
        "id": qr_id,
        "token": token,
        "token_prefix": prefix,
        "expires_at": expires,
        "match_id": match_id,
        "team_id": team_id,
        "note": "Este token se muestra una sola vez. Compártelo únicamente con el equipo autorizado.",
    }


def validate(token: str, user: dict[str, Any]) -> dict[str, Any]:
    token = (token or "").strip()
    if token == "" or len(token) > 120:
        raise ApiError(422, "INVALID_TOKEN", "Ingresa un token QR válido.")

    token_hash = hashlib.sha256(token.encode()).hexdigest()
    qr = fetch_one(
        """
        SELECT q.*, m.title, m.status AS match_status, m.match_date, m.organizer_id, m.referee_id,
               mt.name AS team_name, mt.color AS team_color, mt.slot,
               u.name AS created_by_name, vu.name AS used_by_name
        FROM qr_codes q
        JOIN matches m ON m.id = q.match_id
        JOIN match_teams mt ON mt.id = q.team_id
        JOIN users u ON u.id = q.created_by
        LEFT JOIN users vu ON vu.id = q.used_by
        WHERE q.token_hash = :token_hash LIMIT 1
        """,
        {"token_hash": token_hash},
    )
    if not qr:
        _log_validation(None, None, None, int(user["id"]), "invalid")
        raise ApiError(404, "QR_INVALID", "El código QR no es válido. Verifica que pertenezca a Futgool.")

    match = match_service.find(int(qr["match_id"]))
    if not match_service.can_validate_qr(match, user):
        _log_validation(int(qr["id"]), int(qr["match_id"]), int(qr["team_id"]), int(user["id"]), "forbidden")
        raise ApiError(
            403,
            "QR_FORBIDDEN",
            "No estás autorizado para validar este QR. Solo el árbitro, organizador o administrador pueden hacerlo.",
        )

    if qr["revoked_at"] is not None:
        _log_validation(int(qr["id"]), int(qr["match_id"]), int(qr["team_id"]), int(user["id"]), "revoked")
        raise ApiError(409, "QR_REVOKED", "Este QR fue revocado. Solicita uno nuevo al organizador.")
    if qr["used_at"] is not None:
        _log_validation(int(qr["id"]), int(qr["match_id"]), int(qr["team_id"]), int(user["id"]), "already_used")
        raise ApiError(
            409,
            "QR_ALREADY_USED",
            f"Este QR ya fue utilizado el {qr['used_at']}. Cada código es de un solo uso.",
        )
    if str(qr["expires_at"]) < _now():
        _log_validation(int(qr["id"]), int(qr["match_id"]), int(qr["team_id"]), int(user["id"]), "expired")
        raise ApiError(409, "QR_EXPIRED", "El QR expiró. Genera uno nuevo desde el partido.")
    if match["status"] not in {"scheduled", "in_progress"}:
        _log_validation(int(qr["id"]), int(qr["match_id"]), int(qr["team_id"]), int(user["id"]), "forbidden")
        raise ApiError(409, "QR_MATCH_CLOSED", "El partido ya está finalizado o cancelado.")

    with transaction() as conn:
        _, rowcount = execute(
            """
            UPDATE qr_codes SET used_at = :now, used_by = :user_id
            WHERE id = :id AND used_at IS NULL AND revoked_at IS NULL
            """,
            {"now": _now(), "user_id": user["id"], "id": qr["id"]},
            conn,
        )
        if rowcount != 1:
            raise ApiError(409, "QR_ALREADY_USED", "Este QR acaba de ser utilizado. No puede reutilizarse.")

        execute(
            "UPDATE match_teams SET checked_in_at = :now WHERE id = :team_id",
            {"now": _now(), "team_id": qr["team_id"]},
            conn,
        )
        execute(
            """
            UPDATE match_registrations mr
            JOIN match_team_members mtm ON mtm.match_id = mr.match_id AND mtm.user_id = mr.user_id
            SET mr.checked_in = 1, mr.checked_in_at = :now
            WHERE mr.match_id = :match_id AND mtm.team_id = :team_id
            """,
            {"now": _now(), "match_id": qr["match_id"], "team_id": qr["team_id"]},
            conn,
        )
        _log_validation(int(qr["id"]), int(qr["match_id"]), int(qr["team_id"]), int(user["id"]), "success", conn)

    members = fetch_all(
        """
        SELECT u.id, u.name, pp.avatar_color, COALESCE(pp.position,'polivalente') AS position
        FROM match_team_members mtm
        JOIN users u ON u.id = mtm.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        WHERE mtm.team_id = :team_id ORDER BY u.name
        """,
        {"team_id": qr["team_id"]},
    )

    audit.log("qr.validated", "qr_code", int(qr["id"]), {"match_id": int(qr["match_id"]), "team_id": int(qr["team_id"])})
    return {
        "qr_id": int(qr["id"]),
        "match": {
            "id": int(qr["match_id"]),
            "title": qr["title"],
            "match_date": qr["match_date"],
            "status": qr["match_status"],
        },
        "team": {
            "id": int(qr["team_id"]),
            "name": qr["team_name"],
            "color": qr["team_color"],
            "members": members,
        },
        "validated_at": _now(),
        "validated_by": user["name"],
        "message": "Asistencia del equipo validada correctamente. El QR quedó inutilizado.",
    }


def metadata(match_id: int) -> list[dict[str, Any]]:
    return fetch_all(
        """
        SELECT q.id, q.team_id, q.token_prefix, q.expires_at, q.used_at, q.revoked_at, q.created_at,
               mt.name AS team_name, mt.color AS team_color, u.name AS created_by_name,
               vu.name AS used_by_name,
               CASE
                 WHEN q.used_at IS NOT NULL THEN 'used'
                 WHEN q.revoked_at IS NOT NULL THEN 'revoked'
                 WHEN q.expires_at < NOW() THEN 'expired'
                 ELSE 'active'
               END AS status
        FROM qr_codes q
        JOIN match_teams mt ON mt.id = q.team_id
        JOIN users u ON u.id = q.created_by
        LEFT JOIN users vu ON vu.id = q.used_by
        WHERE q.match_id = :match_id ORDER BY q.created_at DESC
        """,
        {"match_id": match_id},
    )


def revoke(qr_id: int, user: dict[str, Any]) -> dict[str, str]:
    qr = fetch_one(
        "SELECT q.*, m.organizer_id, m.referee_id FROM qr_codes q JOIN matches m ON m.id = q.match_id WHERE q.id = :id",
        {"id": qr_id},
    )
    if not qr:
        raise ApiError(404, "QR_NOT_FOUND", "El código QR no existe.")
    match = match_service.find(int(qr["match_id"]))
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes revocar este QR.")
    if qr["used_at"] is not None:
        raise ApiError(409, "QR_ALREADY_USED", "Un QR ya utilizado no puede revocarse.")
    execute(
        "UPDATE qr_codes SET revoked_at = :now WHERE id = :id AND revoked_at IS NULL",
        {"now": _now(), "id": qr_id},
    )
    audit.log("qr.revoked", "qr_code", qr_id, {"match_id": int(qr["match_id"])})
    return {"message": "QR revocado."}


def _log_validation(
    qr_id: int | None,
    match_id: int | None,
    team_id: int | None,
    user_id: int,
    result: str,
    conn=None,
) -> None:
    try:
        execute(
            """
            INSERT INTO qr_validations (qr_id, match_id, team_id, validated_by, result, ip_address, user_agent, created_at)
            VALUES (:qr_id, :match_id, :team_id, :user_id, :result, :ip, :ua, :now)
            """,
            {
                "qr_id": qr_id,
                "match_id": match_id,
                "team_id": team_id,
                "user_id": user_id,
                "result": result,
                "ip": (client_ip.get() or "")[:45] or None,
                "ua": (client_user_agent.get() or "")[:255] or None,
                "now": _now(),
            },
            conn,
        )
    except Exception:
        # El log de validaciones es auxiliar; no debe tumbar la petición.
        pass
