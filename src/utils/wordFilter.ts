import { BLOCKED_TERMS } from "./blockedWords";

const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
  "+": "t",
};

/**
 * Folds text into a comparable form: strips accents, lowercases, undoes common
 * leetspeak, and collapses everything that isn't a letter or digit into single
 * spaces. "Sh!t-H3AD" -> "shit head". BLOCKED_TERMS are stored in this form.
 */
export const normalize = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[013457@$!+]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const singleWords = new Set<string>();
const phrases: string[] = [];
for (const term of BLOCKED_TERMS) {
  if (term.includes(" ")) phrases.push(` ${term} `);
  else singleWords.add(term);
}

const BLOCKED_SYMBOLS = ["🖕"];

/**
 * True if the text contains a blocked word or phrase. Matching is whole-word,
 * so "Scunthorpe" and "class" don't trip on substrings.
 *
 * This only exists to give users friendly feedback. It runs in the browser
 * and can be bypassed, so it is not a security boundary (see firestore.rules).
 */
export const containsProfanity = (text: string): boolean => {
  if (!text) return false;
  if (BLOCKED_SYMBOLS.some((s) => text.includes(s))) return true;

  const normalized = normalize(text);
  if (!normalized) return false;
  if (normalized.split(" ").some((word) => singleWords.has(word))) return true;

  const padded = ` ${normalized} `;
  return phrases.some((phrase) => padded.includes(phrase));
};
