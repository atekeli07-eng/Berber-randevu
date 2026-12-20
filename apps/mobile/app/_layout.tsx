import "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { AuthProvider } from "@/src/auth";
import { useHeadingFont } from "@/src/fonts";
import { IntroOverlay } from "@/src/intro";
import { PushBootstrap } from "@/src/push-bootstrap";
import { LIGHT_BACKGROUND } from "@/src/theme";
import { ThemeProvider, useColors } from "@/src/theme-context";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ fade: true, duration: 220 });

function ThemedNavigation() {
  const colors = useColors();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(LIGHT_BACKGROUND);
  }, []);
  return (
    <AuthProvider>
      <PushBootstrap />
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      />
    </AuthProvider>
  );
}

export default function RootLayout() {
  const fontsReady = useHeadingFont();
  const [intro, setIntro] = useState(true);
  const finishIntro = useCallback(() => setIntro(false), []);
  if (!fontsReady) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedNavigation />
          {intro ? <IntroOverlay onDone={finishIntro} /> : null}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
