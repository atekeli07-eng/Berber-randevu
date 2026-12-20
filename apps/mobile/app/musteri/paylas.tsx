import {
  SALON_POST_CAPTION_MAX,
  SALON_STORY_CAPTION_MAX,
  matchesShowcaseQuery,
  parseShowcaseCaption,
  salonPlaceLine,
  type Service,
  type Staff,
} from "@berber/shared";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Image, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import {
  askShowcasePhotoSource,
  askShowcaseVideoSource,
  pickShowcasePhoto,
  pickShowcaseVideo,
  removeShowcaseMedia,
  uploadCustomerShowcasePhoto,
  uploadCustomerShowcaseReel,
  uploadShowcaseStoryVideo,
} from "@/src/media";
import {
  loadCustomerShareIdentity,
  loadDiscoverSalons,
  loadSalonTagOptions,
  publishPost,
  publishReel,
  publishStory,
  type ShowcaseSalon,
} from "@/src/showcase";
import { headingFont } from "@/src/fonts";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll } from "@/src/ui";

type PickedAsset = Awaited<ReturnType<typeof pickShowcasePhoto>>;

type ShareKind = "post" | "story";
type MediaKind = "photo" | "video";

export default function CustomerShareScreen() {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const [kind, setKind] = useState<ShareKind>("post");
  const [mediaKind, setMediaKind] = useState<MediaKind>("photo");
  const [asset, setAsset] = useState<PickedAsset | null>(null);
  const [salons, setSalons] = useState<ShowcaseSalon[]>([]);
  const [salonQuery, setSalonQuery] = useState("");
  const [salon, setSalon] = useState<ShowcaseSalon | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    void loadDiscoverSalons()
      .then(setSalons)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Salonlar okunamadı."));
  }, [session]);

  useEffect(() => {
    if (!salon) {
      setStaff([]);
      setServices([]);
      setStaffId(null);
      setServiceId(null);
      return;
    }
    void loadSalonTagOptions(salon.id)
      .then((next) => {
        setStaff(next.staff);
        setServices(next.services);
        setStaffId(null);
        setServiceId(null);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Etiketler okunamadı."));
  }, [salon]);

  const visibleSalons = useMemo(
    () => salons.filter((item) => matchesShowcaseQuery(salonQuery, [item.name, item.city, item.district])),
    [salonQuery, salons],
  );

  async function pickMedia(next: MediaKind) {
    setMediaKind(next);
    setError(null);
    try {
      if (next === "video") {
        const source = await askShowcaseVideoSource();
        if (!source) return;
        setAsset(await pickShowcaseVideo(source));
        return;
      }
      const source = await askShowcasePhotoSource();
      if (!source) return;
      setAsset(await pickShowcasePhoto(source));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Medya seçilemedi.";
      if (message !== "Seçim iptal edildi.") setError(message);
    }
  }

  async function publish() {
    if (!session) {
      Alert.alert("Giriş gerekli", "Paylaşmak için müşteri hesabınızla giriş yapın.", [
        { text: "Vazgeç", style: "cancel" },
        { text: "Giriş yap", onPress: () => router.push("/musteri/giris") },
      ]);
      return;
    }
    if (!asset) {
      setError("Önce fotoğraf veya kısa video seçin.");
      return;
    }
    if (!salon) {
      setError("Etiketlemek için bir salon seçin.");
      return;
    }
    const parsed = parseShowcaseCaption(caption, kind === "story" ? SALON_STORY_CAPTION_MAX : SALON_POST_CAPTION_MAX);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setPending(true);
    setError(null);
    setProgress("Yükleniyor");
    const uploaded: string[] = [];
    try {
      const identity = await loadCustomerShareIdentity();
      if (kind === "post" && mediaKind === "photo") {
        const path = await uploadCustomerShowcasePhoto(identity.userId, "posts", asset);
        uploaded.push(path);
        await publishPost({
          salonId: salon.id,
          mediaPath: path,
          caption: parsed.value,
          staffId,
          serviceId,
          authorRole: "customer",
          authorDisplayName: identity.displayName,
        });
      } else if (kind === "post") {
        const reel = await uploadCustomerShowcaseReel(identity.userId, asset, (ratio, label) => {
          setProgress(`${label} · %${Math.round(ratio * 100)}`);
        });
        uploaded.push(reel.mediaPath);
        if (reel.thumbnailPath) uploaded.push(reel.thumbnailPath);
        await publishReel({
          salonId: salon.id,
          mediaPath: reel.mediaPath,
          thumbnailPath: reel.thumbnailPath,
          durationSeconds: reel.durationSeconds,
          caption: parsed.value,
          staffId,
          serviceId,
          authorRole: "customer",
          authorDisplayName: identity.displayName,
        });
      } else if (mediaKind === "photo") {
        const path = await uploadCustomerShowcasePhoto(identity.userId, "stories", asset);
        uploaded.push(path);
        await publishStory({
          salonId: salon.id,
          mediaPath: path,
          caption: parsed.value,
          staffId,
          serviceId,
          authorRole: "customer",
          authorDisplayName: identity.displayName,
        });
      } else {
        const reel = await uploadShowcaseStoryVideo({ userId: identity.userId }, asset, (ratio, label) => {
          setProgress(`${label} · %${Math.round(ratio * 100)}`);
        });
        uploaded.push(reel.mediaPath);
        if (reel.thumbnailPath) uploaded.push(reel.thumbnailPath);
        await publishStory({
          salonId: salon.id,
          mediaPath: reel.mediaPath,
          caption: parsed.value,
          mediaType: "video",
          thumbnailPath: reel.thumbnailPath,
          durationSeconds: reel.durationSeconds,
          staffId,
          serviceId,
          authorRole: "customer",
          authorDisplayName: identity.displayName,
        });
      }
      router.replace("/musteri");
    } catch (caught) {
      await removeShowcaseMedia(uploaded);
      setError(caught instanceof Error ? caught.message : "Paylaşım yayınlanamadı.");
    } finally {
      setPending(false);
      setProgress(null);
    }
  }

  if (!session) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper, padding: 20, gap: 12 }} edges={["top"]}>
        <Text style={{ color: colors.ink, fontSize: 32, fontFamily: headingFont }}>Paylaş</Text>
        <Text style={{ color: colors.muted, lineHeight: 20 }}>Fotoğraf, kısa video veya hikaye paylaşmak için giriş yapın.</Text>
        <ActionButton label="Giriş yap" onPress={() => router.push("/musteri/giris")} />
        <ActionButton label="Vazgeç" tone="ghost" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 12 }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.metal, fontWeight: "700" }}>Geri</Text>
        </Pressable>
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Paylaş</Text>
        <Text style={{ color: colors.muted, lineHeight: 20 }}>
          Salonunuzu etiketleyin. İsterseniz berberi ve hizmeti de seçin; görenler aynı randevuyu alabilir.
        </Text>

        <Text style={{ color: colors.ink, fontWeight: "700" }}>Tür</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip label="Gönderi / Reel" active={kind === "post"} onPress={() => setKind("post")} />
          <Chip label="Hikaye (24 saat)" active={kind === "story"} onPress={() => setKind("story")} />
        </View>

        <Text style={{ color: colors.ink, fontWeight: "700" }}>Medya</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip label="Fotoğraf" active={mediaKind === "photo"} onPress={() => void pickMedia("photo")} />
          <Chip label="Kısa video" active={mediaKind === "video"} onPress={() => void pickMedia("video")} />
        </View>
        <Text style={{ color: colors.muted }}>Kısa video en fazla 60 saniye ve 35 MB.</Text>
        {asset ? (
          mediaKind === "photo" ? (
            <Image source={{ uri: asset.uri }} style={{ width: "100%", aspectRatio: 4 / 5, borderRadius: 16, backgroundColor: colors.line }} />
          ) : (
            <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 6 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>Video seçildi</Text>
              <Text style={{ color: colors.muted }}>{asset.fileName || "Kısa video"} · önizleme yayından sonra Keşfet’te görünür.</Text>
            </View>
          )
        ) : (
          <Text style={{ color: colors.muted }}>Henüz medya seçilmedi.</Text>
        )}

        <Text style={{ color: colors.ink, fontWeight: "700" }}>Salon seç</Text>
        <TextInput
          value={salonQuery}
          onChangeText={setSalonQuery}
          placeholder="Salon, şehir veya ilçe ara"
          placeholderTextColor={colors.muted}
          style={inputStyle(colors)}
        />
        {salon ? (
          <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.metal, padding: 12 }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name}</Text>
            <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
          </View>
        ) : null}
        {visibleSalons.slice(0, 8).map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setSalon(item)}
            style={{
              backgroundColor: colors.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: salon?.id === item.id ? colors.metal : colors.line,
              padding: 12,
            }}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{item.name}</Text>
            <Text style={{ color: colors.muted }}>{salonPlaceLine(item) || "Konum yok"}</Text>
          </Pressable>
        ))}

        {salon ? (
          <>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Berber / Personel etiketle</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Chip label="Yok" active={!staffId} onPress={() => setStaffId(null)} />
              {staff.map((person) => (
                <Chip key={person.id} label={person.name} active={staffId === person.id} onPress={() => setStaffId(person.id)} />
              ))}
            </View>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Hizmet etiketle</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Chip label="Yok" active={!serviceId} onPress={() => setServiceId(null)} />
              {services.map((item) => (
                <Chip key={item.id} label={item.name} active={serviceId === item.id} onPress={() => setServiceId(item.id)} />
              ))}
            </View>
          </>
        ) : null}

        <Text style={{ color: colors.ink, fontWeight: "700" }}>Açıklama</Text>
        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="İsteğe bağlı açıklama"
          placeholderTextColor={colors.muted}
          style={inputStyle(colors)}
        />
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {progress ? <Text style={{ color: colors.muted }}>{progress}</Text> : null}
        <ActionButton label={pending ? progress || "Paylaşılıyor…" : "Paylaş"} onPress={() => void publish()} disabled={pending} />
      </FormScroll>
    </SafeAreaView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: active ? colors.metal : colors.card,
        borderWidth: 1,
        borderColor: active ? colors.metal : colors.line,
      }}
    >
      <Text style={{ color: active ? colors.onMetal : colors.ink, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

function inputStyle(colors: { card: string; ink: string; line: string }) {
  return {
    backgroundColor: colors.card,
    color: colors.ink,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  };
}
