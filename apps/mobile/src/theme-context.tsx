import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Appearance } from "react-native";
import { paletteFor, THEME_STORAGE_KEY, type Palette, type ThemeName } from "./theme";

type ThemeContextValue = {
  theme: ThemeName;
  colors: Palette;
  setTheme: (theme: ThemeName) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemTheme(): ThemeName {
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const saved = useRef<ThemeName | null>(null);
  const [theme, setThemeState] = useState<ThemeName>(systemTheme);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(THEME_STORAGE_KEY).then((value) => {
      if (!active) return;
      if (value === "light" || value === "dark") {
        saved.current = value;
        setThemeState(value);
      }
    });
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      if (saved.current) return;
      setThemeState(colorScheme === "dark" ? "dark" : "light");
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    saved.current = next;
    setThemeState(next);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, colors: paletteFor(theme), setTheme }),
    [theme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("Tema sağlayıcısı eksik.");
  return value;
}

export function useColors(): Palette {
  return useTheme().colors;
}
