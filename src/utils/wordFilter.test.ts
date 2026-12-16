import { describe, expect, it } from "vitest";
import { containsProfanity, normalize } from "./wordFilter";

describe("normalize", () => {
  it("lowercases, folds leetspeak and collapses punctuation", () => {
    expect(normalize("Sh!t-H3AD")).toBe("shit head");
    expect(normalize("  Café   au   lait ")).toBe("cafe au lait");
  });
});

describe("containsProfanity", () => {
  it("flags plain blocked words regardless of case", () => {
    expect(containsProfanity("This is SHIT")).toBe(true);
  });

  it("flags leetspeak and symbol substitutions", () => {
    expect(containsProfanity("b1tch")).toBe(true);
    expect(containsProfanity("sh!t")).toBe(true);
    expect(containsProfanity("@$$hole")).toBe(true);
  });

  it("flags multi-word phrases", () => {
    expect(containsProfanity("what a piece of shit")).toBe(true);
    expect(containsProfanity("son-of-a-bitch")).toBe(true);
  });

  it("flags spaced-out and dotted spellings", () => {
    expect(containsProfanity("f u c k")).toBe(true);
    expect(containsProfanity("c.u.n.t")).toBe(true);
  });

  it("flags blocked emoji", () => {
    expect(containsProfanity("nice 🖕")).toBe(true);
  });

  it.each([
    "Scunthorpe United scarf",
    "Hardcore Henry DVD",
    "Jerry can, 20L",
    "Bosch drill with clamps",
    "Class of 2024 hoodie",
    "Cocktail glasses",
    "Baby bottle nipples (6 pack)",
    "Shag carpet rug",
    "Twinkie box, unopened",
    "Assistant manager's desk",
    "",
  ])("does not flag ordinary listing text: %j", (text) => {
    expect(containsProfanity(text)).toBe(false);
  });
});
