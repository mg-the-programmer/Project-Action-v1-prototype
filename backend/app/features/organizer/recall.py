"""Bounded, source-backed hybrid recall of the current Action workspace."""
from __future__ import annotations

import asyncio
import math
import re
import unicodedata
from collections import Counter

from ...core.errors import InputError
from ...core.logging import diagnostic, failure_details
from .assistance import AssistanceEvidence, assistance_text, eligible_sources
from .evidence import evidence_exists, evidence_source, owner_entry_source, passage_start

SEMANTIC_TIMEOUT = 45
WITHHELD = '[Memory withheld from assistance]'
STOP_WORDS = frozenset('''a an and are as at be been being but by can could did do does for from
    had has have how i if in into is it its me my of on or our should so some than that the their
    them there these they this to us was we were what when where which who why will with would
    you your'''.split())


def _terms(text):
    # Keep combining marks attached to Tamil and other Unicode words.
    words = ''.join(c if c.isalnum() or unicodedata.category(c).startswith('M') else ' '
                    for c in text.casefold()).split()
    return [word for word in words if word not in STOP_WORDS]


def recall_passages(text):
    """Exact Unicode slices; never embed or return the withheld placeholder."""
    for part in text.split(WITHHELD):
        start = 0
        while start < len(part):
            end = min(start + 1200, len(part))
            if end < len(part):
                boundary = max(part.rfind(' ', start + 800, end), part.rfind('\n', start + 800, end))
                if boundary > start:
                    end = boundary
            quote = part[start:end].strip()
            if quote:
                yield quote
            if end == len(part):
                break
            start = end - 180


def _provenance(state, value):
    if not value:
        return None
    strings = [v for v in value.values() if isinstance(v, str)]
    strings.extend(text for values in value.values() if isinstance(values, list) for text in values if isinstance(text, str))
    # Keep provenance exact, or omit it if its metadata itself names a withheld example.
    return value if all(assistance_text(state, text) == text for text in strings) else None


def _documents(prepared, state):
    documents = []
    sources = {s['id']: s for s in prepared.sources}
    originals = {s['id']: s for s in state['sources']}
    for source in prepared.sources:
        metadata = dict(id=source['id'], kind=source['type'], title=source['title'], status=source['status'],
                        createdAt=source['createdAt'], origin=source['origin'])
        for key in ('recordedAt',):
            if key in source:
                metadata[key] = source[key]
        provenance = _provenance(state, source.get('provenance'))
        if provenance:
            metadata['provenance'] = provenance
        documents.append(dict(record=metadata, text=source['text'], field='text', evidence=source,
                              sourceId=source['id'], sourceVersion=source.get('sourceVersion', 1)))
        for note in source.get('additionalNotes', []):
            documents.append(dict(record=metadata, text=note['text'], field='additional_note', evidence=source,
                                  sourceId=source['id'], sourceVersion=source.get('sourceVersion', 1),
                                  noteId=note['id'], noteProvenance=_provenance(state, note.get('provenance'))))
    for item in prepared.items:
        source_id = item.get('sourceId')
        if source_id:
            if source_id not in sources:
                continue
            original = evidence_source(originals[source_id], item.get('sourceVersion'))
            safe = eligible_sources({**state, 'sources': [original]})
            if not safe or not evidence_exists(safe[0]['text'], item.get('quote')):
                continue
            evidence = safe[0]
            match = re.search(r'\s+'.join(re.escape(word) for word in item['quote'].split()), evidence['text'])
            if match is None:
                continue
            text, field = match.group(), 'text'
        else:
            evidence = owner_entry_source(item)
            text, field = evidence['text'], 'owner_entry'
        metadata = dict(id=item['id'], kind='persona' if item['kind'] == 'belief' else item['kind'],
                        title=item['title'], description=item['description'][:800], status=item['status'],
                        createdAt=item['createdAt'])
        provenance = _provenance(state, item.get('provenance'))
        if provenance:
            metadata['provenance'] = provenance
        documents.append(dict(record=metadata, text=text, field=field, evidence=evidence,
                              sourceId=source_id, sourceVersion=evidence.get('sourceVersion', 1)))
    return documents


def _candidates(documents):
    candidates = []
    for doc in documents:
        title = doc['record']['title'].replace(WITHHELD, '')
        description = doc['record'].get('description', '').replace(WITHHELD, '')
        for quote in recall_passages(doc['text']):
            candidates.append(dict(id=str(len(candidates)), document=doc, quote=quote,
                                   text='\n'.join([title, description, quote])))
    return candidates


def _lexical(query, candidates):
    terms = set(_terms(query))
    counts = [Counter(_terms(c['text'])) for c in candidates]
    frequencies = Counter(term for count in counts for term in terms if term in count)
    average = sum(sum(count.values()) for count in counts) / max(1, len(counts)) or 1
    scores = {}
    for candidate, count in zip(candidates, counts):
        score, length = 0, sum(count.values())
        for term in terms & count.keys():
            inverse = math.log(1 + (len(counts) - frequencies[term] + .5) / (frequencies[term] + .5))
            frequency = count[term]
            score += inverse * frequency * 2.2 / (frequency + 1.2 * (.25 + .75 * length / average))
        if score:
            scores[candidate['id']] = score / (score + 2)
    return scores


def _result(candidate, score, lexical, semantic, query):
    doc, record = candidate['document'], candidate['document']['record']
    source_id, version = doc['sourceId'], doc['sourceVersion']
    citation = dict(recordId=record['id'], field=doc['field'], quote=candidate['quote'])
    if source_id:
        citation.update(sourceId=source_id, sourceVersion=version,
                        sourceTitle=doc['evidence']['title'], href=f'/journals?id={source_id}&version={version}')
        if doc['field'] == 'text':
            start = passage_start(doc['evidence'], candidate['quote'])
            if start is not None:
                citation['startSeconds'] = start
                if doc['evidence'].get('audioFile'):
                    citation['audio'] = f'/api/sources/{source_id}/audio'
        if doc.get('noteId'):
            citation['noteId'] = doc['noteId']
            if doc.get('noteProvenance'):
                citation['provenance'] = doc['noteProvenance']
    else:
        path = {'project': 'projects', 'idea': 'projects', 'task': 'projects', 'persona': 'persona',
                'goal': 'direction', 'example': 'examples', 'achievement': 'achievements', 'happy': 'happy-mornings'}.get(record['kind'], 'learnings')
        citation['href'] = f"/{path}?id={record['id']}"
    return dict(**record, score=round(score, 6), evidence=citation,
                matchedBy=[name for name, value in [('keyword', lexical), ('semantic', semantic)] if value],
                matchedTerms=sorted(set(_terms(query)) & set(_terms(candidate['text'])))[:20],
                scores=dict(keyword=round(lexical, 6), semantic=round(semantic, 6)))


class Recall:
    def __init__(self, store, provider):
        self.store, self.provider = store, provider
        self.assistance = AssistanceEvidence(store)

    async def context(self, query, limit=3):
        if not isinstance(query, str) or not query.strip() or len(query) > 8000:
            raise InputError('Describe the current topic in 1 to 8,000 characters.')
        if isinstance(limit, bool) or not isinstance(limit, int) or not 1 <= limit <= 10:
            raise InputError('Choose a recall limit between 1 and 10.')
        prepared = self.assistance.prepare_recall()
        state = self.store.read()
        prepared.require_current(state)
        candidates = _candidates(_documents(prepared, state))
        lexical, semantic = _lexical(query, candidates), {}
        configured = bool(self.provider.configured)
        method, warning = 'keyword', None
        if configured and candidates:
            try:
                with prepared.requests(self.store.read):
                    async with asyncio.timeout(SEMANTIC_TIMEOUT):
                        rankings = await self.provider.rank(query, [{'id': c['id'], 'text': c['text']} for c in candidates])
                valid = {c['id'] for c in candidates}
                for ranking in rankings:
                    identifier, score = ranking.get('id'), ranking.get('score')
                    if identifier in valid and isinstance(score, (int, float)) and not isinstance(score, bool) and math.isfinite(score) and .32 <= score <= 1:
                        semantic[identifier] = max(score, semantic.get(identifier, 0))
                method = 'hybrid'
            except InputError:
                raise
            except Exception as error:
                semantic.clear()
                diagnostic('recall.fallback', **failure_details(error))
                warning = 'Semantic recall is unavailable; using keyword matches. Meaning-only and cross-language connections may be missed.'
        elif not configured:
            warning = 'Semantic recall is not configured; using keyword matches. Meaning-only and cross-language connections may be missed.'
        # Consent, corrections, source versions and annotations must still match after any provider await.
        prepared.require_current(self.store.read())
        ranked = []
        for candidate in candidates:
            key = candidate['id']
            lex, sem = lexical.get(key, 0), semantic.get(key, 0)
            if not (lex or sem):
                continue
            score = .35 * lex + .65 * sem if method == 'hybrid' else lex
            ranked.append(_result(candidate, score, lex, sem, query))
        ranked.sort(key=lambda r: (r['score'], r['kind'] in ('note', 'journal'), r['status'] == 'confirmed', r['createdAt'], r['id']), reverse=True)
        groups = {}
        for record in ranked:
            evidence = record['evidence']
            group = (evidence.get('sourceId', record['id']), evidence.get('sourceVersion'))
            if group not in groups:
                groups[group] = record
                record['relatedRecordIds'] = []
            elif record['id'] != groups[group]['id'] and record['id'] not in groups[group]['relatedRecordIds'] and len(groups[group]['relatedRecordIds']) < 10:
                groups[group]['relatedRecordIds'].append(record['id'])
        coverage = dict(method=method, semanticConfigured=configured, sources=len(prepared.sources),
                        confirmedFindings=len(prepared.items), passages=len(candidates))
        if warning:
            coverage['warning'] = warning
        diagnostic('recall.selected', method=method, sourceCount=len(prepared.sources),
                   passageCount=len(candidates), matchCount=len(groups))
        return dict(query=query, results=list(groups.values())[:limit], total=len(groups),
                    revision=prepared.revision, coverage=coverage)
