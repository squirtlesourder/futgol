from __future__ import annotations

from functools import lru_cache
from urllib.parse import quote_plus

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuracion leida desde variables de entorno con prefijo FUTGOOL_."""

    model_config = SettingsConfigDict(
        env_prefix="FUTGOOL_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    env: str = "local"

    db_host: str = "127.0.0.1"
    db_port: int = 3306
    db_name: str = "futgool"
    db_user: str = "root"
    db_password: str = ""
    db_ssl_ca: str = ""

    jwt_secret: str = "cambia-este-secreto-en-produccion"
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "futgool-api"
    access_token_minutes: int = 30
    refresh_token_days: int = 7

    password_cost: int = 12
    qr_ttl_minutes: int = 720

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # --- Asistente conversacional ---------------------------------------
    # Las claves viven solo en el servidor. El navegador nunca las recibe.
    assistant_enabled: bool = True
    assistant_provider: str = "deepseek"
    assistant_model: str = "deepseek-chat"
    assistant_base_url: str = ""
    assistant_timeout_seconds: int = 25
    assistant_api_key: str = ""
    openai_api_key: str = ""
    deepseek_api_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def assistant_key(self) -> str:
        if self.assistant_api_key:
            return self.assistant_api_key
        return self.openai_api_key if self.assistant_provider == "openai" else self.deepseek_api_key

    @property
    def assistant_endpoint(self) -> str:
        if self.assistant_base_url:
            base = self.assistant_base_url.rstrip("/")
        elif self.assistant_provider == "openai":
            base = "https://api.openai.com/v1"
        else:
            base = "https://api.deepseek.com/v1"
        return f"{base}/chat/completions"

    @property
    def assistant_ready(self) -> bool:
        return bool(self.assistant_enabled and self.assistant_key)

    @property
    def database_url(self) -> str:
        password = quote_plus(self.db_password or "")
        return (
            f"mysql+pymysql://{quote_plus(self.db_user)}:{password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}?charset=utf8mb4"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
