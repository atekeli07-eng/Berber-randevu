import { formatTurkishMobile } from "@berber/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadCustomer, updateCustomerProfile } from "@/src/customer";
import { headingFont } from "@/src/fonts";
import { askAvatarPhotoSource, pickAvatarPhoto, removeCustomerAvatar, uploadCustomerAvatar } from "@/src/media";
import { BackLink } from "@/src/menu-sheet";
import { resolveAvatarUri } from "@/src/social";
import { useColors } from "@/src/theme-context";
import { LocationFields } from "@/src/location-picker";
import { ActionButton, FormScroll } from "@/src/ui";
import { InitialAvatar } from "@/src/showcase-ui";

export default function CustomerProfileEditScreen() {
  const colors = useColors();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const profile = await loadCustomer();
      if (!profile) throw new Error("Profil okunamadı.");
      setUserId(profile.id);
      setName(profile.name);
      setPhone(formatTurkishMobile(profile.phone));
      setCity(profile.city ?? "");
      setDistrict(profile.district ?? "");
      setAvatarPath(profile.avatar_url ?? null);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Profil okunamadı.");
    } finally {
      setReady(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function pickPhoto() {
    if (!userId) return;
    const source = await askAvatarPhotoSource();
    if (!source) return;
    setPending(true);
    setError(null);
    try {
      const asset = await pickAvatarPhoto(source);
      const path = await uploadCustomerAvatar(userId, asset, avatarPath);
      setAvatarPath(path);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Fotoğraf yüklenemedi.";
      if (message !== "Seçim iptal edildi.") setError(message);
    } finally {
      setPending(false);
    }
  }

  function confirmRemovePhoto() {
    if (!userId || !avatarPath) return;
    Alert.alert("Fotoğrafı kaldır", "Profil fotoğrafı silinir.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Kaldır",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setPending(true);
            try {
              await removeCustomerAvatar(userId, avatarPath);
              setAvatarPath(null);
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Fotoğraf kaldırılamadı.");
            } finally {
              setPending(false);
            }
          })();
        },
      },
    ]);
  }

  async function save() {
    setPending(true);
    setError(null);
    try {
      await updateCustomerProfile({ name, phone, city, district });
      router.replace("/musteri/profil");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Profil kaydedilemedi.");
    } finally {
      setPending(false);
    }
  }

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 12 }}>
        <BackLink onPress={() => router.replace("/musteri/profil")} />
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Profili düzenle</Text>
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        <View style={{ alignItems: "center", gap: 10, paddingVertical: 8 }}>
          <InitialAvatar initial={name || "M"} size={96} uri={resolveAvatarUri(avatarPath)} />
          <Pressable onPress={() => void pickPhoto()} disabled={pending}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Fotoğraf seç</Text>
          </Pressable>
          {avatarPath ? (
            <Pressable onPress={confirmRemovePhoto} disabled={pending}>
              <Text style={{ color: colors.bad, fontWeight: "700" }}>Fotoğrafı kaldır</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={{ color: colors.ink, fontWeight: "700" }}>Ad soyad</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ad soyad"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.card,
            color: colors.ink,
            borderColor: colors.line,
            borderWidth: 1,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 12,
          }}
        />
        <Text style={{ color: colors.ink, fontWeight: "700" }}>Telefon</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="05xx xxx xx xx"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          style={{
            backgroundColor: colors.card,
            color: colors.ink,
            borderColor: colors.line,
            borderWidth: 1,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 12,
          }}
        />
        <LocationFields
          city={city}
          district={district}
          extraPlaces={[{ city, district }]}
          onChange={(next) => {
            setCity(next.city);
            setDistrict(next.district);
          }}
        />
        <ActionButton label={pending ? "Kaydediliyor…" : "Kaydet"} onPress={() => void save()} disabled={pending} />
      </FormScroll>
    </SafeAreaView>
  );
}
