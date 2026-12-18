from __future__ import annotations

from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError


class ApiError(Exception):
    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        fields: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields or {}


def error_payload(status: int, code: str, message: str, fields: dict[str, str] | None = None) -> dict[str, Any]:
    error: dict[str, Any] = {"code": code, "message": message}
    if fields:
        error["fields"] = fields
    return {"success": False, "error": error}


def ok(data: Any = None, status: int = 200) -> dict[str, Any]:
    return {"success": True, "data": data}


async def api_error_handler(_: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status,
        content=error_payload(exc.status, exc.code, exc.message, exc.fields),
    )


async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    for item in exc.errors():
        location = [part for part in item.get("loc", []) if part not in {"body", "query", "path"}]
        field = ".".join(str(part) for part in location) or "request"
        fields[field] = "Revisa el formato del valor enviado."
    return JSONResponse(
        status_code=422,
        content=error_payload(422, "VALIDATION_ERROR", "Revisa los campos marcados.", fields),
    )


async def integrity_error_handler(_: Request, exc: IntegrityError) -> JSONResponse:
    message = str(exc.orig or exc)
    if "Duplicate entry" in message:
        return JSONResponse(
            status_code=409,
            content=error_payload(409, "CONFLICT", "Ese registro ya existe o entra en conflicto con otro."),
        )
    if "foreign key" in message.lower():
        return JSONResponse(
            status_code=409,
            content=error_payload(409, "RELATION_CONFLICT", "La operación choca con datos relacionados."),
        )
    return JSONResponse(
        status_code=422,
        content=error_payload(422, "DATABASE_CONSTRAINT", "La base de datos rechazó la operación."),
    )


async def database_error_handler(_: Request, exc: OperationalError) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content=error_payload(
            503,
            "DATABASE_UNAVAILABLE",
            "No pudimos conectar con la base de datos. Verifica el endpoint de Amazon RDS y los permisos de red.",
        ),
    )
