# Unified conversational recall

Status: implemented and verified in-process; commit blocked by read-only Git metadata

## Goal

Expose one primary read-only MCP tool for connecting a conversation topic with the current Action workspace's journals, notes, annotations and confirmed knowledge. Preserve original evidence and make retrieval limitations explicit.

## Behavior

- `recall_context(query, limit=3)` calls `POST /api/recall` through the existing loopback-only API boundary. Query length is 1–8,000 characters; limit is 1–10.
- Rank passage candidates with both keywords (Unicode tokenization, stop-word removal and BM25) and the existing configured semantic memory provider. No new provider or database is introduced.
- Cite exact source passages, source versions, audio start times when available, provenance and separate annotation identities. Confirmed findings retain their description as interpretation and their original passage as evidence.
- Group source-backed results by source/version. Prefer original sources on tied scores, with recency used only to break ties. Bound excerpts and result counts.
- Exclude unreviewed/dismissed/hidden findings, hidden/dismissed sources and examples withheld from assistance. Enforce the prepared-evidence guard before provider requests and after ranking, including annotation edits.
- Fall back to keyword matches if semantic retrieval is unconfigured, fails or exceeds its 45-second budget. Return coverage/warnings rather than claiming semantic recall succeeded.
- Do not generate personal facts, invent connection reasons, persist chat messages, or silently search/import the separate legacy Supabase store. The client explains connections from returned evidence.

## Delivery

The requested initial checkpoint commit could not be created: the session grants read-only access to `.git`, and `git add -A` fails creating `.git/index.lock`. Existing changes are preserved. No permission bypass or alternate Git directory is used.

## Validation

Exercise schema → HTTP → isolated durable workspace, ranking and grouping, non-overlapping semantic/keyword matches, Tamil evidence, annotation recall, preserved versions/audio citations, withdrawn evidence, stale-source rejection, fallback/deadline behavior, validation, local-origin guards and read-only behavior.

Final backend regression result: **176 passed, 1 skipped, 7 deselected**. The run excluded database integration tests, the native uvicorn socket test (sandbox loopback connections fail), the tokenizer diagnostics module (no cached cl100k_base asset and network download unavailable), and the tokenizer-dependent multi-batch consent test. A previous broader attempt reached 175 passes and failed only the native socket test; the final run adds the collection-link test and explicitly deselects that environment-dependent check.

The executor's default Windows asyncio loop hangs creating its socketpair before entering a test coroutine. The final run used a temporary test-only selector loop with no wakeup socket and bounded empty-selector polling. Product runtime code, ASGITransport and MockTransport were unchanged. The configured-provider recall test exercises translation/embedding requests and process-cache reuse with an injected small-fixture tokenizer; it does not claim to validate real token budgets or live model relevance.

Syntax compilation and `git diff --check` passed. After updating a non-reloading backend, restart it; reconnect the `personal-kb` MCP process to load the new tool catalog. No running user services were restarted and no commits were created.
