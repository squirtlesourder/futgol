from __future__ import annotations

import json
from contextlib import contextmanager
from datetime import date, datetime, time
from decimal import Decimal
from typing import Any, Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Connection, Engine

from .config import settings
from .errors import ApiError


def _connect_args() -> dict[str, Any]:
    # connect_timeout evita que /api/health (y cualquier consulta) quede
    # colgada si RDS no responde o el security group lo bloquea.
    args: dict[str, Any] = {"charset": "utf8mb4", "connect_timeout": 5}
    if settings.db_ssl_ca:
        args["ssl"] = {"ca": settings.db_ssl_ca}
    return args


engine: Engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    pool_size=5,
    max_overflow=10,
    future=True,
    connect_args=_connect_args(),
)


def serialize(value: Any) -> Any:
    """Convierte tipos de MySQL en JSON compatible con el contrato del frontend.

    Las fechas se emiten como 'YYYY-MM-DD HH:MM:SS' (no ISO) porque el
    frontend las interpreta como hora local de Chile.
    """
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(value, date):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, time):
        return value.strftime("%H:%M:%S")
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, bytes):
        return value.decode("utf-8", errors="replace")
    if isinstance(value, list):
        return [serialize(item) for item in value]
    if isinstance(value, tuple):
        return [serialize(item) for item in value]
    if isinstance(value, dict):
        return {key: serialize(item) for key, item in value.items()}
    return value


def _rows(result) -> list[dict[str, Any]]:
    return [serialize(dict(row._mapping)) for row in result]


def fetch_all(sql: str, params: dict[str, Any] | None = None, conn: Connection | None = None) -> list[dict[str, Any]]:
    if conn is not None:
        return _rows(conn.execute(text(sql), params or {}))
    with engine.connect() as connection:
        return _rows(connection.execute(text(sql), params or {}))


def fetch_one(sql: str, params: dict[str, Any] | None = None, conn: Connection | None = None) -> dict[str, Any] | None:
    if conn is not None:
        result = conn.execute(text(sql), params or {}).first()
        return serialize(dict(result._mapping)) if result else None
    with engine.connect() as connection:
        result = connection.execute(text(sql), params or {}).first()
        return serialize(dict(result._mapping)) if result else None


def fetch_scalar(sql: str, params: dict[str, Any] | None = None, conn: Connection | None = None) -> Any:
    if conn is not None:
        result = conn.execute(text(sql), params or {}).first()
        return serialize(result[0]) if result else None
    with engine.connect() as connection:
        result = connection.execute(text(sql), params or {}).first()
        return serialize(result[0]) if result else None


def execute(sql: str, params: dict[str, Any] | None = None, conn: Connection | None = None) -> tuple[int, int]:
    """Ejecuta una mutacion. Devuelve (lastrowid, rowcount)."""
    if conn is not None:
        result = conn.execute(text(sql), params or {})
        return int(result.lastrowid or 0), int(result.rowcount or 0)
    with engine.begin() as connection:
        result = connection.execute(text(sql), params or {})
        return int(result.lastrowid or 0), int(result.rowcount or 0)


@contextmanager
def transaction() -> Iterator[Connection]:
    with engine.begin() as connection:
        yield connection


def ping() -> bool:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


def parse_json(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, (dict, list)):
        return value
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return None
    return value


def require_row(row: dict[str, Any] | None, code: str, message: str) -> dict[str, Any]:
    if not row:
        raise ApiError(404, code, message)
    return row
