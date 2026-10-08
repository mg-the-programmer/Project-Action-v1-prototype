# 12: Import searchable Notion Markdown notes

**What to build:** The owner imports existing Notion Markdown exports and can search and inspect each note as part of the knowledge base.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Imported note text enters the existing retrieval path with source context and a stable note identity, using a Notion page ID when available.
- [ ] Importing the same export again updates or skips the same note instead of creating a duplicate; journal search remains unaffected.
- [ ] The dashboard shows imported notes and a clear source link or import identity, while local graph annotations can later attach to that identity.
- [ ] Tests cover import, repeated import, searchable content, and preserving note identity when a page ID exists.
