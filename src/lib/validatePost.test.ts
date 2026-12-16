import { describe, expect, it } from "vitest";
import { validatePost } from "./validatePost";
import type { PostInput } from "../types";

const valid: PostInput = {
  title: "  Red Bike ",
  price: "15.5",
  description: " Lightly used. ",
  seller: " Sam ",
  imageUrl: "",
};

describe("validatePost", () => {
  it("trims fields and converts price to a number", () => {
    expect(validatePost(valid)).toEqual({
      ok: true,
      value: { title: "Red Bike", price: 15.5, description: "Lightly used.", seller: "Sam", imageUrl: null },
    });
  });

  it("requires title, seller and a positive price", () => {
    const result = validatePost({ ...valid, title: "   ", seller: "", price: "0" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["price", "seller", "title"]);
  });

  it("rejects prices above the maximum", () => {
    const result = validatePost({ ...valid, price: "1000001" });
    expect(result.ok).toBe(false);
  });

  it("adds https:// to scheme-less image links", () => {
    const result = validatePost({ ...valid, imageUrl: "i.imgur.com/abc.png" });
    expect(result.ok && result.value.imageUrl).toBe("https://i.imgur.com/abc.png");
  });

  it("rejects non-https and malformed image links", () => {
    for (const imageUrl of ["http://example.com/a.png", "not a url", "javascript:alert(1)"]) {
      const result = validatePost({ ...valid, imageUrl });
      expect(result.ok, imageUrl).toBe(false);
      if (!result.ok) expect(result.errors.imageUrl, imageUrl).toBeDefined();
    }
  });

  it("rejects profanity in each text field", () => {
    for (const field of ["title", "seller", "description"] as const) {
      const result = validatePost({ ...valid, [field]: "total shit" });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors[field]).toMatch(/blocked/);
    }
  });
});
