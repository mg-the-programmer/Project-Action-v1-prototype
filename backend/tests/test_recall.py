"""Recall relevance, verbatim evidence and consent without network or personal data."""
import asyncio
import json
from contextlib import closing
from types import SimpleNamespace

import pytest
import httpx

from backend.app.core.errors import InputError
from backend.app.features.organizer.recall import Recall
from backend.app.features.organizer.store import Store


def source(identifier, text, **extra):
    return dict(id=identifier, title='Reflection', type='journal', origin='historical',
                text=text, digest=identifier, createdAt='2026-10-01', status='ready',
                sourceVersion=1, segments=[]) | extra


def item(identifier, **extra):
    return dict(id=identifier, kind='learning', title='A takeaway', description='A saved interpretation',
                status='confirmed', history=[], createdAt='2026-10-01', quote='') | extra


def test_keyword_recall_finds_long_tail_and_groups_derived_findings(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            passage = 'Orbital   rendezvous depends on a shared reference frame.'
            text = 'An ordinary unrelated sentence. ' * 300 + passage
            def seed(state):
                state['sources'] = [source('old', text), source('new', 'Orbital pictures.', createdAt='2026-11-01')]
                state['items'] = [item('derived', sourceId='old', sourceVersion=1, quote='Orbital rendezvous depends on a shared reference frame.')]
            store.update(seed)
            before = store.read()
            result = await Recall(store, SimpleNamespace(configured=False)).context('orbital rendezvous', 3)
            assert result['results'][0]['evidence']['sourceId'] == 'old'
            assert result['total'] == 2
            assert len([r for r in result['results'] if r['evidence']['sourceId'] == 'old']) == 1
            evidence = result['results'][0]['evidence']
            assert evidence['quote'] in text and passage in evidence['quote']
            assert evidence['sourceVersion'] == 1
            assert result['coverage']['method'] == 'keyword'
            assert 'not configured' in result['coverage']['warning']
            assert store.read() == before
    asyncio.run(run())


def test_annotations_are_separate_searchable_evidence_even_without_a_transcript(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['sources'].append(source('voice', '', additionalNotes=[
                dict(id='annotation', at='2026-11-01', text='Use a bicycle constraint for the experiment.',
                     provenance={'client': 'ChatGPT'}, history=[{'text': 'Obsolete wording'}])])))
            result = await Recall(store, SimpleNamespace(configured=False)).context('bicycle constraint')
            record = result['results'][0]
            assert record['evidence']['field'] == 'additional_note'
            assert record['evidence']['noteId'] == 'annotation'
            assert record['evidence']['provenance'] == {'client': 'ChatGPT'}
            assert 'Obsolete wording' not in json.dumps(result)
            assert (await Recall(store, SimpleNamespace(configured=False)).context('Obsolete'))['results'] == []
    asyncio.run(run())


def test_semantic_synonyms_and_tamil_have_verbatim_evidence(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            text = 'குறைந்த வசதிகளுடன் அதிகமாக முயற்சி செய்தேன்.'
            store.update(lambda state: state['sources'].extend([source('tamil', text), source('other', 'The garden grew.')]))
            class Ranking:
                configured = True
                async def rank(self, query, candidates):
                    return [dict(id=c['id'], score=.9) for c in candidates if text in c['text']]
            result = await Recall(store, Ranking()).context('scarcity encourages experimentation')
            assert result['results'][0]['id'] == 'tamil'
            assert result['results'][0]['evidence']['quote'] == text
            assert result['results'][0]['matchedBy'] == ['semantic']
            assert result['coverage']['method'] == 'hybrid'
            assert 'warning' not in result['coverage']
            assert (await Recall(store, SimpleNamespace(configured=False)).context(text))['results'][0]['id'] == 'tamil'
    asyncio.run(run())


def test_both_keyword_and_semantic_candidates_survive_hybrid_fusion(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['sources'].extend([
                source('keyword', 'Spacewalk maintenance.'), source('semantic', 'Repairing a station in orbit.')]))
            class Ranking:
                configured = True
                async def rank(self, query, candidates):
                    return [dict(id=c['id'], score=.9) for c in candidates if 'station' in c['text']]
            result = await Recall(store, Ranking()).context('spacewalk')
            assert {r['id'] for r in result['results']} == {'keyword', 'semantic'}
            assert result['results'][0]['id'] == 'semantic'
            assert {tuple(r['matchedBy']) for r in result['results']} == {('keyword',), ('semantic',)}
    asyncio.run(run())


def test_configured_provider_is_used_and_reuses_translation_and_embedding_caches(tmp_path, monkeypatch):
    from backend.app.features.organizer import memory
    # Small fixtures exercise the provider wiring/cache; token-limit tests own the real tokenizer.
    monkeypatch.setattr(memory, '_encoding', lambda: SimpleNamespace(encode=lambda text, **kwargs: list(text)))
    requests = []
    def transport(request):
        requests.append(request.url.path)
        body = json.loads(request.content)
        if request.url.path.endswith('/chat/completions'):
            return httpx.Response(200, json={'choices': [{'message': {'content': json.dumps({'queries': ['creative block', 'creative block']})}}]})
        return httpx.Response(200, json={'data': [dict(index=i, embedding=[1., 0.] if text == 'creative block' or 'less gear' in text else [0., 1.])
                                                 for i, text in enumerate(body['input'])]})
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['sources'].extend([
                source('related', 'With less gear, I played and experimented.'), source('other', 'The garden grew.')]))
            provider = memory.ConfiguredMemory(httpx.MockTransport(transport), {'OPENAI_API_KEY': 'test-key'})
            recall = Recall(store, provider)
            first = await recall.context('creative block')
            assert first['results'][0]['id'] == 'related'
            assert first['results'][0]['matchedBy'] == ['semantic']
            assert requests == ['/v1/chat/completions', '/v1/embeddings']
            assert await recall.context('creative block') == first
            assert len(requests) == 2
    asyncio.run(run())


def test_recall_excludes_unreviewed_hidden_dismissed_and_withheld_evidence(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            def seed(state):
                state['sources'] = [source('shared', 'PRIVATE picnic. A shared garden.', provenance={'client': 'ChatGPT', 'chat_title': 'PRIVATE picnic.'}, additionalNotes=[
                    dict(id='note', at='2026-11-01', text='PRIVATE picnic. Some seedlings.')]),
                    source('hidden-source', 'PRIVATE hidden.', hidden=True)]
                state['items'] = [item('suggested', status='suggested', description='PRIVATE proposed'),
                                  item('dismissed', status='dismissed', description='PRIVATE rejected'),
                                  item('hidden', hidden=True, description='PRIVATE hidden'),
                                  item('excluded', kind='example', event='PRIVATE picnic.', reuseEligible=False),
                                  item('allowed', description='A shared garden.')]
            store.update(seed)
            class InspectingRanking:
                configured = True
                async def rank(self, query, candidates):
                    payload = json.dumps(candidates)
                    assert 'PRIVATE' not in payload and '[Memory withheld' not in payload
                    return [dict(id=c['id'], score=.8) for c in candidates]
            result = await Recall(store, InspectingRanking()).context('garden')
            assert 'PRIVATE' not in json.dumps(result)
            assert {r['id'] for r in result['results']} <= {'shared', 'allowed'}
    asyncio.run(run())


def test_owner_entered_findings_link_to_their_actual_collection(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['items'].append(item('project', kind='project', title='Orchard project')))
            result = await Recall(store, SimpleNamespace(configured=False)).context('orchard')
            assert result['results'][0]['evidence']['field'] == 'owner_entry'
            assert result['results'][0]['evidence']['href'] == '/projects?id=project'
    asyncio.run(run())


@pytest.mark.parametrize('change', ['transcript', 'annotation', 'permission', 'source_hidden'])
def test_corrections_and_consent_changes_during_ranking_reject_stale_evidence(tmp_path, change):
    async def run():
        with closing(Store(tmp_path)) as store:
            def seed(state):
                state['sources'] = [source('old', 'The garden grew.', additionalNotes=[
                    dict(id='note', at='2026-11-01', text='A garden annotation.')])]
                state['items'] = [item('example', kind='example', event='The garden grew.')]
            store.update(seed)
            class ChangingRanking:
                configured = True
                async def rank(self, query, candidates):
                    def edit(state):
                        if change == 'transcript':
                            state['sources'][0]['text'] = 'A corrected transcript.'
                        elif change == 'annotation':
                            state['sources'][0]['additionalNotes'][0]['text'] = 'A corrected annotation.'
                        elif change == 'source_hidden':
                            state['sources'][0]['hidden'] = True
                        else:
                            state['items'][0]['reuseEligible'] = False
                    store.update(edit)
                    return [dict(id=c['id'], score=.9) for c in candidates]
            with pytest.raises(InputError, match='changed during analysis'):
                await Recall(store, ChangingRanking()).context('garden')
    asyncio.run(run())


def test_preserved_version_and_audio_timestamp_point_to_actual_evidence(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            def seed(state):
                state['sources'] = [source('voice', 'I grow herbs.', sourceVersion=2, audioFile='audio.m4a',
                    versions=[dict(version=1, text='I grew orchids.', segments=[dict(text='I grew orchids.', start=12.5, end=15)])])]
                state['items'] = [item('earlier', sourceId='voice', sourceVersion=1, quote='I grew orchids.')]
            store.update(seed)
            result = await Recall(store, SimpleNamespace(configured=False)).context('orchids')
            evidence = result['results'][0]['evidence']
            assert evidence['sourceVersion'] == 1 and 'version=1' in evidence['href']
            assert evidence['quote'] == 'I grew orchids.'
            assert evidence['startSeconds'] == 12.5 and evidence['audio'].endswith('/voice/audio')
    asyncio.run(run())


def test_semantic_failure_falls_back_without_leaking_provider_error(tmp_path, caplog):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['sources'].append(source('garden', 'A shared garden.')))
            class FailingRanking:
                configured = True
                async def rank(self, query, candidates):
                    raise RuntimeError('PRIVATE_PROVIDER_RESPONSE secret-key')
            result = await Recall(store, FailingRanking()).context('garden')
            assert result['results'][0]['id'] == 'garden'
            assert result['coverage']['method'] == 'keyword' and 'unavailable' in result['coverage']['warning']
            assert 'PRIVATE_PROVIDER_RESPONSE' not in json.dumps(result) + caplog.text
            assert 'secret-key' not in json.dumps(result) + caplog.text
    asyncio.run(run())


def test_semantic_deadline_falls_back_and_empty_queries_do_not_match_everything(tmp_path, monkeypatch):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['sources'].append(source('garden', 'A shared garden.')))
            class SlowRanking:
                configured = True
                async def rank(self, query, candidates):
                    await asyncio.Event().wait()
            monkeypatch.setattr('backend.app.features.organizer.recall.SEMANTIC_TIMEOUT', .001)
            recall = Recall(store, SlowRanking())
            result = await recall.context('garden')
            assert result['results'][0]['id'] == 'garden' and result['coverage']['method'] == 'keyword'
            assert (await Recall(store, SimpleNamespace(configured=False)).context('unrelated quasar'))['results'] == []
            for query, limit in [('', 3), ('  ', 3), ('x' * 8001, 3), ('garden', 0), ('garden', 11), ('garden', True)]:
                with pytest.raises(InputError):
                    await recall.context(query, limit)
    asyncio.run(run())


def test_malformed_semantic_rankings_do_not_leak_partial_semantic_matches(tmp_path):
    async def run():
        with closing(Store(tmp_path)) as store:
            store.update(lambda state: state['sources'].append(source('garden', 'The garden grew.')))
            class MalformedRanking:
                configured = True
                async def rank(self, query, candidates):
                    return [dict(id=candidates[0]['id'], score=.9), None]
            result = await Recall(store, MalformedRanking()).context('unrelated quasar')
            assert result['results'] == []
            assert result['coverage']['method'] == 'keyword' and 'unavailable' in result['coverage']['warning']
    asyncio.run(run())
