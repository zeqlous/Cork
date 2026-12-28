import { describe, expect, it, vi } from "vitest";
import { MAX_FILE_BYTES, PictureError, encodeToFit, shrinkImage } from "./shrinkImage";

const blobOf = (size: number) => ({ size }) as Blob;

describe("encodeToFit", () => {
  it("caps the longest side at 1600 and keeps the shape", async () => {
    const encode = vi.fn(async () => blobOf(10));
    await encodeToFit(3200, 1600, encode, 100);
    expect(encode).toHaveBeenCalledExactlyOnceWith(1600, 800, 0.85);
  });

  it("never enlarges a small picture", async () => {
    const encode = vi.fn(async () => blobOf(10));
    await encodeToFit(64, 32, encode, 100);
    expect(encode).toHaveBeenCalledWith(64, 32, 0.85);
  });

  it("lowers quality before size, and stops once it fits", async () => {
    const encode = vi.fn(async (w: number, _h: number, q: number) => blobOf(w * q));
    const blob = await encodeToFit(1000, 500, encode, 400);
    expect(blob.size).toBeLessThanOrEqual(400);
    expect(encode.mock.calls.map(([w, , q]) => [w, q])).toEqual([
      [1000, 0.85], [1000, 0.7], [1000, 0.55], [1000, 0.4],
    ]);
  });

  it("gives up with a readable error when nothing fits", async () => {
    await expect(encodeToFit(1000, 1000, async () => blobOf(999), 100)).rejects.toThrow(PictureError);
  });
});

describe("shrinkImage", () => {
  it("refuses files that aren't pictures or are far too large", async () => {
    await expect(shrinkImage(new Blob(["x"], { type: "text/html" }))).rejects.toThrow(/isn't a picture/);
    const huge = { type: "image/png", size: MAX_FILE_BYTES + 1 } as Blob;
    await expect(shrinkImage(huge)).rejects.toThrow(/40 MB/);
  });
});
