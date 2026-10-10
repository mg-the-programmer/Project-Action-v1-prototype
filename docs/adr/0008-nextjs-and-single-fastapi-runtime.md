# Next.js dashboard and one native FastAPI runtime

**Status:** accepted and implemented, 2026-10-09; rendered acceptance pending

The owner requests a Next.js frontend and a FastAPI backend running only on port 8000. The earlier runtime used Vite on 3000, Bun organizer on 3011, and FastAPI Insights on 8000. Bun could also serve the built dashboard, making frontend ownership and logging confusing.

The dashboard module moves to Next.js App Router on 3000. Its client implementation retains journal capture, review, collections, graph interactions, and Insights. A single same-origin request seam forwards organizer paths to FastAPI's `/api/` paths and historical Insights paths to the existing root endpoints. Secrets stay in the Python process.

FastAPI owns the durable Organizer module and its background jobs, alongside existing retrieval and Insights. HTTP routes are adapters to domain behavior, rather than a bridge to a Bun subprocess. Provider adapters hide Whisper, analysis, semantic retrieval, Notion, and image transport. Saved-state behavior remains concentrated in the Organizer implementation so evidence validation, source versions, review history, and recovery have locality. Callers and tests cross the same interface; one implementation supplies leverage to every screen.

The SQLite workspace singleton and original-file library remain at `.local/organizer/`. No cloud migration, identity reset, credential replacement, or data re-ingestion is part of this runtime migration. Before switching listeners, fingerprints cover the full saved document and every audio, document, and image file. Native Python tests replace Bun tests as evidence for the active runtime.

This supersedes ADR 0006's Bun runtime choice while preserving its durable local ownership decision. ADR 0007's `whisper-1`, existing `OPENAI_API_KEY`, outbound M4A normalization, real segments, bounded cancellation, and retained-original failure behavior remain requirements. Bun-specific socket configuration does not apply to Python transport.

The archived TypeScript implementation and tests may remain as historical migration references; active application scripts launch Next.js and FastAPI only. Rendered verification is independent of HTTP and build verification.
