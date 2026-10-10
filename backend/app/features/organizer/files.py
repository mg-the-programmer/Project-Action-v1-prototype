"""Preserved original responses, including verified audio range semantics."""
import re
from pathlib import Path
from fastapi.responses import Response
from .service import InputError

def original_file(application, folder, name, *, mime=None, request=None):
    if not isinstance(name, str) or not name or '/' in name or '\\' in name or Path(name).name != name:
        raise InputError('Invalid original file reference.', 404)
    path = application.store.directory/folder/name
    if not path.is_file():
        raise InputError('The original file is unavailable on this computer.', 404)
    size = path.stat().st_size
    headers = {'Cache-Control': 'private, no-store', 'Content-Type': mime or (
        'application/json' if name.endswith('.json') else 'text/plain; charset=utf-8')}
    if folder != 'audio':
        return Response(path.read_bytes(), headers=headers)
    headers.update({'Accept-Ranges': 'bytes', 'Content-Length': str(size)})
    value = request.headers.get('range') if request else None
    if value:
        parts = re.fullmatch(r'bytes=(\d*)-(\d*)', value)
        start, end = 0, size-1
        if parts:
            if parts[1]:
                start = int(parts[1])
                if parts[2]:
                    end = min(int(parts[2]), end)
            elif parts[2]:
                start = max(0, size-int(parts[2]))
        if not parts or not (parts[1] or parts[2]) or start > end or start >= size or start > 2**53-1 or end > 2**53-1 or not parts[1] and int(parts[2]) == 0:
            return Response(status_code=416, headers={**headers, 'Content-Length': '0', 'Content-Range': f'bytes */{size}'})
        with path.open('rb') as recording:
            recording.seek(start)
            data = recording.read(end-start+1)
        return Response(data, status_code=206, headers={**headers, 'Content-Length': str(len(data)), 'Content-Range': f'bytes {start}-{end}/{size}'})
    return Response(path.read_bytes(), headers=headers)
