const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatPrice = (price: number): string => usd.format(price);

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
 * Routes images through the free weserv.nl proxy, which resizes to 500px and
 * converts to WebP. Users paste arbitrarily large originals; this makes them far
 * smaller and avoids mixed-content issues with http:// links.
 */
export const proxiedImageUrl = (url: string): string =>
  `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=500&output=webp&q=80`;

/** Like withScheme, but only returns URLs that are plausibly loadable https links. */
export const previewableImageUrl = (url: string | null | undefined): string | null => {
  const full = withScheme(url);
  if (!full || !URL.canParse(full)) return null;
  const parsed = new URL(full);
  return parsed.protocol === "https:" && parsed.hostname.includes(".") ? full : null;
};
