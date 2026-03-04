# LiveStrikeMap

## What This Is

A free, web-based real-time conflict monitoring dashboard that aggregates open-source intelligence (OSINT) to visualize military activity in the Middle East (Iran/Israel/Yemen) on an interactive tactical map. It tracks missile strikes, drone strikes, launcher locations, interception events, and infrastructure status using publicly available data sources.

## Core Value

**Real-time conflict events visualized on an interactive tactical map with live data from multiple OSINT sources.** If everything else fails, the map showing live events must work.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Interactive tactical map with Leaflet + CartoDB Dark Matter dark theme
- [ ] Custom animated markers for 8 event types (missiles, drones, interceptions, bases, etc.)
- [ ] Marker clustering, heatmap overlay, and flight path animations
- [ ] OSINT data pipeline polling GDELT, ACLED, NASA FIRMS every 15-30 minutes
- [ ] Telegram channel monitoring via GramJS for real-time OSINT
- [ ] RSS feed aggregation from conflict news sources
- [ ] Claude AI NLP extraction from unstructured text sources
- [ ] Geocoding with 4-layer system (cache → dictionary → Nominatim → fallback)
- [ ] 3-stage event deduplication (spatiotemporal → text similarity → semantic)
- [ ] NATO Admiralty-adapted confidence scoring (0.0-1.0)
- [ ] Live event feed sidebar with filtering by type, country, confidence, date
- [ ] Supabase Realtime for live event push to frontend
- [ ] Click-to-zoom sync between map and feed
- [ ] Analytics dashboard with charts (timeline, regional, event type, weapon breakdown)
- [ ] Claude AI hourly situation summaries
- [ ] Browser push notifications for critical events
- [ ] Programmatic sound alerts via Web Audio API (5 severity tiers)
- [ ] Infrastructure monitoring (internet connectivity status for Iran/Israel/Yemen)
- [ ] Threat level engine (Critical/High/Medium/Low based on event frequency)
- [ ] Timeline replay with playback controls and shareable URLs
- [ ] Data export (CSV/JSON)
- [ ] About page with source attribution and disclaimers

### Out of Scope

- Multi-conflict support (Ukraine, Sudan, etc.) — MVP is Middle East only
- User accounts / authentication — fully public, read-only
- Mobile app / PWA — web only for v1
- Twitter/X integration — API costs too high
- Image/video analysis from Telegram — text extraction only
- Satellite imagery analysis — too complex for MVP
- API documentation page — keep it simple
- Custom domain — using Netlify free subdomain

## Context

- Inspired by IranStrike.com (radar-style dashboard tracking Iran-Israel conflict)
- All data from open-source, publicly available sources only
- 6 comprehensive research files completed covering: OSINT sources, map/frontend, data pipeline, analytics/deployment, implementation architecture, testing/UI patterns
- Key architecture decisions validated through research: Supabase Realtime over SSE, node-cron over BullMQ, GramJS over Telethon, Render Web Service (not Background Worker)
- Full decision register: 55 numbered decisions in `.claude/orchestration-livestrikemap/DISCOVERY.md`

## Constraints

- **Budget**: $0/month hosting (Netlify free + Render free + Supabase free + Upstash free). ~$6-10/mo Claude API.
- **Tech Stack**: Next.js 14+, TypeScript, Tailwind CSS, Leaflet, PostgreSQL+PostGIS, Supabase
- **Hosting**: Netlify (frontend), Render (workers), Supabase (database), Upstash (Redis)
- **Legal**: All data from OSINT only, proper attribution required, disclaimers mandatory
- **Performance**: Map loads < 3s, new events appear within 60s of source update, handle 10k+ historical events

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Leaflet + OpenStreetMap over Mapbox | 100% free, no API key, sufficient for use case | — Pending |
| Supabase Realtime over SSE | Lower complexity, no Redis command budget issue, 200 concurrent connections | — Pending |
| node-cron over BullMQ | BullMQ requires TCP Redis, Upstash is REST-only on free tier | — Pending |
| GramJS over Telethon | Stay in TypeScript ecosystem, unified codebase | — Pending |
| Render Web Service over Background Worker | Background Workers not free on Render, use UptimeRobot keep-alive | — Pending |
| Netlify over Vercel | User preference for deployment platform | — Pending |
| Radar/military UI theme | Match IranStrike.com aesthetic, user preference | — Pending |
| Claude Haiku 4.5 for NLP | Best cost/quality ratio at ~$0.003/extraction | — Pending |
| NASA FIRMS with heuristic classifier | Can't distinguish military from natural fires without scoring algorithm | — Pending |

---
*Last updated: 2026-03-04 after M2C1 to GSD conversion*
