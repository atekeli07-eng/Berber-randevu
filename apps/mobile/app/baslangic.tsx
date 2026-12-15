import { Redirect, useRouter } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { headingFont } from "@/src/fonts";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, ThemeSwitch } from "@/src/ui";

export default function StartScreen() {
  const { session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  if (session) return <Redirect href="/" />;
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <ThemeSwitch />
        <Text style={styles.brand}>Berberimrandevu</Text>
        <Text style={styles.title}>Nasıl devam edeceksiniz?</Text>
        <ActionButton label="Randevu almak istiyorum" onPress={() => router.push("/musteri/kayit")} />
        <ActionButton tone="ghost" label="Salonumu yönetiyorum" onPress={() => router.push("/giris")} />
        <Text style={styles.link} onPress={() => router.push("/musteri/giris")}>
          Müşteri hesabım var
        </Text>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 24, gap: 12 },
    brand: { color: colors.metal, fontSize: 22, fontFamily: headingFont, marginBottom: 8 },
    title: { color: colors.ink, fontSize: 34, fontFamily: headingFont, marginBottom: 8 },
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 8 },
  });
}
