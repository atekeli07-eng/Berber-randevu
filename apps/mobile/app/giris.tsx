import { isValidEmail, translateAuthError } from "@berber/shared";
import { Redirect, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrandMark } from "@/src/brand";
import { useAuth } from "@/src/auth";
import { getSupabase } from "@/src/supabase";
import { useColors } from "@/src/theme-context";
import type { Palette } from "@/src/theme";
import { ActionButton, ScreenTitle, ThemeSwitch } from "@/src/ui";

export default function LoginScreen() {
  const { session, configError } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(360, width - 48);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (session) return <Redirect href="/panel" />;

  async function submit() {
    if (!isValidEmail(email) || password.length < 8) {
      setError("E-posta ve en az 8 karakterlik şifre girin.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const supabase = getSupabase();
      const { error: signError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signError) {
        setError(translateAuthError(signError));
        return;
      }
      router.replace("/panel");
    } catch (caught) {
      setError(translateAuthError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandMark variant="lockup" width={logoWidth} />
        <Text style={styles.brand}>Berberimrandevu</Text>
        <ThemeSwitch />
        <ScreenTitle title="Panele gir" kicker="SALON SAHİBİ" />
        {configError ? <Text style={styles.error}>{configError}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>E-posta</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Text style={styles.label}>Şifre</Text>
        <TextInput style={styles.input} secureTextEntry value={password} onChangeText={setPassword} />
        <ActionButton label={pending ? "Giriliyor…" : "Giriş yap"} onPress={submit} disabled={pending || Boolean(configError)} />
        <Text style={styles.hint}>Müşteriler bu uygulamayı kullanmaz. Randevuyu web bağlantısından alırlar.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 24, gap: 8 },
    brand: { fontSize: 22, fontWeight: "700", marginBottom: 12, color: colors.ink },
    label: { marginTop: 8, fontWeight: "600", color: colors.ink },
    input: {
      backgroundColor: colors.card,
      borderColor: colors.line,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontSize: 16,
      color: colors.ink,
    },
    error: { color: colors.bad, marginBottom: 8 },
    hint: { color: colors.muted, marginTop: 16, lineHeight: 20 },
  });
}
