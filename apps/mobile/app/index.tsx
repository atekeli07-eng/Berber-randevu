import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useAuth } from "@/src/auth";
import { headingFont } from "@/src/fonts";
import { homePath } from "@/src/home-path";
import { useColors } from "@/src/theme-context";
import { ThemeSwitch } from "@/src/ui";

export default function Index() {
  const { ready, session, configError } = useAuth();
  const colors = useColors();
  const [dest, setDest] = useState<"/panel" | "/musteri" | "/baslangic" | null>(null);
  useEffect(() => {
    if (!session) {
      setDest(null);
      return;
    }
    void homePath().then(setDest);
  }, [session]);
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }
  if (configError) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: colors.paper }}>
        <ThemeSwitch />
        <Text style={{ fontSize: 34, color: colors.ink, marginBottom: 8, fontFamily: headingFont }}>Ayar gerekli</Text>
        <Text style={{ color: colors.muted }}>{configError}</Text>
      </View>
    );
  }
  if (!session) return <Redirect href="/baslangic" />;
  if (!dest) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }
  return <Redirect href={dest} />;
}
