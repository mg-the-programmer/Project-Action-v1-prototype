# 13: Sync selected Notion pages and databases

**What to build:** The owner chooses which Notion sources the local app reads and sees their edits arrive in the dashboard through a one-way sync.

**Blocked by:** 12: Import searchable Notion Markdown notes.

**Status:** ready-for-agent

- [ ] The dashboard has a clear runtime connection setup state and lets the owner select pages or databases; credentials remain server-side.
- [ ] Selected sources sync on app open and via Sync now, with last successful sync and a visible error when a refresh fails.
- [ ] A changed Notion page refreshes its indexed copy without overwriting dashboard-owned annotations or duplicating a matching export.
- [ ] The app's published-ideas database is excluded from live input, and tests cover selection, updates, deduplication, failure reporting, and exclusion.
