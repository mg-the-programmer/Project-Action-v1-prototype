"""Portable logical backups validate every record and byte before restoration."""
from __future__ import annotations
import base64
import hashlib
import math
import re
import json
from datetime import datetime
from pathlib import Path
from copy import deepcopy
import os
from shutil import copyfileobj
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZIP_DEFLATED, ZipFile
from backend.app.core.errors import InputError
from .knowledge import now
from .evidence import valid_word_starts
from .reviewed_knowledge import validate_relationships
from .assistance import KINDS as KNOWLEDGE_KINDS
from .capture import metadata
from .originals import safe_original as _safe

LIMIT = 300*1024*1024
KINDS = (*KNOWLEDGE_KINDS, 'context')
HOME_SECTIONS = ['attention', 'work', 'recent', 'learnings']


def _digest(data): return hashlib.sha256(data).hexdigest()


def _referenced_files(state):
    paths = set()
    for source in state['sources']:
        if source.get('audioFile'):
            paths.add('audio/'+source['audioFile'])
        for name in [source.get('originalFile'), source.get('transcriptFile'), *(v.get('originalFile') for v in source.get('versions', []))]:
            if name:
                paths.add('originals/'+name)
    for recreation in state.get('recreations', []):
        if recreation.get('file'):
            paths.add('images/'+recreation['file'])
    return paths


def _snapshot(store):
    workspace, inventory = store.snapshot() if store.cloud else (store.read(), None)
    available = set(inventory) if inventory is not None else store.originals.names()
    files = sorted(_referenced_files(workspace) | available)
    for name in files:
        if not _safe(name):
            raise InputError('Backup contains an unsupported file reference.')
        if name not in available:
            raise InputError(
                'An original file is missing. Restore the file before making a complete backup.', 409)
    return workspace, files, inventory


async def _complete_backup(store, organizer):
    await organizer.idle()
    workspace, originals, inventory = _snapshot(store)
    files, size = [], 0
    for name in originals:
        size += store.originals.size(name) if inventory is None else inventory[name]['bytes']
        if size > LIMIT:
            raise InputError(
                'This workspace exceeds the browser backup limit. Stop the application and copy the complete private data folder instead.', 413)
        data = store.originals.read(name) if inventory is None else store.originals.read_entry(inventory[name])
        files.append({'path': name, 'data': base64.b64encode(
            data).decode(), 'digest': _digest(data)})
    return {'format': 'project-action-complete-backup', 'version': 1, 'createdAt': now(), 'workspace': workspace, 'files': files}


def _validate_workspace(state):
    def invalid(): raise InputError('The backup contains invalid workspace records.')
    def string(value): return isinstance(value, str)
    def integer(value): return isinstance(value, int) and not isinstance(value, bool)

    def finite(value): return isinstance(value, (int, float)
                                         ) and not isinstance(value, bool) and math.isfinite(value)

    def date(value):
        try:
            return isinstance(value, str) and bool(datetime.fromisoformat(value.replace('Z', '+00:00')))
        except ValueError:
            return False

    def unique_strings(values): return isinstance(values, list) and all(string(v)
                                                                        for v in values) and len(set(values)) == len(values)

    def capture(record):
        metadata({key: record[key] for key in ('captureKey', 'provenance') if key in record})
        if 'captureKey' in record and (not string(record.get('captureDigest')) or not re.fullmatch(r'[a-f0-9]{64}', record['captureDigest'])):
            invalid()

    def segments(values): return isinstance(values, list) and all(isinstance(v, dict) and string(v.get('text')) and finite(
        v.get('start')) and v['start'] >= 0 and ('end' not in v or finite(v['end']) and v['end'] >= v['start'])
        and ('wordStarts' not in v or valid_word_starts(v)) for v in values)
    if not isinstance(state, dict) or state.get('version') != 1 or not all(isinstance(state.get(k), list) for k in ['sources', 'items', 'links', 'threads', 'batches']) or not isinstance(state.get('preferences'), dict) or not isinstance(state['preferences'].get('sections'), list):
        raise InputError('The backup workspace is invalid.')
    if not integer(state.get('revision')) or state['revision'] < 0:
        invalid()
    for field in ['topics', 'recreations', 'todos']:
        if field in state and not isinstance(state[field], list):
            invalid()
    baseline = state.get('baseline')
    if 'baseline' in state and (not isinstance(baseline, dict) or not isinstance(baseline.get('ready'), bool) or 'markedAt' in baseline and not date(baseline['markedAt'])):
        invalid()
    prefs = state['preferences']
    # Read the canonical organizer choices to keep Home's schema identical.
    canonical_sections = HOME_SECTIONS
    if not unique_strings(prefs['sections']) or any(v not in canonical_sections for v in prefs['sections']) or not string(prefs.get('title')) or prefs.get('theme') not in ['light', 'dark', 'system'] or prefs.get('width') not in ['wide', 'comfortable'] or prefs.get('density') not in ['comfortable', 'compact'] or prefs.get('sidebar') not in ['shown', 'hidden']:
        invalid()
    collections = [*state['sources'], *state['items'], *state['links'], *state['threads'],
                   *state['batches'], *state.get('topics', []), *state.get('recreations', []), *state.get('todos', [])]
    ids = []
    for entry in collections:
        if not isinstance(entry, dict) or not string(entry.get('id')) or not re.fullmatch(r'[\w-]+', entry['id'], re.ASCII):
            raise InputError('The backup contains invalid or repeated identities.')
        ids.append(entry['id'])
    if len(set(ids)) != len(ids):
        raise InputError('The backup contains invalid or repeated identities.')
    for todo in state.get('todos', []):
        if not string(todo.get('title')) or not todo['title'].strip() or len(todo['title']) > 300 or not isinstance(todo.get('done'), bool) or not date(todo.get('createdAt')):
            invalid()
        if 'focus' in todo and todo['focus'] not in ('creative', 'productive'):
            invalid()
        if 'completedAt' in todo and (not todo['done'] or not date(todo['completedAt'])):
            invalid()
        capture(todo)
    source_by = {s['id']: s for s in state['sources']}
    item_by = {i['id']: i for i in state['items']}
    thread_ids = {t['id'] for t in state['threads']}
    batch_ids = {b['id'] for b in state['batches']}
    topic_ids = {t['id'] for t in state.get('topics', [])}
    endpoints = set(source_by) | set(item_by) | topic_ids
    for todo in state.get('todos', []):
        if 'journal' in todo:
            journal = todo['journal']
            if (not isinstance(journal, dict) or not string(journal.get('sourceId'))
                    or journal['sourceId'] not in source_by or not integer(journal.get('version'))
                    or journal['version'] < 1 or not string(journal.get('quote'))
                    or not journal['quote'].strip() or len(journal['quote']) > 1200):
                invalid()
        if 'taskId' in todo and (not string(todo['taskId']) or todo['taskId'] not in item_by or 'journal' not in todo):
            invalid()
    for topic in state.get('topics', []):
        if not string(topic.get('title')) or not topic['title'].strip() or not string(topic.get('description')) or not date(topic.get('createdAt')):
            invalid()
    notion = state.get('notion')
    if 'notion' in state:
        if not isinstance(notion, dict) or not isinstance(notion.get('selected'), list) or not isinstance(notion.get('syncOnOpen'), bool) or not isinstance(notion.get('busy'), bool):
            invalid()
        for selection in notion['selected']:
            if not isinstance(selection, dict) or not string(selection.get('id')) or not re.fullmatch(r'[a-f0-9]{32}', selection['id'], re.I) or selection.get('type') not in ['page', 'data_source', 'database']:
                invalid()
        if len({s['id'] for s in notion['selected']}) != len(notion['selected']):
            invalid()
        if any(field in notion and not date(notion[field]) for field in ['lastAttempt', 'lastSuccess']) or 'error' in notion and not string(notion['error']):
            invalid()
        if 'summary' in notion and (not isinstance(notion['summary'], dict) or any(not integer(notion['summary'].get(k)) or notion['summary'][k] < 0 for k in ['imported', 'updated', 'unchanged', 'excluded'])):
            invalid()

    def source_version(source, version): return integer(version) and version >= 1 and (version == source.get(
        'sourceVersion', 1) or any(v['version'] == version for v in source.get('versions', [])))
    for source in state['sources']:
        capture(source)
        if 'reviewIgnored' in source and not isinstance(source['reviewIgnored'], bool):
            invalid()
        if 'additionalNotes' in source:
            notes = source['additionalNotes']
            if not isinstance(notes, list):
                invalid()
            note_ids = []
            for note in notes:
                if not isinstance(note, dict) or not string(note.get('id')) or not re.fullmatch(r'[\w-]+', note['id'], re.ASCII) or not string(note.get('text')) or not note['text'].strip() or len(note['text']) > 20000 or not date(note.get('at')):
                    invalid()
                note_ids.append(note['id'])
                capture(note)
                if 'updatedAt' in note and not date(note['updatedAt']):
                    invalid()
                if 'history' in note and (not isinstance(note['history'], list) or any(not isinstance(entry, dict) or not string(entry.get('text')) or not date(entry.get('at')) for entry in note['history'])):
                    invalid()
            if len(set(note_ids)) != len(note_ids):
                invalid()
        if not all(string(source.get(k)) for k in ['text', 'title', 'digest']) or source.get('type') not in ['journal', 'note'] or source.get('origin') not in ['historical', 'current', 'notion'] or source.get('status') not in ['saved', 'transcribing', 'analyzing', 'ready', 'failed', 'needs-transcript'] or not segments(source.get('segments')) or not date(source.get('createdAt')):
            invalid()
        for key, valid in [('threadId', thread_ids), ('batchId', batch_ids), ('promptedBy', set(source_by))]:
            if source.get(key) and (not string(source[key]) or source[key] not in valid):
                invalid()
        for key in ['audioFile', 'originalFile', 'transcriptFile']:
            if key in source and (not string(source[key]) or not _safe(('audio/' if key == 'audioFile' else 'originals/')+source[key])):
                invalid()
        if 'sourceVersion' in source and (not integer(source['sourceVersion']) or source['sourceVersion'] < 1):
            invalid()
        if 'versions' in source:
            versions = source['versions']
            if not isinstance(versions, list):
                invalid()
            for version in versions:
                if not isinstance(version, dict) or not string(version.get('text')) or not string(version.get('digest')) or not segments(version.get('segments')) or not date(version.get('at')) or not integer(version.get('version')) or not 1 <= version['version'] < source.get('sourceVersion', 1):
                    invalid()
                if 'originalFile' in version and (not string(version['originalFile']) or not _safe('originals/'+version['originalFile'])):
                    invalid()
            if len({v['version'] for v in versions}) != len(versions):
                invalid()
    for item in state['items']:
        capture(item)
        if item.get('kind') not in KINDS or not string(item.get('title')) or not item['title'].strip() or not all(string(item.get(k)) for k in ['description', 'quote', 'topic']) or item.get('status') not in ['confirmed', 'suggested', 'dismissed'] or item.get('lane') not in ['Now', 'Next', 'Later'] or not isinstance(item.get('history'), list) or not isinstance(item.get('done'), bool) or not isinstance(item.get('hidden'), bool) or not date(item.get('createdAt')):
            invalid()
        if item.get('sourceId') and (not string(item['sourceId']) or item['sourceId'] not in source_by):
            invalid()
        for entry in item['history']:
            if not isinstance(entry, dict) or not string(entry.get('title')) or not string(entry.get('description')) or not date(entry.get('at')):
                invalid()
        if 'proposedTopics' in item and (not isinstance(item['proposedTopics'], list) or any(not isinstance(t, dict) or not string(t.get('title')) or not t['title'].strip() or not string(t.get('description')) for t in item['proposedTopics'])):
            invalid()
        if 'topicPlacementReason' in item and not string(item['topicPlacementReason']):
            invalid()
        for key in ['topicIds', 'goalIds', 'directionIds']:
            if key in item and not unique_strings(item[key]):
                invalid()
        if 'sourceVersion' in item and (not item.get('sourceId') or not source_version(source_by[item['sourceId']], item['sourceVersion'])):
            invalid()
    validate_relationships(state)
    for link in state['links']:
        if link.get('from') not in endpoints or link.get('to') not in endpoints or link['from'] == link['to'] or not all(string(link.get(k)) for k in ['label', 'reason', 'fromQuote', 'toQuote']) or link.get('status') not in ['suggested', 'confirmed', 'irrelevant'] or not isinstance(link.get('comments'), list):
            invalid()
        for comment in link['comments']:
            if not isinstance(comment, dict) or not string(comment.get('text')) or not date(comment.get('at')):
                invalid()
        if 'history' in link:
            if not isinstance(link['history'], list):
                invalid()
            for entry in link['history']:
                if not isinstance(entry, dict) or not string(entry.get('label')) or not string(entry.get('reason')) or entry.get('status') not in ['suggested', 'confirmed', 'irrelevant'] or not date(entry.get('at')):
                    invalid()
        for key, endpoint in [('fromVersion', link['from']), ('toVersion', link['to'])]:
            if key not in link:
                continue
            source = source_by.get(endpoint) or source_by.get(
                item_by.get(endpoint, {}).get('sourceId'))
            if source and not source_version(source, link[key]):
                invalid()
            if not source and (endpoint not in item_by or not integer(link[key]) or not 1 <= link[key] <= len(item_by[endpoint]['history'])+1):
                invalid()
    for thread in state['threads']:
        if thread.get('status') not in ['reflecting', 'finished'] or not string(thread.get('title')) or not date(thread.get('createdAt')) or 'busy' in thread and not isinstance(thread['busy'], bool):
            invalid()
    for batch in state['batches']:
        if not string(batch.get('title')) or not date(batch.get('createdAt')) or not isinstance(batch.get('sourceIds'), list) or any(id not in source_by for id in batch['sourceIds']):
            invalid()
        if 'files' in batch:
            if not isinstance(batch['files'], list):
                invalid()
            for file in batch['files']:
                if (not isinstance(file, dict) or not string(file.get('name'))
                        or not integer(file.get('size')) or file['size'] < 0
                        or file.get('sourceId') not in batch['sourceIds']
                        or not isinstance(file.get('hasAudio'), bool)):
                    invalid()
    for recreation in state.get('recreations', []):
        if item_by.get(recreation.get('momentId'), {}).get('kind') != 'happy' or recreation.get('status') not in ['generating', 'ready', 'failed'] or not all(string(recreation.get(k)) for k in ['scenario', 'prompt']) or not date(recreation.get('createdAt')) or recreation['status'] == 'ready' and not all(string(recreation.get(k)) for k in ['file', 'mimeType']):
            invalid()
        if 'file' in recreation and (not string(recreation['file']) or not _safe('images/'+recreation['file'])):
            invalid()


def _empty_for_restore(store):
    current = store.read()
    if any(current.get(key) for key in ['sources', 'items', 'links', 'threads', 'batches', 'topics', 'recreations', 'todos']):
        raise InputError(
            'Restore only into an empty workspace. Your saved workspace has been preserved.', 409)
    return current


def _file_digest(path):
    with path.open('rb') as content:
        return hashlib.file_digest(content, 'sha256').hexdigest()


def _install_restore(store, current, state, staging, names):
    if not _referenced_files(state) <= names.keys():
        raise InputError('The backup is missing an original recording or document.')
    _normalize_interrupted(state)
    created = []

    def save(active):
        if active['revision'] != current['revision']:
            raise InputError(
                'The workspace changed during restore. Your new saved changes are preserved.', 409)
        for name, digest in names.items():
            destination = store.directory/name
            if destination.is_symlink() or destination.parent.is_symlink():
                raise InputError('A restore file conflicts with an existing original. The workspace is preserved.', 409)
            try:
                # Install atomically without replacing any pre-existing originals.
                os.link(staging/name, destination)
                created.append(destination)
            except FileExistsError:
                if not destination.is_file() or _file_digest(destination) != digest:
                    raise InputError('A restore file conflicts with an existing original. The workspace is preserved.', 409)
        active.clear()
        active.update(state)
        active['revision'] = current['revision']

    try:
        store.update(save)
    except BaseException:
        for destination in reversed(created):
            destination.unlink(missing_ok=True)
        raise
    return {'restored': True, 'sources': len(state['sources']), 'originals': len(names)}


async def _restore_backup(store, organizer, backup):
    await organizer.idle()
    current = _empty_for_restore(store)
    if not isinstance(backup, dict) or backup.get('format') != 'project-action-complete-backup' or backup.get('version') != 1 or not isinstance(backup.get('files'), list):
        raise InputError(
            'Choose a complete Project Action backup; metadata export cannot restore recordings.')
    state = deepcopy(backup.get('workspace'))
    _validate_workspace(state)
    if store.cloud:
        names = set()
        for name, data, _ in _decoded_files(backup):
            store.originals.write(name, data)
            names.add(name)
        return _restore_cloud(store, current, state, names)
    with TemporaryDirectory(prefix='.restore-', dir=store.directory, ignore_cleanup_errors=True) as temporary:
        staging = Path(temporary)
        names = {}
        for name, data, digest in _decoded_files(backup):
            staged = staging/name
            staged.parent.mkdir(parents=True, exist_ok=True)
            with staged.open('xb') as output:
                output.write(data)
                output.flush()
                os.fsync(output.fileno())
            names[name] = digest
        return _install_restore(store, current, state, staging, names)


def _decoded_files(backup):
    seen, size = set(), 0
    for file in backup['files']:
        if not isinstance(file, dict) or not _safe(file.get('path')) or file['path'] in seen or not isinstance(file.get('data'), str) or not re.fullmatch(r'[a-zA-Z0-9+/]*={0,2}', file['data']):
            raise InputError('The backup contains an invalid original file.')
        try:
            data = base64.b64decode(file['data'], validate=True)
        except ValueError:
            raise InputError('The backup contains an invalid original file.')
        size += len(data)
        digest = _digest(data)
        if size > LIMIT or digest != file.get('digest'):
            raise InputError('The backup contains an incomplete or damaged file.')
        seen.add(file['path'])
        yield file['path'], data, digest


def _restore_cloud(store, current, state, names):
    if not _referenced_files(state) <= names:
        raise InputError('The backup is missing an original recording or document.')
    _normalize_interrupted(state)
    if current is None:
        store.initialize(state)
    else:
        store.replace_from_backup(state, current['revision'])
    return {'restored': True, 'sources': len(state['sources']), 'originals': len(names)}


def _normalize_interrupted(state):
    changed = False
    for source in state.get('sources', []):
        if source.get('status') in ['saved', 'transcribing', 'analyzing']:
            source.update(status='failed', error='Processing was interrupted. Your source is saved; retry to continue.')
            changed = True
    for thread in state.get('threads', []):
        if thread.get('busy'):
            thread.update(busy=False, error='Analysis was interrupted. Finish reflection again to retry.')
            changed = True
    for recreation in state.get('recreations', []):
        if recreation.get('status') == 'generating':
            recreation.update(status='failed', error='Generation was interrupted. Your original memory is safe; try again.')
            changed = True
    if state.get('notion', {}).get('busy'):
        state['notion'].update(busy=False, error='Notion sync was interrupted. Your saved notes are preserved; sync again.')
        changed = True
    return changed


class WorkspaceRecovery:
    """Preserve one complete workspace across restart, backup and restore.

    Restore accepts the version-one portable format only into an empty saved
    workspace. Originals are validated and staged before installation; failure
    rolls back installed files and saved state. Recovery never schedules work.
    """
    def __init__(self, store):
        self.store = store

    def recover_interrupted(self):
        if self.store.cloud:
            # A different backend may still own a cloud job. Bootstrap of the
            # point-in-time archive normalizes jobs from that old snapshot.
            return
        state = self.store.read()
        if _normalize_interrupted(state):
            self.store.update(_normalize_interrupted)

    async def backup(self, organizer):
        return await _complete_backup(self.store, organizer)

    async def restore(self, organizer, backup):
        return await _restore_backup(self.store, organizer, backup)

    def write_archive(self, output):
        workspace, originals, inventory = _snapshot(self.store)
        with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=3) as archive:
            archive.writestr('workspace.json', json.dumps(workspace, ensure_ascii=False).encode())
            for name in originals:
                if inventory is None:
                    archive.write(self.store.directory/name, name)
                else:
                    archive.writestr(name, self.store.originals.read_entry(inventory[name]))
        return workspace['revision']

    def prepare_restore(self):
        return _empty_for_restore(self.store)

    def restore_archive(self, content, current):
        try:
            with ZipFile(content) as archive:
                entries = archive.namelist()
                names = set(entries) - {'workspace.json'}
                if len(entries) != len(names) + 1 or any(not _safe(name) for name in names):
                    raise InputError('The cloud backup contains an invalid original file.')
                state = json.loads(archive.read('workspace.json'))
                _validate_workspace(state)
                if self.store.cloud:
                    for name in sorted(names):
                        self.store.originals.write(name, archive.read(name))
                    return _restore_cloud(self.store, current, state, names)
                with TemporaryDirectory(prefix='.restore-', dir=self.store.directory, ignore_cleanup_errors=True) as temporary:
                    staging = Path(temporary)
                    digests = {}
                    for name in sorted(names):
                        staged = staging/name
                        staged.parent.mkdir(parents=True, exist_ok=True)
                        with archive.open(name) as source, staged.open('xb') as output:
                            copyfileobj(source, output)
                            output.flush()
                            os.fsync(output.fileno())
                        digests[name] = _file_digest(staged)
                    return _install_restore(self.store, current, state, staging, digests)
        except (BadZipFile, KeyError, UnicodeError, json.JSONDecodeError) as error:
            raise InputError('The cloud backup archive is incomplete or damaged.') from error
