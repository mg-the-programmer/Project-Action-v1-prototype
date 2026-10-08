# 03: Upload and replay a voice journal

**What to build:** The owner uploads a recording in the dashboard, sees it processed, and can reopen the original audio and transcript after restarting the app.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Upload stores the original recording before transcription and gives the journal a stable identity and durable processing status.
- [ ] The dashboard shows pending, processing, complete, and failed states; retry resumes a failed journal without losing or duplicating the original recording.
- [ ] The owner can inspect the complete transcript beside full-journal playback and open an existing timestamped search result.
- [ ] Tests cover upload, persistence, processing failure and retry, safe local playback, and timestamp handling.
