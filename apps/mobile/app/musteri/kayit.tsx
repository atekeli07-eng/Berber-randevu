import { normalizeReferralCode, resolveSalonImage } from "@berber/shared";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Image, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { headingFont } from "@/src/fonts";
import { lookupReferral, registerCustomer, type ReferralSalon } from "@/src/customer";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { LocationFields } from "@/src/location-picker";
import { ActionButton, FormScroll } from "@/src/ui";

export default function CustomerSignup() {
  const { session } = useAuth();
  const params = useLocalSearchParams<{ kod?: string }>();
  const initial = typeof params.kod === "string" ? params.kod : "";
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [code, setCode] = useState(initial.toUpperCase());
  const [salon, setSalon] = useState<ReferralSalon | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (normalizeReferralCode(initial)) void check(initial);
  }, [initial]);

  if (session) return <Redirect href="/" />;

  async function check(value = code) {
    const clean = normalizeReferralCode(value);
    setSalon(null);
    if (!clean) {
      setError("Kod 6 karakter olmalı. 0, O, 1 ve I kullanılmaz.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const found = await lookupReferral(clean);
      if (!found) {
        setError("Bu koda ait salon yok.");
        return;
      }
      setCode(found.referral_code);
      setSalon(found);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kod doğrulanamadı.");
    } finally {
      setPending(false);
    }
  }

  async function submit() {
    if (!salon) return;
    setPending(true);
    setError(null);
    try {
      await registerCustomer({ name, phone, password, code: salon.referral_code, city, district });
      router.replace("/musteri");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kayıt tamamlanamadı.");
    } finally {
      setPending(false);
    }
  }

  const logo = salon ? resolveSalonImage(process.env.EXPO_PUBLIC_SUPABASE_URL, salon.logo_path, salon.updated_at) : null;

  return (
    <SafeAreaView style={styles.safe}>
      <FormScroll contentContainerStyle={styles.body}>
        <Text style={styles.title}>Randevu almak istiyorum</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>Davet kodu</Text>
        <TextInput
          style={styles.input}
          autoCapitalize="characters"
          value={code}
          onChangeText={(value) => {
            setCode(value.toUpperCase());
            setSalon(null);
          }}
          maxLength={8}
        />
        <ActionButton label={pending && !salon ? "Bakılıyor…" : "Kodu doğrula"} onPress={() => void check()} disabled={pending} />
        {salon ? (
          <View style={styles.salon}>
            {logo ? <Image source={{ uri: logo }} style={styles.logo} /> : <View style={styles.logoFallback}><Text style={styles.logoLetter}>{salon.name.slice(0, 1)}</Text></View>}
            <Text style={styles.salonName}>{salon.name}</Text>
            {salon.description ? <Text style={styles.muted}>{salon.description}</Text> : null}
            <Text style={styles.label}>Ad Soyad</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} />
            <Text style={styles.label}>Telefon</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <Text style={styles.label}>Şifre</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry />
            <LocationFields
              city={city}
              district={district}
              onChange={(next) => {
                setCity(next.city);
                setDistrict(next.district);
              }}
            />
            <ActionButton label={pending ? "Kaydediliyor…" : "Kayıt ol ve randevuya geç"} onPress={() => void submit()} disabled={pending} />
          </View>
        ) : null}
        <Text style={styles.link} onPress={() => router.push("/musteri/giris")}>
          Hesabım var, giriş yap
        </Text>
      </FormScroll>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 24, gap: 10, paddingBottom: 40 },
    title: { color: colors.ink, fontSize: 34, fontFamily: headingFont },
    muted: { color: colors.muted, lineHeight: 20 },
    error: { color: colors.bad },
    label: { color: colors.ink, fontWeight: "600", marginTop: 6 },
    input: {
      backgroundColor: colors.card,
      color: colors.ink,
      borderColor: colors.line,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 18,
      letterSpacing: 1,
    },
    salon: { gap: 8, marginTop: 8 },
    logo: { width: 88, height: 88, borderRadius: 44, alignSelf: "center" },
    logoFallback: { width: 88, height: 88, borderRadius: 44, alignSelf: "center", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    logoLetter: { color: colors.metal, fontSize: 36, fontFamily: headingFont },
    salonName: { color: colors.metal, fontSize: 28, fontFamily: headingFont, textAlign: "center" },
    link: { color: colors.clay, fontWeight: "700", textAlign: "center", marginTop: 8 },
  });
}
