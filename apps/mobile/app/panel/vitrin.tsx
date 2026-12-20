import {
  SALON_POST_CAPTION_MAX,
  SALON_STORY_CAPTION_MAX,
  parseShowcaseCaption,
  resolveShowcaseMedia,
  type SalonPost,
  type SalonStory,
  type Service,
  type Staff,
} from "@berber/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, Image, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadAccess, loadSalonGraph } from "@/src/data";
import { askShowcasePhotoSource, pickShowcasePhoto, removeShowcasePhoto, uploadShowcasePhoto } from "@/src/media";
import { deletePost, deleteStory, loadOwnerPosts, loadOwnerStories, publishPost, publishStory } from "@/src/showcase";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";

export default function ShowcaseScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [salonId, setSalonId] = useState<string | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [posts, setPosts] = useState<SalonPost[]>([]);
  const [stories, setStories] = useState<SalonStory[]>([]);
  const [caption, setCaption] = useState("");
  const [storyCaption, setStoryCaption] = useState("");
  const [staffId, setStaffId] = useState<string | null>(null);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setRole(access.role);
      if (access.role !== "owner") {
        setError(null);
        return;
      }
      const graph = await loadSalonGraph();
      setSalonId(graph.salon.id);
      setStaff(graph.staff.filter((person) => person.active));
      setServices(graph.services.filter((item) => item.active));
      const [nextPosts, nextStories] = await Promise.all([loadOwnerPosts(graph.salon.id), loadOwnerStories(graph.salon.id)]);
      setPosts(nextPosts);
      setStories(nextStories);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Vitrin okunamadı.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function createPost() {
    if (!salonId) return;
    const parsed = parseShowcaseCaption(caption, SALON_POST_CAPTION_MAX);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const source = await askShowcasePhotoSource();
    if (!source) return;
    setPending(true);
    setError(null);
    try {
      const asset = await pickShowcasePhoto(source);
      const path = await uploadShowcasePhoto(salonId, "posts", asset);
      try {
        await publishPost({ salonId, mediaPath: path, caption: parsed.value, staffId, serviceId });
      } catch (caught) {
        await removeShowcasePhoto(path);
        throw caught;
      }
      setCaption("");
      setStaffId(null);
      setServiceId(null);
      await load();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Gönderi yayınlanamadı.";
      if (message !== "Seçim iptal edildi.") setError(message);
    } finally {
      setPending(false);
    }
  }

  async function createStory() {
    if (!salonId) return;
    const parsed = parseShowcaseCaption(storyCaption, SALON_STORY_CAPTION_MAX);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const source = await askShowcasePhotoSource();
    if (!source) return;
    setPending(true);
    setError(null);
    try {
      const asset = await pickShowcasePhoto(source);
      const path = await uploadShowcasePhoto(salonId, "stories", asset);
      try {
        await publishStory({ salonId, mediaPath: path, caption: parsed.value });
      } catch (caught) {
        await removeShowcasePhoto(path);
        throw caught;
      }
      setStoryCaption("");
      await load();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Hikaye yayınlanamadı.";
      if (message !== "Seçim iptal edildi.") setError(message);
    } finally {
      setPending(false);
    }
  }

  function confirmDelete(kind: "post" | "story", id: string, path: string) {
    Alert.alert(kind === "post" ? "Gönderiyi sil" : "Hikayeyi sil", "Bu görsel vitrinden kalkar.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              if (kind === "post") await deletePost({ id, media_url: path });
              else await deleteStory({ id, media_url: path });
              await removeShowcasePhoto(path);
              await load();
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Silinemedi.");
            }
          })();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FormScroll contentContainerStyle={styles.body}>
        <ScreenTitle kicker="SALON" title="Vitrin" />
        {role === "staff" ? <Text style={styles.muted}>Vitrini yalnızca salon sahibi yönetir.</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {role === "owner" ? (
          <>
            <Text style={styles.label}>Yeni gönderi</Text>
            <TextInput
              style={styles.input}
              value={caption}
              onChangeText={setCaption}
              placeholder="İsteğe bağlı açıklama"
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.muted}>Çalışan etiketle</Text>
            <View style={styles.chips}>
              <Chip label="Yok" active={!staffId} onPress={() => setStaffId(null)} />
              {staff.map((person) => (
                <Chip key={person.id} label={person.name} active={staffId === person.id} onPress={() => setStaffId(person.id)} />
              ))}
            </View>
            <Text style={styles.muted}>Hizmet etiketle</Text>
            <View style={styles.chips}>
              <Chip label="Yok" active={!serviceId} onPress={() => setServiceId(null)} />
              {services.map((item) => (
                <Chip key={item.id} label={item.name} active={serviceId === item.id} onPress={() => setServiceId(item.id)} />
              ))}
            </View>
            <ActionButton label={pending ? "Yükleniyor…" : "Gönderi paylaş"} onPress={() => void createPost()} disabled={pending} />

            <Text style={styles.label}>Yeni hikaye</Text>
            <Text style={styles.muted}>Hikaye 24 saat görünür.</Text>
            <TextInput
              style={styles.input}
              value={storyCaption}
              onChangeText={setStoryCaption}
              placeholder="İsteğe bağlı kısa yazı"
              placeholderTextColor={colors.muted}
            />
            <ActionButton label={pending ? "Yükleniyor…" : "Hikaye paylaş"} onPress={() => void createStory()} disabled={pending} />

            <Text style={styles.label}>Aktif hikayeler</Text>
            {stories.length === 0 ? <Text style={styles.muted}>Şu anda açık hikaye yok.</Text> : null}
            {stories.map((story) => (
              <MediaRow
                key={story.id}
                path={story.media_url}
                caption={story.caption}
                onDelete={() => confirmDelete("story", story.id, story.media_url)}
              />
            ))}

            <Text style={styles.label}>Gönderiler</Text>
            {posts.length === 0 ? <Text style={styles.muted}>Henüz gönderi yok.</Text> : null}
            {posts.map((post) => (
              <MediaRow
                key={post.id}
                path={post.media_url}
                caption={post.caption}
                onDelete={() => confirmDelete("post", post.id, post.media_url)}
              />
            ))}
          </>
        ) : null}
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
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: active ? colors.metal : colors.card,
        borderWidth: 1,
        borderColor: active ? colors.metal : colors.line,
      }}
    >
      <Text style={{ color: active ? colors.onMetal : colors.ink, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

function MediaRow({ path, caption, onDelete }: { path: string; caption: string | null; onDelete: () => void }) {
  const colors = useColors();
  const uri = resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, path);
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" }}>
      {uri ? <Image source={{ uri }} style={{ width: "100%", aspectRatio: 1 }} /> : null}
      {caption ? <Text style={{ color: colors.ink, padding: 10 }}>{caption}</Text> : null}
      <View style={{ padding: 10 }}>
        <ActionButton tone="danger" label="Sil" onPress={onDelete} />
      </View>
    </View>
  );
}

function createStyles(colors: Palette) {
  return {
    safe: { flex: 1, backgroundColor: colors.paper },
    body: { padding: 20, gap: 10 },
    label: { color: colors.ink, fontWeight: "700" as const, marginTop: 8 },
    muted: { color: colors.muted, lineHeight: 20 },
    error: { color: colors.bad },
    input: {
      backgroundColor: colors.card,
      color: colors.ink,
      borderColor: colors.line,
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    chips: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8 },
  };
}
