/**
 * Tests for NLP extraction validation utilities.
 *
 * Tests the pure validation logic (validateExtraction, VALID_EVENT_TYPES,
 * VALID_COUNTRIES). Does NOT call the Anthropic API -- only tests data
 * validation and sanitization.
 */

import { describe, it, expect } from 'vitest';
import {
  VALID_EVENT_TYPES,
  VALID_COUNTRIES,
  validateExtraction,
} from '../processing/nlp-extractor';

// ---------------------------------------------------------------------------
// VALID_EVENT_TYPES
// ---------------------------------------------------------------------------

describe('VALID_EVENT_TYPES', () => {
  const expectedTypes = [
    'missile_strike',
    'drone_strike',
    'missile_launch',
    'drone_launch',
    'interception',
    'military_base',
    'troop_movement',
    'infrastructure_hit',
  ];

  it.each(expectedTypes)('accepts valid event type: %s', (type) => {
    expect(VALID_EVENT_TYPES.has(type)).toBe(true);
  });

  it('rejects invalid event types', () => {
    expect(VALID_EVENT_TYPES.has('earthquake')).toBe(false);
    expect(VALID_EVENT_TYPES.has('flood')).toBe(false);
    expect(VALID_EVENT_TYPES.has('car_bomb')).toBe(false);
    expect(VALID_EVENT_TYPES.has('')).toBe(false);
  });

  it('has exactly 8 event types', () => {
    expect(VALID_EVENT_TYPES.size).toBe(8);
  });
});

// ---------------------------------------------------------------------------
// VALID_COUNTRIES
// ---------------------------------------------------------------------------

describe('VALID_COUNTRIES', () => {
  const expectedCountries = [
    'Iran',
    'Israel',
    'Yemen',
    'Lebanon',
    'Syria',
    'Iraq',
    'Palestine',
  ];

  it.each(expectedCountries)('accepts valid country: %s', (country) => {
    expect(VALID_COUNTRIES.has(country)).toBe(true);
  });

  it('rejects countries outside the monitoring region', () => {
    expect(VALID_COUNTRIES.has('USA')).toBe(false);
    expect(VALID_COUNTRIES.has('Russia')).toBe(false);
    expect(VALID_COUNTRIES.has('China')).toBe(false);
    expect(VALID_COUNTRIES.has('')).toBe(false);
  });

  it('is case-sensitive (country names are capitalized)', () => {
    expect(VALID_COUNTRIES.has('iran')).toBe(false);
    expect(VALID_COUNTRIES.has('IRAN')).toBe(false);
    expect(VALID_COUNTRIES.has('Iran')).toBe(true);
  });

  it('has exactly 7 countries', () => {
    expect(VALID_COUNTRIES.size).toBe(7);
  });
});

// ---------------------------------------------------------------------------
// validateExtraction
// ---------------------------------------------------------------------------

describe('validateExtraction', () => {
  it('returns null for null input', () => {
    expect(validateExtraction(null)).toBeNull();
  });

  it('returns null for undefined input', () => {
    expect(validateExtraction(undefined)).toBeNull();
  });

  it('returns null for non-object input', () => {
    expect(validateExtraction('string')).toBeNull();
    expect(validateExtraction(123)).toBeNull();
    expect(validateExtraction(true)).toBeNull();
  });

  it('returns non-conflict event correctly', () => {
    const result = validateExtraction({ isConflictEvent: false });
    expect(result).not.toBeNull();
    expect(result!.isConflictEvent).toBe(false);
    expect(result!.eventType).toBe('');
    expect(result!.confidence).toBe(0);
  });

  it('validates a complete conflict event', () => {
    const input = {
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      country: 'Iran',
      description: 'Missile strike reported in Tehran targeting military facility',
      weaponType: 'ballistic missile',
      casualties: 5,
      timestamp: '2026-03-04T10:00:00Z',
      confidence: 0.85,
    };

    const result = validateExtraction(input);
    expect(result).not.toBeNull();
    expect(result!.isConflictEvent).toBe(true);
    expect(result!.eventType).toBe('missile_strike');
    expect(result!.location).toBe('Tehran');
    expect(result!.country).toBe('Iran');
    expect(result!.weaponType).toBe('ballistic missile');
    expect(result!.casualties).toBe(5);
    expect(result!.confidence).toBe(0.85);
  });

  it('returns null when required string fields are missing', () => {
    // Missing eventType
    expect(validateExtraction({
      isConflictEvent: true,
      location: 'Tehran',
      country: 'Iran',
      description: 'test',
    })).toBeNull();

    // Missing location
    expect(validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      country: 'Iran',
      description: 'test',
    })).toBeNull();

    // Missing country
    expect(validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      description: 'test',
    })).toBeNull();

    // Missing description
    expect(validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      country: 'Iran',
    })).toBeNull();
  });

  it('returns null when required fields have wrong types', () => {
    expect(validateExtraction({
      isConflictEvent: true,
      eventType: 123,            // should be string
      location: 'Tehran',
      country: 'Iran',
      description: 'test',
    })).toBeNull();
  });

  it('falls back to "missile_strike" for unrecognized event type', () => {
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'unknown_type',
      location: 'Tehran',
      country: 'Iran',
      description: 'An event occurred',
      confidence: 0.5,
    });

    expect(result).not.toBeNull();
    expect(result!.eventType).toBe('missile_strike');
  });

  it('keeps unrecognized country as-is', () => {
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Cairo',
      country: 'Egypt',
      description: 'Something happened in Egypt',
      confidence: 0.5,
    });

    expect(result).not.toBeNull();
    expect(result!.country).toBe('Egypt');
  });

  it('clamps confidence to 0-1 range', () => {
    const tooHigh = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      country: 'Iran',
      description: 'test',
      confidence: 5.0,
    });
    expect(tooHigh!.confidence).toBe(1.0);

    const tooLow = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      country: 'Iran',
      description: 'test',
      confidence: -2.0,
    });
    expect(tooLow!.confidence).toBe(0);
  });

  it('defaults confidence to 0.5 when not provided', () => {
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      country: 'Iran',
      description: 'test',
    });

    expect(result!.confidence).toBe(0.5);
  });

  it('truncates description to 500 characters', () => {
    const longDesc = 'A'.repeat(600);
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Tehran',
      country: 'Iran',
      description: longDesc,
      confidence: 0.5,
    });

    expect(result!.description.length).toBe(500);
  });

  it('handles optional fields gracefully when missing', () => {
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'drone_strike',
      location: 'Sanaa',
      country: 'Yemen',
      description: 'Drone strike reported',
      confidence: 0.7,
    });

    expect(result).not.toBeNull();
    expect(result!.weaponType).toBeUndefined();
    expect(result!.casualties).toBeUndefined();
    expect(result!.timestamp).toBeUndefined();
  });

  it('rounds casualties to nearest integer', () => {
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Gaza',
      country: 'Palestine',
      description: 'Strike with casualties',
      confidence: 0.8,
      casualties: 3.7,
    });

    expect(result!.casualties).toBe(4);
  });

  it('rejects negative casualties', () => {
    const result = validateExtraction({
      isConflictEvent: true,
      eventType: 'missile_strike',
      location: 'Gaza',
      country: 'Palestine',
      description: 'Strike reported',
      confidence: 0.8,
      casualties: -1,
    });

    expect(result!.casualties).toBeUndefined();
  });
});
