/**
 * Cron job handler: Generate AI situation summaries using Claude Haiku.
 *
 * Runs hourly. Fetches the last hour of conflict events from Supabase,
 * sends them to Claude for analysis, and stores the structured summary
 * back in the situation_summaries table.
 */

import Anthropic from '@anthropic-ai/sdk';
import { getSupabaseClient } from '../lib/supabase';
import { logger } from '../lib/logger';
import {
  SITUATION_SUMMARY_SYSTEM_PROMPT,
  buildUserPrompt,
  type SummaryEventInput,
  type SituationSummaryResponse,
} from '../prompts/summary-prompt';

/**
 * Validate that a parsed object conforms to SituationSummaryResponse.
 */
function validateSummaryResponse(data: unknown): data is SituationSummaryResponse {
  if (typeof data !== 'object' || data === null) return false;

  const obj = data as Record<string, unknown>;

  if (typeof obj.summary_text !== 'string' || obj.summary_text.length === 0) return false;

  const validThreatLevels = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  if (!validThreatLevels.includes(obj.threat_level as string)) return false;

  if (!Array.isArray(obj.key_developments)) return false;
  if (!Array.isArray(obj.escalation_indicators)) return false;
  if (typeof obj.event_count !== 'number') return false;

  return true;
}

/**
 * Map uppercase threat level from Claude to lowercase for database enum.
 */
function mapThreatLevel(level: string): 'critical' | 'high' | 'medium' | 'low' {
  const mapping: Record<string, 'critical' | 'high' | 'medium' | 'low'> = {
    CRITICAL: 'critical',
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low',
  };
  return mapping[level] ?? 'low';
}

/**
 * Generate an hourly AI situation summary from recent conflict events.
 *
 * Flow:
 * 1. Query conflict_events from the last hour
 * 2. If no events, skip generation
 * 3. Call Claude Haiku with the summary prompt
 * 4. Parse and validate the JSON response
 * 5. Insert into situation_summaries table
 */
export async function jobSituationSummary(): Promise<void> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    logger.warn('Situation summary skipped: ANTHROPIC_API_KEY not set');
    return;
  }

  const supabase = getSupabaseClient();

  // 1. Fetch events from the last hour
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const now = new Date().toISOString();

  const { data: events, error: fetchError } = await supabase
    .from('conflict_events')
    .select(
      'event_type, location_name, country, description, confidence_score, casualties_reported, source_name, event_timestamp'
    )
    .gte('event_timestamp', oneHourAgo)
    .order('event_timestamp', { ascending: false })
    .limit(100);

  if (fetchError) {
    logger.error('Situation summary: failed to fetch events', fetchError);
    return;
  }

  // 2. Skip if no recent events
  if (!events || events.length === 0) {
    logger.info('Situation summary: no events in the last hour, skipping');
    return;
  }

  logger.info('Situation summary: generating from recent events', {
    eventCount: events.length,
  });

  // 3. Call Claude Haiku
  const anthropic = new Anthropic({ apiKey });

  const summaryEvents: SummaryEventInput[] = events.map((e) => ({
    event_type: e.event_type,
    location_name: e.location_name,
    country: e.country,
    description: e.description,
    confidence_score: e.confidence_score,
    casualties_reported: e.casualties_reported,
    source_name: e.source_name,
    event_timestamp: e.event_timestamp,
  }));

  const userPrompt = buildUserPrompt(summaryEvents);

  const message = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20241022',
    max_tokens: 1024,
    system: SITUATION_SUMMARY_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userPrompt }],
  });

  // 4. Parse the response
  const textBlock = message.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    logger.error('Situation summary: no text content in Claude response');
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(textBlock.text);
  } catch {
    logger.error('Situation summary: failed to parse Claude JSON response', undefined, {
      rawText: textBlock.text.slice(0, 500),
    });
    return;
  }

  if (!validateSummaryResponse(parsed)) {
    logger.error('Situation summary: invalid response schema from Claude', undefined, {
      parsed,
    });
    return;
  }

  const summary = parsed as SituationSummaryResponse;

  // 5. Insert into situation_summaries table
  const { error: insertError } = await supabase.from('situation_summaries').insert({
    summary_text: summary.summary_text,
    threat_level: mapThreatLevel(summary.threat_level),
    key_developments: summary.key_developments,
    escalation_indicators: summary.escalation_indicators,
    event_count: summary.event_count,
    time_range_start: oneHourAgo,
    time_range_end: now,
  });

  if (insertError) {
    logger.error('Situation summary: failed to insert summary', insertError);
    return;
  }

  logger.info('Situation summary: generated successfully', {
    threatLevel: summary.threat_level,
    eventCount: summary.event_count,
    keyDevelopments: summary.key_developments.length,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
  });
}
