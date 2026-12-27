import { describe, expect, it, vi } from "vitest";

// pins.ts builds references when it loads; stub the app so tests never touch the network.
vi.mock("../firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<typeof import("firebase/firestore")>()),
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
}));

const { Timestamp } = await import("firebase/firestore");
const { normalizePin } = await import("./pins");

describe("normalizePin", () => {
  it("converts a stored pin", () => {
    const pin = normalizePin("abc", {
      title: "Fox", caption: "", category: "art", game: "", madeByMe: false, credit: "Robin",
      source: "link", imageUrl: "https://x.com/a.png", username: "ana", ownerId: "1",
      timestamp: Timestamp.fromMillis(1_700_000_000_000), likes: 2,
    });
    expect(pin).toMatchObject({ id: "abc", category: "art", source: "link", createdAt: 1_700_000_000_000, likes: 2 });
  });

  it("fills safe defaults for malformed documents", () => {
    expect(normalizePin("x", { title: 42, category: "ads", likes: "9" })).toMatchObject({
      title: "Untitled", category: "other", username: "unknown", createdAt: null, likes: 0,
    });
  });
});
