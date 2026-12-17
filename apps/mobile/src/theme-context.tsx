import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { lightColors, type Palette, type ThemeName } from "./theme";

type ThemeContextValue = {
  theme: ThemeName;
  colors: Palette;
  setTheme: (theme: ThemeName) => void;
};

const AuthTheme: ThemeContextValue = {
  theme: "light",
  colors: lightColors,
  setTheme: () => undefined,
};

const ThemeContext = createContext<ThemeContextValue>(AuthTheme);

/** Uygulama tek açık tonda kalır. Sistem koyu modu yüzeyi değiştirmez. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const setTheme = useCallback((_theme: ThemeName) => undefined, []);
  const value = useMemo<ThemeContextValue>(() => ({ theme: "light", colors: lightColors, setTheme }), [setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useColors(): Palette {
  return useTheme().colors;
}
