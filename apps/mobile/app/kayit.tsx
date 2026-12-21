import { isValidEmail, isValidPassword, translateAuthError } from "@berber/shared";
import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { writeRememberMe } from "@/src/remember";
import { getSupabase } from "@/src/supabase";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { LocationFields } from "@/src/location-picker";
import { ActionButton, BrandMark, FormScroll, ScreenTitle } from "@/src/ui";

export default function SalonSignupScreen() {
  const { session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [salonName, setSalonName] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (session) return <Redirect href="/" />;

  async function submit() {
    const name = salonName.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 80) {
      setError("Salon adı 2 ile 80 karakter arasında olmalı. Tabeladaki adı yazın.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Geçerli bir e-posta yazın. Onay ve şifre sıfırlama bu adrese gider.");
      return;
    }
    if (!isValidPassword(password)) {
      setError("Şifre en az 8, en fazla 72 karakter olmalı.");
      return;
    }
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      await writeRememberMe(true, email);
      const supabase = getSupabase();
      const { data, error: signError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { salon_name: name, salon_city: city, salon_district: district },
          emailRedirectTo: Linking.createURL("/"),
        },
      });
      if (signError) {
        setError(translateAuthError(signError));
        return;
      }
      setPassword("");
      if (!data.session) {
        setInfo("Hesap açıldı. E-postadaki bağlantıyı onayladıktan sonra giriş yapın. Gelen kutusu boşsa gereksiz klasörüne bakın.");
        return;
      }
      router.replace("/");
    } catch (caught) {
      setError(translateAuthError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <FormScroll contentContainerStyle={styles.body}>
        <BrandMark />
        <ScreenTitle title="Salonunuzu açın" kicker="SALON KAYDI" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}
        <Text style={styles.label}>Tabeladaki salon adı</Text>
        <TextInput
          style={styles.input}
          value={salonName}
          onChangeText={setSalonName}
          autoComplete="organization"
          placeholder="Kerem Berber"
          placeholderTextColor={colors.muted}
        />
        <LocationFields
          city={city}
          district={district}
          onChange={(next) => {
            setCity(next.city);
            setDistrict(next.district);
          }}
        />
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
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
          placeholder="En az 8 karakter"
          placeholderTextColor={colors.muted}
        />
        <ActionButton label={pending ? "Açılıyor…" : "Salon kaydı oluştur"} onPress={() => void submit()} disabled={pending} />
        <Text style={styles.link} onPress={() => router.push("/giris")}>
          Hesabınız var mı? Giriş yapın
        </Text>
      </FormScroll>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 24, gap: 8 },
    muted: { color: colors.muted, lineHeight: 20 },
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
    error: { color: colors.bad },
    info: { color: colors.good, lineHeight: 20 },
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 12 },
  });
}
