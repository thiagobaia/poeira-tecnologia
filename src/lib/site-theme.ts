export type SiteTheme = "light" | "dark";

const STORAGE_KEY = "plataforma-site-theme";

export function getAutoSiteTheme(): SiteTheme {
  const hour = new Date().getHours();
  return hour < 7 || hour >= 19 ? "dark" : "light";
}

export function getStoredSiteTheme(): SiteTheme {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "dark" || stored === "light") return stored;
  return getAutoSiteTheme();
}

export function applySiteTheme(theme: SiteTheme) {
  if (theme === "dark") {
    document.documentElement.setAttribute("data-site-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-site-theme");
  }
}

export function persistSiteTheme(theme: SiteTheme) {
  localStorage.setItem(STORAGE_KEY, theme);
}
