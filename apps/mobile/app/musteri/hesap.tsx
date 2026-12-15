import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { deleteCustomerAccount, linkSalon, loadCustomer } from "@/src/customer";
import { headingFont } from "@/src/fonts";
import { getSupabase } from "@/src/supabase";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, ThemeSwitch } from "@/src/ui";

export default function CustomerAccount() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void loadCustomer().then((profile) => setPhone(profile?.phone ?? ""));
  }, []);

  async function addSalon() {
    setPending(true);
    setError(null);
    try {
      const salon = await linkSalon(code);
      setInfo(`${salon.name} eklendi.`);
      setCode("");
      router.replace(`/musteri?kod=${salon.referral_code}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Salon eklenemedi.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (confirm.trim() !== phone) {
      setError("Silmek için telefon numaranızı başında 0 ile yazın.");
      return;
    }
    setPending(true);
    try {
      await deleteCustomerAccount();
      router.replace("/baslangic");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Hesap silinemedi.");
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.body}>
        <ThemeSwitch />
        <Text style={styles.title}>Hesap</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}
        <Text style={styles.label}>Başka salon ekle</Text>
        <TextInput style={styles.input} autoCapitalize="characters" value={code} onChangeText={setCode} placeholder="Davet kodu" placeholderTextColor={colors.muted} />
        <ActionButton label={pending ? "Ekleniyor…" : "Kodu ekle"} onPress={() => void addSalon()} disabled={pending} />
        <Text style={styles.label}>Hesabı sil</Text>
        <Text style={styles.muted}>Ad ve telefon silinir. Salonun takvimindeki randevu saati kalır, adınız silinmiş müşteri olur.</Text>
        <TextInput style={styles.input} value={confirm} onChangeText={setConfirm} placeholder={phone || "05xx"} placeholderTextColor={colors.muted} keyboardType="phone-pad" />
        <ActionButton tone="danger" label="Hesabımı sil" onPress={() => void remove()} disabled={pending} />
        <ActionButton
          tone="ghost"
          label="Çıkış yap"
          onPress={() => {
            void getSupabase().auth.signOut().then(() => router.replace("/baslangic"));
          }}
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 20, gap: 10 },
    title: { color: colors.ink, fontSize: 34, fontFamily: headingFont },
    label: { color: colors.ink, fontWeight: "700", marginTop: 8 },
    muted: { color: colors.muted, lineHeight: 20 },
    error: { color: colors.bad },
    info: { color: colors.good },
    input: {
      backgroundColor: colors.card,
      color: colors.ink,
      borderColor: colors.line,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
  });
}
