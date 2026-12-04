"use client";

import { useEffect, useState } from "react";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { cx } from "./ui";

type ThemeName = "light" | "dark";

function applyTheme(theme: ThemeName) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

export function ThemeToggle({ onDark = false }: { onDark?: boolean }) {
  const [theme, setTheme] = useState<ThemeName | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  function choose(next: ThemeName) {
    applyTheme(next);
    setTheme(next);
  }

  return (
    <div className="inline-flex items-center gap-2">
      <span
        className={cx(
          "text-[11px] font-semibold tracking-[0.16em]",
          onDark ? "text-on-dark/70" : "text-muted",
        )}
      >
        TEMA
      </span>
      <div
        role="group"
        aria-label="Tema"
        className={cx(
          "inline-flex rounded-full border p-0.5 text-xs font-semibold",
          onDark ? "border-on-dark/30 bg-black/25" : "border-line bg-card",
        )}
      >
        <button
          type="button"
          aria-pressed={theme === "light"}
          onClick={() => choose("light")}
          className={cx(
            "rounded-full px-3 py-1.5",
            theme === "light" ? "bg-metal text-on-gold" : onDark ? "text-on-dark/75" : "text-muted",
          )}
        >
          Açık
        </button>
        <button
          type="button"
          aria-pressed={theme === "dark"}
          onClick={() => choose("dark")}
          className={cx(
            "rounded-full px-3 py-1.5",
            theme === "dark" ? "bg-metal text-on-gold" : onDark ? "text-on-dark/75" : "text-muted",
          )}
        >
          Koyu
        </button>
      </div>
    </div>
  );
}

export function ThemeBar() {
  return (
    <div className="flex justify-end px-4 pt-4">
      <ThemeToggle />
    </div>
  );
}
