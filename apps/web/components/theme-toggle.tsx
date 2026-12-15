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

export function ThemeIconButton() {
  const [theme, setTheme] = useState<ThemeName | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const dark = theme === "dark";

  function toggle() {
    const next: ThemeName = dark ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }

  return (
    <button
      type="button"
      aria-label={dark ? "Açık tema" : "Koyu tema"}
      onClick={toggle}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink"
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <path d="M20 14.5A7.5 7.5 0 1 1 9.5 4 6 6 0 0 0 20 14.5Z" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7 18 18M18 6l-1.3 1.3M7.3 16.7 6 18" strokeLinecap="round" />
    </svg>
  );
}

export function ThemeBar() {
  return (
    <div className="flex justify-end px-4 pt-4">
      <ThemeToggle />
    </div>
  );
}
