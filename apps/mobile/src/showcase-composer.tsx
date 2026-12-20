import {
  SALON_POST_CAPTION_MAX,
  SALON_STORY_CAPTION_MAX,
  matchesShowcaseQuery,
  parseShowcaseCaption,
  salonPlaceLine,
  type Service,
  type Staff,
} from "@berber/shared";
import { useEffect, useMemo, useState } from "react";
import { Image, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  pickShowcasePhoto,
  pickShowcaseVideo,
  removeShowcaseMedia,
  uploadCustomerShowcasePhoto,
  uploadCustomerShowcaseReel,
  uploadShowcasePhoto,
  uploadShowcaseReel,
} from "./media";
import {
  loadCustomerShareIdentity,
  loadDiscoverSalons,
  loadSalonTagOptions,
  publishPost,
  publishReel,
  publishStory,
  type ShowcaseSalon,
} from "./showcase";
import { useColors } from "./theme-context";
import { ActionButton, FormScroll } from "./ui";

type ComposerFormat = "post" | "reel" | "story";
type PickedAsset = Awaited<ReturnType<typeof pickShowcasePhoto>>;

export function ShowcaseComposer({
  visible,
  mode,
  salonId,
  staff,
  services,
  onClose,
  onPublished,
}: {
  visible: boolean;
  mode: "salon" | "customer";
  salonId?: string | null;
  staff?: Staff[];
  services?: Service[];
  onClose: () => void;
  onPublished: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [format, setFormat] = useState<ComposerFormat>("post");
  const [asset, setAsset] = useState<PickedAsset | null>(null);
  const [caption, setCaption] = useState("");
  const [staffId, setStaffId] = useState<string | null>(null);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [salons, setSalons] = useState<ShowcaseSalon[]>([]);
  const [salonQuery, setSalonQuery] = useState("");
  const [salon, setSalon] = useState<ShowcaseSalon | null>(null);
  const [tagStaff, setTagStaff] = useState<Staff[]>(staff ?? []);
  const [tagServices, setTagServices] = useState<Service[]>(services ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setFormat("post");
    setAsset(null);
    setCaption("");
    setStaffId(null);
    setServiceId(null);
    setTagsOpen(false);
    setSalonQuery("");
    setError(null);
    setProgress(null);
    if (mode === "salon") {
      setTagStaff(staff ?? []);
      setTagServices(services ?? []);
      return;
    }
    void loadDiscoverSalons()
      .then(setSalons)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Salonlar okunamadı."));
  }, [mode, services, staff, visible]);

  useEffect(() => {
    if (mode !== "customer") return;
    if (!salon) {
      setTagStaff([]);
      setTagServices([]);
      setStaffId(null);
      setServiceId(null);
      return;
    }
    void loadSalonTagOptions(salon.id)
      .then((next) => {
        setTagStaff(next.staff);
        setTagServices(next.services);
        setStaffId(null);
        setServiceId(null);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Etiketler okunamadı."));
  }, [mode, salon]);

  const visibleSalons = useMemo(
    () => salons.filter((item) => matchesShowcaseQuery(salonQuery, [item.name, item.city, item.district])),
    [salonQuery, salons],
  );

  async function pickMedia(source: "camera" | "gallery") {
    setError(null);
    try {
      if (format === "reel") {
        setAsset(await pickShowcaseVideo(source));
        return;
      }
      setAsset(await pickShowcasePhoto(source));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Medya seçilemedi.";
      if (message !== "Seçim iptal edildi.") setError(message);
    }
  }

  async function publish() {
    if (!asset) {
      setError(format === "reel" ? "Önce kısa video seçin." : "Önce fotoğraf seçin.");
      return;
    }
    const targetSalonId = mode === "salon" ? salonId : salon?.id;
    if (!targetSalonId) {
      setError(mode === "customer" ? "Etiketlemek için bir salon seçin." : "Salon bulunamadı.");
      return;
    }
    const parsed = parseShowcaseCaption(caption, format === "story" ? SALON_STORY_CAPTION_MAX : SALON_POST_CAPTION_MAX);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setPending(true);
    setError(null);
    setProgress("Yükleniyor");
    const uploaded: string[] = [];
    try {
      if (mode === "customer") {
        const identity = await loadCustomerShareIdentity();
        if (format === "post") {
          const path = await uploadCustomerShowcasePhoto(identity.userId, "posts", asset);
          uploaded.push(path);
          await publishPost({
            salonId: targetSalonId,
            mediaPath: path,
            caption: parsed.value,
            staffId,
            serviceId,
            authorRole: "customer",
            authorDisplayName: identity.displayName,
          });
        } else if (format === "reel") {
          const reel = await uploadCustomerShowcaseReel(identity.userId, asset, (ratio, label) => {
            setProgress(`${label} · %${Math.round(ratio * 100)}`);
          });
          uploaded.push(reel.mediaPath);
          if (reel.thumbnailPath) uploaded.push(reel.thumbnailPath);
          await publishReel({
            salonId: targetSalonId,
            mediaPath: reel.mediaPath,
            thumbnailPath: reel.thumbnailPath,
            durationSeconds: reel.durationSeconds,
            caption: parsed.value,
            staffId,
            serviceId,
            authorRole: "customer",
            authorDisplayName: identity.displayName,
          });
        } else {
          const path = await uploadCustomerShowcasePhoto(identity.userId, "stories", asset);
          uploaded.push(path);
          await publishStory({
            salonId: targetSalonId,
            mediaPath: path,
            caption: parsed.value,
            staffId,
            serviceId,
            authorRole: "customer",
            authorDisplayName: identity.displayName,
          });
        }
      } else if (format === "post") {
        const path = await uploadShowcasePhoto(targetSalonId, "posts", asset);
        uploaded.push(path);
        await publishPost({ salonId: targetSalonId, mediaPath: path, caption: parsed.value, staffId, serviceId });
      } else if (format === "reel") {
        const reel = await uploadShowcaseReel(targetSalonId, asset, (ratio, label) => {
          setProgress(`${label} · %${Math.round(ratio * 100)}`);
        });
        uploaded.push(reel.mediaPath);
        if (reel.thumbnailPath) uploaded.push(reel.thumbnailPath);
        await publishReel({
          salonId: targetSalonId,
          mediaPath: reel.mediaPath,
          thumbnailPath: reel.thumbnailPath,
          durationSeconds: reel.durationSeconds,
          caption: parsed.value,
          staffId,
          serviceId,
        });
      } else {
        const path = await uploadShowcasePhoto(targetSalonId, "stories", asset);
        uploaded.push(path);
        await publishStory({ salonId: targetSalonId, mediaPath: path, caption: parsed.value, staffId, serviceId });
      }
      onPublished();
      onClose();
    } catch (caught) {
      await removeShowcaseMedia(uploaded);
      setError(caught instanceof Error ? caught.message : "Paylaşım yayınlanamadı.");
    } finally {
      setPending(false);
      setProgress(null);
    }
  }

  const selectedStaff = tagStaff.find((person) => person.id === staffId)?.name;
  const selectedService = tagServices.find((item) => item.id === serviceId)?.name;
  const tagSummary = [selectedStaff, selectedService].filter(Boolean).join(" · ");

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top }}>
        <FormScroll contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: Math.max(insets.bottom, 24) }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.ink, fontSize: 28, fontWeight: "700" }}>Paylaş</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: colors.metal, fontWeight: "700" }}>Kapat</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 }}>
            {(
              [
                { id: "post", label: "Gönderi" },
                { id: "reel", label: "Reel" },
                { id: "story", label: "Hikaye (24 saat)" },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  setFormat(item.id);
                  setAsset(null);
                }}
                style={{
                  flex: 1,
                  borderRadius: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 6,
                  backgroundColor: format === item.id ? colors.metal : "transparent",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: format === item.id ? colors.onMetal : colors.ink, fontWeight: "700", fontSize: 12, textAlign: "center" }}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          {format === "reel" ? <Text style={{ color: colors.muted }}>En fazla 60 saniye ve 35 MB.</Text> : null}
          {format === "story" ? <Text style={{ color: colors.muted }}>Hikaye 24 saat görünür.</Text> : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <ActionButton label="Kamera ile çek" onPress={() => void pickMedia("camera")} />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton label="Galeriden seç" tone="ghost" onPress={() => void pickMedia("gallery")} />
            </View>
          </View>
          {asset ? (
            format === "reel" ? (
              <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 }}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>Video seçildi</Text>
                <Text style={{ color: colors.muted }}>{asset.fileName || "Kısa video"}</Text>
              </View>
            ) : (
              <Image source={{ uri: asset.uri }} style={{ width: "100%", aspectRatio: 4 / 5, borderRadius: 16, backgroundColor: colors.line }} />
            )
          ) : null}

          {mode === "customer" ? (
            <>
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
            </>
          ) : null}

          {(mode === "salon" || salon) && (tagStaff.length > 0 || tagServices.length > 0) ? (
            <View style={{ gap: 8 }}>
              <Pressable
                onPress={() => setTagsOpen((value) => !value)}
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>
                  {tagSummary || "Berber / hizmet ekle (isteğe bağlı)"}
                </Text>
                <Text style={{ color: colors.muted, fontWeight: "700" }}>{tagsOpen ? "Gizle" : "Ekle"}</Text>
              </Pressable>
              {tagsOpen ? (
                <View style={{ gap: 10 }}>
                  {tagStaff.length > 0 ? (
                    <>
                      <Text style={{ color: colors.muted }}>Berber</Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        <Chip label="Yok" active={!staffId} onPress={() => setStaffId(null)} />
                        {tagStaff.map((person) => (
                          <Chip key={person.id} label={person.name} active={staffId === person.id} onPress={() => setStaffId(person.id)} />
                        ))}
                      </View>
                    </>
                  ) : null}
                  {tagServices.length > 0 ? (
                    <>
                      <Text style={{ color: colors.muted }}>Hizmet</Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        <Chip label="Yok" active={!serviceId} onPress={() => setServiceId(null)} />
                        {tagServices.map((item) => (
                          <Chip key={item.id} label={item.name} active={serviceId === item.id} onPress={() => setServiceId(item.id)} />
                        ))}
                      </View>
                    </>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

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
      </View>
    </Modal>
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
