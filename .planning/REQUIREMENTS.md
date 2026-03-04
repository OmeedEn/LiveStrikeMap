# Requirements: LiveStrikeMap

**Defined:** 2026-03-04
**Core Value:** Real-time conflict events visualized on an interactive tactical map with live OSINT data

## v1 Requirements

### Map

- [ ] **MAP-01**: User can view an interactive dark-themed tactical map centered on Middle East
- [ ] **MAP-02**: User can see distinct animated markers for all 8 event types (missile strike, drone strike, missile launch, drone launch, interception, military base, troop movement, infrastructure hit)
- [ ] **MAP-03**: User can toggle map layers on/off for each event type
- [ ] **MAP-04**: User can see markers cluster at low zoom and expand on zoom-in
- [ ] **MAP-05**: User can toggle a heatmap overlay showing strike density
- [ ] **MAP-06**: User can see animated flight paths (launch to impact) for missile and drone events
- [ ] **MAP-07**: User can click a marker to see event details in a popup (timestamp, type, source, confidence, weapon, casualties)
- [ ] **MAP-08**: User can search/fly to a specific location on the map

### Feed

- [ ] **FEED-01**: User can see a scrolling sidebar feed of events in reverse chronological order
- [ ] **FEED-02**: User can see event type icon, summary, location, time, and confidence badge on each card
- [ ] **FEED-03**: User can click a feed card to pan/zoom the map to that event
- [ ] **FEED-04**: User can click a map marker to highlight and scroll to the corresponding feed card
- [ ] **FEED-05**: User can filter events by type, country, confidence level, and date range
- [ ] **FEED-06**: User can toggle auto-scroll on new events
- [ ] **FEED-07**: User can see filters persist in URL for sharing

### Pipeline

- [ ] **PIPE-01**: System polls GDELT every 15 minutes for Middle East military events
- [ ] **PIPE-02**: System polls ACLED every 6 hours for curated conflict data
- [ ] **PIPE-03**: System polls NASA FIRMS every 30 minutes and classifies thermal anomalies as potential military strikes
- [ ] **PIPE-04**: System polls RSS feeds every 10 minutes with keyword filtering
- [ ] **PIPE-05**: System monitors configured Telegram OSINT channels in real-time via GramJS
- [ ] **PIPE-06**: System uses Claude Haiku to extract event data from unstructured text (Telegram, RSS)
- [ ] **PIPE-07**: System geocodes location names to coordinates using 4-layer system
- [ ] **PIPE-08**: System deduplicates events across sources using spatiotemporal + text similarity
- [ ] **PIPE-09**: System calculates confidence scores (0.0-1.0) using NATO Admiralty-adapted algorithm
- [ ] **PIPE-10**: System stores all events in Supabase PostgreSQL with PostGIS spatial indexing

### Realtime

- [ ] **RT-01**: User sees new events appear on map within seconds via Supabase Realtime
- [ ] **RT-02**: User sees connection status indicator (connected/disconnected)
- [ ] **RT-03**: System recovers from disconnection and fills data gaps

### Analytics

- [ ] **ANAL-01**: User can see live stats bar showing total strikes (24h), by type, and threat level
- [ ] **ANAL-02**: User can view strike frequency timeline chart (hourly/daily/weekly toggle)
- [ ] **ANAL-03**: User can view regional breakdown chart by country/city
- [ ] **ANAL-04**: User can view event type and weapon type distribution charts
- [ ] **ANAL-05**: User can read AI-generated hourly situation summary with threat assessment
- [ ] **ANAL-06**: User can export filtered data as CSV or JSON

### Alerts

- [ ] **ALRT-01**: User can enable browser push notifications for critical/high severity events
- [ ] **ALRT-02**: User can enable/disable tactical sound alerts with volume control
- [ ] **ALRT-03**: User can see threat level banner (flashing for Critical, solid for High)
- [ ] **ALRT-04**: System plays distinct sounds for each of 5 severity tiers

### Infrastructure

- [ ] **INFR-01**: User can see internet connectivity status for Iran, Israel, and Yemen
- [ ] **INFR-02**: User can see traffic percentage vs baseline and last-updated timestamp

### Timeline

- [ ] **TIME-01**: User can replay events chronologically with play/pause/speed controls
- [ ] **TIME-02**: User can select date range via presets (24h, 7d, 30d) or custom picker
- [ ] **TIME-03**: User can share a specific replay timeframe via URL
- [ ] **TIME-04**: User sees events pop in with animation during replay

### Deploy

- [ ] **DEPL-01**: Site is deployed and accessible at livestrikemap.netlify.app
- [ ] **DEPL-02**: Background worker runs on Render with all OSINT pollers active
- [ ] **DEPL-03**: About page lists all data sources with attribution links
- [ ] **DEPL-04**: Legal disclaimers are visible (footer + about page)
- [ ] **DEPL-05**: Content warning appears on first visit
- [ ] **DEPL-06**: Lighthouse performance score > 80

## v2 Requirements

### Multi-Region

- **MR-01**: System supports adding additional conflict zones (Ukraine-Russia, Sudan, etc.)
- **MR-02**: User can switch between conflict regions

### Advanced Analysis

- **AA-01**: AI-generated daily threat reports
- **AA-02**: Trend prediction based on historical patterns
- **AA-03**: Source comparison and cross-referencing dashboard

### Social

- **SOC-01**: User can share individual events to social media
- **SOC-02**: User can create custom alert rules

## Out of Scope

| Feature | Reason |
|---------|--------|
| User accounts | Fully public, read-only dashboard — no auth complexity |
| Twitter/X API | Cost prohibitive ($100+/mo for useful tier) |
| Image/video analysis | Telegram media files ignored — only text/captions extracted |
| Mobile app | Web-only for v1, responsive design sufficient |
| Custom domain | Netlify free subdomain for MVP |
| Satellite imagery | Copernicus/Sentinel too complex for MVP |
| Multi-conflict | Middle East focus for data quality — extensible later |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| MAP-01 | Phase 2 | Pending |
| MAP-02 | Phase 2 | Pending |
| MAP-03 | Phase 2 | Pending |
| MAP-04 | Phase 2 | Pending |
| MAP-05 | Phase 2 | Pending |
| MAP-06 | Phase 2 | Pending |
| MAP-07 | Phase 2 | Pending |
| MAP-08 | Phase 2 | Pending |
| FEED-01 | Phase 4 | Pending |
| FEED-02 | Phase 4 | Pending |
| FEED-03 | Phase 4 | Pending |
| FEED-04 | Phase 4 | Pending |
| FEED-05 | Phase 4 | Pending |
| FEED-06 | Phase 4 | Pending |
| FEED-07 | Phase 4 | Pending |
| PIPE-01 | Phase 3 | Pending |
| PIPE-02 | Phase 3 | Pending |
| PIPE-03 | Phase 3 | Pending |
| PIPE-04 | Phase 5 | Pending |
| PIPE-05 | Phase 5 | Pending |
| PIPE-06 | Phase 5 | Pending |
| PIPE-07 | Phase 3 | Pending |
| PIPE-08 | Phase 3 | Pending |
| PIPE-09 | Phase 3 | Pending |
| PIPE-10 | Phase 1 | Pending |
| RT-01 | Phase 4 | Pending |
| RT-02 | Phase 4 | Pending |
| RT-03 | Phase 4 | Pending |
| ANAL-01 | Phase 6 | Pending |
| ANAL-02 | Phase 6 | Pending |
| ANAL-03 | Phase 6 | Pending |
| ANAL-04 | Phase 6 | Pending |
| ANAL-05 | Phase 6 | Pending |
| ANAL-06 | Phase 6 | Pending |
| ALRT-01 | Phase 7 | Pending |
| ALRT-02 | Phase 7 | Pending |
| ALRT-03 | Phase 7 | Pending |
| ALRT-04 | Phase 7 | Pending |
| INFR-01 | Phase 7 | Pending |
| INFR-02 | Phase 7 | Pending |
| TIME-01 | Phase 8 | Pending |
| TIME-02 | Phase 8 | Pending |
| TIME-03 | Phase 8 | Pending |
| TIME-04 | Phase 8 | Pending |
| DEPL-01 | Phase 9 | Pending |
| DEPL-02 | Phase 9 | Pending |
| DEPL-03 | Phase 9 | Pending |
| DEPL-04 | Phase 9 | Pending |
| DEPL-05 | Phase 9 | Pending |
| DEPL-06 | Phase 9 | Pending |

**Coverage:**
- v1 requirements: 48 total
- Mapped to phases: 48
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-04*
*Last updated: 2026-03-04 after M2C1 conversion*
