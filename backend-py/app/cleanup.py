"""Limpieza periódica de tablas operativas.

Se ejecuta desde futgool-cleanup.timer (systemd) una vez al día.
Borra solo registros antiguos que ya no tienen valor operativo:

- login_attempts: la ventana antifuerza bruta es de 15 minutos.
- refresh_tokens: rotan y expiran; se conservan 7 días por si hay que auditar.
- audit_logs: se conservan 180 días de trazabilidad.
- qr_codes: los usados/revocados se conservan 90 días. Las validaciones
  asociadas quedan con qr_id NULL (ON DELETE SET NULL), no se pierden.
- qr_validations: historial de escaneos, 180 días.
"""

from __future__ import annotations

import logging

from .db import execute, transaction

logger = logging.getLogger("futgool.cleanup")

STATEMENTS: tuple[tuple[str, str], ...] = (
    (
        "login_attempts",
        "DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 30 DAY",
    ),
    (
        "refresh_tokens",
        """
        DELETE FROM refresh_tokens
        WHERE expires_at < NOW() - INTERVAL 7 DAY
           OR (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL 7 DAY)
        """,
    ),
    (
        "audit_logs",
        "DELETE FROM audit_logs WHERE created_at < NOW() - INTERVAL 180 DAY",
    ),
    (
        "qr_validations",
        "DELETE FROM qr_validations WHERE created_at < NOW() - INTERVAL 180 DAY",
    ),
    (
        "qr_codes",
        """
        DELETE FROM qr_codes
        WHERE (used_at IS NOT NULL AND used_at < NOW() - INTERVAL 90 DAY)
           OR (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL 90 DAY)
           OR (used_at IS NULL AND revoked_at IS NULL AND expires_at < NOW() - INTERVAL 90 DAY)
        """,
    ),
)


def run() -> dict[str, int]:
    deleted: dict[str, int] = {}
    with transaction() as conn:
        for table, sql in STATEMENTS:
            _, rowcount = execute(sql, {}, conn)
            deleted[table] = rowcount
    return deleted


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    deleted = run()
    logger.info("Limpieza completada: %s", ", ".join(f"{table}={rows}" for table, rows in deleted.items()))


if __name__ == "__main__":
    main()
