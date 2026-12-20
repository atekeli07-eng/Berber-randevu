import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { deleteCustomerAccount, linkSalon, loadCustomer } from "@/src/customer";
import { headingFont } from "@/src/fonts";
import { loadBlockedSalons, unblockSalon, type BlockedSalon } from "@/src/showcase";
import { getSupabase } from "@/src/supabase";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { BackLink } from "@/src/menu-sheet";
import { ActionButton, FormScroll } from "@/src/ui";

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
  const [blocked, setBlocked] = useState<BlockedSalon[]>([]);

  useEffect(() => {
    void loadCustomer().then((profile) => setPhone(profile?.phone ?? ""));
  }, []);

  const loadBlocks = useCallback(async () => {
    try {
      setBlocked(await loadBlockedSalons());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Engellenen salonlar okunamadı.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadBlocks();
    }, [loadBlocks]),
  );

  async function addSalon() {
    setPending(true);
    setError(null);
    try {
      const salon = await linkSalon(code);
      setInfo(`${salon.name} eklendi.`);
      setCode("");
      router.replace(`/musteri/randevu-al?kod=${salon.referral_code}`);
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
      <FormScroll contentContainerStyle={styles.body}>
        <BackLink onPress={() => router.replace("/musteri/profil")} />
        <Text style={styles.title}>Hesap</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}
        <Text style={styles.label}>Başka salon ekle</Text>
        <TextInput style={styles.input} autoCapitalize="characters" value={code} onChangeText={setCode} placeholder="Davet kodu" placeholderTextColor={colors.muted} />
        <ActionButton label={pending ? "Ekleniyor…" : "Kodu ekle"} onPress={() => void addSalon()} disabled={pending} />
        <Text style={styles.label}>Engellenen salonlar</Text>
        {blocked.length === 0 ? <Text style={styles.muted}>Engellenmiş salon yok.</Text> : null}
        {blocked.map((item) => (
          <View key={item.salon_id} style={{ gap: 6 }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{item.salon?.name ?? "Salon"}</Text>
            <ActionButton
              tone="ghost"
              label="Engeli kaldır"
              onPress={() => {
                void unblockSalon(item.salon_id)
                  .then(() => loadBlocks())
                  .catch((caught) => setError(caught instanceof Error ? caught.message : "Engel kaldırılamadı."));
              }}
            />
          </View>
        ))}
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
      </FormScroll>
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
