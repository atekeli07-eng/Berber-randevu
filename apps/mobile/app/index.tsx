import { Redirect } from "expo-router";
import { ActivityIndicator, Text, useWindowDimensions, View } from "react-native";
import { useAuth } from "@/src/auth";
import { BrandMark } from "@/src/brand";
import { useColors } from "@/src/theme-context";
import { ThemeSwitch } from "@/src/ui";

export default function Index() {
  const { ready, session, configError } = useAuth();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(320, width - 48);
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 20, backgroundColor: colors.paper }}>
        <BrandMark variant="lockup" width={logoWidth} />
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }
  if (configError) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: colors.paper }}>
        <BrandMark variant="lockup" width={logoWidth} />
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.ink }}>Berberimrandevu</Text>
        <ThemeSwitch />
        <Text style={{ fontSize: 28, color: colors.ink, marginBottom: 8 }}>Ayar gerekli</Text>
        <Text style={{ color: colors.muted }}>{configError}</Text>
      </View>
    );
  }
  if (!session) return <Redirect href="/giris" />;
  return <Redirect href="/panel" />;
}
