import {
  CONTENT_REPORT_REASONS,
  formatReelDuration,
  formatRelativeTimeTr,
  resolveSalonImage,
  resolveShowcaseMedia,
  salonPlaceLine,
  type ContentReportReason,
  type ContentReportTarget,
} from "@berber/shared";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "./auth";
import { removeShowcaseMedia } from "./media";
import {
  blockSalon,
  bookingHref,
  deletePost,
  deleteStory,
  reportContent,
  togglePostLike,
  type FeedPost,
  type ShowcaseSalon,
  type StoryGroup,
  type StoryItem,
} from "./showcase";
import { useColors } from "./theme-context";
import { ActionButton } from "./ui";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;

export function SalonAvatar({
  salon,
  size = 44,
  ring = false,
}: {
  salon: Pick<ShowcaseSalon, "name" | "logo_path" | "updated_at">;
  size?: number;
  ring?: boolean;
}) {
  const colors = useColors();
  const uri = resolveSalonImage(supabaseUrl, salon.logo_path, salon.updated_at);
  return (
    <View
      style={{
        width: size + (ring ? 6 : 0),
        height: size + (ring ? 6 : 0),
        borderRadius: 999,
        borderWidth: ring ? 2 : 0,
        borderColor: colors.metal,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.line }} />
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.line,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name.slice(0, 1).toLocaleUpperCase("tr")}</Text>
        </View>
      )}
    </View>
  );
}

export function StoryStrip({
  groups,
  onOpen,
}: {
  groups: StoryGroup[];
  onOpen: (group: StoryGroup) => void;
}) {
  const colors = useColors();
  if (groups.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14, paddingVertical: 8 }}>
      {groups.map((group) => (
        <Pressable key={group.salon.id} onPress={() => onOpen(group)} style={{ width: 72, alignItems: "center", gap: 6 }}>
          <SalonAvatar salon={group.salon} size={58} ring />
          <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 11, fontWeight: "600", width: 72, textAlign: "center" }}>
            {group.salon.name}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function FeedPostCard({
  post,
  onChanged,
  onBlocked,
  reelSalonScope = false,
  onDeleted,
}: {
  post: FeedPost;
  onChanged?: (next: FeedPost) => void;
  onBlocked?: (salonId: string) => void;
  reelSalonScope?: boolean;
  onDeleted?: (postId: string) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const video = post.media_type === "video";
  const uri = resolveShowcaseMedia(supabaseUrl, video ? post.thumbnail_url || post.media_url : post.media_url);
  const poster = video ? resolveShowcaseMedia(supabaseUrl, post.thumbnail_url) : uri;
  const place = salonPlaceLine(post.salon);
  const duration = formatReelDuration(post.duration_seconds);
  const customerShare = post.author_role === "customer";
  const displayName = customerShare ? post.author_display_name || "Müşteri" : post.salon.name;
  const mine = Boolean(session?.user.id && session.user.id === post.author_user_id);

  async function like() {
    try {
      await togglePostLike(post.id, post.liked);
      onChanged?.({
        ...post,
        liked: !post.liked,
        likes_count: Math.max(0, post.likes_count + (post.liked ? -1 : 1)),
      });
    } catch (caught) {
      Alert.alert("Beğeni", caught instanceof Error ? caught.message : "Beğeni kaydedilemedi.");
    }
  }

  return (
    <View style={{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, gap: 10 }}>
        <Pressable onPress={() => router.push(`/musteri/salon/${post.salon.slug}`)}>
          <SalonAvatar salon={post.salon} size={40} />
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => router.push(`/musteri/salon/${post.salon.slug}`)}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{displayName}</Text>
            {customerShare ? <AuthorPill /> : null}
          </View>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {customerShare
              ? [post.salon.name, post.staffName, place].filter(Boolean).join(" · ")
              : place || post.salon.name}
          </Text>
        </Pressable>
        <Pressable onPress={() => setMenu(true)} hitSlop={10}>
          <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>···</Text>
        </Pressable>
      </View>
      {video ? (
        <Pressable
          onPress={() =>
            router.push(reelSalonScope ? `/musteri/reel?id=${post.id}&salon=${post.salon.slug}` : `/musteri/reel?id=${post.id}`)
          }
        >
          <ReelPoster uri={poster} duration={duration} />
        </Pressable>
      ) : uri ? (
        <Image source={{ uri }} style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.line }} resizeMode="cover" />
      ) : (
        <View style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.line }} />
      )}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingTop: 12, gap: 10 }}>
        <Pressable onPress={() => void like()} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 22, color: post.liked ? colors.bad : colors.ink }}>{post.liked ? "♥" : "♡"}</Text>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{post.likes_count}</Text>
        </Pressable>
        <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {post.staffName ? <Chip label={post.staffName} /> : null}
          {post.serviceName ? <Chip label={post.serviceName} /> : null}
        </View>
        <Pressable
          onPress={() => router.push(bookingHref({ slug: post.salon.slug, serviceId: post.service_id, staffId: post.staff_id }))}
          style={{ backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
        >
          <Text style={{ color: colors.onMetal, fontWeight: "700" }}>Randevu al</Text>
        </Pressable>
      </View>
      {post.caption ? (
        <Text style={{ color: colors.ink, paddingHorizontal: 14, paddingTop: 8, lineHeight: 20 }}>
          <Text style={{ fontWeight: "700" }}>{displayName} </Text>
          {post.caption}
        </Text>
      ) : null}
      <Text style={{ color: colors.muted, paddingHorizontal: 14, paddingTop: 6, fontSize: 12 }}>{formatRelativeTimeTr(post.created_at)}</Text>
      <SafetyMenu
        visible={menu}
        onClose={() => setMenu(false)}
        onReport={() => {
          setMenu(false);
          setReport(true);
        }}
        onBlock={() => {
          setMenu(false);
          confirmBlock(post.salon, onBlocked);
        }}
        onDelete={
          mine
            ? () => {
                setMenu(false);
                confirmDeleteOwn(video ? "reel" : "post", async () => {
                  await removeShowcaseMedia([post.media_url, post.thumbnail_url]);
                  await deletePost(post);
                  onDeleted?.(post.id);
                });
              }
            : undefined
        }
      />
      <ReportModal
        visible={report}
        targetType="post"
        targetId={post.id}
        salonId={post.salon_id}
        onClose={() => setReport(false)}
      />
    </View>
  );
}

export function ReelPoster({ uri, duration }: { uri: string | null; duration?: string }) {
  const colors = useColors();
  return (
    <View style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: "#1C1916" }}>
      {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : null}
      <View
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          backgroundColor: colors.metal,
          borderRadius: 999,
          paddingHorizontal: 10,
          paddingVertical: 4,
        }}
      >
        <Text style={{ color: colors.onMetal, fontWeight: "700", fontSize: 12 }}>Reel</Text>
      </View>
      {duration ? (
        <View
          style={{
            position: "absolute",
            right: 12,
            bottom: 12,
            backgroundColor: "rgba(28,25,22,0.72)",
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>{duration}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Chip({ label }: { label: string }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 8, paddingVertical: 4 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function AuthorPill({ light = false }: { light?: boolean }) {
  const colors = useColors();
  return (
    <View
      style={{
        borderRadius: 999,
        borderWidth: 1,
        borderColor: light ? "rgba(255,255,255,0.45)" : colors.line,
        backgroundColor: light ? "rgba(28,25,22,0.35)" : colors.paper,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      <Text style={{ color: light ? "#FFFFFF" : colors.muted, fontSize: 11, fontWeight: "700" }}>Müşteri paylaşımı</Text>
    </View>
  );
}

export function confirmDeleteOwn(kind: "post" | "reel" | "story", onConfirm: () => Promise<void>) {
  const title = kind === "story" ? "Hikayeyi sil" : kind === "reel" ? "Reeli sil" : "Gönderiyi sil";
  Alert.alert(title, "Bu paylaşım Keşfet’ten kalkar.", [
    { text: "Vazgeç", style: "cancel" },
    {
      text: "Sil",
      style: "destructive",
      onPress: () => {
        void onConfirm().catch((caught) => Alert.alert("Silinemedi", caught instanceof Error ? caught.message : "Paylaşım silinemedi."));
      },
    },
  ]);
}

export function SafetyMenu({
  visible,
  onClose,
  onReport,
  onBlock,
  onDelete,
}: {
  visible: boolean;
  onClose: () => void;
  onReport: () => void;
  onBlock: () => void;
  onDelete?: () => void;
}) {
  const colors = useColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(28,25,22,0.35)", justifyContent: "flex-end" }} onPress={onClose}>
        <View style={{ backgroundColor: colors.card, padding: 16, gap: 8, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
          <ActionButton label="İçeriği bildir" tone="ghost" onPress={onReport} />
          <ActionButton label="Salonu engelle" tone="danger" onPress={onBlock} />
          {onDelete ? <ActionButton label="Paylaşımı sil" tone="danger" onPress={onDelete} /> : null}
          <ActionButton label="Vazgeç" tone="ghost" onPress={onClose} />
        </View>
      </Pressable>
    </Modal>
  );
}

export function ReportModal({
  visible,
  targetType,
  targetId,
  salonId,
  onClose,
}: {
  visible: boolean;
  targetType: ContentReportTarget;
  targetId: string;
  salonId: string;
  onClose: () => void;
}) {
  const colors = useColors();
  const [reason, setReason] = useState<ContentReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    if (!reason) {
      Alert.alert("Bildirim", "Bir neden seçin.");
      return;
    }
    setPending(true);
    try {
      await reportContent({ targetType, targetId, salonId, reason, details });
      Alert.alert("Bildirim alındı", "İnceleme kuyruğuna düştü.");
      setReason(null);
      setDetails("");
      onClose();
    } catch (caught) {
      Alert.alert("Bildirim", caught instanceof Error ? caught.message : "Bildirim gönderilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(28,25,22,0.35)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: colors.paper, padding: 20, gap: 10, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
          <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>İçeriği bildir</Text>
          {CONTENT_REPORT_REASONS.map((item) => (
            <Pressable
              key={item}
              onPress={() => setReason(item)}
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: reason === item ? colors.metal : colors.line,
                backgroundColor: colors.card,
                padding: 12,
              }}
            >
              <Text style={{ color: colors.ink, fontWeight: reason === item ? "700" : "500" }}>{item}</Text>
            </Pressable>
          ))}
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="İsterseniz kısa not"
            placeholderTextColor={colors.muted}
            style={{
              backgroundColor: colors.card,
              borderColor: colors.line,
              borderWidth: 1,
              borderRadius: 14,
              padding: 12,
              color: colors.ink,
            }}
          />
          <ActionButton label={pending ? "Gönderiliyor…" : "Bildir"} onPress={() => void submit()} disabled={pending} />
          <ActionButton label="Vazgeç" tone="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

export function confirmBlock(salon: Pick<ShowcaseSalon, "id" | "name">, onBlocked?: (salonId: string) => void) {
  Alert.alert("Salonu engelle", `${salon.name} paylaşımları ve hikayeleri gizlenecek.`, [
    { text: "Vazgeç", style: "cancel" },
    {
      text: "Engelle",
      style: "destructive",
      onPress: () => {
        void blockSalon(salon.id)
          .then(() => onBlocked?.(salon.id))
          .catch((caught) => Alert.alert("Engel", caught instanceof Error ? caught.message : "Salon engellenemedi."));
      },
    },
  ]);
}

export function StoryViewer({
  group,
  onClose,
  onBlocked,
  onDeleted,
}: {
  group: StoryGroup | null;
  onClose: () => void;
  onBlocked?: (salonId: string) => void;
  onDeleted?: (storyId: string) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [index, setIndex] = useState(0);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const stories = group?.stories ?? [];
  const story: StoryItem | undefined = stories[index];
  const width = Dimensions.get("window").width;
  const customerShare = story?.author_role === "customer";
  const displayName = customerShare ? story?.author_display_name || "Müşteri" : group?.salon.name;
  const mine = Boolean(session?.user.id && story && session.user.id === story.author_user_id);

  useEffect(() => {
    setIndex(0);
  }, [group?.salon.id]);

  const uri = useMemo(() => resolveShowcaseMedia(supabaseUrl, story?.media_url), [story?.media_url]);
  const poster = useMemo(() => resolveShowcaseMedia(supabaseUrl, story?.thumbnail_url), [story?.thumbnail_url]);

  if (!group || !story) return null;

  function go(delta: number) {
    const next = index + delta;
    if (next < 0 || next >= stories.length) {
      onClose();
      return;
    }
    setIndex(next);
  }

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#1C1916" }}>
        {story.media_type === "video" && uri ? (
          <StoryVideo uri={uri} poster={poster} />
        ) : uri ? (
          <Image source={{ uri }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" />
        ) : null}
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 10, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {stories.map((item, itemIndex) => (
              <View
                key={item.id}
                style={{
                  flex: 1,
                  height: 3,
                  borderRadius: 99,
                  backgroundColor: itemIndex <= index ? colors.metal : "rgba(255,255,255,0.35)",
                }}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <SalonAvatar salon={group.salon} size={32} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>{displayName}</Text>
                {customerShare ? <AuthorPill light /> : null}
              </View>
              <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 12 }}>
                {[group.salon.name, story.staffName, story.serviceName].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Pressable onPress={() => setMenu(true)} hitSlop={10}>
              <Text style={{ color: "#FFFFFF", fontSize: 22 }}>···</Text>
            </Pressable>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: "#FFFFFF", fontSize: 22 }}>✕</Text>
            </Pressable>
          </View>
        </View>
        <View style={{ flex: 1, flexDirection: "row" }}>
          <Pressable style={{ width: width * 0.35 }} onPress={() => go(-1)} />
          <Pressable style={{ flex: 1 }} onPress={() => go(1)} />
        </View>
        <View style={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16), gap: 10, backgroundColor: "rgba(28,25,22,0.45)" }}>
          {story.caption ? <Text style={{ color: "#FFFFFF", lineHeight: 20 }}>{story.caption}</Text> : null}
          <ActionButton
            label="Randevu al"
            onPress={() => {
              onClose();
              router.push(bookingHref({ slug: group.salon.slug, serviceId: story.service_id, staffId: story.staff_id }));
            }}
          />
        </View>
        <SafetyMenu
          visible={menu}
          onClose={() => setMenu(false)}
          onReport={() => {
            setMenu(false);
            setReport(true);
          }}
          onBlock={() => {
            setMenu(false);
            confirmBlock(group.salon, (salonId) => {
              onBlocked?.(salonId);
              onClose();
            });
          }}
          onDelete={
            mine
              ? () => {
                  setMenu(false);
                  confirmDeleteOwn("story", async () => {
                    await removeShowcaseMedia([story.media_url, story.thumbnail_url]);
                    await deleteStory(story);
                    onDeleted?.(story.id);
                    onClose();
                  });
                }
              : undefined
          }
        />
        <ReportModal
          visible={report}
          targetType="story"
          targetId={story.id}
          salonId={group.salon.id}
          onClose={() => setReport(false)}
        />
      </View>
    </Modal>
  );
}

function StoryVideo({ uri, poster }: { uri: string; poster: string | null }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.play();
  });
  return (
    <View style={{ position: "absolute", width: "100%", height: "100%" }}>
      {poster ? <Image source={{ uri: poster }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" /> : null}
      <VideoView player={player} style={{ width: "100%", height: "100%" }} contentFit="cover" nativeControls={false} />
    </View>
  );
}
