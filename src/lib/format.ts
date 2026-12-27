import type { Pin } from "../types";

export const creditLine = (pin: Pin): string =>
  pin.madeByMe ? "Own work" : `Credit: ${pin.credit}`;

export const formatDate = (millis: number | null): string => {
  if (millis == null) return "Just now";
  return new Date(millis).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

/** Adds https:// to scheme-less URLs ("imgur.com/x.png"). Returns null for blank input. */
export const withScheme = (url: string | null | undefined): string | null => {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

/**
 * Linked pictures always load through the free weserv.nl proxy, which resizes them
 * and converts to WebP. It also means the site hosting a picture never sees the IP
 * addresses of people viewing the board, so there is deliberately no direct fallback.
 */
export const proxiedImageUrl = (url: string, width = 500): string =>
  `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=${width}&we&output=webp&q=80`;

/** Like withScheme, but only returns URLs that are plausibly loadable https links. */
export const previewableImageUrl = (url: string | null | undefined): string | null => {
  const full = withScheme(url);
  if (!full || !URL.canParse(full)) return null;
  const parsed = new URL(full);
  return parsed.protocol === "https:" && parsed.hostname.includes(".") ? full : null;
};
