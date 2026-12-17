import type { Coordinates } from "./types";

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance between two points in km (Haversine formula). */
export function distanceKm(from: Coordinates, to: Coordinates): number {
  const φ1 = toRadians(from.latitude);
  const φ2 = toRadians(to.latitude);

  const Δφ = φ2 - φ1;
  const Δλ = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Asks the browser for the user's current position. */
export function getUserLocation(): Promise<Coordinates> {
  try {
    if (!("geolocation" in navigator)) {
      return Promise.reject(
        new Error("Ο browser σου δεν υποστηρίζει εντοπισμό τοποθεσίας"),
      );
    }

    return new Promise<Coordinates>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords: Coordinates = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          resolve(coords);
        },
        (error) => {
          reject(error);
        },
      );
    });
  } catch (error) {
    return Promise.reject(error);
  }
}
