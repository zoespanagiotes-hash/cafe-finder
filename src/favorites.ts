export const STORAGE_KEY = "cafe-finder:favorites";

/**
 * Reads favorite cafe ids from localStorage.
 * Returns an empty Set if nothing is stored or the stored value is invalid.
 */
export function loadFavorites(): Set<string> {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === null) {
    return new Set();
  }

  try {
    const parsed: unknown = JSON.parse(stored);
    if (
      Array.isArray(parsed) &&
      parsed.every((item) => typeof item === "string")
    ) {
      return new Set(parsed);
    }
  } catch {
    console.warn("Failed to parse favorites from localStorage");
  }
  return new Set();
}

export function saveFavorites(favorites: Set<string>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(favorites)));
}
