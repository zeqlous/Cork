import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTER_STATE,
  countActiveFilters,
  filterAndSort,
  toPostFilters,
  type FilterState,
} from "./filterAndSort";
import type { Post } from "../types";

const post = (overrides: Partial<Post>): Post => ({
  id: overrides.title ?? "x",
  title: "Item",
  price: 10,
  description: "",
  seller: "Seller",
  imageUrl: null,
  createdAt: 0,
  ownerId: null,
  ...overrides,
});

const posts = [
  post({ title: "banana", price: 5, createdAt: 2000, seller: "Fruit Co" }),
  post({ title: "Apple", price: 20, createdAt: 3000, description: "crisp and red" }),
  post({ title: "cherry", price: 1, createdAt: 1000 }),
];

const titles = (ps: Post[]) => ps.map((p) => p.title);

describe("filterAndSort", () => {
  it("sorts newest first by default", () => {
    expect(titles(filterAndSort(posts, "", "newest"))).toEqual(["Apple", "banana", "cherry"]);
  });

  it("sorts oldest first", () => {
    expect(titles(filterAndSort(posts, "", "oldest"))).toEqual(["cherry", "banana", "Apple"]);
  });

  it("sorts by title case-insensitively", () => {
    expect(titles(filterAndSort(posts, "", "title"))).toEqual(["Apple", "banana", "cherry"]);
  });

  it("sorts by price in both directions", () => {
    expect(titles(filterAndSort(posts, "", "priceAsc"))).toEqual(["cherry", "banana", "Apple"]);
    expect(titles(filterAndSort(posts, "", "priceDesc"))).toEqual(["Apple", "banana", "cherry"]);
  });

  it("treats pending posts (no timestamp yet) as newest", () => {
    const pending = post({ title: "pending", createdAt: null });
    expect(titles(filterAndSort([...posts, pending], "", "newest"))[0]).toBe("pending");
  });

  it("searches title, description and seller case-insensitively", () => {
    expect(titles(filterAndSort(posts, "  APPLE ", "newest"))).toEqual(["Apple"]);
    expect(titles(filterAndSort(posts, "crisp", "newest"))).toEqual(["Apple"]);
    expect(titles(filterAndSort(posts, "fruit co", "newest"))).toEqual(["banana"]);
    expect(filterAndSort(posts, "durian", "newest")).toEqual([]);
  });

  it("does not mutate the input array", () => {
    const copy = [...posts];
    filterAndSort(posts, "", "priceAsc");
    expect(posts).toEqual(copy);
  });
});

describe("filters", () => {
  const withExtras = [
    post({ title: "cheap", price: 2, imageUrl: "https://x.com/a.png", ownerId: "me" }),
    post({ title: "mid", price: 50, imageUrl: null, ownerId: "you" }),
    post({ title: "pricey", price: 900, imageUrl: "https://x.com/b.png", ownerId: null }),
  ];
  const run = (state: Partial<FilterState>, uid: string | null = "me") =>
    titles(filterAndSort(withExtras, "", "priceAsc", toPostFilters({ ...EMPTY_FILTER_STATE, ...state }, uid)));

  it("filters by min and max price (inclusive)", () => {
    expect(run({ minPrice: "50" })).toEqual(["mid", "pricey"]);
    expect(run({ maxPrice: "50" })).toEqual(["cheap", "mid"]);
    expect(run({ minPrice: "3", maxPrice: "899.99" })).toEqual(["mid"]);
  });

  it("ignores empty or lone-decimal price bounds", () => {
    expect(run({ minPrice: "", maxPrice: "." })).toEqual(["cheap", "mid", "pricey"]);
  });

  it("filters to posts with a photo", () => {
    expect(run({ hasImage: true })).toEqual(["cheap", "pricey"]);
  });

  it("filters to the current user's posts, and ignores 'mine' when signed out", () => {
    expect(run({ mineOnly: true })).toEqual(["cheap"]);
    expect(run({ mineOnly: true }, null)).toEqual(["cheap", "mid", "pricey"]);
  });

  it("combines filters with search", () => {
    const filters = toPostFilters({ ...EMPTY_FILTER_STATE, hasImage: true }, null);
    expect(titles(filterAndSort(withExtras, "pric", "newest", filters))).toEqual(["pricey"]);
  });

  it("counts active filters", () => {
    expect(countActiveFilters(toPostFilters(EMPTY_FILTER_STATE, "me"))).toBe(0);
    expect(countActiveFilters(toPostFilters({ minPrice: "1", maxPrice: "", hasImage: true, mineOnly: true }, "me"))).toBe(3);
  });
});
