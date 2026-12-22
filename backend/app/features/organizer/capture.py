"""Durable chat capture and journal annotations, independent of analysis providers."""
from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime
from urllib.parse import urlsplit
from uuid import uuid4

from backend.app.core.errors import InputError
from .knowledge import now


def metadata(patch):
    result = {}
    key = patch.get('captureKey')
    if key is not None:
        if not isinstance(key, str) or not key.strip() or len(key) > 300:
            raise InputError('Use a nonempty capture key of up to 300 characters.')
        result['captureKey'] = key.strip()
    provenance = patch.get('provenance')
    if provenance is not None:
        if not isinstance(provenance, dict) or set(provenance) - {'client', 'chat_id', 'chat_title', 'source_urls'}:
            raise InputError('Provide chat provenance as an object.')
        for field in ('client', 'chat_id', 'chat_title'):
            if field in provenance and (not isinstance(provenance[field], str) or len(provenance[field]) > 500):
                raise InputError('Chat provenance fields must be short text.')
        urls = provenance.get('source_urls', [])
        if not isinstance(urls, list) or len(urls) > 30 or any(not isinstance(url, str) or len(url) > 3000 or urlsplit(url).scheme not in ('http', 'https') or not urlsplit(url).hostname or urlsplit(url).username or urlsplit(url).password for url in urls):
            raise InputError('Provide up to thirty HTTP or HTTPS source links.')
        result['provenance'] = dict(provenance)
    if key is not None:
        result['captureDigest'] = hashlib.sha256(json.dumps(patch, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    return result


def previous_capture(records, capture):
    if 'captureKey' not in capture:
        return None
    prior = next((record for record in records if record.get('captureKey') == capture['captureKey']), None)
    if prior and prior.get('captureDigest') != capture['captureDigest']:
        raise InputError('This capture key already saved different content. Use a new key for a new thought.', 409)
    return prior


def text(value, label, limit=20000):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise InputError(f'{label} must contain text of up to {limit} characters.')
    return value.strip()


class Capture:
    def __init__(self, store):
        self.store = store

    def source(self, patch):
        title = text(patch.get('title'), 'Title', 300)
        text(patch.get('text'), 'Journal or note', 200000)
        content = patch['text']
        kind = patch.get('type')
        if kind not in ('note', 'journal'):
            raise InputError('Choose a note or journal.')
        recorded = patch.get('recordedAt')
        if recorded is not None:
            try:
                datetime.fromisoformat(recorded.replace('Z', '+00:00'))
            except (AttributeError, TypeError, ValueError):
                raise InputError('Use an ISO-8601 recording date.')
        capture = metadata(patch)
        source = dict(id=str(uuid4()), title=title, text=content, type=kind,
                      origin='historical', status='ready', createdAt=now(),
                      digest=hashlib.sha256(content.encode()).hexdigest(), segments=[],
                      sourceVersion=1, **capture)
        if recorded is not None:
            source['recordedAt'] = recorded
        source['originalFile'] = source['id'] + '.txt'
        path = self.store.directory / 'originals' / source['originalFile']
        created = False

        def save(state):
            nonlocal created
            prior = previous_capture(state['sources'], capture)
            if prior:
                return prior
            with path.open('xb') as original:
                created = True
                original.write(content.encode('utf-8'))
                original.flush()
                os.fsync(original.fileno())
            state['sources'].append(source)
            return source
        try:
            return self.store.update(save)
        except BaseException:
            if created:
                path.unlink(missing_ok=True)
            raise

    def append_note(self, source_id, patch):
        content = text(patch.get('text'), 'Additional note')
        capture = metadata(patch)
        note = dict(id=str(uuid4()), text=content, at=now(), **capture)

        def save(state):
            source = next((s for s in state['sources'] if s['id'] == source_id), None)
            if not source:
                raise InputError('Journal or note not found.', 404)
            notes = source.setdefault('additionalNotes', [])
            prior = previous_capture(notes, capture)
            if prior:
                return prior
            notes.append(note)
            return note
        return self.store.update(save)

    def edit_note(self, source_id, note_id, patch):
        content = text(patch.get('text'), 'Additional note')

        def save(state):
            source = next((s for s in state['sources'] if s['id'] == source_id), {})
            note = next((n for n in source.get('additionalNotes', []) if n['id'] == note_id), None)
            if not note:
                raise InputError('Additional note not found.', 404)
            if content != note['text']:
                note.setdefault('history', []).append(dict(text=note['text'], at=now()))
                note.update(text=content, updatedAt=now())
            return note
        return self.store.update(save)
