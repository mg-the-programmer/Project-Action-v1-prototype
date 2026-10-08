# Selected Notion notes flow into the knowledge base

**Status:** accepted

The original spec treated Supabase as the source of truth for all content and Notion as a display destination. The dashboard now needs selected Notion notes alongside voice journals, from both Markdown exports and live sync. Notion is authoritative for those notes' text: edits flow one way from Notion into an indexed copy in the knowledge base, while the dashboard owns its graph links and annotations. This avoids competing edits across two systems and requires stable source identity so an export and a live read of the same page do not become two notes. The app's published-ideas database is excluded from the input selection to prevent a sync loop.
