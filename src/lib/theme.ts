// The same storage key and class names are used by the inline script in index.html,
// which applies the saved theme before first paint to avoid a flash.
export const THEME_STORAGE_KEY = "cork_theme";

// Each theme is a board material with its own paper and pins; the colors are in style.css.
// "default" is Classic Metallic (the CSS :root values). Its stored value is kept as
// "default" so visitors who picked it earlier keep their choice.
export const THEMES = [
  { value: "theme-corkboard", label: "Corkboard" },
  { value: "theme-felt", label: "Green Felt" },
  { value: "theme-linen", label: "Linen" },
  { value: "theme-darkroom", label: "Vintage Darkroom" },
  { value: "theme-cyber", label: "Cyber Pegboard" },
  { value: "default", label: "Classic Metallic" },
] as const;

export type Theme = (typeof THEMES)[number]["value"];

/** What first-time visitors see. */
export const DEFAULT_THEME: Theme = "theme-corkboard";

export const isTheme = (v: unknown): v is Theme => THEMES.some((t) => t.value === v);

export const loadTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME; // storage blocked (e.g. some privacy modes)
  }
};

export const applyTheme = (theme: Theme) => {
  for (const t of THEMES) document.body.classList.remove(t.value);
  if (theme !== "default") document.body.classList.add(theme);
  // Match the browser's own toolbar (on phones) to the header.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", getComputedStyle(document.body).getPropertyValue("--bar").trim());
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* non-fatal */
  }
};
