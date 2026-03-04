/**
 * Tests for the deduplication system.
 *
 * Focuses on the pure diceCoefficient function (Dice's coefficient / bigram
 * similarity). Does NOT test Supabase-dependent functions (checkDuplicate,
 * incrementCorroboration, findNearbyEvents).
 */

import { describe, it, expect } from 'vitest';
import { diceCoefficient } from '../processing/deduplicator';

// ---------------------------------------------------------------------------
// diceCoefficient - basic behavior
// ---------------------------------------------------------------------------

describe('diceCoefficient', () => {
  it('returns 1 for identical strings', () => {
    const score = diceCoefficient('hello world', 'hello world');
    expect(score).toBe(1);
  });

  it('returns 0 for completely different strings', () => {
    const score = diceCoefficient('abc', 'xyz');
    expect(score).toBe(0);
  });

  it('returns 0 for empty first string', () => {
    expect(diceCoefficient('', 'hello')).toBe(0);
  });

  it('returns 0 for empty second string', () => {
    expect(diceCoefficient('hello', '')).toBe(0);
  });

  it('returns 0 for both empty strings', () => {
    expect(diceCoefficient('', '')).toBe(0);
  });

  it('returns a value between 0 and 1 for partial overlap', () => {
    const score = diceCoefficient(
      'Missile strike reported in Tehran',
      'Missile attack reported near Tehran',
    );
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(1);
  });

  it('returns high similarity for near-identical text', () => {
    const score = diceCoefficient(
      'Explosion reported in Isfahan nuclear facility',
      'Explosion reported at Isfahan nuclear facility',
    );
    // These share most bigrams
    expect(score).toBeGreaterThan(0.8);
  });

  it('returns low similarity for unrelated text', () => {
    const score = diceCoefficient(
      'Missile strike in Tehran causes damage',
      'Weather forecast sunny skies expected',
    );
    expect(score).toBeLessThan(0.3);
  });

  it('is case-insensitive', () => {
    const score1 = diceCoefficient('Tehran Strike', 'tehran strike');
    const score2 = diceCoefficient('TEHRAN STRIKE', 'tehran strike');
    // Both should be identical (normalization to lowercase)
    expect(score1).toBe(1);
    expect(score2).toBe(1);
  });

  it('ignores punctuation', () => {
    const score = diceCoefficient(
      'Breaking: missile strike!',
      'Breaking missile strike',
    );
    // After stripping non-alphanumeric chars, these should be very similar
    expect(score).toBeGreaterThan(0.9);
  });

  it('handles single-character strings (no bigrams)', () => {
    // A single character produces no bigrams => size 0 => returns 0
    expect(diceCoefficient('a', 'a')).toBe(1); // identical triggers early return
    expect(diceCoefficient('a', 'b')).toBe(0); // no bigrams
  });
});

// ---------------------------------------------------------------------------
// diceCoefficient - conflict event scenarios
// ---------------------------------------------------------------------------

describe('diceCoefficient - conflict event deduplication scenarios', () => {
  it('high similarity: same event from two sources', () => {
    const score = diceCoefficient(
      'Reports of drone strike targeting Houthi positions in Hodeidah port area',
      'Drone strike reported on Houthi targets near Hodeidah port',
    );
    expect(score).toBeGreaterThan(0.5);
  });

  it('medium similarity: related but distinct events', () => {
    const score = diceCoefficient(
      'Israeli airstrike on Gaza refugee camp kills 12',
      'Israeli forces strike targets in southern Gaza',
    );
    // Related topic but different details
    expect(score).toBeGreaterThan(0.2);
    expect(score).toBeLessThan(0.9);
  });

  it('low similarity: completely different regions', () => {
    const score = diceCoefficient(
      'Houthi missile launch from Yemen targeting Red Sea',
      'IDF ground operation in Jenin West Bank',
    );
    expect(score).toBeLessThan(0.3);
  });

  it('symmetry: score(a, b) equals score(b, a)', () => {
    const a = 'Missile launched from southern Lebanon';
    const b = 'Hezbollah fires rocket from Lebanon border';
    expect(diceCoefficient(a, b)).toBe(diceCoefficient(b, a));
  });
});
