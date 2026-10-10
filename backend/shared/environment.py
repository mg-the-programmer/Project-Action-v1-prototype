"""Repository paths and environment loading shared by server and CLI entry points."""
from pathlib import Path
import os
from urllib.parse import urlparse
from urllib.request import url2pathname

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = REPOSITORY_ROOT / "backend"


def resolve_source_path(source_file: str | Path) -> Path:
    """Resolve source files, retaining references to the former dataset folder."""
    if isinstance(source_file, str) and source_file.lower().startswith("file:"):
        uri = urlparse(source_file)
        source_file = url2pathname(("//" + uri.netloc if uri.netloc and uri.netloc != "localhost" else "") + uri.path)
    path = (REPOSITORY_ROOT / source_file).resolve()
    try:
        dataset_path = path.relative_to(REPOSITORY_ROOT / "datasets")
    except ValueError:
        return path
    return (BACKEND_ROOT / "datasets" / dataset_path).resolve()


def load_environment_file(path: Path) -> None:
    """Load unset variables from the project's simple .env file."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", maxsplit=1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
