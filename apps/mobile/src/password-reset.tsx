import {
  customerAuthEmail,
  isValidEmail,
  passwordResetRedirectTo,
  translateAuthError,
} from "@berber/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getSupabase } from "@/src/supabase";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, BrandMark, FormScroll, ScreenTitle } from "@/src/ui";

function resetEmailFor(audience: "salon" | "musteri", value: string): string | null {
  const trimmed = value.trim();
  if (audience === "musteri") {
    const fromPhone = customerAuthEmail(trimmed);
    if (fromPhone) return fromPhone;
  }
  if (isValidEmail(trimmed)) return trimmed;
  return null;
}

export function PasswordResetScreen({
  audience,
  loginHref,
}: {
  audience: "salon" | "musteri";
  loginHref: "/giris" | "/musteri/giris";
}) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; telefon?: string }>();
  const initial =
    audience === "musteri"
      ? typeof params.telefon === "string"
        ? params.telefon
        : ""
      : typeof params.email === "string"
        ? params.email
        : "";
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const customer = audience === "musteri";

  async function submit() {
    const email = resetEmailFor(audience, value);
    if (!email) {
      setError(customer ? "Cep telefonunu 05xx xxx xx xx biçiminde girin." : "Geçerli bir e-posta yazın.");
      return;
    }
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      const { error: resetError } = await getSupabase().auth.resetPasswordForEmail(email, {
        redirectTo: passwordResetRedirectTo(process.env.EXPO_PUBLIC_SITE_URL),
      });
      if (resetError) {
        setError(translateAuthError(resetError));
        return;
      }
      setInfo("Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.");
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
        <ScreenTitle title="Şifremi unuttum" kicker={customer ? "MÜŞTERİ GİRİŞİ" : "SALON GİRİŞİ"} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}
        <Text style={styles.label}>{customer ? "Telefon" : "E-posta"}</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="none"
          autoComplete={customer ? "tel" : "email"}
          keyboardType={customer ? "phone-pad" : "email-address"}
          value={value}
          onChangeText={setValue}
          placeholder={customer ? "05xx xxx xx xx" : "ad@salon.com"}
          placeholderTextColor={colors.muted}
        />
        <ActionButton label={pending ? "Gönderiliyor…" : "Bağlantı gönder"} onPress={() => void submit()} disabled={pending} />
        <Text style={styles.link} onPress={() => router.replace(loginHref)}>
          Girişe dön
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
    info: { color: colors.good, lineHeight: 20, marginBottom: 8 },
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 12 },
  });
}
