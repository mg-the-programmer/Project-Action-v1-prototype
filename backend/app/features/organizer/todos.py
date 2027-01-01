"""Small Home reminders saved independently of source-backed project tasks."""
from uuid import uuid4
from backend.app.core.errors import InputError
from .capture import metadata, previous_capture, text
from .knowledge import now
from .assistance import assistance_text
from .evidence import evidence_exists, evidence_source
from .today import FOCUSES, MAX_PLAN_TASKS, normalized_title


class Todos:
    def __init__(self, store):
        self.store = store

    def add(self, patch):
        title = text(patch.get('title'), 'To-do', 300)
        capture = metadata(patch)

        def save(state):
            todos = state.setdefault('todos', [])
            prior = previous_capture(todos, capture)
            if prior:
                return prior
            todo = dict(id=str(uuid4()), title=title, done=False, createdAt=now(), **capture)
            todos.append(todo)
            return todo
        return self.store.update(save)

    def add_plan(self, patch):
        focus, entries = patch.get('focus'), patch.get('entries')
        if focus not in FOCUSES or not isinstance(entries, list) or not 1 <= len(entries) <= MAX_PLAN_TASKS:
            raise InputError(f'Save one to {MAX_PLAN_TASKS} tasks with a Creative or Productive focus.')
        prepared = []
        for entry in entries:
            if not isinstance(entry, dict) or set(entry) - {'title', 'captureKey', 'journal', 'taskId'}:
                raise InputError('Provide a title and capture key for each to-do.')
            title = text(entry.get('title'), 'To-do', 300)
            capture = metadata({**entry, 'focus': focus})
            if 'captureKey' not in capture:
                raise InputError('Provide a capture key for each to-do.')
            journal, task_id = entry.get('journal'), entry.get('taskId')
            if journal is not None and (not isinstance(journal, dict) or set(journal) != {'sourceId', 'version', 'quote'}
                    or not isinstance(journal['sourceId'], str) or type(journal['version']) is not int or journal['version'] < 1
                    or not isinstance(journal['quote'], str) or not journal['quote'].strip() or len(journal['quote']) > 1200):
                raise InputError('Choose an original journal passage for this to-do.')
            if task_id is not None and (not isinstance(task_id, str) or not journal):
                raise InputError('Choose an unfinished journal task.')
            prepared.append((title, capture, journal, task_id))
        if len({capture['captureKey'] for _, capture, _, _ in prepared}) != len(prepared):
            raise InputError('Use a different capture key for each to-do.')

        def save(state):
            todos = state.setdefault('todos', [])
            sources = {source['id']: source for source in state['sources']}
            items = {item['id']: item for item in state['items']}
            saved = []
            for title, capture, journal, task_id in reversed(prepared):
                prior = previous_capture(todos, capture)
                if prior is None:
                    if journal:
                        source = sources.get(journal['sourceId'])
                        if not source or source.get('hidden') or source['type'] != 'journal' or not evidence_exists(
                                assistance_text(state, evidence_source(source, journal['version'])['text']), journal['quote']):
                            raise InputError('A journal passage changed. Create the list again to use the latest notes.', 409)
                        if task_id:
                            item = items.get(task_id)
                            parent = items.get(item.get('parentId'), {}) if item else {}
                            if (not item or item['kind'] != 'task' or item.get('done') or item.get('hidden')
                                    or item['status'] == 'dismissed' or item.get('sourceId') != journal['sourceId']
                                    or not evidence_exists(item.get('quote', ''), journal['quote'])
                                    or (item.get('sourceVersion') or source.get('sourceVersion', 1)) != journal['version']
                                    or normalized_title(assistance_text(state, item['title'])) != normalized_title(title)
                                    or parent.get('done') or parent.get('hidden') or parent.get('status') == 'dismissed'):
                                raise InputError('A journal task changed. Create the list again to use unfinished tasks.', 409)
                        prior = next((todo for todo in todos
                                      if (task_id and todo.get('taskId') == task_id)
                                      or normalized_title(todo['title']) == normalized_title(title)
                                      or (todo.get('journal') or {}) == journal), None)
                    if prior is None:
                        prior = dict(id=str(uuid4()), title=title, done=False, createdAt=now(), focus=focus, **capture)
                        if journal:
                            prior['journal'] = journal
                        if task_id:
                            prior['taskId'] = task_id
                        todos.append(prior)
                saved.append(prior)
            return list(reversed(saved))
        return self.store.update(save)

    def update(self, todo_id, patch):
        if set(patch) - {'done'} or not isinstance(patch.get('done'), bool):
            raise InputError('Choose whether this to-do is complete.')

        def save(state):
            todo = next((todo for todo in state.get('todos', []) if todo['id'] == todo_id), None)
            if not todo:
                raise InputError('To-do not found.', 404)
            if todo['done'] != patch['done']:
                todo['done'] = patch['done']
                if todo['done']:
                    todo['completedAt'] = now()
                else:
                    todo.pop('completedAt', None)
            return todo
        return self.store.update(save)
