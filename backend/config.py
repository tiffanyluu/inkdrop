from functools import lru_cache

from pydantic import PostgresDsn, RedisDsn
from pydantic_settings import BaseSettings, SettingsConfigDict

APP_URL = "https://myinkdrop.com"


class Settings(BaseSettings):
    database_url: PostgresDsn
    redis_url: RedisDsn
    resend_api_key: str

    model_config = SettingsConfigDict(env_file=".env")


@lru_cache
def get_settings() -> Settings:
    return Settings()
