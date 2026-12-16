import type { Post, SortOption } from "../types";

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

/** Case-insensitive search over title, description, and seller, then sort. Does not mutate input. */
export const filterAndSort = (posts: readonly Post[], searchTerm: string, sort: SortOption): Post[] => {
  const term = searchTerm.trim().toLowerCase();
  const matches = term
    ? posts.filter((p) =>
        [p.title, p.description, p.seller].some((field) => field.toLowerCase().includes(term))
      )
    : [...posts];
  return matches.sort(comparators[sort]);
};
