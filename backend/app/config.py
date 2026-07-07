from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    # SQLite lives next to the backend package so a fresh clone works with zero config
    database_url: str = f"sqlite:///{BASE_DIR / 'linkup.db'}"

    # Origin of the Next.js app, used for CORS and for building invite links
    frontend_url: str = "http://localhost:3000"

    # Stream Video credentials (media layer). Meetings themselves live in SQLite;
    # Stream only carries the WebRTC traffic, authorized by tokens we mint here.
    stream_api_key: str = ""
    stream_api_secret: str = ""

    # Stream tokens are short-lived; clients re-request when they expire
    stream_token_ttl_seconds: int = 3600


settings = Settings()
