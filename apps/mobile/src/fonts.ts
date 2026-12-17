import {
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  useFonts,
} from "@expo-google-fonts/cormorant-garamond";

/** useFonts anahtarı. Başlıklarda fontFamily olarak bu ad kullanılır. */
export const headingFont = "CormorantGaramond_600SemiBold";
export const headingFontBold = "CormorantGaramond_700Bold";

export function useHeadingFont(): boolean {
  const [loaded] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
  });
  return loaded;
}
