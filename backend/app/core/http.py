"""HTTP guards and privacy-safe logging shared by Organizer route modules."""
from __future__ import annotations
import logging
import time
import re
from uuid import UUID, uuid4
from fastapi import HTTPException, Request
from fastapi.routing import APIRoute
from fastapi.responses import JSONResponse
from .errors import InputError
from .config import DEFAULT_ORIGINS
from .logging import diagnostic, failure_details, request_id

def _route_shape(path):
    singles = {'workspace', 'threads', 'notion', 'upload', 'todos', 'todos/plan', 'capture/sources', 'sources/search', 'journals/retranscribe', 'items', 'topics', 'context', 'ask',
               'baseline', 'links', 'preferences', 'export', 'backup', 'restore', 'import-existing', 'notion/sync', 'notion/open', 'recall',
               'cloud-backup', 'cloud-backup/snapshots', 'cloud-backup/restore'}
    if path in singles:
        return '/api/'+path
    if re.fullmatch(r'sources/[\w-]+/notes(?:/[\w-]+)?', path, re.ASCII):
        return '/api/sources/:id/notes' + ('/:id' if len(path.split('/')) == 4 else '')
    for pattern, replacement in [(r'sources/[\w-]+(?:/(?:retry|audio|original|transcript|today-plan|reflection-sketch))?', None), (r'threads/[\w-]+/(?:finish|reopen)', None), (r'moments/[\w-]+/recreate', None), (r'recreations/[\w-]+/image', None), (r'(?:topics|items|links|todos)/[\w-]+', None)]:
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
            try:
                identifier = str(UUID(request.headers.get('x-request-id', '')))
            except ValueError:
                identifier = str(uuid4())
            token = request_id.set(identifier)
            polling = request.method == "GET" and path in ["workspace", "notion", "baseline", "cloud-backup"]
            metadata = {}
            async def execute():
                if request.url.hostname not in ["localhost", "127.0.0.1", "::1"]:
                    return json_response({"detail": "Local access only."}, 403)
                settings = getattr(request.app.state, "settings", None)
                allowed_origins = settings.allowed_origins if settings else DEFAULT_ORIGINS
                own = f"{request.url.scheme}://{request.url.netloc}"
                origin = request.headers.get("origin")
                if origin and origin not in [own, *allowed_origins]:
                    return json_response({"detail": "Open the application from its local address."}, 403)
                length = request.headers.get("content-length")
                limit = settings.max_request_bytes if settings else 450 * 1024 * 1024
                if length and int(length) > limit:
                    return json_response({"detail": "The submitted data exceeds the local request limit."}, 413)
                return await handler(request)
            try:
                if not polling:
                    diagnostic('request.started', method=request.method, route=_route_shape(path))
                try:
                    response = await execute()
                except InputError as error:
                    metadata = {'errorType': type(error).__name__, 'reason': 'validation'}
                    response = json_response({"detail": error.message}, error.status)
                except HTTPException as error:
                    metadata = {'errorType': type(error).__name__, 'reason': 'http_error'}
                    response = json_response({"detail": "Could not read the submitted data."}, error.status_code)
                except (ValueError, UnicodeDecodeError) as error:
                    metadata = {'errorType': type(error).__name__, 'reason': 'invalid_input'}
                    response = json_response({"detail": "Could not read the submitted data."}, 400)
                except Exception as error:
                    metadata = failure_details(error)
                    # Stack locations identify broken code without copying exception
                    # messages, local variables, source text or absolute paths.
                    frames, trace = [], error.__traceback__
                    while trace:
                        frames.append({'file': trace.tb_frame.f_code.co_filename.replace('\\', '/').rsplit('/', 1)[-1], 'line': trace.tb_lineno, 'function': trace.tb_frame.f_code.co_name})
                        trace = trace.tb_next
                    metadata['stack'] = frames[-5:]
                    response = json_response({"detail": "Could not save this change. Your existing workspace is preserved."}, 500)
                response.headers['X-Request-ID'] = identifier
                if not polling or response.status_code >= 400:
                    level = logging.ERROR if response.status_code >= 500 else logging.WARNING if response.status_code >= 400 else logging.INFO
                    diagnostic('request.failed' if response.status_code >= 400 else 'request.completed', level=level, method=request.method, route=_route_shape(path), status=response.status_code, durationMs=round((time.monotonic()-started)*1000), **metadata)
                return response
            finally:
                request_id.reset(token)
        return guarded
