export const themeStorageKey = "playsafe-theme";
export const themeChangeEvent = "playsafe-theme-change";
export type ThemePreference = "light" | "dark" | "system";

export function normalizeTheme(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(preference: ThemePreference, prefersDark: boolean): "light" | "dark" {
  return preference === "system" ? (prefersDark ? "dark" : "light") : preference;
}

// Runs in the document head before paint, without a React hydration dependency.
export const themeBootstrap = `(() => {
  let preference = "system";
  try {
    const stored = localStorage.getItem("${themeStorageKey}");
    if (stored === "light" || stored === "dark") preference = stored;
  } catch {}
  const dark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = preference === "system" ? (dark ? "dark" : "light") : preference;
})();`;
