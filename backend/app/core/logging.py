"""Keep request logs useful without copying private search text or source names."""
from __future__ import annotations

import logging
import re
import json
from contextvars import ContextVar
from datetime import datetime, timezone
from urllib.parse import urlsplit

request_id = ContextVar('diagnostic_request_id', default=None)


def diagnostic(event, *, level=None, **details):
    """Callers supply metadata only: never bodies, exception messages or secrets."""
    record = {'time': datetime.now(timezone.utc).isoformat(), 'event': event, **details}
    if request_id.get():
        record['requestId'] = request_id.get()
    if level is None:
        level = logging.ERROR if event.endswith('.failed') else logging.WARNING if event.endswith(('.fallback', '.retry')) else logging.INFO
    logging.getLogger('uvicorn.error').log(level, json.dumps(record))


def failure_details(error):
    import httpx
    details = {'errorType': type(error).__name__, 'reason': 'invalid_response' if isinstance(error, (ValueError, KeyError, TypeError)) else 'unknown'}
    if isinstance(error, (TimeoutError, httpx.TimeoutException)):
        details['reason'] = 'timeout'
    elif isinstance(error, httpx.RequestError):
        details['reason'] = 'connection'
    elif isinstance(error, httpx.HTTPStatusError):
        response = error.response
        status = response.status_code
        details.update(httpStatus=status, reason={401: 'authentication', 403: 'authentication', 404: 'configuration', 429: 'quota'}.get(status, 'provider_error'))
        identifier = response.headers.get('x-request-id', '')
        if re.fullmatch(r'[A-Za-z0-9_-]{1,100}', identifier):
            details['providerRequestId'] = identifier
        try:
            payload = response.json().get('error', {})
            code, parameter, message = payload.get('code'), payload.get('param'), str(payload.get('message', '')).lower()
            # Classify free-form provider messages without recording their contents.
            if 'maximum input length' in message or 'maximum context length' in message:
                details['reason'] = 'input_too_long'
            elif 'tokens' in message and ('300000' in message or '300,000' in message):
                details['reason'] = 'batch_too_large'
            elif code in ('model_not_found', 'invalid_model', 'unsupported_model') or parameter == 'model':
                details['reason'] = 'model'
            elif parameter == 'dimensions':
                details['reason'] = 'dimensions'
            elif code in ('insufficient_quota', 'quota_exceeded', 'rate_limit_exceeded'):
                details['reason'] = 'quota'
            if code in ('invalid_request_error', 'model_not_found', 'invalid_model', 'unsupported_model', 'insufficient_quota', 'quota_exceeded', 'rate_limit_exceeded'):
                details['providerCode'] = code
            if parameter in ('input', 'model', 'dimensions', 'response_format'):
                details['providerParameter'] = parameter
        except (ValueError, TypeError, AttributeError):
            pass
    return details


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
            shape = _route_shape(path[len("/api/"):])
            if method == 'GET' and shape in ('/api/workspace', '/api/notion', '/api/baseline') and int(status) < 400:
                return False
            record.args = (address, method, shape, version, status)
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
