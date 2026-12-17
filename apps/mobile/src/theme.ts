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

/** Tek açık tema: sıcak kırık beyaz zemin, beyaz kart, koyu yazı, altın vurgu. */
export const lightColors: Palette = {
  ink: "#1C1916",
  paper: "#F6F3EE",
  card: "#FFFFFF",
  line: "#E6E0D6",
  muted: "#6F675E",
  bark: "#8C6A32",
  clay: "#8C6A32",
  metal: "#C6A468",
  metalDeep: "#A88848",
  onMetal: "#1C1916",
  onDark: "#FFFFFF",
  gold: "#8C6A32",
  good: "#1F7A4D",
  bad: "#8D2E2E",
  badSolid: "#8A3030",
};

export const LIGHT_BACKGROUND = lightColors.paper;

/** Intro plakası ve yerel açılış görselinin genişliği, dp. Android simgesi 200 dp üstünde kırpılır. */
export const BRAND_MARK_SIZE = 168;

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
