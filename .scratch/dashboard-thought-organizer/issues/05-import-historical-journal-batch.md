# 05: Import and retry a historical journal batch

**What to build:** The owner imports older recordings together and follows each recording and the whole batch through transcription and indexing.

**Blocked by:** 03: Upload and replay a voice journal.

**Status:** ready-for-agent

- [ ] A batch accepts multiple old recordings, including an already ingested one, and reports pending, processing, complete, and failed counts plus each recording's state.
- [ ] Reimporting the same source or retrying a failed item preserves the original audio and transcript and avoids duplicate journals.
- [ ] An item that yields no suggestion still remains searchable and independently playable.
- [ ] Tests cover a mixed successful, failed, and previously ingested batch and its retry path.
