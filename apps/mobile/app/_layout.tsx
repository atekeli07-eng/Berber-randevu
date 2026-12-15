import "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SystemUI from "expo-system-ui";
import { AuthProvider } from "@/src/auth";
import { useHeadingFont } from "@/src/fonts";
import { ThemeProvider, useTheme } from "@/src/theme-context";

function ThemedNavigation() {
  const { colors, theme } = useTheme();
  const fontsReady = useHeadingFont();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.paper);
  }, [colors.paper]);
  if (!fontsReady) return null;
  return (
    <AuthProvider>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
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
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedNavigation />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
