import { distanceKm } from "./location";
import type { Cafe, Coordinates, Filters, PriceRange } from "./types";

/** Returns the cafes that match all active filters. */
export function filterCafes(
  cafes: Cafe[],
  filters: Filters,
  favorites: ReadonlySet<string>,
): Cafe[] {
  const search = filters.search.toLowerCase();

  return cafes.filter((cafe) => {
    const searchMatch =
      search === "" ||
      cafe.name.toLowerCase().includes(search) ||
      cafe.area.toLowerCase().includes(search);
    const priceMatch =
      filters.price === "all" || cafe.priceRange === filters.price;
    const wifiMatch = !filters.wifiOnly || cafe.wifiAvailable;
    const favoriteMatch = !filters.favoritesOnly || favorites.has(cafe.id);

    return searchMatch && priceMatch && wifiMatch && favoriteMatch;
  });
}

/**
 * Returns a sorted copy of the cafes.
 * Sorting by distance needs `userLocation`; without it the order is unchanged.
 */
export function sortCafes(
  cafes: Cafe[],
  sortBy: Filters["sortBy"],
  userLocation?: Coordinates,
): Cafe[] {
  const sortedCafes = [...cafes];

  if (sortBy === "rating") {
    // Cafes without a rating go last
    sortedCafes.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  } else if (sortBy === "name") {
    sortedCafes.sort((a, b) => a.name.localeCompare(b.name, "el"));
  } else if (sortBy === "price") {
    sortedCafes.sort((a, b) => priceValue(a) - priceValue(b));
  } else if (sortBy === "distance" && userLocation) {
    sortedCafes.sort(
      (a, b) =>
        distanceKm(userLocation, a.coordinates) -
        distanceKm(userLocation, b.coordinates),
    );
  }

  return sortedCafes;
}

const priceOrder: Record<PriceRange, number> = {
  $: 1,
  $$: 2,
  $$$: 3,
  $$$$: 4,
};

/** Numeric value for sorting by price. Cafes without a price go last. */
function priceValue(cafe: Cafe): number {
  if (cafe.priceRange === undefined) {
    return Infinity;
  }
  return priceOrder[cafe.priceRange];
}
