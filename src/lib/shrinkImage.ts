// Keep in sync with the size limit on images/{id} in firestore.rules.
export const MAX_IMAGE_BYTES = 300 * 1024;
/** Larger files are refused before decoding, so a phone doesn't run out of memory. */
export const MAX_FILE_BYTES = 40 * 1024 * 1024;
const MAX_SIDE = 1600;
const MIN_SIDE = 200;
const QUALITIES = [0.85, 0.7, 0.55, 0.4];

/** An error whose message is meant to be shown to the person uploading. */
export class PictureError extends Error {}

type Encode = (width: number, height: number, quality: number) => Promise<Blob>;

/** Lowers quality first, then dimensions, until the encoded picture fits. */
export const encodeToFit = async (
  width: number,
  height: number,
  encode: Encode,
  maxBytes = MAX_IMAGE_BYTES
): Promise<Blob> => {
  let scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  do {
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    for (const quality of QUALITIES) {
      const blob = await encode(w, h, quality);
      if (blob.size <= maxBytes) return blob;
    }
    scale *= 0.75;
  } while (Math.max(width, height) * scale >= MIN_SIDE);
  throw new PictureError("That picture couldn't be made small enough. Try a different one.");
};

/**
 * Re-encodes a picture so it fits in a Firestore document. Drawing it to a canvas
 * also drops everything that isn't pixels, including photo location (EXIF) data.
 * Animated GIFs become a still of their first frame.
 */
export const shrinkImage = async (file: Blob): Promise<Blob> => {
  if (!file.type.startsWith("image/")) throw new PictureError("That file isn't a picture.");
  if (file.size > MAX_FILE_BYTES) throw new PictureError("That picture is over 40 MB. Try a smaller one.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PictureError("This browser can't open that picture. Try a PNG or JPEG.");
  }

  const canvas = document.createElement("canvas");
  const encode: Encode = async (width, height, quality) => {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PictureError("This browser can't process pictures.");
    const toBlob = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

    ctx.drawImage(bitmap, 0, 0, width, height);
    const webp = await toBlob("image/webp");
    if (webp?.type === "image/webp") return webp;

    // Safari can't write WebP. JPEG has no transparency, so put white behind the picture.
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    const jpeg = await toBlob("image/jpeg");
    if (!jpeg) throw new PictureError("This browser can't process that picture.");
    return jpeg;
  };

  try {
    return await encodeToFit(bitmap.width, bitmap.height, encode);
  } finally {
    bitmap.close();
  }
};
