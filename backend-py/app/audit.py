from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any

from .context import client_ip, current_user_id
from .db import execute

logger = logging.getLogger("futgool.audit")


def log(
    action: str,
    entity_type: str | None = None,
    entity_id: int | None = None,
    details: dict[str, Any] | None = None,
    user_id: int | None = None,
) -> None:
    actor = user_id if user_id is not None else current_user_id.get()
    try:
        execute(
            """
            INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
            VALUES (:user_id, :action, :entity_type, :entity_id, :details, :ip, :created_at)
            """,
            {
                "user_id": actor,
                "action": action,
                "entity_type": entity_type,
                "entity_id": entity_id,
                "details": json.dumps(details, ensure_ascii=False) if details else None,
                "ip": (client_ip.get() or "")[:45] or None,
                "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            },
        )
    except Exception:  # la auditoría nunca debe romper la operación principal
        logger.exception("No se pudo registrar la auditoría")
