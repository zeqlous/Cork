// The same storage key and class names are used by the inline script in index.html,
// which applies the saved theme before first paint to avoid a flash.
export const THEME_STORAGE_KEY = "cork_theme";

export const THEMES = [
  { value: "default", label: "Classic Metallic" },
  { value: "theme-cyber", label: "Cyber Polaroid" },
  { value: "theme-darkroom", label: "Vintage Darkroom" },
] as const;

export type Theme = (typeof THEMES)[number]["value"];

export const isTheme = (v: unknown): v is Theme => THEMES.some((t) => t.value === v);

export const loadTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(saved) ? saved : "default";
  } catch {
    return "default"; // storage blocked (e.g. some privacy modes)
  }
};

export const applyTheme = (theme: Theme) => {
  for (const t of THEMES) document.body.classList.remove(t.value);
  if (theme !== "default") document.body.classList.add(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* non-fatal */
  }
};
