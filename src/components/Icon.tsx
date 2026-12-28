import React from "react";

// From System UIcons by Corey Ginnivan, public domain (Unlicense):
// https://github.com/CoreyGinnivan/system-uicons
const PATHS = {
  heart:
    "M10.5 6.5c.5-2.5 4.343-2.657 6-1c1.603 1.603 1.5 4.334 0 6l-6 6l-6-6a4.243 4.243 0 0 1 0-6c1.55-1.55 5.5-1.5 6 1",
  refresh:
    "M6.5 3.5c-2.412 1.378-4 4.024-4 7a8 8 0 0 0 8 8m4-1c2.287-1.408 4-4.118 4-7a8 8 0 0 0-8-8M6.5 7.5v-4h-4m12 10v4h4",
  plus: "M5.5 10.5h10m-5-5v10",
  search: "M13.5 8.5a5 5 0 1 1-10 0a5 5 0 0 1 10 0M17.571 17.5L12 12",
  cross: "m15.5 15.5l-10-10m10 0l-10 10",
  link: "m9.5 7.5l1-1a2.828 2.828 0 1 1 4 4l-1 1m-3 3l-1 1a2.828 2.828 0 1 1-4-4l1-1m1 3l5-5",
  chevron: "m14.5 8.5l-4 4l-4-4",
  check: "m5.5 11.5l3 3l8.028-8",
} as const;

/** Decorative line icon. The control around it carries the accessible name. */
export const Icon: React.FC<{ name: keyof typeof PATHS }> = ({ name }) => (
  <svg
    className="icon"
    viewBox="0 0 21 21"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={PATHS[name]} />
  </svg>
);
