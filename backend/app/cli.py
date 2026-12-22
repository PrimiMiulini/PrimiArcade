"""`flask --app wsgi seed` puts the game catalogue in the database (safe to run again)."""
import click
from flask import Flask

from .extensions import db
from .models import Game

GAMES = [
    {"slug": "woodcutter", "name": "Woodcutter", "is_active": True},
    {"slug": "tower-up", "name": "Tower Up", "is_active": True},
]


def seed_games() -> None:
    for spec in GAMES:
        game = db.session.execute(db.select(Game).filter_by(slug=spec["slug"])).scalar_one_or_none()
        if game is None:
            db.session.add(Game(**spec))
        else:
            game.name, game.is_active = spec["name"], spec["is_active"]
    db.session.commit()


def register_cli(app: Flask) -> None:
    @app.cli.command("seed")
    def seed() -> None:
        """Insert or update the game catalogue."""
        seed_games()
        click.echo("Games seeded.")
