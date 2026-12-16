import type { Post, SortOption } from "../types";

export interface PostFilters {
  minPrice: number | null;
  maxPrice: number | null;
  hasImage: boolean;
  /** When set, only show posts by this owner ("My listings"). */
  ownerId: string | null;
}

export const NO_FILTERS: PostFilters = { minPrice: null, maxPrice: null, hasImage: false, ownerId: null };

/** Allowed price text while typing: up to 9 whole digits and 2 decimals. */
export const PRICE_INPUT_PATTERN = /^\d{0,9}(\.\d{0,2})?$/;

/** Raw filter-bar form state (price fields are text while the user types). */
export interface FilterState {
  minPrice: string;
  maxPrice: string;
  hasImage: boolean;
  mineOnly: boolean;
}

export const EMPTY_FILTER_STATE: FilterState = { minPrice: "", maxPrice: "", hasImage: false, mineOnly: false };

const parseBound = (text: string): number | null => {
  if (text === "" || text === ".") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};

/** Converts filter-bar state into filters. "My listings" needs a signed-in uid. */
export const toPostFilters = (state: FilterState, uid: string | null): PostFilters => ({
  minPrice: parseBound(state.minPrice),
  maxPrice: parseBound(state.maxPrice),
  hasImage: state.hasImage,
  ownerId: state.mineOnly ? uid : null,
});

export const countActiveFilters = (f: PostFilters): number =>
  [f.minPrice != null, f.maxPrice != null, f.hasImage, f.ownerId != null].filter(Boolean).length;

// Posts without a timestamp yet (pending write) count as the newest.
const byNewest = (a: Post, b: Post) => {
  const ta = a.createdAt ?? Infinity;
  const tb = b.createdAt ?? Infinity;
  return ta === tb ? 0 : tb > ta ? 1 : -1;
};

const comparators: Record<SortOption, (a: Post, b: Post) => number> = {
  newest: byNewest,
  oldest: (a, b) => -byNewest(a, b),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
  priceAsc: (a, b) => a.price - b.price,
  priceDesc: (a, b) => b.price - a.price,
};

const matchesFilters = (p: Post, f: PostFilters): boolean =>
  (f.minPrice == null || p.price >= f.minPrice) &&
  (f.maxPrice == null || p.price <= f.maxPrice) &&
  (!f.hasImage || p.imageUrl != null) &&
  (f.ownerId == null || p.ownerId === f.ownerId);

/**
 * Case-insensitive search over title, description, and seller, then structured
 * filters, then sort. Does not mutate the input.
 */
export const filterAndSort = (
  posts: readonly Post[],
  searchTerm: string,
  sort: SortOption,
  filters: PostFilters = NO_FILTERS
): Post[] => {
  const term = searchTerm.trim().toLowerCase();
  return posts
    .filter(
      (p) =>
        matchesFilters(p, filters) &&
        (!term ||
          [p.title, p.description, p.seller].some((field) => field.toLowerCase().includes(term)))
    )
    .sort(comparators[sort]);
};
