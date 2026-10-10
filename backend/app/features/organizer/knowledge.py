"""Confirmed personal knowledge and learning topic edits."""
from backend.app.core.errors import InputError
from datetime import date, datetime, timezone
from uuid import uuid4


def now():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')


def knowledgeFields(item, patch, state):
    for field in ['event', 'meaning', 'lesson', 'eventDate']:
        if field in patch:
            if not isinstance(patch[field], str) or len(patch[field]) > 20000:
                raise InputError('Personal memory fields must be text.')
            item[field] = patch[field].strip()
    if item.get('eventDate'):
        try:
            if date.fromisoformat(item['eventDate']).isoformat() != item['eventDate']:
                raise ValueError()
        except ValueError:
            raise InputError('Use a known event date in YYYY-MM-DD format, or leave it unknown.')
    if 'reuseEligible' in patch:
        if not isinstance(patch['reuseEligible'], bool):
            raise InputError('Choose whether this example may be used in assistance.')
        item['reuseEligible'] = patch['reuseEligible']
    if 'topicIds' in patch:
        values = patch['topicIds']
        if not isinstance(values, list) or not all(isinstance(value, str) and any(t['id'] == value for t in state.get('topics', [])) for value in values):
            raise InputError('Choose saved learning topics.')
        item['topicIds'] = list(dict.fromkeys(values))
    if 'newTopicTitles' in patch:
        values = patch['newTopicTitles']
        if not isinstance(values, list) or len(values) > 10 or not all(isinstance(v, str) and v.strip() and len(v) <= 300 for v in values) or patch.get('status', item['status']) != 'confirmed':
            raise InputError('Review up to ten named learning topics before saving this thought.')
        topics = state.setdefault('topics', [])
        ids = item.setdefault('topicIds', [])
        for value in values:
            title = value.strip()
            topic = next((t for t in topics if t['title'].lower() == title.lower()), None)
            if topic is None:
                description = next((t['description'] for t in item.get(
                    'proposedTopics', []) if t['title'].lower() == title.lower()), '')
                topic = dict(id=str(uuid4()), title=title, description=description, createdAt=now())
                topics.append(topic)
            if topic['id'] not in ids:
                ids.append(topic['id'])


class Knowledge:
    def __init__(self, store):
        self.store = store

        def migrate(state):
            topics = state.setdefault('topics', [])
            for item in state['items']:
                if 'topicIds' in item:
                    continue
                item['topicIds'] = []
                if item['status'] != 'confirmed':
                    continue
                for title in filter(None, (s.strip() for s in item.get('topic', '').split(','))):
                    topic = next((t for t in topics if t['title'].lower() == title.lower()), None)
                    if topic is None:
                        topic = dict(id=str(uuid4()), title=title, description='', createdAt=now())
                        topics.append(topic)
                    item['topicIds'].append(topic['id'])
        state = store.read()
        if 'topics' not in state or any('topicIds' not in item for item in state['items']):
            store.update(migrate)

    def saveTopic(self, patch, topic_id=None):
        if not isinstance(patch, dict) or not isinstance(patch.get('title'), str) or not patch['title'].strip() or len(patch['title']) > 300 or ('description' in patch and not isinstance(patch['description'], str)):
            raise InputError('Give the learning topic a clear title.')
        title = patch['title'].strip()

        def save(state):
            topics = state.setdefault('topics', [])
            prior = next((t for t in topics if t['title'].lower()
                         == title.lower() and t['id'] != topic_id), None)
            if prior and topic_id:
                raise InputError('A topic with this title already exists.')
            if prior:
                return prior
            topic = next((t for t in topics if t['id'] == topic_id), None) if topic_id else None
            if topic_id and topic is None:
                raise InputError('Topic not found.', 404)
            saved = topic or dict(id=str(uuid4()), title=title, description='', createdAt=now())
            saved['title'] = title
            if 'description' in patch:
                saved['description'] = patch['description'].strip()
            if topic is None:
                topics.append(saved)
            return saved
        return self.store.update(save)


knowledge_fields = knowledgeFields
