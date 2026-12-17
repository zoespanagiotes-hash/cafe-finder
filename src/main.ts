import "./style.css";
import { cafes as sampleCafes } from "./data";
import { loadFavorites, saveFavorites } from "./favorites";
import { filterCafes, sortCafes } from "./filters";
import { distanceKm, getUserLocation } from "./location";
import {
  fetchNearbyCafes,
  parseOverpassResponse,
  SEARCH_RADIUS_M,
} from "./osm";
import type { Cafe, Coordinates, Filters } from "./types";

/** Returns the element matching the selector, or throws if it is missing. */
function getEl<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Δεν βρέθηκε το ${selector} στο HTML`);
  }
  return el;
}

const listEl = getEl<HTMLDivElement>("#cafe-list");
const countEl = getEl<HTMLParagraphElement>("#result-count");
const searchInput = getEl<HTMLInputElement>("#search");
const priceSelect = getEl<HTMLSelectElement>("#price");
const wifiCheckbox = getEl<HTMLInputElement>("#wifi");
const sortSelect = getEl<HTMLSelectElement>("#sort");
const favoritesOnlyCheckbox = getEl<HTMLInputElement>("#favorites-only");
const locateButton = getEl<HTMLButtonElement>("#locate");
const locationStatusEl = getEl<HTMLParagraphElement>("#location-status");
const distanceOption = getEl<HTMLOptionElement>(
  '#sort option[value="distance"]',
);
const realCafesButton = getEl<HTMLButtonElement>("#real-cafes");

const favorites = loadFavorites();
let userLocation: Coordinates | null = null;
let dataSource: "sample" | "osm" = "sample";
let allCafes: Cafe[] = sampleCafes;

/** Adds or removes a cafe from favorites. Returns the new state. */
function toggleFavorite(id: string): boolean {
  if (favorites.has(id)) {
    favorites.delete(id);
  } else {
    favorites.add(id);
  }
  saveFavorites(favorites);
  return favorites.has(id);
}

function setFavButtonState(
  button: HTMLButtonElement,
  cafe: Cafe,
  isFav: boolean,
): void {
  button.textContent = isFav ? "♥" : "♡";
  button.setAttribute("aria-pressed", String(isFav));
  button.setAttribute(
    "aria-label",
    isFav
      ? `Αφαίρεση του ${cafe.name} από τα αγαπημένα`
      : `Προσθήκη του ${cafe.name} στα αγαπημένα`,
  );
}

function createFavButton(cafe: Cafe): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "fav-btn";
  setFavButtonState(button, cafe, favorites.has(cafe.id));

  button.addEventListener("click", () => {
    const isFav = toggleFavorite(cafe.id);

    if (favoritesOnlyCheckbox.checked) {
      // The visible list depends on favorites, so re-render it
      update();
    } else {
      // Update only the button so it keeps keyboard focus
      setFavButtonState(button, cafe, isFav);
    }
  });

  return button;
}

/** 0.85 -> "850 μ.", 3.456 -> "3,5 km" */
function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} μ.`;
  }
  return `${km.toLocaleString("el", { maximumFractionDigits: 1 })} km`;
}

function createCafeCard(cafe: Cafe): HTMLElement {
  const card = document.createElement("article");
  card.className = "cafe-card";

  const name = document.createElement("h2");
  name.className = "cafe-card__name";
  name.textContent = cafe.name;

  const area = document.createElement("p");
  area.className = "cafe-card__area";
  area.textContent = cafe.area;

  const meta = document.createElement("div");
  meta.className = "cafe-card__meta";

  if (cafe.rating !== undefined) {
    const rating = document.createElement("span");
    rating.className = "cafe-card__rating";
    rating.textContent = `★ ${cafe.rating}`;
    meta.append(rating);
  }

  const price = document.createElement("span");
  price.className = "cafe-card__price";
  price.textContent = cafe.priceRange ?? "";
  meta.append(price);

  if (userLocation) {
    const distance = document.createElement("span");
    distance.className = "cafe-card__distance";
    distance.textContent = formatDistance(
      distanceKm(userLocation, cafe.coordinates),
    );
    meta.append(distance);
  }

  if (cafe.wifiAvailable) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Wi-Fi";
    meta.append(badge);
  }

  const header = document.createElement("div");
  header.className = "cafe-card__header";
  header.append(name, createFavButton(cafe));

  card.append(header, area, meta);

  return card;
}

/** Reads the current state of the toolbar controls. */
function readFilters(): Filters {
  return {
    search: searchInput.value,
    price: priceSelect.value as Filters["price"],
    wifiOnly: wifiCheckbox.checked,
    sortBy: sortSelect.value as Filters["sortBy"],
    favoritesOnly: favoritesOnlyCheckbox.checked,
  };
}

function renderList(list: Cafe[]): void {
  countEl.textContent = `${list.length} από ${allCafes.length} καφέ`;

  if (list.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Κανένα καφέ δεν ταιριάζει με τα φίλτρα σου ☹️";
    listEl.replaceChildren(empty);
    return;
  }

  listEl.replaceChildren(...list.map(createCafeCard));
}

/** Filters, sorts and renders the cafes based on the current controls. */
function update(): void {
  const filters = readFilters();
  const filtered = filterCafes(allCafes, filters, favorites);
  const sorted = sortCafes(filtered, filters.sortBy, userLocation ?? undefined);
  renderList(sorted);
}

function setLocationStatus(message: string, isError = false): void {
  locationStatusEl.textContent = message;
  locationStatusEl.classList.toggle("is-error", isError);
}

/** Turns any thrown value into a user-friendly message. */
function describeError(error: unknown): string {
  if (error instanceof GeolocationPositionError) {
    if (error.code === error.PERMISSION_DENIED) {
      return "Δεν δόθηκε άδεια για την τοποθεσία.";
    }
    if (error.code === error.TIMEOUT) {
      return "Ο εντοπισμός άργησε πολύ. Δοκίμασε ξανά.";
    }
    return "Δεν ήταν δυνατός ο εντοπισμός της τοποθεσίας.";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Άγνωστο σφάλμα.";
}

function setBusy(busy: boolean): void {
  locateButton.disabled = busy;
  realCafesButton.disabled = busy;
}

/**
 * Returns the user's location, asking the browser only the first time.
 * Also enables and selects the "distance" sort option.
 */
async function ensureLocation(): Promise<Coordinates> {
  if (userLocation) {
    return userLocation;
  }

  const location = await getUserLocation();
  userLocation = location;

  distanceOption.disabled = false;
  distanceOption.textContent = "Πιο κοντά";
  sortSelect.value = "distance";

  return location;
}

async function locateUser(): Promise<void> {
  setBusy(true);
  setLocationStatus("Εντοπισμός…");

  try {
    await ensureLocation();
    setLocationStatus("📍 Βρέθηκε η τοποθεσία σου");
    update();
  } catch (error) {
    setLocationStatus(describeError(error), true);
  } finally {
    setBusy(false);
  }
}

/** Switches between the sample cafes and real cafes from OpenStreetMap. */
async function toggleRealCafes(): Promise<void> {
  if (dataSource === "osm") {
    allCafes = sampleCafes;
    dataSource = "sample";
    realCafesButton.textContent = "🌍 Πραγματικά καφέ";
    setLocationStatus("Εμφανίζονται τα δοκιμαστικά καφέ");
    update();
    return;
  }

  setBusy(true);
  setLocationStatus("Εντοπισμός…");

  try {
    const location = await ensureLocation();
    setLocationStatus("Αναζήτηση στο OpenStreetMap…");

    const data = await fetchNearbyCafes(location);
    const realCafes = parseOverpassResponse(data);

    allCafes = realCafes;
    dataSource = "osm";
    realCafesButton.textContent = "🧪 Δοκιμαστικά καφέ";
    setLocationStatus(
      `🌍 ${realCafes.length} καφέ σε ακτίνα ${SEARCH_RADIUS_M / 1000} km από το OpenStreetMap`,
    );
    update();
  } catch (error) {
    setLocationStatus(describeError(error), true);
  } finally {
    setBusy(false);
  }
}

searchInput.addEventListener("input", update);
priceSelect.addEventListener("change", update);
wifiCheckbox.addEventListener("change", update);
sortSelect.addEventListener("change", update);
favoritesOnlyCheckbox.addEventListener("change", update);
locateButton.addEventListener("click", locateUser);
realCafesButton.addEventListener("click", toggleRealCafes);

update();
