import type { PostInput } from "../types";
import { containsProfanity } from "../utils/wordFilter";
import { withScheme } from "./format";

// Keep in sync with firestore.rules.
export const LIMITS = {
  title: 50,
  seller: 32,
  description: 175,
  imageUrl: 500,
  maxPrice: 1_000_000,
} as const;

export type PostErrors = Partial<Record<keyof PostInput, string>>;

export interface ValidPost {
  title: string;
  price: number;
  description: string;
  seller: string;
  imageUrl: string | null;
}

export type ValidationResult =
  | { ok: true; value: ValidPost }
  | { ok: false; errors: PostErrors };

/** Validates and normalizes form input. Returns per-field error messages on failure. */
export const validatePost = (input: PostInput): ValidationResult => {
  const errors: PostErrors = {};
  const title = input.title.trim();
  const seller = input.seller.trim();
  const description = input.description.trim();
  const imageUrl = withScheme(input.imageUrl);
  const price = Number(input.price);

  if (!title) errors.title = "Please enter a title.";
  else if (title.length > LIMITS.title) errors.title = `Title must be ${LIMITS.title} characters or fewer.`;
  else if (containsProfanity(title)) errors.title = "Title contains blocked language.";

  if (!input.price.trim() || !Number.isFinite(price) || price <= 0) {
    errors.price = "Please enter a price greater than $0.";
  } else if (price > LIMITS.maxPrice) {
    errors.price = "That's a bit steep for a cork board. Max $1,000,000.";
  }

  if (!seller) errors.seller = "Please enter a seller name.";
  else if (seller.length > LIMITS.seller) errors.seller = `Seller name must be ${LIMITS.seller} characters or fewer.`;
  else if (containsProfanity(seller)) errors.seller = "Seller name contains blocked language.";

  if (description.length > LIMITS.description) {
    errors.description = `Description must be ${LIMITS.description} characters or fewer.`;
  } else if (containsProfanity(description)) {
    errors.description = "Description contains blocked language.";
  }

  if (imageUrl) {
    const parsed = URL.canParse(imageUrl) ? new URL(imageUrl) : null;
    if (!parsed || !parsed.hostname.includes(".")) {
      errors.imageUrl = "That doesn't look like a valid link.";
    } else if (parsed.protocol !== "https:") {
      errors.imageUrl = "Image links must use https://.";
    } else if (imageUrl.length > LIMITS.imageUrl) {
      errors.imageUrl = "Image link is too long.";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      title,
      price: Math.round(price * 100) / 100,
      description,
      seller,
      imageUrl,
    },
  };
};
