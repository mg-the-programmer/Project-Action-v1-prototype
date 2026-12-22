# Semantic memory limits and useful application diagnostics

Status: resolved
Type: task

## Request

“Semantic memory is unavailable; using word matches. Cross-language coverage may be incomplete.” Embedding requests return HTTP 400, and backend/frontend logs do not explain what failed.

## Goal and claims

- [x] Long Tamil and mixed-language journal text stays within per-input and combined embedding limits, preserving the full text for ranking. Falsifier: the provider-limit transport rejects a passage/batch, the tail disappears, or semantic selection falls back.
- [x] Failures identify operation, safe cause, status, timing and request correlation. Falsifier: injected embedding failures, internal route exceptions or actual background processing lack the expected diagnostic metadata.
- [x] Successful workspace polling stays quiet while rejected polling remains visible. Falsifier: the real Uvicorn access log emits a successful poll or omits a rejected one.
- [x] Frontend calls emit actionable failure and saved memory degradation events. Falsifier: fetch failure tests lack cause/status/request ID or unchanged polling repeats warnings.
- [x] Journal text, filenames, queries, credentials and raw provider messages remain absent from diagnostics. Falsifier: private markers in regression tests reach application logs.

## Anti-claims

No modification of existing journals, approved knowledge or credentials. No automatic rerun of saved analysis. No claim that extension messaging or Next.js HMR notices caused the embedding failure.

## Answer

The adapter bounded embedding input by 24,000 characters, which exceeds 8,192 tokens for long Tamil text. It also swallowed exceptions at the ranking boundary. A live synthetic sample reproduced HTTP 400 with the provider message `maximum input length is 8192 tokens`; a short sample succeeded.

The adapter now splits complete text at Unicode-safe token boundaries, uses at most 8,000 tokens per passage and 250,000 per batch, caches passage vectors, and ranks each candidate by its strongest passage match. The fixed live synthetic request sent six inputs (32,313 tokens total, maximum 8,000) and returned HTTP 200 with semantic selection.

Backend diagnostic events use the standard logger with timestamp, severity and task-local request IDs inherited by background work. Provider failures classify safe causes without exposing messages. Route errors include exception type and stack locations without exception values or local variables. The frontend sends the same request ID and logs safe request outcomes, including deduplicated warnings for saved memory degradation. Routine successful polling and generic HTTPX INFO lines are suppressed.

## Verification

The targeted regressions passed, including actual Uvicorn access logs and actual queued source work. The complete isolated backend suite and frontend suite, typecheck and production build pass. Live provider reproduction and verification used fictional text only, without changing saved workspace data.

The existing backend listener does not reload automatically. Restart it to activate the changes, then retry affected journal analysis to replace its saved fallback coverage. Live browser console verification is not claimed.
