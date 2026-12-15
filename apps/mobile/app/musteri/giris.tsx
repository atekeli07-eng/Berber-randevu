import { Redirect, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { headingFont } from "@/src/fonts";
import { signInCustomer } from "@/src/customer";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, ThemeSwitch } from "@/src/ui";

export default function CustomerLogin() {
  const { session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (session) return <Redirect href="/" />;

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await signInCustomer(phone, password);
      router.replace("/musteri");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Giriş yapılamadı.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <ThemeSwitch />
        <Text style={styles.title}>Müşteri girişi</Text>
        <Text style={styles.muted}>Telefon ve kayıtta belirlediğiniz şifre.</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>Telefon</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Text style={styles.label}>Şifre</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />
        <ActionButton label={pending ? "Giriliyor…" : "Giriş yap"} onPress={() => void submit()} disabled={pending} />
        <Text style={styles.link} onPress={() => router.push("/musteri/kayit")}>
          Kodum var, kayıt ol
        </Text>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 24, gap: 10 },
    title: { color: colors.ink, fontSize: 34, fontFamily: headingFont },
    muted: { color: colors.muted },
    error: { color: colors.bad },
    label: { color: colors.ink, fontWeight: "600" },
    input: {
      backgroundColor: colors.card,
      color: colors.ink,
      borderColor: colors.line,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 8 },
  });
}
