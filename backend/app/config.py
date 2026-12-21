"""Configuration read from environment variables (and .env in development).

Nothing secret has a default here: SECRET_KEY and DATABASE_URL must come from
the environment in production.
"""
import os
import secrets


def _bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(int(default))).strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


def _engine_options() -> dict:
    """Connection pool settings, plus TLS when the database needs it.

    TiDB Cloud (and most hosted MySQL) only accepts encrypted connections.
    DB_SSL=1 turns on TLS with full certificate and hostname checks, using
    DB_SSL_CA if set or else the certifi CA bundle (which trusts TiDB Cloud's
    public certificate). It switches on by itself for *.tidbcloud.com hosts.
    """
    # Hosted databases drop idle connections (TiDB Cloud Starter after ~5 min),
    # so recycle before that and ping before reuse.
    options: dict = {"pool_pre_ping": True, "pool_recycle": 240}
    url = os.environ.get("DATABASE_URL", "")
    if _bool("DB_SSL") or ".tidbcloud.com" in url:
        ca = os.environ.get("DB_SSL_CA", "").strip()
        if not ca:
            import certifi

            ca = certifi.where()
        options["connect_args"] = {"ssl_ca": ca, "ssl_verify_cert": True, "ssl_verify_identity": True}
    return options


class Config:
    APP_ENV = "development"
    SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", "mysql+pymysql://primi@localhost:3306/primi_arcade_db?charset=utf8mb4"
    )
    SQLALCHEMY_ENGINE_OPTIONS = _engine_options()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    CORS_ORIGINS = _list("CORS_ORIGINS", "http://localhost:5173,http://localhost:4173")
    RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True
    TRUST_PROXY = _bool("TRUST_PROXY")
    TOKEN_TTL_DAYS = int(os.environ.get("TOKEN_TTL_DAYS", "30"))
    # Requests bigger than this are rejected before any view runs.
    MAX_CONTENT_LENGTH = 64 * 1024
    JSON_SORT_KEYS = False


class ProductionConfig(Config):
    APP_ENV = "production"


class TestingConfig(Config):
    APP_ENV = "testing"
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.environ.get("TEST_DATABASE_URL", "sqlite://")
    SQLALCHEMY_ENGINE_OPTIONS: dict = {}
    RATELIMIT_STORAGE_URI = "memory://"


def config_for(env: str | None):
    env = (env or os.environ.get("APP_ENV") or "development").lower()
    if env == "production":
        if not os.environ.get("SECRET_KEY"):
            raise RuntimeError("SECRET_KEY must be set when APP_ENV=production")
        if not os.environ.get("DATABASE_URL"):
            raise RuntimeError("DATABASE_URL must be set when APP_ENV=production")
        return ProductionConfig
    if env == "testing":
        return TestingConfig
    return Config
