import type { Cafe, Coordinates } from "./types";

/** Search radius around the user, in meters. */
export const SEARCH_RADIUS_M = 1500;

/** Public Overpass API servers, tried in order until one responds. */
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
] as const;

/** Overpass query: all named cafes within SEARCH_RADIUS_M of the location. */
function buildQuery({ latitude, longitude }: Coordinates): string {
  return `[out:json][timeout:25];
node["amenity"="cafe"]["name"](around:${SEARCH_RADIUS_M},${latitude},${longitude});
out body 60;`;
}

/**
 * Fetches raw cafe data from the Overpass API.
 * Returns `unknown`: the response is validated by `parseOverpassResponse`.
 */
export async function fetchNearbyCafes(location: Coordinates): Promise<unknown> {
  const url = (endpoint: string) =>
    `${endpoint}?data=${encodeURIComponent(buildQuery(location))}`;

  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(url(endpoint), {
        signal: AbortSignal.timeout(20_000),
      });

      // fetch does not reject on HTTP errors, only on network failures
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: unknown = await response.json();
      return data;
    } catch (error) {
      console.warn(`${endpoint} failed:`, error);
      lastError = error;
    }
  }

  throw new Error("Κανένα server του OpenStreetMap δεν απάντησε. Δοκίμασε ξανά σε λίγο.", {
    cause: lastError,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Converts an Overpass response into cafes.
 *
 * Expected shape:
 *   { "elements": [ { "type": "node", "id": 123, "lat": 37.97, "lon": 23.72,
 *                     "tags": { "name": "...", "addr:street": "...", "addr:housenumber": "...",
 *                               "addr:suburb": "...", "addr:city": "...", "internet_access": "wlan" } } ] }
 *
 * - Elements without numeric lat/lon or a string name are skipped.
 * - id: `osm-${id}`
 * - address: "street housenumber", or "" if missing
 * - area: addr:suburb, else addr:city
 * - wifiAvailable: internet_access is "wlan", "yes" or "wifi"
 * - rating / priceRange are not available in OSM and are left out.
 */
export function parseOverpassResponse(data: unknown): Cafe[] {
  // TODO: implement
  void data;
  void isRecord;
  return [];
}
