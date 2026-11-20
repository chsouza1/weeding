"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
type ThemeContextValue = { theme: Theme; toggle: () => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const allowDark = pathname.startsWith("/admin") || pathname.startsWith("/cerimonial");
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    if (!allowDark) {
      window.queueMicrotask(() => setTheme("light"));
      document.documentElement.dataset.theme = "light";
      document.documentElement.style.colorScheme = "light";
      return;
    }

    const stored = window.localStorage.getItem("wedding_theme") as Theme | null;
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = (next: Theme) => {
      setTheme(next);
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
    };
    window.queueMicrotask(() => apply(stored === "light" || stored === "dark" ? stored : system.matches ? "dark" : "light"));
    const listener = (event: MediaQueryListEvent) => {
      if (!window.localStorage.getItem("wedding_theme")) apply(event.matches ? "dark" : "light");
    };
    system.addEventListener("change", listener);
    return () => system.removeEventListener("change", listener);
  }, [allowDark]);

  const value = useMemo(() => ({
    theme,
    toggle: () => setTheme((current) => {
      if (!allowDark) return current;
      const next = current === "dark" ? "light" : "dark";
      window.localStorage.setItem("wedding_theme", next);
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      return next;
    }),
  }), [allowDark, theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme precisa estar dentro de ThemeProvider");
  return value;
}
