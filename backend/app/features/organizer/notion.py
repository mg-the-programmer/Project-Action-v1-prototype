"""Read-only selected Notion sync with paginated, excluded destination checks."""
import os
import asyncio
import re
from urllib.parse import quote
import httpx
from .knowledge import now


def notion_id(value):
    if isinstance(value, str) and re.fullmatch(r'(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})', value.strip(), re.I):
        return value.strip().replace('-', '').lower()


def _initial():
    return {'selected': [], 'syncOnOpen': True, 'busy': False}


def _plain(rich):
    return ''.join(part.get('plain_text') if isinstance(part.get('plain_text'), str) else part.get('text', {}).get('content', '') for part in rich if isinstance(part, dict)) if isinstance(rich, list) else ''


class ConfiguredNotion:
    def __init__(self, transport=None, env=None):
        self.env = os.environ if env is None else env
        self.transport = transport
        self.configured = bool(self.env.get('NOTION_API_KEY') or self.env.get('NOTION_TOKEN'))
        self.excludedIds = [i for key in ['NOTION_DATA_SOURCE_ID',
                                          'NOTION_PUBLISHED_DATABASE_ID'] if (i := notion_id(self.env.get(key)))]

    async def _request(self, path, body=None):
        from .service import InputError
        if not self.configured:
            raise InputError(
                'Configure the server-side Notion integration and share selected pages with it before syncing.')
        async with asyncio.timeout(30):
            async with httpx.AsyncClient(transport=self.transport, timeout=30, follow_redirects=False) as client:
                response = await client.request('POST' if body is not None else 'GET', 'https://api.notion.com/v1/'+path, headers={'Authorization': 'Bearer '+(self.env.get('NOTION_API_KEY') or self.env.get('NOTION_TOKEN')), 'Notion-Version': '2025-09-03', 'Content-Type': 'application/json'}, json=body)
            if not response.is_success:
                raise InputError(
                    f"Notion could not read a selected source (HTTP {response.status_code}). Check the integration's read access and selected IDs, then sync again.")
            return response.json()

    async def getPage(self, id): return await self._request('pages/'+id)
    async def getDatabase(self, id): return await self._request('databases/'+id)
    async def getDataSource(self, id): return await self._request('data_sources/'+id)

    async def queryDataSource(self, id, cursor=None): return await self._request(
        'data_sources/'+id+'/query', {'page_size': 100, 'result_type': 'page', **({'start_cursor': cursor} if cursor else {})})
    async def getBlockChildren(self, id, cursor=None): return await self._request(
        'blocks/'+quote(id, safe='')+'/children?page_size=100'+('&start_cursor='+quote(cursor, safe='') if cursor else ''))


class NotionSync:
    def __init__(self, store, organizer, provider):
        self.store, self.organizer, self.provider = store, organizer, provider

    def status(self):
        return {**self.store.read().get('notion', _initial()), 'configured': self.provider.configured, 'excludedIds': getattr(self.provider, 'excludedIds', [])}

    def select(self, patch):
        from .service import InputError
        if self.status()['busy']:
            raise InputError(
                'Wait for the current Notion sync to finish before changing sources.', 409)
        if not isinstance(patch, dict):
            raise InputError('Select up to 30 Notion page, data source or database IDs.')
        selected = patch.get('selected')
        if 'selected' in patch and (not isinstance(selected, list) or len(selected) > 30 or any(not isinstance(e, dict) or not notion_id(e.get('id')) or e.get('type') not in ['page', 'data_source', 'database'] for e in selected)):
            raise InputError('Select up to 30 Notion page, data source or database IDs.')
        if 'syncOnOpen' in patch and not isinstance(patch['syncOnOpen'], bool):
            raise InputError('Choose whether Notion syncs when the workspace opens.')
        normalized = [{'id': notion_id(e['id']), 'type': e['type']}
                      for e in selected] if selected is not None else None
        if normalized and any(e['id'] in getattr(self.provider, 'excludedIds', []) for e in normalized):
            raise InputError('The published-ideas destination is excluded from Notion input.')
        if normalized and len({e['type']+':'+e['id'] for e in normalized}) != len(normalized):
            raise InputError('Choose each Notion source only once.')

        def save(state):
            settings = state.setdefault('notion', _initial())
            if normalized is not None:
                settings['selected'] = normalized
            if 'syncOnOpen' in patch:
                settings['syncOnOpen'] = patch['syncOnOpen']
            settings.pop('error', None)
        self.store.update(save)
        return self.status()

    def queue(self, on_open=False):
        from .service import InputError
        settings = self.status()
        if on_open and (not settings['syncOnOpen'] or not settings['selected'] or not settings['configured']) or settings['busy']:
            return {'queued': False, **settings}
        if not settings['configured']:
            raise InputError(
                'Configure the server-side Notion integration and share selected pages with it before syncing.')
        if not settings['selected']:
            raise InputError(
                'Choose at least one Notion page, data source or database before syncing.')

        def mark(state):
            record = state.setdefault('notion', _initial())
            record.update(busy=True, lastAttempt=now())
            record.pop('error', None)
        self.store.update(mark)
        self.organizer.enqueue('notion-sync', lambda: self.run(settings['selected']))
        return {'queued': True, **self.status()}

    async def _list(self, read):
        from .service import InputError
        all, seen, cursor = [], set(), None
        while True:
            page = await read(cursor)
            if not isinstance(page.get('results'), list) or not isinstance(page.get('has_more'), bool) or page.get('request_status', {}).get('type') == 'incomplete':
                raise InputError(
                    'Notion returned an incomplete source list. Narrow the selected sources and sync again.')
            all.extend(page['results'])
            if len(all) > 10000 or len(seen) >= 100:
                raise InputError(
                    'This Notion selection is too large. Select smaller sources and sync again.')
            if not page['has_more']:
                return all
            cursor = page.get('next_cursor')
            if not cursor or cursor in seen:
                raise InputError(
                    'Notion pagination could not finish. Your saved notes are preserved; sync again.')
            seen.add(cursor)

    async def _blocks(self, id, visited=None, depth=0):
        from .service import InputError
        visited = set() if visited is None else visited
        if id in visited or depth > 32:
            raise InputError(
                'A Notion block tree could not be read completely. Your saved note is preserved.')
        visited.add(id)
        lines = []
        for block in await self._list(lambda cursor: self.provider.getBlockChildren(id, cursor)):
            if block['type'] == 'unsupported':
                raise InputError(
                    'Notion returned unsupported blocks. The saved note is preserved; convert those blocks into supported text in Notion before syncing.')
            content = block.get(block['type'], {})
            text = _plain(content.get('rich_text'))
            if text:
                lines.append(text)
            if block['type'] == 'table_row' and isinstance(content.get('cells'), list):
                lines.append(' | '.join(_plain(c) for c in content['cells']))
            if block['type'] in ['child_page', 'child_database'] and isinstance(content.get('title'), str):
                lines.append(content['title'])
            caption = _plain(content.get('caption'))
            if caption:
                lines.append(caption)
            for key in ['expression', 'url']:
                if isinstance(content.get(key), str):
                    lines.append(content[key])
            if block.get('has_children'):
                lines.extend(await self._blocks(block['id'], visited, depth+1))
        visited.remove(id)
        return lines

    async def _excluded(self, page, ancestors=None):
        from .service import InputError
        ancestors = set() if ancestors is None else ancestors
        excluded = set(getattr(self.provider, 'excludedIds', []))
        if page.get('archived') or page.get('in_trash') or notion_id(page.get('id')) in excluded:
            return True
        if page['id'] in ancestors or len(ancestors) >= 32:
            raise InputError(
                'A Notion page parent could not be checked. Your saved notes are preserved.')
        ancestors.add(page['id'])
        parent = page.get('parent')
        if not isinstance(parent, dict):
            raise InputError(
                'Notion did not provide a page parent. Its output exclusion could not be checked.')
        type = parent.get('type')
        if type == 'workspace':
            return False
        if type == 'page_id':
            id = notion_id(parent.get('page_id'))
            if not id:
                raise InputError('Notion returned an invalid page parent.')
            return id in excluded or await self._excluded(await self.provider.getPage(id), ancestors)
        if type == 'data_source_id':
            id = notion_id(parent.get('data_source_id'))
            if not id:
                raise InputError('Notion returned an invalid data source parent.')
            if id in excluded:
                return True
            source = await self.provider.getDataSource(id)
            database = notion_id(source.get('parent', {}).get('database_id'))
            if not database:
                raise InputError("Notion did not provide this data source's database parent.")
            return database in excluded
        if type == 'database_id':
            id = notion_id(parent.get('database_id'))
            if not id:
                raise InputError('Notion returned an invalid database parent.')
            if id in excluded:
                return True
            database = await self.provider.getDatabase(id)
            return any(notion_id(s.get('id')) in excluded for s in database['data_sources'])
        raise InputError('This Notion parent type cannot be checked safely. Select another source.')

    async def run(self, selected):
        from .service import InputError, Upload
        try:
            summary = {'imported': 0, 'updated': 0, 'unchanged': 0, 'excluded': 0}
            pages, data_sources = {}, set()
            excluded = getattr(self.provider, 'excludedIds', [])
            for selection in selected:
                if selection['id'] in excluded:
                    summary['excluded'] += 1
                    continue
                if selection['type'] == 'page':
                    page = await self.provider.getPage(selection['id'])
                    if notion_id(page.get('id')) != selection['id']:
                        raise InputError(
                            'Notion returned a page identity different from the selected source. Check its ID and read access, then sync again.')
                    pages[selection['id']] = page
                elif selection['type'] == 'data_source':
                    data_sources.add(selection['id'])
                else:
                    database = await self.provider.getDatabase(selection['id'])
                    if not isinstance(database.get('data_sources'), list):
                        raise InputError("Notion did not return this database's data sources.")
                    for source in database['data_sources']:
                        id = notion_id(source.get('id'))
                        if not id:
                            raise InputError('Notion returned an invalid data source identity.')
                        data_sources.add(id)
            for id in data_sources:
                if id in excluded:
                    summary['excluded'] += 1
                    continue
                source = await self.provider.getDataSource(id)
                parent_id = notion_id(source.get('parent', {}).get('database_id'))
                if not parent_id:
                    raise InputError("Notion did not return this data source's parent database.")
                if parent_id in excluded:
                    summary['excluded'] += 1
                    continue
                for page in await self._list(lambda cursor: self.provider.queryDataSource(id, cursor)):
                    page_id = notion_id(page.get('id'))
                    if page.get('object') != 'page' or not page_id:
                        raise InputError(
                            'Notion returned a source without a readable page identity.')
                    pages[page_id] = page
            for page in pages.values():
                if not notion_id(page.get('id')) or page.get('object') != 'page':
                    raise InputError('Notion returned an invalid selected page.')
                if await self._excluded(page):
                    summary['excluded'] += 1
                    continue
                title = next((t for p in page.get('properties', {}).values() if p.get(
                    'type') == 'title' and (t := _plain(p.get('title')))), 'Untitled Notion note')
                text = '\n\n'.join(await self._blocks(page['id']))
                existing = next((s for s in self.store.read()['sources'] if s.get(
                    'notionPageId') == notion_id(page['id'])), None)
                result = await self.organizer.upload([Upload(notion_id(page['id'])+'.md', 'text/markdown', f'# {title}\n\n{text}'.encode())], 'historical', None, 'Selected Notion sync')
                summary['unchanged' if result['duplicates']
                        else 'updated' if existing else 'imported'] += 1

                def update(state):
                    source = next(s for s in state['sources']
                                  if s['id'] == result['sources'][0]['id'])
                    if not source.get('recordedAt') and isinstance(page.get('created_time'), str):
                        source['recordedAt'] = page['created_time']
                    if isinstance(page.get('last_edited_time'), str):
                        source['notionLastEditedAt'] = page['last_edited_time']
                    source['notionLastSyncedAt'] = now()
                self.store.update(update)

            def done(state):
                state['notion'].update(busy=False, lastSuccess=now(), summary=summary)
                state['notion'].pop('error', None)
            self.store.update(done)
        except Exception as error:
            message = error.message if isinstance(
                error, InputError) else 'Notion sync could not complete. Your saved notes are preserved; check read access and selected IDs, then sync again.'
            self.store.update(lambda s: s['notion'].update(busy=False, error=message))
