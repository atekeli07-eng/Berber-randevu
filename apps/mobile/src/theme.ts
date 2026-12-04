export type ThemeName = "light" | "dark";

export type Palette = {
  ink: string;
  paper: string;
  card: string;
  line: string;
  muted: string;
  bark: string;
  clay: string;
  metal: string;
  metalDeep: string;
  onMetal: string;
  onDark: string;
  gold: string;
  good: string;
  bad: string;
  badSolid: string;
};

export const THEME_STORAGE_KEY = "berberimrandevu-theme";

/** Light theme: logo silver field, black type, metallic gold actions. */
export const lightColors: Palette = {
  ink: "#020203",
  paper: "#E6E5E5",
  card: "#F7F6F5",
  line: "#D4D2D0",
  muted: "#5C5956",
  bark: "#020203",
  clay: "#6B5228",
  metal: "#C6A468",
  metalDeep: "#A88848",
  onMetal: "#020203",
  onDark: "#E6E5E5",
  gold: "#6B5228",
  good: "#1A6B43",
  bad: "#8D2E2E",
  badSolid: "#8A3030",
};

/** Dark theme: logo black field, silver type, the same gold. */
export const darkColors: Palette = {
  ink: "#E6E5E5",
  paper: "#020203",
  card: "#24211C",
  line: "#4D453A",
  muted: "#A8A6A3",
  bark: "#171512",
  clay: "#C6A468",
  metal: "#C6A468",
  metalDeep: "#A88848",
  onMetal: "#020203",
  onDark: "#E6E5E5",
  gold: "#C6A468",
  good: "#9DDEC0",
  bad: "#F0B4B0",
  badSolid: "#8A3030",
};

export function paletteFor(theme: ThemeName): Palette {
  return theme === "dark" ? darkColors : lightColors;
}
