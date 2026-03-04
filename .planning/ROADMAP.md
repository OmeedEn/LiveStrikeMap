# Roadmap: LiveStrikeMap v1.0

**Created:** 2026-03-04
**Milestone:** v1.0 — MVP Launch
**Phases:** 10 (8 build + 1 deploy + 1 testing)

## Phase Overview

| # | Phase | Goal | Requirements | Success Criteria |
|---|-------|------|--------------|------------------|
| 1 | Project Foundation | Next.js project, tactical theme, Supabase schema, seed data | PIPE-10 | 5 |
| 2 | Interactive Map | Leaflet map with dark theme, markers, clustering, flight paths | MAP-01 through MAP-08 | 5 |
| 3 | Data Pipeline Core | GDELT, ACLED, NASA FIRMS pollers + geocoding + dedup + scoring | PIPE-01 through PIPE-03, PIPE-07 through PIPE-09 | 6 |
| 4 | Live Feed & Real-time | Supabase Realtime, event feed sidebar, filtering, click-to-zoom | FEED-01 through FEED-07, RT-01 through RT-03 | 5 |
| 5 | Telegram & RSS | GramJS monitoring, RSS polling, Claude NLP extraction | PIPE-04 through PIPE-06 | 4 |
| 6 | Analytics & AI | Charts, AI summaries, stats bar, data export | ANAL-01 through ANAL-06 | 5 |
| 7 | Alerts & Infrastructure | Push notifications, sound alerts, connectivity monitoring, threat level | ALRT-01 through ALRT-04, INFR-01, INFR-02 | 5 |
| 8 | Timeline Replay | Playback controls, date range, map replay, shareable URLs | TIME-01 through TIME-04 | 4 |
| 9 | Deployment & Polish | Netlify + Render deploy, about page, disclaimers, performance | DEPL-01 through DEPL-06 | 5 |
| 10 | E2E Testing | Comprehensive testing on live deployment | All requirements verified | 4 |

## Phase Details

### Phase 1: Project Foundation
**Goal:** Set up Next.js project with tactical theme, Supabase database with PostGIS schema, and core project structure.

**Requirements:** PIPE-10

**Success Criteria:**
1. `npm run dev` starts without errors, TypeScript strict mode
2. Tactical UI components render (radar sweep, scanline, threat badge, tactical panel)
3. Full dashboard layout with map area, collapsible sidebar, top bar, bottom bar
4. Supabase PostGIS schema deployed with all tables and spatial indexes
5. 50+ seed events in database across all event types and countries

### Phase 2: Interactive Map
**Goal:** Leaflet tactical map with custom markers, clustering, heatmap, flight paths, popups.

**Requirements:** MAP-01 through MAP-08

**Success Criteria:**
1. Map renders with CartoDB Dark Matter tiles, centered on Middle East
2. All 8 marker types visible with distinct colors, shapes, and animations
3. Clustering works at low zoom, heatmap toggleable
4. Animated flight paths from launch to impact
5. Click marker → tactical popup with full event details

### Phase 3: Data Pipeline Core
**Goal:** OSINT pollers for GDELT, ACLED, NASA FIRMS with geocoding, dedup, and confidence scoring.

**Requirements:** PIPE-01 through PIPE-03, PIPE-07 through PIPE-09

**Success Criteria:**
1. Render worker running with Express + node-cron scheduling
2. GDELT returns Middle East military events every 15 minutes
3. ACLED authenticates and returns curated conflict data
4. NASA FIRMS classifies thermal anomalies with heuristic scoring
5. Events geocoded, deduplicated, scored, and inserted into Supabase
6. Processing logs show inserted/duplicate/failed counts

### Phase 4: Live Feed & Real-time
**Goal:** Connect map to live data via Supabase Realtime, build event feed with filtering.

**Requirements:** FEED-01 through FEED-07, RT-01 through RT-03

**Success Criteria:**
1. New events appear on map within seconds via Supabase Realtime
2. Feed sidebar shows events with type icon, summary, location, time, confidence
3. Click feed card → map pans to event; click map marker → feed scrolls to card
4. Filters by type, country, confidence, date range apply to both map and feed
5. Filter state persists in URL query params

### Phase 5: Telegram & RSS Integration
**Goal:** Add Telegram channel monitoring and RSS feed polling to data pipeline.

**Requirements:** PIPE-04 through PIPE-06

**Success Criteria:**
1. GramJS connects to configured Telegram channels
2. RSS poller fetches and keyword-filters conflict articles
3. Claude Haiku extracts structured event data from unstructured text
4. Events from Telegram/RSS flow through full pipeline to map

### Phase 6: Analytics & AI Summaries
**Goal:** Charts dashboard, AI situation summaries, live stats, data export.

**Requirements:** ANAL-01 through ANAL-06

**Success Criteria:**
1. Stats bar shows live 24h counts and threat level
2. Analytics page renders all charts (timeline, regional, event type, weapon)
3. Claude generates coherent hourly situation summaries
4. CSV and JSON export with active filters respected
5. Charts use tactical dark theme

### Phase 7: Alerts & Infrastructure Monitoring
**Goal:** Push notifications, sound alerts, infrastructure connectivity, threat level engine.

**Requirements:** ALRT-01 through ALRT-04, INFR-01, INFR-02

**Success Criteria:**
1. Push notifications received for critical/high events
2. 5 distinct programmatic sound tiers play correctly
3. Internet connectivity status shown for Iran/Israel/Yemen
4. Threat level escalates based on rolling 1-hour event frequency
5. Critical threat level shows flashing banner

### Phase 8: Timeline Replay
**Goal:** Chronological event replay with playback controls and shareable URLs.

**Requirements:** TIME-01 through TIME-04

**Success Criteria:**
1. Timeline slider with play/pause/speed controls
2. Events appear chronologically on map during replay
3. Date range presets and custom picker work
4. Replay state shareable via URL params

### Phase 9: Deployment & Polish
**Goal:** Deploy to Netlify + Render, about page, disclaimers, performance optimization.

**Requirements:** DEPL-01 through DEPL-06

**Success Criteria:**
1. Site live at livestrikemap.netlify.app
2. Worker running on Render with UptimeRobot monitoring
3. About page with data source attribution and methodology
4. All disclaimers visible (footer + about page + content warning)
5. Lighthouse score > 80

### Phase 10: E2E Testing
**Goal:** Comprehensive multi-angle testing on fully deployed live software.

**Success Criteria:**
1. All user journeys tested on live site
2. Full data pipeline verified (source → map < 60s)
3. Alerts, sounds, timeline, export all functional
4. No console errors, responsive on mobile

---

## Detailed Task Reference

Full task breakdowns per phase are in `.claude/orchestration-livestrikemap/PHASES.md` (48 tasks total).

---
*Roadmap created: 2026-03-04*
*Last updated: 2026-03-04*
