"""Keep request logs useful without copying private search text or source names."""
from __future__ import annotations

import logging
import re
from urllib.parse import urlsplit


class LocalAccessFilter(logging.Filter):
    def filter(self, record):
        # Uvicorn's supported HTTP protocols all use this five-field record.
        if not isinstance(record.args, tuple) or len(record.args) != 5:
            return False
        address, method, target, version, status = record.args
        path = urlsplit(str(target)).path
        if path.startswith("/api/legacy/"):
            path = path[len("/api/legacy"):]
            prefix = "/api/legacy"
        elif path.startswith("/api/"):
            from .http import _route_shape
            record.args = (address, method, _route_shape(path[len("/api/"):]), version, status)
            return True
        else:
            prefix = ""
        if re.fullmatch(r"/entries/[^/]+/(?:audio|context)", path):
            path = "/entries/:id/" + path.rsplit("/", 1)[1]
        elif re.fullmatch(r"/journal-actions/[^/]+/review", path):
            path = "/journal-actions/:id/review"
        elif re.fullmatch(r"/trigger-words/[^/]+", path):
            path = "/trigger-words/:word"
        elif path not in {"/entries", "/search", "/ingest", "/retrieval-logs", "/trigger-words", "/journals", "/journals/context", "/journal-actions", "/journal-actions/extract", "/docs", "/openapi.json", "/redoc", "/health"}:
            path = "/unknown"
        record.args = (address, method, prefix + path, version, status)
        return True


def install_access_filter():
    logger = logging.getLogger("uvicorn.access")
    if not any(isinstance(item, LocalAccessFilter) for item in logger.filters):
        logger.addFilter(LocalAccessFilter())
