from __future__ import annotations

from typing import Any

# Cada rol tiene una identidad visual y un conjunto de capacidades distinto.
# El backend las expone en /auth/me y /roles para que la UI no invente permisos.
ROLE_PROFILES: dict[str, dict[str, Any]] = {
    "player": {
        "label": "Jugador",
        "tone": "lime",
        "color": "#B8FF3D",
        "icon": "ball",
        "tagline": "Compite, evalúa y construye tu historial deportivo.",
        "headline": "Panel del jugador",
        "description": "Inscríbete en partidos, revisa tu rendimiento y participa en clanes y torneos.",
        "capabilities": {
            "join_matches": True,
            "rate_players": True,
            "create_matches": True,
            "create_clans": True,
            "join_clans": True,
            "view_stats": True,
            "manage_own_profile": True,
            "referee_matches": False,
            "validate_events": False,
            "validate_qr": False,
            "manage_tournaments": True,
            "admin_users": False,
            "view_audit": False,
        },
    },
    "referee": {
        "label": "Árbitro",
        "tone": "blue",
        "color": "#3D9BFF",
        "icon": "whistle",
        "tagline": "Controla el partido y valida la planilla oficial.",
        "headline": "Cabina arbitral",
        "description": "Administra tus partidos asignados, valida eventos y confirma asistencia por QR.",
        "capabilities": {
            "join_matches": True,
            "rate_players": True,
            "create_matches": True,
            "create_clans": True,
            "join_clans": True,
            "view_stats": True,
            "manage_own_profile": True,
            "referee_matches": True,
            "validate_events": True,
            "validate_qr": True,
            "manage_tournaments": True,
            "admin_users": False,
            "view_audit": False,
        },
    },
    "admin": {
        "label": "Administrador",
        "tone": "violet",
        "color": "#A77BFF",
        "icon": "settings",
        "tagline": "Gobierna la plataforma, los roles y la auditoría.",
        "headline": "Centro de administración",
        "description": "Gestiona usuarios, supervisa la operación completa y audita cada acción sensible.",
        "capabilities": {
            "join_matches": True,
            "rate_players": True,
            "create_matches": True,
            "create_clans": True,
            "join_clans": True,
            "view_stats": True,
            "manage_own_profile": True,
            "referee_matches": True,
            "validate_events": True,
            "validate_qr": True,
            "manage_tournaments": True,
            "admin_users": True,
            "view_audit": True,
        },
    },
}


def role_profile(role: str) -> dict[str, Any]:
    return ROLE_PROFILES.get(role, ROLE_PROFILES["player"])


def capabilities(role: str) -> dict[str, bool]:
    return dict(role_profile(role)["capabilities"])


def has_capability(role: str, capability: str) -> bool:
    return bool(capabilities(role).get(capability))
