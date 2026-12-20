import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Yüzen hap çubuğun içerik üstüne binmemesi için kaydırma alt boşluğu. */
export function useTabScrollPadding(): number {
  const insets = useSafeAreaInsets();
  return 96 + insets.bottom;
}
