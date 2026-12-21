"""Entry point: `flask --app wsgi run` for development, or point a WSGI server (waitress, gunicorn) at `wsgi:app`."""
from app import create_app

app = create_app()
