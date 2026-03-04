import Link from "next/link";
import type { Metadata } from "next";
import { TacticalPanel } from "@/components/ui";

export const metadata: Metadata = {
  title: "About - LiveStrikeMap",
  description:
    "Learn about LiveStrikeMap, our open-source intelligence methodology, data sources, and disclaimers.",
};

/* ---------------------------------------------------------------------------
 * Reusable section heading with tactical styling
 * --------------------------------------------------------------------------- */
function SectionHeading({ id, label }: { id: string; label: string }) {
  return (
    <h2
      id={id}
      className="text-shadow-glow-green mb-4 font-orbitron text-sm font-semibold uppercase tracking-widest text-tactical-green"
    >
      <span className="mr-2 text-tactical-green/50">{"//"}</span>
      {label}
    </h2>
  );
}

/* ---------------------------------------------------------------------------
 * Data sources table rows
 * --------------------------------------------------------------------------- */
const dataSources = [
  {
    name: "GDELT Project",
    url: "https://www.gdeltproject.org",
    description:
      "Global event database monitoring broadcast, print, and web news in 100+ languages.",
    type: "Event Database",
  },
  {
    name: "ACLED",
    url: "https://acleddata.com",
    description:
      "Armed Conflict Location & Event Data — curated political violence and protest data.",
    type: "Conflict Data",
  },
  {
    name: "NASA FIRMS",
    url: "https://firms.modaps.eosdis.nasa.gov",
    description:
      "Fire Information for Resource Management System — satellite thermal anomaly detection.",
    type: "Satellite",
  },
  {
    name: "Liveuamap",
    url: "https://liveuamap.com",
    description: "Real-time conflict event mapping via RSS feed aggregation.",
    type: "RSS Feed",
  },
  {
    name: "ReliefWeb",
    url: "https://reliefweb.int",
    description:
      "UN OCHA humanitarian information service — situation reports and crisis data.",
    type: "RSS Feed",
  },
  {
    name: "BBC / Al Jazeera / Reuters",
    url: "#",
    description:
      "Major international news wire services providing corroborating event reports.",
    type: "RSS Feed",
  },
  {
    name: "Telegram OSINT Channels",
    url: "#",
    description:
      "Curated open-source Telegram channels reporting conflict events in real time.",
    type: "Social / OSINT",
  },
  {
    name: "IODA",
    url: "https://ioda.inetintel.cc.gatech.edu",
    description:
      "Internet Outage Detection and Analysis — monitors connectivity disruptions globally.",
    type: "Infrastructure",
  },
  {
    name: "Cloudflare Radar",
    url: "https://radar.cloudflare.com",
    description:
      "Internet traffic and routing anomaly detection at country and network level.",
    type: "Infrastructure",
  },
];

/* ---------------------------------------------------------------------------
 * Pipeline steps
 * --------------------------------------------------------------------------- */
const pipelineSteps = [
  {
    step: "01",
    title: "OSINT Collection",
    description:
      "Automated workers poll 15+ open-source feeds including GDELT, ACLED, NASA FIRMS, RSS news, and Telegram OSINT channels on configurable intervals.",
  },
  {
    step: "02",
    title: "NLP Extraction",
    description:
      "AI-powered natural language processing extracts structured event data — event type, actors, location names, severity, and timestamps — from unstructured text.",
  },
  {
    step: "03",
    title: "Geocoding & Dedup",
    description:
      "Location names are resolved to coordinates via geocoding. Duplicate reports from multiple sources are merged using spatial-temporal deduplication with configurable thresholds.",
  },
  {
    step: "04",
    title: "Confidence Scoring",
    description:
      "Each event receives a confidence score using the NATO Admiralty System (source reliability x information credibility). Multi-source corroboration increases confidence.",
  },
  {
    step: "05",
    title: "Real-Time Display",
    description:
      "Verified events are pushed to the tactical map via WebSocket in real time. Users see events with type-coded markers, confidence levels, and source attribution.",
  },
];

/* ---------------------------------------------------------------------------
 * Disclaimer items
 * --------------------------------------------------------------------------- */
const disclaimers = [
  {
    icon: "OSINT",
    text: "All data is sourced exclusively from publicly available open-source intelligence. No classified, restricted, or proprietary information is used at any point in the data pipeline.",
  },
  {
    icon: "ACCURACY",
    text: "Data accuracy cannot be guaranteed. Events are reported from multiple OSINT sources with varying reliability. Confidence scores reflect source credibility but are not guarantees of accuracy.",
  },
  {
    icon: "AFFIL",
    text: "LiveStrikeMap is not affiliated with, endorsed by, or connected to any government, military organization, intelligence agency, or defense contractor.",
  },
  {
    icon: "PURPOSE",
    text: "This platform is provided for informational and educational purposes only. It should not be used as the sole basis for any decision-making, especially in matters of safety or security.",
  },
  {
    icon: "LOCATION",
    text: "Geographic accuracy varies by source. Coordinates may be approximate, especially for events reported via social media or unverified channels. Always cross-reference with authoritative sources.",
  },
  {
    icon: "DELAY",
    text: "Events may have a delay from actual occurrence. Processing time, source latency, and ingestion intervals mean events typically appear minutes to hours after they occur.",
  },
];

/* ---------------------------------------------------------------------------
 * Tech stack items
 * --------------------------------------------------------------------------- */
const techStack = [
  { category: "Frontend", items: "Next.js, TypeScript, Tailwind CSS, Leaflet" },
  { category: "Database", items: "Supabase PostgreSQL + PostGIS" },
  { category: "Real-Time", items: "Supabase Realtime (WebSocket)" },
  {
    category: "AI / NLP",
    items: "Claude Haiku (event extraction & summaries)",
  },
  { category: "Workers", items: "Node.js + node-cron on Render" },
  { category: "Messaging", items: "GramJS (Telegram integration)" },
  { category: "Hosting", items: "Netlify (frontend) + Render (backend)" },
];

/* ===========================================================================
 * About Page
 * =========================================================================== */
export default function AboutPage() {
  return (
    <main className="min-h-screen bg-tactical-bg">
      {/* ------------------------------------------------------------------ */}
      {/* Hero / Header                                                       */}
      {/* ------------------------------------------------------------------ */}
      <section className="relative overflow-hidden border-b border-tactical-green/10 px-4 py-16 sm:px-6 lg:px-8">
        {/* Decorative radar circles */}
        <div className="pointer-events-none absolute -right-20 top-1/2 -translate-y-1/2 opacity-10">
          <div className="h-80 w-80 rounded-full border border-tactical-green/40" />
          <div className="absolute inset-8 rounded-full border border-tactical-green/30" />
          <div className="absolute inset-16 rounded-full border border-tactical-green/20" />
        </div>

        <div className="relative mx-auto max-w-4xl text-center">
          <p className="mb-3 font-jetbrains text-xs uppercase tracking-[0.3em] text-tactical-green/60">
            Open-Source Intelligence Platform
          </p>
          <h1 className="mb-6 font-orbitron text-3xl font-bold uppercase tracking-wider text-tactical-text sm:text-4xl lg:text-5xl">
            About{" "}
            <span className="text-shadow-glow-green text-tactical-green">
              LiveStrikeMap
            </span>
          </h1>
          <p className="mx-auto max-w-2xl font-rajdhani text-lg leading-relaxed text-tactical-muted sm:text-xl">
            A real-time open-source conflict monitoring platform that
            aggregates, processes, and visualizes OSINT data on an interactive
            tactical map. Built for transparency, powered by publicly available
            data.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
        {/* ---------------------------------------------------------------- */}
        {/* How It Works                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section>
          <SectionHeading id="how-it-works" label="How It Works" />
          <TacticalPanel title="Data Pipeline">
            <div className="space-y-6">
              {pipelineSteps.map((step) => (
                <div key={step.step} className="flex gap-4">
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded border border-tactical-green/30 bg-tactical-green/5 font-orbitron text-xs font-bold text-tactical-green">
                    {step.step}
                  </div>
                  <div>
                    <h3 className="font-rajdhani text-base font-semibold text-tactical-text">
                      {step.title}
                    </h3>
                    <p className="mt-1 font-rajdhani text-sm leading-relaxed text-tactical-muted">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </TacticalPanel>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Data Sources                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section>
          <SectionHeading id="data-sources" label="Data Sources" />
          <TacticalPanel title="Source Attribution">
            <div className="overflow-x-auto">
              <table className="w-full text-left font-rajdhani text-sm">
                <thead>
                  <tr className="border-b border-tactical-green/20 text-xs uppercase tracking-wider text-tactical-green/70">
                    <th className="pb-3 pr-4">Source</th>
                    <th className="pb-3 pr-4">Type</th>
                    <th className="pb-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tactical-border">
                  {dataSources.map((source) => (
                    <tr key={source.name} className="group">
                      <td className="py-3 pr-4">
                        {source.url !== "#" ? (
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-tactical-green transition-colors hover:text-tactical-green/80 hover:underline"
                          >
                            {source.name}
                          </a>
                        ) : (
                          <span className="font-semibold text-tactical-text">
                            {source.name}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-block rounded border border-tactical-green/20 bg-tactical-green/5 px-2 py-0.5 font-jetbrains text-[10px] uppercase tracking-wider text-tactical-green/80">
                          {source.type}
                        </span>
                      </td>
                      <td className="py-3 text-tactical-muted">
                        {source.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TacticalPanel>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Methodology                                                       */}
        {/* ---------------------------------------------------------------- */}
        <section>
          <SectionHeading id="methodology" label="Methodology" />
          <div className="grid gap-6 md:grid-cols-2">
            <TacticalPanel title="Event Classification">
              <div className="space-y-3 font-rajdhani text-sm text-tactical-muted">
                <p>
                  Events are classified into categories including missile
                  strikes, drone strikes, missile launches, drone launches,
                  interceptions, troop movements, and infrastructure hits.
                </p>
                <p>
                  Classification is performed by AI-powered NLP extraction from
                  raw source text, with event types mapped to standardized
                  categories for consistent visualization.
                </p>
              </div>
            </TacticalPanel>

            <TacticalPanel title="Confidence Scoring">
              <div className="space-y-3 font-rajdhani text-sm text-tactical-muted">
                <p>
                  Confidence scoring follows the{" "}
                  <span className="font-semibold text-tactical-amber">
                    NATO Admiralty System
                  </span>
                  , evaluating both source reliability (A-F scale) and
                  information credibility (1-6 scale).
                </p>
                <p>
                  Events corroborated by multiple independent sources receive
                  higher confidence scores. Single-source events are flagged
                  with lower confidence to indicate unverified status.
                </p>
              </div>
            </TacticalPanel>

            <TacticalPanel title="Deduplication">
              <div className="space-y-3 font-rajdhani text-sm text-tactical-muted">
                <p>
                  Spatial-temporal deduplication merges reports of the same
                  event from multiple sources. Events within configurable
                  distance and time thresholds are grouped as a single incident.
                </p>
                <p>
                  Merged events retain attribution to all original sources,
                  increasing confidence while preventing map clutter from
                  duplicate reports.
                </p>
              </div>
            </TacticalPanel>

            <TacticalPanel title="Geographic Resolution">
              <div className="space-y-3 font-rajdhani text-sm text-tactical-muted">
                <p>
                  Location names extracted from source text are geocoded to
                  latitude/longitude coordinates. Resolution accuracy depends on
                  specificity of the original report.
                </p>
                <p>
                  City-level reports yield high accuracy. Vague references
                  (e.g., &quot;northern region&quot;) produce approximate
                  coordinates and are flagged accordingly.
                </p>
              </div>
            </TacticalPanel>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Disclaimers (CRITICAL)                                            */}
        {/* ---------------------------------------------------------------- */}
        <section>
          <SectionHeading id="disclaimers" label="Important Disclaimers" />
          <TacticalPanel variant="alert" title="Legal Notices & Disclaimers">
            <div className="space-y-5">
              {disclaimers.map((disclaimer) => (
                <div
                  key={disclaimer.icon}
                  className="flex gap-4 rounded border border-tactical-amber/10 bg-tactical-amber/5 p-4"
                >
                  <div className="flex h-8 w-14 flex-shrink-0 items-center justify-center rounded border border-tactical-amber/30 bg-tactical-amber/10 font-jetbrains text-[9px] font-bold uppercase tracking-wider text-tactical-amber">
                    {disclaimer.icon}
                  </div>
                  <p className="font-rajdhani text-sm leading-relaxed text-tactical-text">
                    {disclaimer.text}
                  </p>
                </div>
              ))}
            </div>
          </TacticalPanel>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Technology                                                        */}
        {/* ---------------------------------------------------------------- */}
        <section>
          <SectionHeading id="technology" label="Technology Stack" />
          <TacticalPanel title="Architecture">
            <div className="space-y-3">
              {techStack.map((tech) => (
                <div
                  key={tech.category}
                  className="flex items-baseline gap-3 border-b border-tactical-border/50 pb-2 last:border-0 last:pb-0"
                >
                  <span className="w-24 flex-shrink-0 font-jetbrains text-[11px] uppercase tracking-wider text-tactical-green/70">
                    {tech.category}
                  </span>
                  <span className="font-rajdhani text-sm text-tactical-muted">
                    {tech.items}
                  </span>
                </div>
              ))}
            </div>
          </TacticalPanel>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Open Source                                                        */}
        {/* ---------------------------------------------------------------- */}
        <section>
          <SectionHeading id="open-source" label="Open Source" />
          <TacticalPanel variant="glow" title="Contribute">
            <div className="text-center">
              <p className="mb-4 font-rajdhani text-sm text-tactical-muted">
                LiveStrikeMap is open source. Contributions, bug reports, and
                feature requests are welcome.
              </p>
              <a
                href="https://github.com/LiveStrikeMap/LiveStrikeMap"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:shadow-glow-green inline-flex items-center gap-2 rounded border border-tactical-green/30 bg-tactical-green/10 px-6 py-2.5 font-jetbrains text-xs uppercase tracking-wider text-tactical-green transition-all hover:border-tactical-green/50 hover:bg-tactical-green/20"
              >
                <svg
                  className="h-4 w-4"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                    clipRule="evenodd"
                  />
                </svg>
                View on GitHub
              </a>
            </div>
          </TacticalPanel>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Back to map link                                                  */}
        {/* ---------------------------------------------------------------- */}
        <div className="pb-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-jetbrains text-xs uppercase tracking-wider text-tactical-green/60 transition-colors hover:text-tactical-green"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
              />
            </svg>
            Return to Tactical Map
          </Link>
        </div>
      </div>
    </main>
  );
}
