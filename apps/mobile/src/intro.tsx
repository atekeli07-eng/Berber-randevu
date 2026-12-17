import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { BrandMark } from "./ui";
import { LIGHT_BACKGROUND } from "./theme";

export function IntroOverlay({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const logoOpacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    let cancelled = false;
    const hideSplash = setTimeout(() => {
      void SplashScreen.hideAsync().catch(() => undefined);
    }, 140);
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.delay(260),
      Animated.timing(opacity, { toValue: 0, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => {
      if (finished && !cancelled) onDone();
    });
    return () => {
      cancelled = true;
      clearTimeout(hideSplash);
      anim.stop();
    };
  }, [logoOpacity, onDone, opacity, scale]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.cover, { opacity }]} pointerEvents="auto">
      <Animated.View style={{ opacity: logoOpacity, transform: [{ scale }] }}>
        <BrandMark />
      </Animated.View>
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
