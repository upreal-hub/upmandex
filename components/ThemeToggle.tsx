"use client";

import { useSiteTheme } from "@/components/SiteThemeProvider";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useSiteTheme();
  const isNight = theme === "night";

  return (
    <button type="button" className="control theme-toggle" onClick={toggleTheme}
      aria-label={isNight ? "Switch to day mode" : "Switch to night mode"} aria-pressed={isNight}>
      <span aria-hidden="true"><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></svg></span>
      <span aria-hidden="true"><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z"/></svg></span>
      <span className="sr-only">{isNight ? "Night mode" : "Day mode"}</span>
    </button>
  );
}

