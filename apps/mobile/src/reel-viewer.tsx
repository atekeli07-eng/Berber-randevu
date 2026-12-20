import { Ionicons } from "@expo/vector-icons";
import { formatReelDuration, resolveShowcaseMedia } from "@berber/shared";
import { useEvent } from "expo";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "./auth";
import { removeShowcaseMedia } from "./media";
import { bookingHref, deletePost, togglePostLike, type FeedPost } from "./showcase";
import { loadFollowedSalonIds, togglePostSave } from "./social";
import {
  AuthorPill,
  CommentsSheet,
  FollowButton,
  InitialAvatar,
  LikersSheet,
  ReportModal,
  SafetyMenu,
  SalonAvatar,
  confirmBlock,
  confirmDeleteOwn,
  type ShowcaseAudience,
} from "./showcase-ui";
import { useColors } from "./theme-context";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;

export function ReelViewer({
  reels,
  startId,
  onClose,
  onChanged,
  onBlocked,
  onDeleted,
  audience = "customer",
  salonOwnerSalonId,
  embedded = false,
}: {
  reels: FeedPost[];
  startId?: string | null;
  onClose: () => void;
  onChanged?: (next: FeedPost) => void;
  onBlocked?: (salonId: string) => void;
  onDeleted?: (postId: string) => void;
  audience?: ShowcaseAudience;
  salonOwnerSalonId?: string | null;
  embedded?: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const height = Dimensions.get("window").height;
  const startIndex = Math.max(
    0,
    reels.findIndex((item) => item.id === startId),
  );
  const [activeIndex, setActiveIndex] = useState(startIndex === -1 ? 0 : startIndex);
  const [muted, setMuted] = useState(false);
  const [followed, setFollowed] = useState<Set<string>>(new Set());
  const listRef = useRef<FlatList<FeedPost>>(null);

  useEffect(() => {
    if (audience !== "customer") return;
    void loadFollowedSalonIds()
      .then(setFollowed)
      .catch(() => setFollowed(new Set()));
  }, [audience, reels.length]);

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<{ index?: number | null; isViewable?: boolean }> }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (typeof first?.index === "number") setActiveIndex(first.index);
  }).current;

  if (reels.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: "#1C1916", alignItems: "center", justifyContent: "center", padding: 24, gap: 12 }}>
        <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "700" }}>Reel bulunamadı</Text>
        <Pressable onPress={onClose}>
          <Text style={{ color: colors.metal, fontWeight: "700" }}>Geri</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#1C1916" }}>
      <FlatList
        ref={listRef}
        data={reels}
        keyExtractor={(item) => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        initialScrollIndex={startIndex > 0 ? startIndex : 0}
        getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 80 }}
        renderItem={({ item, index }) => (
          <ReelPage
            post={item}
            active={index === activeIndex}
            muted={muted}
            height={height}
            topInset={insets.top}
            bottomInset={embedded ? Math.max(insets.bottom, 12) + 76 : insets.bottom}
            embedded={embedded}
            onToggleMute={() => setMuted((value) => !value)}
            onClose={onClose}
            onChanged={onChanged}
            onBlocked={onBlocked}
            onDeleted={onDeleted}
            audience={audience}
            salonOwnerSalonId={salonOwnerSalonId}
            following={followed.has(item.salon_id)}
            onFollowChange={(salonId, next) => {
              setFollowed((current) => {
                const copy = new Set(current);
                if (next) copy.add(salonId);
                else copy.delete(salonId);
                return copy;
              });
            }}
          />
        )}
      />
    </View>
  );
}

function ReelPage({
  post,
  active,
  muted,
  height,
  topInset,
  bottomInset,
  onToggleMute,
  onClose,
  onChanged,
  onBlocked,
  onDeleted,
  audience = "customer",
  salonOwnerSalonId,
  embedded = false,
  following = false,
  onFollowChange,
}: {
  post: FeedPost;
  active: boolean;
  muted: boolean;
  height: number;
  topInset: number;
  bottomInset: number;
  onToggleMute: () => void;
  onClose: () => void;
  onChanged?: (next: FeedPost) => void;
  onBlocked?: (salonId: string) => void;
  onDeleted?: (postId: string) => void;
  audience?: ShowcaseAudience;
  salonOwnerSalonId?: string | null;
  embedded?: boolean;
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
  const salonView = audience === "salon";
  const customerShare = post.author_role === "customer";
  const displayName = customerShare ? post.author_display_name || "Müşteri" : post.salon.name;
  const mine = Boolean(session?.user.id && session.user.id === post.author_user_id);
  const videoUri = resolveShowcaseMedia(supabaseUrl, post.media_url);
  const poster = resolveShowcaseMedia(supabaseUrl, post.thumbnail_url);
  const duration = formatReelDuration(post.duration_seconds);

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
    <View style={{ height, backgroundColor: "#1C1916" }}>
      {active && videoUri ? (
        <ActiveReelPlayer uri={videoUri} muted={muted} poster={poster} />
      ) : poster ? (
        <Image source={{ uri: poster }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" />
      ) : (
        <View style={{ position: "absolute", width: "100%", height: "100%", backgroundColor: "#1C1916" }} />
      )}

      <View style={{ position: "absolute", top: topInset + 8, left: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 8 }}>
        {embedded ? null : (
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={{ color: "#FFFFFF", fontSize: 22 }}>✕</Text>
          </Pressable>
        )}
        <Text style={{ color: "#FFFFFF", fontWeight: "700", flex: 1 }}>{embedded ? "Reels" : "Reel Görüntüleyici"}</Text>
        {duration ? <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>{duration}</Text> : null}
        <Pressable onPress={() => setMenu(true)} hitSlop={10}>
          <Text style={{ color: "#FFFFFF", fontSize: 22, fontWeight: "700" }}>···</Text>
        </Pressable>
      </View>

      <View style={{ position: "absolute", right: 12, bottom: Math.max(bottomInset, 16) + 88, alignItems: "center", gap: 16 }}>
        <Pressable onPress={() => void like()} style={{ alignItems: "center", gap: 4 }}>
          <Text style={{ fontSize: 28, color: post.liked ? colors.bad : "#FFFFFF" }}>{post.liked ? "♥" : "♡"}</Text>
        </Pressable>
        <Pressable onPress={() => setLikersOpen(true)} style={{ alignItems: "center" }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>{post.likes_count}</Text>
        </Pressable>
        <Pressable onPress={() => setCommentsOpen(true)} style={{ alignItems: "center", gap: 4 }}>
          <Text style={{ color: "#FFFFFF", fontSize: 20 }}>💬</Text>
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>{post.comments_count}</Text>
        </Pressable>
        <Pressable onPress={() => void save()} style={{ alignItems: "center", gap: 4 }} accessibilityRole="button" accessibilityLabel={post.saved ? "Kaydı kaldır" : "Kaydet"}>
          <Ionicons name={post.saved ? "bookmark" : "bookmark-outline"} size={26} color="#FFFFFF" />
        </Pressable>
        <Pressable onPress={onToggleMute} style={{ backgroundColor: "rgba(28,25,22,0.55)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>{muted ? "Sesi aç" : "Sesi kapat"}</Text>
        </Pressable>
      </View>

      <View
        style={{
          position: "absolute",
          left: 0,
          right: 72,
          bottom: 0,
          paddingHorizontal: 16,
          paddingBottom: Math.max(bottomInset, 16),
          paddingTop: 16,
          gap: 10,
          backgroundColor: "rgba(28,25,22,0.42)",
        }}
      >
        <Pressable
          onPress={() => {
            if (!salonView) router.push(`/musteri/salon/${post.salon.slug}`);
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          {customerShare ? (
            <InitialAvatar initial={displayName} size={36} uri={post.authorAvatarUrl} />
          ) : (
            <SalonAvatar salon={post.salon} size={36} />
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>{displayName}</Text>
              {customerShare ? <AuthorPill light /> : null}
            </View>
            <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 12 }}>
              {[post.salon.name, post.staffName].filter(Boolean).join(" · ")}
            </Text>
          </View>
          {!salonView && salonOwnerSalonId !== post.salon_id ? (
            <FollowButton
              salonId={post.salon_id}
              following={following}
              light
              onChange={(next) => onFollowChange?.(post.salon_id, next)}
            />
          ) : null}
        </Pressable>
        {post.caption ? <Text style={{ color: "#FFFFFF", lineHeight: 20 }}>{post.caption}</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {post.staffName ? <OverlayChip label={post.staffName} /> : null}
          {post.serviceName ? <OverlayChip label={post.serviceName} /> : null}
        </View>
        {salonView ? null : (
          <Pressable
            onPress={() => router.push(bookingHref({ slug: post.salon.slug, serviceId: post.service_id, staffId: post.staff_id }))}
            style={{ backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center" }}
          >
            <Text style={{ color: colors.onMetal, fontWeight: "700" }}>Randevu al</Text>
          </Pressable>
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
          confirmBlock(post.salon, onBlocked);
        }}
        onDelete={
          mine
            ? () => {
                setMenu(false);
                confirmDeleteOwn("reel", async () => {
                  await removeShowcaseMedia([post.media_url, post.thumbnail_url]);
                  await deletePost(post);
                  onDeleted?.(post.id);
                  onClose();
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

function OverlayChip({ label }: { label: string }) {
  return (
    <View style={{ borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.45)", paddingHorizontal: 8, paddingVertical: 4 }}>
      <Text style={{ color: "#FFFFFF", fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function ActiveReelPlayer({ uri, muted, poster }: { uri: string; muted: boolean; poster: string | null }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = muted;
    instance.play();
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    player.play();
    return () => {
      player.pause();
    };
  }, [player]);

  const toggle = useCallback(() => {
    if (player.playing) player.pause();
    else player.play();
  }, [player]);

  const showPoster = useMemo(() => Boolean(poster) && !ready, [poster, ready]);

  return (
    <Pressable onPress={toggle} style={{ position: "absolute", width: "100%", height: "100%" }}>
      {showPoster && poster ? (
        <Image source={{ uri: poster }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" />
      ) : null}
      <VideoView
        player={player}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => setReady(true)}
      />
      {!isPlaying ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
          <View style={{ backgroundColor: "rgba(28,25,22,0.55)", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 }}>
            <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Oynat</Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}
