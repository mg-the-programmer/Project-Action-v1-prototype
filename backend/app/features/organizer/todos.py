"""Small Home reminders saved independently of source-backed project tasks."""
from uuid import uuid4
from backend.app.core.errors import InputError
from .capture import metadata, previous_capture, text
from .knowledge import now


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
