export type PriceRange = "$" | "$$" | "$$$" | "$$$$";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Cafe {
  id: string;
  name: string;
  address: string;
  area: string;
  /** 1–5. Not available for OpenStreetMap cafes. */
  rating?: number;
  /** Not available for OpenStreetMap cafes. */
  priceRange?: PriceRange;
  wifiAvailable: boolean;
  coordinates: Coordinates;
}

export interface Filters {
  search: string;
  price: PriceRange | "all";
  wifiOnly: boolean;
  favoritesOnly: boolean;
  sortBy: "rating" | "price" | "name" | "distance";
}
