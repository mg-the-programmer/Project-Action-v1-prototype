# 50: Reliable startup and offline recovery

Status: ready-for-agent
Grouped plan: 25
Spec: ../spec.md

**What it delivers:** Start/restart at one local address, recover interrupted jobs and keep local work usable during provider failures.

Blocked by: 31

**Spec stories:** 19, 40, 131, 132, 133.

**Merged from 40-ticket draft:** 40.

- [ ] Documented start/restart detects address conflicts and serves the built app/API together with honest setup status.
- [ ] Interrupted jobs become retryable; saved sources, review and preferences survive restart.
- [ ] Chat/transcription/Notion/image/legacy failures affect only their capability; saved playback and manual reflection/work remain usable.
- [ ] API/origin/restart and real browser smoke journeys verify the single address, failure recovery, inline errors and no secret exposure.

## Comments

- Published from approved grouped plan on 2026-10-09; earlier tracker IDs remain unchanged.

