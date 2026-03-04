/**
 * Great-circle arc calculation utilities for flight path visualization.
 *
 * Uses the Haversine-based intermediate point formula to compute smooth
 * arcs between launch and impact coordinates. The arc curves upward
 * (perpendicular to the great circle) proportional to distance, giving
 * a realistic ballistic trajectory appearance.
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Haversine distance in kilometers between two points.
 */
export function haversineDistance(
  from: [number, number],
  to: [number, number]
): number {
  const [lat1, lng1] = from;
  const [lat2, lng2] = to;

  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c; // Earth radius in km
}

// ---------------------------------------------------------------------------
// Great-circle intermediate point
// ---------------------------------------------------------------------------

/**
 * Returns an intermediate point along the great circle between two points.
 * @param from  [lat, lng] in degrees
 * @param to    [lat, lng] in degrees
 * @param f     fraction along the route (0 = from, 1 = to)
 */
function intermediatePoint(
  from: [number, number],
  to: [number, number],
  f: number
): [number, number] {
  const lat1 = from[0] * DEG_TO_RAD;
  const lng1 = from[1] * DEG_TO_RAD;
  const lat2 = to[0] * DEG_TO_RAD;
  const lng2 = to[1] * DEG_TO_RAD;

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2
      )
    );

  if (d < 1e-10) return from;

  const a = Math.sin((1 - f) * d) / Math.sin(d);
  const b = Math.sin(f * d) / Math.sin(d);

  const x =
    a * Math.cos(lat1) * Math.cos(lng1) + b * Math.cos(lat2) * Math.cos(lng2);
  const y =
    a * Math.cos(lat1) * Math.sin(lng1) + b * Math.cos(lat2) * Math.sin(lng2);
  const z = a * Math.sin(lat1) + b * Math.sin(lat2);

  const lat = Math.atan2(z, Math.sqrt(x ** 2 + y ** 2));
  const lng = Math.atan2(y, x);

  return [lat * RAD_TO_DEG, lng * RAD_TO_DEG];
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Calculate arc points for a flight path between two coordinates.
 *
 * The arc "bulges" perpendicular to the great circle route, peaking at the
 * midpoint. The bulge magnitude is proportional to the distance so short
 * paths have subtle curves while long-range missiles show dramatic arcs.
 *
 * @param from       [lat, lng] launch point
 * @param to         [lat, lng] impact point
 * @param numPoints  number of intermediate points (default 50)
 * @returns          Array of [lat, lng] pairs forming the arc
 */
export function calculateArcPoints(
  from: [number, number],
  to: [number, number],
  numPoints: number = 50
): [number, number][] {
  const points: [number, number][] = [];
  const dist = haversineDistance(from, to);

  // Arc height factor: longer distances get taller arcs.
  // Scale: ~0.15 degrees per 100 km, capped at 5 degrees of latitude offset.
  const maxArcHeight = Math.min(dist * 0.0015, 5);

  // Perpendicular direction: rotate the from->to vector 90 degrees.
  const dLat = to[0] - from[0];
  const dLng = to[1] - from[1];
  const len = Math.sqrt(dLat ** 2 + dLng ** 2);

  // Normalized perpendicular (rotated 90 degrees counterclockwise).
  // Always push "upward" (positive latitude offset when possible).
  let perpLat = -dLng;
  let perpLng = dLat;

  if (len > 1e-10) {
    perpLat /= len;
    perpLng /= len;
  }

  // Ensure the arc curves "northward" (or upward on the map) for visual clarity.
  // If the perpendicular points south, flip it.
  if (perpLat < 0) {
    perpLat = -perpLat;
    perpLng = -perpLng;
  }

  // If points are roughly at same latitude, ensure arc goes upward
  if (Math.abs(perpLat) < 0.1) {
    perpLat = 1;
    perpLng = 0;
  }

  for (let i = 0; i <= numPoints; i++) {
    const f = i / numPoints;

    // Great-circle intermediate point
    const [gcLat, gcLng] = intermediatePoint(from, to, f);

    // Parabolic arc offset: peaks at f=0.5, zero at f=0 and f=1
    const arcOffset = maxArcHeight * 4 * f * (1 - f);

    // Apply perpendicular offset for the arc bulge
    const lat = gcLat + perpLat * arcOffset;
    const lng = gcLng + perpLng * arcOffset;

    points.push([lat, lng]);
  }

  return points;
}

// ---------------------------------------------------------------------------
// WKT/EWKT coordinate parser for mock data
// ---------------------------------------------------------------------------

/**
 * Parse a PostGIS EWKT POINT string into [lat, lng].
 * Expected format: "SRID=4326;POINT(lng lat)" or "POINT(lng lat)"
 * Note: PostGIS stores as (longitude latitude), we return [lat, lng].
 */
export function parsePointWKT(wkt: string): [number, number] | null {
  const match = wkt.match(/POINT\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/);
  if (!match) return null;
  const lng = parseFloat(match[1]);
  const lat = parseFloat(match[2]);
  return [lat, lng];
}
