"""The organizer's durable local workspace, compatible with existing saved files."""
from __future__ import annotations

import json
import sqlite3
import threading
from pathlib import Path
from .originals import DiskOriginals


def default_preferences():
    return {"sections": ["attention", "work"], "title": "A place for what’s on your mind.", "theme": "light", "width": "wide", "density": "comfortable", "sidebar": "shown"}


def empty_workspace():
    return {"version": 1, "sources": [], "items": [], "links": [], "threads": [], "batches": [], "preferences": default_preferences(), "revision": 0}


class Store:
    cloud = False

    def __init__(self, directory, *, read_only=False):
        self.directory = Path(directory)
        self.originals = DiskOriginals(self.directory)
        self._lock = threading.RLock()
        database = self.directory / "workspace.sqlite"
        if read_only:
            self.db = sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True,
                                      check_same_thread=False, isolation_level=None)
            return
        for name in ("audio", "images", "originals"):
            (self.directory / name).mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(database, check_same_thread=False, isolation_level=None)
        self.db.executescript(
            "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL);")
        self.db.execute("INSERT OR IGNORE INTO workspace VALUES(1,?)",
                        (json.dumps(empty_workspace(), ensure_ascii=False),))

    def read(self):
        with self._lock:
            state = json.loads(self.db.execute(
                "SELECT content FROM workspace WHERE id=1").fetchone()[0])
            state["preferences"] = {**default_preferences(), **state.get("preferences", {})}
            return state

    def update(self, change):
        with self._lock:
            self.db.execute("BEGIN IMMEDIATE")
            try:
                state = self.read()
                result = change(state)
                state["revision"] = state.get("revision", 0) + 1
                self.db.execute("UPDATE workspace SET content=? WHERE id=1",
                                (json.dumps(state, ensure_ascii=False, separators=(",", ":")),))
                self.db.execute("COMMIT")
                return result
            except BaseException:
                self.db.execute("ROLLBACK")
                raise

    def close(self):
        with self._lock:
            self.db.close()
