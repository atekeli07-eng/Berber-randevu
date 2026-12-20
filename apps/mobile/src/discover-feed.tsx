import { Ionicons } from "@expo/vector-icons";
import { matchesShowcaseMediaFilter, type ShowcaseMediaFilter } from "@berber/shared";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ReelViewer } from "./reel-viewer";
import {
  loadOwnPostActivity,
  type ActivityItem,
  type FeedPost,
  type ShowcaseSalon,
  type StoryGroup,
} from "./showcase";
import { loadFollowedSalonIds } from "./social";
import { FeedPostCard, StoryStrip, StoryViewer, type ShowcaseAudience } from "./showcase-ui";
import { useTabScrollPadding } from "./tab-padding";
import { useColors } from "./theme-context";

export type DiscoverIdentity = {
  userId: string | null;
  name: string;
  initial: string;
  avatarUri?: string | null;
  salon?: ShowcaseSalon | null;
};

export function DiscoverFeed({
  posts,
  stories,
  salons,
  audience,
  identity,
  salonOwnerSalonId,
  refreshing,
  onRefresh,
  onPostsChange,
  onStoriesChange,
  onSalonsChange,
  onReload,
  error,
  onShare,
  onShareStory,
}: {
  posts: FeedPost[];
  stories: StoryGroup[];
  salons: ShowcaseSalon[];
  audience: ShowcaseAudience;
  identity: DiscoverIdentity;
  salonOwnerSalonId?: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onPostsChange: (next: FeedPost[] | ((current: FeedPost[]) => FeedPost[])) => void;
  onStoriesChange: (next: StoryGroup[] | ((current: StoryGroup[]) => StoryGroup[])) => void;
  onSalonsChange: (next: ShowcaseSalon[] | ((current: ShowcaseSalon[]) => ShowcaseSalon[])) => void;
  onReload: () => void;
  error: string | null;
  onShare: () => void;
  onShareStory: () => void;
}) {
  const colors = useColors();
  const bottomPad = useTabScrollPadding();
  const [city, setCity] = useState("Tümü");
  const [mediaFilter, setMediaFilter] = useState<ShowcaseMediaFilter>("all");
  const [feedScope, setFeedScope] = useState<"all" | "following">("all");
  const [followed, setFollowed] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [openStory, setOpenStory] = useState<StoryGroup | null>(null);
  const [reelId, setReelId] = useState<string | null>(null);

  const cities = useMemo(() => {
    const values = new Set<string>();
    for (const salon of salons) {
      if (salon.city?.trim()) values.add(salon.city.trim());
    }
    for (const post of posts) {
      if (post.salon.city?.trim()) values.add(post.salon.city.trim());
    }
    return [...values].sort((a, b) => a.localeCompare(b, "tr"));
  }, [posts, salons]);

  useEffect(() => {
    if (audience !== "customer") return;
    void loadFollowedSalonIds()
      .then(setFollowed)
      .catch(() => setFollowed(new Set()));
  }, [audience, refreshing, posts.length]);

  const visiblePosts = posts.filter((post) => {
    const cityOk = city === "Tümü" || (post.salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    const followOk = audience !== "customer" || feedScope === "all" || followed.has(post.salon_id);
    return cityOk && followOk && matchesShowcaseMediaFilter(post.media_type, mediaFilter);
  });

  const ownStories = useMemo(() => {
    if (audience === "salon" && identity.salon) {
      return stories.find((group) => group.salon.id === identity.salon?.id) ?? null;
    }
    if (!identity.userId) return null;
    const mine = stories
      .flatMap((group) => group.stories.map((story) => ({ group, story })))
      .filter((item) => item.story.author_user_id === identity.userId);
    if (mine.length === 0) return null;
    return {
      salon: mine[0].group.salon,
      stories: mine.map((item) => item.story),
    } satisfies StoryGroup;
  }, [audience, identity.salon, identity.userId, stories]);

  const visibleStories = stories.filter((group) => {
    const cityOk = city === "Tümü" || (group.salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    const followOk = audience !== "customer" || feedScope === "all" || followed.has(group.salon.id);
    if (!cityOk || !followOk) return false;
    if (audience === "salon" && identity.salon && group.salon.id === identity.salon.id) return false;
    if (audience === "customer" && identity.userId) {
      const others = group.stories.filter((story) => story.author_user_id !== identity.userId);
      return others.length > 0;
    }
    return true;
  });

  const reels = posts.filter((post) => post.media_type === "video");
  const title = feedScope === "following" ? "Takip" : city === "Tümü" ? "Keşfet" : city;

  function blockSalonFromFeed(salonId: string) {
    onPostsChange((current) => current.filter((item) => item.salon_id !== salonId));
    onStoriesChange((current) => current.filter((item) => item.salon.id !== salonId));
    onSalonsChange((current) => current.filter((item) => item.id !== salonId));
  }

  function openOwnStory() {
    if (ownStories) {
      Alert.alert("Hikayen", undefined, [
        { text: "Hikayeyi gör", onPress: () => setOpenStory(ownStories) },
        { text: "Hikaye ekle", onPress: onShareStory },
        { text: "Vazgeç", style: "cancel" },
      ]);
      return;
    }
    onShareStory();
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 8,
          paddingTop: 4,
          paddingBottom: 6,
          backgroundColor: "#FFFFFF",
        }}
      >
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          accessibilityLabel="Paylaş"
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="add" size={28} color="#111111" />
        </Pressable>
        <Pressable
          onPress={() => setFilterOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Şehir ve içerik filtresi"
          style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 8 }}
        >
          <Text style={{ color: "#111111", fontSize: 20, fontWeight: "800" }}>{title}</Text>
          <Ionicons name="chevron-down" size={16} color="#111111" />
        </Pressable>
        <Pressable
          onPress={() => setActivityOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Bildirimler"
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="heart-outline" size={24} color="#111111" />
        </Pressable>
      </View>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: bottomPad }}
      >
        {error ? <Text style={{ color: colors.bad, paddingHorizontal: 16, paddingBottom: 8 }}>{error}</Text> : null}
        <StoryStrip
          groups={visibleStories}
          onOpen={setOpenStory}
          own={{
            name: identity.name,
            salon: audience === "salon" ? identity.salon : null,
            initial: identity.initial,
            avatarUri: identity.avatarUri,
            hasStory: Boolean(ownStories),
            onPress: openOwnStory,
          }}
        />
        {visiblePosts.map((post) => (
          <FeedPostCard
            key={post.id}
            post={post}
            audience={audience}
            salonOwnerSalonId={salonOwnerSalonId}
            onOpenReel={audience === "salon" ? (item) => setReelId(item.id) : undefined}
            onChanged={(next) => onPostsChange((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onBlocked={blockSalonFromFeed}
            onDeleted={(postId) => onPostsChange((current) => current.filter((item) => item.id !== postId))}
            following={followed.has(post.salon_id)}
            onFollowChange={(salonId, next) => {
              setFollowed((current) => {
                const copy = new Set(current);
                if (next) copy.add(salonId);
                else copy.delete(salonId);
                return copy;
              });
            }}
          />
        ))}
        {visiblePosts.length === 0 ? (
          <View style={{ padding: 28 }}>
            <Text style={{ color: colors.muted, textAlign: "center" }}>
              {feedScope === "following"
                ? followed.size === 0
                  ? "Henüz takip edilen salon yok"
                  : "Henüz paylaşım yok"
                : mediaFilter === "reels"
                  ? "Henüz reel yok"
                  : mediaFilter === "photos"
                    ? "Henüz fotoğraf yok"
                    : "Henüz paylaşım yok"}
            </Text>
          </View>
        ) : null}
      </ScrollView>
      <FilterSheet
        visible={filterOpen}
        cities={cities}
        city={city}
        mediaFilter={mediaFilter}
        feedScope={feedScope}
        showFollowScope={audience === "customer"}
        onCity={setCity}
        onMedia={setMediaFilter}
        onFeedScope={setFeedScope}
        onClose={() => setFilterOpen(false)}
      />
      <ActivitySheet
        visible={activityOpen}
        audience={audience}
        salonId={identity.salon?.id ?? salonOwnerSalonId}
        onClose={() => setActivityOpen(false)}
      />
      <StoryViewer
        group={openStory}
        audience={audience}
        onClose={() => setOpenStory(null)}
        onBlocked={(salonId) => {
          blockSalonFromFeed(salonId);
          setOpenStory(null);
        }}
        onDeleted={() => {
          setOpenStory(null);
          onReload();
        }}
      />
      {audience === "salon" && reelId ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#1C1916" }}>
          <ReelViewer
            reels={reels}
            startId={reelId}
            audience="salon"
            salonOwnerSalonId={salonOwnerSalonId}
            onClose={() => setReelId(null)}
            onChanged={(next) => onPostsChange((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onBlocked={(salonId) => {
              blockSalonFromFeed(salonId);
              setReelId(null);
            }}
            onDeleted={(postId) => {
              onPostsChange((current) => current.filter((item) => item.id !== postId));
              setReelId(null);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function FilterSheet({
  visible,
  cities,
  city,
  mediaFilter,
  feedScope,
  showFollowScope,
  onCity,
  onMedia,
  onFeedScope,
  onClose,
}: {
  visible: boolean;
  cities: string[];
  city: string;
  mediaFilter: ShowcaseMediaFilter;
  feedScope: "all" | "following";
  showFollowScope: boolean;
  onCity: (value: string) => void;
  onMedia: (value: ShowcaseMediaFilter) => void;
  onFeedScope: (value: "all" | "following") => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(17,17,17,0.28)", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={{
            backgroundColor: "#FFFFFF",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            padding: 18,
            paddingBottom: Math.max(insets.bottom, 16),
            gap: 8,
          }}
        >
          <Text style={{ color: "#111111", fontSize: 18, fontWeight: "800", marginBottom: 4 }}>Keşfet</Text>
          {showFollowScope ? (
            <>
              <FilterRow label="Tümü" active={feedScope === "all"} onPress={() => onFeedScope("all")} />
              <FilterRow label="Takip ettiklerim" active={feedScope === "following"} onPress={() => onFeedScope("following")} />
              <View style={{ height: 8 }} />
            </>
          ) : null}
          <FilterRow label="Tüm şehirler" active={city === "Tümü"} onPress={() => onCity("Tümü")} />
          {cities.map((item) => (
            <FilterRow key={item} label={item} active={city === item} onPress={() => onCity(item)} />
          ))}
          <View style={{ height: 8 }} />
          {(
            [
              { id: "all", label: "Tümü" },
              { id: "reels", label: "Reels" },
              { id: "photos", label: "Fotoğraflar" },
            ] as const
          ).map((item) => (
            <FilterRow key={item.id} label={item.label} active={mediaFilter === item.id} onPress={() => onMedia(item.id)} />
          ))}
          <Pressable onPress={onClose} style={{ alignItems: "center", paddingVertical: 10 }}>
            <Text style={{ color: colors.muted, fontWeight: "700" }}>Kapat</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function FilterRow({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 12,
        backgroundColor: active ? "rgba(0,0,0,0.06)" : "transparent",
      }}
    >
      <Text style={{ color: "#111111", fontWeight: active ? "800" : "600" }}>{label}</Text>
    </Pressable>
  );
}

function ActivitySheet({
  visible,
  audience,
  salonId,
  onClose,
}: {
  visible: boolean;
  audience: ShowcaseAudience;
  salonId?: string | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => {
        setLoading(true);
        setError(null);
        void loadOwnPostActivity({ audience, salonId })
          .then(setItems)
          .catch((caught) => setError(caught instanceof Error ? caught.message : "Hareketler okunamadı."))
          .finally(() => setLoading(false));
      }}
    >
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(17,17,17,0.28)" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: "#FFFFFF",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            maxHeight: "78%",
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: "#111111", fontSize: 20, fontWeight: "800" }}>Bildirimler</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: colors.muted, fontWeight: "700" }}>Kapat</Text>
            </Pressable>
          </View>
          {loading ? (
            <View style={{ padding: 24, alignItems: "center" }}>
              <ActivityIndicator color={colors.metal} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }}>
              {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
              {items.length === 0 && !error ? <Text style={{ color: colors.muted }}>Henüz hareket yok</Text> : null}
              {items.map((item) => (
                <View key={item.id} style={{ paddingVertical: 8, gap: 2 }}>
                  <Text style={{ color: "#111111", fontWeight: "700" }}>
                    {item.actorName} {item.kind === "like" ? "gönderini beğendi" : "yorum yaptı"}
                  </Text>
                  {item.body ? <Text style={{ color: colors.muted }}>{item.body}</Text> : null}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
