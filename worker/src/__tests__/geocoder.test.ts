/**
 * Tests for the geocoding system.
 *
 * Focuses on pure functions: extractLocationFromText and the
 * curated dictionary lookup (via middle-east-locations.ts).
 * Does NOT test Supabase cache or Nominatim API layers.
 */

import { describe, it, expect } from 'vitest';
import { extractLocationFromText } from '../processing/geocoder';
import { lookupLocation, KNOWN_LOCATIONS } from '../data/middle-east-locations';

// ---------------------------------------------------------------------------
// extractLocationFromText
// ---------------------------------------------------------------------------

describe('extractLocationFromText', () => {
  it('returns null for empty string', () => {
    expect(extractLocationFromText('')).toBeNull();
  });

  it('returns null for undefined-ish input', () => {
    // The function signature accepts string, but guard against empty
    expect(extractLocationFromText('')).toBeNull();
  });

  it('extracts location after "in"', () => {
    // The regex captures 1-3 words after the preposition (multi-word location support)
    const result = extractLocationFromText('Explosions reported in Tehran overnight');
    expect(result).toContain('Tehran');
  });

  it('extracts location after "near"', () => {
    const result = extractLocationFromText('Missile intercepted near Haifa Bay');
    expect(result).toBe('Haifa Bay');
  });

  it('extracts location after "at"', () => {
    // The regex captures up to 3 words: "Isfahan facility"
    const result = extractLocationFromText('Strike reported at Isfahan facility');
    expect(result).toContain('Isfahan');
  });

  it('extracts location after "targeting"', () => {
    // The regex captures up to 3 words: "Sanaa military base"
    const result = extractLocationFromText('Drone targeting Sanaa military base');
    expect(result).toContain('Sanaa');
  });

  it('extracts location after "over"', () => {
    const result = extractLocationFromText('Intercept over Tel Aviv');
    expect(result).toBe('Tel Aviv');
  });

  it('extracts proper noun at start of title', () => {
    const result = extractLocationFromText('Gaza under heavy bombardment');
    expect(result).toBe('Gaza');
  });

  it('ignores generic words at start', () => {
    // "Breaking" is in the generic set
    const result = extractLocationFromText('Breaking news about conflict');
    // Should not return "Breaking"
    expect(result).not.toBe('Breaking');
  });

  it('extracts location phrase including trailing words', () => {
    // The regex captures up to 3 words: [A-Z][a-z]+ followed by {0,2} [A-Za-z-]+
    // This is by design -- the result is passed to lookupLocation for resolution
    const result = extractLocationFromText('Attack in Tehran due to escalation');
    expect(result).not.toBeNull();
    expect(result!).toContain('Tehran');
  });

  it('handles multi-word location after preposition', () => {
    const result = extractLocationFromText('Rockets fired from Southern Lebanon');
    expect(result).toBe('Southern Lebanon');
  });
});

// ---------------------------------------------------------------------------
// lookupLocation (curated dictionary)
// ---------------------------------------------------------------------------

describe('lookupLocation', () => {
  it('returns null for empty string', () => {
    expect(lookupLocation('')).toBeNull();
  });

  it('returns null for null-ish input', () => {
    expect(lookupLocation('')).toBeNull();
  });

  it('finds "Tehran" (English, case-insensitive)', () => {
    const result = lookupLocation('Tehran');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tehran');
    expect(result!.country).toBe('Iran');
    expect(result!.latitude).toBeCloseTo(35.6892, 2);
    expect(result!.longitude).toBeCloseTo(51.389, 2);
  });

  it('finds "tehran" (all lowercase)', () => {
    const result = lookupLocation('tehran');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tehran');
  });

  it('finds "TEHRAN" (all uppercase)', () => {
    const result = lookupLocation('TEHRAN');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tehran');
  });

  it('finds Arabic/Farsi script for Tehran (\u062A\u0647\u0631\u0627\u0646)', () => {
    const result = lookupLocation('\u062A\u0647\u0631\u0627\u0646');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tehran');
    expect(result!.country).toBe('Iran');
  });

  it('finds Gaza in Arabic (\u063A\u0632\u0629)', () => {
    const result = lookupLocation('\u063A\u0632\u0629');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Gaza');
    expect(result!.country).toBe('Palestine');
  });

  it('finds Tel Aviv (multi-word)', () => {
    const result = lookupLocation('Tel Aviv');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tel Aviv');
    expect(result!.country).toBe('Israel');
  });

  it('finds "tel-aviv" alternate spelling', () => {
    const result = lookupLocation('tel-aviv');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tel Aviv');
  });

  it('finds location embedded in longer text', () => {
    // lookupLocation splits into words and checks individual words
    const result = lookupLocation('bombing near tehran today');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Tehran');
  });

  it('finds Sanaa with alternate spelling', () => {
    const result = lookupLocation('sanaa');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Sanaa');
    expect(result!.country).toBe('Yemen');
  });

  it('returns null for unknown location', () => {
    const result = lookupLocation('Atlantis');
    expect(result).toBeNull();
  });

  it('returns null for gibberish text', () => {
    const result = lookupLocation('xyzzy foobar baz');
    expect(result).toBeNull();
  });

  it('skips very short words (< 3 chars)', () => {
    // "qm" is 2 chars, should be skipped. "qom" (3 chars) would match.
    const result = lookupLocation('qm');
    expect(result).toBeNull();
  });

  it('finds Qom (3-char city)', () => {
    const result = lookupLocation('qom');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Qom');
  });

  it('finds multi-word location "khan yunis"', () => {
    const result = lookupLocation('Khan Yunis');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Khan Yunis');
    expect(result!.country).toBe('Palestine');
  });

  it('finds Bandar Abbas (2-word key)', () => {
    const result = lookupLocation('bandar abbas');
    expect(result).not.toBeNull();
    expect(result!.canonicalName).toBe('Bandar Abbas');
  });
});

// ---------------------------------------------------------------------------
// KNOWN_LOCATIONS data integrity
// ---------------------------------------------------------------------------

describe('KNOWN_LOCATIONS data integrity', () => {
  it('has entries for all major countries', () => {
    const countries = new Set(Object.values(KNOWN_LOCATIONS).map((l) => l.country));
    expect(countries).toContain('Iran');
    expect(countries).toContain('Israel');
    expect(countries).toContain('Yemen');
    expect(countries).toContain('Palestine');
    expect(countries).toContain('Lebanon');
    expect(countries).toContain('Syria');
    expect(countries).toContain('Iraq');
  });

  it('all entries have valid latitude range (-90 to 90)', () => {
    for (const [key, loc] of Object.entries(KNOWN_LOCATIONS)) {
      expect(loc.latitude, `${key} latitude out of range`).toBeGreaterThanOrEqual(-90);
      expect(loc.latitude, `${key} latitude out of range`).toBeLessThanOrEqual(90);
    }
  });

  it('all entries have valid longitude range (-180 to 180)', () => {
    for (const [key, loc] of Object.entries(KNOWN_LOCATIONS)) {
      expect(loc.longitude, `${key} longitude out of range`).toBeGreaterThanOrEqual(-180);
      expect(loc.longitude, `${key} longitude out of range`).toBeLessThanOrEqual(180);
    }
  });

  it('all entries have a non-empty canonicalName', () => {
    for (const [key, loc] of Object.entries(KNOWN_LOCATIONS)) {
      expect(loc.canonicalName, `${key} missing canonicalName`).toBeTruthy();
    }
  });
});
