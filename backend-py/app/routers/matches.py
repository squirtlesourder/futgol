from __future__ import annotations

import json
import re
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Request

from .. import audit
from ..db import execute, fetch_all, fetch_one, fetch_scalar, transaction
from ..deps import get_current_user
from ..errors import ApiError, ok
from ..services import balance_service, match_service, qr_service, tournament_service
from ..validation import int_query, is_hex_color, validate
from .common import as_bool, as_int, format_match, paged, read_json

router = APIRouter(tags=["matches"])

POSITIONS = {"portero", "defensa", "mediocampista", "delantero", "polivalente"}


def _now() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _dt(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%d %H:%M:%S")


DATE_QUERY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_QUERY_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _query_date(value: Any) -> str | None:
    """Acepta solo fechas ISO simples; un valor inválido no rompe el listado."""
    text = str(value or "").strip()
    if not DATE_QUERY_RE.match(text):
        return None
    try:
        datetime.strptime(text, "%Y-%m-%d")
    except ValueError:
        return None
    return text


def _query_time(value: Any) -> str | None:
    text = str(value or "").strip()
    return text if TIME_QUERY_RE.match(text) else None


def _show(match_id: int, user: dict[str, Any]) -> dict[str, Any]:
    match = match_service.find(match_id)

    participants = fetch_all(
        """
        SELECT mr.id AS registration_id, mr.status, mr.checked_in, mr.checked_in_at,
               mr.preferred_position, mr.registered_at,
               u.id, u.name, pp.position, pp.avatar_color,
               COALESCE(ps.avg_rating,0) AS avg_rating, COALESCE(ps.ratings_count,0) AS ratings_count,
               COALESCE(ps.goals,0) AS goals, COALESCE(ps.assists,0) AS assists,
               mtm.team_id
        FROM match_registrations mr
        JOIN users u ON u.id = mr.user_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats ps ON ps.user_id = u.id
        LEFT JOIN match_team_members mtm ON mtm.match_id = mr.match_id AND mtm.user_id = mr.user_id
        WHERE mr.match_id = :match_id AND mr.status IN ('confirmed','waitlist')
        ORDER BY FIELD(mr.status,'confirmed','waitlist'), mr.registered_at
        """,
        {"match_id": match_id},
    )
    for participant in participants:
        participant["id"] = int(participant["id"])
        participant["team_id"] = int(participant["team_id"]) if participant["team_id"] is not None else None
        participant["checked_in"] = bool(participant["checked_in"])
        participant["avg_rating"] = float(participant["avg_rating"] or 0)
        participant["ratings_count"] = int(participant["ratings_count"] or 0)
        participant["goals"] = int(participant["goals"] or 0)
        participant["assists"] = int(participant["assists"] or 0)

    events = fetch_all(
        """
        SELECT e.*,
               p.name AS player_name, pp.avatar_color AS player_color,
               a.name AS assist_name, mt.name AS team_name,
               cb.name AS created_by_name, vb.name AS validated_by_name
        FROM match_events e
        JOIN users p ON p.id = e.player_id
        LEFT JOIN player_profiles pp ON pp.user_id = p.id
        LEFT JOIN users a ON a.id = e.assist_player_id
        LEFT JOIN match_teams mt ON mt.id = e.team_id
        LEFT JOIN users cb ON cb.id = e.created_by
        LEFT JOIN users vb ON vb.id = e.validated_by
        WHERE e.match_id = :match_id ORDER BY e.minute ASC, e.id ASC
        """,
        {"match_id": match_id},
    )
    for event in events:
        event["id"] = int(event["id"])
        event["minute"] = int(event["minute"])
        event["player_id"] = int(event["player_id"])
        event["assist_player_id"] = int(event["assist_player_id"]) if event["assist_player_id"] is not None else None
        event["team_id"] = int(event["team_id"]) if event["team_id"] is not None else None

    ratings_summary = fetch_all(
        """
        SELECT r.rated_id, u.name, pp.avatar_color, ROUND(AVG(r.score),2) AS avg_score, COUNT(*) AS vote_count
        FROM ratings r JOIN users u ON u.id = r.rated_id
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        WHERE r.match_id = :match_id GROUP BY r.rated_id, u.name, pp.avatar_color
        ORDER BY avg_score DESC
        """,
        {"match_id": match_id},
    )
    my_ratings = fetch_all(
        "SELECT rated_id, score, comment FROM ratings WHERE match_id = :match_id AND rater_id = :user_id",
        {"match_id": match_id, "user_id": user["id"]},
    )
    for rating in my_ratings:
        rating["rated_id"] = int(rating["rated_id"])
        rating["score"] = int(rating["score"])

    pending_events = int(
        fetch_scalar(
            "SELECT COUNT(*) FROM match_events WHERE match_id = :match_id AND status = 'pending'",
            {"match_id": match_id},
        )
        or 0
    )
    match_rating = fetch_scalar("SELECT AVG(score) FROM ratings WHERE match_id = :match_id", {"match_id": match_id})

    tournament = None
    if match["tournament_id"]:
        tournament = fetch_one(
            "SELECT id, name, format, status FROM tournaments WHERE id = :id",
            {"id": match["tournament_id"]},
        )

    my_registration = next((p for p in participants if int(p["id"]) == int(user["id"])), None)

    balance_meta = match.get("balance_meta")
    if isinstance(balance_meta, str):
        try:
            balance_meta = json.loads(balance_meta)
        except json.JSONDecodeError:
            balance_meta = None

    return {
        "match": format_match(match),
        "participants": participants,
        "teams": match_service.teams(match_id),
        "events": events,
        "ratings_summary": ratings_summary,
        "my_ratings": my_ratings,
        "match_rating": round(float(match_rating), 2) if match_rating is not None else None,
        "qr_codes": qr_service.metadata(match_id),
        "permissions": match_service.permissions(match, user),
        "my_registration": my_registration,
        "pending_events": pending_events,
        "tournament": tournament,
        "balance_meta": balance_meta,
        "counts": {
            "confirmed": sum(1 for p in participants if p["status"] == "confirmed"),
            "waitlist": sum(1 for p in participants if p["status"] == "waitlist"),
            "checked_in": sum(1 for p in participants if p["checked_in"]),
        },
    }


@router.get("/matches")
def list_matches(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    page = int_query(request.query_params.get("page"), 1, 1, 10000)
    per_page = int_query(request.query_params.get("per_page"), 20, 1, 60)
    offset = (page - 1) * per_page
    status = request.query_params.get("status") or ""
    scope = request.query_params.get("scope") or ""
    search = (request.query_params.get("search") or "").strip()
    date_from = _query_date(request.query_params.get("date_from"))
    date_to = _query_date(request.query_params.get("date_to"))
    time_from = _query_time(request.query_params.get("time_from"))
    time_to = _query_time(request.query_params.get("time_to"))
    if date_from and date_to and date_from > date_to:
        date_from, date_to = date_to, date_from

    where = ["1 = 1"]
    params: dict[str, Any] = {"user_id": user["id"]}
    if status in {"scheduled", "in_progress", "finished", "cancelled"}:
        where.append("m.status = :status")
        params["status"] = status
    if date_from:
        where.append("m.match_date >= :date_from")
        params["date_from"] = f"{date_from} 00:00:00"
    if date_to:
        # El día final se incluye completo sin usar DATE(), para conservar el índice.
        where.append("m.match_date < :date_to")
        params["date_to"] = (datetime.strptime(date_to, "%Y-%m-%d") + timedelta(days=1)).strftime("%Y-%m-%d 00:00:00")
    if time_from and time_to:
        if time_from <= time_to:
            where.append("TIME(m.match_date) BETWEEN :time_from AND :time_to")
        else:
            # Ventana nocturna, por ejemplo 20:00 → 02:00.
            where.append("(TIME(m.match_date) >= :time_from OR TIME(m.match_date) <= :time_to)")
        params["time_from"] = f"{time_from}:00"
        params["time_to"] = f"{time_to}:59"
    elif time_from:
        where.append("TIME(m.match_date) >= :time_from")
        params["time_from"] = f"{time_from}:00"
    elif time_to:
        where.append("TIME(m.match_date) <= :time_to")
        params["time_to"] = f"{time_to}:59"
    if scope == "upcoming":
        where.append("m.status = 'scheduled' AND m.match_date >= :since")
        params["since"] = (datetime.now() - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M:%S")
    elif scope == "past":
        where.append("m.status = 'finished'")
    elif scope == "mine":
        where.append(
            "EXISTS (SELECT 1 FROM match_registrations x WHERE x.match_id = m.id AND x.user_id = :user_id AND x.status IN ('confirmed','waitlist'))"
        )
    elif scope == "organized":
        where.append("m.organizer_id = :user_id")
    elif scope == "referee":
        where.append("m.referee_id = :user_id")
    if search:
        where.append("(m.title LIKE :search OR m.location LIKE :search)")
        params["search"] = f"%{search}%"
    where_sql = " AND ".join(where)

    total = int(fetch_scalar(f"SELECT COUNT(*) FROM matches m WHERE {where_sql}", params) or 0)
    order = "m.match_date DESC" if scope == "past" or status == "finished" else "m.match_date ASC"

    items = fetch_all(
        f"""
        SELECT m.*, u.name AS organizer_name, r.name AS referee_name, t.name AS tournament_name,
               (SELECT COUNT(*) FROM match_registrations x WHERE x.match_id = m.id AND x.status = 'confirmed') AS confirmed_count,
               (SELECT COUNT(*) FROM match_registrations x WHERE x.match_id = m.id AND x.status = 'waitlist') AS waitlist_count,
               (SELECT COUNT(*) FROM match_registrations x WHERE x.match_id = m.id AND x.status = 'confirmed' AND x.checked_in = 1) AS checked_in_count,
               (SELECT COUNT(*) FROM match_teams x WHERE x.match_id = m.id) AS teams_count,
               mr.status AS my_status
        FROM matches m
        JOIN users u ON u.id = m.organizer_id
        LEFT JOIN users r ON r.id = m.referee_id
        LEFT JOIN tournaments t ON t.id = m.tournament_id
        LEFT JOIN match_registrations mr ON mr.match_id = m.id AND mr.user_id = :user_id
        WHERE {where_sql}
        ORDER BY {order}
        LIMIT {per_page} OFFSET {offset}
        """,
        params,
    )
    for item in items:
        format_match(item)
        item["is_registered"] = item.get("my_status") in {"confirmed", "waitlist"}
        item["can_manage"] = (
            user["role"] == "admin"
            or int(item["organizer_id"]) == int(user["id"])
            or (item["referee_id"] is not None and int(item["referee_id"]) == int(user["id"]))
        )

    return ok(paged(items, page, per_page, total))


@router.get("/referees")
def list_referees(_: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    items = fetch_all(
        """
        SELECT id, name, role FROM users
        WHERE role IN ('referee','admin') AND is_active = 1
        ORDER BY role = 'referee' DESC, name
        """
    )
    for item in items:
        item["id"] = int(item["id"])
    return ok({"items": items})


@router.post("/matches")
async def create_match(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    clean = validate(
        data,
        {
            "title": "required|string|min:4|max:120",
            "description": "nullable|string|max:2000",
            "match_date": "required|datetime",
            "location": "required|string|min:3|max:150",
            "max_players": "nullable|int|min:2|max:40",
            "team_size": "nullable|int|min:1|max:20",
            "referee_id": "nullable|int|min:1",
            "registration_closes_at": "nullable|datetime",
        },
    )
    max_players = clean.get("max_players") or 14
    team_size = clean.get("team_size") or 7
    if team_size * 2 > max_players:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "La capacidad debe permitir al menos dos equipos completos.",
            {"team_size": "Ajusta el tamaño de equipo o la capacidad."},
        )
    if _dt(clean["match_date"]) < datetime.now() - timedelta(minutes=5) and user["role"] != "admin":
        raise ApiError(
            422,
            "DATE_IN_PAST",
            "La fecha del partido debe ser futura.",
            {"match_date": "Selecciona una fecha futura."},
        )
    closes = clean.get("registration_closes_at")
    if closes and _dt(closes) > _dt(clean["match_date"]):
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "El cierre de inscripción no puede ser posterior al partido.",
            {"registration_closes_at": "Debe ser antes del partido."},
        )
    referee_id = clean.get("referee_id")
    if referee_id:
        found = fetch_scalar(
            "SELECT id FROM users WHERE id = :id AND role IN ('referee','admin') AND is_active = 1",
            {"id": referee_id},
        )
        if not found:
            raise ApiError(422, "INVALID_REFEREE", "El árbitro seleccionado no existe o no tiene ese rol.")

    match_id, _ = execute(
        """
        INSERT INTO matches (title, description, match_date, location, max_players, team_size, status,
                             organizer_id, referee_id, registration_closes_at)
        VALUES (:title, :description, :match_date, :location, :max_players, :team_size, 'scheduled',
                :organizer_id, :referee_id, :closes)
        """,
        {
            "title": clean["title"],
            "description": clean.get("description") or None,
            "match_date": clean["match_date"],
            "location": clean["location"],
            "max_players": max_players,
            "team_size": team_size,
            "organizer_id": user["id"],
            "referee_id": referee_id or None,
            "closes": closes or None,
        },
    )
    audit.log("match.created", "match", match_id)
    return ok(_show(match_id, user))


@router.put("/matches/{match_id}")
async def update_match(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes editar este partido.")
    if match["status"] == "cancelled" or (match["status"] == "finished" and user["role"] != "admin"):
        raise ApiError(409, "MATCH_LOCKED", "Este partido ya no se puede editar.")

    data = await read_json(request)
    rules = {
        "title": "required|string|min:4|max:120",
        "description": "nullable|string|max:2000",
        "match_date": "required|datetime",
        "location": "required|string|min:3|max:150",
        "max_players": "required|int|min:2|max:40",
        "team_size": "required|int|min:1|max:20",
        "referee_id": "nullable|int|min:1",
        "registration_closes_at": "nullable|datetime",
    }
    fields = {key: data[key] for key in rules if key in data}
    if not fields:
        raise ApiError(422, "VALIDATION_ERROR", "No hay campos para actualizar.")
    clean = validate(fields, {key: rules[key] for key in fields})

    new_max = clean.get("max_players") or match["max_players"]
    new_team_size = clean.get("team_size") or match["team_size"]
    if new_team_size * 2 > new_max:
        raise ApiError(422, "VALIDATION_ERROR", "La capacidad no permite dos equipos completos.")
    confirmed = int(
        fetch_scalar(
            "SELECT COUNT(*) FROM match_registrations WHERE match_id = :id AND status = 'confirmed'",
            {"id": match_id},
        )
        or 0
    )
    if confirmed > new_max:
        raise ApiError(422, "CAPACITY_TOO_LOW", "Hay más jugadores confirmados que la nueva capacidad.")
    if clean.get("registration_closes_at") and clean.get("match_date"):
        if _dt(clean["registration_closes_at"]) > _dt(clean["match_date"]):
            raise ApiError(422, "VALIDATION_ERROR", "El cierre de inscripción debe ser anterior al partido.")
    referee_id = clean.get("referee_id")
    if referee_id:
        found = fetch_scalar(
            "SELECT id FROM users WHERE id = :id AND role IN ('referee','admin') AND is_active = 1",
            {"id": referee_id},
        )
        if not found:
            raise ApiError(422, "INVALID_REFEREE", "El árbitro seleccionado no es válido.")

    columns = list(fields.keys())
    assignments = ", ".join(f"{column} = :{column}" for column in columns)
    params = {column: (clean.get(column) if clean.get(column) != "" else None) for column in columns}
    params["id"] = match_id
    execute(f"UPDATE matches SET {assignments} WHERE id = :id", params)
    audit.log("match.updated", "match", match_id)
    return ok(_show(match_id, user))


@router.get("/matches/{match_id}")
def get_match(match_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok(_show(match_id, user))


@router.post("/matches/{match_id}/register")
async def register_match(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if match["status"] != "scheduled":
        raise ApiError(409, "REGISTRATION_CLOSED", "Este partido ya no acepta inscripciones.")
    if _dt(match["match_date"]) < datetime.now():
        raise ApiError(409, "REGISTRATION_CLOSED", "El partido ya comenzó o su fecha pasó.")
    if match.get("registration_closes_at") and _dt(match["registration_closes_at"]) < datetime.now():
        raise ApiError(409, "REGISTRATION_CLOSED", "El plazo de inscripción ya cerró.")

    data = await read_json(request)
    position = data.get("position") or (user.get("profile") or {}).get("position") or "polivalente"
    if position not in POSITIONS:
        position = "polivalente"

    with transaction() as conn:
        locked = fetch_one("SELECT * FROM matches WHERE id = :id FOR UPDATE", {"id": match_id}, conn)
        existing = fetch_one(
            "SELECT * FROM match_registrations WHERE match_id = :match_id AND user_id = :user_id FOR UPDATE",
            {"match_id": match_id, "user_id": user["id"]},
            conn,
        )
        if existing and existing["status"] == "confirmed":
            return ok({"status": "confirmed", "message": "Ya estás confirmado en este partido."})
        if existing and existing["status"] == "waitlist":
            return ok({"status": "waitlist", "message": "Ya estás en la lista de espera."})

        confirmed = int(
            fetch_scalar(
                "SELECT COUNT(*) FROM match_registrations WHERE match_id = :match_id AND status = 'confirmed'",
                {"match_id": match_id},
                conn,
            )
            or 0
        )
        status = "confirmed" if confirmed < int(locked["max_players"]) else "waitlist"

        if existing:
            execute(
                """
                UPDATE match_registrations
                SET status = :status, preferred_position = :position, registered_at = :now, cancelled_at = NULL
                WHERE id = :id
                """,
                {"status": status, "position": position, "now": _now(), "id": existing["id"]},
                conn,
            )
        else:
            execute(
                """
                INSERT INTO match_registrations (match_id, user_id, status, preferred_position, registered_at)
                VALUES (:match_id, :user_id, :status, :position, :now)
                """,
                {"match_id": match_id, "user_id": user["id"], "status": status, "position": position, "now": _now()},
                conn,
            )

    audit.log("match.registered", "match", match_id, {"status": status})
    return ok(
        {
            "status": status,
            "message": (
                "Inscripción confirmada. ¡Nos vemos en la cancha!"
                if status == "confirmed"
                else "El partido está completo. Quedaste en lista de espera."
            ),
        }
    )


@router.delete("/matches/{match_id}/register")
def unregister_match(match_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    match = match_service.find(match_id)
    if match["status"] not in {"scheduled", "in_progress"}:
        raise ApiError(409, "MATCH_LOCKED", "No puedes cancelar tu inscripción en este partido.")

    with transaction() as conn:
        registration = fetch_one(
            "SELECT * FROM match_registrations WHERE match_id = :match_id AND user_id = :user_id FOR UPDATE",
            {"match_id": match_id, "user_id": user["id"]},
            conn,
        )
        if not registration or registration["status"] == "cancelled":
            raise ApiError(404, "NOT_REGISTERED", "No estás inscrito en este partido.")
        execute(
            "UPDATE match_registrations SET status = 'cancelled', cancelled_at = :now WHERE id = :id",
            {"now": _now(), "id": registration["id"]},
            conn,
        )
        execute(
            "DELETE FROM match_team_members WHERE match_id = :match_id AND user_id = :user_id",
            {"match_id": match_id, "user_id": user["id"]},
            conn,
        )

        promoted = None
        if registration["status"] == "confirmed":
            row = fetch_one(
                """
                SELECT user_id FROM match_registrations
                WHERE match_id = :match_id AND status = 'waitlist'
                ORDER BY registered_at ASC LIMIT 1 FOR UPDATE
                """,
                {"match_id": match_id},
                conn,
            )
            if row:
                promoted = int(row["user_id"])
                execute(
                    "UPDATE match_registrations SET status = 'confirmed' WHERE match_id = :match_id AND user_id = :user_id",
                    {"match_id": match_id, "user_id": promoted},
                    conn,
                )

    audit.log("match.unregistered", "match", match_id)
    return ok({"message": "Tu inscripción fue cancelada.", "promoted": promoted})


@router.post("/matches/{match_id}/attendance")
async def attendance(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if match["status"] not in {"scheduled", "in_progress"}:
        raise ApiError(409, "MATCH_LOCKED", "La asistencia ya no se puede modificar.")
    data = await read_json(request)
    target_id = as_int(data.get("user_id")) or int(user["id"])
    if target_id != int(user["id"]) and not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "Solo el organizador o árbitro pueden marcar la asistencia de otro jugador.")
    checked = as_bool(data.get("checked_in"), True) if "checked_in" in data else True

    row = fetch_one(
        """
        SELECT checked_in FROM match_registrations
        WHERE match_id = :match_id AND user_id = :user_id AND status = 'confirmed' LIMIT 1
        """,
        {"match_id": match_id, "user_id": target_id},
    )
    if not row:
        raise ApiError(404, "NOT_CONFIRMED", "El jugador no está confirmado en este partido.")
    if bool(row["checked_in"]) != checked:
        execute(
            """
            UPDATE match_registrations SET checked_in = :checked, checked_in_at = :checked_at
            WHERE match_id = :match_id AND user_id = :user_id AND status = 'confirmed'
            """,
            {
                "checked": 1 if checked else 0,
                "checked_at": _now() if checked else None,
                "match_id": match_id,
                "user_id": target_id,
            },
        )
    audit.log("match.attendance", "match", match_id, {"user_id": target_id, "checked_in": checked})
    return ok({"message": "Asistencia confirmada." if checked else "Asistencia desmarcada."})


@router.post("/matches/{match_id}/start")
def start_match(match_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes iniciar este partido.")
    if match["status"] != "scheduled":
        raise ApiError(409, "INVALID_STATUS", "El partido no está en estado programado.")
    confirmed = int(
        fetch_scalar(
            "SELECT COUNT(*) FROM match_registrations WHERE match_id = :id AND status = 'confirmed'",
            {"id": match_id},
        )
        or 0
    )
    if confirmed < 2:
        raise ApiError(422, "NOT_ENOUGH_PLAYERS", "Se necesitan al menos 2 jugadores confirmados para iniciar.")
    execute("UPDATE matches SET status = 'in_progress' WHERE id = :id", {"id": match_id})
    audit.log("match.started", "match", match_id)
    return ok({"message": "Partido iniciado. Ya puedes registrar eventos."})


@router.post("/matches/{match_id}/finalize")
async def finalize_match(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes finalizar este partido.")
    if match["status"] != "in_progress":
        raise ApiError(409, "INVALID_STATUS", "Primero debes iniciar el partido.")
    data = await read_json(request)
    clean = validate(
        data,
        {
            "home_score": "required|int|min:0|max:99",
            "away_score": "required|int|min:0|max:99",
            "penalty_home": "nullable|int|min:0|max:99",
            "penalty_away": "nullable|int|min:0|max:99",
        },
    )
    pending = int(
        fetch_scalar(
            "SELECT COUNT(*) FROM match_events WHERE match_id = :id AND status = 'pending'",
            {"id": match_id},
        )
        or 0
    )
    if pending > 0:
        raise ApiError(
            409,
            "PENDING_EVENTS",
            f"Hay {pending} evento(s) pendiente(s) de validación. Valídalos o recházalos antes de finalizar.",
        )

    execute(
        "UPDATE matches SET status = 'finished', home_score = :home, away_score = :away, finished_at = :now WHERE id = :id",
        {"home": clean["home_score"], "away": clean["away_score"], "now": _now(), "id": match_id},
    )
    try:
        tournament_service.on_match_finalized(
            match_id,
            int(clean["home_score"]),
            int(clean["away_score"]),
            int(clean["penalty_home"]) if clean.get("penalty_home") is not None else None,
            int(clean["penalty_away"]) if clean.get("penalty_away") is not None else None,
        )
    except Exception:
        execute("UPDATE matches SET status = 'in_progress' WHERE id = :id", {"id": match_id})
        raise
    audit.log(
        "match.finished",
        "match",
        match_id,
        {"home_score": int(clean["home_score"]), "away_score": int(clean["away_score"])},
    )
    return ok(_show(match_id, user))


@router.post("/matches/{match_id}/cancel")
async def cancel_match(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes cancelar este partido.")
    if match["status"] not in {"scheduled", "in_progress"}:
        raise ApiError(409, "INVALID_STATUS", "Este partido ya no se puede cancelar.")
    data = await read_json(request)
    reason = str(data.get("reason") or "").strip()[:255] or None
    with transaction() as conn:
        execute(
            "UPDATE matches SET status = 'cancelled', cancelled_reason = :reason WHERE id = :id",
            {"reason": reason, "id": match_id},
            conn,
        )
        tournament_service.on_match_cancelled(match_id)
    audit.log("match.cancelled", "match", match_id, {"reason": reason})
    return ok({"message": "Partido cancelado."})


@router.get("/matches/{match_id}/balance/preview")
def balance_preview(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes calcular equipos de este partido.")
    if match["status"] != "scheduled":
        raise ApiError(409, "BALANCE_LOCKED", "Solo puedes balancear equipos antes de iniciar el partido.")
    team_count = int_query(request.query_params.get("team_count"), 2, 2, 4)
    strategy = request.query_params.get("strategy") or "balanced"
    return ok(balance_service.preview(match_id, team_count, strategy))


@router.post("/matches/{match_id}/balance")
async def balance_apply(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes formar equipos en este partido.")
    if match["status"] != "scheduled":
        raise ApiError(409, "BALANCE_LOCKED", "Solo puedes formar equipos antes de iniciar el partido.")
    data = await read_json(request)
    team_count = as_int(data.get("team_count")) or 2
    strategy = str(data.get("strategy") or "balanced")
    preview = balance_service.preview(match_id, team_count, strategy)
    teams = match_service.persist_teams(match_id, preview)
    audit.log(
        "match.balanced",
        "match",
        match_id,
        {"team_count": team_count, "strategy": strategy, "spread": preview["spread"]},
    )
    return ok({"teams": teams, "preview": preview, "message": "Equipos creados correctamente."})


@router.post("/matches/{match_id}/teams/manual")
async def manual_teams(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "No puedes formar equipos en este partido.")
    if match["status"] != "scheduled":
        raise ApiError(409, "BALANCE_LOCKED", "Solo puedes formar equipos antes de iniciar el partido.")

    data = await read_json(request)
    teams = data.get("teams")
    if not isinstance(teams, list) or len(teams) < 2 or len(teams) > 4:
        raise ApiError(422, "VALIDATION_ERROR", "Debes enviar entre 2 y 4 equipos.")

    participants = match_service.participant_ids(match_id)
    seen: set[int] = set()
    clean: list[dict[str, Any]] = []
    for team in teams:
        if not isinstance(team, dict):
            raise ApiError(422, "VALIDATION_ERROR", "Cada equipo debe ser un objeto.")
        name = str(team.get("name") or "").strip()
        color = str(team.get("color") or "#1FD18A")
        ids = team.get("user_ids") or []
        if len(name) < 2 or len(name) > 40:
            raise ApiError(422, "VALIDATION_ERROR", "Cada equipo necesita un nombre de 2 a 40 caracteres.")
        if not is_hex_color(color):
            color = "#1FD18A"
        if not isinstance(ids, list) or not ids:
            raise ApiError(422, "VALIDATION_ERROR", "Cada equipo debe tener al menos un jugador.")
        clean_ids: list[int] = []
        for raw_id in ids:
            user_id = as_int(raw_id)
            if user_id is None or user_id not in participants:
                raise ApiError(422, "INVALID_PLAYER", "Uno de los jugadores no está confirmado en el partido.")
            if user_id in seen:
                raise ApiError(422, "DUPLICATE_PLAYER", "Un jugador no puede estar en dos equipos.")
            seen.add(user_id)
            clean_ids.append(user_id)
        clean.append({"name": name, "color": color, "user_ids": clean_ids})

    result = match_service.persist_manual(match_id, clean)
    audit.log("match.teams_manual", "match", match_id, {"team_count": len(clean)})
    return ok({"teams": result, "message": "Equipos guardados manualmente."})


@router.post("/matches/{match_id}/events")
async def add_event(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "Solo el organizador, árbitro o administrador puede registrar eventos.")
    if match["status"] != "in_progress":
        raise ApiError(409, "MATCH_NOT_LIVE", "Los eventos solo se registran con el partido en juego.")

    raw = await read_json(request)
    clean = validate(
        raw,
        {
            "player_id": "required|int|min:1",
            "team_id": "nullable|int|min:1",
            "assist_player_id": "nullable|int|min:1",
            "type": "required|in:goal,yellow_card,red_card,own_goal",
            "minute": "required|int|min:0|max:130",
            "notes": "nullable|string|max:255",
        },
    )
    player_id = int(clean["player_id"])
    team_id = clean.get("team_id")
    assist_id = clean.get("assist_player_id")

    if not match_service.is_participant(match_id, player_id):
        raise ApiError(422, "INVALID_PLAYER", "El jugador debe estar confirmado en este partido.")
    if assist_id:
        if clean["type"] != "goal":
            raise ApiError(422, "INVALID_ASSIST", "Solo un gol puede tener asistencia.")
        if int(assist_id) == player_id:
            raise ApiError(422, "INVALID_ASSIST", "Un jugador no puede asistirse a sí mismo.")
        if not match_service.is_participant(match_id, int(assist_id)):
            raise ApiError(422, "INVALID_ASSIST", "El asistente debe estar confirmado en el partido.")
    if team_id:
        member = fetch_scalar(
            "SELECT 1 FROM match_team_members WHERE team_id = :team_id AND user_id = :player_id AND match_id = :match_id",
            {"team_id": team_id, "player_id": player_id, "match_id": match_id},
        )
        if not member:
            raise ApiError(422, "INVALID_TEAM", "El jugador no pertenece a ese equipo.")
        if assist_id:
            assist_member = fetch_scalar(
                "SELECT 1 FROM match_team_members WHERE team_id = :team_id AND user_id = :player_id AND match_id = :match_id",
                {"team_id": team_id, "player_id": int(assist_id), "match_id": match_id},
            )
            if not assist_member:
                raise ApiError(422, "INVALID_TEAM", "El asistente no pertenece al mismo equipo.")

    can_validate = match_service.can_validate(match, user)
    auto_validate = as_bool(raw.get("auto_validate")) and can_validate
    status = "validated" if auto_validate else "pending"
    event_id, _ = execute(
        """
        INSERT INTO match_events (match_id, team_id, player_id, assist_player_id, type, minute, status, notes,
                                  created_by, validated_by, validated_at)
        VALUES (:match_id, :team_id, :player_id, :assist_id, :type, :minute, :status, :notes,
                :created_by, :validated_by, :validated_at)
        """,
        {
            "match_id": match_id,
            "team_id": int(team_id) if team_id else None,
            "player_id": player_id,
            "assist_id": int(assist_id) if assist_id else None,
            "type": clean["type"],
            "minute": int(clean["minute"]),
            "status": status,
            "notes": clean.get("notes") or None,
            "created_by": user["id"],
            "validated_by": user["id"] if auto_validate else None,
            "validated_at": _now() if auto_validate else None,
        },
    )
    audit.log(
        "match.event_added",
        "match_event",
        event_id,
        {"match_id": match_id, "type": clean["type"], "status": status},
    )
    return ok(_show(match_id, user))


@router.post("/matches/{match_id}/events/{event_id}/validate")
async def validate_event(
    match_id: int,
    event_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    event = fetch_one(
        """
        SELECT e.*, m.referee_id, m.organizer_id, m.status AS match_status
        FROM match_events e JOIN matches m ON m.id = e.match_id
        WHERE e.id = :id
        """,
        {"id": event_id},
    )
    if not event:
        raise ApiError(404, "EVENT_NOT_FOUND", "El evento no existe.")
    match = match_service.find(int(event["match_id"]))
    if not match_service.can_validate(match, user):
        raise ApiError(403, "FORBIDDEN", "Solo el árbitro asignado o un administrador pueden validar eventos.")
    if event["match_status"] != "in_progress":
        raise ApiError(409, "MATCH_NOT_LIVE", "Solo se validan eventos con el partido en juego.")
    if event["status"] != "pending":
        raise ApiError(409, "EVENT_ALREADY_REVIEWED", "Este evento ya fue validado o rechazado.")

    data = await read_json(request)
    status = str(data.get("status") or "validated")
    if status not in {"validated", "rejected"}:
        raise ApiError(422, "VALIDATION_ERROR", "Estado de evento no válido.")
    execute(
        "UPDATE match_events SET status = :status, validated_by = :user_id, validated_at = :now WHERE id = :id",
        {"status": status, "user_id": user["id"], "now": _now(), "id": event_id},
    )
    audit.log(f"match.event_{status}", "match_event", event_id, {"match_id": int(event["match_id"])})
    return ok(
        {
            "message": (
                "Evento validado y sumado a las estadísticas."
                if status == "validated"
                else "Evento rechazado."
            )
        }
    )


@router.delete("/matches/{match_id}/events/{event_id}")
def delete_event(
    match_id: int,
    event_id: int,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    event = fetch_one("SELECT * FROM match_events WHERE id = :id", {"id": event_id})
    if not event:
        raise ApiError(404, "EVENT_NOT_FOUND", "El evento no existe.")
    match = match_service.find(int(event["match_id"]))
    if not match_service.can_manage(match, user) and int(event["created_by"]) != int(user["id"]):
        raise ApiError(403, "FORBIDDEN", "No puedes eliminar este evento.")
    if event["status"] != "pending":
        raise ApiError(409, "EVENT_LOCKED", "Solo se pueden eliminar eventos pendientes. Los validados son inmutables.")
    execute("DELETE FROM match_events WHERE id = :id", {"id": event_id})
    audit.log("match.event_deleted", "match_event", event_id, {"match_id": int(event["match_id"])})
    return ok({"message": "Evento pendiente eliminado."})
