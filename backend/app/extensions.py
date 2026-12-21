from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()
migrate = Migrate()
# No default limits: each endpoint that needs one declares it.
limiter = Limiter(key_func=get_remote_address, default_limits=[])
