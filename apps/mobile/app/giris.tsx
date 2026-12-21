import { isValidEmail, translateAuthError } from "@berber/shared";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { readRememberedEmail, readRememberMe, writeRememberMe } from "@/src/remember";
import { getSupabase } from "@/src/supabase";
import { useColors } from "@/src/theme-context";
import type { Palette } from "@/src/theme";
import { ActionButton, BrandMark, FormScroll, RememberToggle, ScreenTitle } from "@/src/ui";

export default function LoginScreen() {
  const { session, configError } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void (async () => {
      setRemember(await readRememberMe());
      setEmail(await readRememberedEmail());
    })();
  }, []);

  if (session) return <Redirect href="/" />;

  async function submit() {
    if (!isValidEmail(email) || password.length < 8) {
      setError("E-posta ve en az 8 karakterlik şifre girin.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await writeRememberMe(remember, email);
      const supabase = getSupabase();
      const { error: signError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signError) {
        setError(translateAuthError(signError));
        return;
      }
      setPassword("");
      router.replace("/");
    } catch (caught) {
      setError(translateAuthError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <FormScroll center contentContainerStyle={styles.body}>
        <BrandMark />
        <ScreenTitle title="Panele gir" kicker="SALON GİRİŞİ" />
        {configError ? <Text style={styles.error}>{configError}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>E-posta</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          placeholder="ad@salon.com"
          placeholderTextColor={colors.muted}
        />
        <Text style={styles.label}>Şifre</Text>
        <TextInput
          style={styles.input}
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
        />
        <RememberToggle checked={remember} onChange={setRemember} />
        <ActionButton label={pending ? "Giriliyor…" : "Giriş yap"} onPress={submit} disabled={pending || Boolean(configError)} />
        <Text
          style={styles.link}
          onPress={() =>
            router.push({
              pathname: "/sifre-sifirla",
              params: email.trim() ? { email: email.trim() } : {},
            })
          }
        >
          Şifremi unuttum
        </Text>
        <Text style={styles.link} onPress={() => router.push("/kayit")}>
          Salonunuz yok mu? Salon kaydı
        </Text>
        <Text style={styles.hint} onPress={() => router.push("/baslangic")}>
          Müşteri girişi
        </Text>
      </FormScroll>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { paddingHorizontal: 24, paddingVertical: 28, gap: 8 },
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
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 12 },
    hint: { color: colors.muted, marginTop: 8, lineHeight: 20, textAlign: "center" },
  });
}
