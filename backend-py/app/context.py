from __future__ import annotations

from contextvars import ContextVar

current_user_id: ContextVar[int | None] = ContextVar("futgool_user_id", default=None)
current_user_role: ContextVar[str | None] = ContextVar("futgool_user_role", default=None)
client_ip: ContextVar[str | None] = ContextVar("futgool_client_ip", default=None)
client_user_agent: ContextVar[str | None] = ContextVar("futgool_user_agent", default=None)
