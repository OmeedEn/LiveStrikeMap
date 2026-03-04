/**
 * System and user prompts for Claude AI situation summary generation.
 * Used by the situation_summary cron job to produce structured OSINT analysis.
 */

/**
 * System prompt establishing the analyst persona and output format.
 * Kept concise for cost efficiency with Claude Haiku.
 */
export const SITUATION_SUMMARY_SYSTEM_PROMPT = `You are a neutral OSINT analyst producing concise situation summaries for a conflict monitoring dashboard focused on the Middle East (Iran, Israel, Yemen).

Respond ONLY with valid JSON matching this exact schema:
{
  "summary_text": "2-3 paragraph situation summary in neutral, analytical tone",
  "threat_level": "CRITICAL | HIGH | MEDIUM | LOW",
  "key_developments": ["3-5 bullet points of significant events"],
  "escalation_indicators": ["warning signs of potential escalation"],
  "event_count": <number of events analyzed>
}

Guidelines:
- Be factual and neutral. No speculation beyond what the data supports.
- threat_level criteria: CRITICAL = active large-scale strikes or mass casualties, HIGH = multiple strike events or military escalation, MEDIUM = isolated incidents or troop movements, LOW = routine monitoring or minimal activity.
- key_developments: most significant events first, max 5 items.
- escalation_indicators: patterns suggesting increased conflict risk. Empty array if none.
- Keep summary_text under 500 words.`;

/**
 * Shape of an event passed to the prompt builder.
 */
export interface SummaryEventInput {
  event_type: string;
  location_name: string;
  country: string;
  description: string | null;
  confidence_score: number;
  casualties_reported: number | null;
  source_name: string;
  event_timestamp: string;
}

/**
 * Build the user prompt from a list of recent events.
 */
export function buildUserPrompt(events: SummaryEventInput[]): string {
  const eventLines = events.map((e, i) => {
    const parts = [
      `${i + 1}. [${e.event_type.toUpperCase()}]`,
      `Location: ${e.location_name}, ${e.country}`,
      `Time: ${e.event_timestamp}`,
      `Source: ${e.source_name} (confidence: ${e.confidence_score})`,
    ];

    if (e.description) {
      parts.push(`Description: ${e.description}`);
    }
    if (e.casualties_reported !== null && e.casualties_reported > 0) {
      parts.push(`Casualties reported: ${e.casualties_reported}`);
    }

    return parts.join('\n   ');
  });

  return `Analyze these ${events.length} conflict events from the past hour and produce a situation summary:\n\n${eventLines.join('\n\n')}`;
}

/**
 * Expected shape of the parsed Claude response.
 */
export interface SituationSummaryResponse {
  summary_text: string;
  threat_level: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  key_developments: string[];
  escalation_indicators: string[];
  event_count: number;
}
