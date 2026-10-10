"""Uvicorn entry point. Feature code belongs in app/features, not here."""
from .application import create_app

app = create_app()
