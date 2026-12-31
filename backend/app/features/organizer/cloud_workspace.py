"""Live Supabase workspace with an in-memory cache and encrypted originals."""
from __future__ import annotations

import base64
from collections import OrderedDict
from concurrent.futures import Future
from copy import deepcopy
import gzip
import hashlib
import hmac
import json
from threading import Lock, RLock
from uuid import uuid4

import httpx
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from backend.app.core.errors import InputError
from .cloud_backup import open_payload, seal_payload, service_headers
from .originals import safe_original
from .recovery import _referenced_files
from .store import default_preferences

ORIGINAL_PART_SIZE = 5 * 1024 * 1024
AUDIO_CACHE_PARTS = 8  # Up to 40 MiB of decrypted audio in memory.


class CloudOriginals:
    def __init__(self, workspace, key):
        self.workspace = workspace
        self.naming_key = HKDF(algorithm=hashes.SHA256(), length=32, salt=None,
                               info=b'project-action/live-original-names/v1').derive(key)
        self.saved = {}
        self.pending = {}
        self._audio_parts: OrderedDict[str, bytes] = OrderedDict()
        self._audio_downloads: dict[str, Future[bytes]] = {}
        self._audio_lock = Lock()

    def names(self):
        with self.workspace.lock:
            return set(self.saved)

    def exists(self, name):
        with self.workspace.lock:
            return name in self.saved

    def _entry(self, name):
        with self.workspace.lock:
            if name not in self.saved:
                raise InputError('The original file is unavailable in the cloud workspace.', 404)
            return self.saved[name]

    def size(self, name):
        return self._entry(name)['bytes']

    def read(self, name, offset=0, length=None):
        return self.read_entry(self._entry(name), offset, length, cache_audio=name.startswith('audio/'))

    def read_entry(self, entry, offset=0, length=None, *, cache_audio=False):
        end = entry['bytes'] if length is None else min(entry['bytes'], offset + length)
        if end <= offset:
            return b''
        content = bytearray()
        for index in range(offset // ORIGINAL_PART_SIZE, (end - 1) // ORIGINAL_PART_SIZE + 1):
            path = self._path(entry['id'], index)
            start = index * ORIGINAL_PART_SIZE
            size = min(entry['bytes'] - start, ORIGINAL_PART_SIZE)
            chunk = self._audio_part(path, size) if cache_audio else self._download_part(path, size)
            content.extend(chunk[max(0, offset-start):end-start])
        return bytes(content)

    def _download_part(self, path, size):
        response = self.workspace.request('GET', f'storage/v1/object/authenticated/{self.workspace.bucket}/{path}')
        chunk = open_payload(self.workspace.cipher, path, response.content)
        if len(chunk) != size:
            raise InputError('An encrypted original is incomplete in Supabase.', 502)
        return chunk

    def _audio_part(self, path, size):
        # Paths are derived from the original's content. Separate browser range
        # requests for the same part can share one download and decryption.
        with self._audio_lock:
            if path in self._audio_parts:
                self._audio_parts.move_to_end(path)
                return self._audio_parts[path]
            download = self._audio_downloads.get(path)
            if download is None:
                download = self._audio_downloads[path] = Future()
                fetch = True
            else:
                fetch = False
        if not fetch:
            return download.result()

        try:
            chunk = self._download_part(path, size)
            with self._audio_lock:
                self._audio_parts[path] = chunk
                if len(self._audio_parts) > AUDIO_CACHE_PARTS:
                    self._audio_parts.popitem(last=False)
        except BaseException as error:
            download.set_exception(error)
            raise
        else:
            download.set_result(chunk)
            return chunk
        finally:
            with self._audio_lock:
                del self._audio_downloads[path]

    def _path(self, identifier, index):
        return f'live-originals/v1/{identifier}/{index}.enc'

    def write(self, name, content, *, exclusive=False):
        if not safe_original(name):
            raise InputError('The original file has an unsupported name.')
        identifier = hmac.digest(self.naming_key, content, 'sha256').hex()
        descriptor = {'id': identifier, 'bytes': len(content)}
        with self.workspace.lock:
            previous = self.pending.get(name, self.saved.get(name))
            if exclusive and previous is not None:
                raise InputError('The original file already exists.', 409)
            if previous != descriptor:
                for index, offset in enumerate(range(0, len(content), ORIGINAL_PART_SIZE)):
                    path = self._path(identifier, index)
                    part = seal_payload(self.workspace.cipher, path, content[offset:offset+ORIGINAL_PART_SIZE])
                    self.workspace.request('POST', f'storage/v1/object/{self.workspace.bucket}/{path}', content=part,
                                           headers={'Content-Type': 'application/octet-stream', 'x-upsert': 'true'})
                self.pending[name] = descriptor

    def remove(self, name):
        # Roll back a staged reference only. Pieces may already be shared by a
        # committed original with identical bytes.
        with self.workspace.lock:
            self.pending.pop(name, None)


class CloudWorkspace:
    cloud = True
    directory = None
    table = 'rest/v1/action_live_workspace'

    def __init__(self, config, transport=None):
        self.bucket = config.bucket
        self.lock = RLock()
        self.client = httpx.Client(base_url=config.url+'/', headers=service_headers(config),
                                   timeout=httpx.Timeout(45, connect=8), transport=transport, follow_redirects=False)
        self.cipher = AESGCM(config.key)
        self.originals = CloudOriginals(self, config.key)
        self.state = None

    def request(self, method, path, *, acceptable=(), **kwargs):
        try:
            response = self.client.request(method, path, **kwargs)
        except httpx.RequestError as error:
            raise InputError('Could not reach the live Supabase workspace. Check the connection and retry.', 503) from error
        if not response.is_success and response.status_code not in acceptable:
            raise InputError(f'The live Supabase workspace returned HTTP {response.status_code}. Check the project and server configuration.', 502)
        return response

    def _params(self, **values):
        return {'workspace_id': f'eq.{self.bucket}', **values}

    def verify_storage(self):
        response = self.request('GET', f'storage/v1/bucket/{self.bucket}')
        if response.json().get('public') is not False:
            raise InputError('The live workspace requires a private Supabase Storage bucket.', 409)

    def load(self):
        with self.lock:
            rows = self.request('GET', self.table, params=self._params(select='revision,payload')).json()
            if not rows:
                return False
            row = rows[0]
            try:
                sealed = base64.b64decode(row['payload'], validate=True)
                document = json.loads(gzip.decompress(open_payload(self.cipher, self._label(row['revision']), sealed)))
                state, originals = document['workspace'], document['originals']
                if (state['revision'] != row['revision'] or not isinstance(originals, dict)
                        or not _referenced_files(state) <= originals.keys()):
                    raise ValueError
            except (ValueError, KeyError, TypeError, OSError) as error:
                raise InputError('The live cloud workspace could not be read. Check the workspace encryption key and data.', 409) from error
            self.originals.saved = originals
            self.originals.pending.clear()
            self.state = state
            return True

    def refresh(self):
        with self.lock:
            rows = self.request('GET', self.table, params=self._params(select='revision')).json()
            if not rows:
                raise InputError('The live workspace is missing from Supabase.', 503)
            if rows[0]['revision'] != self.state['revision'] and not self.load():
                raise InputError('The live workspace is missing from Supabase.', 503)

    def read(self):
        with self.lock:
            if self.state is None:
                raise InputError('The Supabase workspace has not loaded.', 503)
            state = deepcopy(self.state)
            state['preferences'] = {**default_preferences(), **state.get('preferences', {})}
            return state

    def snapshot(self):
        with self.lock:
            return self.read(), dict(self.originals.saved)

    def _label(self, revision):
        return f'action-live-workspace/v1/{self.bucket}/{revision}'

    def _save(self, state, originals, previous=None):
        revision = state['revision']
        document = json.dumps({'workspace': state, 'originals': originals}, ensure_ascii=False, separators=(',', ':')).encode()
        write_id = str(uuid4())
        row = {'revision': revision, 'payload': base64.b64encode(seal_payload(self.cipher, self._label(revision), gzip.compress(document, compresslevel=3))).decode(),
               'write_id': write_id}
        try:
            if previous is None:
                response = self.request('POST', self.table, acceptable=(409,), json={'workspace_id': self.bucket, **row})
                committed = response.status_code != 409
            else:
                response = self.request('PATCH', self.table, params=self._params(revision=f'eq.{previous}', select='write_id'),
                                        headers={'Prefer': 'return=representation'}, json=row)
                committed = bool(response.json())
        except InputError as error:
            confirmation = self.request('GET', self.table, params=self._params(select='write_id')).json()
            if not confirmation or confirmation[0]['write_id'] != write_id:
                raise error
            committed = True
        if committed:
            self.state = state
            self.originals.saved = originals
            self.originals.pending.clear()
        return committed

    def initialize(self, state):
        with self.lock:
            if not self._save(state, dict(self.originals.pending)) and not self.load():
                raise InputError('Another backend began initializing the live workspace. Start the backend again.', 409)

    def replace_from_backup(self, state, revision):
        with self.lock:
            state['revision'] = revision + 1
            inventory = {**self.originals.saved, **self.originals.pending}
            if self.state['revision'] != revision or not self._save(state, inventory, previous=revision):
                self.load()
                raise InputError('The workspace changed while restoring. Your saved changes are preserved.', 409)

    def update(self, change):
        with self.lock:
            state = self.read()
            revision = state['revision']
            try:
                result = change(state)
                state['revision'] = revision + 1
                references = _referenced_files(state)
                inventory = {**self.originals.saved, **{name: part for name, part in self.originals.pending.items() if name in references}}
                if not references <= inventory.keys():
                    raise InputError('The change refers to an original that was not saved to Supabase.', 409)
                if not self._save(state, inventory, previous=revision):
                    self.load()
                    raise InputError('Another installation saved changes first. Refresh the workspace and retry.', 409)
                return result
            except BaseException:
                self.originals.pending.clear()
                raise

    def close(self):
        with self.lock:
            self.client.close()
