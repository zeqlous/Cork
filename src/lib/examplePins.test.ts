import { describe, expect, it } from "vitest";
import { examplesFor } from "./examplePins";
import { LIMITS } from "./validatePin";

describe("examplesFor", () => {
  it("gives up one example for each real pin", () => {
    const all = examplesFor(0).length;
    expect(all).toBeGreaterThan(0);
    expect(examplesFor(3)).toHaveLength(all - 3);
    expect(examplesFor(all)).toHaveLength(0);
    expect(examplesFor(all + 50)).toHaveLength(0);
  });

  it("follows the same limits as real pins", () => {
    for (const pin of examplesFor(0)) {
      expect(pin.title.length).toBeLessThanOrEqual(LIMITS.title);
      expect(pin.caption.length).toBeLessThanOrEqual(LIMITS.caption);
      expect(pin.credit.length).toBeLessThanOrEqual(LIMITS.credit);
      expect(pin.credit).not.toBe("");
      expect(pin.category === "games").toBe(pin.game !== "");
    }
  });
});
