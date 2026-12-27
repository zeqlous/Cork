import type { Category, PinInput } from "../types";
import { containsProfanity } from "../utils/wordFilter";
import { withScheme } from "./format";

// Keep in sync with firestore.rules.
export const LIMITS = {
  title: 50,
  caption: 280,
  game: 50,
  credit: 80,
  imageUrl: 500,
} as const;

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "games", label: "Games" },
  { value: "art", label: "Art" },
  { value: "other", label: "Other" },
];

export type PinErrors = Partial<Record<"picture" | "title" | "caption" | "game" | "credit", string>>;

export interface ValidPin {
  title: string;
  caption: string;
  category: Category;
  game: string;
  madeByMe: boolean;
  credit: string;
  /** Set for linked pictures, null for uploads. */
  imageUrl: string | null;
}

export type ValidationResult = { ok: true; value: ValidPin } | { ok: false; errors: PinErrors };

const linkError = (url: string | null): string | undefined => {
  if (!url) return "Please paste a link to a picture.";
  const parsed = URL.canParse(url) ? new URL(url) : null;
  if (!parsed || !parsed.hostname.includes(".")) return "That doesn't look like a valid link.";
  if (parsed.protocol !== "https:") return "Picture links must use https://.";
  if (url.length > LIMITS.imageUrl) return "That link is too long.";
  return undefined;
};

const textError = (label: string, text: string, max: number): string | undefined => {
  if (text.length > max) return `${label} must be ${max} characters or fewer.`;
  if (containsProfanity(text)) return `${label} contains blocked language.`;
  return undefined;
};

/** Validates and normalizes form input. Returns per-field error messages on failure. */
export const validatePin = (
  input: PinInput,
  source: "upload" | "link",
  hasUpload: boolean
): ValidationResult => {
  const title = input.title.trim();
  const caption = input.caption.trim();
  // Fields hidden by the current choices are dropped, not validated.
  const game = input.category === "games" ? input.game.trim() : "";
  const credit = input.madeByMe ? "" : input.credit.trim();
  const imageUrl = source === "link" ? withScheme(input.imageUrl) : null;

  const candidates: PinErrors = {
    picture:
      source === "link" ? linkError(imageUrl) : hasUpload ? undefined : "Please choose a picture.",
    title: title ? textError("Title", title, LIMITS.title) : "Please enter a title.",
    caption: textError("Caption", caption, LIMITS.caption),
    game: textError("Game", game, LIMITS.game),
    credit:
      input.madeByMe || credit
        ? textError("Credit", credit, LIMITS.credit)
        : "Please say who made it, or where you found it.",
  };
  const errors: PinErrors = Object.fromEntries(
    Object.entries(candidates).filter(([, message]) => message)
  );
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: { title, caption, category: input.category, game, madeByMe: input.madeByMe, credit, imageUrl },
  };
};
