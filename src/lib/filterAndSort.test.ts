import { describe, expect, it } from "vitest";
import { NO_FILTERS, countActiveFilters, filterAndSort } from "./filterAndSort";
import type { Pin } from "../types";

const pin = (overrides: Partial<Pin>): Pin => ({
  id: overrides.title ?? "x",
  title: "Pin",
  caption: "",
  category: "other",
  game: "",
  madeByMe: true,
  credit: "",
  source: "upload",
  imageUrl: null,
  username: "sam",
  ownerId: "sam-id",
  createdAt: 0,
  likes: 0,
  ...overrides,
});

const pins = [
  pin({ title: "Castle", createdAt: 2000, category: "games", game: "Skyrim", likes: 3 }),
  pin({ title: "Fox", createdAt: 3000, category: "art", credit: "Robin", username: "ana", ownerId: "me" }),
  pin({ title: "Bridge", createdAt: 1000, caption: "foggy morning", likes: 3 }),
];
const titles = (ps: Pin[]) => ps.map((p) => p.title);

describe("filterAndSort", () => {
  it("sorts by date in both directions", () => {
    expect(titles(filterAndSort(pins, "", "newest"))).toEqual(["Fox", "Castle", "Bridge"]);
    expect(titles(filterAndSort(pins, "", "oldest"))).toEqual(["Bridge", "Castle", "Fox"]);
  });

  it("sorts by likes, newest first on a tie", () => {
    expect(titles(filterAndSort(pins, "", "mostLiked"))).toEqual(["Castle", "Bridge", "Fox"]);
  });

  it("treats a pin without a timestamp as newest", () => {
    const pending = pin({ title: "Pending", createdAt: null });
    expect(titles(filterAndSort([...pins, pending], "", "newest"))[0]).toBe("Pending");
  });

  it.each([
    ["  CASTLE ", "Castle"],
    ["skyrim", "Castle"],
    ["foggy", "Bridge"],
    ["robin", "Fox"],
    ["ana", "Fox"],
  ])("searches every text field (%s)", (term, expected) => {
    expect(titles(filterAndSort(pins, term, "newest"))).toEqual([expected]);
  });

  it("filters by category", () => {
    const filters = { ...NO_FILTERS, category: "games" } as const;
    expect(titles(filterAndSort(pins, "", "newest", filters))).toEqual(["Castle"]);
  });

  it("filters to my pins, and ignores that when signed out", () => {
    const filters = { ...NO_FILTERS, mineOnly: true };
    expect(titles(filterAndSort(pins, "", "newest", filters, "me"))).toEqual(["Fox"]);
    expect(filterAndSort(pins, "", "newest", filters, null)).toHaveLength(3);
  });

  it("does not mutate the input array", () => {
    const copy = [...pins];
    filterAndSort(pins, "", "oldest");
    expect(pins).toEqual(copy);
  });
});

it("counts active filters", () => {
  expect(countActiveFilters(NO_FILTERS)).toBe(0);
  expect(countActiveFilters({ category: "art", mineOnly: true })).toBe(2);
});
