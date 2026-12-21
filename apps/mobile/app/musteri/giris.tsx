import { Redirect, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { headingFont } from "@/src/fonts";
import { signInCustomer } from "@/src/customer";
import { readRememberMe, writeRememberMe } from "@/src/remember";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, BrandMark, FormScroll, RememberToggle } from "@/src/ui";

export default function CustomerLogin() {
  const { session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [remember, setRemember] = useState(true);
  useEffect(() => {
    void readRememberMe().then(setRemember);
  }, []);
  if (session) return <Redirect href="/" />;

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await writeRememberMe(remember);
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
      <FormScroll center contentContainerStyle={styles.body}>
        <BrandMark />
        <Text style={styles.title}>Müşteri girişi</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>Telefon</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Text style={styles.label}>Şifre</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />
        <RememberToggle checked={remember} onChange={setRemember} />
        <ActionButton label={pending ? "Giriliyor…" : "Giriş yap"} onPress={() => void submit()} disabled={pending} />
        <Text
          style={styles.link}
          onPress={() =>
            router.push({
              pathname: "/musteri/sifre-sifirla",
              params: phone.trim() ? { telefon: phone.trim() } : {},
            })
          }
        >
          Şifremi unuttum
        </Text>
        <Text style={styles.link} onPress={() => router.push("/musteri/kayit")}>
          Kodum var, kayıt ol
        </Text>
      </FormScroll>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { paddingHorizontal: 24, paddingVertical: 28, gap: 10 },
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
