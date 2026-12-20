import { Ionicons } from "@expo/vector-icons";
import {
  CONTENT_REPORT_REASONS,
  formatRelativeTimeTr,
  parsePostComment,
  formatFollowerCountTr,
  resolveSalonImage,
  resolveShowcaseMedia,
  type ContentReportReason,
  type ContentReportTarget,
} from "@berber/shared";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "./auth";
import { removeShowcaseMedia } from "./media";
import { followSalon, resolveAvatarUri, togglePostSave, unfollowSalon } from "./social";
import {
  addPostComment,
  blockSalon,
  bookingHref,
  deletePost,
  deletePostComment,
  deleteStory,
  listPostLikers,
  loadPostComments,
  reportContent,
  togglePostLike,
  type FeedPost,
  type PostComment,
  type PostLiker,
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
        borderColor: "#D4A017",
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
  own,
}: {
  groups: StoryGroup[];
  onOpen: (group: StoryGroup) => void;
  own?: {
    name: string;
    salon?: Pick<ShowcaseSalon, "name" | "logo_path" | "updated_at"> | null;
    initial: string;
    avatarUri?: string | null;
    hasStory: boolean;
    onPress: () => void;
  };
}) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 14, paddingVertical: 10 }}>
      {own ? (
        <Pressable onPress={own.onPress} style={{ width: 72, alignItems: "center", gap: 6 }} accessibilityRole="button" accessibilityLabel="Hikayen">
          <View>
            {own.salon ? (
              <SalonAvatar salon={own.salon} size={62} ring={own.hasStory} />
            ) : (
              <InitialAvatar initial={own.initial} size={62} ring={own.hasStory} uri={own.avatarUri} />
            )}
            <View
              style={{
                position: "absolute",
                right: own.hasStory ? 0 : -1,
                bottom: own.hasStory ? 0 : -1,
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: "#111111",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 2,
                borderColor: "#FFFFFF",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700", lineHeight: 16 }}>+</Text>
            </View>
          </View>
          <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 12, fontWeight: "600", width: 72, textAlign: "center" }}>
            Hikayen
          </Text>
        </Pressable>
      ) : null}
      {groups.map((group) => (
        <Pressable key={group.salon.id} onPress={() => onOpen(group)} style={{ width: 72, alignItems: "center", gap: 6 }}>
          {group.stories[0]?.author_role === "customer" ? (
            <InitialAvatar
              initial={group.stories[0]?.author_display_name || "M"}
              size={62}
              ring
              uri={group.stories[0]?.authorAvatarUrl}
            />
          ) : (
            <SalonAvatar salon={group.salon} size={62} ring />
          )}
          <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 12, fontWeight: "600", width: 72, textAlign: "center" }}>
            {group.stories[0]?.author_role === "customer" ? group.stories[0]?.author_display_name || group.salon.name : group.salon.name}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function InitialAvatar({
  initial,
  size = 44,
  ring = false,
  uri,
}: {
  initial: string;
  size?: number;
  ring?: boolean;
  uri?: string | null;
}) {
  const colors = useColors();
  const photo = resolveAvatarUri(uri);
  return (
    <View
      style={{
        width: size + (ring ? 6 : 0),
        height: size + (ring ? 6 : 0),
        borderRadius: 999,
        borderWidth: ring ? 2 : 0,
        borderColor: "#D4A017",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.line }} />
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
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{initial.slice(0, 1).toLocaleUpperCase("tr")}</Text>
        </View>
      )}
    </View>
  );
}

export function FollowButton({
  salonId,
  following,
  onChange,
  light = false,
}: {
  salonId: string;
  following: boolean;
  onChange?: (next: boolean) => void;
  light?: boolean;
}) {
  const [pending, setPending] = useState(false);
  async function toggle() {
    if (pending) return;
    setPending(true);
    try {
      if (following) await unfollowSalon(salonId);
      else await followSalon(salonId);
      onChange?.(!following);
    } catch (caught) {
      Alert.alert("Takip", caught instanceof Error ? caught.message : "Takip kaydedilemedi.");
    } finally {
      setPending(false);
    }
  }
  return (
    <Pressable
      onPress={() => void toggle()}
      disabled={pending}
      accessibilityRole="button"
      accessibilityLabel={following ? "Takiptesin" : "Takip et"}
      style={{
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 7,
        backgroundColor: following ? (light ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.06)") : light ? "#FFFFFF" : "#111111",
        borderWidth: following ? 1 : 0,
        borderColor: light ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.08)",
        opacity: pending ? 0.6 : 1,
      }}
    >
      <Text style={{ color: following ? (light ? "#FFFFFF" : "#111111") : light ? "#111111" : "#FFFFFF", fontWeight: "700", fontSize: 12 }}>
        {following ? "Takiptesin" : "Takip et"}
      </Text>
    </Pressable>
  );
}

export function FollowerCount({ count, muted = false }: { count?: number | null; muted?: boolean }) {
  const colors = useColors();
  return <Text style={{ color: muted ? colors.muted : colors.ink, fontWeight: "600" }}>{formatFollowerCountTr(count ?? 0)}</Text>;
}

export type ShowcaseAudience = "customer" | "salon";

export function FeedPostCard({
  post,
  onChanged,
  onBlocked,
  reelSalonScope = false,
  onDeleted,
  audience = "customer",
  salonOwnerSalonId,
  onOpenReel,
  following = false,
  onFollowChange,
}: {
  post: FeedPost;
  onChanged?: (next: FeedPost) => void;
  onBlocked?: (salonId: string) => void;
  reelSalonScope?: boolean;
  onDeleted?: (postId: string) => void;
  audience?: ShowcaseAudience;
  salonOwnerSalonId?: string | null;
  onOpenReel?: (post: FeedPost) => void;
  following?: boolean;
  onFollowChange?: (salonId: string, next: boolean) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [likersOpen, setLikersOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const video = post.media_type === "video";
  const uri = resolveShowcaseMedia(supabaseUrl, video ? post.thumbnail_url || post.media_url : post.media_url);
  const poster = video ? resolveShowcaseMedia(supabaseUrl, post.thumbnail_url) : uri;
  const customerShare = post.author_role === "customer";
  const displayName = customerShare ? post.author_display_name || "Müşteri" : post.salon.name;
  const mine = Boolean(session?.user.id && session.user.id === post.author_user_id);
  const salonView = audience === "salon";
  const canFollow = !salonView && salonOwnerSalonId !== post.salon_id;

  function openSalon() {
    if (salonView) return;
    router.push(`/musteri/salon/${post.salon.slug}`);
  }

  function openReel() {
    if (onOpenReel) {
      onOpenReel(post);
      return;
    }
    router.push(reelSalonScope ? `/musteri/reel?id=${post.id}&salon=${post.salon.slug}` : `/musteri/reel?id=${post.id}`);
  }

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

  async function save() {
    try {
      await togglePostSave(post.id, post.saved);
      onChanged?.({ ...post, saved: !post.saved });
    } catch (caught) {
      Alert.alert("Kaydet", caught instanceof Error ? caught.message : "Kayıt güncellenemedi.");
    }
  }

  return (
    <View style={{ backgroundColor: "#FFFFFF", paddingBottom: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, gap: 10 }}>
        <Pressable onPress={openSalon}>
          {customerShare ? (
            <InitialAvatar initial={displayName} size={32} uri={post.authorAvatarUrl} />
          ) : (
            <SalonAvatar salon={post.salon} size={32} />
          )}
        </Pressable>
        <Pressable style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }} onPress={openSalon}>
          <Text style={{ color: "#111111", fontWeight: "700" }}>{displayName}</Text>
          {customerShare ? <AuthorPill /> : null}
        </Pressable>
        {canFollow ? (
          <FollowButton salonId={post.salon_id} following={following} onChange={(next) => onFollowChange?.(post.salon_id, next)} />
        ) : null}
        <Pressable onPress={() => setMenu(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Gönderi menüsü">
          <Ionicons name="ellipsis-horizontal" size={20} color="#111111" />
        </Pressable>
      </View>
      {video ? (
        <View>
          <Pressable onPress={openReel}>
            <FeedInlineVideo uri={resolveShowcaseMedia(supabaseUrl, post.media_url)} poster={poster} muted={muted} />
          </Pressable>
          <Pressable
            onPress={() => setMuted((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={muted ? "Sesi aç" : "Sesi kapat"}
            style={{
              position: "absolute",
              right: 12,
              bottom: 12,
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: "rgba(17,17,17,0.55)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={muted ? "volume-mute" : "volume-high"} size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : uri ? (
        <Image source={{ uri }} style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.line }} resizeMode="cover" />
      ) : (
        <View style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.line }} />
      )}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 10, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Pressable onPress={() => void like()} hitSlop={8} accessibilityRole="button" accessibilityLabel={post.liked ? "Beğeniyi kaldır" : "Beğen"}>
            <Ionicons name={post.liked ? "heart" : "heart-outline"} size={24} color={post.liked ? colors.bad : "#111111"} />
          </Pressable>
          <Pressable onPress={() => setLikersOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Beğenenler">
            <Text style={{ color: "#111111", fontWeight: "600" }}>{post.likes_count}</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => setCommentsOpen(true)} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6 }} accessibilityRole="button" accessibilityLabel="Yorumlar">
          <Ionicons name="chatbubble-outline" size={22} color="#111111" />
          <Text style={{ color: "#111111", fontWeight: "600" }}>{post.comments_count}</Text>
        </Pressable>
        <Pressable onPress={() => void save()} hitSlop={8} accessibilityRole="button" accessibilityLabel={post.saved ? "Kaydı kaldır" : "Kaydet"}>
          <Ionicons name={post.saved ? "bookmark" : "bookmark-outline"} size={22} color="#111111" />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => router.push(bookingHref({ slug: post.salon.slug, serviceId: post.service_id, staffId: post.staff_id }))}
          style={{ backgroundColor: "#111111", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>Randevu al</Text>
        </Pressable>
      </View>
      {post.caption ? (
        <Text style={{ color: "#111111", paddingHorizontal: 12, paddingTop: 8, lineHeight: 20 }}>
          <Text style={{ fontWeight: "700" }}>{displayName} </Text>
          {post.caption}
        </Text>
      ) : null}
      <Text numberOfLines={1} style={{ color: colors.muted, paddingHorizontal: 12, paddingTop: 6, fontSize: 12 }}>
        {[post.staffName, post.serviceName, formatRelativeTimeTr(post.created_at)].filter(Boolean).join(" · ")}
      </Text>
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
      <CommentsSheet
        post={post}
        visible={commentsOpen}
        salonOwnerSalonId={salonOwnerSalonId}
        onClose={() => setCommentsOpen(false)}
        onCountChange={(postId, commentsCount) => {
          if (postId === post.id) onChanged?.({ ...post, comments_count: commentsCount });
        }}
      />
      <LikersSheet post={post} visible={likersOpen} onClose={() => setLikersOpen(false)} />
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
      <Text style={{ color: light ? "#FFFFFF" : colors.muted, fontSize: 11, fontWeight: "700" }}>Müşteri</Text>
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
  audience = "customer",
}: {
  group: StoryGroup | null;
  onClose: () => void;
  onBlocked?: (salonId: string) => void;
  onDeleted?: (storyId: string) => void;
  audience?: ShowcaseAudience;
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
            {customerShare ? (
              <InitialAvatar initial={displayName || "M"} size={32} uri={story.authorAvatarUrl} />
            ) : (
              <SalonAvatar salon={group.salon} size={32} />
            )}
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
          {audience === "salon" ? null : (
            <ActionButton
              label="Randevu al"
              onPress={() => {
                onClose();
                router.push(bookingHref({ slug: group.salon.slug, serviceId: story.service_id, staffId: story.staff_id }));
              }}
            />
          )}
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

function FeedInlineVideo({ uri, poster, muted }: { uri: string | null; poster: string | null; muted: boolean }) {
  if (!uri) {
    return poster ? (
      <Image source={{ uri: poster }} style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: "#1C1916" }} resizeMode="cover" />
    ) : (
      <View style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: "#1C1916" }} />
    );
  }
  return <FeedInlineVideoPlayer uri={uri} poster={poster} muted={muted} />;
}

function FeedInlineVideoPlayer({ uri, poster, muted }: { uri: string; poster: string | null; muted: boolean }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = muted;
    instance.play();
  });
  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);
  return (
    <View style={{ width: "100%", aspectRatio: 4 / 5, backgroundColor: "#1C1916" }}>
      {poster ? <Image source={{ uri: poster }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" /> : null}
      <VideoView player={player} style={{ width: "100%", height: "100%" }} contentFit="cover" nativeControls={false} />
    </View>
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

export function CommentsSheet({
  post,
  visible,
  salonOwnerSalonId,
  onClose,
  onCountChange,
}: {
  post: FeedPost | null;
  visible: boolean;
  salonOwnerSalonId?: string | null;
  onClose: () => void;
  onCountChange?: (postId: string, commentsCount: number) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [comments, setComments] = useState<PostComment[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !post) return;
    setLoading(true);
    setError(null);
    void loadPostComments(post.id)
      .then((rows) => {
        setComments(rows);
        onCountChange?.(post.id, rows.length);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Yorumlar okunamadı."))
      .finally(() => setLoading(false));
  }, [post?.id, visible]);

  async function submit() {
    if (!post) return;
    const parsed = parsePostComment(body);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const created = await addPostComment(post.id, parsed.value);
      setComments((current) => {
        const next = [...current, created];
        onCountChange?.(post.id, next.length);
        return next;
      });
      setBody("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yorum gönderilemedi.");
    } finally {
      setPending(false);
    }
  }

  function confirmDelete(comment: PostComment) {
    Alert.alert("Yorumu sil", "Bu yorum kalkar.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          void deletePostComment(comment.id)
            .then(() => {
              setComments((current) => {
                const next = current.filter((item) => item.id !== comment.id);
                if (post) onCountChange?.(post.id, next.length);
                return next;
              });
            })
            .catch((caught) => Alert.alert("Yorum", caught instanceof Error ? caught.message : "Yorum silinemedi."));
        },
      },
    ]);
  }

  if (!post) return null;
  const uid = session?.user.id ?? null;
  const canModerate = Boolean(salonOwnerSalonId && salonOwnerSalonId === post.salon_id);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(28,25,22,0.35)" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: colors.paper,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "82%",
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>Yorumlar</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: colors.metal, fontWeight: "700" }}>Kapat</Text>
            </Pressable>
          </View>
          {loading ? (
            <View style={{ padding: 24, alignItems: "center" }}>
              <ActivityIndicator color={colors.metal} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 12 }}>
              {comments.length === 0 ? <Text style={{ color: colors.muted }}>Henüz yorum yok</Text> : null}
              {comments.map((comment) => {
                const mine = uid === comment.author_user_id;
                const salonAuthor = comment.author_role === "salon";
                return (
                  <View key={comment.id} style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 6 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      {salonAuthor ? null : <InitialAvatar initial={comment.author_display_name} size={28} uri={comment.authorAvatarUrl} />}
                      <Text style={{ color: colors.ink, fontWeight: "700" }}>{comment.author_display_name}</Text>
                      {salonAuthor ? <SalonBadge /> : null}
                      <Text style={{ color: colors.muted, fontSize: 12 }}>{formatRelativeTimeTr(comment.created_at)}</Text>
                    </View>
                    <Text style={{ color: colors.ink, lineHeight: 20 }}>{comment.body}</Text>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      {mine || canModerate ? (
                        <Pressable onPress={() => confirmDelete(comment)}>
                          <Text style={{ color: colors.bad, fontWeight: "700" }}>Sil</Text>
                        </Pressable>
                      ) : null}
                      {!mine ? (
                        <Pressable onPress={() => setReportId(comment.id)}>
                          <Text style={{ color: colors.muted, fontWeight: "700" }}>Bildir</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
          {error ? <Text style={{ color: colors.bad, paddingHorizontal: 20 }}>{error}</Text> : null}
          <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 8 }}>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Yorum yazın"
              placeholderTextColor={colors.muted}
              multiline
              style={{
                backgroundColor: colors.card,
                borderColor: colors.line,
                borderWidth: 1,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 12,
                color: colors.ink,
                minHeight: 48,
              }}
            />
            <ActionButton label={pending ? "Gönderiliyor…" : "Yorum yap"} onPress={() => void submit()} disabled={pending} />
          </View>
        </View>
      </KeyboardAvoidingView>
      <ReportModal
        visible={Boolean(reportId)}
        targetType="comment"
        targetId={reportId ?? ""}
        salonId={post.salon_id}
        onClose={() => setReportId(null)}
      />
    </Modal>
  );
}

export function LikersSheet({
  post,
  visible,
  onClose,
}: {
  post: FeedPost | null;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [likers, setLikers] = useState<PostLiker[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !post) return;
    setLoading(true);
    setError(null);
    void listPostLikers(post.id)
      .then(setLikers)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Beğenenler okunamadı."))
      .finally(() => setLoading(false));
  }, [post, visible]);

  if (!post) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(28,25,22,0.35)" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: colors.paper,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "78%",
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>Beğenenler</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: colors.metal, fontWeight: "700" }}>Kapat</Text>
            </Pressable>
          </View>
          {loading ? (
            <View style={{ padding: 24, alignItems: "center" }}>
              <ActivityIndicator color={colors.metal} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }}>
              {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
              {likers.length === 0 && !error ? <Text style={{ color: colors.muted }}>Henüz beğeni yok.</Text> : null}
              {likers.map((liker) => (
                <View
                  key={`${liker.user_id}-${liker.liked_at}`}
                  style={{
                    backgroundColor: colors.card,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: colors.line,
                    padding: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  {liker.is_salon_owner ? (
                    <SalonAvatar salon={{ name: liker.salon_name || liker.display_name, logo_path: liker.avatar_url, updated_at: liker.liked_at }} size={36} />
                  ) : (
                    <InitialAvatar initial={liker.display_name} size={36} uri={liker.avatar_url} />
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <Text style={{ color: colors.ink, fontWeight: "700" }}>
                        {liker.is_salon_owner ? liker.salon_name || liker.display_name : liker.display_name}
                      </Text>
                      {liker.is_salon_owner ? <SalonBadge /> : null}
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{formatRelativeTimeTr(liker.liked_at)}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function SalonBadge() {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "700" }}>Salon</Text>
    </View>
  );
}
