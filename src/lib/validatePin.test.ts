import { describe, expect, it } from "vitest";
import type { PinInput } from "../types";
import { validatePin } from "./validatePin";

const valid: PinInput = {
  title: "  Sunset ",
  caption: " Nice light. ",
  category: "games",
  game: " Skyrim ",
  madeByMe: true,
  credit: "",
  imageUrl: "",
};

const errorsFor = (input: Partial<PinInput>, source: "upload" | "link" = "upload", hasUpload = true) => {
  const result = validatePin({ ...valid, ...input }, source, hasUpload);
  return result.ok ? {} : result.errors;
};

describe("validatePin", () => {
  it("trims text and returns a clean pin", () => {
    expect(validatePin(valid, "upload", true)).toEqual({
      ok: true,
      value: {
        title: "Sunset",
        caption: "Nice light.",
        category: "games",
        game: "Skyrim",
        madeByMe: true,
        credit: "",
        imageUrl: null,
      },
    });
  });

  it("requires a title and a picture", () => {
    expect(Object.keys(errorsFor({ title: "  " }, "upload", false)).sort()).toEqual(["picture", "title"]);
    expect(errorsFor({}, "link")).toHaveProperty("picture");
  });

  it("requires credit for someone else's work", () => {
    expect(errorsFor({ madeByMe: false, credit: " " })).toHaveProperty("credit");
    expect(errorsFor({ madeByMe: false, credit: "Robin" })).toEqual({});
  });

  it("drops fields hidden by the current choices", () => {
    const result = validatePin(
      { ...valid, category: "art", credit: "left over", imageUrl: "left over" },
      "upload",
      true
    );
    expect(result.ok && result.value).toMatchObject({ game: "", credit: "", imageUrl: null });
  });

  it("adds https:// to links without a scheme", () => {
    const result = validatePin({ ...valid, imageUrl: "i.imgur.com/a.png" }, "link", false);
    expect(result.ok && result.value.imageUrl).toBe("https://i.imgur.com/a.png");
  });

  it.each(["http://example.com/a.png", "not a url", "javascript:alert(1)"])("rejects the link %s", (imageUrl) => {
    expect(errorsFor({ imageUrl }, "link")).toHaveProperty("picture");
  });

  it.each(["title", "caption", "game", "credit"] as const)("rejects profanity in %s", (field) => {
    expect(errorsFor({ madeByMe: false, credit: "Robin", [field]: "total shit" })[field]).toMatch(/blocked/);
  });
});
