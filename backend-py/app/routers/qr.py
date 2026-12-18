from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from ..deps import get_current_user
from ..errors import ApiError, ok
from ..services import match_service, qr_service
from .common import as_bool, as_int, read_json

router = APIRouter(tags=["qr"])


@router.post("/matches/{match_id}/qr")
async def generate_qr(
    match_id: int,
    request: Request,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    data = await read_json(request)
    team_id = as_int(data.get("team_id"))
    if team_id is None:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "Selecciona un equipo para generar el QR.",
            {"team_id": "Equipo requerido."},
        )
    result = qr_service.generate(match_id, team_id, user, as_bool(data.get("force")))
    return ok(result)


@router.get("/matches/{match_id}/qr")
def list_qr(match_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    match = match_service.find(match_id)
    if not match_service.can_manage(match, user):
        raise ApiError(403, "FORBIDDEN", "Solo el organizador, árbitro o administrador pueden ver los QR del partido.")
    return ok({"items": qr_service.metadata(match_id)})


@router.post("/qr/validate")
async def validate_qr(request: Request, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    data = await read_json(request)
    token = str(data.get("token") or "").strip()
    return ok(qr_service.validate(token, user))


@router.post("/qr/{qr_id}/revoke")
def revoke_qr(qr_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return ok(qr_service.revoke(qr_id, user))
