"""HTTP guards and privacy-safe logging shared by Organizer route modules."""
from __future__ import annotations
import json
import logging
import time
import re
from fastapi import HTTPException, Request
from fastapi.routing import APIRoute
from fastapi.responses import JSONResponse
from .errors import InputError
from .config import DEFAULT_ORIGINS

logger = logging.getLogger("uvicorn.error")

def _route_shape(path):
    singles = {'workspace', 'threads', 'notion', 'upload', 'sources/search', 'items', 'topics', 'context', 'ask',
               'baseline', 'links', 'preferences', 'export', 'backup', 'restore', 'import-existing', 'notion/sync', 'notion/open'}
    if path in singles:
        return '/api/'+path
    for pattern, replacement in [(r'sources/[\w-]+(?:/(?:retry|audio|original|transcript))?', None), (r'threads/[\w-]+/(?:finish|reopen)', None), (r'moments/[\w-]+/recreate', None), (r'recreations/[\w-]+/image', None), (r'(?:topics|items|links)/[\w-]+', None)]:
        if re.fullmatch(pattern, path, re.ASCII):
            parts = path.split('/')
            parts[1] = ':id'
            return '/api/'+'/'.join(parts)
    return '/api/unknown'



def json_response(value, status=200):
    return JSONResponse(value, status_code=status, headers={"Cache-Control": "no-store"})


async def object_body(request: Request):
    body = await request.json()
    if not isinstance(body, dict):
        raise InputError("Submit the change as an object.")
    return body


class OrganizerRoute(APIRoute):
    """Apply the same local access, safe failures and logging to every feature route."""
    def get_route_handler(self):
        handler = super().get_route_handler()
        async def guarded(request: Request):
            started = time.monotonic()
            path = request.url.path.removeprefix("/api/")
            if request.url.hostname not in ["localhost", "127.0.0.1", "::1"]:
                return json_response({"detail": "Local access only."}, 403)
            settings = getattr(request.app.state, "settings", None)
            allowed_origins = settings.allowed_origins if settings else DEFAULT_ORIGINS
            own = f"{request.url.scheme}://{request.url.netloc}"
            origin = request.headers.get("origin")
            if origin and origin not in [own, *allowed_origins]:
                return json_response({"detail": "Open the application from its local address."}, 403)
            try:
                length = request.headers.get("content-length")
                limit = settings.max_request_bytes if settings else 450 * 1024 * 1024
                if length and int(length) > limit:
                    return json_response({"detail": "The submitted data exceeds the local request limit."}, 413)
                response = await handler(request)
            except InputError as error:
                response = json_response({"detail": error.message}, error.status)
            except HTTPException as error:
                response = json_response({"detail": "Could not read the submitted data."}, error.status_code)
            except (ValueError, UnicodeDecodeError):
                response = json_response({"detail": "Could not read the submitted data."}, 400)
            except Exception:
                response = json_response({"detail": "Could not save this change. Your existing workspace is preserved."}, 500)
            polling = request.method == "GET" and path in ["workspace", "notion", "baseline"]
            if not polling or response.status_code >= 400:
                logger.info(json.dumps({"event": "request.failed" if response.status_code >= 400 else "request.completed", "method": request.method, "route": _route_shape(path), "status": response.status_code, "durationMs": round((time.monotonic()-started)*1000)}))
            return response
        return guarded
