# 04: Record a journal in the dashboard

**What to build:** The owner records a new voice journal in the browser and sends it through the same reliable processing and playback flow as an uploaded file.

**Blocked by:** 03: Upload and replay a voice journal.

**Status:** ready-for-agent

- [ ] Recording controls let the owner start, stop, review, and submit a recording, with a clear response when microphone access is denied or unavailable.
- [ ] A submitted recording survives reload, receives a transcript and processing state, and is playable as the original audio.
- [ ] Canceling before submission does not create a journal; retry after processing failure preserves the submitted recording.
- [ ] Browser-level verification covers the main recording path and a permission failure.
