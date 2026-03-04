/**
 * Tests for the NASA FIRMS thermal anomaly military strike classifier.
 *
 * Tests the pure classifyThermalAnomaly and nearestHotspotName functions.
 * Does NOT require any external APIs or database connections.
 */

import { describe, it, expect } from 'vitest';
import {
  classifyThermalAnomaly,
  nearestHotspotName,
  type ThermalDetection,
  type ClassificationResult,
} from '../utils/strike-classifier';

// ---------------------------------------------------------------------------
// Helper: create a thermal detection with defaults
// ---------------------------------------------------------------------------

function makeDetection(overrides: Partial<ThermalDetection> = {}): ThermalDetection {
  return {
    latitude: 32.65,          // Isfahan (conflict zone)
    longitude: 51.67,
    frp: 50,                  // moderate FRP
    confidence: 'nominal',
    daynight: 'D',            // daytime
    acqDate: '2026-03-04',
    acqTime: '1200',
    brightTi4: 350,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// classifyThermalAnomaly - main scoring
// ---------------------------------------------------------------------------

describe('classifyThermalAnomaly', () => {
  it('returns a ClassificationResult with all expected fields', () => {
    const result = classifyThermalAnomaly(makeDetection());
    expect(result).toHaveProperty('militaryProbability');
    expect(result).toHaveProperty('factors');
    expect(result).toHaveProperty('isLikelyMilitary');
    expect(typeof result.militaryProbability).toBe('number');
    expect(typeof result.isLikelyMilitary).toBe('boolean');
  });

  it('probability is between 0 and 1', () => {
    const result = classifyThermalAnomaly(makeDetection());
    expect(result.militaryProbability).toBeGreaterThanOrEqual(0);
    expect(result.militaryProbability).toBeLessThanOrEqual(1);
  });

  it('high FRP in conflict zone at night = high military probability', () => {
    const result = classifyThermalAnomaly(makeDetection({
      latitude: 32.65,       // Isfahan (conflict hotspot)
      longitude: 51.67,
      frp: 80,               // high FRP
      confidence: 'high',
      daynight: 'N',         // nighttime
      brightTi4: 450,        // very high brightness
    }));

    expect(result.militaryProbability).toBeGreaterThan(0.6);
    expect(result.isLikelyMilitary).toBe(true);
  });

  it('low FRP near industrial site = low military probability', () => {
    const result = classifyThermalAnomaly(makeDetection({
      // Abadan Refinery: lat 30.43, lng 49.04, radius 5km
      latitude: 30.43,
      longitude: 49.04,
      frp: 5,                // low FRP
      confidence: 'low',
      daynight: 'D',         // daytime
      brightTi4: 280,        // low brightness
    }));

    // Industrial exclusion penalty of -0.30 should drive score down
    expect(result.militaryProbability).toBeLessThan(0.3);
    expect(result.isLikelyMilitary).toBe(false);
  });

  it('applies industrial exclusion penalty', () => {
    const result = classifyThermalAnomaly(makeDetection({
      // Near Isfahan Refinery (lat 32.33, lng 51.68, radius 5km)
      latitude: 32.33,
      longitude: 51.68,
      frp: 50,
    }));

    expect(result.factors.industrialExclusion).toBe(-0.3);
  });

  it('no industrial penalty for non-industrial location', () => {
    const result = classifyThermalAnomaly(makeDetection({
      // Gaza Strip area - no industrial sites nearby
      latitude: 31.50,
      longitude: 34.47,
    }));

    expect(result.factors.industrialExclusion).toBe(0);
  });

  it('probability never goes below 0 even with industrial penalty', () => {
    const result = classifyThermalAnomaly(makeDetection({
      // Industrial site with minimal other scores
      latitude: 30.43,       // Abadan Refinery
      longitude: 49.04,
      frp: 1,
      confidence: 'low',
      daynight: 'D',
      brightTi4: 200,
    }));

    expect(result.militaryProbability).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------
// classifyThermalAnomaly - individual factor scoring
// ---------------------------------------------------------------------------

describe('classifyThermalAnomaly - individual factors', () => {
  it('conflict zone proximity: inside hotspot radius = 0.25', () => {
    const result = classifyThermalAnomaly(makeDetection({
      latitude: 32.65,       // Isfahan hotspot center
      longitude: 51.67,
    }));

    expect(result.factors.conflictZone).toBe(0.25);
  });

  it('conflict zone proximity: far from any hotspot = ~0', () => {
    const result = classifyThermalAnomaly(makeDetection({
      latitude: 10.0,        // Way south of any hotspot
      longitude: 40.0,
    }));

    expect(result.factors.conflictZone).toBe(0);
  });

  it('FRP intensity: very high FRP (100 MW) = max 0.25', () => {
    const result = classifyThermalAnomaly(makeDetection({ frp: 100 }));
    expect(result.factors.frpIntensity).toBe(0.25);
  });

  it('FRP intensity: scales linearly with FRP', () => {
    const low = classifyThermalAnomaly(makeDetection({ frp: 10 }));
    const high = classifyThermalAnomaly(makeDetection({ frp: 80 }));
    expect(high.factors.frpIntensity).toBeGreaterThan(low.factors.frpIntensity);
  });

  it('FRP intensity: caps at 0.25 for FRP > 100', () => {
    const result = classifyThermalAnomaly(makeDetection({ frp: 200 }));
    expect(result.factors.frpIntensity).toBe(0.25);
  });

  it('time of day: nighttime scores 0.15', () => {
    const result = classifyThermalAnomaly(makeDetection({ daynight: 'N' }));
    expect(result.factors.timeOfDay).toBe(0.15);
  });

  it('time of day: daytime scores 0.05', () => {
    const result = classifyThermalAnomaly(makeDetection({ daynight: 'D' }));
    expect(result.factors.timeOfDay).toBe(0.05);
  });

  it('confidence: high = 0.15', () => {
    const result = classifyThermalAnomaly(makeDetection({ confidence: 'high' }));
    expect(result.factors.confidence).toBe(0.15);
  });

  it('confidence: nominal = 0.10', () => {
    const result = classifyThermalAnomaly(makeDetection({ confidence: 'nominal' }));
    expect(result.factors.confidence).toBe(0.1);
  });

  it('confidence: low = 0.05', () => {
    const result = classifyThermalAnomaly(makeDetection({ confidence: 'low' }));
    expect(result.factors.confidence).toBe(0.05);
  });

  it('brightness: very high (> 400 K) = 0.20', () => {
    const result = classifyThermalAnomaly(makeDetection({ brightTi4: 450 }));
    expect(result.factors.brightness).toBe(0.2);
  });

  it('brightness: high (351-400 K) = 0.15', () => {
    const result = classifyThermalAnomaly(makeDetection({ brightTi4: 375 }));
    expect(result.factors.brightness).toBe(0.15);
  });

  it('brightness: moderate (301-350 K) = 0.10', () => {
    const result = classifyThermalAnomaly(makeDetection({ brightTi4: 325 }));
    expect(result.factors.brightness).toBe(0.1);
  });

  it('brightness: low (<= 300 K) = 0.05', () => {
    const result = classifyThermalAnomaly(makeDetection({ brightTi4: 250 }));
    expect(result.factors.brightness).toBe(0.05);
  });
});

// ---------------------------------------------------------------------------
// classifyThermalAnomaly - isLikelyMilitary threshold
// ---------------------------------------------------------------------------

describe('classifyThermalAnomaly - isLikelyMilitary threshold', () => {
  it('probability >= 0.6 means isLikelyMilitary is true', () => {
    // Build a high-scoring detection
    const result = classifyThermalAnomaly(makeDetection({
      latitude: 32.65,
      longitude: 51.67,
      frp: 80,
      confidence: 'high',
      daynight: 'N',
      brightTi4: 450,
    }));

    expect(result.militaryProbability).toBeGreaterThanOrEqual(0.6);
    expect(result.isLikelyMilitary).toBe(true);
  });

  it('probability < 0.6 means isLikelyMilitary is false', () => {
    // Build a low-scoring detection far from conflict zones
    const result = classifyThermalAnomaly(makeDetection({
      latitude: 10.0,
      longitude: 40.0,
      frp: 5,
      confidence: 'low',
      daynight: 'D',
      brightTi4: 250,
    }));

    expect(result.militaryProbability).toBeLessThan(0.6);
    expect(result.isLikelyMilitary).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// nearestHotspotName
// ---------------------------------------------------------------------------

describe('nearestHotspotName', () => {
  it('returns a string with hotspot name and distance', () => {
    const name = nearestHotspotName(32.65, 51.67);
    expect(typeof name).toBe('string');
    expect(name).toContain('Isfahan');
    expect(name).toMatch(/~\d+ km/);
  });

  it('returns closest hotspot for Gaza coordinates', () => {
    const name = nearestHotspotName(31.50, 34.47);
    expect(name).toContain('Gaza');
  });

  it('returns closest hotspot for Tehran coordinates', () => {
    const name = nearestHotspotName(35.69, 51.39);
    expect(name).toContain('Tehran');
  });

  it('returns closest hotspot for Sanaa coordinates', () => {
    const name = nearestHotspotName(15.37, 44.19);
    expect(name).toContain('Sanaa');
  });

  it('always returns a result (never throws)', () => {
    // Even for coordinates far from any hotspot
    expect(() => nearestHotspotName(0, 0)).not.toThrow();
    const name = nearestHotspotName(0, 0);
    expect(name).toBeTruthy();
  });
});
