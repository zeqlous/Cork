import type { Category, Pin, SortOption } from "../types";

export interface FilterState {
  category: Category | "all";
  mineOnly: boolean;
}

export const NO_FILTERS: FilterState = { category: "all", mineOnly: false };

export const countActiveFilters = (f: FilterState): number =>
  [f.category !== "all", f.mineOnly].filter(Boolean).length;

// Pins without a timestamp count as the newest.
const byNewest = (a: Pin, b: Pin) => {
  const ta = a.createdAt ?? Infinity;
  const tb = b.createdAt ?? Infinity;
  return ta === tb ? 0 : tb > ta ? 1 : -1;
};

const comparators: Record<SortOption, (a: Pin, b: Pin) => number> = {
  newest: byNewest,
  oldest: (a, b) => -byNewest(a, b),
  mostLiked: (a, b) => b.likes - a.likes || byNewest(a, b),
};

/**
 * Case-insensitive search over the text on a pin, then filters, then sort.
 * "My pins" needs a signed-in uid and is ignored without one. Does not mutate the input.
 */
export const filterAndSort = (
  pins: readonly Pin[],
  searchTerm: string,
  sort: SortOption,
  filters: FilterState = NO_FILTERS,
  uid: string | null = null
): Pin[] => {
  const term = searchTerm.trim().toLowerCase();
  return pins
    .filter(
      (p) =>
        (filters.category === "all" || p.category === filters.category) &&
        (!filters.mineOnly || uid === null || p.ownerId === uid) &&
        (!term ||
          [p.title, p.caption, p.game, p.credit, p.username].some((field) =>
            field.toLowerCase().includes(term)
          ))
    )
    .sort(comparators[sort]);
};
