import { describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase/firestore";

// posts.ts imports the initialized Firebase app; stub it so tests never touch the network.
vi.mock("../firebase", () => ({ db: {}, itemsCollection: {}, ensureSignedIn: vi.fn() }));

const { normalizePost, parsePrice } = await import("./posts");

describe("parsePrice", () => {
  it("passes numbers through and parses legacy currency strings", () => {
    expect(parsePrice(12.5)).toBe(12.5);
    expect(parsePrice("$15.00")).toBe(15);
    expect(parsePrice("$1,250.99")).toBe(1250.99);
  });

  it("falls back to 0 for missing or garbage values", () => {
    expect(parsePrice(undefined)).toBe(0);
    expect(parsePrice("free")).toBe(0);
    expect(parsePrice(Number.NaN)).toBe(0);
  });
});

describe("normalizePost", () => {
  it("normalizes a legacy document (string price, no owner)", () => {
    const ts = Timestamp.fromMillis(1_700_000_000_000);
    expect(
      normalizePost("abc", {
        title: "Lamp",
        price: "$20.00",
        description: "Works",
        seller: "Jo",
        imageUrl: null,
        timestamp: ts,
      })
    ).toEqual({
      id: "abc",
      title: "Lamp",
      price: 20,
      description: "Works",
      seller: "Jo",
      imageUrl: null,
      createdAt: 1_700_000_000_000,
      ownerId: null,
    });
  });

  it("fills safe defaults for malformed documents", () => {
    const post = normalizePost("x", { title: 42, seller: "" });
    expect(post).toMatchObject({ title: "Untitled Item", seller: "Anonymous", price: 0, createdAt: null });
  });
});
