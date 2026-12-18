import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { headingFontBold } from "./fonts";
import { BRAND_MARK_SIZE, LIGHT_BACKGROUND } from "./theme";
import { useColors } from "./theme-context";
import { BrandPlate } from "./ui";

const WORD_GAP = 14;

/**
 * Yerel açılış ekranı aynı plakayı aynı zeminde ortalar.
 * İlk kare onunla çakışır; yazı sonra belirir, örtü solar.
 */
export function IntroOverlay({ onDone }: { onDone: () => void }) {
  const colors = useColors();
  const opacity = useRef(new Animated.Value(1)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    void SplashScreen.hideAsync().catch(() => undefined);
    const anim = Animated.sequence([
      Animated.delay(240),
      Animated.timing(wordOpacity, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(260),
      Animated.timing(opacity, { toValue: 0, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => {
      if (finished && !cancelled) onDone();
    });
    return () => {
      cancelled = true;
      anim.stop();
    };
  }, [onDone, opacity, wordOpacity]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.cover, { opacity }]} pointerEvents="auto">
      <BrandPlate shadow={false} />
      <Animated.Text
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: "50%",
          marginTop: BRAND_MARK_SIZE / 2 + WORD_GAP,
          textAlign: "center",
          opacity: wordOpacity,
          color: colors.ink,
          fontFamily: headingFontBold,
          fontSize: 40,
          lineHeight: 46,
        }}
      >
        Berberimrandevu
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: {
    backgroundColor: LIGHT_BACKGROUND,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 30,
  },
});
