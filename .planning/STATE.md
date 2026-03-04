# LiveStrikeMap -- State

## Current Position

Phase: 9 (Polish & Production Readiness)
Plan: 5 of 5 (Phase 9 Regression)
Status: Phase complete
Last activity: 2026-03-04 - Completed 9-5 (Phase 9 Regression)

Progress: [phases 1-9 complete, phase 10 remaining]
[████████████████████████████████████████████░░░░] 44/48 (92%)

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-04)

**Core value:** Real-time conflict events visualized on an interactive tactical map with live OSINT data
**Current focus:** Phase 10 -- E2E Testing (final phase)

## Accumulated Context

### Key Decisions
- Leaflet + CartoDB Dark Matter (free, no API key)
- Supabase Realtime over SSE (simpler, no Redis budget issue)
- node-cron over BullMQ (Upstash is REST-only)
- GramJS over Telethon (TypeScript unity)
- Render Web Service with UptimeRobot keep-alive
- Netlify for frontend hosting
- Radar/military tactical UI theme
- TacticalPanel alert variant (amber) for legal disclaimers
- ContentWarning localStorage key: livestrikemap-content-warning-dismissed
- Footer disclaimer in normal document flow (hidden on full-screen map)
- React.memo reverted from EventMarker (caused SWC parse error); internal useMemo/useCallback sufficient
- eslint.ignoreDuringBuilds: true in next.config.js (Windows CRLF safety)
- @next/bundle-analyzer with ANALYZE=true toggle
- Service worker: cache-first for static assets, stale-while-revalidate for API

### Research Completed
- 6 research files in `.claude/orchestration-livestrikemap/research/`
- OSINT sources: 15 sources documented, $0/mo minimum viable
- Map/Frontend: 2,435 lines -- Supercluster, leaflet.motion, tactical CSS
- Data Pipeline: 2,738 lines -- PostGIS schema, dedup, confidence scoring
- Analytics/Deploy: 2,723 lines -- Recharts, Web Push, Netlify/Render
- Implementation: 2,567 lines -- Render setup, GDELT/ACLED/FIRMS integration
- Testing/UI: 3,064 lines -- Tactical components, Vitest, Playwright, seed data

### Blockers
None

### Pending Todos
None

## Session Continuity

Last session: 2026-03-04T23:30Z
Stopped at: Completed 9-5 (Phase 9 Regression) -- Phase 9 fully complete
Resume file: None
