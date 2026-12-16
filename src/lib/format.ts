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
