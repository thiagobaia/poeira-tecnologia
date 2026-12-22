"use client";

import { applySiteTheme, getStoredSiteTheme } from "@/lib/site-theme";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function PainelThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const stored = getStoredSiteTheme();
    setIsDark(stored === "dark");
    applySiteTheme(stored);
  }, []);

  function toggle() {
    const next = isDark ? "light" : "dark";
    setIsDark(!isDark);
    applySiteTheme(next);
    localStorage.setItem("plataforma-site-theme", next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-lg p-2 text-muted transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--signal)_50%,transparent)]"
      aria-label="Alternar tema"
    >
      {isDark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}
