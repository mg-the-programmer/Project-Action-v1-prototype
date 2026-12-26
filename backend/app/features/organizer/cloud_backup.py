"""Encrypted copies of the complete workspace in its owner's Supabase Storage."""
from __future__ import annotations

import asyncio
from contextlib import nullcontext
import hashlib
from io import BytesIO
import json
import os
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from tempfile import TemporaryFile
from time import time
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from filelock import FileLock, Timeout as LockTimeout

from backend.app.core.errors import InputError

PART_SIZE = 5 * 1024 * 1024
INTERVAL = 24 * 60 * 60
CHECK_INTERVAL = 15 * 60
BACKUP_ID = re.compile(r'\d{8}T\d{12}Z-[a-f0-9]{32}')


def service_headers(config):
    headers = {'apikey': config.secret}
    if not config.secret.startswith('sb_secret_'):
        headers['Authorization'] = f'Bearer {config.secret}'
    return headers


def seal_payload(cipher, name, content):
    nonce = os.urandom(12)
    return nonce + cipher.encrypt(nonce, content, name.encode())


def open_payload(cipher, name, content):
    try:
        return cipher.decrypt(content[:12], content[12:], name.encode())
    except (InvalidTag, ValueError) as error:
        raise InputError('Could not verify encrypted workspace data. Check the encryption key and data integrity.', 409) from error


@dataclass(frozen=True)
class CloudBackupConfig:
    url: str
    bucket: str
    secret: str = field(repr=False)
    key: bytes = field(repr=False)
    automatic: bool = False
    external_scheduler: bool = False

    @classmethod
    def from_environment(cls):
        secret = os.environ.get('ACTION_BACKUP_SUPABASE_KEY', '').strip()
        key = os.environ.get('ACTION_BACKUP_ENCRYPTION_KEY', '').strip()
        if not secret and not key:
            return None
        url = (os.environ.get('ACTION_BACKUP_SUPABASE_URL') or os.environ.get('SUPABASE_URL', '')).strip().rstrip('/')
        bucket = os.environ.get('ACTION_BACKUP_BUCKET', 'project-action-backups').strip()
        try:
            origin = urlsplit(url)
        except ValueError:
            raise InputError('Cloud backup needs a valid HTTPS Supabase project URL.') from None
        if origin.scheme != 'https' or not origin.hostname or origin.username or origin.password or origin.path or origin.query or origin.fragment:
            raise InputError('Cloud backup needs a valid HTTPS Supabase project URL.')
        if not secret or secret.startswith('sb_publishable_'):
            raise InputError('Cloud backup needs a server-side Supabase secret key.')
        if not re.fullmatch(r'[a-fA-F0-9]{64}', key):
            raise InputError('Cloud backup needs a 32-byte encryption key expressed as 64 hex characters.')
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,62}', bucket):
            raise InputError('Cloud backup needs a valid private bucket name.')
        schedule = os.environ.get('ACTION_BACKUP_AUTOMATIC', '').lower()
        return cls(url, bucket, secret, bytes.fromhex(key),
                   automatic=schedule in {'1', 'true', 'yes', 'external'}, external_scheduler=schedule == 'external')


class SupabaseBackupStorage:
    def __init__(self, config, transport=None):
        self.bucket = config.bucket
        self.client = httpx.AsyncClient(
            base_url=f'{config.url}/storage/v1/', headers=service_headers(config),
            timeout=httpx.Timeout(60, connect=10), transport=transport,
            follow_redirects=False,
        )

    async def request(self, method, path, *, missing=False, **kwargs):
        try:
            response = await self.client.request(method, path, **kwargs)
        except httpx.RequestError as error:
            raise InputError('Could not reach Supabase Storage. Check the project status and connection.', 503) from error
        if missing and response.status_code in {400, 404}:
            # Hosted Storage versions may wrap a missing object's 404 in a 400.
            try:
                if response.status_code == 404 or str(response.json().get('statusCode')) == '404':
                    return None
            except (ValueError, AttributeError):
                pass
        if not response.is_success:
            raise InputError(f'Supabase Storage returned HTTP {response.status_code}. Check the project, backup key, bucket and storage quota.', 502)
        return response

    async def check_private(self):
        response = await self.request('GET', f'bucket/{self.bucket}')
        try:
            if response.json().get('public') is False:
                return
        except (ValueError, AttributeError):
            pass
        raise InputError('Cloud backups require a private Supabase Storage bucket.', 409)

    async def upload(self, name, content, *, replace=False):
        headers = {'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store'}
        if replace:
            headers['x-upsert'] = 'true'
        await self.request('POST', f'object/{self.bucket}/{name}', content=content, headers=headers)

    async def download(self, name, *, missing=False):
        response = await self.request('GET', f'object/authenticated/{self.bucket}/{name}', missing=missing)
        return None if response is None else response.content

    async def list_backups(self):
        response = await self.request('POST', f'object/list/{self.bucket}', json={
            'prefix': 'manifests', 'limit': 50, 'sortBy': {'column': 'name', 'order': 'desc'},
        })
        try:
            rows = response.json()
            if not isinstance(rows, list):
                raise ValueError
            result = []
            for row in rows:
                name = row['name']
                backup_id = name.removesuffix('.enc')
                if name.endswith('.enc') and BACKUP_ID.fullmatch(backup_id):
                    date = datetime.strptime(backup_id.split('-', 1)[0], '%Y%m%dT%H%M%S%fZ').replace(tzinfo=timezone.utc)
                    result.append({'id': backup_id, 'createdAt': date.isoformat()})
            return result
        except (ValueError, KeyError, AttributeError, TypeError) as error:
            raise InputError('Supabase returned an unreadable backup list.', 502) from error


async def _disk_work(function, *args):
    """Do not close a temporary file or database under an active worker."""
    work = asyncio.create_task(asyncio.to_thread(function, *args))
    try:
        return await asyncio.shield(work)
    except asyncio.CancelledError:
        await asyncio.gather(work, return_exceptions=True)
        raise


class CloudBackups:
    def __init__(self, recovery, config=None, *, transport=None, configuration_error=None):
        self.recovery = recovery
        self.config = config
        self.configuration_error = configuration_error
        self.lock = asyncio.Lock()
        self.worker = None
        self.error = None
        self.storage = SupabaseBackupStorage(config, transport) if config else None
        self.cipher = AESGCM(config.key) if config else None
        self.state = {}
        self.state_path = None
        self.file_lock = None
        if config and not recovery.store.cloud:
            scope = hashlib.sha256(config.url.encode() + b'\0' + config.bucket.encode() + b'\0' + config.key).hexdigest()[:20]
            self.state_path = recovery.store.directory / f'.cloud-backup-{scope}.json'
            self.file_lock = FileLock(self.state_path.with_suffix('.lock'))
            self.state = self._read_state()

    def _read_state(self):
        if self.state_path is None:
            return self.state
        try:
            saved = json.loads(self.state_path.read_text(encoding='utf-8'))
            if isinstance(saved, dict):
                return saved
        except (OSError, ValueError):
            pass
        return {}

    def status(self):
        state = self._read_state() if self.config else {}
        return {'configured': self.config is not None, 'automatic': bool(self.config and self.config.automatic),
                'externalScheduler': bool(self.config and self.config.external_scheduler), 'busy': self.lock.locked(),
                'lastBackup': state.get('lastBackup'), 'error': self.error or state.get('error') or self.configuration_error}

    def _save_state(self, **changes):
        state = {**self.state, **changes}
        if self.state_path is not None:
            temporary = self.state_path.with_suffix('.tmp')
            temporary.write_text(json.dumps(state), encoding='utf-8')
            temporary.replace(self.state_path)
        self.state = state

    def _require_config(self):
        if not self.config:
            raise InputError(self.configuration_error or 'Configure cloud backups on this computer first.', 409)

    def _seal(self, name, content):
        return seal_payload(self.cipher, name, content)

    def _open(self, name, content):
        return open_payload(self.cipher, name, content)

    def _archive_buffer(self):
        return BytesIO() if self.recovery.store.cloud else TemporaryFile(dir=self.recovery.store.directory)

    def _manifest(self, name, encrypted):
        try:
            manifest = json.loads(self._open(name, encrypted))
            size = manifest['bytes']
            parts = manifest['parts']
            revision = manifest['revision']
            if (manifest['version'] == 1 and type(size) is int and type(parts) is int and type(revision) is int
                    and size > 0 and parts == (size + PART_SIZE - 1) // PART_SIZE):
                return manifest
        except (ValueError, KeyError, TypeError):
            pass
        raise InputError('The cloud backup manifest is invalid.', 409)

    async def list_backups(self):
        self._require_config()
        await self.storage.check_private()
        return await self.storage.list_backups()

    async def backup(self, *, only_if_due=False):
        self._require_config()
        if self.lock.locked():
            raise InputError('A cloud backup or restore is already running.', 409)
        async with self.lock:
            self.error = None
            try:
                with self.file_lock.acquire(timeout=0) if self.file_lock else nullcontext():
                    self.state = self._read_state()
                    try:
                        if self.recovery.store.cloud:
                            await _disk_work(self.recovery.store.refresh)
                        if only_if_due:
                            if self.recovery.store.cloud and not self.state.get('lastBackup'):
                                await self._load_latest_status()
                            if not self._due():
                                return None
                        await self.storage.check_private()
                        return await self._backup()
                    except InputError as error:
                        self._save_state(error=error.message)
                        raise
            except LockTimeout as error:
                raise InputError('Another process is already backing up this workspace.', 409) from error
            except OSError as error:
                self.error = 'Cloud backup could not read or stage the workspace on this computer.'
                raise InputError(self.error, 500) from error

    async def _backup(self):
        pending = self.state.get('pending')
        if isinstance(pending, str) and BACKUP_ID.fullmatch(pending):
            manifest_name = f'manifests/{pending}.enc'
            encrypted = await self.storage.download(manifest_name, missing=True)
            if encrypted is not None:
                committed = self._manifest(manifest_name, encrypted)
                self._record_success(pending, committed['revision'])
                if committed['revision'] == self.recovery.store.read()['revision']:
                    return self.state['lastBackup']
                pending = None
        else:
            pending = None

        backup_id = pending or datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ') + '-' + uuid4().hex
        manifest_name = f'manifests/{backup_id}.enc'
        with self._archive_buffer() as archive:
            revision = await _disk_work(self.recovery.write_archive, archive)
            total = archive.tell()
            parts = (total + PART_SIZE - 1) // PART_SIZE
            self._save_state(pending=backup_id)
            archive.seek(0)
            for index in range(parts):
                name = f'parts/{backup_id}/{index}.enc'
                content = self._seal(name, archive.read(PART_SIZE))
                await self.storage.upload(name, content, replace=pending is not None)
        manifest = json.dumps({'version': 1, 'bytes': total, 'parts': parts, 'revision': revision}).encode()
        await self.storage.upload(manifest_name, self._seal(manifest_name, manifest))
        self._record_success(backup_id, revision)
        return self.state['lastBackup']

    async def _load_latest_status(self):
        backups = await self.list_backups()
        if backups:
            latest = max(backups, key=lambda backup: backup['createdAt'])
            name = f"manifests/{latest['id']}.enc"
            manifest = self._manifest(name, await self.storage.download(name))
            self._save_state(lastBackup={'id': latest['id'], 'revision': manifest['revision'],
                                        'completedAt': datetime.fromisoformat(latest['createdAt']).timestamp()})

    def _record_success(self, backup_id, revision):
        self._save_state(pending=None, error=None, lastBackup={'id': backup_id, 'revision': revision, 'completedAt': time()})

    async def restore(self, backup_id):
        self._require_config()
        if not isinstance(backup_id, str) or not BACKUP_ID.fullmatch(backup_id):
            raise InputError('Choose a valid cloud backup.')
        if self.lock.locked():
            raise InputError('A cloud backup or restore is already running.', 409)
        async with self.lock:
            current = self.recovery.prepare_restore()
            await self.storage.check_private()
            with self._archive_buffer() as archive:
                await self._download_archive(backup_id, archive)
                return await _disk_work(self.recovery.restore_archive, archive, current)

    async def _download_archive(self, backup_id, archive):
        manifest_name = f'manifests/{backup_id}.enc'
        encrypted = await self.storage.download(manifest_name, missing=True)
        if encrypted is None:
            raise InputError('The selected cloud backup is unavailable.', 404)
        manifest = self._manifest(manifest_name, encrypted)
        remaining = manifest['bytes']
        for index in range(manifest['parts']):
            name = f'parts/{backup_id}/{index}.enc'
            encrypted = await self.storage.download(name, missing=True)
            if encrypted is None:
                raise InputError('An original backup part is missing. Try another cloud backup.', 409)
            data = self._open(name, encrypted)
            if len(data) != min(remaining, PART_SIZE):
                raise InputError('A cloud backup part is incomplete.', 409)
            remaining -= len(data)
            archive.write(data)

    async def initialize_workspace(self):
        backups = await self.list_backups()
        if not backups:
            raise InputError('There is no complete Supabase backup to initialize the live workspace.', 409)
        latest = max(backups, key=lambda backup: backup['createdAt'])
        with self._archive_buffer() as archive:
            await self._download_archive(latest['id'], archive)
            await _disk_work(self.recovery.restore_archive, archive, None)

    def _due(self):
        last = self.state.get('lastBackup') or {}
        revision = self.recovery.store.read()['revision']
        return revision != 0 and revision != last.get('revision') and time() - last.get('completedAt', 0) >= INTERVAL

    async def backup_if_due(self):
        return await self.backup(only_if_due=True)

    async def _run(self):
        while True:
            try:
                await self.backup_if_due()
            except InputError:
                # The status panel shows the error; retry on the next wake-up.
                pass
            await asyncio.sleep(CHECK_INTERVAL)

    def start(self):
        if self.config and self.config.automatic and not self.config.external_scheduler:
            self.worker = asyncio.create_task(self._run())

    async def close(self):
        if self.worker is not None:
            self.worker.cancel()
            await asyncio.gather(self.worker, return_exceptions=True)
        if self.storage:
            await self.storage.client.aclose()
