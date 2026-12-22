"""Exercise real memory ranking against the provider's input limits and failures."""
import asyncio
import json

import httpx
import tiktoken

from backend.app.features.organizer.memory import ConfiguredMemory, Memory

ENCODING = tiktoken.get_encoding('cl100k_base')


def test_long_tamil_memories_stay_semantic_and_preserve_the_tail():
    requests = []
    text = 'தமிழில் ஒரு நினைவுப் பதிவு. ' * 950 + ' TAIL_MARKER'

    def transport(request):
        body = json.loads(request.content)
        requests.append(body)
        lengths = [len(ENCODING.encode(t, disallowed_special=())) for t in body['input']]
        if max(lengths) > 8192 or sum(lengths) > 300000:
            return httpx.Response(400, json={'error': {'message': "Invalid 'input[0]': maximum input length is 8192 tokens."}})
        return httpx.Response(200, json={'data': [
            {'index': i, 'embedding': [1., 0.] if 'TAIL_MARKER' in t else [0., 1.]}
            for i, t in enumerate(body['input'])]})

    provider = ConfiguredMemory(httpx.MockTransport(transport), {'OPENAI_API_KEY': 'test-key'})
    provider.translations['TAIL_MARKER'] = ['TAIL_MARKER']
    result = asyncio.run(Memory(None, provider).select('TAIL_MARKER', [{'id': 'old', 'text': text}]))
    assert result == {'ids': ['old'], 'method': 'semantic memory'}
    sent = [t for body in requests for t in body['input'] if t != 'TAIL_MARKER']
    assert ''.join(sent) == text
    assert all('\ufffd' not in t for t in sent)
    before = len(requests)
    asyncio.run(provider.rank('TAIL_MARKER', [{'id': 'old', 'text': text}]))
    assert len(requests) == before


def test_memory_batches_respect_the_combined_token_limit():
    requests = []

    def transport(request):
        body = json.loads(request.content)
        requests.append(body)
        counts = [len(ENCODING.encode(t, disallowed_special=())) for t in body['input']]
        assert max(counts) <= 8192
        assert sum(counts) <= 300000
        return httpx.Response(200, json={'data': [
            {'index': i, 'embedding': [1., 0.]} for i in range(len(counts))]})

    provider = ConfiguredMemory(httpx.MockTransport(transport), {'OPENAI_API_KEY': 'test-key'})
    provider.translations['garden'] = ['garden']
    candidates = [{'id': str(i), 'text': f'{i} ' + 'a ' * 7900} for i in range(45)]
    result = asyncio.run(Memory(None, provider).select('garden', candidates))
    assert result['method'] == 'semantic memory'
    assert len(result['ids']) == 45
    assert len(requests) >= 2


def test_embedding_failure_records_safe_cause_and_fallback(caplog):
    def transport(request):
        return httpx.Response(400, headers={'x-request-id': 'req_test123'}, json={'error': {
            'code': None, 'param': None,
            'message': "Invalid 'input[0]': maximum input length is 8192 tokens. PRIVATE_JOURNAL test-secret"}})

    provider = ConfiguredMemory(httpx.MockTransport(transport), {'OPENAI_API_KEY': 'test-secret'})
    provider.translations['garden'] = ['garden']
    with caplog.at_level('INFO', logger='uvicorn.error'):
        result = asyncio.run(Memory(None, provider).select('garden', [{'id': 'old', 'text': 'garden PRIVATE_JOURNAL'}]))
    assert result['method'] == 'word matches'
    events = [json.loads(r.message) for r in caplog.records if r.name == 'uvicorn.error']
    failed = next(e for e in events if e['event'] == 'provider.failed')
    assert failed['reason'] == 'input_too_long'
    assert failed['httpStatus'] == 400
    assert failed['providerRequestId'] == 'req_test123'
    assert any(e['event'] == 'memory.fallback' for e in events)
    assert 'PRIVATE_JOURNAL' not in caplog.text and 'test-secret' not in caplog.text
