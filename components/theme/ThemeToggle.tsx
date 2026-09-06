"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="theme-toggle" type="button" onClick={toggle} aria-label={`Ativar tema ${theme === "dark" ? "claro" : "escuro"}`}>
      {theme === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}
