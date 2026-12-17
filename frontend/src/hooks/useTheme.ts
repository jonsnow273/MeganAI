import { useState, useEffect, useCallback } from "react";

export type ThemeMode = "dark" | "light" | "system";

function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem("megan_theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        return saved;
      }
      return "dark";
    } catch {
      return "dark";
    }
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isDark = theme === "dark" || (theme === "system" && systemPrefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (!isDark) {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.remove("light");
      root.classList.add("dark");
    }
    try {
      localStorage.setItem("megan_theme", theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme, isDark]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const currentlyDark = prev === "dark" || (prev === "system" && getSystemPrefersDark());
      return currentlyDark ? "light" : "dark";
    });
  }, []);

  return {
    theme,
    setTheme: setThemeState,
    toggleTheme,
    isDark,
  };
}
