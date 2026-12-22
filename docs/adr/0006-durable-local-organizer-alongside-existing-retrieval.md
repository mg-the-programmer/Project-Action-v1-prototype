# Durable local organizer alongside existing retrieval

**Status:** accepted for the local application flow, 2026-10-08

The latest request promotes the temporary dashboard flow into a working end-to-end local application. Journals, projects, tasks and review decisions need durable storage that does not disappear on reload or depend on an unapplied cloud migration.

The organizer owns a local SQLite workspace and persistent original-file library under `.local/organizer/`. It shares that state across Home, historical batch import, ongoing reflection, review, collections, source reading and connections. The existing Supabase knowledge store and FastAPI retrieval/analytics remain accessible as separate integration inputs. Existing entries can be imported explicitly; this does not write to the existing Supabase tables.

This **changes the earlier Supabase-only source-of-truth assumption for newly created organizer records**. Source identity is content based within this local workspace, and original uploads are preserved. There is one local owner and no cross-device synchronization. A later cloud deployment must define migration and identity reconciliation before claiming parity with the full spec.

Selected Notion note text remains authoritative in Notion per ADR 0002. Markdown imports work now; live Notion sync is explicitly unconfigured rather than being implied by the Codex account connection.

Automatic analysis uses the existing server-side AI configuration. Authenticated transcription uses an ElevenLabs key when supplied or the configured OpenAI-compatible transcription endpoint. The old CLI captcha token is not treated as a reusable authenticated integration. Failed transcription or analysis never discards the original recording. Manual review remains available.

The transcription provider preference above was replaced on 2026-10-09 by [ADR 0007](0007-openai-whisper-for-organizer-recordings.md), then on 2026-10-10 by [ADR 0008](0008-scribe-only-organizer-transcription.md): the connected organizer now uses ElevenLabs Scribe v2 exclusively.
