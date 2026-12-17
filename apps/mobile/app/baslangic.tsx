import { Redirect, useRouter } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, BrandMark, FormScroll } from "@/src/ui";

export default function StartScreen() {
  const { session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  if (session) return <Redirect href="/" />;
  return (
    <SafeAreaView style={styles.safe}>
      <FormScroll center contentContainerStyle={styles.body}>
        <BrandMark />
        <Text style={styles.title}>Nasıl devam edeceksiniz?</Text>
        <ActionButton label="Randevu almak istiyorum" onPress={() => router.push("/musteri/kayit")} />
        <ActionButton tone="ghost" label="Salonumu yönetiyorum" onPress={() => router.push("/giris")} />
        <Text style={styles.link} onPress={() => router.push("/kayit")}>
          Salon kaydı
        </Text>
        <Text style={styles.link} onPress={() => router.push("/musteri/giris")}>
          Müşteri hesabım var
        </Text>
      </FormScroll>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { paddingHorizontal: 24, paddingVertical: 28, gap: 12 },
    title: { color: colors.ink, fontSize: 28, fontWeight: "700", textAlign: "center", marginTop: 8, marginBottom: 8 },
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 4 },
  });
}
