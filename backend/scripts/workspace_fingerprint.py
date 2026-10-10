"""Read-only migration check: fingerprint records and every owned original file."""
from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
from pathlib import Path


def fingerprint(directory: Path) -> dict:
    database = directory / "workspace.sqlite"
    with sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True) as connection:
        state = json.loads(connection.execute(
            "SELECT content FROM workspace WHERE id=1").fetchone()[0])
    canonical = json.dumps(state, sort_keys=True, ensure_ascii=False,
                           separators=(",", ":")).encode()
    files = {}
    for folder in ("audio", "originals", "images"):
        for path in sorted((directory / folder).rglob("*")):
            if path.is_file():
                with path.open("rb") as original:
                    digest = hashlib.file_digest(original, "sha256").hexdigest()
                files[path.relative_to(directory).as_posix()] = {
                    "bytes": path.stat().st_size,
                    "sha256": digest,
                }
    return {
        "stateSha256": hashlib.sha256(canonical).hexdigest(),
        "counts": {key: len(value) for key, value in state.items() if isinstance(value, list)},
        "files": files,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=Path(".local/organizer"))
    parser.add_argument("--save", type=Path)
    parser.add_argument("--compare", type=Path)
    args = parser.parse_args()
    result = fingerprint(args.directory)
    if args.save:
        args.save.write_text(json.dumps(result, indent=2), encoding="utf-8")
    if args.compare:
        previous = json.loads(args.compare.read_text(encoding="utf-8"))
        if previous != result:
            raise SystemExit("Workspace parity failed: saved records or original files changed.")
    print(json.dumps({"counts": result["counts"], "originalFiles": len(
        result["files"]), "parity": "passed" if args.compare else "baseline saved"}))


if __name__ == "__main__":
    main()
