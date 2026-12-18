from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError, OperationalError

from . import __version__
from .config import settings
from .db import ping
from .errors import (
    ApiError,
    api_error_handler,
    database_error_handler,
    integrity_error_handler,
    ok,
)
from .routers import admin, assistant, auth, clans, dashboard, matches, players, qr, ratings, tournaments

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("futgool")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if ping():
        logger.info("Conexión a la base de datos verificada (%s:%s/%s)", settings.db_host, settings.db_port, settings.db_name)
    else:
        logger.error("No se pudo conectar a la base de datos al iniciar la API.")
    yield


app = FastAPI(
    title="Futgool Player App API",
    description="API Python para la plataforma Futgool (CHIEKURO). FastAPI + Amazon RDS + JWT.",
    version=__version__,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(ApiError, api_error_handler)
app.add_exception_handler(IntegrityError, integrity_error_handler)
app.add_exception_handler(OperationalError, database_error_handler)

for module in (auth, dashboard, players, matches, ratings, qr, tournaments, clans, assistant, admin):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health", tags=["system"])
def health() -> dict:
    from fastapi.responses import JSONResponse

    database = ping()
    payload = ok(
        {
            "status": "ok" if database else "degraded",
            "version": __version__,
            "environment": settings.env,
            "database": "up" if database else "down",
        }
    )
    return JSONResponse(status_code=200 if database else 503, content=payload)


@app.get("/health", include_in_schema=False)
def health_root() -> dict:
    return {"status": "ok", "service": "futgool-api", "version": __version__}
