"""PRIMI ARCADE API (Flask). Build the app with create_app()."""
from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from .config import config_for
from .errors import register_error_handlers
from .extensions import db, limiter, migrate


def create_app(env: str | None = None, overrides: dict | None = None) -> Flask:
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(config_for(env))
    if overrides:
        app.config.update(overrides)

    if app.config["TRUST_PROXY"]:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)  # type: ignore[method-assign]

    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)
    # Tokens travel in the Authorization header, never in cookies, so there is
    # no CSRF surface and credentials stay off.
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}}, supports_credentials=False)

    from . import models  # noqa: F401  (registers tables for migrations)
    from .api import api_bp
    from .cli import register_cli

    app.register_blueprint(api_bp)
    register_error_handlers(app)
    register_cli(app)
    return app
