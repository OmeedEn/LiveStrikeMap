# LiveStrikeMap

Real-time OSINT conflict monitoring dashboard with tactical map for Middle East (Iran/Israel/Yemen).

## Quick Reference

| Item | Value |
|------|-------|
| **Authority** | `DISCOVERY.md` at `.claude/orchestration-livestrikemap/DISCOVERY.md` |
| **Plan** | `PHASES.md` at `.claude/orchestration-livestrikemap/PHASES.md` |
| **Progress** | `PROGRESS.md` in project root |
| **Orchestrator** | `START.md` at `.claude/orchestration-livestrikemap/START.md` |
| **Research** | `.claude/orchestration-livestrikemap/research/` |

## Tech Stack

- **Frontend**: Next.js 14+, TypeScript, Tailwind CSS, App Router
- **Map**: Leaflet 1.9.4, react-leaflet, CartoDB Dark Matter tiles
- **Database**: Supabase PostgreSQL + PostGIS
- **Real-time**: Supabase Realtime (WebSocket subscriptions)
- **AI**: Claude Haiku 4.5 (NLP extraction + situation summaries)
- **Workers**: Render Web Service + node-cron + Express
- **Telegram**: GramJS (TypeScript)
- **Hosting**: Netlify (frontend) + Render (worker)
- **Cache**: Upstash Redis REST

## Key Decisions

- Middle East only (Iran/Israel/Yemen) - D3
- Fully public, no auth - D4
- Leaflet + OpenStreetMap, no Mapbox - D7
- Supabase Realtime (not SSE) - D14
- node-cron (not BullMQ, Upstash is REST-only) - D15
- GramJS (not Telethon, stay TypeScript) - D25
- Radar/military tactical UI theme - D20
- Netlify deployment (not Vercel) - D18

## Coding Conventions

- TypeScript strict mode
- Tailwind CSS for all styling
- 'use client' directive for Leaflet/Recharts components
- Dynamic imports with `ssr: false` for map components
- Vitest for unit tests, Playwright for E2E
- ESLint + Prettier
