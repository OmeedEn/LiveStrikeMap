# LiveStrikeMap — State

## Current Position

Phase: Not started
Plan: —
Status: Ready to execute
Last activity: 2026-03-04 — Milestone v1.0 initialized, all planning complete

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-04)

**Core value:** Real-time conflict events visualized on an interactive tactical map with live OSINT data
**Current focus:** Phase 1 — Project Foundation

## Accumulated Context

### Key Decisions
- Leaflet + CartoDB Dark Matter (free, no API key)
- Supabase Realtime over SSE (simpler, no Redis budget issue)
- node-cron over BullMQ (Upstash is REST-only)
- GramJS over Telethon (TypeScript unity)
- Render Web Service with UptimeRobot keep-alive
- Netlify for frontend hosting
- Radar/military tactical UI theme

### Research Completed
- 6 research files in `.claude/orchestration-livestrikemap/research/`
- OSINT sources: 15 sources documented, $0/mo minimum viable
- Map/Frontend: 2,435 lines — Supercluster, leaflet.motion, tactical CSS
- Data Pipeline: 2,738 lines — PostGIS schema, dedup, confidence scoring
- Analytics/Deploy: 2,723 lines — Recharts, Web Push, Netlify/Render
- Implementation: 2,567 lines — Render setup, GDELT/ACLED/FIRMS integration
- Testing/UI: 3,064 lines — Tactical components, Vitest, Playwright, seed data

### Blockers
None

### Pending Todos
None
