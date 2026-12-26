"""Server configuration and paths, independent of the launch directory."""
from __future__ import annotations
import os
from dataclasses import dataclass
from pathlib import Path
from backend.shared.environment import load_environment_file

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_ORIGINS = ("http://localhost:3000", "http://127.0.0.1:3000")

@dataclass(frozen=True)
class Settings:
    organizer_directory: Path = REPOSITORY_ROOT / ".local" / "organizer"
    allowed_origins: tuple[str, ...] = DEFAULT_ORIGINS
    max_request_bytes: int = 450 * 1024 * 1024


def get_settings() -> Settings:
    load_environment_file(REPOSITORY_ROOT / ".env")
    load_environment_file(REPOSITORY_ROOT / ".local" / "action-cloud-backup.env")
    directory = Path(os.environ.get("ORGANIZER_DIRECTORY") or REPOSITORY_ROOT / ".local" / "organizer").expanduser()
    if not directory.is_absolute():
        directory = REPOSITORY_ROOT / directory
    origins = tuple(value.strip().rstrip("/") for value in os.environ.get("ALLOWED_ORIGINS", ",".join(DEFAULT_ORIGINS)).split(",") if value.strip())
    return Settings(organizer_directory=directory.resolve(), allowed_origins=origins)
