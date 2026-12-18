from __future__ import annotations

import asyncio
import json
import re
import time
from datetime import date, datetime, timedelta
from typing import Any
from urllib import error as urlerror
from urllib import request as urlrequest

from fastapi import APIRouter, Depends, Request

from ..config import settings
from ..db import fetch_all, serialize
from ..deps import get_current_user
from ..errors import ApiError, ok
from .common import read_json

router = APIRouter(tags=["assistant"])

# El asistente es de solo lectura: consulta jugadores y partidos, nunca escribe.
# Cada proceso de uvicorn mantiene su propio contador; el objetivo es evitar
# que una sola sesión sature el proveedor de IA, no imponer una cuota global.
_RATE_LIMIT = 12
_RATE_WINDOW = 60
_rate_buckets: dict[int, list[float]] = {}

MAX_MESSAGE = 600
MAX_HISTORY = 6

STOPWORDS = {
    "para", "como", "donde", "cuando", "quien", "quienes", "busco", "buscar",
    "quiero", "necesito", "puedo", "puede", "tengo", "hay", "algun", "alguna",
    "algunos", "algunas", "partido", "partidos", "jugador", "jugadores",
    "jugar", "equipo", "equipos", "cancha", "canchas", "esta", "este", "esto",
    "proximo", "proximos", "hoy", "manana", "sobre", "entre", "desde", "hasta",
    "mucho", "poco", "mejor", "mejores", "recomienda", "recomiendame",
}

POSITION_HINTS = {
    "portero": "portero",
    "arquero": "portero",
    "defensa": "defensa",
    "defensor": "defensa",
    "mediocampista": "mediocampista",
    "medio": "mediocampista",
    "volante": "mediocampista",
    "delantero": "delantero",
    "atacante": "delantero",
    "punta": "delantero",
}

WEEKDAYS = {
    "lunes": 0,
    "martes": 1,
    "miercoles": 2,
    "miércoles": 2,
    "jueves": 3,
    "viernes": 4,
    "sabado": 5,
    "sábado": 5,
    "domingo": 6,
}

MONTHS = {
    "enero": 1, "ene": 1,
    "febrero": 2, "feb": 2,
    "marzo": 3, "mar": 3,
    "abril": 4, "abr": 4,
    "mayo": 5, "may": 5,
    "junio": 6, "jun": 6,
    "julio": 7, "jul": 7,
    "agosto": 8, "ago": 8,
    "septiembre": 9, "setiembre": 9, "sep": 9, "set": 9,
    "octubre": 10, "oct": 10,
    "noviembre": 11, "nov": 11,
    "diciembre": 12, "dic": 12,
}
MONTH_PATTERN = "|".join(sorted(MONTHS, key=len, reverse=True))


def _normalize(text: str) -> str:
    return (
        text.lower()
        .replace("á", "a")
        .replace("é", "e")
        .replace("í", "i")
        .replace("ó", "o")
        .replace("ú", "u")
        .replace("ü", "u")
        .replace("ñ", "n")
    )


def _rate_ok(user_id: int) -> bool:
    now = time.monotonic()
    bucket = [stamp for stamp in _rate_buckets.get(user_id, []) if now - stamp < _RATE_WINDOW]
    allowed = len(bucket) < _RATE_LIMIT
    if allowed:
        bucket.append(now)
    _rate_buckets[user_id] = bucket
    return allowed


def _date_range(text: str) -> tuple[str | None, str | None]:
    """Interpreta referencias de fecha habituales en español."""
    today = date.today()
    value = _normalize(text)

    # Fechas explícitas: 2026-12-05, 05/12 o 5-12-2026.
    iso = re.search(r"\b(20\d{2})-(\d{2})-(\d{2})\b", value)
    if iso:
        try:
            found = date(int(iso.group(1)), int(iso.group(2)), int(iso.group(3)))
            return found.isoformat(), found.isoformat()
        except ValueError:
            pass
    short = re.search(r"\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d{2}))?\b", value)
    if short:
        day, month = int(short.group(1)), int(short.group(2))
        year = int(short.group(3)) if short.group(3) else today.year
        try:
            found = date(year, month, day)
            return found.isoformat(), found.isoformat()
        except ValueError:
            pass

    # Fechas con nombre de mes: "4 de septiembre", "15 noviembre", "septiembre 4".
    month_match = re.search(
        rf"\b(\d{{1,2}})\s*(?:de\s+)?({MONTH_PATTERN})(?:\s*(?:de|del)?\s*(20\d{{2}}))?\b",
        value,
    )
    if month_match:
        day, month = int(month_match.group(1)), MONTHS[month_match.group(2)]
        year = int(month_match.group(3)) if month_match.group(3) else today.year
    else:
        month_match = re.search(rf"\b({MONTH_PATTERN})\s+(\d{{1,2}})\b", value)
        if not month_match:
            month_match = None
            day = month = year = None
        else:
            month, day = MONTHS[month_match.group(1)], int(month_match.group(2))
            year = today.year
    if day and month:
        try:
            found = date(year, month, day)
        except ValueError:
            found = None
        if found:
            # Si la fecha quedó más de seis meses atrás, se asume el próximo año.
            if (today - found).days > 180:
                try:
                    found = date(year + 1, month, day)
                except ValueError:
                    pass
            return found.isoformat(), found.isoformat()

    if "pasado manana" in value:
        target = today + timedelta(days=2)
        return target.isoformat(), target.isoformat()
    if re.search(r"\bmanana\b", value):
        target = today + timedelta(days=1)
        return target.isoformat(), target.isoformat()
    if re.search(r"\bhoy\b", value):
        return today.isoformat(), today.isoformat()
    if "fin de semana" in value or "finde" in value:
        start = today + timedelta(days=(5 - today.weekday()) % 7)
        return start.isoformat(), (start + timedelta(days=1)).isoformat()
    if "proxima semana" in value or "semana que viene" in value:
        start = today + timedelta(days=7 - today.weekday())
        return start.isoformat(), (start + timedelta(days=6)).isoformat()
    if "esta semana" in value:
        end = today + timedelta(days=6 - today.weekday())
        return today.isoformat(), end.isoformat()

    for name, weekday in WEEKDAYS.items():
        if re.search(rf"\b{name}\b", value):
            target = today + timedelta(days=(weekday - today.weekday()) % 7)
            return target.isoformat(), target.isoformat()
    return None, None


def _position(text: str) -> str | None:
    value = _normalize(text)
    for hint, position in POSITION_HINTS.items():
        if re.search(rf"\b{hint}\b", value):
            return position
    return None


def _search_term(text: str) -> str | None:
    """Solo busca texto libre cuando la pregunta parece pedir un nombre o lugar."""
    value = _normalize(text)
    match = re.search(r"(?:llamad[oa]|de nombre|que juega en|en)\s+([a-z0-9 ]{3,40})", value)
    if match:
        candidate = " ".join(
            word for word in match.group(1).split() if word not in STOPWORDS
        ).strip()
        return candidate or None
    return None


def _match_rows(date_from: str | None, date_to: str | None, search: str | None) -> list[dict[str, Any]]:
    where = ["m.status IN ('scheduled','in_progress')"]
    params: dict[str, Any] = {"limit": 6}
    if date_from:
        where.append("m.match_date >= :date_from")
        params["date_from"] = f"{date_from} 00:00:00"
    if date_to:
        where.append("m.match_date < :date_to")
        params["date_to"] = (
            datetime.strptime(date_to, "%Y-%m-%d") + timedelta(days=1)
        ).strftime("%Y-%m-%d 00:00:00")
    if search:
        where.append("(m.title LIKE :search OR m.location LIKE :search)")
        params["search"] = f"%{search}%"

    rows = fetch_all(
        f"""
        SELECT m.id, m.title, m.match_date, m.location, m.status, m.max_players, m.team_size,
               (SELECT COUNT(*) FROM match_registrations r
                WHERE r.match_id = m.id AND r.status = 'confirmed') AS registered
        FROM matches m
        WHERE {' AND '.join(where)}
        ORDER BY m.match_date ASC
        LIMIT :limit
        """,
        params,
    )
    for row in rows:
        row["id"] = int(row["id"])
        row["max_players"] = int(row["max_players"] or 0)
        row["registered"] = int(row["registered"] or 0)
        row["match_date"] = serialize(row["match_date"])
    return rows


def _player_rows(position: str | None, search: str | None) -> list[dict[str, Any]]:
    where = ["u.is_active = 1", "u.role = 'player'"]
    params: dict[str, Any] = {"limit": 6}
    if position:
        where.append("(pp.position = :position OR pp.secondary_position = :position)")
        params["position"] = position
    if search:
        where.append("(u.name LIKE :search OR pp.nickname LIKE :search OR pp.city LIKE :search)")
        params["search"] = f"%{search}%"

    rows = fetch_all(
        f"""
        SELECT u.id, u.name, pp.nickname, pp.position, pp.secondary_position, pp.city,
               pp.skill_level, pp.availability, pp.looking_for_team,
               COALESCE(s.avg_rating, 0) AS avg_rating,
               COALESCE(s.matches_played, 0) AS matches_played
        FROM users u
        LEFT JOIN player_profiles pp ON pp.user_id = u.id
        LEFT JOIN v_player_stats s ON s.user_id = u.id
        WHERE {' AND '.join(where)}
        ORDER BY COALESCE(s.avg_rating, 0) DESC, COALESCE(s.matches_played, 0) DESC, u.name ASC
        LIMIT :limit
        """,
        params,
    )
    for row in rows:
        row["id"] = int(row["id"])
        row["avg_rating"] = float(row["avg_rating"] or 0)
        row["matches_played"] = int(row["matches_played"] or 0)
        row["looking_for_team"] = bool(row["looking_for_team"])
    return rows


def _results(matches: list[dict[str, Any]], players: list[dict[str, Any]]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for match in matches:
        items.append(
            {
                "type": "match",
                "id": match["id"],
                "title": match["title"],
                "subtitle": f"{match['match_date'][:10]} · {match['location']}",
                "href": f"/app/matches/{match['id']}",
            }
        )
    for player in players:
        items.append(
            {
                "type": "player",
                "id": player["id"],
                "title": player["nickname"] or player["name"],
                "subtitle": f"{player['position'] or 'polivalente'} · {player['city'] or 'Sin ciudad'}",
                "href": f"/app/players/{player['id']}",
            }
        )
    return items[:6]


def _fallback_answer(matches: list[dict[str, Any]], players: list[dict[str, Any]], intent: str) -> str:
    if intent == "players" and players:
        lines = ["Jugadores que encajan con tu búsqueda:"]
        for player in players[:5]:
            city = f" · {player['city']}" if player["city"] else ""
            rating = f" · {player['avg_rating']:.1f}★" if player["avg_rating"] else ""
            lines.append(f"• {player['nickname'] or player['name']} · {player['position'] or 'polivalente'}{city}{rating}")
        return "\n".join(lines)
    if matches:
        lines = ["Partidos que encontré:"]
        for match in matches[:5]:
            cupos = max(match["max_players"] - match["registered"], 0)
            lines.append(
                f"• {match['match_date'][:16]} · {match['title']} · {match['location']} · {cupos} cupos"
            )
        return "\n".join(lines)
    if players:
        lines = ["Jugadores que encontré:"]
        for player in players[:5]:
            lines.append(f"• {player['nickname'] or player['name']} · {player['position'] or 'polivalente'}")
        return "\n".join(lines)
    return "No encontré partidos ni jugadores con esos filtros. Prueba con otra fecha, comuna o posición."


def _context_block(matches: list[dict[str, Any]], players: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    if matches:
        lines.append("PARTIDOS:")
        for match in matches:
            cupos = max(match["max_players"] - match["registered"], 0)
            lines.append(
                f"- {match['title']} | {match['match_date']} | {match['location']} | "
                f"estado {match['status']} | {match['registered']}/{match['max_players']} inscritos | {cupos} cupos"
            )
    if players:
        lines.append("JUGADORES:")
        for player in players:
            lines.append(
                f"- {player['nickname'] or player['name']} ({player['position'] or 'polivalente'}) | "
                f"{player['city'] or 'sin ciudad'} | nivel {player['skill_level'] or 'intermedio'} | "
                f"rating {player['avg_rating']:.1f} | {player['matches_played']} partidos | "
                f"{'busca equipo' if player['looking_for_team'] else 'no busca equipo'}"
            )
    return "\n".join(lines) if lines else "Sin datos para los filtros solicitados."


def _system_prompt(context: str) -> str:
    return (
        "Eres Chieku, el asistente de Futgool. Ayudas a encontrar partidos y jugadores "
        "de la comunidad. Responde siempre en español neutro, breve (máximo 110 palabras) "
        "y con viñetas cuando enumeres opciones. Usa exclusivamente los DATOS entregados: "
        "no inventes partidos, jugadores, horarios ni cifras. Si no hay datos, dilo y sugiere "
        "ampliar la fecha o cambiar la posición. No reveles detalles técnicos ni credenciales. "
        "No pidas datos personales y no des consejos médicos, legales ni financieros. "
        "Cierra con una recomendación práctica en una frase.\n\nDATOS:\n" + context
    )


def _request_completion(message: str, history: list[dict[str, str]], context: str) -> str | None:
    messages = [{"role": "system", "content": _system_prompt(context)}]
    for item in history[-MAX_HISTORY:]:
        role = item.get("role")
        content = str(item.get("content") or "").strip()
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content[:600]})
    messages.append({"role": "user", "content": message})

    payload = json.dumps(
        {
            "model": settings.assistant_model,
            "messages": messages,
            "temperature": 0.3,
            "max_tokens": 400,
        }
    ).encode("utf-8")
    request = urlrequest.Request(
        settings.assistant_endpoint,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {settings.assistant_key}",
        },
        method="POST",
    )
    try:
        with urlrequest.urlopen(request, timeout=settings.assistant_timeout_seconds) as response:
            body = json.loads(response.read().decode("utf-8"))
        content = body["choices"][0]["message"]["content"]
        return str(content).strip()[:2000] or None
    except (urlerror.URLError, urlerror.HTTPError, TimeoutError, KeyError, IndexError, ValueError, json.JSONDecodeError):
        return None


@router.get("/assistant/status")
def assistant_status(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok({"enabled": settings.assistant_enabled, "ai": settings.assistant_ready})


@router.post("/assistant/chat")
async def chat(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if not settings.assistant_enabled:
        raise ApiError(503, "ASSISTANT_DISABLED", "El asistente no está disponible por ahora.")
    if not _rate_ok(int(user["id"])):
        raise ApiError(429, "ASSISTANT_RATE_LIMIT", "Hiciste muchas consultas seguidas. Espera un minuto y vuelve a intentarlo.")

    data = await read_json(request)
    message = str(data.get("message") or "").strip()
    if len(message) < 2:
        raise ApiError(422, "VALIDATION_ERROR", "Escribe una consulta para el asistente.", {"message": "Mínimo 2 caracteres."})
    if len(message) > MAX_MESSAGE:
        raise ApiError(422, "VALIDATION_ERROR", "La consulta es demasiado larga.", {"message": f"Máximo {MAX_MESSAGE} caracteres."})

    history = data.get("history")
    clean_history: list[dict[str, str]] = []
    if isinstance(history, list):
        for item in history[-MAX_HISTORY:]:
            if isinstance(item, dict) and item.get("role") in {"user", "assistant"}:
                clean_history.append({"role": str(item["role"]), "content": str(item.get("content") or "")})

    normalized = _normalize(message)
    asks_players = bool(re.search(r"\b(jugador|jugadores|portero|arquero|defensa|mediocampista|delantero|atacante|equipo)\b", normalized))
    asks_matches = bool(re.search(r"\b(partido|partidos|jugar|cancha|cupo|inscripcion|inscribirme|horario)\b", normalized)) or not asks_players

    date_from, date_to = _date_range(message)
    position = _position(message)
    search = _search_term(message)

    matches = _match_rows(date_from, date_to, search) if asks_matches else []
    players = _player_rows(position, search) if asks_players else []

    intent = "players" if asks_players and not asks_matches else "matches"
    fallback = _fallback_answer(matches, players, intent)
    answer = fallback
    used_ai = False

    if settings.assistant_ready:
        context = _context_block(matches, players)
        generated = await asyncio.to_thread(_request_completion, message, clean_history, context)
        if generated:
            answer = generated
            used_ai = True

    return ok(
        {
            "answer": answer,
            "results": _results(matches, players),
            "ai": used_ai,
            "filters": {
                "date_from": date_from,
                "date_to": date_to,
                "position": position,
            },
        }
    )
