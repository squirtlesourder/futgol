from __future__ import annotations

import re
from datetime import datetime
from typing import Any

from .errors import ApiError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _as_int(value: Any) -> int | None:
    if isinstance(value, bool):
        return 1 if value else 0
    if isinstance(value, int):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, str) and re.fullmatch(r"[+-]?\d+", value.strip()):
        return int(value.strip())
    return None


def _as_float(value: Any) -> float | None:
    if isinstance(value, bool):
        return 1.0 if value else 0.0
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value.strip())
        except ValueError:
            return None
    return None


def validate(data: dict[str, Any], rules: dict[str, str]) -> dict[str, Any]:
    """Port fiel del validador PHP: mismos mensajes y mismas conversiones."""
    errors: dict[str, str] = {}
    clean: dict[str, Any] = {}

    for field, rule_string in rules.items():
        rule_list = rule_string.split("|")
        raw = data.get(field)
        required = "required" in rule_list
        nullable = "nullable" in rule_list
        value = raw.strip() if isinstance(raw, str) else raw

        if value is None or value == "":
            if required:
                errors[field] = "Este campo es obligatorio."
            elif not nullable:
                clean[field] = None
            continue

        for rule in rule_list:
            name, _, arg = rule.partition(":")

            if name in {"required", "nullable"}:
                continue
            if name == "string":
                if not isinstance(value, str):
                    errors[field] = "Debe ser texto."
            elif name == "email":
                if not isinstance(value, str) or not EMAIL_RE.match(value):
                    errors[field] = "Ingresa un correo válido."
            elif name == "int":
                parsed = _as_int(value)
                if parsed is None:
                    errors[field] = "Debe ser un número entero."
                else:
                    value = parsed
            elif name == "numeric":
                parsed_float = _as_float(value)
                if parsed_float is None:
                    errors[field] = "Debe ser un número."
                else:
                    value = parsed_float
            elif name == "min":
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    if float(value) < float(arg):
                        errors[field] = f"El valor mínimo es {arg}."
                elif len(str(value)) < int(arg):
                    errors[field] = f"Debe tener al menos {arg} caracteres."
            elif name == "max":
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    if float(value) > float(arg):
                        errors[field] = f"El valor máximo es {arg}."
                elif len(str(value)) > int(arg):
                    errors[field] = f"Debe tener como máximo {arg} caracteres."
            elif name == "in":
                allowed = str(arg).split(",")
                if str(value) not in allowed:
                    errors[field] = "Opción no válida."
            elif name == "date":
                try:
                    parsed_date = datetime.strptime(str(value), "%Y-%m-%d")
                    if parsed_date.strftime("%Y-%m-%d") != str(value):
                        raise ValueError
                except ValueError:
                    errors[field] = "Usa una fecha válida (AAAA-MM-DD)."
            elif name == "datetime":
                text_value = str(value).replace("T", " ")
                parsed_dt = None
                for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"):
                    try:
                        parsed_dt = datetime.strptime(text_value, fmt)
                        break
                    except ValueError:
                        continue
                if parsed_dt is None:
                    errors[field] = "Usa una fecha y hora válidas."
                else:
                    value = parsed_dt.strftime("%Y-%m-%d %H:%M:%S")
            elif name == "password":
                if (
                    not isinstance(value, str)
                    or len(value) < 8
                    or not re.search(r"[A-Za-z]", value)
                    or not re.search(r"\d", value)
                ):
                    errors[field] = "La contraseña debe tener al menos 8 caracteres, una letra y un número."

        clean[field] = value

    if errors:
        raise ApiError(422, "VALIDATION_ERROR", "Revisa los campos marcados.", errors)
    return clean


def int_query(value: Any, default: int, minimum: int, maximum: int) -> int:
    if value is None or value == "":
        return default
    parsed = _as_int(value)
    if parsed is None:
        return default
    return max(minimum, min(maximum, parsed))


def is_hex_color(value: Any) -> bool:
    return isinstance(value, str) and bool(HEX_COLOR_RE.match(value))


def clamp_text(value: Any, limit: int) -> str | None:
    if value is None:
        return None
    return str(value).strip()[:limit] or None
