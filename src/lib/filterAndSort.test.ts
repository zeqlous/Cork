import { describe, expect, it } from "vitest";
import { filterAndSort } from "./filterAndSort";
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
