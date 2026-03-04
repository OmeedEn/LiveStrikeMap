/**
 * Tests for the NATO Admiralty Code-adapted confidence scoring system.
 *
 * All functions under test are pure (no DB/API calls):
 * - calculateConfidence
 * - assessTextQuality
 * - isRecent
 * - confidenceToLabel
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  calculateConfidence,
  assessTextQuality,
  isRecent,
  confidenceToLabel,
} from '../processing/confidence';

// ---------------------------------------------------------------------------
// calculateConfidence
// ---------------------------------------------------------------------------

describe('calculateConfidence', () => {
  it('high reliability source + good quality + corroboration = high confidence', () => {
    const score = calculateConfidence(
      'acled',          // 0.95 reliability
      3,                // 3 corroborations
      true,             // has coordinates
      true,             // is recent
      0.9,              // high text quality
    );
    // Expected: 0.95*0.30 + 0.9*0.25 + min(log2(4)/3,1)*0.25 + 0.10 + 0.10
    // = 0.285 + 0.225 + 0.1667 + 0.10 + 0.10 = 0.8767
    expect(score).toBeGreaterThan(0.8);
    expect(score).toBeLessThanOrEqual(1.0);
  });

  it('low reliability source + poor quality = low confidence', () => {
    const score = calculateConfidence(
      'telegram',       // 0.50 reliability
      1,                // single source
      false,            // no coordinates
      false,            // not recent
      0.3,              // poor text quality
    );
    // Expected: 0.50*0.30 + 0.3*0.25 + min(log2(2)/3,1)*0.25 + 0.05 + 0.03
    // = 0.15 + 0.075 + 0.0833 + 0.05 + 0.03 = 0.3883
    expect(score).toBeLessThan(0.5);
    expect(score).toBeGreaterThan(0);
  });

  it('multiple corroborations increase score', () => {
    const singleSource = calculateConfidence('gdelt', 1, true, true, 0.7);
    const threeSources = calculateConfidence('gdelt', 3, true, true, 0.7);
    const tenSources = calculateConfidence('gdelt', 10, true, true, 0.7);

    expect(threeSources).toBeGreaterThan(singleSource);
    expect(tenSources).toBeGreaterThan(threeSources);
  });

  it('corroboration has diminishing returns', () => {
    const gain1to3 = calculateConfidence('gdelt', 3, true, true, 0.7)
      - calculateConfidence('gdelt', 1, true, true, 0.7);
    const gain3to10 = calculateConfidence('gdelt', 10, true, true, 0.7)
      - calculateConfidence('gdelt', 3, true, true, 0.7);

    // The gain from 1->3 should be larger than 3->10 (logarithmic)
    expect(gain1to3).toBeGreaterThan(gain3to10);
  });

  it('having coordinates increases score', () => {
    const withCoords = calculateConfidence('gdelt', 1, true, true, 0.7);
    const withoutCoords = calculateConfidence('gdelt', 1, false, true, 0.7);
    expect(withCoords).toBeGreaterThan(withoutCoords);
  });

  it('recency increases score', () => {
    const recent = calculateConfidence('gdelt', 1, true, true, 0.7);
    const old = calculateConfidence('gdelt', 1, true, false, 0.7);
    expect(recent).toBeGreaterThan(old);
  });

  it('unknown source gets default 0.50 reliability', () => {
    const knownScore = calculateConfidence('telegram', 1, true, true, 0.7);
    const unknownScore = calculateConfidence('unknown_source', 1, true, true, 0.7);
    // telegram = 0.50, unknown default = 0.50 -> same
    expect(unknownScore).toBe(knownScore);
  });

  it('score never exceeds 1.0', () => {
    const maxScore = calculateConfidence('acled', 100, true, true, 1.0);
    expect(maxScore).toBeLessThanOrEqual(1.0);
  });

  it('score is always non-negative', () => {
    const minScore = calculateConfidence('telegram', 0, false, false, 0);
    expect(minScore).toBeGreaterThanOrEqual(0);
  });

  it('returns a 4-decimal precision number', () => {
    const score = calculateConfidence('acled', 2, true, true, 0.7);
    const decimals = score.toString().split('.')[1]?.length ?? 0;
    expect(decimals).toBeLessThanOrEqual(4);
  });
});

// ---------------------------------------------------------------------------
// assessTextQuality
// ---------------------------------------------------------------------------

describe('assessTextQuality', () => {
  it('returns 0.1 for null/undefined', () => {
    expect(assessTextQuality(null)).toBe(0.1);
    expect(assessTextQuality(undefined)).toBe(0.1);
  });

  it('returns 0.1 for empty string', () => {
    expect(assessTextQuality('')).toBe(0.1);
  });

  it('returns 0.3 for short text (<= 50 chars)', () => {
    expect(assessTextQuality('Short headline about a strike')).toBe(0.3);
  });

  it('returns 0.5 for brief text (51-100 chars)', () => {
    const text = 'A'.repeat(60);
    expect(assessTextQuality(text)).toBe(0.5);
  });

  it('returns 0.7 for moderate text (101-200 chars)', () => {
    const text = 'A'.repeat(150);
    expect(assessTextQuality(text)).toBe(0.7);
  });

  it('returns 0.9 for detailed text (> 200 chars)', () => {
    const text = 'A'.repeat(250);
    expect(assessTextQuality(text)).toBe(0.9);
  });

  it('trims whitespace before measuring', () => {
    // 30 chars of content + lots of whitespace
    const text = '   ' + 'A'.repeat(30) + '   ';
    expect(assessTextQuality(text)).toBe(0.3);
  });
});

// ---------------------------------------------------------------------------
// isRecent
// ---------------------------------------------------------------------------

describe('isRecent', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns true for an event 1 hour ago', () => {
    const oneHourAgo = new Date(Date.now() - 1 * 60 * 60 * 1000);
    expect(isRecent(oneHourAgo)).toBe(true);
  });

  it('returns false for an event 3 hours ago (default 2h threshold)', () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);
    expect(isRecent(threeHoursAgo)).toBe(false);
  });

  it('returns true for a current-time event', () => {
    expect(isRecent(new Date())).toBe(true);
  });

  it('returns false for a future event', () => {
    const future = new Date(Date.now() + 60 * 60 * 1000);
    expect(isRecent(future)).toBe(false);
  });

  it('accepts ISO string input', () => {
    const recentISO = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    expect(isRecent(recentISO)).toBe(true);
  });

  it('respects custom hours threshold', () => {
    const fiveHoursAgo = new Date(Date.now() - 5 * 60 * 60 * 1000);
    expect(isRecent(fiveHoursAgo, 2)).toBe(false);
    expect(isRecent(fiveHoursAgo, 6)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// confidenceToLabel
// ---------------------------------------------------------------------------

describe('confidenceToLabel', () => {
  it('returns "confirmed" for score >= 0.90', () => {
    expect(confidenceToLabel(0.90)).toBe('confirmed');
    expect(confidenceToLabel(0.95)).toBe('confirmed');
    expect(confidenceToLabel(1.0)).toBe('confirmed');
  });

  it('returns "high" for score >= 0.70 and < 0.90', () => {
    expect(confidenceToLabel(0.70)).toBe('high');
    expect(confidenceToLabel(0.85)).toBe('high');
    expect(confidenceToLabel(0.89)).toBe('high');
  });

  it('returns "medium" for score >= 0.50 and < 0.70', () => {
    expect(confidenceToLabel(0.50)).toBe('medium');
    expect(confidenceToLabel(0.60)).toBe('medium');
    expect(confidenceToLabel(0.69)).toBe('medium');
  });

  it('returns "low" for score >= 0.30 and < 0.50', () => {
    expect(confidenceToLabel(0.30)).toBe('low');
    expect(confidenceToLabel(0.40)).toBe('low');
    expect(confidenceToLabel(0.49)).toBe('low');
  });

  it('returns "unverified" for score < 0.30', () => {
    expect(confidenceToLabel(0.29)).toBe('unverified');
    expect(confidenceToLabel(0.10)).toBe('unverified');
    expect(confidenceToLabel(0.0)).toBe('unverified');
  });
});
